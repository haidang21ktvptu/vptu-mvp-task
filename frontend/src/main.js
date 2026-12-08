// Điểm vào của app: nối các module lại, không chứa nghiệp vụ.
import './styles/main.css';
import { initActionDelegation } from './lib/actions.js';
import { initLogin, startSession } from './auth/login.js';
import { initChangePassword } from './auth/change-password.js';
import { restoreSession } from './auth/session.js';
import { registerViews } from './views/index.js';
import { khoiPhucTu404 } from './views/shell/duong-dan.js';
import { laTrangXem, moTrangXem } from './views/xem/index.js';
import { mountGoi } from './components/goi.js';
import { mountDsGon } from './components/ds-gon.js';
import { mountMenuTha } from './components/menu-tha.js';
import { mountLocGap } from './components/loc-gap.js';

// v3.29 (CAU-HOI O-7): không chạy khi bị trang khác nhúng trong khung (chống lừa bấm — GitHub Pages không đặt được tiêu đề chống nhúng, frame-ancestors
// không có tác dụng trong thẻ meta CSP).
if (window.top !== window.self) {
  document.body.innerHTML = `<p class="trong">Hệ thống quản trị nhiệm vụ không mở trong khung của trang khác. <a href="${import.meta.env.BASE_URL}" target="_top" rel="noopener">Mở trực tiếp</a>.</p>`;
} else {
  khoiPhucTu404();   // đường dẫn chuyển từ 404.html (?p=…) → đặt lại thanh địa chỉ trước khi chạy
  if (laTrangXem()) {
    moTrangXem();   // v3.38 (CAU-HOI X-1): "…/Xem#k=<mã>" — theo dõi nhiệm vụ không cần đăng nhập: không khôi phục phiên, không dựng khung ứng dụng
  } else {
    initActionDelegation();
    mountGoi();     // v3.36 (V-13): hộp gợi ý data-goi dùng chung mọi màn hình
    mountDsGon();   // v3.36 (V-13): danh sách dài hiện các dòng đầu, "Xem tất cả"
    mountMenuTha(); // v3.36 (V-13): nhóm nút gom sau một nút (Xuất, in)
    mountLocGap();  // v3.36 (V-13): điện thoại — ô lọc, sắp xếp gập sau nút "Lọc, sắp xếp"
    registerViews();
    initLogin();
    initChangePassword();
    restoreSession(startSession);
  }
}
