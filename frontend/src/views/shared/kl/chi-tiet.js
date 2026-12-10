// Ngăn chi tiết bên phải (v8 đợt 3: cố định 520px — đầu mã + nhãn + nội dung + văn bản, lưới 2 cột, hàng nút, chỉ đạo, minh chứng, diễn biến nền màu; thứ tự của mọi vai: thông tin then chốt → hành động → khối chỉ đạo → minh chứng → chi tiết và lịch sử
// gập). Căn cứ từng trường từ lich_su (RLS theo phạm vi thấy nhiệm vụ); đính chính đang chờ; nguồn dòng. Một ngăn cho cả danh sách:
// #klChiTiet chứa <div id="klChiTiet-<id>"> của việc đang chọn; toggleKlChiTiet({id, cheDo}) mở việc (cheDo 'chi-dao' → con trỏ vào ô nhập).
// v3.29: mở việc → thanh địa chỉ "…/<chức năng>/<mã>" (ghiViec); bấm dấu × ở góc (v3.36, thay nút chữ "Đóng ngăn") → bỏ mã (hành động dongKlChiTiet
// đăng ký ở kl/index.js). v3.36: lãnh đạo (A0, A1, A2) thấy khối Chỉ đạo ngay dưới thông tin chính, trước các nút.
import { $, escapeHtml, formatDateTime, giuONhap } from '../../../lib/dom.js';
import { state, findAccount } from '../../../lib/state.js';
import { notifyError } from '../../../components/toast.js';
import { loadLichSu, loadDinhChinhCho, tenTrongDanhMuc, danhMucKl, coMucTieu } from '../../../lib/kl/du-lieu.js';
import { formatNgay, ngayTruoc } from '../../../lib/kl/ngay.js';
import { nhanTrangThai, TEN_NGUON, tenCot, boSoThuTu, nhomCua, laBenNop, lopQuaHan, ghiBoSungNht, ghiHanGoc, lyDoKhongXet } from '../../../lib/kl/nhan.js';
import { nhanPhuHtml } from '../../../lib/kl/do-khan.js';
import { napDienBien } from '../dien-bien.js';
import { timKlRow } from './danh-sach.js';
import { sanPhamText, laBenTrong, duocCapNhat, duocDong } from './dong.js';
import { chuTriText } from '../../../lib/kl/chu-tri.js';   // v3.31: chỉ còn chủ trì theo dõi (0128)
import { napChiDao, focusChiDao, duocChiDao } from './chi-dao.js';
import { napMinhChung } from './minh-chung.js';
import { oLuoiPr3Html, khoiPr3Html } from './thong-tin-giao.js';
import { nutTangHtml, nutHanhDongTang, khoiDeNghiSuaHtml, napDeNghiSua } from './sua-tang.js';
import { coNhapExcel, khoiDuLieuGocHtml, napDuLieuGoc } from './du-lieu-goc.js';   // v9 đợt 2: dữ liệu gốc của lô nhập Excel
import { maNguonHtml, nhanMucHtml, oLuoiNguonHtml, nutGiaoThemHtml } from './thong-tin-nguon.js';   // Đợt C2 (0087)
import { chiXem } from '../../../lib/kl/pham-vi.js';
import { oMucTieuHtml, khoiMucTieuHtml, tenMucTieuViec, napMucTieu } from './muc-tieu.js';   // v3.24 (0105): mục tiêu then chốt
import { khoiGiaiNganHtml, hangGiaiNganHtml, napGiaiNgan } from './giai-ngan.js';   // v3.28 (0119): giải ngân vốn
import { nutQuyenHtml, khoiQuyenHtml } from './nut-quyen.js';   // v3.29 (0123–0126): điều chỉnh hạn, đổi chủ trì, quyền tài khoản quản trị
import { chiXemVoi } from '../../../lib/kl/quyen-them.js';
import { hienGiaTri } from '../../../lib/kl/gia-tri.js';
import { ghiViec, dangKyViecTrongMan } from '../../shell/duong-dan.js';

const tenNguoi = (l) => findAccount(l.nguoi_sua)?.full_name || l.nguoi_sua_ghi_chu || (l.nguon === 'excel' ? 'không xác định (nhật ký Excel)' : 'hệ thống');

function canCu(cot, ls) {
  const l = ls.find((x) => x.cot === cot) || ls.find((x) => x.cot === '*');
  if (!l) return '<span class="chu-phu">không có nhật ký</span>';
  if (l.cot === '*') return `<span class="chu-phu">giữ nguyên từ lúc tạo dòng ${formatDateTime(l.luc)} · ${TEN_NGUON[l.nguon] || l.nguon}${l.nguoi_sua ? `, bởi ${escapeHtml(tenNguoi(l))}` : ''}</span>`;
  return `<span class="chu-phu">nhập bởi ${escapeHtml(tenNguoi(l))}, ${formatDateTime(l.luc)} · ${TEN_NGUON[l.nguon] || l.nguon}</span>`;
}
const hang = (nhan, giaTri, canCuHtml) => `<tr><th scope="row">${nhan}</th><td>${escapeHtml(giaTri)}</td><td>${canCuHtml}</td></tr>`;

// Cấp cần quyết định: A1/A2 chọn tại chỗ (dat_cap_quyet_dinh 0026, CN-5.2(4)); vai khác chỉ đọc.
function capQuyetHtml(r) {
  if (chiXem(r) || !duocChiDao() || !nhomCua(r.nhom_dem).mo) return escapeHtml(r.cap_quyet_dinh_ten || 'chưa xác định');
  const opt = (v, t, chon) => `<option value="${escapeHtml(v)}"${chon ? ' selected' : ''}>${escapeHtml(t)}</option>`;
  return `<select class="o-nhap nho nl-cap" data-id="${r.id}" aria-label="Cấp cần quyết định của ${escapeHtml(r.ma)}">${opt('', 'chưa xác định', !r.cap_quyet_dinh)}${danhMucKl().cap.map((c) => opt(c.ma, c.ten, r.cap_quyet_dinh === c.ma)).join('')}</select>`;
}

// Nút hành động trong ngăn (ẩn/hiện cho đẹp; hàm DB / policy là chốt).
function hanhDongHtml(r, nhanViec = []) {
  // 0103: việc ngoài phạm vi xử lý (cấu hình xem toàn bộ) — chỉ xem, không nút ghi nào; v3.29 (0124): trừ thư ký Thường trực ở việc chưa hoàn thành.
  if (chiXemVoi(r, state.user)) {
    return `<div class="hanh-dong"><p class="chu-phu ct-chi-xem" data-chi-xem="1">Chỉ xem — việc ngoài phạm vi xử lý của đồng chí. Cần trao đổi, đồng chí liên hệ cán bộ chủ trì hoặc lãnh đạo phụ trách.</p></div>`;
  }
  const mo = nhomCua(r.nhom_dem).mo;
  const nut = (action, nhan, lop = '', them = '') => `<button type="button" class="nut ${lop}" data-action="${action}" data-id="${r.id}" ${them}>${nhan}</button>`;
  // Đợt D (0090): việc theo quy tắc 1400 hoàn thành khi nộp minh chứng hợp lệ; "Đóng nhiệm vụ" chỉ còn cho việc chuyển đổi (không theo 1400)
  // hoặc khi đã có minh chứng hợp lệ mà việc chưa đóng (minh chứng không có ngày văn bản) — trigger bd_nhiem_vu_han_nop_mc là chốt.
  const coMC = (r.so_minh_chung_hop_le || 0) > 0;
  const duocDongTay = !r.theo_1400 || r.minh_chung_buoc === 'DA_NGHIEM_THU';
  // Từ chối (0034): cạnh "Xác nhận đã nhận việc", chỉ khi chưa xác nhận và chưa có đề nghị chờ duyệt; lý do bắt buộc, chỉ cấp duyệt và cấp trên đọc.
  // Đợt D (0090–0091): lãnh đạo được ghi "đã nhận" tự động nhưng vẫn đề nghị từ chối được (de_nghi_tu_choi bỏ qua dòng nhận tự động; tự bấm nhận rồi thì thôi).
  const nhanTay = nhanViec.some((l) => l.nguoi_sua === state.user?.id && !/^tự động/.test(l.gia_tri_moi || ''));
  const tuChoi = laBenTrong(r) && mo && !r.bi_tu_choi && !r.tu_choi_cho && (!r.toi_da_xac_nhan || (['A1', 'A2'].includes(state.user?.role_group) && !nhanTay));
  // Giao tiếp xuống (v8 đợt 4): chủ trì theo dõi của việc chưa hoàn thành (cán bộ chủ trì; việc giao cho phòng / Văn phòng: Trưởng phòng / Chánh VP —
  // nguoi_theo_doi nội bộ, 0128), và vai được giao việc (A1/A2/quan_tri_kl; 0085: cả chuyên viên — chuyên viên chủ trì tách việc được giao thành việc
  // con cho chuyên viên khác; giao_viec là chốt).
  const giaoTiep = mo && (r.owner_tai_khoan === state.user?.id || r.nguoi_theo_doi === state.user?.id) && (['A1', 'A2', 'A3'].includes(state.user?.role_group) || Boolean(state.user?.quan_tri_kl));
  return `<div class="hanh-dong">
    ${laBenTrong(r) && mo && !r.toi_da_xac_nhan ? nut('xacNhanNhanViec', 'Xác nhận đã nhận việc', 'lam') : ''}
    ${tuChoi ? nut('moO', 'Từ chối', '', `data-o="oTcNgan-${r.id}"`) : ''}
    ${duocCapNhat(r) && mo ? nut('openKlCapNhat', 'Cập nhật') : ''}
    ${duocDong(r) && mo && duocDongTay ? nut('openDongNhiemVu', 'Đóng nhiệm vụ', 'chinh', coMC ? '' : 'disabled title="Cần ít nhất một minh chứng hợp lệ (số hiệu, ngày văn bản, cấp nhận)"') : ''}
    ${giaoTiep ? nut('giaoTiepXuong', 'Giao tiếp xuống', '', `id="klGiaoTiep-${r.id}"`) : ''}
    ${nutGiaoThemHtml(r)}
    ${nutHanhDongTang(r)}${nutQuyenHtml(r)}</div>${khoiQuyenHtml(r)}
    ${tuChoi ? `<form class="o" id="oTcNgan-${r.id}" data-submit="tuChoiNhanViec" data-id="${r.id}" data-ma="${escapeHtml(r.ma)}">
      <small>Lý do chỉ người xử lý đề nghị (người giao việc) và lãnh đạo cấp trên đọc được; hạn và trạng thái việc không đổi cho tới khi được duyệt.</small>
      <input name="noi_dung" required placeholder="Lý do từ chối (bắt buộc)" aria-label="Lý do từ chối">
      <button type="submit" class="nut chinh">Gửi đề nghị</button><button type="button" class="nut" data-action="dongO" data-o="oTcNgan-${r.id}">Huỷ</button></form>` : ''}`;
}

export function chiTietHtml(r, ls, dc) {
  const capNhat = ngayTruoc(r.cap_nhat_luc);
  const nguonDong = r.nguon === 'excel' ? 'Nhập từ Excel' : 'Nhập trên hệ thống';
  const nguoiNhap = r.tao_boi ? findAccount(r.tao_boi)?.full_name : '';   // Đợt F v3.21: lưu vết — chỉ tài khoản thực hiện (không ghi "thay mặt")
  const dinhChinh = dc.length === 0 ? 'chưa có' : dc.map((d) => `${tenCot(d.cot)}: ${hienGiaTri(d.cot, d.gia_tri_cu)} → ${hienGiaTri(d.cot, d.gia_tri_moi)} (${d.ly_do})`).join('; ');
  const nhanViec = ls.filter((l) => l.cot === 'xac_nhan_nhan_viec');
  const hanLop = r.nhom_dem === 'QUA_HAN' || r.nhom_dem === 'DANG_DINH_CHINH' ? ` style="color:var(${r.muc_canh_bao === 'DO_DAC_BIET' ? '--ddb' : '--do'})"` : '';
  const me = state.user?.id;
  const lopTT = r.nhom_dem === 'HOAN_THANH' ? 'tt-xong' : laBenNop(r, me) ? 'tt-cho'
    : ['QUA_HAN', 'QUA_HAN_NGHIEM_THU'].includes(r.nhom_dem) ? lopQuaHan(r) : 'tt-cho';
  const nhanTT = `<span class="trang-thai ${lopTT}">${nhanTrangThai(r, me)}</span>`; // nhãn đã kèm số ngày trễ; người nộp: nhãn trung tính (Mới 2)
  // v9 đợt 2: ô do cấp giao điền có bút (sửa ngay) / khoá (đề nghị sửa) — sua-tang.js.
  const o = (nhan, gt, cot = '') => { const nt = cot ? nutTangHtml(r, cot) : ''; return `<div${nt ? ' class="co-tang"' : ''}><dt>${nhan}</dt><dd>${gt}</dd>${nt}</div>`; };
  // v3.36 (rà soát 25/11, CAU-HOI V-1): đóng ngăn bằng dấu × ở góc (không còn nút chữ "Đóng ngăn" cạnh "Đóng nhiệm vụ"; trong ngăn dùng chung đã có × của
  // ngăn nên ẩn bằng CSS); lãnh đạo (Thường trực, lãnh đạo Văn phòng, Trưởng phòng) thấy khối Chỉ đạo ngay dưới thông tin chính, trước các nút sửa.
  const chiDaoLen = ['A0', 'A1', 'A2'].includes(state.user?.role_group);
  const khoiCd = `<div class="khoi-nho luong-cd" id="klChiDao-${r.id}"><p class="chu-phu">Đang tải chỉ đạo…</p></div>`;
  return `<div id="klChiTiet-${r.id}" class="chi-tiet-noi" data-nhom="${r.nhom_dem}">
      <div class="ct-dau"><button type="button" class="ct-dong" data-action="dongKlChiTiet" aria-label="Đóng ngăn chi tiết" title="Đóng ngăn"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><div class="ct-nhan"><span class="ma">${escapeHtml(r.ma)}</span>${maNguonHtml(r)}${nhanMucHtml(r)}${nhanPhuHtml(r)}${nhanTT}</div>
        <h3>${escapeHtml(r.noi_dung)}${nutTangHtml(r, 'noi_dung')}</h3>
        <p class="ma">${r.so_ket_luan ? `${escapeHtml(r.so_ket_luan)} · ` : ''}ban hành ${formatNgay(r.ngay_ban_hanh)}${r.ngay_nhan_van_ban ? ` · giao ${formatNgay(r.ngay_nhan_van_ban)}` : ''} · ${nguonDong.toLowerCase()}${nguoiNhap ? ` bởi ${escapeHtml(nguoiNhap)}` : ''}</p></div>
      <dl class="ct-luoi">${o('Chủ trì theo dõi', `${escapeHtml(chuTriText(r))}${r.da_xac_nhan_nhan ? ' · đã nhận việc' : laBenTrong(r) && nhomCua(r.nhom_dem).mo ? ' · <span class="chu-canh-bao">chưa xác nhận nhận việc</span>' : ''}`)}
        ${o('Sản phẩm đầu ra', escapeHtml(sanPhamText(r) || 'chưa định nghĩa'), 'san_pham_loai')}
        ${o('Hạn xử lý', `<span${hanLop}>${r.han_xu_ly ? formatNgay(r.han_xu_ly) : 'chưa có'}${r.nhom_dem === 'QUA_HAN' ? `, trễ ${r.so_ngay_qua} ngày` : ''}</span>${r.so_lan_gia_han ? ` <span class="chu-phu" data-truong="so-lan-gia-han">· đã gia hạn ${r.so_lan_gia_han} lần</span>` : ''}${ghiHanGoc(r) ? ` <span class="chu-phu" data-truong="han-goc">· ${ghiHanGoc(r)}</span>` : ''}${r.ly_do_chua_co_han ? ` — ${escapeHtml(r.ly_do_chua_co_han)}` : ''}`)}
        ${o('Cấp quyết', capQuyetHtml(r))}
        ${o('Cấp nhận sản phẩm', escapeHtml(r.cap_nhan_san_pham_ten || '(trống)'), 'cap_nhan_san_pham')}
        ${oLuoiPr3Html(r, o)}${oLuoiNguonHtml(r, o)}${oMucTieuHtml(r)}</dl>
      ${chiDaoLen ? khoiCd : ''}
      ${hanhDongHtml(r, nhanViec)}
      ${khoiMucTieuHtml(r)}
      ${khoiDeNghiSuaHtml(r)}
      ${khoiPr3Html(r)}
      ${khoiGiaiNganHtml(r)}
      ${chiDaoLen ? '' : khoiCd}
      <div class="khoi-nho khoi-mc" id="klMinhChung-${r.id}"><p class="chu-phu">Đang tải minh chứng…</p></div>
      <div class="khoi-nho db-khoi" id="klDienBien-${r.id}"><h4>Diễn biến <span class="chu-phu">mới nhất trên đầu</span></h4><div><p class="chu-phu">Đang tải diễn biến…</p></div></div>
      ${coNhapExcel(ls) ? khoiDuLieuGocHtml(r) : ''}
      <details class="chi-tiet-them"><summary>Xem chi tiết <span class="chu-phu">căn cứ từng trường</span></summary>
      <table class="can-cu"><thead><tr><th>Trường</th><th>Giá trị</th><th>Căn cứ</th></tr></thead><tbody>
          ${hang('Chủ trì theo dõi', chuTriText(r), canCu(r.owner_tai_khoan ? 'owner_tai_khoan' : 'owner_don_vi_ma', ls))}
          ${hang('Sản phẩm đầu ra', sanPhamText(r) || '(chưa định nghĩa sản phẩm — dữ liệu chuyển đổi)', canCu('san_pham_loai', ls))}
          ${hang('Ngày giao nhiệm vụ', `${hienGiaTri('ngay_nhan_van_ban', r.ngay_nhan_van_ban)}${r.ngay_nhan_uoc_tinh ? ' (ước tính = ngày ban hành)' : ''}`, canCu('ngay_nhan_van_ban', ls))}
          ${hang('Hạn xử lý', hienGiaTri('han_xu_ly', r.han_xu_ly), r.loai_thoi_han_ma === 'KY_BAN_HANH' ? '<span class="chu-phu">tự tính = ngày ban hành + 10</span>' : canCu('han_xu_ly', ls))}
          ${hang('Hạn ban đầu', r.han_goc ? hienGiaTri('han_xu_ly', r.han_goc) : `(không có${r.han_bo_sung ? ` — ${ghiHanGoc(r)}` : ''})`, '<span class="chu-phu">hạn ghi lúc giao việc hoặc ở tệp gốc; căn cứ xét hoàn thành đúng hạn, chậm</span>')}
          ${hang('Loại thời hạn', r.loai_thoi_han_ten, canCu('loai_thoi_han_ma', ls))}
          ${hang('Tiến độ', tenTrongDanhMuc('tienDo', r.tien_do_ma), `${canCu('tien_do_ma', ls)}<br><span class="chu-phu">cập nhật lần cuối ${formatDateTime(r.cap_nhat_luc)}${capNhat !== null ? ` (${capNhat} ngày trước)` : ''}</span>`)}
          ${hang('Ngày hoàn thành', `${hienGiaTri('ngay_hoan_thanh', r.ngay_hoan_thanh)}${ghiBoSungNht(r, false)}${r.lead_time_ngay !== null && r.lead_time_ngay !== undefined && r.ngay_hoan_thanh_bo_sung !== 'UOC_TINH' ? ` · lead time ${r.lead_time_ngay} ngày (từ ngày giao nhiệm vụ)` : ''}${lyDoKhongXet(r) ? ` · ${lyDoKhongXet(r)}` : ''}`, canCu('ngay_hoan_thanh', ls))}
          ${r.minh_chung ? hang('Minh chứng dạng chữ (dữ liệu cũ)', hienGiaTri('minh_chung', r.minh_chung), canCu('minh_chung', ls)) : ''}
          ${hang('Xác nhận đã nhận việc', nhanViec.length ? nhanViec.map((l) => `${tenNguoi(l)} ${l.gia_tri_moi}`).join('; ') : 'chưa', '')}
          ${hang('Ngành/lĩnh vực', boSoThuTu(r.nganh_ten) || '(chưa có ngành/lĩnh vực)', canCu('nganh_ma', ls))}
          ${coMucTieu() ? hang('Mục tiêu then chốt', tenMucTieuViec(r), canCu('gan_muc_tieu', ls)) : ''}
          ${hang('Nguồn dòng · Đính chính', `${nguonDong}${r.theo_1400 ? ' · theo quy tắc 1400' : ' · dữ liệu chuyển đổi'} · ${dinhChinh}`, '')}
          ${hangGiaiNganHtml(r)}
        </tbody></table>
      </details>
    </div>`;
}

let dangMo = null; let dangNap = null;
export const idDangMo = () => dangMo;
// v3.25 (bảng theo cột): màn Nhiệm vụ chỉ dành chỗ cho ngăn khi đang mở một việc NGAY TRONG màn (không phải trong ngăn dùng chung #nganCT) —
// .md.co-ct = bảng + ngăn; còn lại bảng rộng hết màn hình. Gọi sau mỗi lần mở / đóng / vẽ lại danh sách.
export function dongBoNgan() {
  const md = document.querySelector('#viewKl .md');
  if (md) md.classList.toggle('co-ct', Boolean(dangMo) && Boolean($('klChiTiet')?.closest('#viewKl')));
}

// Đọc lỗi tạm → thử lại một lần; vẫn lỗi → ghi ngay trong ngăn (toast tự đóng sau 4 giây, người dùng vẫn thấy lý do).
async function docCanCu(id, lanThu = 0) {
  try { return await Promise.all([loadLichSu(id), loadDinhChinhCho(id)]); } catch (e) {
    if (lanThu < 1) { await new Promise((r) => setTimeout(r, 800)); return docCanCu(id, lanThu + 1); }
    throw e;
  }
}

async function nap(id, cheDo, giuBang) {
  const r = timKlRow(id); const o = $('klChiTiet');
  if (!r || !o) return;
  const p = (async () => {
    const [ls, dc] = await docCanCu(id);
    if (dangMo !== id) return;
    const traNhap = giuONhap(o);   // PR-3: ô vướng mắc / nguồn đang mở, đang gõ giữ qua lần vẽ lại (realtime, sau hành động)
    o.innerHTML = chiTietHtml(r, ls, dc);
    document.dispatchEvent(new CustomEvent('chi-tiet-da-ve', { detail: r }));   // v3.29: ngăn dùng chung — tiêu đề theo đúng dòng vừa vẽ
    traNhap();
    if (cheDo === 'chi-tiet' || giuBang) o.querySelector('.chi-tiet-them').open = true;
    await Promise.all([napChiDao(r), napMinhChung(r), napDienBien(o.querySelector(`#klDienBien-${id} > div`), id), napDeNghiSua(r), napDuLieuGoc(r), napMucTieu(r), napGiaiNgan(r)]);
    if (cheDo === 'chi-dao') focusChiDao(id);
  })();
  dangNap = p.catch((e) => { notifyError('Không đọc được lịch sử: ' + e.message); if (dangMo === id) o.innerHTML = `<p class="loi-inline">Không đọc được lịch sử: ${escapeHtml(e.message)}. Bấm lại dòng để thử lại.</p>`; });
  await dangNap;
}

// Mở việc trong ngăn; ngăn đã mở đúng việc: 'chi-dao' chỉ đặt con trỏ, không nạp lại.
export async function toggleKlChiTiet({ id, cheDo }) {
  if (!timKlRow(id)) return;
  if (dangMo === id && $(`klChiTiet-${id}`)) {
    if (cheDo === 'chi-dao') { await dangNap; focusChiDao(id); }
    return;
  }
  dangMo = id;
  ghiViec(timKlRow(id)?.ma);   // v3.29: "…/<chức năng>/NV-…" (chủ dự án 22/10/2026 17:02)
  document.querySelectorAll('#klBody .hang-nv').forEach((el) => { const on = el.dataset.id === id; el.classList.toggle('dang', on); el.setAttribute('aria-pressed', String(on)); });
  $('klChiTiet').innerHTML = '<p class="trong-nho">Đang tải căn cứ…</p>';
  dongBoNgan();
  if (window.matchMedia('(max-width: 900px)').matches && !$('klChiTiet').closest('#nganCT')) $('klChiTiet').scrollIntoView({ block: 'start', behavior: 'smooth' });
  await nap(id, cheDo, false);
}
// Vẽ lại ngăn đang mở sau khi danh sách nạp lại (realtime, sau hành động) — giữ bảng chi tiết đang mở/gập.
export function veLaiChiTiet(id) {
  if (dangMo !== id) return;
  const giuBang = Boolean($('klChiTiet')?.querySelector('.chi-tiet-them')?.open);
  nap(id, undefined, giuBang);
}
export function dongKlChiTiet() {
  dangMo = null;
  $('klChiTiet').innerHTML = '<p class="trong-nho">Chọn một dòng để xem chỉ đạo, minh chứng và lịch sử.</p>';
  document.querySelectorAll('#klBody .hang-nv.dang').forEach((el) => { el.classList.remove('dang'); el.setAttribute('aria-pressed', 'false'); });
  dongBoNgan();
}
export const chonKlRow = ({ id }) => toggleKlChiTiet({ id });
// Màn Nhiệm vụ giữ ngăn của nó khi đổi sang màn khác rồi quay lại → đường dẫn "/Nhiem-vu/<mã>" theo việc còn mở trong màn (không phải ngăn dùng chung).
dangKyViecTrongMan(() => (dangMo && $('klChiTiet')?.closest('#viewKl') && !$('viewKl')?.classList.contains('hidden') ? timKlRow(dangMo)?.ma || '' : ''));
