// =====================================================
// GIỌNG ĐỌC GEMINI (TTS) – kế thừa quy trình PHA Rednote, viết lại cho app Dịch video
// - HÀNG ĐỢI TUẦN TỰ: chỉ 1 yêu cầu Gemini TTS chạy tại một thời điểm (đổi mã cũng nằm trong hàng đợi)
// - Nhiều mã (tối đa 20). Ghi nhớ trên máy theo từng cặp (mã + loại Gemini): lượt đã gửi / đã đọc được hôm nay,
//   hết lượt ngày chưa, khoá tạm đến lúc nào, loại không có. Ngày tính theo giờ Mỹ (America/Los_Angeles)
// - 429: Google bảo chờ ≤ 15 giây → chờ rồi thử lại CÙNG mã 1 lần; lâu hơn → khoá tạm cặp đó, đổi mã.
//   Hết lượt NGÀY → chỉ cặp mã + loại đó nghỉ tới ngày hôm sau. Hết lượt PHÚT không tính là hết ngày
// - KHOÁ loại + giọng sau gói ĐẦU TIÊN đọc được (hoặc khôi phục từ audio đã lưu). Sau khi khoá, loại đó không đọc
//   tiếp được trên mọi mã → TẠM DỪNG (giữ audio đã xong), KHÔNG tự đổi loại, KHÔNG tự chuyển giọng khác.
//   Trước khi có gói nào thành công thì được thử loại khác / dịch vụ kế tiếp
// - Giữ nguyên nguyên nhân lỗi của Google (mã HTTP, thông báo, finishReason, blockReason); không coi "không có
//   audio" là hết lượt; nội dung bị từ chối rõ ràng thì không gửi lặp qua các mã khác
// - Phần gọi API tách riêng (guiYeuCau / docAmThanh) để đổi khi Google đổi giao thức
// Tài liệu đối chiếu (12/2026): ai.google.dev / docs.cloud.google.com – Gemini TTS: generateContent,
// responseModalities ["AUDIO"], speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName. Gemini 3.8 TTS trả file
// WAV (có đầu RIFF), loại cũ trả PCM 16 bit thô 24 kHz; Gemini 3.8 không nhận temperature.
// =====================================================
import { API_GEMINI, caiDat, nhat, cho, docLuu, ghiLuu, demDung, ngayMy, vanTayMa, maHopLe, dongHo, LOI_MA_LA } from "./nen.js";
import { dsKhoaDoc, maNghe, gioLamMoiGemini } from "./gemini.js";
import { tuBase64, docWav, giaiMp3 } from "./am-thanh.js";

// Thứ tự ưu tiên khi chưa khoá (loại không có / không có quyền → Google báo 404, app tự bỏ qua 1 ngày)
export const MO_HINH_DOC = ["gemini-3.8-flash-tts", "gemini-3.1-flash-tts-preview", "gemini-3.8-flash-lite-tts", "gemini-2.5-flash-preview-tts"];
const LUOT_UOC = 10; // lượt/ngày ƯỚC TÍNH của 1 cặp mã + loại (không phải hạn mức chính thức); hết lượt thật thì nhớ con số đúng
const CHO_NGAN = 15; // giây: bị bắt chờ ≤ 15 giây thì chờ; lâu hơn thì đổi mã
const LUU = "phaha-dv-tts";
// Thời gian (giây), chỉnh được qua caiDat.ttsGemini: mỗi yêu cầu, tổng thời gian thử 1 gói, khoá tạm khi lỗi mạng/quá tải
const gioiHan = () => ({ yeuCau: 60, goi: 90, khoaTam: 60, ...(caiDat.ttsGemini || {}) });
// Giữ giọng ổn định giữa các lượt: cùng "hạt giống". (temperature: Gemini 3.8 không nhận → không gửi)
const ON_DINH = { seed: 20261117 };
let khongNhanSeed = false;

// ----- Trạng thái lưu trên máy -----
// { ngay, cap: { "vt:loại": { gui, dung, het, khoaDen } }, hoc: { "vt:loại": hạn mức thật }, ngung: { "vt:loại": hạn }, traPhi: { vt: true } }
let tt = null;
function st() {
  if (tt && tt.ngay === ngayMy()) return tt;
  const d = docLuu(LUU);
  if (d.ngay !== ngayMy()) { d.ngay = ngayMy(); d.cap = {}; }
  d.cap ||= {}; d.hoc ||= {}; d.ngung ||= {}; d.traPhi ||= {};
  for (const k of Object.keys(d.ngung)) if (d.ngung[k] < Date.now()) delete d.ngung[k];
  return (tt = d);
}
const luu = () => ghiLuu(LUU, st());
const ten = (k, mh) => k.vt + ":" + mh;
const cap = (k, mh) => (st().cap[ten(k, mh)] ||= { gui: 0, dung: 0 });

// ----- Trạng thái của 1 lần lồng tiếng -----
let mhChot = null; // loại Gemini đang dùng cho video này
let daKhoa = false; // đã có gói đọc thành công (hoặc khôi phục từ audio đã lưu) → khoá loại + giọng
let giongChot = null;
let conCan = 0; // số gói còn phải đọc
let soMa = 0; // mã đang dùng (giữ nguyên tới khi mã đó không dùng được)
let soGoiXong = 0;
const maBo = new Set(); // mã sai / không có quyền / ký tự lạ (bỏ trong lần này)
const loaiBo = new Set(); // loại thử không được khi CHƯA khoá (bỏ trong lần này)
let loiMa = null;

export const moHinhDocChot = () => mhChot;
export const giongDocChot = () => giongChot || caiDat.giong;
// Bắt đầu lồng tiếng 1 video. coSan(mh) = số gói đã có audio lưu sẵn của loại đó (cùng giọng)
// → có thì khoá luôn loại đó (giữ đúng người đọc của các gói đã có), không thì chọn loại còn nhiều lượt nhất
export function batDauDocGemini(soDoan = 0, coSan = () => 0) {
  conCan = soDoan;
  soMa = 0;
  soGoiXong = 0;
  maBo.clear();
  loaiBo.clear();
  loiMa = null;
  tt = null;
  giongChot = caiDat.giong;
  mhChot = null;
  daKhoa = false;
  const daLuu = cacLoai().map((mh) => [mh, coSan(mh)]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1])[0];
  if (daLuu) {
    mhChot = daLuu[0];
    daKhoa = true;
    nhat(`GEMINI-TTS · khôi phục khoá ${mhChot} / ${giongChot} từ ${daLuu[1]} gói audio đã lưu · chỉ đổi mã, không đổi loại hay giọng`);
  } else {
    mhChot = chonLoai(dsMa().filter((k) => maHopLe(k.khoa)));
    if (mhChot) nhat(`GEMINI-TTS · thử ${mhChot} / ${giongChot} trước (loại còn nhiều lượt nhất theo ghi nhớ) · khoá sau gói đầu tiên đọc được`);
  }
}
// Gói lấy lại từ bộ nhớ (đúng loại + giọng đang khoá) → bớt 1 gói phải đọc
export function dungLaiDoan() {
  conCan = Math.max(0, conCan - 1);
  soGoiXong++;
}
// Đổi mã / bấm Lưu (có thể vừa nâng lên trả phí) → quên khoá tạm + hạn mức đã học. Hết lượt NGÀY thì vẫn giữ
// (bấm Làm lại không được xoá trạng thái hết ngày)
export function quenLuotDoc() {
  const d = st();
  for (const c of Object.values(d.cap)) delete c.khoaDen;
  d.hoc = {};
  luu();
}

// Danh sách mã đọc: ô "Mã Gemini riêng cho giọng đọc" (tối đa 20), không có thì dùng mã nghe & dịch
function dsMa() {
  const ds = dsKhoaDoc().length ? dsKhoaDoc() : [maNghe()].filter(Boolean);
  return ds.map((khoa, i) => ({ khoa, vt: vanTayMa(khoa), so: i + 1, tong: ds.length }));
}
const tenMa = (k) => (k.tong > 1 ? `mã ${k.so}/${k.tong}` : "mã đọc");
const cacLoai = () => (caiDat.mhDoc ? [caiDat.mhDoc] : MO_HINH_DOC);
const laTraPhi = (k) => !!st().traPhi[k.vt];
const biNgung = (k, mh) => (st().ngung[ten(k, mh)] || 0) > Date.now();
// Cặp còn dùng được hôm nay (chưa hết ngày, loại có, mã không hỏng) – chưa xét khoá tạm
const dungDuoc = (k, mh) => !maBo.has(k.vt) && !biNgung(k, mh) && !cap(k, mh).het;
// Ước tính lượt còn lại của 1 cặp (ít nhất 1 nếu chưa biết hạn mức thật – vẫn đáng thử)
function conLuot(k, mh) {
  if (!dungDuoc(k, mh)) return 0;
  if (laTraPhi(k)) return 1000;
  const hoc = st().hoc[ten(k, mh)];
  return Math.max(hoc ? 0 : 1, (hoc || LUOT_UOC) - cap(k, mh).dung);
}
// Chưa khoá: loại còn nhiều lượt nhất (bằng nhau thì theo thứ tự); bỏ các loại đã thử không được trong lần này
function chonLoai(cacMa) {
  const ds = cacLoai().filter((mh) => !loaiBo.has(mh)).map((mh, thuTu) => ({ mh, thuTu, n: cacMa.reduce((t, k) => t + conLuot(k, mh), 0) })).filter((x) => x.n > 0);
  ds.sort((a, b) => b.n - a.n || a.thuTu - b.thuTu);
  return ds[0]?.mh || null;
}
// Mã cho loại đó: giữ mã đang dùng nếu còn được, không thì mã còn nhiều lượt nhất; mọi mã đang khoá tạm → thời điểm mở sớm nhất
function chonMa(cacMa, mh) {
  const dung = cacMa.filter((k) => dungDuoc(k, mh));
  const san = dung.filter((k) => (cap(k, mh).khoaDen || 0) <= Date.now());
  const k = san.find((x) => x.so - 1 === soMa) || san.sort((a, b) => conLuot(b, mh) - conLuot(a, mh) || a.so - b.so)[0];
  if (k) return { k };
  return { moKhoa: dung.length ? Math.min(...dung.map((x) => cap(x, mh).khoaDen || 0)) : 0 };
}

// Gemini TTS luôn gửi tuần tự (1 yêu cầu mỗi lúc), kể cả mã trả phí
export const soLuongDocGemini = () => 1;

// Tổng lượt còn lại hôm nay (mọi mã, mọi loại). null = chưa biết chắc (có cặp chưa từng hết lượt) → cứ thử
export function luotDocConLai() {
  const cacMa = dsMa().filter((k) => maHopLe(k.khoa));
  let tong = 0, chuaBiet = false;
  for (const k of cacMa) for (const mh of cacLoai()) {
    if (!dungDuoc(k, mh)) continue;
    if (laTraPhi(k) || !st().hoc[ten(k, mh)]) chuaBiet = true;
    else tong += conLuot(k, mh);
  }
  return chuaBiet ? null : tong;
}

// Mô tả lượt đọc của 1 mã (cho nút 🔎 Kiểm tra các mã)
export function moTaLuotDoc(khoa) {
  const k = { khoa, vt: vanTayMa(khoa) };
  if (laTraPhi(k)) return "đọc: mã trả phí (không giới hạn 10 lượt/ngày)";
  const phan = cacLoai().filter((mh) => !biNgung(k, mh)).map((mh) => {
    const c = cap(k, mh), hoc = st().hoc[ten(k, mh)];
    const ngan = mh.replace(/^gemini-|-preview|-tts/g, "");
    return c.het ? `${ngan} hết` : `${ngan} ${c.dung}/${hoc || LUOT_UOC}${hoc ? "" : "~"}`;
  });
  const hetSach = phan.length && phan.every((p) => p.endsWith(" hết"));
  return `${hetSach ? "HẾT lượt đọc hôm nay · " : ""}đọc hôm nay: ${phan.join(" · ") || "chưa rõ"} (làm mới lúc ${gioLamMoiGemini()})`;
}

// ----- Ghi nhớ kết quả từng cặp -----
function ghiDung(k, mh) {
  const c = cap(k, mh);
  c.dung++;
  conCan = Math.max(0, conCan - 1);
  soGoiXong++;
  // Free Tier chỉ khoảng 10 lượt/ngày mỗi loại: đọc được hơn 15 lượt mà chưa hết → mã trả phí (chỉ để ước tính)
  if (c.dung > 15 && !st().hoc[ten(k, mh)]) st().traPhi[k.vt] = true;
  delete c.khoaDen;
  luu();
  demDung(`gm:${k.vt}:doc`, 1, ngayMy());
  if (!daKhoa) {
    daKhoa = true;
    nhat(`GEMINI-TTS · khoá ${mh} / ${giongChot} sau gói đầu tiên đọc được · gói sau chỉ đổi mã, không đổi loại hay giọng`);
  }
}
function ghiHetNgay(k, mh, hanMuc) {
  const c = cap(k, mh);
  c.het = true;
  if (hanMuc > 0) st().hoc[ten(k, mh)] = hanMuc;
  else if (c.dung > 0) st().hoc[ten(k, mh)] = c.dung;
  delete st().traPhi[k.vt];
  luu();
  nhat(`GEMINI-TTS · ${mh} · ${tenMa(k)} · hết lượt NGÀY của cặp mã + loại này → bỏ qua đến ${gioLamMoiGemini()} (mã/loại khác không bị ảnh hưởng)`);
}
function khoaTam(k, mh, giay, lyDo) {
  cap(k, mh).khoaDen = Date.now() + giay * 1000;
  luu();
  nhat(`GEMINI-TTS · ${mh} · ${tenMa(k)} · ${lyDo} → khoá tạm cặp này ${Math.round(giay)} giây, thử mã khác`);
}
function ghiNgung(k, mh) {
  st().ngung[ten(k, mh)] = Date.now() + 86400000;
  luu();
  nhat(`GEMINI-TTS · ${mh} · ${tenMa(k)} · Google báo không có loại này hoặc mã chưa có quyền → bỏ qua 1 ngày`);
}

// ----- Gọi API (adapter: đổi ở đây khi Google đổi giao thức) -----
function guiYeuCau(k, mh, chu, giong, tinHieu) {
  return fetch(`${API_GEMINI}/models/${mh}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": k.khoa },
    // Chỉ gửi đúng lời cần đọc: không số thứ tự, mốc giờ, nhãn, lời dặn (Gemini đời mới đọc to cả lời dặn)
    body: JSON.stringify({
      contents: [{ parts: [{ text: chu }] }],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: giong } } },
        ...(khongNhanSeed ? {} : ON_DINH),
      },
    }),
    signal: tinHieu,
  });
}
// Lấy âm thanh trong câu trả lời: WAV (Gemini 3.8), PCM 16 bit thô (loại cũ, "audio/L16;rate=24000"), MP3
async function docAmThanh(phan) {
  const mime = String(phan.inlineData.mimeType || ""), byte = tuBase64(phan.inlineData.data || "");
  if (!byte.length) throw Object.assign(new Error("Gemini trả âm thanh rỗng"), { ma: "KHONG_AUDIO" });
  const laWav = /wav/i.test(mime) || (byte.length > 12 && String.fromCharCode(...byte.subarray(0, 4)) === "RIFF");
  if (laWav) return docWav(byte);
  if (/mp3|mpeg/i.test(mime)) return { mau: await giaiMp3(byte), tanSo: 24000 };
  if (mime && !/l16|pcm/i.test(mime)) throw Object.assign(new Error("Gemini trả định dạng âm thanh chưa hỗ trợ: " + mime), { ma: "DINH_DANG" });
  const ban = byte.slice(0, byte.length & ~1);
  return { pcm: new Int16Array(ban.buffer), tanSo: Number(/rate=(\d+)/i.exec(mime)?.[1]) || 24000 };
}
// Tóm tắt lỗi để ghi nhật ký / báo người dùng (không có mã API)
const tomTat = (l) => [l.status && `HTTP ${l.status}`, l.trangThai, l.finishReason && `finishReason=${l.finishReason}`, l.blockReason && `blockReason=${l.blockReason}`, l.thongBao].filter(Boolean).join(" · ");

// Gửi 1 gói cho 1 cặp mã + loại. Trả về { am } khi đọc được; { doi } khi cặp này không dùng được lúc này
// (đã ghi nhớ, chọn mã khác); ném lỗi khi không nên thử mã khác (nội dung bị từ chối, sai đầu vào, chặn vị trí, đã dừng)
async function goiMot(k, mh, chu, nhan, tinHieuDung, het) {
  let lanThieuTieng = 0, choNganDaDung = false;
  for (;;) {
    if (tinHieuDung?.aborted) throw new DOMException("Đã dừng", "AbortError");
    const conGiay = (het - Date.now()) / 1000;
    if (conGiay <= 0) return { doi: true };
    const huy = new AbortController();
    const hen = setTimeout(() => huy.abort(), Math.min(gioiHan().yeuCau, conGiay) * 1000);
    const tinHieu = tinHieuDung ? AbortSignal.any([tinHieuDung, huy.signal]) : huy.signal;
    const bd = Date.now(), giay = () => ((Date.now() - bd) / 1000).toFixed(1);
    nhat(`GEMINI-TTS · ${mh} · ${giongChot} · ${tenMa(k)} · gửi tuần tự ${nhan} (còn ~${conLuot(k, mh)} lượt/ngày, ước tính)`);
    let r, j = {};
    try {
      cap(k, mh).gui++;
      luu();
      r = await guiYeuCau(k, mh, chu, giongChot, tinHieu);
      j = await r.json().catch(() => ({}));
    } catch (loi) {
      clearTimeout(hen);
      if (tinHieuDung?.aborted) throw new DOMException("Đã dừng", "AbortError");
      const quaLau = huy.signal.aborted;
      loiMa = { status: 0, trangThai: quaLau ? `quá ${Math.round(gioiHan().yeuCau)} giây` : "lỗi mạng", thongBao: quaLau ? "" : String(loi?.message || loi), mh, so: k.so };
      khoaTam(k, mh, gioiHan().khoaTam, `${loiMa.trangThai} sau ${giay()} giây`);
      return { doi: true };
    }
    clearTimeout(hen);
    if (tinHieuDung?.aborted) throw new DOMException("Đã dừng", "AbortError");
    const ung = j.candidates?.[0];
    const phan = ung?.content?.parts?.find((p) => p.inlineData?.data);
    if (r.ok && phan) {
      try {
        const am = await docAmThanh(phan);
        const soMau = (am.pcm || am.mau)?.length || 0;
        if (!soMau) throw Object.assign(new Error("không có mẫu âm thanh"), { ma: "KHONG_AUDIO" });
        ghiDung(k, mh);
        nhat(`GEMINI-TTS · ${nhan} · ${mh} / ${giongChot} · ${tenMa(k)} · xong sau ${giay()} giây · ${(phan.inlineData.data.length * 0.75) | 0} byte · ${(soMau / am.tanSo).toFixed(1)} giây audio mới`);
        return { am: { ...am, moHinh: mh, giong: giongChot } };
      } catch (loi) {
        loiMa = { status: r.status, trangThai: "HTTP 200 nhưng âm thanh không đọc được", thongBao: loi.message, mh, so: k.so };
        nhat(`GEMINI-TTS · ${nhan} · ${tomTat(loiMa)}`);
        if (loi.ma === "DINH_DANG") throw Object.assign(new Error("Gemini TTS: " + tomTat(loiMa)), { chiTiet: loiMa });
        if (++lanThieuTieng <= 1) continue;
        khoaTam(k, mh, gioiHan().khoaTam, "trả âm thanh hỏng 2 lần");
        return { doi: true };
      }
    }
    if (r.ok) {
      // HTTP 200 nhưng không có âm thanh: KHÔNG phải hết lượt. Bị từ chối rõ ràng → không gửi lặp qua mã khác
      const blockReason = j.promptFeedback?.blockReason || "", finishReason = ung?.finishReason || "";
      loiMa = { status: 200, trangThai: "không có audio", finishReason, blockReason, thongBao: j.promptFeedback?.blockReasonMessage || "", mh, so: k.so };
      nhat(`GEMINI-TTS · ${nhan} · ${tomTat(loiMa)}`);
      if (blockReason || /SAFETY|PROHIBITED|BLOCKLIST|SPII|RECITATION/i.test(finishReason))
        throw Object.assign(new Error(`Gemini từ chối đọc ${nhan} (${tomTat(loiMa)}). Sửa lời của đoạn này trong bảng lời thoại rồi bấm “🔁 Làm lại”.`), { chiTiet: loiMa, tuChoi: true });
      if (++lanThieuTieng <= 1) continue; // thiếu tiếng ngẫu nhiên → gửi lại 1 lần cùng mã
      khoaTam(k, mh, gioiHan().khoaTam, "trả lời không kèm audio 2 lần");
      return { doi: true };
    }
    const tb = String(j.error?.message || r.statusText || "");
    const chiTiet = JSON.stringify(j.error?.details || "");
    loiMa = { status: r.status, trangThai: j.error?.status || "", thongBao: tb.slice(0, 200), mh, so: k.so };
    nhat(`GEMINI-TTS · ${nhan} · ${mh} · ${tenMa(k)} · ${tomTat(loiMa)} (sau ${giay()} giây)`);
    if (r.status === 429) {
      const quota = /quotaId\":\"([^\"]+)/.exec(chiTiet)?.[1] || "";
      const tre = soGiayCho(j, r);
      if (quota) nhat(`GEMINI-TTS · giới hạn bị chạm: ${quota}${tre != null ? ` · Google bảo chờ ${Math.ceil(tre)} giây` : ""}`);
      if (/PerDay|requestsperday|per[ _-]?day|daily/i.test(quota + tb)) {
        const hanMuc = Number(/quotaValue\":\"?(\d+)/.exec(chiTiet)?.[1]) || 0;
        ghiHetNgay(k, mh, hanMuc);
        return { doi: true };
      }
      if (tre != null && tre <= CHO_NGAN && !choNganDaDung) {
        choNganDaDung = true;
        nhat(`GEMINI-TTS · chờ ${Math.ceil(tre)} giây rồi thử lại cùng ${tenMa(k)} 1 lần`);
        await cho(Math.ceil(tre) + 1, "long");
        continue;
      }
      khoaTam(k, mh, tre ?? gioiHan().khoaTam, "giới hạn mỗi phút (HTTP 429)");
      return { doi: true };
    }
    if (/location is not supported/i.test(tb))
      throw Object.assign(new Error("Google đang chặn Gemini theo vị trí mạng của bạn (thường do VPN/proxy hoặc mạng nước ngoài). Tắt VPN hoặc đổi mạng (wifi ↔ 4G) rồi thử lại. Mã Gemini vẫn đúng."), { status: 400, viTri: true });
    if (r.status === 401 || r.status === 403 || /API key not valid|API_KEY_INVALID|API key expired/i.test(tb + chiTiet)) {
      maBo.add(k.vt);
      nhat(`GEMINI-TTS · ${tenMa(k)} · mã sai / hết hạn / không có quyền → bỏ mã này trong lần này`);
      return { doi: true };
    }
    if (r.status === 404 || (r.status === 400 && /not found|not supported for|is not supported|unknown model/i.test(tb))) { ghiNgung(k, mh); return { doi: true }; }
    if (r.status === 400 && !khongNhanSeed && /seed/i.test(tb)) {
      khongNhanSeed = true;
      nhat(`GEMINI-TTS · ${mh} không nhận tuỳ chọn "seed" → gửi lại không kèm`);
      continue;
    }
    if (r.status >= 500) {
      khoaTam(k, mh, gioiHan().khoaTam, `Google quá tải / lỗi máy chủ (HTTP ${r.status})`);
      return { doi: true };
    }
    // Lỗi đầu vào (400 khác…): gửi mã khác cũng vậy → báo luôn, giữ nguyên nguyên nhân
    throw Object.assign(new Error(`Gemini TTS báo lỗi ${nhan}: ${tomTat(loiMa)}`), { status: r.status, chiTiet: loiMa });
  }
}
// Thời gian Google bảo chờ (giây): header Retry-After → retryDelay → "retry in / try again after …". null = không nói
function soGiayCho(j, r) {
  const doDai = (v) => [...String(v || "").matchAll(/(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)\b/gi)]
    .reduce((n, m) => n + Number(m[1]) * (/^h/i.test(m[2]) ? 3600 : /^m/i.test(m[2]) ? 60 : 1), 0);
  const tieuDe = r.headers?.get?.("retry-after");
  if (tieuDe) {
    const s = Number(tieuDe), ngay = Date.parse(tieuDe);
    if (Number.isFinite(s)) return Math.max(0, s);
    if (Number.isFinite(ngay)) return Math.max(0, (ngay - Date.now()) / 1000);
  }
  const tre = (j.error?.details || []).find((d) => d.retryDelay)?.retryDelay;
  if (tre) return doDai(tre);
  const m = /(?:retry|try again)\s+(?:in|after)\s+((?:\d+(?:\.\d+)?\s*(?:hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)\s*)+)/i.exec(j.error?.message || "");
  return m ? doDai(m[1]) : null;
}

// Tạm dừng (đã khoá loại + giọng): giữ audio, không đổi loại, không chuyển giọng
function tamDung(lyDo, hetLuot) {
  const goiY = hetLuot ? "Chờ hạn mức làm mới (lúc " + gioLamMoiGemini() + ") hoặc thêm mã thuộc dự án Google khác dùng được loại này" : "Thử lại sau ít phút hoặc thêm mã dùng được loại này";
  return Object.assign(new Error(`Tạm dừng lồng tiếng ${mhChot} / ${giongChot}: ${lyDo}. Đã giữ ${soGoiXong} gói audio đọc xong; không tự đổi loại Gemini hay giọng. ${goiY}, rồi bấm “🔁 Làm lại” để đọc tiếp các gói còn thiếu.${loiMa ? `\nLỗi cuối của Google: ${tomTat(loiMa)}` : ""}`), {
    tamDungTts: true, hetLuot: !!hetLuot, chiTiet: loiMa,
  });
}

// Đọc 1 gói → { pcm | mau, tanSo, moHinh, giong }. goi = { so, tong, start, end } để ghi nhật ký
export async function docGeminiTTS(chu, goi = {}, tinHieuDung = null) {
  const cacMa = dsMa();
  for (const k of cacMa) if (!maHopLe(k.khoa) && !maBo.has(k.vt)) {
    maBo.add(k.vt);
    loiMa = { trangThai: "mã có ký tự lạ", so: k.so };
    nhat(`GEMINI-TTS · bỏ qua ${tenMa(k)}: mã có ký tự lạ – xoá mã này trong ⚙️ rồi chép – dán lại`);
  }
  const nhan = goi.so ? `gói ${goi.so}/${goi.tong}` : "đoạn nghe thử";
  if (goi.so) nhat(`GEMINI-TTS · ${nhan} · mốc ${dongHo(goi.start)}–${dongHo(goi.end)} · ${chu.length} ký tự`);
  let het = Date.now() + gioiHan().goi * 1000; // tổng thời gian thử 1 gói (đổi loại khi chưa khoá thì tính lại)
  let daChoNgan = 0;
  for (;;) {
    if (tinHieuDung?.aborted) throw new DOMException("Đã dừng", "AbortError");
    if (cacMa.every((k) => maBo.has(k.vt))) {
      if (daKhoa) throw tamDung("mọi mã đều sai, hết hạn hoặc có ký tự lạ", false);
      throw loiMa?.trangThai === "mã có ký tự lạ" ? new Error(LOI_MA_LA) : Object.assign(new Error("Mã Gemini không đúng. Mở ⚙️ Cài đặt, dán lại mã."), { status: 401 });
    }
    const mh = mhChot;
    if (!mh) {
      const hetSach = cacLoai().every((m) => cacMa.every((k) => !dungDuoc(k, m)));
      throw Object.assign(new Error(hetSach ? "HET_NGAY" : `Gemini TTS chưa đọc được (${loiMa ? tomTat(loiMa) : "mọi loại đang bị khoá tạm"})`), { hetGemini: true, chiTiet: loiMa });
    }
    // Loại hiện tại không đọc được trên mọi mã
    const khongDuoc = (lyDo, hetLuot) => {
      if (daKhoa) throw tamDung(lyDo, hetLuot);
      // Chưa có gói nào thành công → được thử loại khác (chưa có audio nào nên không lẫn giọng)
      loaiBo.add(mh);
      mhChot = chonLoai(cacMa);
      het = Date.now() + gioiHan().goi * 1000;
      daChoNgan = 0;
      nhat(`GEMINI-TTS · ${mh}: ${lyDo} · chưa có gói nào đọc được nên ${mhChot ? `thử ${mhChot}` : "chuyển dịch vụ giọng kế tiếp"}`);
    };
    const dung = cacMa.filter((k) => dungDuoc(k, mh));
    if (!dung.length) {
      const hetNgay = cacMa.some((k) => cap(k, mh).het);
      khongDuoc(hetNgay ? "đã hết lượt hôm nay trên mọi mã dùng được" : "không dùng được trên các mã hiện có", hetNgay);
      continue;
    }
    if (Date.now() > het) { khongDuoc(`thử quá ${gioiHan().goi} giây cho ${nhan} mà chưa đọc được`, false); continue; }
    const { k, moKhoa } = chonMa(cacMa, mh);
    if (!k) {
      const giay = Math.max(1, Math.ceil((moKhoa - Date.now()) / 1000));
      if (giay > CHO_NGAN || daChoNgan + giay > CHO_NGAN) { khongDuoc(`mọi mã đang bị khoá tạm (mở lại sau ${giay} giây)`, false); continue; }
      nhat(`GEMINI-TTS · ${mh}: mọi mã đang bị khoá tạm → chờ ${giay} giây`);
      daChoNgan += giay;
      await cho(giay, "long");
      continue;
    }
    if (k.so - 1 !== soMa) {
      nhat(`GEMINI-TTS · chuyển sang ${tenMa(k)} (giữ ${mh} / ${giongChot})`);
      soMa = k.so - 1;
    }
    const kq = await goiMot(k, mh, chu, nhan, tinHieuDung, het);
    if (kq.am) return kq.am;
  }
}
