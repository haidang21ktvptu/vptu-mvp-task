// Dùng chung cho unit test đọc lại tệp .xlsx do ứng dụng ghi (ZIP kiểu STORE): tách các phần, kiểm thẻ XML cân đối, đọc giá trị ô của một trang tính.
export function docZip(b) {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength); const ra = {}; let o = 0;
  while (dv.getUint32(o, true) === 0x04034b50) {
    const co = dv.getUint32(o + 18, true); const nTen = dv.getUint16(o + 26, true); const nThem = dv.getUint16(o + 28, true);
    const ten = new TextDecoder().decode(b.subarray(o + 30, o + 30 + nTen));
    ra[ten] = { du: b.subarray(o + 30 + nTen + nThem, o + 30 + nTen + nThem + co), crc: dv.getUint32(o + 14, true) };
    o += 30 + nTen + nThem + co;
  }
  return ra;
}
export const crc32 = (b) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; } return ~c >>> 0; };
export const chu = (z, ten) => new TextDecoder().decode(z[ten].du);
// Thẻ đóng mở cân đối và ký tự & đã escape (đủ để bắt lỗi ghép chuỗi XML).
export function canDoi(xml) {
  const chong = [];
  for (const m of xml.matchAll(/<(\/?)([A-Za-z_][\w:.-]*)((?:"[^"]*"|[^">])*?)(\/?)>/g)) {
    if (m[4]) continue;
    if (!m[1]) chong.push(m[2]); else if (chong.pop() !== m[2]) return false;
  }
  return chong.length === 0 && !/&(?!amp;|lt;|gt;|quot;|apos;)/.test(xml);
}
const giai = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
// Giá trị các ô của một trang tính: { A1: 'chữ' | số } (ô rỗng không có khoá).
export function oCuaTrang(xml) {
  const ra = {};
  for (const m of xml.matchAll(/<c r="([A-Z]+\d+)"[^>]*?(?:\/>|>(?:<v>([^<]*)<\/v>|<is><t[^>]*>([\s\S]*?)<\/t><\/is>)<\/c>)/g)) {
    if (m[2] !== undefined) ra[m[1]] = Number(m[2]); else if (m[3] !== undefined) ra[m[1]] = giai(m[3]);
  }
  return ra;
}
// Tên các trang tính theo thứ tự và các trang đã đọc ô: { ten: [...], trang: { 'Tên': { A1: … } }, xml: { 'Tên': chuỗi } }.
export function docTep(bytes) {
  const z = docZip(bytes); const ten = [...chu(z, 'xl/workbook.xml').matchAll(/<sheet name="([^"]+)"/g)].map((m) => giai(m[1]));
  const xml = Object.fromEntries(ten.map((t, i) => [t, chu(z, `xl/worksheets/sheet${i + 1}.xml`)]));
  return { z, ten, xml, trang: Object.fromEntries(ten.map((t) => [t, oCuaTrang(xml[t])])) };
}
