// v3.38 (migration 0144, chủ dự án duyệt 8/12/2026 — CAU-HOI X-2): tài khoản CHỈ XEM — cờ accounts.chi_xem trên một tài khoản chuyên viên không
// thuộc phòng (chỉ tạo ở Quản trị › Tài khoản). Cơ sở dữ liệu cho tài khoản này đọc mọi nhiệm vụ (như cấu hình xem toàn bộ, 0103) và CHẶN mọi lệnh ghi
// (chốt ghi trên mọi bảng, không tải tệp lên). Giao diện theo đúng điều đó: menu chỉ có các màn xem (views/shell/menu.js), không nút giao việc, cập
// nhật, nộp minh chứng, chỉ đạo; các lệnh "đánh dấu đã đọc" tự động không gửi đi (lib/kl/dieu-hanh.js…). Ẩn nút chỉ để gọn — chốt thật ở cơ sở dữ liệu.
import { state } from './state.js';

export const laChiXem = (u = state.user) => Boolean(u?.chi_xem);
