// Chế độ khách của cổng thông tin (v3.39, migration 0147 — CAU-HOI X-5): phần THUẦN (không DOM, không mạng; unit test frontend/tests/khach.test.mjs).
// Khách = người không đăng nhập; trang đọc dữ liệu bằng mã truy cập ngắn hạn của tài khoản chỉ xem dành riêng (Edge Function cong-thong-tin).
// Mã nhớ trong sessionStorage của thẻ trình duyệt (tải lại trang không phải xin lại) tới khi gần hết hạn.
export const TEN_KHACH = 'khach-cong-thong-tin';   // tên đăng nhập của tài khoản khách (0147; có gạch nối nên không tạo được ở Quản trị › Tài khoản)
export const KHOA_LUU = 'vptu.khach';   // tiền tố khoá sessionStorage; auth/khach.js nối thêm mã dự án Supabase
export const KHOA_CONG = 'vptu.cong';   // localStorage: '1' = máy này lần trước thấy cổng đang mở → index.html hiện màn chờ thay cho màn đăng nhập
export const DU_TRU_GIAY = 5 * 60;   // còn dưới 5 phút thì coi như hết hạn — xin mã mới

// k: { access_token, het_han (giây epoch), id } — còn dùng được tại thời điểm bayGio (ms)?
export function conHan(k, bayGio = Date.now(), duTru = DU_TRU_GIAY) {
  return Boolean(k?.access_token && k?.id && Number(k.het_han) - Math.floor(bayGio / 1000) > duTru);
}
// Chuỗi đã lưu → mã còn hạn hoặc null (chuỗi hỏng, thiếu trường, hết hạn đều là null).
export function docLuu(chuoi, bayGio = Date.now()) {
  try { const k = JSON.parse(chuoi || 'null'); return conHan(k, bayGio) ? { access_token: k.access_token, het_han: Number(k.het_han), id: k.id } : null; } catch { return null; }
}
// Kết quả của function cong-thong-tin → mã dùng được hoặc null (cổng đóng / trả thiếu).
export function tuKetQua(kq, bayGio = Date.now()) {
  const k = kq?.mo ? { access_token: kq.access_token, het_han: Number(kq.het_han), id: kq.id } : null;
  return conHan(k, bayGio, 60) ? k : null;
}
// Bao lâu nữa (ms) thì xin mã mới: trước lúc hết hạn DU_TRU_GIAY, ít nhất 30 giây.
export const choLamMoi = (k, bayGio = Date.now()) => Math.max(30_000, (Number(k.het_han) - DU_TRU_GIAY) * 1000 - bayGio);
