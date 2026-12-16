// Bộ kiểm tra đầy đủ app PhaHa lồng tiếng (mọi dịch vụ giả lập)
const CONG = Number(process.env.CONG) || 8780; // chạy 2 lượt kiểm tra cùng lúc thì đổi cổng
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const THU_MUC = path.dirname(fileURLToPath(import.meta.url));
const { chromium } = await import(process.env.PLAYWRIGHT || "/opt/node-tools/node_modules/playwright/index.mjs");
const ROOT = path.resolve(THU_MUC, "../..");
const S = process.env.S || path.join(THU_MUC, "du-lieu"), NM = `${S}/mdx/node_modules`;
const types = {".html":"text/html",".js":"text/javascript",".mjs":"text/javascript",".css":"text/css",".json":"application/json",".png":"image/png",".svg":"image/svg+xml",".wasm":"application/wasm"};
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html"));
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, {"Content-Type": types[path.extname(f)]||"application/octet-stream","Content-Length":fs.statSync(f).size}); fs.createReadStream(f).pipe(r); }).listen(CONG);
const b = await chromium.launch();
const J = {"Access-Control-Allow-Origin":"*","Content-Type":"application/json"};
// WAV đầy đủ (đầu RIFF 44 byte) như Gemini 3.8 TTS trả về
const wavTu = (d) => { const h = Buffer.alloc(44); h.write("RIFF", 0); h.writeUInt32LE(36 + d.length, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(24000, 24); h.writeUInt32LE(48000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(d.length, 40); return Buffer.concat([h, d]); };
const pcm = (giay) => { const n = Math.round(24000*giay); const x = Buffer.alloc(n*2); for (let i=0;i<n;i++) x.writeInt16LE(Math.round(Math.sin(i/24000*2*Math.PI*440)*9000), i*2); return x; };
const wav = (p) => { const h = Buffer.alloc(44); h.write("RIFF",0); h.writeUInt32LE(36+p.length,4); h.write("WAVE",8); h.write("fmt ",12); h.writeUInt32LE(16,16); h.writeUInt16LE(1,20); h.writeUInt16LE(1,22); h.writeUInt32LE(24000,24); h.writeUInt32LE(48000,28); h.writeUInt16LE(2,32); h.writeUInt16LE(16,34); h.write("data",36); h.writeUInt32LE(p.length,40); return Buffer.concat([h,p]); };
const CAU = [{start:1,end:3,zh:"你好朋友",vi:"Xin chào bạn của tôi"},{start:4,end:5.5,zh:"谢谢",vi:"Cảm ơn bạn nhiều lắm"},{start:5.8,end:7,zh:"好",vi:"Được"},{start:7.5,end:8.8,zh:"再见",vi:"Tạm biệt"}];
// Câu cách nhau > 1,2 giây → Gemini đọc thành nhiều đoạn (không gộp được)
const CAU_THUA = CAU.map((c, i) => ({ ...c, start: c.start + i * 1.5, end: c.end + i * 1.5 }));
const SEG = [{start:1,end:3,text:"你好朋友",no_speech_prob:0.01,avg_logprob:-0.2},{start:4,end:5.5,text:"请不吝点赞订阅",no_speech_prob:0.1,avg_logprob:-0.3},{start:5.8,end:7,text:"谢谢",no_speech_prob:0.01,avg_logprob:-0.2}];
const DICH = JSON.stringify({"1":"Chào bạn","2":"Cảm ơn"});

async function chay(ten, o) {
  const p = await b.newPage({ viewport: { width: 400, height: 900 }, acceptDownloads: true, ...(o.mac ? { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36" } : {}) });
  const loiTrang = [], goi = {}; const dem = (k, n = 1) => (goi[k] = (goi[k] || 0) + n);
  p.on("pageerror", (e) => loiTrang.push(e.message));
  // Máy chủ VieNeu trên Mac (giả lập): vnTat = chưa bật (từ chối kết nối)
  await p.route("http://127.0.0.1:8765/**", (rt) => { const u = rt.request().url(); if (o.vnTat) return rt.abort("connectionrefused");
    if (u.endsWith("/giong")) { dem("vnGiong"); return rt.fulfill({ headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" }, body: JSON.stringify({ giong: [{ ten: "pham_tuyen", nhan: "Phạm Tuyên (Bắc)" }, { ten: "mai_anh", nhan: "Mai Anh (Nam)" }] }) }); }
    if (u.endsWith("/doc")) { dem("vnDoc"); goi.vnGiongGui = JSON.parse(rt.request().postData() || "{}").giong; const d = pcm(1); const h = Buffer.alloc(44); h.write("RIFF", 0); h.writeUInt32LE(36 + d.length, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(24000, 24); h.writeUInt32LE(48000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(d.length, 40);
      return rt.fulfill({ headers: { "Content-Type": "audio/wav", "Access-Control-Allow-Origin": "*" }, body: Buffer.concat([h, d]) }); }
    return rt.fulfill({ status: 404, body: "" }); });
  if (o.mayOom) await p.addInitScript(() => {
    // Giả lập iPhone: lần đầu mở giọng máy báo hết bộ nhớ, lần sau mới chạy được
    const W = window.Worker; let lan = 0;
    window.Worker = function (url, opt) {
      if (String(url).includes("doc-may.js") && lan++ === 0) {
        const gia = { onmessage: null, onerror: null, terminate() {}, postMessage({ id }) { setTimeout(() => gia.onmessage?.({ data: { id, loi: "no available backend found. ERR: [wasm] RangeError: Out of memory" } }), 10); } };
        return gia;
      }
      return new W(url, opt);
    };
  });
  if (o.chanLoa) await p.addInitScript(() => {
    // Giả lập iPhone: chỉ cho phát tiếng trong 300ms sau khi bấm
    let bam = 0; window.__phat = [];
    addEventListener("click", () => (bam = Date.now()), true);
    HTMLMediaElement.prototype.play = function () {
      const ok = Date.now() - bam < 300;
      window.__phat.push((ok ? "ok:" : "chan:") + (this.src.startsWith("blob:") ? "blob" : "khac"));
      return ok ? Promise.resolve() : Promise.reject(new DOMException("not allowed", "NotAllowedError"));
    };
  });
  await p.route("https://unpkg.com/**", (rt) => { const u = rt.request().url();
    if (!u.includes("mediabunny")) return rt.abort();
    rt.fulfill({ path: `${NM}/mediabunny/dist/bundles/${u.split("/").pop()}`, headers: { "Access-Control-Allow-Origin": "*", "Content-Type": "text/javascript" } }); });
  await p.route("https://cdn.jsdelivr.net/**", (rt) => { const u = rt.request().url(); let f;
    if (u.includes("@ffmpeg/core")) f = `${S}/core/package/dist/esm/${u.split("/").pop()}`;
    else if (u.includes("onnxruntime-web")) { if (o.ort === "404") return rt.fulfill({ status: 404, body: "" }); f = `${NM}/onnxruntime-web/dist/${u.split("/dist/")[1]}`; }
    else if (u.includes("mediabunny")) { if (o.mbKet) return; f = `${NM}/mediabunny/dist/bundles/${u.split("/").pop()}`; } // mbKet: jsDelivr không trả lời

    else if (u.includes("piper-wasm")) f = `${S}/piper/pw/package/build/${u.split("/").pop()}`;
    if (!f) return rt.abort();
    rt.fulfill({ path: f, headers: { "Access-Control-Allow-Origin": "*", "Content-Type": f.endsWith("wasm") ? "application/wasm" : "text/javascript" } }); });
  if (o.hinhAvcPc) await p.route("**/avc-pc.mp4", (rt) => rt.fulfill({ contentType: "video/mp4", body: fs.readFileSync(`${S}/avc-pc.mp4`) }));
  // AI tách nhạc "hỏng": trả lại nguyên tiếng gốc (giọng còn nguyên trong nhạc nền)
  if (o.tachSot) await p.route("**/dich-video/tach-nhac.js", (rt) => rt.fulfill({ contentType: "text/javascript", body: `self.onmessage = (e) => { const wav = e.data.wav, n = (wav.byteLength - 44) >> 2, v = new DataView(wav);
    const chu = (o, s) => [...s].forEach((k, i) => v.setUint8(o + i, k.charCodeAt(0)));
    chu(0, "RIFF"); v.setUint32(4, 36 + n * 4, true); chu(8, "WAVE"); chu(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
    v.setUint32(24, 44100, true); v.setUint32(28, 176400, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); chu(36, "data"); v.setUint32(40, n * 4, true);
    self.postMessage({ loai: "xong", wav }, [wav]); };` }));
  if (o.hinhAvcPc) await p.route("**/dich-video/lop-phu.js", async (rt) => {
    // Giả lập iPhone: bộ mã hoá trình duyệt trả hình H.264 bị ghi nhầm "dải màu đầy đủ"
    const goc = fs.readFileSync(path.join(ROOT, "dich-video/lop-phu.js"), "utf8").replace("export async function xuatHinh(", "async function xuatHinhCu(");
    rt.fulfill({ contentType: "text/javascript", body: goc + `\nexport async function xuatHinh() { const b = await (await fetch("/avc-pc.mp4")).blob(); return { blob: b, codec: "avc", W: 320, H: 240 }; }` });
  });
  await p.route("https://fonts.googleapis.com/**", (rt) => rt.fulfill({ status: 200, contentType: "text/css", body: "" }));
  await p.route("https://generativelanguage.googleapis.com/**", async (rt) => { const u = rt.request().url(); const body = JSON.parse(rt.request().postData() || "{}");
    const khoaGui = rt.request().headers()["x-goog-api-key"];
    if (u.includes("tts")) (goi.khoaDoc ||= new Set()).add(khoaGui); else (goi.khoaNghe ||= new Set()).add(khoaGui);
    if (u.includes("tts")) { const g = body.generationConfig || {}; (goi.ttsOnDinh ||= []).push(`${g.temperature ?? "-"}/${g.seed ?? "-"}`);
      (goi.ttsChu ||= []).push(body.contents?.[0]?.parts?.[0]?.text || ""); (goi.ttsGiong ||= []).push(g.speechConfig?.voiceConfig?.prebuiltVoiceConfig?.voiceName || "");
      if (o.ttsCham) await new Promise((x) => setTimeout(x, o.ttsCham));
      if (o.ttsKhongAudio?.includes(khoaGui)) { dem("gemTTS"); return rt.fulfill({ headers: J, body: JSON.stringify({ candidates: [{ finishReason: "OTHER", content: { parts: [] } }] }) }); }
      if (o.ttsTuChoi) { dem("gemTTS"); return rt.fulfill({ headers: J, body: JSON.stringify({ promptFeedback: { blockReason: "PROHIBITED_CONTENT" }, candidates: [] }) }); }
      if (o.tts400) { dem("gemTTS"); return rt.fulfill({ status: 400, headers: J, body: JSON.stringify({ error: { code: 400, status: "INVALID_ARGUMENT", message: "Request contains an invalid argument: text too long" } }) }); }
      if (o.tuChoiSeed && g.seed != null) { dem("gemTTS"); return rt.fulfill({ status: 400, headers: J, body: JSON.stringify({ error: { code: 400, message: 'Invalid JSON payload received. Unknown name "seed" at generation_config' } }) }); } }
    if (u.includes("tts") && o.tts503?.test(u)) { dem("gemTTS"); return rt.fulfill({ status: 503, headers: J, body: JSON.stringify({ error: { code: 503, message: "This model is currently experiencing high demand." } }) }); }
    if (u.includes("tts") && o.gemPhutNgan?.[khoaGui] && !goi["phutNgan:" + khoaGui]) { dem("phutNgan:" + khoaGui); dem("gemTTS"); return rt.fulfill({ status: 429, headers: J, body: JSON.stringify({ error: { message: "You exceeded your current quota", details: [{ violations: [{ quotaId: "GenerateRequestsPerMinutePerProjectPerModel-FreeTier" }] }, { retryDelay: o.gemPhutNgan[khoaGui] + "s" }] } }) }); }
    if (u.includes("tts") && (o.gemPhut || []).includes(khoaGui)) { dem("gemTTS"); return rt.fulfill({ status: 429, headers: J, body: JSON.stringify({ error: { message: "You exceeded your current quota", details: [{ violations: [{ quotaId: "GenerateRequestsPerMinutePerProjectPerModel-FreeTier" }] }, { retryDelay: "45s" }] } }) }); }
    if (u.includes("tts") && o.tts404 && o.tts404.test(u) && khoaGui !== "KD" && !(o.maDocTot || []).includes(khoaGui)) { dem("gemTTS"); return rt.fulfill({ status: 404, headers: J, body: JSON.stringify({ error: { code: 404, message: "models/x is not found for API version v1beta, or is not supported for generateContent." } }) }); }
    if (u.includes("tts") && o.gemHetSau?.[khoaGui] && u.includes(o.gemHetSau[khoaGui].mh) && (dem("ttsTot:" + khoaGui), goi["ttsTot:" + khoaGui]) > o.gemHetSau[khoaGui].sau) { dem("gemTTS"); return rt.fulfill({ status: 429, headers: J, body: JSON.stringify({ error: { message: "You exceeded your current quota", details: [{ violations: [{ quotaId: "GenerateRequestsPerDayPerProjectPerModel-FreeTier" }] }] } }) }); }
    if (u.includes("tts") && o.gemTTS === "het" && khoaGui !== "KD" && !(o.maDocTot || []).includes(khoaGui)) { dem("gemTTS"); return rt.fulfill({ status: 429, headers: J, body: JSON.stringify({ error: { message: "You exceeded your current quota", details: [{ violations: [{ quotaId: "GenerateRequestsPerDayPerProjectPerModel-FreeTier" }] }] } }) }); }
    if (u.includes("tts")) (goi.mhDoc ||= []).push(/models\/([^:]+):/.exec(u)?.[1]);
    if (u.includes("tts")) { goi.ttsDangGoi = (goi.ttsDangGoi || 0) + 1; goi.ttsDongThoi = Math.max(goi.ttsDongThoi || 0, goi.ttsDangGoi); await new Promise((x) => setTimeout(x, 150)); goi.ttsDangGoi--; }
    if (u.includes("tts")) { dem("gemTTS"); const t = JSON.parse(rt.request().postData() || "{}").contents?.[0]?.parts?.[0]?.text || ""; if (/^Đọc bằng|tiếng Việt, giọng/.test(t)) goi.gemTTSLoiDan = t.slice(0, 60); return rt.fulfill({ headers: J, body: JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: "audio/L16;codec=pcm;rate=24000", data: (o.ttsWav ? wavTu(pcm(o.ttsDai ? t.length * o.ttsDai : 2)) : pcm(o.ttsDai ? t.length * o.ttsDai : 2)).toString("base64"), ...(o.ttsWav ? { mimeType: "audio/wav" } : {}) } }] } }] }) }); }
    dem("gemNghe");
    { const t = JSON.stringify(JSON.parse(rt.request().postData() || "{}").contents || ""); if (/Quy tắc riêng/.test(t)) goi.gemQuyTac = (/Quy tắc riêng[^\\]*\\n([^\\]*)/.exec(t) || [])[1] || "có"; }
    if (o.gemini === "het") return rt.fulfill({ status: 429, headers: J, body: JSON.stringify({ error: { message: "You exceeded your current quota", details: [{ violations: [{ quotaId: "GenerateRequestsPerDayPerProjectPerModel-FreeTier" }] }] } }) });
    if (o.gemCham) await new Promise((r) => setTimeout(r, o.gemCham));
    rt.fulfill({ headers: J, body: JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(o.cau || CAU) }] } }] }) }); });
  await p.route("https://texttospeech.googleapis.com/**", (rt) => { const u = rt.request().url(); dem("gc");
    if (u.includes("voices")) return rt.fulfill({ headers: J, body: JSON.stringify({ voices: [{ name: "vi-VN-Chirp3-HD-Aoede", languageCodes: ["vi-VN"], ssmlGender: "FEMALE" }, { name: "vi-VN-Wavenet-B", languageCodes: ["vi-VN"], ssmlGender: "MALE" }] }) });
    rt.fulfill({ headers: J, body: JSON.stringify({ audioContent: wav(pcm(1.5)).toString("base64") }) }); });
  await p.route("https://southeastasia.tts.speech.microsoft.com/**", (rt) => { const u = rt.request().url(); dem("azTTS");
    if (u.includes("voices/list")) return rt.fulfill({ headers: J, body: JSON.stringify([{ ShortName: "en-US-AvaMultilingualNeural", Locale: "en-US", Gender: "Female", DisplayName: "Ava", SecondaryLocaleList: ["vi-VN", "fr-FR"] }, { ShortName: "en-US-Guy", Locale: "en-US", Gender: "Male", DisplayName: "Guy" }, { ShortName: "vi-VN-HoaiMyNeural", Locale: "vi-VN", Gender: "Female", LocalName: "Hoài My" }]) });
    goi.azSsml = rt.request().postData();
    if (o.azHet) return rt.fulfill({ status: 403, headers: J, body: "quota exceeded" });
    rt.fulfill({ headers: { "Access-Control-Allow-Origin": "*", "Content-Type": "audio/wav" }, body: wav(pcm(1.5)) }); });
  await p.route("https://southeastasia.api.cognitive.microsoft.com/**", (rt) => { dem("azNghe"); rt.fulfill({ headers: J, body: JSON.stringify({ phrases: [{ offsetMilliseconds: 1000, durationMilliseconds: 2000, text: "你好朋友" }, { offsetMilliseconds: 5800, durationMilliseconds: 1200, text: "谢谢" }] }) }); });
  let elDang = 0, elMax = 0, elXong = 0;
  await p.route("https://api.elevenlabs.io/**", async (rt) => { const u = rt.request().url();
    if (u.endsWith("/voices")) return rt.fulfill({ headers: J, body: JSON.stringify({ voices: o.elKhongViet ? [{ voice_id: "v2", name: "Adam", labels: { gender: "male" } }] : [{ voice_id: "v1", name: "Linh", labels: { language: "vi", gender: "female" } }] }) });
    if (u.endsWith("/user/subscription")) return rt.fulfill({ headers: J, body: JSON.stringify({ character_count: o.elDaDung ?? 2500, character_limit: 10000, next_character_count_reset_unix: 1793000000 }) });
    if (u.includes("/shared-voices")) { dem("elThuVien"); return rt.fulfill({ headers: J, body: JSON.stringify({ voices: [{ public_owner_id: "own1", voice_id: "sv1", name: "Mai", gender: "female" }, { public_owner_id: "own2", voice_id: "sv2", name: "Tuấn", gender: "male" }] }) }); }
    if (u.includes("/voices/add/")) { dem("elThem"); goi.elThemUrl = u; return rt.fulfill({ headers: J, body: JSON.stringify({ voice_id: "v9" }) }); }
    dem("el"); goi.elGiong = u.split("/text-to-speech/")[1]?.split("?")[0];
    if (o.elHet !== undefined && elXong >= o.elHet) return rt.fulfill({ status: 401, headers: J, body: JSON.stringify({ detail: { status: "quota_exceeded", message: "quota" } }) });
    if (++elDang > 2) { elDang--; dem("el429"); return rt.fulfill({ status: 429, headers: J, body: JSON.stringify({ detail: { code: "concurrent_limit_exceeded", message: "Too many concurrent requests" } }) }); }
    elMax = Math.max(elMax, elDang); await new Promise((r) => setTimeout(r, 200)); elDang--; elXong++;
    rt.fulfill({ headers: { ...J, "Content-Type": "application/octet-stream" }, body: pcm(1.5) }); });
  await p.route("https://api.groq.com/**", async (rt) => { const u = rt.request().url();
    if (o.groq === "chan") return rt.abort();
    dem("groq");
    if (o.groq === "het") return rt.fulfill({ status: 429, headers: J, body: JSON.stringify({ error: { message: "Rate limit reached: requests per day" } }) });
    if (u.includes("transcriptions") && o.soCau) {
      // Video dài: sinh đều câu theo độ dài đoạn âm thanh gửi lên (WAV 16.000 mẫu/giây, 2 byte/mẫu)
      const dai = Math.max(1, (rt.request().postDataBuffer().length - 600) / 32000);
      const n = Math.max(1, Math.round((o.soCau * dai) / o.daiGiay)), buoc = dai / n;
      dem("groqCau", n);
      const seg = Array.from({ length: n }, (_, k) => ({ start: +(k * buoc + 0.05).toFixed(2), end: +(k * buoc + buoc * 0.85).toFixed(2), text: "这是测试句子" + "一二三四五六七八九十"[k % 10] + "号内容", no_speech_prob: 0.01, avg_logprob: -0.2 }));
      return rt.fulfill({ headers: J, body: JSON.stringify({ segments: seg }) });
    }
    if (u.includes("transcriptions")) { const gy = /name="prompt"\r\n\r\n([^\r]*)/.exec(rt.request().postDataBuffer()?.toString() || ""); if (gy) goi.groqGoiY = gy[1]; goi.groqTheoChu = /timestamp_granularities/.test(rt.request().postDataBuffer()?.toString() || "");
      if (o.groqTuChoiChu && goi.groqTheoChu) return rt.fulfill({ status: 400, headers: J, body: JSON.stringify({ error: { message: "timestamp_granularities is not supported" } }) });
      return rt.fulfill({ headers: J, body: JSON.stringify({ segments: SEG, ...(o.groqChu ? { words: o.groqChu } : {}) }) }); }
    rt.fulfill({ headers: J, body: JSON.stringify({ choices: [{ message: { content: o.groqMang ? '["Chào bạn","Cảm ơn"]' : "<think>x</think>" + DICH } }] }) }); });
  await p.route("https://viec-hom-nay-nhac.phamduycuong1604.workers.dev/**", async (rt) => { const u = rt.request().url(); const h = rt.request().headers();
    if (rt.request().method() === "OPTIONS") return rt.fulfill({ status: 204, headers: { ...J, "Access-Control-Allow-Headers": "*" } });
    if (u.endsWith("/tai-khoan/toi")) {
      dem("hoiToi");
      if (o.hetHanRoi || (o.hetHanSau && goi.hoiToi > o.hetHanSau)) return rt.fulfill({ status: 401, headers: J, body: JSON.stringify({ loi: 'Tài khoản "lan" đã hết hạn dùng từ ngày 01/10/2026. Liên hệ chủ app để gia hạn.' }) });
      const la = goi.dangNhapLa || (o.khongChu ? "lan" : "chu"); // đúng người vừa đăng nhập (như máy chủ thật)
      return rt.fulfill({ headers: J, body: JSON.stringify({ ten: la, quanTri: la === "chu", hetHan: la === "chu" ? null : Date.now() + 30 * 864e5 }) });
    }
    if (u.endsWith("/tai-khoan/dang-nhap")) {
      const b = JSON.parse(rt.request().postData() || "{}");
      if ((b.ten === "lan" && b.matKhau === "123456") || (b.ten === "chu" && b.matKhau === "matkhau1")) goi.dangNhapLa = b.ten;
      if (b.ten === "lan" && b.matKhau === "123456") return rt.fulfill({ headers: J, body: JSON.stringify({ ve: "VE", ten: "lan", quanTri: false, hetHan: Date.now() + 30 * 864e5 }) });
      if (b.ten === "chu" && b.matKhau === "matkhau1") return rt.fulfill({ headers: J, body: JSON.stringify({ ve: "VE", ten: "chu", quanTri: true, hetHan: null }) });
      return rt.fulfill({ status: 401, headers: J, body: JSON.stringify({ loi: "Sai tên đăng nhập hoặc mật khẩu" }) });
    }
    if (!u.includes("/ai/")) return rt.fulfill({ headers: J, body: "{}" });
    dem("cf");
    if (o.khongChu) { dem("mayChuBiGoi"); return rt.fulfill({ status: 403, headers: J, body: JSON.stringify({ loi: "Máy chủ PHAHA chỉ dành cho chủ app." }) }); }
    if (h["x-ve"] !== "VE") return rt.fulfill({ status: 401, headers: J, body: JSON.stringify({ loi: "Cần đăng nhập" }) });
    if (u.endsWith("/ai/rednote")) { dem("rnTim"); goi.rnLink = JSON.parse(rt.request().postData()).link;
      if (o.link === "anh") return rt.fulfill({ status: 404, headers: J, body: JSON.stringify({ loi: "Bài RedNote này là ảnh, không có video." }) });
      return rt.fulfill({ headers: J, body: JSON.stringify({ cacLink: ["https://sns-video-bd.xhscdn.com/a.mp4"], tieuDe: "调色/教程" }) }); }
    if (u.endsWith("/ai/rednote-tai")) { dem("rnTai"); goi.rnCacLink = JSON.parse(rt.request().postData()).cacLink;
      return rt.fulfill({ headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Expose-Headers": "Content-Length", "Content-Type": "video/mp4" }, body: fs.readFileSync(`${S}/${o.video || "thu-vp9.mp4"}`) }); }
    if (u.endsWith("/ai/edge")) { dem("edge"); goi.edgeGiong = JSON.parse(rt.request().postData()).voice;
      if (o.edge === "roi" && /Cảm ơn/.test(JSON.parse(rt.request().postData()).text)) { dem("edgeRoi"); return rt.fulfill({ status: 502, headers: J, body: JSON.stringify({ loi: "Edge đóng kết nối (mã 1006 WebSocket disconnected without sending Close frame.; nhận: turn.start,response)" }) }); }
      if (o.edge === "hong") return rt.fulfill({ status: 502, headers: J, body: JSON.stringify({ loi: "Edge từ chối kết nối (mã 403)" }) });
      return rt.fulfill({ headers: { "Access-Control-Allow-Origin": "*", "Content-Type": "audio/mpeg" }, body: fs.readFileSync(`${S}/sine.mp3`) }); }
    if (u.endsWith("/ai/chuyen") && h["x-dich-den"].includes("api.fish.audio")) { const d = h["x-dich-den"];
      if (d.includes("/model?")) { dem("fishDs"); return rt.fulfill({ headers: J, body: JSON.stringify({ items: [{ _id: "f1", title: "Giọng Nữ Miền Bắc", languages: ["vi"], task_count: 5000 }, { _id: "f2", title: "Nam MC", languages: ["vi"], task_count: 9000 }] }) }); }
      if (d.includes("/wallet/")) return rt.fulfill({ headers: J, body: JSON.stringify({ credit: "12.5" }) });
      dem("fish"); goi.fishModel = h["model"]; goi.fishGiong = JSON.parse(rt.request().postData()).reference_id;
      if (o.fishHet) return rt.fulfill({ status: 402, headers: J, body: JSON.stringify({ message: "Insufficient balance" }) });
      return rt.fulfill({ headers: { "Access-Control-Allow-Origin": "*", "Content-Type": "audio/wav" }, body: wav(pcm(1.5)) }); }
    if (u.endsWith("/ai/chuyen")) { const d = h["x-dich-den"]; return rt.fulfill({ headers: J, body: JSON.stringify(d.includes("transcriptions") ? { segments: SEG } : { choices: [{ message: { content: DICH } }] }) }); }
    if (o.cf === "hong") return rt.fulfill({ status: 400, headers: J, body: JSON.stringify({ loi: "neurons exhausted" }) });
    if (u.endsWith("/ai/nghe")) return rt.fulfill({ headers: J, body: JSON.stringify({ segments: SEG }) });
    rt.fulfill({ headers: J, body: JSON.stringify({ text: DICH }) }); });
  await p.route("https://viettelai.vn/**", async (rt) => { dem("vt");
    if (rt.request().method() === "OPTIONS") return rt.fulfill({ status: 204, headers: { ...J, "Access-Control-Allow-Headers": "*" } });
    const b = JSON.parse(rt.request().postData()); goi.vtGiong = b.voice; goi.vtDinhDang = b.tts_return_option;
    if (!b.text) { dem("vtRong"); return rt.fulfill({ status: 400, headers: J, body: JSON.stringify({ code: 400, en_message: "Not empty text" }) }); }
    if (b.token === "vt-het") return rt.fulfill({ status: 403, headers: J, body: JSON.stringify({ code: 403, en_message: "Total unit for this request greater than your remaining unit. Please upgrade your package to keep continue service", vi_message: "Hạn mức sử dụng của Request vượt quá số hạn mức còn lại" }) });
    if (b.token !== "vt-ok") return rt.fulfill({ status: 401, headers: J, body: JSON.stringify({ message: "Invalid token" }) });
    rt.fulfill({ headers: { "Access-Control-Allow-Origin": "*", "Content-Type": "audio/mpeg" }, body: fs.readFileSync(`${S}/sine.mp3`) }); });
  let fptCho = {};
  await p.route("https://api.fpt.ai/**", async (rt) => { const h = rt.request().headers(); dem("fpt");
    if (rt.request().method() === "OPTIONS") return rt.fulfill({ status: 204, headers: { ...J, "Access-Control-Allow-Headers": "*" } });
    goi.fptGiong = h.voice;
    if (h["api-key"] !== "fk-fpt") return rt.fulfill({ status: 401, headers: J, body: JSON.stringify({ message: "Invalid API key" }) });
    const id = Math.random().toString(36).slice(2); fptCho[id] = 0;
    rt.fulfill({ headers: J, body: JSON.stringify({ async: `https://file01.fpt.ai/text2speech-v5/short/${id}.mp3`, error: 0, message: "ok", request_id: id }) }); });
  await p.route("https://file01.fpt.ai/**", (rt) => { const id = rt.request().url().split("/").pop().replace(".mp3", "");
    if ((fptCho[id] = (fptCho[id] || 0) + 1) < 2) return rt.fulfill({ status: 404, headers: { "Access-Control-Allow-Origin": "*" }, body: "" });
    rt.fulfill({ headers: { "Access-Control-Allow-Origin": "*", "Content-Type": "audio/mpeg" }, body: fs.readFileSync(`${S}/sine.mp3`) }); });
  await p.route("https://api.deepseek.com/**", async (rt) => { const u = rt.request().url(); dem("ds");
    if (rt.request().method() === "OPTIONS") return rt.fulfill({ status: 204, headers: { ...J, "Access-Control-Allow-Headers": "*" } });
    if (u.endsWith("/user/balance")) return rt.fulfill({ headers: J, body: JSON.stringify({ is_available: !o.dsHet, balance_infos: [{ currency: "USD", total_balance: o.dsHet ? "0.00" : "1.98" }] }) });
    if (o.dsSai) return rt.fulfill({ status: 401, headers: J, body: JSON.stringify({ error: { message: "Authentication Fails, Your api key: ****8NHQ is invalid" } }) });
    if (o.dsHet) return rt.fulfill({ status: 402, headers: J, body: JSON.stringify({ error: { message: "Insufficient Balance" } }) });
    const b = JSON.parse(rt.request().postData()); goi.dsModel = b.model; goi.dsJson = b.response_format?.type;
    goi.dsLoiDan = b.messages?.[0]?.content?.slice(0, 400);
    if (/BẮT BUỘC|Chủ đề/.test(b.messages?.[0]?.content || "")) goi.dsThem = b.messages[0].content.split("\n\n").slice(1).join(" | ");
    const dongDs = (b.messages?.[1]?.content || "").split("\n").map((l) => /^(\d+)\. \([\d.]+s\) (.*)$/.exec(l)).filter(Boolean);
    if (o.dsChep) { dem("dsChep"); return rt.fulfill({ headers: J, body: JSON.stringify({ choices: [{ message: { content: JSON.stringify(Object.fromEntries(dongDs.map((m) => [m[1], m[2]]))) } }] }) }); }
    if (o.dsDang === "du") { dem("dsCau", dongDs.length); return rt.fulfill({ headers: J, body: JSON.stringify({ choices: [{ message: { content: JSON.stringify(Object.fromEntries(dongDs.map((m) => [m[1], "Đây là câu thử nghiệm số " + m[1] + " đã dịch xong"]))) } }] }) }); }
    if (o.dsDang === "boc") return rt.fulfill({ headers: J, body: JSON.stringify({ choices: [{ message: { content: JSON.stringify({ translations: dongDs.map((m) => ({ id: +m[1], zh: m[2], text: "Câu " + m[1] + " đã dịch (bọc)" })) }) } }] }) });
    if (o.dsDang === "mang") return rt.fulfill({ headers: J, body: JSON.stringify({ choices: [{ message: { content: JSON.stringify(Object.fromEntries(dongDs.map((m) => [m[1], [m[2], "Câu " + m[1] + " đã dịch (mảng)"]]))) } }] }) });
    if (o.dsTrung && (goi.ds || 0) <= 1) return rt.fulfill({ headers: J, body: JSON.stringify({ choices: [{ message: { content: JSON.stringify({ "1": "你好朋友", "2": "Cảm ơn (DS)" }) } }] }) });
    if (o.dsTrung) return rt.fulfill({ headers: J, body: JSON.stringify({ choices: [{ message: { content: JSON.stringify({ "1": "Xin chào bạn (bù)" }) } }] }) });
    if (o.dsThieu && (goi.ds || 0) <= 1) return rt.fulfill({ headers: J, body: JSON.stringify({ choices: [{ message: { content: JSON.stringify({ "1": "Chào bạn (DS)" }) } }] }) });
    if (o.dsThieu) goi.dsBu = b.messages?.[1]?.content?.split("\n").filter((l) => /^\d+\./.test(l)).join(" | ");
    rt.fulfill({ headers: J, body: JSON.stringify({ choices: [{ message: { content: JSON.stringify({ "1": "Chào bạn (DS)", "2": "Cảm ơn (DS)", "3": "Ok (DS)" }) } }] }) }); });
  await p.route("https://openrouter.ai/**", (rt) => { dem("or"); rt.fulfill({ headers: J, body: JSON.stringify(rt.request().url().endsWith("/models") ? { data: [{ id: "deepseek/x:free" }] } : { choices: [{ message: { content: "Kết quả: " + DICH } }] }) }); });

  await p.goto(`http://localhost:${CONG}/dich-video/`);
  await p.evaluate(() => new Promise((x) => { try { const r = indexedDB.deleteDatabase("phaha-dv-giong"); r.onsuccess = r.onerror = r.onblocked = () => x(); } catch { x(); } }));
  await p.evaluate(([cd, logo]) => { localStorage.clear(); if (!cd.__khongVe) localStorage.setItem("ve-dang-nhap", "VE"); localStorage.setItem("la-quan-tri", cd.__khongChu ? "0" : "1"); if (!cd.__khongVe) localStorage.setItem("ten-dang-nhap", cd.__khongChu ? "lan" : "chu"); localStorage.setItem("phaha-dv-cai-dat-cua", cd.__khongVe ? "" : cd.__khongChu ? "lan" : "chu"); localStorage.setItem("phaha-dv-cai-dat", JSON.stringify(cd)); if (cd.__kyTu) localStorage.setItem("phaha-dv-ky-tu", JSON.stringify(cd.__kyTu)); if (cd.__dung) localStorage.setItem("phaha-dv-dung", JSON.stringify(cd.__dung)); if (cd.__songSong) localStorage.setItem("phaha-song-song", cd.__songSong); if (cd.__dangChay) localStorage.setItem("phaha-dang-chay", cd.__dangChay); if (cd.__nghi) localStorage.setItem("phaha-dv-gemini-nghi", JSON.stringify(cd.__nghi)); if (logo) localStorage.setItem("phaha-dv-logo", logo); },
    [{ ...o.caiDat, __khongVe: o.khongVe }, o.logo ? "data:image/png;base64," + fs.readFileSync(`${S}/logo.png`).toString("base64") : null]);
  await p.reload();
  if (o.caiDat.__dangChay) goi.baoTatGiuaChung = (await p.textContent("#o-nhat-ky")).includes("TRANG BỊ TẮT GIỮA CHỪNG");
  if (o.kiemMa) {
    await p.click("#nut-cai-dat"); await p.click("#nut-kiem-tra-ma");
    await p.waitForSelector("#kq-kiem-tra:not(.an)", { timeout: 30000 });
    const kq = { ten, kq: await p.textContent("#kq-kiem-tra"), loiTrang, goi }; await p.close(); return { ...kq, nhatKy: "" };
  }
  if (o.chiCaiDat) return ngheThu(p, goi, loiTrang, ten);
  if (o.vnKetNoi) {
    // ⚙️ → VieNeu → Kết nối (tải giọng) → chọn giọng → Nghe thử → Lưu
    await p.click("#nut-cai-dat");
    await p.$eval('.dv-doc[data-dv="vn"]', (d) => (d.open = true));
    await p.click("#nut-ket-noi-vn");
    await p.waitForFunction(() => /Đã kết nối|⚠️/.test(document.getElementById("chu-vn").textContent), null, { timeout: 30000 });
    const bao = await p.textContent("#chu-vn"), soGiong = await p.$$eval("#o-giong-vn option", (x) => x.length);
    await p.selectOption("#o-giong-vn", "mai_anh");
    await p.click('.nut-nghe[data-dv="vn"]');
    await p.waitForFunction(() => !document.querySelector('.nut-nghe[data-dv="vn"]').disabled, null, { timeout: 30000 });
    await p.click("#hop-cai-dat button[value=luu]");
    const luu = await p.evaluate(() => JSON.parse(localStorage.getItem("phaha-dv-cai-dat")).dv.vn);
    const kq = { ten, bao, soGiong, luu: { giong: luu.giong, soDs: luu.ds.length }, goi, loiTrang, nhatKy: "" };
    if (!/Đã kết nối VieNeu: 2 giọng/.test(bao) || soGiong !== 3) kq.loi = "Không tải được danh sách giọng: " + bao;
    else if (luu.giong !== "mai_anh" || !goi.vnDoc) kq.loi = "Không lưu giọng / không nghe thử được";
    await p.close();
    return kq;
  }
  if (o.luuLai) { await p.click("#nut-cai-dat"); await p.click("#hop-cai-dat button[value=luu]"); }
  if (o.doiMa) { await p.click("#nut-cai-dat"); await p.fill("#o-khoa", o.doiMa); await p.click("#hop-cai-dat button[value=luu]"); }
  if (o.link) {
    // Dán link chia sẻ RedNote → app tự tải video, không chọn file
    await p.focus("#o-link");
    await p.evaluate(() => { const o = document.getElementById("o-link"); o.value = "看看这个 http://xhslink.com/a/AbC123，复制本条信息"; o.dispatchEvent(new Event("paste")); });
    await p.waitForFunction(() => /✅|❌/.test(document.getElementById("tt-tai-link").textContent), null, { timeout: 30000 });
    goi.rnTrangThai = await p.textContent("#tt-tai-link");
    goi.rnTen = await p.textContent("#chu-chon-video");
    if (o.link === "anh") { await p.close(); return { ten, goi, loiTrang, nhatKy: "" }; }
  } else
  await p.setInputFiles("#o-video", `${S}/${o.video || "thu-vp9.mp4"}`);
  if (o.truoc) await o.truoc(p);
  if (o.chiTruoc) { const kq = { ten, loi: o.chiTruoc.loi || "", ...o.chiTruoc }; await p.close(); return { ...kq, nhatKy: "" }; }
  const t0 = Date.now();
  await p.click("#nut-bat-dau");
  const tam = {};
  if (o.trong) await o.trong(p, tam);
  await p.waitForSelector("#the-ket-qua:not(.an), #loi:not(.an)", { timeout: o.han || 300000 });
  let kq = { ...tam, ten, giay: ((Date.now() - t0) / 1000).toFixed(1), loi: (await p.textContent("#loi")).trim(), goi, elMax, loiTrang };
  if (/^⚠️ Video đã xuất nhưng lời đọc dài hơn video/.test(kq.loi)) { kq.canhBao = kq.loi; kq.loi = ""; } // cảnh báo, không phải lỗi
  kq.buoc = await p.$$eval(".cac-buoc li", (ls) => ls.map((l) => l.querySelector(".dau").textContent).join(""));
  kq.cau = await p.$$eval(".cau textarea", (t) => t.map((x) => x.value));
  if (o.soCau) {
    // Video dài: chỉ ghi tóm tắt thay vì cả trăm câu
    const c = kq.cau;
    kq.cau = { so: c.length, trong: c.filter((x) => !x.trim()).length, conChuTrung: c.filter((x) => /[\u3400-\u9fff]{2}/.test(x)).length };
    const nk = await p.textContent("#o-nhat-ky");
    kq.thoiGian = [...nk.matchAll(/✅ ([^(\n]+?) \(([\d.]+) giây\)/g)].map((m) => `${m[1].trim()} ${m[2]}s`).join(" · ");
    kq.docDuoc = /Đã đọc (\d+) câu/.exec(nk)?.[1];
    kq.tre = /Lời Việt dài hơn lời gốc: (\d+) câu.*?trễ nhiều nhất ([\d.]+)/.exec(nk)?.slice(1).join(" câu, trễ max ") || "0";
  }
  if (!kq.loi) {
    const b64 = await p.evaluate(async () => { const r = await fetch(document.getElementById("xem-ket-qua").src); const a = new Uint8Array(await r.arrayBuffer()); let s = ""; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.subarray(i, i + 8192)); return btoa(s); });
    fs.writeFileSync(`${S}/kt-${ten}.mp4`, Buffer.from(b64, "base64"));
    if (o.hinhAvcPc) kq.daiMau = execSync(`ffprobe -v error -select_streams v -show_entries stream=color_range -of csv=p=0 ${S}/kt-${ten}.mp4`).toString().trim();
    kq.probe = execSync(`ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,duration -of csv=p=0 ${S}/kt-${ten}.mp4`).toString().trim().replace(/\n/g, " | ");
  }
  if (o.sau) await o.sau(p, kq, goi);
  kq.nhatKy = await p.textContent("#o-nhat-ky");
  await p.close();
  return kq;
}

// Mặc định các kịch bản cũ: chỉ bật Google Cloud (+ Edge, giọng máy phía sau)
const vanTay = (k) => { let h = 5381; for (let i = 0; i < k.length; i++) h = ((h << 5) + h + k.charCodeAt(i)) >>> 0; return h.toString(36); };
const NGHI_K = Object.fromEntries(["gemini-flash-latest", "gemini-2.5-flash", "gemini-flash-lite-latest", "gemini-2.5-flash-lite", "gemini-2.0-flash", "gemini-2.5-flash-preview-tts", "gemini-2.5-flash-tts", "gemini-2.5-pro-preview-tts"].map((m) => [vanTay("K") + ":" + m, Date.now() + 3600e3]));
const CHI_GC = { el: false, gemini: false, fish: false, az: false, gc: true, edge: true };
const DU = { el: true, gemini: true, fish: true, az: true, gc: false, edge: true }; // thứ tự mới đầy đủ
// Mở Cài đặt, bấm 🔊 Nghe thử ở từng dịch vụ
async function ngheThu(p, goi, loiTrang, ten) {
  const canhBao = [];
  p.on("dialog", (d) => { canhBao.push(d.message()); d.dismiss(); });
  await p.click("#nut-cai-dat");
  const kq = { ten, tt: await p.$$eval(".dv-doc .tt", (x) => x.map((t) => t.closest(".dv-doc").dataset.dv + ":" + t.textContent).join(" | ")), moSan: await p.$eval(".dv-doc[open]", (d) => d.dataset.dv), nghe: {} };
  for (const dv of ["el", "vt", "gemini", "fpt", "fish", "az", "edge", "gc", "may"]) {
    await p.$eval(`.dv-doc[data-dv=${dv}]`, (d) => (d.open = true));
    const truoc = canhBao.length, t = Date.now();
    await p.click(`.nut-nghe[data-dv=${dv}]`);
    await p.waitForFunction((dv) => !document.querySelector(`.nut-nghe[data-dv=${dv}]`).disabled, dv, { timeout: 300000 });
    kq.nghe[dv] = canhBao.length > truoc ? "LỖI: " + canhBao.slice(truoc).join(" / ") : `ok ${((Date.now() - t) / 1000).toFixed(1)}s`;
    const nhan = await p.textContent(`.nut-nghe[data-dv=${dv}]`);
    if (/để nghe/.test(nhan)) { await p.click(`.nut-nghe[data-dv=${dv}]`); kq.nghe[dv] += " → bấm lại: " + (await p.textContent(`.nut-nghe[data-dv=${dv}]`)); }
  }
  kq.goi = goi; kq.loiTrang = loiTrang; kq.thanhPhat = await p.$$eval(".loa-nghe", (x) => x.map((a) => (a.classList.contains("an") ? "an" : "hien") + ":" + a.src.slice(0, 5)).join(",")); kq.nhatNghe = (await p.textContent("#o-nhat-ky")).split("\n").filter((l) => /Nghe thử/.test(l)).slice(-3).join(" | "); kq.phat = await p.evaluate(() => (window.__phat || []).join(","));
  await p.click("#hop-cai-dat button[value=luu]");
  kq.luu = await p.evaluate(() => { const c = JSON.parse(localStorage.getItem("phaha-dv-cai-dat")); return { bat: c.bat, giongEdge: c.dv.edge.giong, giongFish: c.dv.fish.giong }; });
  kq.nhatKy = "";
  await p.close();
  return kq;
}

const CD = { khoa: "K", bat: CHI_GC, dv: { gc: { giong: "vi-VN-Chirp3-HD-Aoede" }, az: { khoa: "AZ", vung: "southeastasia", giong: "vi-VN-HoaiMyNeural" }, el: { khoa: "sk", giong: "v1", mh: "eleven_v3" }, fish: { khoa: "fk", giong: "f1" } }, tachNhac: false, lop: { phuDe: { bat: false } } };
const LOP = { phuDe: { bat: true, co: 6, y: 88, mau: "#ffff00", kieu: "vien" }, che: { bat: true, kieu: "mo", x: 50, y: 88, w: 90, h: 13 }, logo: { bat: true, co: 20, mo: 70, x: 88, y: 12 } };
// Bấm "Làm lại" rồi chờ lượt MỚI chạy xong (không đọc nhầm kết quả của lượt trước)
const loiThat = async (p) => { const t = (await p.textContent("#loi")).trim(); return /^⚠️ Video đã xuất nhưng lời đọc dài hơn video/.test(t) ? "" : t; };
async function lamLaiVaCho(p) {
  await p.click("#nut-lam-lai");
  await p.waitForFunction(() => /BẮT ĐẦU \(làm lại\)/.test(document.getElementById("o-nhat-ky").textContent) && !document.getElementById("nut-lam-lai").disabled, null, { timeout: 120000 });
}
const KICH_BAN = {
  "1-day-du": { caiDat: { ...CD, tachNhac: true, lop: LOP }, logo: true },
  "2-azure": { caiDat: { ...CD, bat: { ...CHI_GC, gc: false, az: true } } },
  "3-eleven-gioi-han": { caiDat: { ...CD, bat: DU } },
  "4-eleven-het-luot": { caiDat: { ...CD, bat: DU }, elHet: 2 },
  "4b-eleven-gemini-het-sang-fish": { caiDat: { ...CD, bat: DU }, elHet: 0, gemTTS: "het" },
  "4d-giong-ban-nguoi-dung": { caiDat: { ...CD, bat: DU, tachNhac: true, lop: LOP, dv: { el: CD.dv.el } }, logo: true, elHet: 0 },
  "21-thu-tu-den-edge": { caiDat: { ...CD, bat: DU, dv: { ...CD.dv, az: { ...CD.dv.az, giong: "en-US-AvaMultilingualNeural" }, edge: { giong: "vi-VN-NamMinhNeural" } } }, elHet: 0, gemTTS: "het", fishHet: true, azHet: true,
      sau: async (p, kq) => { kq.nhatThuTu = (await p.textContent("#o-nhat-ky")).split("\n").filter((l) => /↪️|Đã đọc|thứ tự/.test(l)).join("\n"); } },
  "22-el-thu-vien-tu-chon": { caiDat: { ...CD, bat: DU, dv: { ...CD.dv, el: { khoa: "sk", mh: "eleven_v3" }, fish: { khoa: "fk" } } }, elKhongViet: true },
  "23-fish-tu-chon-giong": { caiDat: { ...CD, bat: { ...DU, el: false }, dv: { ...CD.dv, fish: { khoa: "fk" } } }, gemTTS: "het" },
  "24-edge-chua-dang-nhap": { caiDat: { ...CD, bat: { ...DU, el: false, gemini: false, az: false }, dv: { ...CD.dv, fish: { khoa: "fk" } }, __khongChu: true }, khongChu: true, han: 600000 },
  "27-gemini-ma-rieng": { caiDat: { ...CD, khoaDoc: "KD", bat: { ...DU, el: false } }, gemTTS: "het",
      sau: async (p, kq) => { kq.goi.khoaDoc = [...kq.goi.khoaDoc]; kq.goi.khoaNghe = [...kq.goi.khoaNghe]; } },
  // Dán 3 mã đọc: mã 1, 2 hết lượt ngày → tự chuyển sang mã 3 và đọc bằng Gemini (mã miễn phí: 1 yêu cầu mỗi lúc)
  "27c-gemini-xoay-nhieu-ma": { caiDat: { ...CD, khoaDoc: "MA-DOC-111111, MA-DOC-222222\nMA-DOC-333333", bat: { ...DU, el: false } }, gemTTS: "het", maDocTot: ["MA-DOC-333333"],
      sau: async (p, kq) => { const nk = await p.textContent("#o-nhat-ky"); kq.xoay = nk.match(/Chuyển sang mã \d\/\d/g); kq.docBang = (nk.match(/Đã đọc .*/) || [""])[0].slice(0, 80);
        if (!/Gemini/.test(kq.docBang) || !/chuyển sang mã 3\/3/i.test(nk)) kq.loi = "Không đọc bằng mã 3: " + kq.docBang;
        else if (kq.goi.ttsDongThoi !== 1) kq.loi = "Mã miễn phí mà gửi " + kq.goi.ttsDongThoi + " yêu cầu cùng lúc"; } },
  // Mã 1, 2: loại 2.5 hết lượt (429), các loại 3.x "không tìm thấy" (404) → vẫn phải xoay sang mã kế tiếp
  "27d-gemini-xoay-loi-lan": { caiDat: { ...CD, khoaDoc: "MA-DOC-111111, MA-DOC-222222, MA-DOC-333333", bat: { ...DU, el: false } }, gemTTS: "het", tts404: /flash-tts|pro-preview-tts/, maDocTot: ["MA-DOC-333333"],
      sau: async (p, kq) => { const nk = await p.textContent("#o-nhat-ky"); kq.xoay = nk.match(/Chuyển sang mã \d\/\d/g); kq.docBang = (nk.match(/Đã đọc .*/) || [""])[0].slice(0, 80);
        if (!/Gemini/.test(kq.docBang) || !/chuyển sang mã 3\/3/i.test(nk)) kq.loi = "Không đọc bằng mã 3: " + kq.docBang; } },
  // Mã 1 hết lượt ngày loại đang dùng sau 1 đoạn → đổi MÃ (mã 2), giữ nguyên loại Gemini cho giọng đồng nhất
  "27g-gemini-giu-1-loai-khi-xoay-ma": { caiDat: { ...CD, khoaDoc: "MA-DOC-111111, MA-DOC-222222", bat: { ...DU, el: false } },
      gemHetSau: { "MA-DOC-111111": { mh: "3.8-flash-tts", sau: 1 } }, cau: CAU_THUA,
      sau: async (p, kq) => { const nk = await p.textContent("#o-nhat-ky"), mh = [...new Set(await p.evaluate(() => globalThis.__phahaMhDoc || []))];
        kq.mhDung = mh;
        if (mh.length !== 1 || !/3\.8-flash-tts/.test(mh[0])) kq.loi = "Đọc bằng nhiều loại Gemini (giọng lệch): " + mh.join(", ");
        else if (!/khoá gemini-3.8-flash-tts \/ Kore sau gói đầu tiên/.test(nk) || !/chuyển sang mã 2\/2 \(giữ gemini-3.8-flash-tts/.test(nk)) kq.loi = "Không đổi mã để giữ 1 loại Gemini"; } },
  // Loại đã khoá hết lượt ở MỌI mã giữa chừng → TẠM DỪNG, giữ audio đã đọc; không tự đổi loại, không chuyển giọng khác;
  // lỗi báo đúng bước Lồng tiếng
  "27h-gemini-khoa-het-luot-tam-dung": { caiDat: { ...CD, khoaDoc: "MA-DOC-111111, MA-DOC-222222", bat: { ...DU, el: false } }, cau: CAU_THUA,
      gemHetSau: { "MA-DOC-111111": { mh: "3.8-flash-tts", sau: 1 }, "MA-DOC-222222": { mh: "3.8-flash-tts", sau: 0 } },
      sau: async (p, kq) => { const nk = await p.textContent("#o-nhat-ky"), mh = [...new Set(await p.evaluate(() => globalThis.__phahaMhDoc || []))];
        kq.mhDung = mh; kq.thongBao = kq.loi.slice(0, 120);
        const loiDung = /Tạm dừng lồng tiếng gemini-3.8-flash-tts \/ Kore/.test(kq.loi) && /Đã giữ 1 gói/.test(kq.loi);
        kq.loi = "";
        if (!loiDung) kq.loi = "Không tạm dừng đúng cách: " + kq.thongBao;
        else if (mh.some((m) => !/3\.8-flash-tts/.test(m))) kq.loi = "Tự đổi sang loại khác sau khi đã khoá: " + mh.join(", ");
        else if (/Đã đọc .* bằng (Fish|Azure|Edge|Giọng máy)/.test(nk)) kq.loi = "Tự chuyển sang giọng dự phòng";
        else if (!/❌ Lồng tiếng \(/.test(nk) || /❌ (Nghe|Tải|Chèn|Tách|Xuất)/.test(nk)) kq.loi = "Báo lỗi sai bước"; } },
  // Google báo quá tải (503) loại 3.8 ở mọi mã → bỏ loại đó, cả video đọc bằng 3.1 (không xoay mã mãi)
  "27n-gemini-qua-tai-doi-loai": { caiDat: { ...CD, khoaDoc: "MA-DOC-111111, MA-DOC-222222, MA-DOC-333333", bat: { ...DU, el: false } }, cau: CAU_THUA, tts503: /3\.8-flash-tts/, han: 300000,
      sau: async (p, kq) => { const nk = await p.textContent("#o-nhat-ky"), mh = [...new Set(await p.evaluate(() => globalThis.__phahaMhDoc || []))];
        kq.docBang = (nk.match(/Đã đọc .*/) || [""])[0].slice(0, 80); kq.mhDung = mh;
        if (!/chưa có gói nào đọc được nên thử gemini-3\.1/.test(nk)) kq.loi = "Không thử loại khác khi chưa khoá";
        else if (mh.length !== 1 || !/3\.1/.test(mh[0]) || !/Gemini/.test(kq.docBang)) kq.loi = "Không đọc cả video bằng 1 loại khác: " + mh.join(", "); } },
  // Mã 1 bị giới hạn mỗi phút, Google bảo chờ 45 giây (> 15) → khoá tạm, đổi ngay sang mã 2
  "27e-gemini-xoay-khi-cho-phut": { caiDat: { ...CD, khoaDoc: "MA-DOC-111111, MA-DOC-222222", bat: { ...DU, el: false } }, gemPhut: ["MA-DOC-111111"],
      sau: async (p, kq) => { const nk = await p.textContent("#o-nhat-ky"); kq.xoay = nk.match(/khoá tạm[^\n]*/g); kq.docBang = (nk.match(/Đã đọc .*/) || [""])[0].slice(0, 80);
        if (!/khoá tạm cặp này 45 giây/.test(nk) || !/chuyển sang mã 2\/2/i.test(nk) || !/Gemini/.test(kq.docBang)) kq.loi = "Không khoá tạm mã 1 rồi đổi sang mã 2"; } },
  // Google bảo chờ 5 giây (≤ 15) → chờ rồi gửi lại CÙNG mã, không khoá, không đổi mã
  "27l-gemini-cho-ngan-cung-ma": { caiDat: { ...CD, khoaDoc: "MA-DOC-111111, MA-DOC-222222", bat: { ...DU, el: false } }, gemPhutNgan: { "MA-DOC-111111": 3 },
      sau: async (p, kq) => { const nk = await p.textContent("#o-nhat-ky"); kq.goi.khoaDoc = [...kq.goi.khoaDoc]; kq.docBang = (nk.match(/Đã đọc .*/) || [""])[0].slice(0, 80);
        if (/khoá tạm cặp|chuyển sang mã/i.test(nk) || kq.goi.khoaDoc.includes("MA-DOC-222222")) kq.loi = "Chờ ngắn mà vẫn khoá / đổi mã";
        else if (!/Gemini/.test(kq.docBang)) kq.loi = "Không đọc bằng Gemini: " + kq.docBang; } },
  // Mọi loại ở mọi mã đều hết lượt ngày → bỏ Gemini ngay, đọc bằng giọng kế tiếp; không chờ, không thử lại cặp đã hết
  "27m-gemini-het-sach-sang-giong-sau": { caiDat: { ...CD, khoaDoc: "MA-DOC-111111, MA-DOC-222222", bat: { ...DU, el: false } }, gemTTS: "het",
      sau: async (p, kq) => { const nk = await p.textContent("#o-nhat-ky"); kq.docBang = (nk.match(/Đã đọc .*/) || [""])[0].slice(0, 80);
        if (/Gemini/.test(kq.docBang)) kq.loi = "Vẫn đọc bằng Gemini";
        else if (/chờ \d+ giây|khoá tạm cặp/.test(nk)) kq.loi = "Ngồi chờ thay vì bỏ Gemini ngay";
        else if (kq.goi.gemTTS > 8) kq.loi = `Gửi ${kq.goi.gemTTS} yêu cầu (thử lại cặp đã hết lượt)`; } },
  // Mã 2 có ký tự lạ (Safari báo "Type error" như mất mạng), mã 3 dính ký tự ẩn → bỏ qua mã 2, dùng mã 3; không bỏ Gemini sang giọng máy
  "27i-gemini-ma-ky-tu-la": { caiDat: { ...CD, khoaDoc: "MA-DOC-111111, MA-DOC-ĐỎ2222, MA-DOC-333​333", bat: { ...DU, el: false } }, gemPhut: ["MA-DOC-111111"],
      sau: async (p, kq) => { const nk = await p.textContent("#o-nhat-ky"); kq.docBang = (nk.match(/Đã đọc .*/) || [""])[0].slice(0, 80);
        if (!/ký tự lạ/.test(nk)) kq.loi = "Không báo mã có ký tự lạ";
        else if (/lỗi mạng|đọc lại toàn bộ bằng/.test(nk)) kq.loi = "Vẫn coi là mất mạng / bỏ Gemini";
        else if (!/chuyển sang mã 3\/3/i.test(nk) || !/Gemini/.test(kq.docBang)) kq.loi = "Không đọc tiếp bằng mã 3: " + kq.docBang; } },
  "27j-kiem-tra-ma-ky-tu-la": { caiDat: { ...CD, khoaDoc: "MA-DOC-111111, MA-DOC-ĐỎ2222, MA-DOC-333\u200b333" }, kiemMa: true },
  // Khách chỉ dán ô mã giọng đọc, ô "Mã Gemini" trống, không có dự phòng → nghe & dịch dùng tạm mã giọng đọc số 1 (không báo "Cần dán mã")
  "27k-chi-co-ma-giong-doc": { caiDat: { ...CD, khoa: "", khoaDoc: "MA-DOC-111111, MA-DOC-222222", bat: { ...DU, el: false } }, khongChu: true,
      sau: async (p, kq) => { kq.goi.khoaNghe = [...(kq.goi.khoaNghe || [])]; kq.goi.khoaDoc = [...(kq.goi.khoaDoc || [])];
        if (!kq.goi.khoaNghe.includes("MA-DOC-111111")) kq.loi ||= "Không dùng mã giọng đọc để nghe & dịch"; } },
  // Lời bài hát trong nhạc nền (AI đánh dấu [HÁT]) → bỏ, không lồng tiếng
  "53-bo-loi-hat": { caiDat: { ...CD, bat: { ...DU, el: false } }, cau: CAU.map((c, i) => (i === 1 ? { ...c, vi: "[HÁT]" } : c)),
      sau: async (p, kq) => { const nk = await p.textContent("#o-nhat-ky");
        if (!/🎵 Bỏ 1 câu là lời bài hát/.test(nk)) kq.loi = "Không bỏ lời bài hát";
        else if (kq.cau.some((c) => /HÁT/.test(c))) kq.loi = "Vẫn còn câu [HÁT]: " + kq.cau.join(" | "); } },
  // AI tách nhạc bỏ sót giọng (nhạc nền = nguyên tiếng gốc) → giảm nhỏ nhạc nền ở các câu thoại
  "54-dap-giong-sot": { caiDat: { ...CD, bat: { ...DU, el: false }, tachNhac: true }, tachSot: true,
      sau: async (p, kq) => { const nk = await p.textContent("#o-nhat-ky");
        if (!/🔇 Nhạc nền còn sót giọng gốc/.test(nk)) kq.loi = "Không phát hiện giọng gốc còn sót"; } },
  // Mọi lượt đọc Gemini gửi cùng độ ngẫu nhiên thấp + cùng "hạt giống" (giọng đồng nhất giữa các lượt)
  "27o-gemini-giong-on-dinh": { caiDat: { ...CD, khoaDoc: "MA-DOC-111111", bat: { ...DU, el: false } }, cau: CAU_THUA,
      sau: async (p, kq) => { const ds = [...new Set(kq.goi.ttsOnDinh || [])]; kq.onDinh = ds;
        if (ds.length !== 1 || ds[0] !== "-/20261117") kq.loi = "Các lượt đọc không cùng 'hạt giống' (hoặc vẫn gửi temperature): " + ds.join(", "); } },
  // Google không nhận "seed" → gửi lại không kèm, vẫn đọc bằng Gemini
  "27p-gemini-khong-nhan-on-dinh": { caiDat: { ...CD, khoaDoc: "MA-DOC-111111", bat: { ...DU, el: false } }, tuChoiSeed: true,
      sau: async (p, kq) => { const nk = await p.textContent("#o-nhat-ky"); kq.docBang = (nk.match(/Đã đọc .*/) || [""])[0].slice(0, 80);
        if (!/Gemini/.test(kq.docBang) || !/không nhận tuỳ chọn "seed"/.test(nk)) kq.loi = "Không tự bỏ tuỳ chọn khi Google từ chối: " + kq.docBang; } },
  // Gemini đọc dài hơn chỗ trống (lời Việt dài) → cả video 1 tốc độ đều, không lượt nào tua gấp 1,9 lần
  "27q-toc-do-deu": { caiDat: { ...CD, khoaDoc: "MA-DOC-111111", bat: { ...DU, el: false } }, cau: CAU_THUA, ttsDai: 0.3,
      sau: async (p, kq) => { const nk = await p.textContent("#o-nhat-ky");
        kq.tocDo = (nk.match(/đọc nhanh đều [\d.]+ lần/) || [""])[0];
        if (!kq.tocDo) kq.loi = "Không tính tốc độ chung";
        else if (!/1\.60/.test(kq.tocDo) || /tốc độ (1\.9|2)/.test(nk)) kq.loi = "Vượt trần tốc độ: " + kq.tocDo;
        else if (!/GEMINI-TTS · đặt gói 1\/\d+: dự kiến/.test(nk)) kq.loi = "Thiếu nhật ký mốc dự kiến / thực tế";
        else if (!/^⚠️ Video đã xuất nhưng lời đọc dài hơn video/.test(kq.canhBao || "") || !/⚠️ Lời đọc vượt cuối video/.test(nk)) kq.loi = "Không báo lời đọc vượt cuối video"; } },
  // VieNeu trên Mac: bật → đọc cả video bằng VieNeu (trước Gemini), gửi đúng giọng đã chọn
  "55-vieneu-tren-mac": { caiDat: { ...CD, bat: { ...DU, vn: true, el: false }, dv: { ...CD.dv, vn: { dia: "http://127.0.0.1:8765", giong: "mai_anh", ds: [] } } }, mac: true,
      sau: async (p, kq) => { const nk = await p.textContent("#o-nhat-ky"); kq.docBang = (nk.match(/Đã đọc .*/) || [""])[0].slice(0, 80);
        if (!/VieNeu/.test(kq.docBang) || !kq.goi.vnDoc) kq.loi = "Không đọc bằng VieNeu: " + kq.docBang;
        else if (kq.goi.vnGiongGui !== "mai_anh") kq.loi = "Gửi sai giọng: " + kq.goi.vnGiongGui;
        else if (kq.goi.gemTTS) kq.loi = "Vẫn gọi Gemini dù VieNeu đọc được"; } },
  // Mac nhưng chưa bật VieNeu trong Terminal → tự chuyển sang giọng kế tiếp (Gemini), báo rõ cách bật
  "55b-vieneu-chua-bat": { caiDat: { ...CD, bat: { ...DU, vn: true, el: false } }, mac: true, vnTat: true,
      sau: async (p, kq) => { const nk = await p.textContent("#o-nhat-ky"); kq.docBang = (nk.match(/Đã đọc .*/) || [""])[0].slice(0, 80);
        if (!/Không kết nối được VieNeu/.test(nk) || !/Gemini/.test(kq.docBang)) kq.loi = "Không tự chuyển giọng khi VieNeu chưa bật: " + kq.docBang; } },
  // iPhone / máy không phải Mac: bật VieNeu cũng không dùng, không hiện trong cài đặt
  "55c-vieneu-khong-dung-ngoai-mac": { caiDat: { ...CD, bat: { ...DU, vn: true, el: false } },
      sau: async (p, kq) => { if (kq.goi.vnDoc) kq.loi = "Gọi VieNeu trên máy không phải Mac";
        else if (await p.$('.dv-doc[data-dv="vn"]')) kq.loi = "Vẫn hiện mục VieNeu ngoài Mac"; } },
  // Kết nối VieNeu trong ⚙️ → tải danh sách giọng
  "55d-vieneu-ket-noi": { caiDat: { ...CD, bat: { ...DU, vn: true } }, mac: true, vnKetNoi: true },
  // Hết lượt NGÀY chỉ khoá đúng cặp mã + loại đó (mã khác, loại khác không bị đánh dấu)
  "27s-het-ngay-chi-dung-cap": { caiDat: { ...CD, khoaDoc: "MA-DOC-111111, MA-DOC-222222", bat: { ...DU, el: false } },
      gemHetSau: { "MA-DOC-111111": { mh: "3.8-flash-tts", sau: 0 } },
      sau: async (p, kq) => { const tt = await p.evaluate(() => JSON.parse(localStorage.getItem("phaha-dv-tts"))), cap = Object.entries(tt.cap || {});
        const het = cap.filter(([, c]) => c.het).map(([k]) => k);
        kq.het = het;
        if (het.length !== 1 || !/:gemini-3\.8-flash-tts$/.test(het[0])) kq.loi = "Đánh dấu hết ngày sai cặp: " + het.join(", ");
        else if (!/Gemini/.test((await p.textContent("#o-nhat-ky")).match(/Đã đọc .*/)?.[0] || "")) kq.loi = "Không đọc tiếp bằng mã 2"; } },
  // Đã có audio của 2/4 gói (lần trước tạm dừng) → Làm lại chỉ gọi Gemini cho 2 gói còn thiếu, giữ đúng loại + giọng
  "27t-lam-lai-chi-doc-goi-thieu": { caiDat: { ...CD, khoaDoc: "MA-DOC-111111", bat: { ...DU, el: false } }, cau: CAU_THUA,
      gemHetSau: { "MA-DOC-111111": { mh: "3.8-flash-tts", sau: 2 } },
      sau: async (p, kq, goi) => {
        kq.lan1 = kq.loi.slice(0, 80);
        if (!/Tạm dừng lồng tiếng/.test(kq.loi)) { kq.loi = "Lần 1 không tạm dừng: " + kq.lan1; return; }
        KICH_BAN["27t-lam-lai-chi-doc-goi-thieu"].gemHetSau = null; // hôm sau / có lượt lại
        await p.evaluate(() => localStorage.removeItem("phaha-dv-tts"));
        const truoc = goi.mhDoc?.length || 0;
        await lamLaiVaCho(p);
        const nk = await p.textContent("#o-nhat-ky"), them = (goi.mhDoc?.length || 0) - truoc;
        kq.loi = await loiThat(p); kq.them = them;
        if (kq.loi) return;
        if (!/GEMINI-TTS · bắt đầu · (\d+) gói · tái dùng 2 · còn thiếu/.test(nk)) kq.loi = "Không tái dùng 2 gói đã có";
        else if (them !== Number(/bắt đầu · (\d+) gói · tái dùng 2/.exec(nk)[1]) - 2) kq.loi = `Làm lại gọi Gemini ${them} lần (mong chỉ các gói còn thiếu)`;
        else if (!/khôi phục khoá gemini-3\.8-flash-tts \/ Kore/.test(nk)) kq.loi = "Không khôi phục khoá loại + giọng"; } },
  // HTTP 200 không có audio: giữ finishReason, không coi là hết lượt, đổi sang mã khác
  "27u-200-khong-audio": { caiDat: { ...CD, khoaDoc: "MA-DOC-111111, MA-DOC-222222", bat: { ...DU, el: false } }, ttsKhongAudio: ["MA-DOC-111111"],
      sau: async (p, kq) => { const nk = await p.textContent("#o-nhat-ky"), tt = await p.evaluate(() => JSON.parse(localStorage.getItem("phaha-dv-tts")));
        if (!/HTTP 200 · không có audio · finishReason=OTHER/.test(nk)) kq.loi = "Không ghi nguyên nhân không có audio";
        else if (Object.values(tt.cap).some((c) => c.het)) kq.loi = "Coi 'không có audio' là hết lượt ngày";
        else if (!/Gemini/.test(nk.match(/Đã đọc .*/)?.[0] || "")) kq.loi = "Không đọc tiếp bằng mã 2"; } },
  // HTTP 400 lỗi đầu vào: báo đúng mã + thông báo của Google, không gửi lặp qua mã khác
  "27v-400-giu-nguyen-nhan": { caiDat: { ...CD, khoaDoc: "MA-DOC-111111, MA-DOC-222222", bat: { el: false, gemini: true, fish: false, az: false, gc: false, edge: false } }, tts400: true,
      sau: async (p, kq) => { const nk = await p.textContent("#o-nhat-ky");
        // chưa có gói nào đọc được → được chuyển giọng kế tiếp, nhưng nguyên nhân phải còn nguyên trong nhật ký
        if (!/HTTP 400 · INVALID_ARGUMENT · Request contains an invalid argument: text too long/.test(nk)) kq.loi = "Mất nguyên nhân lỗi 400";
        else if ((kq.goi.khoaDoc || new Set()).has?.("MA-DOC-222222") || [...(kq.goi.khoaDoc || [])].includes("MA-DOC-222222")) kq.loi = "Gửi lặp lỗi đầu vào qua mã khác"; } },
  // Nội dung bị Google từ chối rõ ràng: báo lý do, không gửi lặp qua mã khác
  "27w-tu-choi-noi-dung": { caiDat: { ...CD, khoaDoc: "MA-DOC-111111, MA-DOC-222222", bat: { el: false, gemini: true, fish: false, az: false, gc: false, edge: false } }, ttsTuChoi: true,
      sau: async (p, kq) => { const tb = kq.loi; kq.thongBao = tb.slice(0, 160); kq.loi = "";
        if (!/blockReason=PROHIBITED_CONTENT/.test(tb)) kq.loi = "Không báo lý do từ chối: " + kq.thongBao;
        else if ([...(kq.goi.khoaDoc || [])].includes("MA-DOC-222222")) kq.loi = "Gửi lặp nội dung bị từ chối qua mã khác"; } },
  // Bấm ⏹ Dừng giữa lúc đọc → huỷ, giữ gói đã xong; Làm lại chạy tiếp, kết quả cũ không ghi đè
  "27x-dung-roi-lam-lai": { caiDat: { ...CD, khoaDoc: "MA-DOC-111111", bat: { ...DU, el: false } }, cau: CAU_THUA, ttsCham: 1500,
      trong: async (p) => {
        await p.waitForFunction(() => /GEMINI-TTS · gói 2\/\d+ · mốc/.test(document.getElementById("o-nhat-ky").textContent), null, { timeout: 60000 });
        await p.click("#nut-dung");
      },
      sau: async (p, kq, goi) => {
        const nk1 = await p.textContent("#o-nhat-ky");
        kq.lan1 = kq.loi.slice(0, 60);
        if (!/ĐÃ DỪNG theo yêu cầu/.test(nk1) || !/Đã dừng/.test(kq.loi)) { kq.loi = "Không dừng: " + kq.lan1; return; }
        KICH_BAN["27x-dung-roi-lam-lai"].ttsCham = 0;
        const truoc = goi.mhDoc?.length || 0;
        await lamLaiVaCho(p);
        const nk = await p.textContent("#o-nhat-ky");
        kq.loi = await loiThat(p);
        if (kq.loi) return;
        if (!/HOÀN TẤT/.test(nk)) kq.loi = "Làm lại không xong";
        else if (!/tái dùng [12] /.test(nk)) kq.loi = "Không giữ gói đã đọc trước khi dừng";
        else if ((goi.mhDoc?.length || 0) - truoc > 3) kq.loi = "Đọc lại cả gói đã có"; } },
  // Chú thích nhạc không bị đọc thành lời, và không gộp lời trước/sau xuyên qua đoạn nhạc
  "27y-chu-thich-nhac": { caiDat: { ...CD, khoaDoc: "MA-DOC-111111", bat: { ...DU, el: false } },
      cau: [CAU[0], { start: 3.2, end: 3.9, zh: "♪", vi: "[nhạc nền]" }, CAU[1], { ...CAU[2], vi: "Được (vỗ tay) [nhạc nền]" }, CAU[3]],
      sau: async (p, kq) => { const chu = kq.goi.ttsChu || []; kq.ttsChu = chu;
        if (chu.some((t) => /nhạc nền|vỗ tay/.test(t))) kq.loi = "Đọc cả chú thích nhạc: " + chu.join(" | ");
        else if (chu.length !== 2) kq.loi = `Gộp xuyên qua đoạn nhạc (${chu.length} gói)`; } },
  // Đổi giọng → không dùng lại audio của giọng cũ (không trộn giọng)
  "27z-khong-tron-giong": { caiDat: { ...CD, khoaDoc: "MA-DOC-111111", bat: { ...DU, el: false } },
      sau: async (p, kq, goi) => {
        const truoc = goi.ttsGiong?.length || 0;
        await p.click("#nut-cai-dat");
        await p.$eval('.dv-doc[data-dv="gemini"]', (d) => (d.open = true));
        await p.selectOption("#o-giong", "Puck");
        await p.click("#hop-cai-dat button[value=luu]");
        await lamLaiVaCho(p);
        const nk = await p.textContent("#o-nhat-ky"), sau = (goi.ttsGiong || []).slice(truoc);
        kq.loi = await loiThat(p); kq.giongSau = sau;
        if (kq.loi) return;
        if (!sau.length) kq.loi = "Dùng lại audio của giọng cũ (Kore) cho giọng mới";
        else if (sau.some((g) => g !== "Puck")) kq.loi = "Gửi sai giọng: " + sau.join(", ");
        else if (!/tái dùng 0 /.test(nk)) kq.loi = "Nhật ký báo tái dùng audio giọng khác"; } },
  // Gemini 3.8 trả WAV có đầu RIFF → đọc đúng định dạng (không coi đầu file là âm thanh)
  "27wav-gemini-tra-wav": { caiDat: { ...CD, khoaDoc: "MA-DOC-111111", bat: { ...DU, el: false } }, ttsWav: true,
      sau: async (p, kq) => { const nk = await p.textContent("#o-nhat-ky");
        if (!/2\.0 giây audio mới/.test(nk)) kq.loi = "Đọc sai WAV: " + (nk.match(/giây audio mới/) ? nk.match(/[\d.]+ giây audio mới/)[0] : "không có"); } },
  "27b-gemini-ma-rieng-nghe-thu": { caiDat: { ...CD, khoaDoc: "KD", bat: { ...DU, el: false } }, gemTTS: "het", chiCaiDat: true },
  "28-kiem-tra-ma": { caiDat: { ...CD, khoaDoc: "KD", dp: { groq: "gsk", or: "sk-or" } }, kiemMa: true },
  "28b-kiem-tra-ma-het": { caiDat: { ...CD, dp: { groq: "gsk" }, dv: { ...CD.dv, el: {} } }, kiemMa: true, gemini: "het", groq: "het", khongChu: true },
  // Groq trả mốc giờ theo từng chữ: câu 1 ghi bắt đầu 1,0 nhưng chữ đầu tiên ở 1,8 → câu bắt đầu ở 1,8
  "29s-moc-gio-theo-chu": { caiDat: { ...CD, dichBang: "deepseek", dp: { ds: "sk-ds", groq: "gsk" }, kiemPd: true }, groqChu: [{ word: "你", start: 1.8, end: 2.1 }, { word: "好", start: 2.1, end: 2.4 }, { word: "请", start: 4.0, end: 4.2 }],
      trong: async (p, kq) => { await p.waitForSelector("#the-kiem-pd:not(.an)", { timeout: 60000 }); kq.zh = await p.inputValue("#pd-trung"); await p.click("#nut-bo-qua-pd"); },
      sau: async (p, kq) => { if (!kq.goi.groqTheoChu) kq.loi = "Không xin mốc giờ theo từng chữ";
        else if (!/00:00:01,800 --> 00:00:03,000/.test(kq.zh || "")) kq.loi = "Câu đầu không dời tới chữ đầu tiên: " + (kq.zh || "").slice(0, 60); } },
  // Groq không nhận mốc giờ theo chữ → tự nghe lại kiểu cũ, vẫn chạy được
  "29t-groq-khong-nhan-theo-chu": { caiDat: { ...CD, dichBang: "deepseek", dp: { ds: "sk-ds", groq: "gsk" } }, groqTuChoiChu: true,
      sau: async (p, kq) => { const nk = await p.textContent("#o-nhat-ky"); if (!/Groq không nhận mốc giờ theo từng chữ/.test(nk)) kq.loi = "Không tự nghe lại kiểu cũ"; } },
  // Gemini đọc 1 lượt gồm nhiều câu → cắt ra từng câu, đặt đúng mốc giờ
  "27r-gemini-cat-tung-cau": { caiDat: { ...CD, khoaDoc: "MA-DOC-111111", bat: { ...DU, el: false } },
      sau: async (p, kq) => { const nk = await p.textContent("#o-nhat-ky"); if (!/Cắt 1 gói đọc thành 4 câu/.test(nk)) kq.loi = "Không cắt gói đọc ra từng câu"; } },
  "29-deepseek-dich": { caiDat: { ...CD, dichBang: "deepseek", dp: { ds: "sk-ds", groq: "gsk", cf: true } } },
  "29b-deepseek-het-tien": { caiDat: { ...CD, dichBang: "deepseek", dp: { ds: "sk-ds", groq: "gsk", cf: true } }, dsHet: true },
  "29c-deepseek-nghe-hong-ve-gemini": { caiDat: { ...CD, dichBang: "deepseek", dp: { ds: "sk-ds", groq: "gsk", cf: false, azNghe: false } }, groq: "het" },
  "29d-kiem-tra-ma-deepseek": { caiDat: { ...CD, dp: { ds: "sk-ds", groq: "gsk" } }, kiemMa: true },
  "30-doi-ma-gemini": { caiDat: { ...CD, __nghi: Object.fromEntries(["gemini-flash-latest", "gemini-2.5-flash", "gemini-flash-lite-latest", "gemini-2.5-flash-lite", "gemini-2.0-flash"].map((m) => [m, Date.now() + 3600e3])) }, doiMa: "K2" },
  "30b-khong-doi-ma": { caiDat: { ...CD, dp: { groq: "gsk" }, __nghi: Object.fromEntries(["gemini-flash-latest", "gemini-2.5-flash", "gemini-flash-lite-latest", "gemini-2.5-flash-lite", "gemini-2.0-flash"].map((m) => [m, Date.now() + 3600e3])) } },
  "30c-ma-cu-nho-het": { caiDat: { ...CD, dp: { groq: "gsk" }, bat: { ...DU, el: false }, __nghi: NGHI_K } },
  "30d-ma-moi-dung-ngay": { caiDat: { ...CD, khoa: "K2", dp: { groq: "gsk" }, bat: { ...DU, el: false }, __nghi: NGHI_K } },
  "29e-deepseek-tat": { caiDat: { ...CD, dichBang: "gemini", dp: { ds: "sk-ds", groq: "gsk", cf: true } }, gemini: "het" },
  "28c-han-muc": { caiDat: { ...CD, khoaDoc: "", dp: { groq: "gsk", or: "sk-or" }, __dung: { [`gm:${vanTay("K")}:nghe`]: { ngay: new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" }), n: 50 }, [`gm:${vanTay("K")}:doc`]: { ngay: new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" }), n: 15 }, [`max:gm:${vanTay("K")}:doc`]: { n: 20 }, [`groq:${vanTay("gsk")}`]: { ngay: new Date().toISOString().slice(0, 10), n: 1800 } } }, kiemMa: true },
  "28d-el-het-that": { caiDat: CD, kiemMa: true, elDaDung: 9950 },
  "31-fpt-doc": { caiDat: { ...CD, bat: { ...DU, el: false }, dv: { ...CD.dv, fpt: { khoa: "fk-fpt", giong: "leminh" } } }, gemTTS: "het" },
  "31b-fpt-sai-ma": { caiDat: { ...CD, bat: { ...DU, el: false }, dv: { ...CD.dv, fpt: { khoa: "sai", giong: "banmai" } } }, gemTTS: "het" },
  "28e-kiem-tra-tat-ca": { caiDat: { ...CD, dp: { groq: "gsk" }, dv: { ...CD.dv, vt: { khoa: "vt-ok", giong: "hn-quynhanh" }, fpt: { khoa: "fk-fpt", giong: "banmai" } } }, kiemMa: true },
  "28f-kiem-tra-sai": { caiDat: { ...CD, dv: { ...CD.dv, vt: { khoa: "sai", giong: "hn-quynhanh" }, fpt: { khoa: "sai", giong: "banmai" } } }, kiemMa: true },
  "33c-viettel-cau-rong": { caiDat: { ...CD, bat: { ...DU, el: false }, dv: { ...CD.dv, vt: { khoa: "vt-ok", giong: "hn-quynhanh" } } },
      cau: [{ start: 1, end: 3, zh: "你好", vi: "Xin chào bạn" }, { start: 4, end: 5, zh: "好的", vi: "好的" }, { start: 5.5, end: 6.5, zh: "嗯", vi: "#~" }, { start: 7, end: 8.5, zh: "再见", vi: "Tạm biệt" }] },
  "4g-giong-may-cho-chen-chu": { caiDat: { ...CD, bat: DU, tachNhac: true, lop: LOP, dv: { el: CD.dv.el } }, logo: true, elHet: 0, gemTTS: "het", edge: "hong", han: 600000 },
  "34-tai-link-rednote": { caiDat: CD, link: true },
  "34b-link-rednote-la-anh": { caiDat: CD, link: "anh" },
  "29m-thuat-ngu": { caiDat: { ...CD, dichBang: "deepseek", dp: { ds: "sk-ds", groq: "gsk", cf: true }, chuDe: "mỹ phẩm", tuDien: "朋友 = bằng hữu\n面膜 = mặt nạ" },
      sau: async (p, kq) => { const t = kq.goi.dsThem || "";
        if (!/mỹ phẩm/.test(t) || !/朋友 → bằng hữu/.test(t) || /面膜/.test(t)) kq.loi = "Lời dặn thuật ngữ sai: " + t;
        if (kq.goi.groqGoiY !== "朋友，面膜") kq.loi = "Gợi ý nghe sai: " + kq.goi.groqGoiY;
        if ((await p.inputValue("#o-chu-de")) !== "mỹ phẩm") kq.loi = "Ô chủ đề không hiện cài đặt đã lưu"; } },
  "29n-tu-kiem-phu-de": { caiDat: { ...CD, dichBang: "deepseek", dp: { ds: "sk-ds", groq: "gsk", cf: true }, kiemPd: true },
      trong: async (p, kq) => {
        await p.waitForSelector("#the-kiem-pd:not(.an)", { timeout: 60000 });
        const zh = await p.inputValue("#pd-trung");
        if (!/00:00:01,000 --> 00:00:03,000\n你好朋友/.test(zh)) kq.loiKiem = "SRT Trung sai: " + zh.slice(0, 80);
        await p.fill("#pd-viet", "câu một\ncâu hai");
        await p.click("#nut-dung-viet");
        kq.baoSai = await p.textContent("#pd-bao");
        await p.fill("#pd-viet", "1\n00:00:01,000 –> 00:00:03,000\nXin chào anh bạn\n\n2\n00:00:04,000 -> 00:00:05,500\nNhớ bấm thích\nvà đăng ký nhé\n\n3\n00:00:05,800 → 00:00:07,000\nCảm ơn\n");
        await p.click("#nut-dung-viet");
      },
      sau: async (p, kq) => {
        if (kq.loiKiem) kq.loi = kq.loiKiem;
        if (!/không có mốc giờ/.test(kq.baoSai || "")) kq.loi = "Không báo lỗi khi dán sai số câu: " + kq.baoSai;
        if (kq.cau?.join("|") !== "Xin chào anh bạn|Nhớ bấm thích và đăng ký nhé|Cảm ơn") kq.loi = "Không dùng đúng bản dịch đã dán (còn lẫn bản của app): " + kq.cau;
        if (!(await p.isHidden("#the-kiem-pd"))) kq.loi = "Ô kiểm tra phụ đề chưa ẩn"; } },
  "29o-tu-kiem-giu-ban-app": { caiDat: { ...CD, dichBang: "deepseek", dp: { ds: "sk-ds", groq: "gsk", cf: true }, kiemPd: true },
      trong: async (p) => { await p.waitForSelector("#the-kiem-pd:not(.an)", { timeout: 60000 }); await p.click("#nut-bo-qua-pd"); },
      sau: async (p, kq) => { if (!kq.cau?.length || kq.cau.some((c) => !c)) kq.loi = "Mất bản dịch của app: " + kq.cau; } },
  "29p-srt-lech-so-cau": { caiDat: { ...CD, dichBang: "deepseek", dp: { ds: "sk-ds", groq: "gsk", cf: true }, kiemPd: true },
      trong: async (p) => {
        await p.waitForSelector("#the-kiem-pd:not(.an)", { timeout: 60000 });
        await p.fill("#pd-viet", "1\n00:00:01,100 --> 00:00:02,000\nXin chào\n2\n00:00:02,000 --> 00:00:02,900\nanh bạn\n3\n00:00:05,900 --> 00:00:06,900\nCảm ơn nhé\n");
        await p.click("#nut-dung-viet");
      },
      sau: async (p, kq) => { if (kq.cau?.join("|") !== "Xin chào|anh bạn|Cảm ơn nhé") kq.loi = "Không dùng đúng các câu đã dán: " + kq.cau; } },
  "29q-chuyen-mon-kenh": { caiDat: { ...CD, dichBang: "deepseek", dp: { ds: "sk-ds", groq: "gsk", cf: true }, tuDien: "谢谢 = đa tạ" },
      truoc: async (p) => {
        // mặc định: Pha Chuyện Ảnh + quy tắc riêng dựng sẵn → đổi sang Pha Lab, ghi quy tắc riêng
        await p.evaluate(() => (document.getElementById("o-kenh").closest("details").open = true));
        const md = [await p.inputValue("#o-kenh"), await p.inputValue("#o-quy-tac-rieng")];
        if (md[0] !== "pha_story" || !/Xưng thầy với các trò/.test(md[1])) throw new Error("Mặc định sai: " + md.join(" | "));
        await p.selectOption("#o-kenh", "pha_lab");
        if (await p.inputValue("#o-quy-tac-rieng")) throw new Error("Pha Lab chưa có quy tắc riêng mà ô không trống");
        await p.fill("#o-quy-tac-rieng", "Xưng anh em.");
      },
      sau: async (p, kq) => { const t = kq.goi.dsThem || "", nk = await p.textContent("#o-nhat-ky");
        if (!/Pha Lab/.test(t) || !/Xưng anh em\./.test(t) || /Xưng thầy/.test(t) || !/谢谢 → đa tạ/.test(t)) kq.loi = "Lời dặn chuyên môn sai: " + t.slice(0, 300);
        else if (!/chuyên môn: Pha Lab \+ quy tắc riêng/.test(nk)) kq.loi = "Nhật ký không ghi chuyên môn";
        await p.evaluate(() => (document.getElementById("o-kenh").closest("details").open = true));
        await p.selectOption("#o-kenh", "pha_story");
        if (!/Xưng thầy/.test(await p.inputValue("#o-quy-tac-rieng"))) kq.loi = "Quy tắc riêng của Pha Chuyện Ảnh bị mất khi đổi kênh";
        await p.click("#nut-xoa-quy-tac");
        if (await p.inputValue("#o-quy-tac-rieng")) kq.loi = "Nút xoá quy tắc không xoá"; } },
  "29r-chuyen-mon-gemini": { caiDat: { ...CD, quyTacRieng: { pha_story: "Xưng thầy với các trò." } },
      sau: async (p, kq) => { if (kq.goi.gemQuyTac !== "Xưng thầy với các trò.") kq.loi = "Gemini không nhận quy tắc riêng: " + kq.goi.gemQuyTac; } },
  "51-chua-dang-nhap-phai-dang-nhap": { caiDat: { ...CD, __khongChu: true }, khongVe: true, khongChu: true,
      truoc: async (p) => {
        if (!(await p.isVisible("#man-dang-nhap"))) throw new Error("Chưa đăng nhập mà không hiện màn hình đăng nhập");
        await p.fill("#o-dn-ten", "lan"); await p.fill("#o-dn-mk", "sai-mk"); await p.click("#nut-dang-nhap");
        await p.waitForFunction(() => /Sai tên/.test(document.getElementById("dn-bao").textContent));
        await p.fill("#o-dn-mk", "123456"); await p.click("#nut-dang-nhap");
        await p.waitForSelector("#man-dang-nhap", { state: "hidden", timeout: 10000 });
        await p.waitForSelector("#tt-tai-khoan:not(.an)");
        const tt = await p.textContent("#tt-tai-khoan");
        if (!/lan · dùng đến/.test(tt)) throw new Error("Không hiện tài khoản & hạn dùng: " + tt);
      }, chiTruoc: { cua: "đăng nhập đúng" } },
  "52-khach-dung-chung-may-khong-thay-ma": { caiDat: { ...CD, khoaDoc: "MA-DOC-111111", dp: { ds: "sk-ds", groq: "gsk" } }, chiTruoc: { cua: "tách đúng" },
      truoc: async (p) => {
        const maDangCo = () => p.evaluate(() => { const c = JSON.parse(localStorage.getItem("phaha-dv-cai-dat") || "{}"); return [c.khoa, c.khoaDoc, c.dp?.ds, c.dp?.groq, c.dv?.el?.khoa, c.dv?.az?.khoa].filter(Boolean).join(","); });
        const dangXuat = async () => { p.once("dialog", (d) => d.accept()); await Promise.all([p.waitForEvent("load"), p.click("#nut-dang-xuat")]); await p.waitForSelector("#man-dang-nhap:not(.an)"); };
        const dangNhap = async (ten, mk) => { await p.fill("#o-dn-ten", ten); await p.fill("#o-dn-mk", mk); await Promise.all([p.waitForEvent("load"), p.click("#nut-dang-nhap")]); await p.waitForFunction((t) => document.getElementById("tt-tai-khoan").textContent.includes("👤 " + t) && !document.getElementById("tt-tai-khoan").classList.contains("an"), ten); };
        const goc = await maDangCo();
        if (!goc.includes("MA-DOC-111111")) throw new Error("Chủ app chưa có mã lúc đầu: " + goc);
        await dangXuat();
        if (await maDangCo()) throw new Error("Đăng xuất mà mã của chủ app vẫn còn trên trang: " + (await maDangCo()));
        await dangNhap("lan", "123456");
        if (await maDangCo()) throw new Error("KHÁCH THẤY MÃ CỦA CHỦ APP: " + (await maDangCo()));
        await p.click("#nut-cai-dat");
        if (await p.inputValue("#o-khoa") || await p.inputValue("#o-khoa-doc") || await p.inputValue("#o-khoa-ds")) throw new Error("Ô mã trong ⚙️ của khách không trống");
        // khách tự dán mã của họ trong ⚙️ → lưu riêng cho khách
        await p.fill("#o-khoa", "MA-CUA-KHACH");
        await p.click("#hop-cai-dat button[value=luu]");
        await p.waitForFunction(() => /MA-CUA-KHACH/.test(localStorage.getItem("phaha-dv-cai-dat") || ""));
        await dangXuat();
        await dangNhap("chu", "matkhau1");
        const sau = await maDangCo();
        if (sau !== goc) throw new Error(`Chủ app đăng nhập lại mà mã không về đủ: trước "${goc}", sau "${sau}"`);
        await dangXuat();
        await dangNhap("lan", "123456");
        if ((await maDangCo()) !== "MA-CUA-KHACH") throw new Error("Khách đăng nhập lại mất mã của khách: " + (await maDangCo()));
      } },
  "51b-tai-khoan-het-han-bi-khoa": { caiDat: { ...CD, __khongChu: true }, khongChu: true, hetHanRoi: true,
      truoc: async (p) => {
        await p.waitForFunction(() => /hết hạn/.test(document.getElementById("dn-bao").textContent), null, { timeout: 10000 });
        if (!(await p.isVisible("#man-dang-nhap"))) throw new Error("Hết hạn mà vẫn dùng được app");
        if (await p.evaluate(() => !!localStorage.getItem("ve-dang-nhap"))) throw new Error("Hết hạn mà chưa xoá vé đăng nhập");
      }, chiTruoc: { cua: "khoá đúng" } },
  "51c-het-han-giua-chung-khong-cho-chay": { caiDat: { ...CD, __khongChu: true }, khongChu: true, hetHanSau: 1,
      chiTruoc: { cua: "" },
      truoc: async (p) => {
        await p.waitForSelector("#man-dang-nhap", { state: "hidden" });
        await p.click("#nut-bat-dau");
        await p.waitForFunction(() => /hết hạn/.test(document.getElementById("dn-bao").textContent), null, { timeout: 10000 });
        if (await p.isVisible("#the-tien-do")) throw new Error("Hết hạn giữa chừng mà vẫn chạy");
      } },
  "50-nguoi-dung-thuong-khong-qua-may-chu": { caiDat: { ...CD, __khongChu: true, dichBang: "deepseek", dp: { ds: "sk-ds", groq: "gsk", cf: true }, bat: { el: false, vt: false, gemini: false, fpt: false, fish: true, az: false, gc: false, edge: true }, dv: { fish: { khoa: "fk", giong: "f1", ds: [] } } }, khongChu: true, han: 600000,
      truoc: async (p) => {
        await p.fill("#o-link", "http://xhslink.com/a/AbCd");
        await p.click("#nut-tai-link");
        await p.waitForFunction(() => /⚠️|✅|❌/.test(document.getElementById("tt-tai-link").textContent));
      },
      sau: async (p, kq) => {
        const nk = await p.textContent("#o-nhat-ky"), link = await p.textContent("#tt-tai-link");
        const thuTu = (/thứ tự giọng ([^·]*)/.exec(nk) || [])[1] || "";
        if (kq.goi.cf || kq.goi.mayChuBiGoi) kq.loi = `Người dùng thường vẫn gọi máy chủ PHAHA (${kq.goi.cf} lần)`;
        else if (/Edge|Fish/.test(thuTu)) kq.loi = "Vẫn dùng Edge/Fish (qua máy chủ): " + thuTu;
        else if (!/chỉ dành cho chủ app/.test(link)) kq.loi = "Tải link RedNote không báo chỉ dành cho chủ app: " + link;
        else if (!/Đã đọc .*Giọng máy/.test(nk) || !kq.probe) kq.loi = "Không lồng tiếng được bằng giọng không qua máy chủ";
        kq.thuTu = thuTu; } },
  "50b-nguoi-dung-thuong-trang-thai": { caiDat: { ...CD, __khongChu: true, dv: { fish: { khoa: "fk", giong: "f1", ds: [] } } }, khongChu: true, kiemMa: true },
  "29j-deepseek-chep-nguyen-van": { caiDat: { ...CD, dichBang: "deepseek", dp: { ds: "sk-ds", groq: "gsk", cf: true } }, dsChep: true },
  "29k-deepseek-tra-dang-boc": { caiDat: { ...CD, dichBang: "deepseek", dp: { ds: "sk-ds", groq: "gsk", cf: true } }, dsDang: "boc" },
  "29l-deepseek-tra-dang-mang": { caiDat: { ...CD, dichBang: "deepseek", dp: { ds: "sk-ds", groq: "gsk", cf: true } }, dsDang: "mang" },
  "29f-deepseek-dich-bu": { caiDat: { ...CD, dichBang: "deepseek", dp: { ds: "sk-ds", groq: "gsk", cf: true } }, dsThieu: true },
  "29g-deepseek-tra-chu-trung": { caiDat: { ...CD, dichBang: "deepseek", dp: { ds: "sk-ds", groq: "gsk", cf: true } }, dsTrung: true },
  "29h-gemini-con-chu-trung": { caiDat: { ...CD, dp: { groq: "gsk" } }, cau: [{ start: 1, end: 3, zh: "你好朋友", vi: "你好朋友" }, { start: 4, end: 5.5, zh: "谢谢", vi: "Cảm ơn nhé" }] },
  "25-nghe-thu": { caiDat: { ...CD, bat: DU, dv: { ...CD.dv, fpt: { khoa: "fk-fpt", giong: "myan" }, vt: { khoa: "vt-ok", giong: "hcm-diemmy" } } }, chiCaiDat: true },
  "33-viettel-doc": { caiDat: { ...CD, bat: { ...DU, el: false }, dv: { ...CD.dv, vt: { khoa: "vt-ok", giong: "hue-maingoc" } } } },
  "33d-viettel-het-ky-tu": { caiDat: { ...CD, bat: { ...DU, el: false }, dv: { ...CD.dv, vt: { khoa: "vt-het", giong: "hn-quynhanh" } } } },
  "33b-viettel-sai-ma": { caiDat: { ...CD, bat: { ...DU, el: false }, dv: { ...CD.dv, vt: { khoa: "sai", giong: "hn-quynhanh" } } } },
  "26-nghe-thu-iphone-chan": { caiDat: { ...CD, bat: DU }, chiCaiDat: true, chanLoa: true },
  "4c-gemini-nho-het-luot": { caiDat: { ...CD, dp: { groq: "gsk" } }, gemini: "het", sau: async (p, kq, goi) => {
      const truoc = goi.gemNghe || 0;
      await p.click("#nut-bat-dau");
      await p.waitForFunction(() => !document.getElementById("nut-bat-dau").disabled, null, { timeout: 120000 });
      await p.waitForSelector("#the-ket-qua:not(.an), #loi:not(.an)", { timeout: 120000 });
      kq.lan2 = { loi: (await p.textContent("#loi")).trim(), gemNgheThem: (goi.gemNghe || 0) - truoc, groq: goi.groq };
    } },
  "4e-google-het-chirp": { caiDat: { ...CD, dv: { ...CD.dv, gc: { giong: "vi-VN-Chirp3-HD-Aoede", ds: [{ ten: "vi-VN-Chirp3-HD-Aoede", nhan: "Tự nhiên nhất · Nữ · Chirp3-HD-Aoede" }, { ten: "vi-VN-Wavenet-B", nhan: "Tốt, rẻ · Nam · Wavenet-B" }, { ten: "vi-VN-Wavenet-A", nhan: "Tốt, rẻ · Nữ · Wavenet-A" }] } },
      __kyTu: { thang: new Date().toISOString().slice(0, 7), "gc-hd": 995000 } }, sau: async (p, kq) => { kq.dem = await p.evaluate(() => localStorage.getItem("phaha-dv-ky-tu")); } },
  "4i-gemini-khong-du-luot-bo-qua": { caiDat: { ...CD, bat: { el: false, gemini: true, fish: false, az: false, gc: false, edge: true }, __dung: { "max:gm:3t2o:doc": { n: 1 } } } },
  "4k-luu-cai-dat-quen-gioi-han-gemini": { caiDat: { ...CD, bat: { el: false, gemini: true, fish: false, az: false, gc: false, edge: true }, __dung: { "max:gm:3t2o:doc": { n: 1 } } }, luuLai: true },
  "4j-gemini-du-luot-van-doc": { caiDat: { ...CD, bat: { el: false, gemini: true, fish: false, az: false, gc: false, edge: true }, __dung: { "max:gm:3t2o:doc": { n: 15 } } } },
  "4h-edge-roi-vai-cau": { caiDat: { ...CD, bat: DU, dv: { el: CD.dv.el } }, elHet: 0, gemTTS: "het", edge: "roi", han: 600000 },
  "4m-iphone-chi-giong-may-tach-nhac": { caiDat: { ...CD, dichBang: "deepseek", dp: { ds: "sk-sai", groq: "gsk", cf: true }, bat: { el: false, vt: false, gemini: false, fpt: false, fish: false, az: false, gc: false, edge: false }, tachNhac: true, kiemPd: true, lop: LOP }, logo: true, dsSai: true, han: 600000,
      trong: async (p) => { await p.waitForSelector("#the-kiem-pd:not(.an)", { timeout: 60000 }); await p.click("#nut-bo-qua-pd"); },
      sau: async (p, kq) => { const nk = (await p.textContent("#o-nhat-ky")).split("\n");
        const iDoc = nk.findIndex((l) => /Đã đọc .*Giọng máy/.test(l)), iTach = nk.findIndex((l) => /Tách nhạc: .*âm thanh, kiểu/.test(l));
        if (nk.some((l) => /chạy song song với nghe/.test(l))) kq.loi = "Vẫn tách nhạc sớm khi dùng Giọng máy";
        else if (!(iDoc >= 0 && iTach > iDoc)) kq.loi = `Giọng máy không đọc trước tách nhạc (đọc ${iDoc}, tách ${iTach})`;
        else if (!nk.some((l) => /được \d+ câu \(dịch bằng Groq\)/.test(l))) kq.loi = "Nhật ký ghi sai dịch vụ dịch: " + nk.filter((l) => /được \d+ câu/.test(l)).join(" / "); } },
  "4l-giong-may-het-bo-nho-thu-lai": { caiDat: { ...CD, bat: DU, dv: { el: CD.dv.el } }, elHet: 0, gemTTS: "het", edge: "hong", mayOom: true, han: 600000 },
  "4f-giong-may": { caiDat: { ...CD, bat: DU, tachNhac: true, dv: { el: CD.dv.el } }, elHet: 0, gemTTS: "het", edge: "hong", han: 600000,
      sau: async (p, kq) => { kq.nhatMay = (await p.textContent("#o-nhat-ky")).split("\n").filter((l) => /Giọng máy|↪️|Đã đọc|Bỏ qua/.test(l)).join("\n"); } },
  "5-gemini-doc": { caiDat: { ...CD, bat: { ...DU, el: false } } },
  "6-du-phong-groq": { caiDat: { ...CD, dp: { groq: "gsk", cf: true, azNghe: true } }, gemini: "het" },
  "6b-groq-tra-mang": { caiDat: { ...CD, dp: { groq: "gsk" } }, gemini: "het", groqMang: true },
  "7-du-phong-cf": { caiDat: { ...CD, dp: { groq: "gsk", cf: true } }, gemini: "het", groq: "het" },
  "8-du-phong-az-or": { caiDat: { ...CD, dp: { groq: "gsk", cf: true, azNghe: true, or: "sk-or" } }, gemini: "het", groq: "het", cf: "hong" },
  "9-groq-bi-chan": { caiDat: { ...CD, dp: { groq: "gsk", cf: false } }, gemini: "het", groq: "chan" },
  "10-het-sach": { caiDat: { ...CD, dp: { groq: "gsk", cf: true } }, gemini: "het", groq: "het", cf: "hong" },
  "1b-lan-truoc-bi-tat-giua-chung": { caiDat: { ...CD, tachNhac: true, lop: LOP, __dangChay: "nhac" }, logo: true },
  "1c-may-manh-chay-song-song": { caiDat: { ...CD, tachNhac: true, lop: LOP, __songSong: "bat" }, logo: true },
  "40-12-phut-300-cau": { caiDat: { ...CD, dichBang: "deepseek", dp: { ds: "sk-ds", groq: "gsk" }, bat: { el: false, gemini: false, fish: false, az: false, gc: false, edge: true }, tachNhac: true, lop: LOP }, logo: true, video: "dai12.mp4", daiGiay: 725, soCau: 300, dsDang: "du", han: 3600000 },
  "41-12-phut-500-cau": { caiDat: { ...CD, dichBang: "deepseek", dp: { ds: "sk-ds", groq: "gsk" }, bat: { el: false, gemini: false, fish: false, az: false, gc: false, edge: true }, tachNhac: true, lop: LOP }, logo: true, video: "dai12.mp4", daiGiay: 725, soCau: 500, dsDang: "du", han: 3600000 },
  "42-20-phut-500-cau": { caiDat: { ...CD, dichBang: "deepseek", dp: { ds: "sk-ds", groq: "gsk" }, bat: { el: false, gemini: false, fish: false, az: false, gc: false, edge: true }, tachNhac: true, lop: LOP }, logo: true, video: "dai20.mp4", daiGiay: 1210, soCau: 500, dsDang: "du", han: 4800000 },
  "43-12-phut-300-cau-gemini-it-luot": { caiDat: { ...CD, dichBang: "deepseek", dp: { ds: "sk-ds", groq: "gsk" }, bat: { el: false, gemini: true, fish: false, az: false, gc: false, edge: true }, tachNhac: false, lop: LOP, __dung: { "max:gm:3t2o:doc": { n: 15 } } }, video: "dai12.mp4", daiGiay: 725, soCau: 300, dsDang: "du", han: 3600000 },
  "1f-chen-chu-treo-lam-lai": { caiDat: { ...CD, lop: { phuDe: { bat: true } } },
      truoc: async (p) => p.evaluate(() => { globalThis.__phahaTreoVe = 1; globalThis.__phahaChoVe = 4; }),
      sau: async (p, kq) => { const nk = await p.textContent("#o-nhat-ky");
        if (!/đứng im quá 4 giây \(lúc dựng hình\) → làm lại/.test(nk) || !/Dựng hình xong/.test(nk)) kq.loi = "Không làm lại khi chèn chữ đứng im"; } },
  "1g-chen-chu-treo-ca-hai-lan": { caiDat: { ...CD, lop: { phuDe: { bat: true } } },
      truoc: async (p) => p.evaluate(() => { globalThis.__phahaTreoVe = 99; globalThis.__phahaChoVe = 4; }),
      sau: async (p, kq) => { const ve = await p.textContent('[data-buoc="ve"]');
        if (!/cả 2 lần/.test(ve) || !kq.probe) kq.loi = "Treo cả 2 lần mà không xuất video không chữ: " + ve; } },
  "1h-thu-vien-ket-dung-du-phong": { caiDat: { ...CD, lop: { phuDe: { bat: true } } }, mbKet: true,
      sau: async (p, kq) => { const nk = await p.textContent("#o-nhat-ky");
        if (!/tải thư viện từ cdn.jsdelivr.net không được/.test(nk) || !/Dựng hình xong/.test(nk)) kq.loi = "Không chuyển sang thư viện dự phòng"; } },
  "1i-safari-ket-hoi-bo-ma-hoa": { caiDat: { ...CD, lop: { phuDe: { bat: true }, logo: { bat: false } } },
      truoc: async (p) => p.evaluate(() => { VideoEncoder.isConfigSupported = VideoDecoder.isConfigSupported = () => new Promise(() => {}); globalThis.__phahaDoanMa = "vp09"; }),
      sau: async (p, kq) => { const nk = await p.textContent("#o-nhat-ky");
        if (!/không trả lời câu hỏi giải mã .*→ tự đoán là được/.test(nk) || !/không trả lời câu hỏi mã hoá avc.*→ tự đoán là không/.test(nk) || !/Dựng hình xong: .*vp9/.test(nk) || !/vp9,video/.test(kq.probe || "")) kq.loi = "Không đi vòng được khi Safari kẹt: " + (kq.probe || "") + " :: " + kq.loi + " :: " + nk.split("\n").filter((x) => /Chèn|Dựng|❌|⚠️/.test(x)).join(" / "); } },
  "1j-ma-thang-cung-hong": { caiDat: { ...CD, lop: { phuDe: { bat: true }, logo: { bat: false } } },
      truoc: async (p) => p.evaluate(() => { VideoEncoder.isConfigSupported = VideoDecoder.isConfigSupported = () => new Promise(() => {}); }),
      sau: async (p, kq) => { const ve = await p.textContent('[data-buoc="ve"]');
        if (!/bị lỗi/.test(ve) || !kq.probe) kq.loi = "Mã thẳng hỏng mà không xuất video không chữ: " + ve + " :: " + kq.loi; } },
  "1k-chen-chu-loi-giai-ma-lam-lai": { caiDat: { ...CD, tachNhac: true, lop: LOP }, logo: true,
      truoc: async (p) => p.evaluate(() => { globalThis.__phahaLoiVe = 1; }),
      sau: async (p, kq) => { const nk = await p.textContent("#o-nhat-ky");
        if (!/bị lỗi: Decoder failure → làm lại/.test(nk) || !/Dựng hình xong/.test(nk) || !kq.probe) kq.loi = "Không làm lại khi giải mã lỗi :: " + kq.loi; } },
  "1l-chen-chu-loi-giai-ma-ca-hai-lan": { caiDat: { ...CD, lop: LOP }, logo: true,
      truoc: async (p) => p.evaluate(() => { globalThis.__phahaLoiVe = 9; }),
      sau: async (p, kq) => { const ve = await p.textContent('[data-buoc="ve"]');
        if (!/cả 2 lần/.test(ve) || !kq.probe) kq.loi = "Lỗi giải mã 2 lần mà không xuất video không chữ: " + ve + " :: " + kq.loi; } },
  "1d-hai-thanh-che": { caiDat: { ...CD, lop: { phuDe: { bat: true }, che: { bat: true, kieu: "mau", mau: "#ff0000", x: 50, y: 88, w: 90, h: 10 }, che2: { bat: true, kieu: "mau", mau: "#0000ff", x: 50, y: 10, w: 90, h: 10 } } }, sau: async (p, kq) => { kq.oChe2 = await p.$$eval('[data-o^="lop.che2"]', (d) => d.length); } },
  "1e-chon-giong-nhanh": { caiDat: { ...CD, bat: { ...DU, el: true, gemini: true, edge: true } }, gemTTS: "het", truoc: async (p) => {
    // Tắt ElevenLabs và Gemini ngay ở màn hình chính → video này phải đọc bằng giọng còn bật
    for (const ten of ["ElevenLabs", "Gemini"]) await p.locator("#ds-giong-nhanh label", { hasText: ten }).first().locator("input").uncheck();
  }, sau: async (p, kq, goi) => { kq.batSau = await p.evaluate(() => JSON.parse(localStorage.getItem("phaha-dv-cai-dat")).bat); kq.dongGiong = (await p.textContent("#o-nhat-ky")).match(/thứ tự giọng ([^·]+)/)?.[1]; } },
  "13b-sua-nhan-mau-h264": { caiDat: { ...CD, lop: LOP }, video: "thu.mp4", hinhAvcPc: true },
  "11-ai-tach-hong": { caiDat: { ...CD, tachNhac: true }, ort: "404" },
  "12-giam-tieng": { caiDat: { ...CD, tachNhac: true, mhTach: "giam" } },
  "13-h264-khong-ve-duoc": { caiDat: { ...CD, lop: LOP }, video: "thu.mp4" },
  "14-khong-tieng": { caiDat: CD, video: "khongtieng.mp4" },
  "15-mono": { caiDat: { ...CD, tachNhac: true }, video: "mono.mp4" },
  "16-xoay-doc": { caiDat: { ...CD, lop: LOP }, video: "thu-xoay.mp4" },
  "17-video-dai": { caiDat: CD, video: "dai.mp4", gemCham: 2000 },
  "18-lam-lai": { caiDat: { ...CD, tachNhac: true }, sau: async (p, kq, goi) => {
      const truoc = { ...goi };
      await p.fill(".cau textarea >> nth=0", "Chào cả nhà nhé");
      await p.click("#nut-lam-lai");
      await p.waitForFunction(() => !document.getElementById("nut-lam-lai").disabled, null, { timeout: 120000 });
      kq.ketQuaHien = await p.isVisible("#the-ket-qua");
      kq.lamLai = { loi: (await p.textContent("#loi")).trim(), gcThem: (goi.gc || 0) - (truoc.gc || 0), gemThem: (goi.gemNghe || 0) - (truoc.gemNghe || 0),
        tachLai: /Tách nhạc: dùng|Tách nhạc: 0/.test((await p.textContent("#o-nhat-ky"))) };
      kq.nhatKyLamLai = (await p.textContent("#o-nhat-ky")).split("\n").slice(0, 40).join("\n");
      if (!kq.ketQuaHien) return;
      const [dl] = await Promise.all([p.waitForEvent("download", { timeout: 10000 }), p.click("#nut-phu-de")]);
      kq.srt = fs.readFileSync(await dl.path(), "utf8").split("\n").slice(0, 3).join(" / ");
    } },
  "19-lam-lai-2-lan-day-du": { caiDat: { ...CD, tachNhac: true, lop: LOP }, logo: true, sau: async (p, kq) => {
      kq.lan = [];
      for (const chu of ["Lần sửa một", "Lần sửa hai"]) {
        await p.fill(".cau textarea >> nth=1", chu);
        await p.click("#nut-lam-lai");
        await p.waitForFunction(() => !document.getElementById("nut-lam-lai").disabled, null, { timeout: 120000 });
        kq.lan.push({ loi: (await p.textContent("#loi")).trim(), buoc: await p.$$eval(".cac-buoc li", (ls) => ls.map((l) => l.querySelector(".dau").textContent).join("")) });
      }
    } },
  "20-doi-video": { caiDat: { ...CD, tachNhac: true, lop: LOP }, sau: async (p, kq) => {
      await p.setInputFiles("#o-video", `${S}/mono.mp4`);
      await p.click("#nut-bat-dau");
      await p.waitForFunction(() => !document.getElementById("nut-bat-dau").disabled && document.getElementById("the-tien-do").querySelector(".dang") === null, null, { timeout: 120000 });
      await p.waitForSelector("#the-ket-qua:not(.an), #loi:not(.an)", { timeout: 120000 });
      kq.video2 = { loi: (await p.textContent("#loi")).trim(), buoc: await p.$$eval(".cac-buoc li", (ls) => ls.map((l) => l.querySelector(".dau").textContent).join("")),
        tachMoi: /Tách nhạc: 00:09/.test(await p.textContent("#o-nhat-ky")) };
    } },
};
const chon = process.argv.slice(2);
for (const [ten, o] of Object.entries(KICH_BAN)) {
  if (chon.length && !chon.some((c) => ten.startsWith(c))) continue;
  try {
    const kq = await chay(ten, o);
    const { nhatKy, ...gon } = kq;
    console.log(JSON.stringify(gon, (k, v) => (v instanceof Set ? [...v] : v)));
    fs.writeFileSync(`${S}/kt-${ten}.log`, nhatKy);
  } catch (e) { console.log(JSON.stringify({ ten, NGOAI_LE: String(e.message).slice(0, 300) })); }
}
await b.close(); srv.close();
