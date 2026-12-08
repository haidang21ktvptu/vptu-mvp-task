// Thẻ "Liên kết xem" của Quản trị (v3.38, migration 0146 — CAU-HOI X-1): quản trị hệ thống tạo liên kết để người KHÔNG có tài khoản theo dõi nhiệm vụ
// (trang "…/Xem#k=<mã>" — views/xem), xem danh sách liên kết (lượt xem, lần xem gần nhất), thu hồi từng liên kết. Đường liên kết chỉ hiện MỘT lần
// lúc tạo (cơ sở dữ liệu chỉ lưu băm của mã — không ai xem lại được). Quyền thật ở các hàm lien_ket_xem_* (me_quan_tri_he_thong).
import { supabase } from '../../../lib/supabase.js';
import { $, show, escapeHtml, formatDateTime } from '../../../lib/dom.js';
import { registerActions } from '../../../lib/actions.js';
import { notifySuccess, notifyError } from '../../../components/toast.js';
import { taoLienKet, ngayVN } from '../../../lib/xem.js';
import { askLyDo } from './ly-do-modal.js';

const TEN_PHAM_VI = { TAT_CA: 'Mọi nhiệm vụ', KET_LUAN: 'Theo kết luận, thông báo, nghị quyết' };

function dongHtml(l) {
  const tt = l.thu_hoi_luc ? '<span class="trang-thai tt-qua">Đã thu hồi</span>' : l.con_hieu_luc ? '<span class="trang-thai tt-xong">Đang dùng</span>' : '<span class="trang-thai tt-cho">Hết hạn</span>';
  const lyDo = l.thu_hoi_luc ? `<small>${formatDateTime(l.thu_hoi_luc)}${l.ly_do_thu_hoi ? `: ${escapeHtml(l.ly_do_thu_hoi)}` : ''}</small>` : '';
  const xem = l.so_luot_xem ? `${l.so_luot_xem}<small>gần nhất ${formatDateTime(l.xem_gan_nhat)}</small>` : 'Chưa xem';
  const nut = l.con_hieu_luc ? `<button type="button" class="nut nho" data-action="thuHoiLienKetXem" data-id="${l.id}" data-ten="${escapeHtml(l.ten)}">Thu hồi</button>` : '';
  return `<tr><td class="tieude">${escapeHtml(l.ten)}</td>
    <td data-nhan="Phạm vi">${TEN_PHAM_VI[l.pham_vi] || escapeHtml(l.pham_vi)}</td>
    <td data-nhan="Hạn dùng">${l.het_han ? ngayVN(l.het_han) : 'Không hết hạn'}</td>
    <td class="nguoi" data-nhan="Người tạo">${escapeHtml(l.tao_boi_ten || '')}<small>${formatDateTime(l.tao_luc)}</small></td>
    <td class="so nguoi" data-nhan="Lượt xem">${xem}</td>
    <td class="nguoi" data-nhan="Tình trạng">${tt}${lyDo}</td>
    <td><div class="thao-tac">${nut}</div></td></tr>`;
}

export async function renderLienKetXem() {
  const { data, error } = await supabase.rpc('lien_ket_xem_ds');
  if (error) { notifyError('Không đọc được danh sách liên kết xem: ' + error.message); return; }
  $('lkxBody').innerHTML = (data || []).length ? data.map(dongHtml).join('') : '<tr><td colspan="7" class="trong">Chưa có liên kết xem nào.</td></tr>';
}

// Tạo xong: hiện đường liên kết đầy đủ MỘT lần (ô chỉ đọc + Sao chép); tải lại trang là không xem lại được.
async function taoLienKetXem() {
  const ten = $('lkxTen').value.trim();
  if (!ten) { notifyError('Ghi tên gợi nhớ của liên kết: gửi cho ai, để làm gì.'); $('lkxTen').focus(); return; }
  const btn = $('lkxTao'); btn.disabled = true;
  try {
    const { data, error } = await supabase.rpc('lien_ket_xem_tao', { p_ten: ten, p_pham_vi: $('lkxPhamVi').value, p_het_han: $('lkxHetHan').value || null });
    if (error) { notifyError('Không tạo được liên kết: ' + error.message); return; }
    const url = taoLienKet(location.origin, import.meta.env.BASE_URL, data.ma);
    $('lkxMoi').innerHTML = `<p><b>Đã tạo liên kết "${escapeHtml(ten)}".</b> Đường liên kết chỉ hiện một lần này. Đồng chí sao chép rồi gửi cho người cần xem; ai có đường liên kết đều xem được.</p>
      <p class="mk-tam"><input type="text" id="lkxGiaTri" class="o-nhap nho grow" readonly aria-label="Đường liên kết xem" value="${escapeHtml(url)}">
        <button type="button" class="nut nho" data-action="saoChepLienKetXem">Sao chép</button><button type="button" class="nut nho" data-action="anLienKetXem">Đã sao chép, ẩn</button></p>`;
    show('lkxMoi', true);
    $('lkxTen').value = ''; $('lkxHetHan').value = '';
    $('lkxGiaTri').select();
    await renderLienKetXem();
  } finally { btn.disabled = false; }
}

async function saoChepLienKetXem() {
  try { await navigator.clipboard.writeText($('lkxGiaTri').value); notifySuccess('Đã sao chép đường liên kết.'); } catch { $('lkxGiaTri').select(); notifyError('Không sao chép tự động được. Đồng chí bấm Ctrl+C để sao chép phần đang chọn.'); }
}
function anLienKetXem() { $('lkxMoi').innerHTML = ''; show('lkxMoi', false); }

async function thuHoiLienKetXem({ id, ten }) {
  const answer = await askLyDo({ title: 'Thu hồi liên kết xem', moTa: `Liên kết "${ten}". Sau khi thu hồi, người đang giữ đường liên kết này không xem được nữa. Không khôi phục được; cần thì tạo liên kết mới.`, nhanXacNhan: 'Thu hồi' });
  if (!answer) return;
  const { error } = await supabase.rpc('lien_ket_xem_thu_hoi', { p_id: id, p_ly_do: answer.lyDo });
  if (error) { notifyError('Không thu hồi được: ' + error.message); return; }
  notifySuccess('Đã thu hồi liên kết.');
  await renderLienKetXem();
}

export function mountLienKetXem() {
  registerActions({ taoLienKetXem, saoChepLienKetXem, anLienKetXem, thuHoiLienKetXem });
}
