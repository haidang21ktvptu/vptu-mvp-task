// Khung của cổng thông tin (v3.39 — chủ dự án chọn phương án A ngày 9/12/2026, CAU-HOI X-7; DESIGN mục 18): ở chế độ khách, khung ứng dụng trình bày
// như cổng thông tin của cơ quan nhà nước, cơ quan đảng — băng nhận diện (biểu trưng, tên cơ quan, tên hệ thống, nút Đăng nhập), thanh menu ngang có
// ô tìm, dòng ngày kèm nút Kiểu giao diện, chân trang. Kiểu dáng ở styles/khung-cong.css (mọi quy tắc gắn với body.khach). Ở đây chỉ chuyển ba phần
// tử có sẵn của dải đầu sang chỗ mới (ô tìm, dòng ngày, bánh răng) và đóng nhóm thả xuống của thanh menu khi bấm ra ngoài. Các màn và dữ liệu không đổi;
// tài khoản đã đăng nhập không đi qua tệp này.
// Vào và ra chế độ khách luôn kèm tải lại trang (auth/khach.js) nên không cần đường trả phần tử về chỗ cũ.
import { $ } from '../../lib/dom.js';
import { dongNhomTha } from './nav.js';

const DIEN_THOAI = '(max-width: 600px)';
let daBat = false;

export function batKhungCong() {
  if (daBat) return;
  const tim = $('kcTim'); const tienIch = $('kcTienIch');
  const oTim = $('timNhanhForm')?.parentElement; const banhRang = $('banhRangBtn')?.parentElement; const ngay = $('ngayVanBan');
  if (!tim || !tienIch || !oTim || !banhRang || !ngay) return;
  daBat = true;
  tim.append(oTim);        // ô tìm: cuối thanh menu (điện thoại: ngay dưới thanh đầu)
  tienIch.append(ngay);    // dòng ngày theo thể thức: đầu vùng nội dung
  // Bánh răng thành nút "Kiểu giao diện": máy tính đứng cuối dòng ngày; điện thoại là nút biểu tượng cạnh ô tìm (dòng ngày không hiện ở điện thoại).
  const mq = globalThis.matchMedia(DIEN_THOAI);
  const datBanhRang = () => (mq.matches ? tim : tienIch).append(banhRang);
  datBanhRang();
  mq.addEventListener('change', datBanhRang);
  $('banhRangBtn').setAttribute('aria-label', 'Kiểu giao diện');
  $('banhRangMenu')?.setAttribute('aria-label', 'Kiểu giao diện');
  document.dispatchEvent(new CustomEvent('khung-cong'));   // shell/tim-nhanh.js: ô tìm luôn mở ở cổng thông tin
  document.addEventListener('click', (e) => { if (!e.target.closest('.menu-khoi-tha')) dongNhomTha(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') dongNhomTha(); });
  globalThis.matchMedia('(min-width: 601px)').addEventListener('change', dongNhomTha);   // từ ngăn kéo (điện thoại) sang thanh ngang: nhóm đang mở thì đóng lại
}
