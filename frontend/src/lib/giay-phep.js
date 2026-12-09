// Giấy phép của bộ cài bàn giao cho đơn vị khác (v3.40, migration 0148 — docs/BO-CAI.md đợt 1): phần thuần cho màn Quản trị › Giấy phép.
// Thuần — unit test frontend/tests/giay-phep.test.mjs.

// Thẻ Quản trị › Giấy phép chỉ có ở HỆ THỐNG GỐC (nơi cấp mã kích hoạt). Bản sản phẩm cài ở đơn vị khác không cấp mã cho ai: ẩn thẻ, kể cả với người
// quản trị hệ thống của đơn vị đó (bảng giay_phep ở cơ sở dữ liệu của họ không được bộ cài nào hỏi tới).
export const duocQuanLyGiayPhep = (u, laBanSanPham) => Boolean(u?.quan_tri_he_thong) && !laBanSanPham;

const NGAY_MS = 24 * 3600 * 1000;
const SAP_HET = 30;   // còn từ 30 ngày trở xuống thì báo "sắp hết hạn"

// Số ngày còn lại tới hết ngày hạn (0 = hết hạn hôm nay, vẫn còn hiệu lực trong ngày); null = không thời hạn.
export function soNgayConLai(hetHan, homNay) {
  if (!hetHan) return null;
  return Math.round((Date.parse(`${hetHan}T00:00:00Z`) - Date.parse(`${homNay}T00:00:00Z`)) / NGAY_MS);
}

// Trạng thái hiển thị: { ma, nhan, lop } — khoá xét trước hạn (như hàm gp_ly_do ở cơ sở dữ liệu).
export function trangThaiGiayPhep(g, homNay) {
  if (g.bi_khoa) return { ma: 'khoa', nhan: 'Đã khoá', lop: 'tt-qua' };
  const con = soNgayConLai(g.het_han, homNay);
  if (con !== null && con < 0) return { ma: 'het-han', nhan: 'Hết hạn', lop: 'tt-qua' };
  if (con !== null && con <= SAP_HET) return { ma: 'sap-het', nhan: con === 0 ? 'Hết hạn hôm nay' : `Còn ${con} ngày`, lop: 'tt-cho' };
  return { ma: 'hieu-luc', nhan: 'Hiệu lực', lop: 'tt-xong' };
}

// Tóm tắt đầu màn: số giấy phép theo trạng thái và số đã kích hoạt.
export function tomTatGiayPhep(ds, homNay) {
  const dem = { tong: ds.length, 'hieu-luc': 0, 'sap-het': 0, 'het-han': 0, khoa: 0, daKichHoat: 0 };
  for (const g of ds) { dem[trangThaiGiayPhep(g, homNay).ma] += 1; if (g.ma_cai_dat) dem.daKichHoat += 1; }
  return dem;
}

// Xếp: việc cần để ý lên trước (hết hạn, sắp hết, khoá), rồi theo ngày cấp mới nhất.
export function sapXepGiayPhep(ds, homNay) {
  const uuTien = { 'het-han': 0, 'sap-het': 1, khoa: 2, 'hieu-luc': 3 };
  return [...ds].sort((a, b) => uuTien[trangThaiGiayPhep(a, homNay).ma] - uuTien[trangThaiGiayPhep(b, homNay).ma] || String(b.tao_luc || '').localeCompare(String(a.tao_luc || '')));
}
