// Thẻ "Cổng thông tin" của Quản trị (v3.39, migration 0147 — CAU-HOI X-5): mở / đóng việc xem nhiệm vụ KHÔNG cần đăng nhập. Cổng mở = có tài khoản chỉ
// xem dành riêng cho khách đang hoạt động (khách đọc dữ liệu bằng mã ngắn hạn của tài khoản này — Edge Function cong-thong-tin; auth/khach.js); đóng =
// khoá tài khoản đó. Mở, đóng qua Edge Function quan-tri-tai-khoan (mo_cong, dong_cong — kiểm quyền quản trị hệ thống, ghi nhật ký hệ thống).
import { $, show } from '../../../lib/dom.js';
import { state } from '../../../lib/state.js';
import { registerActions } from '../../../lib/actions.js';
import { notifySuccess, notifyError } from '../../../components/toast.js';
import { goiQuanTriTaiKhoan } from '../../../lib/quan-tri-api.js';
import { askLyDo } from './ly-do-modal.js';
import { TEN_KHACH } from '../../../lib/khach.js';

// Cổng đang mở theo danh bạ vừa nạp (cùng điều kiện với hàm SQL cong_thong_tin_mo): tài khoản khách là tài khoản chỉ xem, chưa xoá, không bị khoá.
export const congDangMo = (ds = state.accountsAn) => ds.some((a) => a.username === TEN_KHACH && a.chi_xem && !a.da_xoa && !a.bi_khoa);

export function renderCongThongTin() {
  const mo = congDangMo();
  const el = $('congTrangThai');
  el.textContent = mo ? 'Đang mở' : 'Đang đóng';
  el.className = mo ? 'trang-thai tt-xong' : 'trang-thai tt-cho';
  show('congMo', !mo); show('congDong', mo);
  $('congDiaChi').value = `${location.origin}${import.meta.env.BASE_URL}`;
}

async function doiCong(mo, onDone) {
  const answer = await askLyDo(mo
    ? { title: 'Mở cổng thông tin', moTa: 'Sau khi mở, ai biết địa chỉ trang đều xem được nhiệm vụ mà không cần đăng nhập: nội dung, lịch sử, ý kiến chỉ đạo, minh chứng và tệp đính kèm, họ tên, chức danh cán bộ. Khách không thấy tên đăng nhập, số điện thoại, ảnh hồ sơ; không giao việc, không cập nhật, không sửa được gì và không vào được Quản trị. Đóng lại được bất cứ lúc nào.', nhanXacNhan: 'Mở cổng' }
    : { title: 'Đóng cổng thông tin', moTa: 'Sau khi đóng, người chưa đăng nhập chỉ thấy màn đăng nhập. Trang khách đang mở không đọc được nhiệm vụ, tệp, danh sách cán bộ nữa và tự về màn đăng nhập trong vài phút.', nhanXacNhan: 'Đóng cổng' });
  if (!answer) return;
  // Mở lần đầu phải tạo tài khoản khách, đóng phải khoá ở hai nơi — có khi mất 5–10 giây: báo đang xử lý và khoá nút để không bấm lặp.
  const nut = $(mo ? 'congMo' : 'congDong'); const el = $('congTrangThai');
  nut.disabled = true; el.textContent = 'Đang xử lý…'; el.className = 'trang-thai tt-cho';
  try {
    await goiQuanTriTaiKhoan({ hanh_dong: mo ? 'mo_cong' : 'dong_cong', ly_do: answer.lyDo });
    notifySuccess(mo ? 'Đã mở cổng thông tin.' : 'Đã đóng cổng thông tin.');
    await onDone();
  } catch (e) { notifyError(e.message); }
  nut.disabled = false; renderCongThongTin();
}

async function saoChepDiaChiCong() {
  try { await navigator.clipboard.writeText($('congDiaChi').value); notifySuccess('Đã sao chép địa chỉ.'); } catch { $('congDiaChi').select(); notifyError('Không sao chép tự động được. Đồng chí bấm Ctrl+C để sao chép phần đã chọn.'); }
}

export function mountCongThongTin(onDone) {
  registerActions({ moCongThongTin: () => doiCong(true, onDone), dongCongThongTin: () => doiCong(false, onDone), saoChepDiaChiCong });
}
