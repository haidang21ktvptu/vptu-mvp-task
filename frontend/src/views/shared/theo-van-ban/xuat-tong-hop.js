// Hộp "Xuất Excel tổng hợp theo loại văn bản" (v3.41 — chủ dự án yêu cầu 10/12/2026, CAU-HOI nhóm Y): chọn loại văn bản và khoảng ngày ban hành (bộ lọc),
// xem trước số văn bản, số nhiệm vụ, rồi tải tệp .xlsx gồm: Tổng hợp (có khối nhiệm vụ chậm tiến độ) | Chưa hoàn thành (A chậm tiến độ, B đã gia hạn, C còn
// trong hạn) | Đã hoàn thành (v3.42: đúng hạn, chậm theo hạn ban đầu) | danh sách theo từng văn bản | Theo cơ quan trình. Mở từ màn Theo văn bản (nút cạnh
// bộ lọc) và màn Nhiệm vụ (menu Xuất, in). Số liệu là các nhiệm vụ người xuất được xem (RLS) tại lúc bấm; phần dựng tệp nạp động khi bấm tải
// (lib/kl/tong-hop-vb/). v3.42 (đề xuất b, CAU-HOI Z-8): ô chọn tính nhiệm vụ đã gia hạn là chậm tiến độ khi đã qua hạn ban đầu (mặc định không chọn).
import { $, show, setText, escapeHtml } from '../../../lib/dom.js';
import { state } from '../../../lib/state.js';
import { registerActions } from '../../../lib/actions.js';
import { notifySuccess, notifyError } from '../../../components/toast.js';
import { homNayVN } from '../../../lib/kl/ngay.js';
import { loadKlRows, xemToanBo, chuyenVienXemPhong } from '../../../lib/kl/du-lieu.js';
import { TEN_DON_VI } from '../../../lib/don-vi.js';
import { LOAI_VAN_BAN, tenLoaiVanBan } from '../kl/them-owner.js';
import { nhanPhamViTvb } from './template.js';

export const xuatTongHopTemplate = `
<div id="thvbModal" class="modal-nen hidden" role="dialog" aria-modal="true" aria-labelledby="thvbTitle">
  <form id="thvbForm" class="modal" data-submit="thucHienXuatTongHop" novalidate>
    <h2 id="thvbTitle" class="modal-tieu-de">Xuất Excel tổng hợp theo loại văn bản</h2>
    <p class="chu-phu" style="margin-top:6px">Tệp gồm: tổng hợp số liệu; nhiệm vụ chưa hoàn thành, chậm tiến độ kèm tiến độ thực hiện; nhiệm vụ đã hoàn thành đúng hạn, chậm so với hạn ban đầu; toàn bộ nhiệm vụ xếp theo từng văn bản; số liệu theo cơ quan, đơn vị trình.</p>
    <label class="nhan" for="thvbLoai">Loại văn bản</label>
    <select id="thvbLoai" class="o-nhap">${LOAI_VAN_BAN.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>
    <label class="nhan" for="thvbTu">Văn bản ban hành từ ngày</label><input type="date" id="thvbTu" class="o-nhap">
    <label class="nhan" for="thvbDen">đến ngày</label><input type="date" id="thvbDen" class="o-nhap">
    <label class="nhan-checkbox"><input type="checkbox" id="thvbHanGoc"> Tính nhiệm vụ đã gia hạn là chậm tiến độ khi đã qua hạn ban đầu</label>
    <p id="thvbXemTruoc" class="luong-ok" style="margin-top:12px" aria-live="polite"></p>
    <div class="modal-chan"><button type="button" class="nut" data-action="dongXuatTongHop">Huỷ</button><button type="submit" id="thvbXuat" class="nut chinh">Tải tệp Excel</button></div>
  </form>
</div>`;

let rows = [];   // mọi nhiệm vụ người xem đọc được (nạp khi mở hộp)
let lib = null;  // lib/kl/tong-hop-vb/index.js (nạp động)
const luaChon = () => ({ loai: $('thvbLoai').value, tu: $('thvbTu').value, den: $('thvbDen').value || homNayVN(), chamTheoHanGoc: $('thvbHanGoc').checked });
// Người xuất không xem được toàn bộ nhiệm vụ (Trưởng phòng, chuyên viên khi không bật xem toàn bộ…) thì tệp ghi rõ phạm vi số liệu.
export function phamViXuat(u = state.user, toanBo = xemToanBo(), xemPhong = chuyenVienXemPhong()) {
  if (toanBo || u?.toan_quyen || u?.is_chief || u?.role_group === 'A0') return '';
  return nhanPhamViTvb(u, xemPhong) || 'nhiệm vụ thuộc phạm vi phụ trách của người xuất tệp';
}

function xemTruoc() {
  if (!lib) return null;
  const lc = luaChon();
  if (lc.tu && lc.tu > lc.den) { setText('thvbXemTruoc', 'Ngày bắt đầu phải không sau ngày kết thúc.'); $('thvbXuat').disabled = true; return null; }
  const chon = lib.locTheoLoai(rows, lc); const d = lib.demXemTruoc(chon, { homNay: homNayVN(), chamTheoHanGoc: lc.chamTheoHanGoc });
  $('thvbXemTruoc').innerHTML = chon.length ? `<b>${d.vanBan}</b> văn bản · <b>${d.tong}</b> nhiệm vụ: <b>${d.xong}</b> đã hoàn thành, <b>${d.chua}</b> chưa hoàn thành`
    + ` (trong đó <b>${d.cham}</b> chậm tiến độ${d.chamGoc ? `, gồm <b>${d.chamGoc}</b> nhiệm vụ đã gia hạn nhưng đã qua hạn ban đầu` : ', đã quá hạn'}).`
    : `Không có nhiệm vụ nào thuộc loại văn bản ${escapeHtml(tenLoaiVanBan(lc.loai))} trong khoảng ngày đã chọn.`;
  $('thvbXuat').disabled = !chon.length;
  return chon.length ? { lc, chon } : null;
}

async function moXuatTongHop() {
  const loaiDangLoc = $('tvbLoai')?.value;   // đang lọc một loại ở màn Theo văn bản thì lấy luôn loại đó
  $('thvbLoai').value = LOAI_VAN_BAN.some(([v]) => v === loaiDangLoc) ? loaiDangLoc : 'KL_BTV';
  $('thvbTu').value = `${homNayVN().slice(0, 4)}-01-01`; $('thvbDen').value = homNayVN(); $('thvbHanGoc').checked = false;
  setText('thvbXemTruoc', 'Đang nạp số liệu…'); $('thvbXuat').disabled = true;
  show('thvbModal', true);
  try {
    const [r, m] = await Promise.all([loadKlRows(), import('../../../lib/kl/tong-hop-vb/index.js')]);
    rows = r.tatCa; lib = m;
    xemTruoc();
  } catch (e) { setText('thvbXemTruoc', ''); notifyError('Không nạp được số liệu: ' + e.message); }
}

async function thucHienXuatTongHop() {
  const x = xemTruoc();
  if (!x) return;
  const btn = $('thvbXuat'); btn.disabled = true; const { lc, chon } = x;
  try {
    const [{ napMinhChung, napDieuChinhHan }, { taiXuong }] = await Promise.all([import('../../../lib/kl/tong-hop-vb/nap.js'), import('../../../lib/xlsx.js')]);
    const xong = chon.filter((r) => r.trang_thai === 'HOAN_THANH').map((r) => r.id); const chua = chon.filter((r) => r.trang_thai !== 'HOAN_THANH').map((r) => r.id);
    const [minhChung, dienBien] = await Promise.all([napMinhChung(xong), napDieuChinhHan(chua)]);
    const luc = new Date().toLocaleTimeString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hour12: false }).split(':');
    const kq = lib.taoTongHopVanBan({ ...lc, rows: chon, minhChung, dienBien, tenLoai: tenLoaiVanBan(lc.loai), homNay: homNayVN(), gioPhut: `${luc[0]} giờ ${luc[1]} phút`,
      tenDonVi: TEN_DON_VI, phamVi: phamViXuat() });
    taiXuong(kq.ten, kq.bytes);
    notifySuccess(`Đã xuất ${kq.so.tong} nhiệm vụ: ${kq.so.xong} đã hoàn thành (${kq.soXong.dung} đúng hạn, ${kq.soXong.cham} chậm so với hạn ban đầu), ${kq.so.chua} chưa hoàn thành (${kq.so.cham} chậm tiến độ) — tệp ${kq.ten}.`);
    show('thvbModal', false);
  } catch (e) { notifyError('Không xuất được Excel: ' + e.message); } finally { btn.disabled = false; }
}

export function mountXuatTongHop() {
  $('modalRoot').insertAdjacentHTML('beforeend', xuatTongHopTemplate);
  ['thvbLoai', 'thvbTu', 'thvbDen', 'thvbHanGoc'].forEach((id) => { $(id).addEventListener('change', xemTruoc); $(id).addEventListener('input', xemTruoc); });
  registerActions({ moXuatTongHop, dongXuatTongHop: () => show('thvbModal', false), thucHienXuatTongHop });
}
