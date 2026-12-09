// Menu bánh răng trên dải (GĐ23): mục chung (Hồ sơ, Đổi mật khẩu, Thông báo, Trợ giúp) → Kiểu giao diện (v9: Thanh lịch / Trang nghiêm, Nền tối, v3.36 Cỡ chữ lớn, Hiệu ứng chuyển động;
// shell/kieu-giao-dien.js, nhớ theo máy) → mục theo vai (A0 Bản gọn; A1 Phân công phụ trách,
// Ngưỡng cảnh báo; Danh mục lĩnh vực cho mọi vai trừ A0 — Đợt F v3.21; v3.25: Danh mục mục tiêu cùng nhóm đó, Cấu hình AI trong nhóm quản trị hệ thống) → nhóm
// Quản trị hệ thống (chỉ cờ quan_tri_he_thong) → Đăng xuất (đỏ, cuối). Gạch ngăn giữa nhóm.
// Frontend chỉ ẩn/hiện; quyền thật ở hàm SQL / RLS / Edge Function.
import { $, show, escapeHtml } from '../../lib/dom.js';
import { state } from '../../lib/state.js';
import { registerActions } from '../../lib/actions.js';
import { handleLogout } from '../../auth/session.js';
import { kieuHienTai, nenToiDangBat, coChuLon, chuyenDongBat } from './kieu-giao-dien.js';
import { laNguoiNhap } from '../../lib/kl/nhap/du-lieu.js';
import { HIEN_MUC_TIEU } from '../../lib/kl/muc-tieu.js';

export const LINK_SAO_LUU = 'https://github.com/haidang21ktvptu/vptu-mvp-task/actions/workflows/backup-dinh-ky.yml';

// chon: mục chọn (role menuitemradio / menuitemcheckbox + aria-checked) — một thuộc tính role duy nhất, trình đọc màn hình đọc được trạng thái.
const muc = (label, action, data = {}, chon = null) => `<button type="button" role="${chon ? chon[0] : 'menuitem'}" data-action="${action}" ${Object.entries(data).map(([k, v]) => `data-${k}="${escapeHtml(v)}"`).join(' ')}${chon ? ` aria-checked="${String(chon[1])}"` : ''}>${escapeHtml(label)}</button>`;
const qt = (label, tab) => muc(label, 'openQuanTri', { tab });

export function menuBanhRang(user) {
  // v3.39 (0147; X-7): khách của cổng thông tin — nút này là "Kiểu giao diện": chỉ còn kiểu màu, nền tối, cỡ chữ, chuyển động (nhớ theo máy).
  // Trợ giúp là một mục của thanh menu; Đăng nhập là nút trên băng nhận diện. Không hồ sơ, mật khẩu, thông báo, đăng xuất.
  const nhom = [...(user.khach ? [] : [[
    muc('Hồ sơ cá nhân', 'openCaNhan', { tab: 'hoSo' }),
    muc('Đổi mật khẩu', 'moDoiMatKhau'),
    muc('Thông báo', 'openCaNhan', { tab: 'thongBao' }),
    muc('Trợ giúp', 'openTroGiup'),
  ]]), [
    '<span class="br-nhom">Kiểu giao diện</span>',
    ...[['thanh-lich', 'Thanh lịch, xanh lam'], ['trang-nghiem', 'Trang nghiêm, đỏ son']].map(([kieu, ten]) => muc(ten, 'datKieuGiaoDien', { kieu }, ['menuitemradio', kieuHienTai() === kieu])),
    muc('Nền tối', 'doiNenToi', {}, ['menuitemcheckbox', nenToiDangBat()]),
    muc('Cỡ chữ lớn', 'doiCoChu', {}, ['menuitemcheckbox', coChuLon()]),
    muc('Hiệu ứng chuyển động', 'doiChuyenDong', {}, ['menuitemcheckbox', chuyenDongBat()]),
  ]];
  if (user.role_group === 'A0') nhom.push([muc('Bản gọn', 'toggleBanGon', {}, ['menuitemcheckbox', user.tuy_chon?.ban_gon === true])]);
  if (user.role_group === 'A1') nhom.push([qt('Phân công phụ trách', 'qtKhuPhuTrach'), qt('Ngưỡng cảnh báo', 'qtKhuCauHinh')]);
  if (laNguoiNhap(user) && !user.quan_tri_he_thong) {   // 0096: quyền chung; v3.25: mục tiêu (thêm nhanh) — v3.27: mục tiêu tạm ẩn (quản trị hệ thống vẫn có danh mục)
    nhom.push([qt('Danh mục lĩnh vực', 'qtKhuDanhMuc'), ...(HIEN_MUC_TIEU ? [qt('Danh mục mục tiêu', 'qtKhuMucTieu')] : [])]);
  }
  if (user.quan_tri_he_thong) {
    nhom.push([`<span class="br-nhom">Quản trị hệ thống</span>`, qt('Tài khoản', 'qtKhuTaiKhoan'), qt('Danh mục', 'qtKhuDanhMuc'), qt('Danh mục mục tiêu', 'qtKhuMucTieu'), qt('Cấu hình AI', 'qtKhuAi'), qt('Dọn dữ liệu', 'qtKhuDonDuLieu'),
      qt('Nhật ký hệ thống', 'qtKhuNhatKyHeThong'), qt('Thống kê sử dụng', 'qtKhuThongKe'), `<a role="menuitem" href="${LINK_SAO_LUU}" target="_blank" rel="noopener">Sao lưu (workflow GitHub)</a>`]);
  }
  if (!user.khach) nhom.push([`<button type="button" role="menuitem" id="logoutBtn" class="br-thoat" data-action="dangXuat">Đăng xuất</button>`]);
  return nhom.map((n) => n.join('')).join('<hr>');
}

export function renderBanhRang(user = state.user) {
  $('banhRangMenu').innerHTML = menuBanhRang(user);
}

function dongBanhRang() {
  show('banhRangMenu', false);
  $('banhRangBtn').setAttribute('aria-expanded', 'false');
}

function toggleBanhRang() {
  const mo = $('banhRangMenu').classList.contains('hidden');
  show('banhRangMenu', mo);
  $('banhRangBtn').setAttribute('aria-expanded', String(mo));
}

// Bấm ra ngoài hoặc chọn một mục → đóng menu (mục vẫn chạy action của nó qua delegation).
function onClickNgoai(e) {
  if ($('banhRangMenu')?.classList.contains('hidden')) return;
  if (e.target.closest('#banhRangBtn')) return;
  dongBanhRang();
}

export function mountBanhRang() {
  document.addEventListener('click', onClickNgoai);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') dongBanhRang(); });
  registerActions({ toggleBanhRang, dangXuat: handleLogout });
}
