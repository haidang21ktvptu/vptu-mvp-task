// Khu "Giấy phép" của Quản trị (v3.40, migration 0148 — docs/BO-CAI.md đợt 1, SPEC GP-1…GP-7): mã kích hoạt cho bộ cài bàn giao đơn vị khác. Quản trị hệ
// thống cấp mã (tên đơn vị, hạn dùng), khoá / mở, gia hạn, đặt lại để đơn vị cài lại; theo dõi mã đã kích hoạt chưa, hệ thống của đơn vị hỏi lại lần
// gần nhất khi nào. Quyền thật ở các hàm gp_* và chính sách đọc của bảng giay_phep; ở đây chỉ hiển thị.
import { $, escapeHtml, formatDateTime } from '../../../lib/dom.js';
import { registerActions } from '../../../lib/actions.js';
import { notifySuccess, notifyError } from '../../../components/toast.js';
import { formatNgay, homNayVN } from '../../../lib/kl/ngay.js';
import { trangThaiGiayPhep, tomTatGiayPhep, sapXepGiayPhep } from '../../../lib/giay-phep.js';
import { dsGiayPhep, capGiayPhep, khoaGiayPhep, moGiayPhep, giaHanGiayPhep, datLaiGiayPhep } from '../../../lib/giay-phep-api.js';
import { askLyDo } from './ly-do-modal.js';

let ds = [];
const tim = (id) => ds.find((g) => g.id === id);

function dongHtml(g, homNay) {
  const tt = trangThaiGiayPhep(g, homNay);
  const diaChi = g.thong_tin_cai?.dia_chi;
  const cai = g.ma_cai_dat ? `Đã kích hoạt ${escapeHtml(formatDateTime(g.kich_hoat_luc))}${diaChi ? `<small>${escapeHtml(diaChi)}</small>` : ''}` : '<span class="chu-phu">Chưa kích hoạt</span>';
  const hoi = g.kiem_cuoi_luc ? `${escapeHtml(formatDateTime(g.kiem_cuoi_luc))}<small>${Number(g.so_lan_kiem) || 0} lượt</small>` : '<span class="chu-phu">Chưa có</span>';
  return `<tr id="qtGp-${g.id}">
    <td class="tieude" data-nhan="Đơn vị">${escapeHtml(g.ten_don_vi)}${g.ghi_chu ? `<small>${escapeHtml(g.ghi_chu)}</small>` : ''}</td>
    <td data-nhan="Mã kích hoạt"><code class="gp-ma">${escapeHtml(g.ma)}</code></td>
    <td data-nhan="Hạn dùng">${g.het_han ? formatNgay(g.het_han) : 'Không thời hạn'}</td>
    <td data-nhan="Trạng thái"><span class="trang-thai ${tt.lop}">${tt.nhan}</span>${g.bi_khoa && g.ly_do_khoa ? `<small>${escapeHtml(g.ly_do_khoa)}</small>` : ''}</td>
    <td data-nhan="Lần cài">${cai}</td><td data-nhan="Hỏi lại gần nhất">${hoi}</td>
    <td><div class="thao-tac">
      <button type="button" class="nut nho" data-action="gpSaoChep" data-id="${g.id}">Sao chép mã</button>
      <button type="button" class="nut nho" data-action="${g.bi_khoa ? 'gpMo' : 'gpKhoa'}" data-id="${g.id}">${g.bi_khoa ? 'Mở khoá' : 'Khoá'}</button>
      <button type="button" class="nut nho" data-action="gpGiaHan" data-id="${g.id}">Gia hạn</button>
      ${g.ma_cai_dat ? `<button type="button" class="nut nho" data-action="gpDatLai" data-id="${g.id}">Cho cài lại</button>` : ''}</div></td></tr>`;
}

export async function renderGiayPhep() {
  const homNay = homNayVN();
  try { ds = await dsGiayPhep(); } catch (e) { ds = []; notifyError(e.message); }
  const t = tomTatGiayPhep(ds, homNay);
  const tomTat = ds.length
    ? `${t.tong} giấy phép: ${t['hieu-luc'] + t['sap-het']} đang hiệu lực${t['sap-het'] ? ` (${t['sap-het']} sắp hết hạn)` : ''}, ${t['het-han']} hết hạn, ${t.khoa} đã khoá; ${t.daKichHoat} đã kích hoạt.`
    : '';
  $('qtKhuGiayPhep').innerHTML = `
  <div class="bang">
    <div class="bang-dau"><h2>Giấy phép của bộ cài<span class="chu-phu">mã kích hoạt cấp cho đơn vị nhận bàn giao hệ thống</span></h2></div>
    <p class="chu-phu" style="padding:10px 16px 0">Mỗi mã dùng cho một đơn vị và một lần cài; đơn vị cần cài lại thì bấm Cho cài lại. Khi giấy phép bị khoá hoặc hết hạn, hệ thống của đơn vị đó dừng ở trang thông báo
      từ lần hỏi lại kế tiếp (trong vòng một ngày), dữ liệu của đơn vị giữ nguyên. Khoá, mở khoá, gia hạn, cho cài lại đều phải ghi lý do và được lưu vào nhật ký hệ thống.</p>
    <form id="qtGpForm" class="form-hang" data-submit="gpCap" novalidate>
      <div class="grow"><label for="qtGpTen" class="nhan">Tên đơn vị nhận bộ cài</label><input type="text" id="qtGpTen" name="ten_don_vi" class="o-nhap nho" maxlength="120" placeholder="Ví dụ: Sở Công Thương"></div>
      <div><label for="qtGpHan" class="nhan">Hạn dùng (để trống là không thời hạn)</label><input type="date" id="qtGpHan" name="het_han" class="o-nhap nho" min="${homNay}"></div>
      <div class="grow"><label for="qtGpGhiChu" class="nhan">Ghi chú (không bắt buộc)</label><input type="text" id="qtGpGhiChu" name="ghi_chu" class="o-nhap nho" maxlength="500"></div>
      <button type="submit" class="nut nho chinh">Cấp mã mới</button>
    </form>
    <p class="chu-phu" id="qtGpTomTat" style="padding:0 16px 12px">${tomTat}</p>
    <div class="bang-cuon"><table class="gp-bang">
      <thead><tr><th>Đơn vị</th><th>Mã kích hoạt</th><th>Hạn dùng</th><th>Trạng thái</th><th>Lần cài</th><th>Hỏi lại gần nhất</th><th class="phai">Thao tác</th></tr></thead>
      <tbody id="qtGpBody">${ds.length ? sapXepGiayPhep(ds, homNay).map((g) => dongHtml(g, homNay)).join('')
    : '<tr><td colspan="7" class="trong">Chưa cấp giấy phép nào. Nhập tên đơn vị ở trên rồi bấm Cấp mã mới.</td></tr>'}</tbody></table></div>
  </div>`;
}

async function cap(form) {
  const f = new FormData(form); const ten = String(f.get('ten_don_vi') || '').trim();
  if (ten.length < 3) { notifyError('Nhập tên đơn vị (ít nhất 3 ký tự).'); return; }
  try {
    const g = await capGiayPhep(ten, f.get('het_han'), String(f.get('ghi_chu') || '').trim());
    notifySuccess(`Đã cấp mã cho ${g.ten_don_vi}.`);
    await renderGiayPhep();
  } catch (e) { notifyError(e.message); }
}

// Một thao tác có hộp ghi lý do: hỏi lý do (và ngày, nếu cần) rồi gọi hàm; xong thì vẽ lại.
async function coLyDo(id, hop, lam, cauXong) {
  const g = tim(id); if (!g) return;
  const tl = await askLyDo(hop(g));
  if (!tl) return;
  try { await lam(g, tl); notifySuccess(cauXong(g, tl)); await renderGiayPhep(); } catch (e) { notifyError(e.message); }
}

async function saoChep({ id }) {
  const g = tim(id); if (!g) return;
  try { await navigator.clipboard.writeText(g.ma); notifySuccess(`Đã sao chép mã của ${g.ten_don_vi}.`); } catch { notifyError('Không sao chép tự động được. Đồng chí bấm vào mã rồi nhấn Ctrl+C.'); }
}

export function mountGiayPhep() {
  registerActions({
    gpCap: (d, form) => cap(form),
    gpSaoChep: saoChep,
    gpKhoa: ({ id }) => coLyDo(id, (g) => ({ title: 'Khoá giấy phép', nhanXacNhan: 'Khoá',
      moTa: `Sau khi khoá, hệ thống của ${g.ten_don_vi} dừng hoạt động ở lần hỏi lại kế tiếp (trong vòng một ngày) và mã này không cài mới được. Mở khoá lúc nào cũng được.` }),
    (g, tl) => khoaGiayPhep(g.id, tl.lyDo), (g) => `Đã khoá giấy phép của ${g.ten_don_vi}.`),
    gpMo: ({ id }) => coLyDo(id, (g) => ({ title: 'Mở khoá giấy phép', nhanXacNhan: 'Mở khoá', moTa: `Hệ thống của ${g.ten_don_vi} hoạt động lại ở lần hỏi lại kế tiếp.` }),
      (g, tl) => moGiayPhep(g.id, tl.lyDo), (g) => `Đã mở khoá giấy phép của ${g.ten_don_vi}.`),
    gpGiaHan: ({ id }) => coLyDo(id, (g) => ({ title: 'Gia hạn giấy phép', nhanXacNhan: 'Gia hạn', canNgay: true, ngayTuyChon: true,
      nhanNgay: 'Hạn dùng mới (để trống là không thời hạn)', ngayToiThieu: homNayVN(), ngayMacDinh: g.het_han && g.het_han >= homNayVN() ? g.het_han : '',
      moTa: `Hạn dùng hiện tại của ${g.ten_don_vi}: ${g.het_han ? formatNgay(g.het_han) : 'không thời hạn'}. Hạn mới không được trước hôm nay.` }),
    (g, tl) => giaHanGiayPhep(g.id, tl.ngay, tl.lyDo), (g, tl) => (tl.ngay ? `Đã đặt hạn dùng của ${g.ten_don_vi} tới ${formatNgay(tl.ngay)}.` : `Giấy phép của ${g.ten_don_vi} nay không thời hạn.`)),
    gpDatLai: ({ id }) => coLyDo(id, (g) => ({ title: 'Cho cài lại', nhanXacNhan: 'Cho cài lại',
      moTa: `Gỡ gắn mã của ${g.ten_don_vi} với lần cài hiện tại để đơn vị cài lại bằng chính mã này. Hệ thống đã cài trước đó sẽ không còn được coi là có giấy phép.` }),
    (g, tl) => datLaiGiayPhep(g.id, tl.lyDo), (g) => `Đã cho ${g.ten_don_vi} cài lại.`),
  });
}
