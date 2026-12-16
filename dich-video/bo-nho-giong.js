// =====================================================
// BỘ NHỚ GIỌNG ĐỌC (IndexedDB): lưu từng gói giọng Gemini ĐÃ ĐỌC THÀNH CÔNG (đã làm sạch, CHƯA tăng tốc)
// → tải lại trang / bấm "Làm lại" / sau khi tạm dừng vẫn dùng lại được, chỉ đọc các gói còn thiếu.
// Khoá = mã băm (dịch vụ + giọng + loại Gemini + phiên bản xử lý + chữ đọc). KHÔNG dùng mã API trong khoá:
// đổi mã mà giữ nguyên chữ, loại, giọng thì vẫn dùng lại được audio.
// Không mở được IndexedDB (chế độ riêng tư…) thì chỉ nhớ trong lúc trang còn mở.
// =====================================================
export const XU_LY_GIONG = "lamGon-4"; // đổi khi cách làm sạch giọng thay đổi → không dùng lại audio xử lý kiểu cũ
const boNhoTam = new Map();
let csdl = null;

function moCsdl() {
  if (!globalThis.indexedDB) return Promise.resolve(null);
  csdl ||= new Promise((xong) => {
    let daXong = false;
    const ket = (db) => { if (daXong) { db?.close(); return; } daXong = true; clearTimeout(hen); xong(db); };
    const hen = setTimeout(() => ket(null), 2000);
    try {
      const yc = indexedDB.open("phaha-dv-giong", 1);
      yc.onupgradeneeded = () => yc.result.createObjectStore("giong", { keyPath: "id" });
      yc.onsuccess = () => { const db = yc.result; db.onversionchange = () => { db.close(); csdl = null; }; ket(db); };
      yc.onerror = yc.onblocked = () => ket(null);
    } catch { ket(null); }
  });
  return csdl;
}
async function giaoDich(id, giaTri) {
  const db = await moCsdl();
  if (!db) return null;
  return new Promise((xong) => {
    let tx, kq = null, daXong = false;
    const ket = () => { if (!daXong) { daXong = true; clearTimeout(hen); xong(kq); } };
    const hen = setTimeout(() => { try { tx?.abort(); } catch {} ket(); }, 2000);
    try {
      tx = db.transaction("giong", giaTri ? "readwrite" : "readonly");
      const kho = tx.objectStore("giong"), yc = giaTri ? kho.put({ ...giaTri, id }) : kho.get(id);
      yc.onsuccess = () => { if (!giaTri) kq = yc.result || null; };
      tx.oncomplete = ket;
      tx.onerror = tx.onabort = ket;
    } catch { ket(); }
  });
}
export async function maGoi(dv, giong, moHinh, chu) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode([XU_LY_GIONG, dv, giong, moHinh, chu].join("|")));
  return [...new Uint8Array(b)].map((n) => n.toString(16).padStart(2, "0")).join("");
}
// { mau: Float32Array (24 kHz, 1 kênh), mh, giong, tanSo, xuLy } hoặc null
export async function docGiongDaLuu(id) {
  const ban = boNhoTam.get(id) || (await giaoDich(id));
  if (!ban || !(ban.mau instanceof Float32Array) || !ban.mau.length) return null;
  boNhoTam.set(id, ban);
  return ban;
}
export async function luuGiong(id, ban) {
  if (!(ban?.mau instanceof Float32Array) || !ban.mau.length) return;
  boNhoTam.set(id, ban);
  await giaoDich(id, ban);
}
