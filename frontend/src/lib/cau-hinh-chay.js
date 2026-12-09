// Cấu hình LÚC CHẠY của bản sản phẩm (v3.40 — docs/BO-CAI.md đợt 2). Bản dựng sẵn bàn giao cho đơn vị khác không biết trước máy chủ dữ liệu, tên đơn vị,
// danh sách phòng: bộ cài ghi các giá trị đó vào tệp cau-hinh.js đặt cạnh index.html (window.__CAU_HINH__ = { … }), trang nạp tệp này trước mã của ứng dụng.
// Chỉ bản dựng với VITE_BAN_SAN_PHAM=1 mới đọc; bản của hệ thống gốc (GitHub Pages) không đọc biến này, không có cách nào đổi cấu hình lúc chạy.
// Thuần — unit test frontend/tests/don-vi.test.mjs.
export function docCauHinhChay(goc, laSanPham) {
  const c = laSanPham ? goc?.__CAU_HINH__ : null;
  return c && typeof c === 'object' && !Array.isArray(c) ? c : {};
}

const env = import.meta.env || {};   // chạy bằng Node (unit test) không có import.meta.env
const BAN_SAN_PHAM = env.VITE_BAN_SAN_PHAM === '1';
export const LA_BAN_SAN_PHAM = BAN_SAN_PHAM;   // true: bản cài ở đơn vị khác (docs/BO-CAI.md); false: hệ thống gốc
export const CAU_HINH_CHAY = docCauHinhChay(BAN_SAN_PHAM ? globalThis : null, BAN_SAN_PHAM);

// Giá trị chữ khác rỗng của một khoá, hoặc undefined (để nơi gọi dùng giá trị lúc dựng).
export const chuChay = (k, c = CAU_HINH_CHAY) => (typeof c[k] === 'string' && c[k] ? c[k] : undefined);
