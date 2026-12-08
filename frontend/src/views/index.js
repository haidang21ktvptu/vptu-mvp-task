// Gắn markup từng màn hình/tính năng vào trang và đăng ký view theo vai trò (gọi một lần lúc khởi động).
import { registerA0View } from './a0/index.js';
import { registerA1View } from './a1/index.js';
import { registerA2View } from './a2/index.js';
import { registerA3View } from './a3/index.js';
import { registerChiXemView } from './chi-xem/index.js';
import { registerQuanTriView } from './shared/quan-tri/index.js';
import { registerCaNhanView } from './shared/ca-nhan/index.js';
import { mountBanhRang } from './shell/banh-rang.js';
import { mountKieuGiaoDien } from './shell/kieu-giao-dien.js';
import { mountDauChon } from './shell/dau-chon.js';
import { khoiDongChuyenDong } from '../lib/chuyen-dong.js';
import { mountTimNhanh } from './shell/tim-nhanh.js';
import { registerKlView } from './shared/kl/index.js';
import { registerGiaoViec, openGiaoViec } from './shared/giao-viec/index.js';
import { mountTabGiaoViec } from './shared/nhap-excel/tab.js';
import { mountNhapExcel } from './shared/nhap-excel/index.js';
import { mountChoHoanThien } from './shared/nhap-excel/cho.js';
import { mountGiaoViecV9 } from './shared/giao-viec/v9.js';
import { registerTheoVanBan } from './shared/theo-van-ban/index.js';
import { registerRaSoatMucTieu } from './shared/ra-soat-muc-tieu/index.js';
import { registerChiDaoTTThuKy } from './shared/chi-dao-tt-thu-ky/index.js';
import { mountDieuHanh } from './shared/dieu-hanh/man-hinh.js';
import { registerTongQuan } from './shared/tong-quan/index.js';
import { registerNvq } from './nvq/index.js';
import { mountNganChiTiet } from './shared/ngan-chi-tiet.js';
import { mountMessages, loadDMUnreadMap } from '../features/messages/index.js';
import { mountThongBao, loadThongBao } from '../features/thong-bao/index.js';
import { initRealtime } from '../features/realtime.js';
import { initKlRealtime } from '../features/kl-realtime.js';
import { initHuyHieu } from '../features/huy-hieu.js';
import { mountThanhHoaToc } from './shell/thanh-hoa-toc.js';
import { mountCanXuLy } from './shared/can-xu-ly.js';
import { onSessionEnter } from '../auth/session.js';
import { initNhatKyDangNhap } from '../features/nhat-ky-dang-nhap.js';

export function registerViews() {
  registerKlView();      // Nhiệm vụ (tổng quan → danh sách → ngăn chi tiết), mọi vai trò
  registerGiaoViec();    // Giao việc ba bước một trang (A1/A2/quan_tri_kl)
  mountGiaoViecV9();     // v9: dải 1-1-1-1-3, chọn nhanh, kế thừa, văn bản đang nhập
  mountTabGiaoViec(openGiaoViec); mountNhapExcel(); mountChoHoanThien();   // v9 đợt 2: Nhập từ Excel, Chờ hoàn thiện (người nhập)
  registerTheoVanBan();  // Cây "Theo văn bản" (v8 đợt 4; mọi vai từ v3.22.1 — phạm vi RLS)
  registerRaSoatMucTieu();   // v3.25: rà soát mục tiêu then chốt (gợi ý của hệ thống, chấp nhận từng việc / hàng loạt)
  registerChiDaoTTThuKy(); // "Chỉ đạo Thường trực" của thư ký Thường trực (0047)
  mountDieuHanh();       // hành động dùng chung của các màn hình điều hành (A0/A1)
  registerTongQuan();    // v9: Tổng quan — trang mở đầu của A0/A1/A2
  registerNvq();         // v3.35: phân hệ Nhiệm vụ quý của Ban Thường vụ (tách riêng; nhóm menu "Nhiệm vụ quý BTV")
  mountNganChiTiet();    // v9 đợt 2: ngăn chi tiết dùng chung — mọi "bấm để xem" mở tại chỗ, không đổi mục
  registerA0View();      // Trung tâm điều hành Thường trực, Chỉ đạo đã gửi
  registerA1View();      // Điều hành hôm nay, Cán bộ thuộc quyền, Báo cáo
  registerA2View();      // Phòng tôi hôm nay, Cán bộ trong phòng
  registerA3View();      // Việc của tôi, Việc tôi đã giao
  registerChiXemView();  // v3.38 (0144): tài khoản chỉ xem — trang đầu Tổng quan toàn Văn phòng
  registerQuanTriView(); // khu theo quyền: cờ quan_tri_*, Chánh VP (phân công, ngưỡng), Trưởng phòng (ủy quyền)
  registerCaNhanView();  // Hồ sơ cá nhân, Thông báo, Trợ giúp, Bản gọn (bánh răng)
  mountBanhRang();       // menu bánh răng trên dải (Đăng xuất ở cuối)
  mountKieuGiaoDien();   // v9: Thanh lịch / Trang nghiêm, nền tối (nhớ theo máy)
  mountDauChon();        // v3.36 (V-12): dấu chọn menu trượt theo mục đang chọn
  khoiDongChuyenDong();  // v3.36 (V-12): máy yếu thì bỏ phần nhòe của hiệu ứng
  mountTimNhanh();       // ô tìm nhanh trên dải
  mountMessages();       // Nhắn tin gom theo việc
  mountThongBao();       // chuông gom theo việc, mọi vai trò
  mountThanhHoaToc();    // thanh đỏ Hỏa tốc chưa Đã nhận (GĐ22)
  mountCanXuLy();        // dải "Cần xử lý ngay" vẽ lại theo realtime (GĐ22)
  onSessionEnter(loadDMUnreadMap);
  onSessionEnter(loadThongBao);
  initRealtime();
  initKlRealtime();
  initHuyHieu();         // số chưa xử lý trên menu + dải "Cần xử lý ngay" (GĐ22)
  initNhatKyDangNhap();  // v3.24 (0104): cập nhật "hoạt động gần nhất" của phiên khi có thao tác
}
