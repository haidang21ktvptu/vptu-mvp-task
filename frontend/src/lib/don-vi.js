// Tên đơn vị và danh sách phòng của bản đang chạy (v3.40 — docs/BO-CAI.md đợt 2). Giá trị lấy từ biến môi trường VITE_DV_* lúc dựng; không đặt thì là
// Văn phòng Tỉnh ủy Cao Bằng (don-vi-mac-dinh.js). Thuần — unit test frontend/tests/don-vi.test.mjs.
import { MAC_DINH_DON_VI, PHONG_MAC_DINH } from './don-vi-mac-dinh.js';
import { CAU_HINH_CHAY } from './cau-hinh-chay.js';

const env = import.meta.env || {};   // chạy bằng Node (unit test) không có import.meta.env
// Thứ tự: tệp cau-hinh.js của bản sản phẩm (bộ cài ghi) → biến môi trường lúc dựng → mặc định. Chuỗi rỗng là giá trị hợp lệ (ví dụ không có cơ quan cấp trên).
export const layTu = (chay, moiTruong) => (k) => (typeof chay[k] === 'string' ? chay[k] : typeof moiTruong[k] === 'string' ? moiTruong[k] : MAC_DINH_DON_VI[k]);
const lay = layTu(CAU_HINH_CHAY, env);
// Tên hiển thị được ghép thẳng vào HTML ở nhiều màn (tiêu đề, bản in, phiếu): bỏ các ký tự có nghĩa trong HTML để một tên nhập sai trong tệp cấu hình
// không làm vỡ trang (bộ cài cũng không nhận các ký tự này); gộp khoảng trắng thừa.
export const tenSach = (s) => String(s ?? '').replace(/[<>"'&`\\]/g, '').replace(/\s+/g, ' ').trim();

export const TEN_DON_VI = tenSach(lay('VITE_DV_TEN'));
export const TEN_DON_VI_DAY_DU = tenSach(lay('VITE_DV_TEN_DAY_DU'));
export const TEN_CAP_TREN = tenSach(lay('VITE_DV_CAP_TREN'));
export const TEN_DONG_DUOI = tenSach(lay('VITE_DV_DONG_DUOI'));
export const DIA_DANH = tenSach(lay('VITE_DV_DIA_DANH'));
// Máy chủ giấy phép: danh sách địa chỉ được phép đặt LÚC DỰNG (cách nhau dấu phẩy; trống = bản của hệ thống gốc, không kiểm). Tệp cau-hinh.js chỉ được
// chọn MỘT địa chỉ trong danh sách đó (bộ cài ghi địa chỉ đã nhận mã kích hoạt); giá trị khác hoặc để trống thì dùng địa chỉ đầu — không tắt được việc kiểm.
export function chonMayChuGiayPhep(lucDung, lucChay) {
  const ds = String(lucDung || '').split(',').map((d) => d.trim()).filter(Boolean);
  return ds.includes(lucChay) ? lucChay : ds[0] || '';
}
export const MAY_CHU_GIAY_PHEP = chonMayChuGiayPhep(layTu({}, env)('VITE_GIAY_PHEP_MAY_CHU'), CAU_HINH_CHAY.VITE_GIAY_PHEP_MAY_CHU);
export const MA_CAI_DAT = lay('VITE_GIAY_PHEP_MA_CAI_DAT');

// Khối tên cơ quan trên bản in (hai dòng chữ hoa): cấp trên / đơn vị; không có cấp trên thì một dòng.
export const KHOI_TEN_IN = [TEN_CAP_TREN, TEN_DONG_DUOI].filter(Boolean).map((s) => s.toUpperCase());

// Danh sách phòng [[mã, tên, tên ngắn], …] — chuỗi JSON (biến môi trường) hoặc mảng (tệp cau-hinh.js). Dữ liệu hỏng → danh sách mặc định, không làm sập ứng dụng.
export function docDsPhong(chuoi) {
  try {
    const ds = typeof chuoi === 'string' ? JSON.parse(chuoi) : chuoi;
    if (!Array.isArray(ds) || !ds.length) return PHONG_MAC_DINH;
    const sach = ds.filter((p) => Array.isArray(p) && typeof p[0] === 'string' && /^[A-Z][A-Z0-9_]{0,39}$/.test(p[0]) && p[0] !== 'LANH_DAO_VAN_PHONG' && typeof p[1] === 'string' && tenSach(p[1]))
      .map(([ma, ten, ngan]) => [ma, tenSach(ten), typeof ngan === 'string' && tenSach(ngan) ? tenSach(ngan) : tenSach(ten).replace(/^Phòng\s+/i, '')]);
    const khongTrung = sach.filter(([ma], i) => sach.findIndex((p) => p[0] === ma) === i);   // mã lặp: giữ dòng đầu
    return khongTrung.length ? khongTrung : PHONG_MAC_DINH;
  } catch { return PHONG_MAC_DINH; }
}
export const DS_PHONG = docDsPhong(Array.isArray(CAU_HINH_CHAY.VITE_DV_PHONG) ? CAU_HINH_CHAY.VITE_DV_PHONG : lay('VITE_DV_PHONG'));
