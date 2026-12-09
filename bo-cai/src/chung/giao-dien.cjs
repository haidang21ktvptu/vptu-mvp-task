// Hoàn thiện bản giao diện dựng sẵn cho MỘT đơn vị (docs/BO-CAI.md mục 11): chép gói giao-dien/ của sản phẩm sang thư mục làm việc, thay chỗ giữ
// trong các tệp .html (tên đơn vị; địa chỉ máy chủ dữ liệu trong chính sách nội dung), ghi tệp cau-hinh.js, đặt biểu trưng của đơn vị nếu có.
// Gói mã JavaScript đã dựng không bị sửa. Thuần logic (chỉ dùng node:fs, node:path) — có unit test.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { DU_AN, TRUONG_HTML, choGiu } = require('./cho-giu.cjs');

const thoatHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Nguồn (https://máy-chủ) và nguồn kết nối thời gian thực (wss://máy-chủ) của địa chỉ máy chủ dữ liệu.
function nguonCua(diaChi) {
  const u = new URL(diaChi);
  if (!/^https?:$/.test(u.protocol)) throw new Error('Địa chỉ máy chủ dữ liệu phải bắt đầu bằng https://');
  return { goc: u.origin, ws: `${u.protocol === 'http:' ? 'ws:' : 'wss:'}//${u.host}` };
}

// Thay chỗ giữ trong một trang HTML. cauHinh: các khoá VITE_DV_* (chữ); supabaseUrl: địa chỉ máy chủ dữ liệu của đơn vị.
function thayChoGiu(html, { cauHinh, supabaseUrl }) {
  const { goc, ws } = nguonCua(supabaseUrl);
  let kq = String(html).replaceAll(`https://${DU_AN}.supabase.co`, goc).replaceAll(`wss://${DU_AN}.supabase.co`, ws);
  for (const k of TRUONG_HTML) kq = kq.replaceAll(choGiu(k), thoatHtml(cauHinh[k]));
  return kq;
}

const CHU_THICH = `// Cấu hình của hệ thống tại đơn vị — bộ cài ghi tệp này. Trang nạp tệp này trước mã của ứng dụng.
// Đổi tên đơn vị, tên phòng: sửa các mục VITE_DV_* dưới đây rồi đưa lại thư mục giao diện lên nơi đặt trang (xem phiếu bàn giao).
// Không đổi mã phòng (P01, P02…) khi đã có tài khoản thuộc phòng đó. Không sửa ba mục VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY,
// VITE_GIAY_PHEP_MA_CAI_DAT nếu không cài lại hệ thống.
`;
// Nội dung tệp cau-hinh.js. Dấu < và hai ký tự xuống dòng đặc biệt (mã 2028, 2029) được viết dạng \\uXXXX để tệp luôn là mã hợp lệ và không
// chứa được thẻ đóng script.
const KY_TU_CAN_VIET_MA = new RegExp(`[<${String.fromCharCode(0x2028, 0x2029)}]`, 'g');
function noiDungCauHinh(cauHinh) {
  const json = JSON.stringify(cauHinh, null, 2).replace(KY_TU_CAN_VIET_MA, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
  return `${CHU_THICH}window.__CAU_HINH__ = ${json};\n`;
}

const tepTrong = (thuMuc, goc = thuMuc) => fs.readdirSync(thuMuc, { withFileTypes: true }).flatMap((m) => (m.isDirectory() ? tepTrong(path.join(thuMuc, m.name), goc)
  : [path.relative(goc, path.join(thuMuc, m.name))]));

// hoanThien({ nguon, dich, cauHinh, supabaseUrl, khoaCongKhai, mayChuGiayPhep, maCaiDat, bieuTrung? }) → { soTep, soHtml }
//   cauHinh: kết quả cauHinhDonVi (src/chung/don-vi.cjs); bieuTrung: đường dẫn tệp PNG biểu trưng của đơn vị (không có thì giữ ảnh trung tính).
function hoanThien({ nguon, dich, cauHinh, supabaseUrl, khoaCongKhai, mayChuGiayPhep, maCaiDat, bieuTrung }) {
  if (!fs.existsSync(path.join(nguon, 'index.html'))) throw new Error('Gói giao diện của sản phẩm thiếu index.html.');
  if (!khoaCongKhai) throw new Error('Thiếu khoá công khai của máy chủ dữ liệu.');
  fs.rmSync(dich, { recursive: true, force: true });
  fs.cpSync(nguon, dich, { recursive: true });
  const ds = tepTrong(dich);
  let soHtml = 0;
  for (const t of ds.filter((x) => x.endsWith('.html'))) {
    const p = path.join(dich, t);
    const moi = thayChoGiu(fs.readFileSync(p, 'utf8'), { cauHinh, supabaseUrl });
    if (moi.includes('@@') || moi.includes(DU_AN)) throw new Error(`Còn chỗ giữ chưa thay trong ${t}.`);
    fs.writeFileSync(p, moi);
    soHtml += 1;
  }
  const { goc } = nguonCua(supabaseUrl);
  fs.writeFileSync(path.join(dich, 'cau-hinh.js'), noiDungCauHinh({ VITE_SUPABASE_URL: goc, VITE_SUPABASE_ANON_KEY: khoaCongKhai, ...cauHinh,
    VITE_GIAY_PHEP_MAY_CHU: mayChuGiayPhep || '', VITE_GIAY_PHEP_MA_CAI_DAT: maCaiDat || '' }));
  if (bieuTrung && fs.existsSync(bieuTrung)) fs.copyFileSync(bieuTrung, path.join(dich, 'brand', 'bieu-trung.png'));
  return { soTep: ds.length + 1, soHtml };
}

module.exports = { hoanThien, thayChoGiu, noiDungCauHinh, thoatHtml, nguonCua };
