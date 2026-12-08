// v3.38 (migration 0144, chủ dự án duyệt 8/12/2026 — CAU-HOI X-2): tài khoản CHỈ XEM — cờ accounts.chi_xem trên một tài khoản chuyên viên không
// thuộc phòng (chỉ tạo ở Quản trị › Tài khoản). Cơ sở dữ liệu cho tài khoản này đọc mọi nhiệm vụ (như cấu hình xem toàn bộ, 0103) và CHẶN mọi lệnh ghi
// (chốt ghi trên mọi bảng, không tải tệp lên). Giao diện theo đúng điều đó: menu chỉ có các màn xem (views/shell/menu.js), không nút giao việc, cập
// nhật, nộp minh chứng, chỉ đạo; các lệnh "đánh dấu đã đọc" tự động không gửi đi (lib/kl/dieu-hanh.js…). Ẩn nút chỉ để gọn — chốt thật ở cơ sở dữ liệu.
import { state } from './state.js';

export const laChiXem = (u = state.user) => Boolean(u?.chi_xem);
// Cụm từ ghi chú chế độ chỉ xem trên các màn (v3.39, 0147): khách của cổng thông tin không phải "tài khoản chỉ xem".
export const nhanChiXem = (u = state.user, hoa = false) => {
  const n = u?.khach ? 'xem không cần đăng nhập' : 'tài khoản chỉ xem';
  return hoa ? n.charAt(0).toUpperCase() + n.slice(1) : n;
};
// Tên người xuất ghi trong tệp xuất (Excel, báo cáo). v3.39 (0147): khách của cổng thông tin không có tên đăng nhập.
export const tenNguoiXuat = (u = state.user) => (u?.khach ? 'Khách (xem không cần đăng nhập)' : `${u?.full_name || ''} (${u?.username || ''})`);
