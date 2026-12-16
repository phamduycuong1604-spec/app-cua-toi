// Kiểm tra bước làm sạch từng đoạn giọng đọc (lamGon): cắt tạp âm "xoẹt" ở 2 đầu, giữ phụ âm, bỏ lệch DC, 2 đầu êm
// Chạy: node am-thanh-test.mjs   (dùng cho cả dich-video lẫn pha-rednote/web/phaha)
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";

const R = 24000, sec = (s) => Math.round(s * R);
let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const im = (s) => new Float32Array(sec(s));
const nhieu = (s, a) => Float32Array.from({ length: sec(s) }, () => rnd() * a);
const giong = (s, a) => Float32Array.from({ length: sec(s) }, (_, i) => (a * (Math.sin((2 * Math.PI * 180 * i) / R) + 0.5 * Math.sin((2 * Math.PI * 360 * i) / R))) / 1.5);
const noi = (...p) => { const x = new Float32Array(p.reduce((t, q) => t + q.length, 0)); let o = 0; for (const q of p) { x.set(q, o); o += q.length; } return x; };

for (const goc of ["../am-thanh.js", "../../pha-rednote/web/phaha/am-thanh.js"]) {
  const tep = new URL(goc, import.meta.url);
  if (!fs.existsSync(tep)) continue;
  // thay phần import (nen.js, loi-noi.js cần trình duyệt) bằng bản giả để chạy được trên Node
  const goc0 = fs.readFileSync(tep, "utf8");
  const ma = goc0.replace(/^import .*$/gm, "").replace(/^/, "const TAN_SO_DOC = 24000;" + (/function boChuThichAmThanh/.test(goc0) ? "" : " const boChuThichAmThanh = (x) => x;") + "\n");
  const tam = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "am-")), "am-thanh.mjs");
  fs.writeFileSync(tam, ma);
  const { lamGon } = await import(tam);

  // tạp âm đầu – lặng – phụ âm "x" – lời đọc – lặng – tạp âm "xoẹt" cuối, cộng lệch DC
  const x = noi(nhieu(0.1, 0.06), im(0.08), nhieu(0.08, 0.1), giong(1.0, 0.3), im(0.1), nhieu(0.15, 0.12), im(0.05)).map((v) => v + 0.02);
  const y = lamGon(x);
  const dai = y.length / R;
  assert.ok(dai > 1.05 && dai < 1.2, `${goc}: cắt sai độ dài ${dai.toFixed(3)} giây (mong ~1,08: giữ phụ âm + lời, bỏ tạp âm 2 đầu)`);
  assert.ok(Math.abs(y.reduce((t, v) => t + v, 0) / y.length) < 0.002, `${goc}: còn lệch DC`);
  assert.ok(Math.abs(y[0]) < 1e-3 && Math.abs(y[y.length - 1]) < 1e-3, `${goc}: 2 đầu không êm (dễ kêu "tách")`);
  assert.ok(Math.max(...y.map(Math.abs)) <= 0.98, `${goc}: vọt quá ±0,98`);
  // tạp âm nhỏ không bị khuếch đại quá 2 lần
  const nho = lamGon(noi(giong(0.5, 0.02)));
  assert.ok(Math.max(...nho.map(Math.abs)) < 0.06, `${goc}: khuếch đại quá tay`);
  // không bao giờ trả về rỗng khi có âm thanh (kể cả âm thanh lạ: chỉ DC, vài mẫu đổi dấu)
  assert.ok(lamGon(new Float32Array(2400).fill(0.3)).length > 0, `${goc}: đoạn chỉ có DC bị xoá sạch`);
  assert.ok(lamGon(Float32Array.from([0.37, -0.37, 0.37, -0.37])).length === 4, `${goc}: đoạn ngắn bị xoá`);
  // tiếng rè dính SÁT ngay sau lời đọc (không có khoảng lặng) → vẫn phải cắt
  const sat = lamGon(noi(giong(1.0, 0.3), nhieu(0.25, 0.15)));
  assert.ok(sat.length / R < 1.05, `${goc}: còn giữ tiếng rè dính sát cuối câu (${(sat.length / R).toFixed(3)} giây, lời chỉ dài 1 giây)`);
  const duoi = sat.subarray(sat.length - sec(0.05));
  let doiDauDuoi = 0;
  for (let i = 1; i < duoi.length; i++) if ((duoi[i] >= 0) !== (duoi[i - 1] >= 0)) doiDauDuoi++;
  assert.ok(doiDauDuoi / duoi.length < 0.1, `${goc}: đuôi đoạn còn tiếng rè`);
  // nhiễu kiểu radio (nhiễu TRẦM, ít đổi dấu – bộ lọc cũ không nhận ra) ở khoảng nghỉ giữa 2 câu và sát cuối đoạn
  const tram = (s, a) => { let y = 0; return Float32Array.from({ length: sec(s) }, () => (y = 0.7 * y + 0.3 * rnd() * 2) * a); };
  const vr = noi(giong(0.6, 0.3), tram(0.4, 0.5), giong(0.6, 0.3), tram(0.3, 0.5));
  const vrRa = lamGon(vr);
  const giua = vrRa.subarray(sec(0.65), sec(0.95)), duoiVr = vrRa.subarray(Math.max(0, vrRa.length - sec(0.05)));
  const doToDoan = (v) => Math.sqrt(v.reduce((t, x) => t + x * x, 0) / Math.max(1, v.length));
  assert.ok(vrRa.length / R < 1.75, `${goc}: còn giữ nhiễu radio cuối đoạn (${(vrRa.length / R).toFixed(2)} giây)`);
  assert.ok(doToDoan(giua) < 0.01, `${goc}: còn nhiễu radio ở khoảng nghỉ giữa câu (độ to ${doToDoan(giua).toFixed(3)})`);
  assert.ok(doToDoan(vrRa.subarray(sec(0.1), sec(0.5))) > 0.05, `${goc}: lời đọc bị tắt nhầm`);
  void duoiVr;
  // 2 lượt đọc to nhỏ khác nhau → sau khi làm sạch to đều nhau (chuyển đoạn không bị chỗ to chỗ nhỏ)
  const doTo = (v) => Math.sqrt(v.reduce((t, x) => t + x * x, 0) / v.length);
  const a1 = lamGon(giong(1, 0.2)), a2 = lamGon(giong(1, 0.5));
  assert.ok(Math.abs(doTo(a1) / doTo(a2) - 1) < 0.1, `${goc}: 2 đoạn to nhỏ khác nhau (${doTo(a1).toFixed(3)} / ${doTo(a2).toFixed(3)})`);
  // cắt 1 lượt đọc 3 câu thành từng câu đúng chỗ ngắt hơi (chỉ bản dich-video có hàm này)
  const m = await import(tam);
  if (m.chiaTheoCau) {
    const luot = noi(giong(1.0, 0.3), im(0.3), giong(0.5, 0.3), im(0.25), giong(0.8, 0.3));
    const phan = m.chiaTheoCau(luot, [20, 10, 16]);
    const dai3 = phan.map((p) => p.length / R);
    assert.equal(phan.length, 3, `${goc}: cắt sai số câu`);
    assert.ok(Math.abs(dai3[0] - 1.15) < 0.12 && Math.abs(dai3[1] - 0.775) < 0.12 && Math.abs(dai3[2] - 0.925) < 0.12, `${goc}: cắt không đúng chỗ ngắt hơi: ${dai3.map((d) => d.toFixed(2)).join(" / ")}`);
    const lien = m.chiaTheoCau(giong(2, 0.3), [5, 5]);
    assert.ok(lien.length === 2 && lien[0].length > 0 && lien[1].length > 0, `${goc}: không có khoảng lặng thì vẫn phải cắt đủ câu`);
    assert.equal(m.chiaTheoCau(new Float32Array(0), [3, 4]).length, 2, `${goc}: lượt rỗng vẫn trả đủ câu`);
  }
  console.log(`✅ ${goc}: làm sạch giọng đúng (${dai.toFixed(2)} giây)`);
}
