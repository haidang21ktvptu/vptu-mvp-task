// Trang Xem (v3.38, 0146): phần dựng HTML — khung, ô số, bảng chia theo loại văn bản, bộ lọc, danh sách theo loại → từng văn bản → nhiệm vụ.
// Mọi chuỗi từ dữ liệu đi qua escapeHtml. Không có nút ghi nào: trang chỉ để xem; "Đăng nhập" đưa về màn đăng nhập của hệ thống.
// Tên lớp khai báo NGUYÊN VĂN (Tailwind cắt lớp ghép chuỗi khỏi bản build).
import { escapeHtml } from '../../lib/dom.js';
import { DUONG_DANG_NHAP } from '../../lib/tuyen.js';
import { LOAI, tinhTrang, demSo, theoLoai, dsVanBan, nhomVanBan, ngayVN, phanTram } from '../../lib/xem.js';

const BASE = import.meta.env.BASE_URL;
const LA_MA = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const lopTinhTrang = (tt) => (tt.nhom === 'xong' ? 'tt-xong' : tt.nhom === 'qua' ? 'tt-qua' : tt.sap ? 'tt-cho' : 'tt-lam');
export const TEN_TINH_TRANG = [['xong', 'Đã hoàn thành'], ['trong', 'Đang thực hiện trong hạn'], ['qua', 'Quá hạn chưa hoàn thành']];

export function khungHtml() {
  return `<section id="xemSection" class="xem">
    <header class="xem-dau">
      <img src="${BASE}brand/bieu-trung.png" width="56" height="45" alt="Biểu trưng tỉnh Cao Bằng">
      <div class="xem-ten"><span>Tỉnh ủy Cao Bằng, Văn phòng Tỉnh ủy</span><b>Theo dõi thực hiện nhiệm vụ</b></div>
      <a class="nut" href="${BASE}${DUONG_DANG_NHAP}">Đăng nhập</a>
    </header>
    <main id="xemThan" class="xem-than"><p class="trong">Đang tải số liệu…</p></main>
  </section>`;
}

// Liên kết sai, hết hạn, đã thu hồi (một câu chung, không nói rõ lý do) hoặc thiếu mã: chỉ lối vào đăng nhập.
export function khongHopLeHtml(thieuMa) {
  return `<div class="xem-loi" role="alert">
    <h1>${thieuMa ? 'Đường liên kết chưa đủ' : 'Liên kết không còn dùng được'}</h1>
    <p>${thieuMa ? 'Đường liên kết xem nhiệm vụ phải có phần mã ở cuối. Đồng chí mở lại đúng đường liên kết đã nhận.'
      : 'Liên kết này không đúng, đã hết hạn hoặc đã được thu hồi. Đồng chí liên hệ Văn phòng Tỉnh ủy để nhận liên kết mới.'}</p>
    <p>Cán bộ có tài khoản bấm <a href="${BASE}${DUONG_DANG_NHAP}">Đăng nhập</a> để vào hệ thống.</p>
  </div>`;
}
export const loiTaiHtml = () => `<div class="xem-loi" role="alert"><h1>Chưa tải được số liệu</h1>
  <p>Đồng chí kiểm tra kết nối mạng rồi bấm Tải lại.</p><p><button type="button" class="nut chinh" data-xem="tai-lai">Tải lại</button></p></div>`;

// Bốn ô số; bấm một ô để lọc danh sách theo tình trạng đó (ô Tổng số = bỏ lọc tình trạng).
function oSoHtml(so, tt) {
  const o = (khoa, lop, n, nhan) => `<button type="button" class="xem-o ${lop}" data-xem="tt" data-tt="${khoa}" aria-pressed="${String(tt === khoa)}"><b>${n}</b><span>${nhan}</span></button>`;
  return `<div class="xem-so">
    ${o('', '', so.tong, 'Tổng số nhiệm vụ')}
    ${o('xong', 'xong', so.xong, TEN_TINH_TRANG[0][1])}
    ${o('trong', 'trong', so.trong, TEN_TINH_TRANG[1][1])}
    ${o('qua', 'qua', so.qua, TEN_TINH_TRANG[2][1])}
  </div>`;
}

// Bảng nhỏ "Chia theo loại văn bản": giữ dạng bảng ở mọi bề rộng (điện thoại ẩn ba cột phụ — lớp an-hep); bấm tên loại để lọc danh sách.
function bangLoaiHtml(ds, loc) {
  const cot = (l) => `<td class="so">${l.tong}</td><td class="so">${l.xong}</td><td class="so an-hep">${l.trong}</td>
      <td class="so${l.qua ? ' xem-qua' : ''}">${l.qua}</td><td class="so an-hep">${phanTram(l.tyLe)}</td>`;
  const loai = theoLoai(ds);
  const dong = loai.map((l) => `<tr${loc.loai === l.loai ? ' class="chon"' : ''}>
      <td><button type="button" class="xem-lien" data-xem="loai" data-loai="${escapeHtml(l.loai)}">${escapeHtml(l.ten)}</button></td>
      <td class="so an-hep">${l.soVanBan}</td>${cot(l)}</tr>`).join('');
  const tong = loai.length > 1 ? `<tr class="xem-tong"><td>Tổng cộng</td><td class="so an-hep">${loai.reduce((a, l) => a + l.soVanBan, 0)}</td>${cot(demSo(ds))}</tr>` : '';
  return `<div class="bang xem-loai"><div class="bang-dau"><h2>Chia theo loại văn bản</h2></div><div class="bang-cuon"><table>
    <thead><tr><th>Loại văn bản</th><th class="so an-hep">Số văn bản</th><th class="so">Tổng số</th><th class="so">Đã hoàn thành</th><th class="so an-hep">Đang thực hiện trong hạn</th><th class="so">Quá hạn</th><th class="so an-hep">Tỷ lệ hoàn thành</th></tr></thead>
    <tbody>${dong}${tong}</tbody></table></div></div>`;
}

function locHtml(ds, loc) {
  const coLoai = new Set(theoLoai(ds).map((l) => l.loai));
  const optLoai = LOAI.filter(([k]) => coLoai.has(k)).map(([k, t]) => `<option value="${k}"${loc.loai === k ? ' selected' : ''}>${escapeHtml(t)}</option>`).join('');
  const optVb = dsVanBan(ds, loc.loai).map((v) => `<option value="${escapeHtml(v.khoa)}"${loc.vanBan === v.khoa ? ' selected' : ''}>${escapeHtml(v.soKyHieu)}${v.ngay ? `, ngày ${ngayVN(v.ngay)}` : ''}</option>`).join('');
  const optTt = [['', 'Tất cả tình trạng'], ...TEN_TINH_TRANG].map(([k, t]) => `<option value="${k}"${(loc.tinhTrang || '') === k ? ' selected' : ''}>${t}</option>`).join('');
  return `<div class="xem-loc" role="search">
    <label class="xem-tim"><span class="sr-only">Tìm nhiệm vụ</span><input type="search" id="xemTim" value="${escapeHtml(loc.tim || '')}" placeholder="Tìm nội dung, số ký hiệu, chủ trì" autocomplete="off"></label>
    <label><span class="sr-only">Loại văn bản</span><select id="xemLoai"><option value="">Tất cả loại văn bản</option>${optLoai}</select></label>
    <label><span class="sr-only">Văn bản</span><select id="xemVb"><option value="">Tất cả văn bản</option>${optVb}</select></label>
    <label><span class="sr-only">Tình trạng</span><select id="xemTt">${optTt}</select></label>
    <button type="button" class="nut" data-xem="bo-loc">Bỏ lọc</button>
  </div>`;
}

// Một dòng nhiệm vụ. Nội dung dài hiện ba dòng đầu; nhiệm vụ có phần xem thêm (nội dung dài, cơ quan trình, lĩnh vực) thì MÃ là nút mở / thu gọn tại
// chỗ (bấm vào phần nội dung đang rút gọn cũng mở) — không thêm chữ "xem" trên từng dòng (DESIGN mục 17).
const NGUONG_DAI = 220;
function viecHtml(r, mo) {
  const tt = tinhTrang(r); const ma = escapeHtml(r.ma);
  const ht = tt.nhom === 'xong' && r.ngay_hoan_thanh ? `<small>ngày ${ngayVN(r.ngay_hoan_thanh)}</small>` : '';
  const gh = Number(r.so_lan_gia_han) > 0 ? `<small>đã gia hạn ${Number(r.so_lan_gia_han)} lần</small>` : '';
  const them = [r.co_quan_trinh ? `Cơ quan, đơn vị trình: ${escapeHtml(r.co_quan_trinh)}` : '', r.linh_vuc ? `Lĩnh vực: ${escapeHtml(r.linh_vuc)}` : ''].filter(Boolean).join('. ');
  const dai = String(r.noi_dung || '').length > NGUONG_DAI; const coThem = dai || Boolean(them);
  const oMa = coThem ? `<button type="button" class="xem-lien" data-xem="mo" data-ma="${ma}" aria-expanded="${String(Boolean(mo))}" title="Mở hoặc thu gọn nội dung đầy đủ">${ma}</button>` : ma;
  const chuTri = r.chu_tri && r.don_vi && r.chu_tri !== r.don_vi ? `${escapeHtml(r.chu_tri)}<small>${escapeHtml(r.don_vi)}</small>` : escapeHtml(r.chu_tri || r.don_vi || '');
  return `<tr>
    <td class="xem-c-ma" data-nhan="Mã">${oMa}</td>
    <td class="xem-c-nd"><div class="xem-nd${dai ? ' cat' : ''}${dai && mo ? ' mo' : ''}"${dai ? ` data-xem="mo" data-ma="${ma}"` : ''}>${escapeHtml(r.noi_dung)}</div>${them ? `<small class="xem-phu${mo ? '' : ' hidden'}">${them}</small>` : ''}</td>
    <td class="xem-c-ct" data-nhan="Chủ trì theo dõi">${chuTri}</td>
    <td class="xem-c-han" data-nhan="Hạn xử lý">${r.han ? ngayVN(r.han) : 'Chưa có hạn'}${gh}</td>
    <td class="xem-c-tt" data-nhan="Tình trạng"><span class="trang-thai ${lopTinhTrang(tt)}">${escapeHtml(tt.nhan)}</span>${ht}</td>
  </tr>`;
}

function vanBanHtml(v, tenLoaiVb, moNhom, dangMo) {
  const ten = v.soKyHieu ? `${escapeHtml(v.soKyHieu)}${v.ngay ? `, ngày ${ngayVN(v.ngay)}` : ''}${v.hoiNghi ? ` (Hội nghị lần thứ ${escapeHtml(String(v.hoiNghi))})` : ''}`
    : `${escapeHtml(tenLoaiVb)}${v.ngay ? `, ngày ${ngayVN(v.ngay)}` : ''}`;
  const phan = [v.xong ? `đã hoàn thành ${v.xong}` : '', v.trong ? `đang thực hiện trong hạn ${v.trong}` : '', v.qua ? `<b class="xem-qua">quá hạn ${v.qua}</b>` : ''].filter(Boolean);
  const so = `${v.tong} nhiệm vụ: ${phan.join(', ')}`;
  return `<details class="xem-vb"${moNhom ? ' open' : ''}><summary><b>${ten}</b><span>${so}</span></summary>
    <div class="bang"><div class="bang-cuon"><table>
      <thead><tr><th class="xem-c-ma">Mã</th><th>Nội dung nhiệm vụ</th><th class="xem-c-ct">Chủ trì theo dõi</th><th class="xem-c-han">Hạn xử lý</th><th class="xem-c-tt">Tình trạng</th></tr></thead>
      <tbody>${v.viec.map((r) => viecHtml(r, dangMo.has(r.ma))).join('')}</tbody></table></div></div></details>`;
}

// dsLoc: nhiệm vụ sau lọc; coLoc: đang lọc / tìm → mở sẵn mọi văn bản; không lọc → chỉ mở văn bản còn nhiệm vụ chưa hoàn thành.
export function danhSachHtml(dsLoc, coLoc, dangMo) {
  if (!dsLoc.length) return '<p class="trong">Không có nhiệm vụ nào khớp điều kiện đang chọn.</p>';
  return nhomVanBan(dsLoc).map((l, i) => {
    const so = l.vanBan.reduce((a, v) => a + v.tong, 0);
    return `<section class="xem-nhom"><h2><span>${LA_MA[i] || i + 1}. ${escapeHtml(l.ten)}</span><small>${l.vanBan.length} văn bản, ${so} nhiệm vụ</small></h2>
      ${l.vanBan.map((v) => vanBanHtml(v, l.ten, coLoc || v.trong + v.qua > 0, dangMo)).join('')}</section>`;
  }).join('');
}

// Dòng dưới bộ lọc: chỉ khi đang lọc / tìm, ghi số đang hiện (không câu hướng dẫn, chú thích đặt sẵn — DESIGN mục 17).
export const demHtml = (hien, tong, coLoc) => (coLoc ? `Đang hiện ${hien} trên ${tong} nhiệm vụ.` : '');

// kq: kết quả xem_cong_khai; loc: bộ lọc; dsLoc: danh sách sau lọc; dangMo: Set mã nhiệm vụ đang mở đầy đủ.
export function thanHtml(kq, loc, dsLoc, dangMo) {
  const gio = new Date(kq.luc).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' });
  const coLoc = Boolean(loc.tim || loc.vanBan || loc.tinhTrang || loc.loai != null);
  const phamVi = kq.pham_vi === 'KET_LUAN' ? ' Gồm nhiệm vụ theo kết luận, thông báo, nghị quyết.' : '';
  return `<p class="xem-ghi"><span>Số liệu lúc ${gio} ngày ${ngayVN(kq.hom_nay)}.${phamVi} Trang chỉ để xem; cán bộ đăng nhập để cập nhật nhiệm vụ.</span>
      <button type="button" class="nut" data-xem="tai-lai">Tải lại số liệu</button></p>
    ${oSoHtml(demSo(kq.nhiem_vu), loc.tinhTrang || '')}
    ${bangLoaiHtml(kq.nhiem_vu, loc)}
    ${locHtml(kq.nhiem_vu, loc)}
    <p class="xem-dem" aria-live="polite">${demHtml(dsLoc.length, kq.nhiem_vu.length, coLoc)}</p>
    <div id="xemDs">${danhSachHtml(dsLoc, coLoc, dangMo)}</div>`;
}
