// Điểm vào của app: nối các module lại, không chứa nghiệp vụ.
import './styles/main.css';
import { initActionDelegation } from './lib/actions.js';
import { initLogin, startSession } from './auth/login.js';
import { initChangePassword } from './auth/change-password.js';
import { restoreSession } from './auth/session.js';
import { initKhach, vaoKhach, hienLoiXemKhach } from './auth/khach.js';   // v3.39 (0147): cổng thông tin — chế độ khách
import { registerViews } from './views/index.js';
import { khoiPhucTu404 } from './views/shell/duong-dan.js';
import { mountGoi } from './components/goi.js';
import { mountDsGon } from './components/ds-gon.js';
import { mountMenuTha } from './components/menu-tha.js';
import { mountLocGap } from './components/loc-gap.js';
import { MAY_CHU_GIAY_PHEP, MA_CAI_DAT, TEN_DON_VI_DAY_DU } from './lib/don-vi.js';   // v3.40: bản sản phẩm cho đơn vị khác
import { kiemGiayPhep, trangDungHtml } from './lib/giay-phep-don-vi.js';

// v3.29 (CAU-HOI O-7): không chạy khi bị trang khác nhúng trong khung (chống lừa bấm — GitHub Pages không đặt được tiêu đề chống nhúng, frame-ancestors
// không có tác dụng trong thẻ meta CSP).
if (window.top !== window.self) {
  document.body.innerHTML = `<p class="trong">Hệ thống quản trị nhiệm vụ không mở trong khung của trang khác. <a href="${import.meta.env.BASE_URL}" target="_top" rel="noopener">Mở trực tiếp</a>.</p>`;
} else if (MAY_CHU_GIAY_PHEP) {
  // v3.40 (docs/BO-CAI.md, SPEC GP-6): bản đã cài ở đơn vị khác — hỏi máy chủ giấy phép của hệ thống gốc trước khi chạy; bị khoá, hết hạn thì dừng ở trang
  // thông báo. Bản của hệ thống gốc không có địa chỉ máy chủ giấy phép nên chạy thẳng như trước.
  // Trong lúc chờ máy chủ giấy phép trả lời, biểu mẫu đăng nhập đã hiện nhưng chưa được nối với ứng dụng: chặn kiểu gửi mặc định của trình duyệt (tải lại trang).
  document.getElementById('loginForm')?.addEventListener('submit', (e) => e.preventDefault());
  kiemGiayPhep({ mayChu: MAY_CHU_GIAY_PHEP, maCaiDat: MA_CAI_DAT })
    .then((gp) => { if (gp.duoc) khoiDong(); else document.body.innerHTML = trangDungHtml(gp, TEN_DON_VI_DAY_DU); });
} else {
  khoiDong();
}

function khoiDong() {
  khoiPhucTu404();   // đường dẫn chuyển từ 404.html (?p=…) → đặt lại thanh địa chỉ trước khi chạy
  initActionDelegation();
  mountGoi();     // v3.36 (V-13): hộp gợi ý data-goi dùng chung mọi màn hình
  mountDsGon();   // v3.36 (V-13): danh sách dài hiện các dòng đầu, "Xem tất cả"
  mountMenuTha(); // v3.36 (V-13): nhóm nút gom sau một nút (Xuất, in)
  mountLocGap();  // v3.36 (V-13): điện thoại — ô lọc, sắp xếp gập sau nút "Lọc, sắp xếp"
  registerViews();
  initLogin();
  initChangePassword();
  initKhach();
  // v3.39 (CAU-HOI X-5): chưa đăng nhập mà cổng thông tin đang mở → vào ứng dụng ở chế độ khách (chỉ xem); không thì màn đăng nhập.
  restoreSession(startSession, vaoKhach, hienLoiXemKhach);
}
