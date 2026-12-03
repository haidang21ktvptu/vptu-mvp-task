// Phần thuần (không DOM) của form giao việc GĐ14: ô "Chịu trách nhiệm" (Owner, NT-1) gộp hai kiểu trong MỘT ô chọn — Văn phòng/phòng
// (A1, quan_tri_kl), cán bộ (A2 chỉ chuyên viên phòng mình) — giá trị "dv:<mã>" hoặc "tk:<id>"; v3.18 (0079): Owner luôn là phòng / cán bộ
// Văn phòng, đơn vị ngoài không còn trong ô chọn (việc giao cho sở, ngành ghi tên đơn vị trong nội dung). Cấp nhận sản phẩm mặc định = cấp
// ngay trên Owner (CH-7); v3.31 (0128): không còn ô người theo dõi — CSDL ghi theo chủ trì. Ô Thay mặt (mọi chuyên viên, 0095): nhóm "Lãnh đạo Văn
// phòng" / "Thường trực Tỉnh ủy" (lib/kl/thay-mat.js) rồi từng lãnh đạo. Quyền thật kiểm trong hàm giao_viec (0025); đây chỉ là gợi ý đúng.
import { escapeHtml } from '../../../lib/dom.js';
import { DEPT_NAMES } from '../../../lib/constants.js';
import { NHOM_THAY_MAT, giaTriNhom } from '../../../lib/kl/thay-mat.js';
import { daiDienDonVi } from '../../../lib/kl/chu-tri.js';

const opt = (v, t, chon = false) => `<option value="${escapeHtml(v)}"${chon ? ' selected' : ''}>${escapeHtml(t)}</option>`;
const nhomOpt = (nhan, ds) => (ds.length ? `<optgroup label="${escapeHtml(nhan)}">${ds.join('')}</optgroup>` : '');
const tenPhong = (ma) => DEPT_NAMES[ma] || ma || '';
const laQtkl = (me) => Boolean(me?.quan_tri_kl);
// v3.21.1: từ 0095/0096 mọi chuyên viên được giao thay mặt (cờ quản trị KL đã thu) — chọn Thay mặt thì ô Chịu trách nhiệm có đủ cán bộ, Văn phòng
// và các phòng như người quản trị KL trước đây; pham-vi.js lọc theo phạm vi lãnh đạo được thay mặt. Trước bản này danh sách rỗng.
const a3ThayMat = (me, thayMat) => me?.role_group === 'A3' && Boolean(thayMat);

// Cán bộ được chọn làm Owner theo vai người giao (A0 — GĐ22: chỉ lãnh đạo Văn phòng, hoặc một phòng ở nhóm dưới; nhuA0 = thay mặt Thường
// trực, cùng quy tắc). v3.17: lãnh đạo (A1, A2) giao được cho chính mình — A2 thêm chính mình bên cạnh chuyên viên phòng (giao_viec 0078 là
// chốt; cấp nhận = cấp trên của chính họ). Đợt E (0085): chuyên viên không thay mặt (thayMat trống) giao thẳng cho chuyên viên phòng bất kỳ
// hoặc chính mình; người quản trị KL chọn thay mặt thì như trước. v3.37 (0143, CAU-HOI W-1): chuyên viên không thay mặt chọn được cả lãnh đạo
// (Chánh VP, Phó Chánh VP, Trưởng phòng — phòng bất kỳ): giao_viec ghi như nhập thay chính lãnh đạo đó (người giao = lãnh đạo chủ trì, chuyên viên
// là người nhập); chủ trì là phòng / Văn phòng vẫn phải ghi Thay mặt.
export const laGiaoThang = (me, thayMat = '') => me?.role_group === 'A3' && !thayMat;
export const laLanhDao = (a) => ['A1', 'A2'].includes(a?.role_group);
// Chuyên viên không thay mặt mà chủ trì là lãnh đạo → tài khoản lãnh đạo đó (người giao được ghi), không thì null. Dùng cho thông báo sau khi giao.
export const lanhDaoTuChuTri = (me, thayMat, ownerId, accounts) => (laGiaoThang(me, thayMat) ? accounts.find((a) => a.id === ownerId && !a.is_system && laLanhDao(a)) || null : null);
export function canBoOwner(accounts, me, nhuA0 = false, thayMat = '') {
  const ds = accounts.filter((a) => !a.is_system && a.role_group !== 'A0');
  if (me?.role_group === 'A0' || nhuA0) return ds.filter((a) => a.role_group === 'A1');
  if (laGiaoThang(me, thayMat)) return ds.filter((a) => a.role_group === 'A3' || laLanhDao(a));
  if (laQtkl(me) || a3ThayMat(me, thayMat) || me?.role_group === 'A1') return ds;
  if (me?.role_group === 'A2') return ds.filter((a) => (a.role_group === 'A3' && a.department === me.department) || a.id === me.id);
  return [];
}

// nhuA0 (v3.18): A3 giao thay mặt Thường trực → danh sách như Thường trực giao (lãnh đạo Văn phòng hoặc một phòng).
export function ownerOptionsHtml(dm, accounts, me, nhuA0 = false, thayMat = '') {
  const sapTen = (a, b) => (a.full_name || '').localeCompare(b.full_name || '', 'vi'); // tên trống (tài khoản tạm) không làm hỏng biểu mẫu
  const a0 = me?.role_group === 'A0' || nhuA0; const thang = laGiaoThang(me, thayMat);
  const laToi = (a) => a.id === me?.id;   // chính tôi: xếp đầu nhóm cán bộ, nhãn "(chính tôi)"
  const tatCa = canBoOwner(accounts, me, nhuA0, thayMat);
  const canBo = tatCa.filter((a) => !thang || !laLanhDao(a)).sort((a, b) => Number(laToi(b)) - Number(laToi(a)) || sapTen(a, b))
    .map((a) => opt(`tk:${a.id}`, `${a.full_name}${laToi(a) ? ' (chính tôi)' : ''} — ${tenPhong(a.department) || 'Lãnh đạo Văn phòng'}`));
  // v3.37: chuyên viên không thay mặt — nhóm "Lãnh đạo" riêng (lãnh đạo Văn phòng, Chánh VP trước; rồi Trưởng phòng), nhãn có chức danh.
  const lanhDao = !thang ? [] : tatCa.filter(laLanhDao)
    .sort((a, b) => a.role_group.localeCompare(b.role_group) || Number(Boolean(b.is_chief)) - Number(Boolean(a.is_chief)) || sapTen(a, b))
    .map((a) => opt(`tk:${a.id}`, `${a.full_name} — ${a.position_title || (a.role_group === 'A1' ? 'Lãnh đạo Văn phòng' : 'Trưởng phòng')}${a.role_group === 'A2' && a.department ? ` · ${tenPhong(a.department)}` : ''}`));
  const trongVp = a0 ? dm.donVi.filter((d) => d.trong_van_phong && d.phong).map((d) => opt(`dv:${d.ma}`, d.ten))
    : !thang && (laQtkl(me) || a3ThayMat(me, thayMat) || me?.role_group === 'A1') ? dm.donVi.filter((d) => d.trong_van_phong).map((d) => opt(`dv:${d.ma}`, d.ten)) : [];
  return opt('', a0 ? 'Chọn lãnh đạo Văn phòng hoặc phòng nhận việc' : thang ? 'Chọn chuyên viên hoặc lãnh đạo chủ trì theo dõi (hoặc chính tôi)' : 'Chọn phòng hoặc cán bộ chủ trì theo dõi')
    + nhomOpt(a0 ? 'Lãnh đạo Văn phòng' : thang ? 'Chuyên viên' : 'Cán bộ', canBo) + nhomOpt('Lãnh đạo', lanhDao) + nhomOpt(a0 ? 'Các phòng' : 'Văn phòng và các phòng', trongVp);
}

// Lãnh đạo được giao thay mặt (GĐ22): nhóm (v3.18 — "nhom:<mã>", cả nhóm được báo / duyệt) rồi A1/A2 đang hoạt động; giao_viec kiểm phạm vi với Owner.
export function thayMatOptionsHtml(accounts) {
  const nhom = NHOM_THAY_MAT.map(([ma, ten]) => opt(giaTriNhom(ma), `${ten} (cả nhóm)`));
  const nguoi = accounts.filter((a) => !a.is_system && ['A1', 'A2'].includes(a.role_group))
    .sort((a, b) => a.role_group.localeCompare(b.role_group) || (a.full_name || '').localeCompare(b.full_name || '', 'vi'))
    .map((a) => opt(a.id, `${a.full_name} — ${a.position_title || ''}${a.department ? ` · ${tenPhong(a.department)}` : ''}`));
  return nhomOpt('Nhóm lãnh đạo', nhom) + nhomOpt('Từng lãnh đạo', nguoi);
}
// "tk:<id>" → { owner_tai_khoan, owner_don_vi_ma (phòng của cán bộ, hoặc Văn phòng với lãnh đạo), capMacDinh };
// "dv:<mã>" → { owner_don_vi_ma, owner_tai_khoan: null, capMacDinh }.
export function parseOwner(value, dm, accounts) {
  if (!value) return { owner_don_vi_ma: null, owner_tai_khoan: null, capMacDinh: '' };
  const [kieu, ma] = value.split(':');
  if (kieu === 'tk') {
    const a = accounts.find((x) => x.id === ma);
    const phong = dm.donVi.find((d) => d.phong && d.phong === a?.department);
    const cap = a?.role_group === 'A3' ? 'TRUONG_PHONG' : a?.role_group === 'A2' ? 'PHO_CHANH_VAN_PHONG' : 'THUONG_TRUC';
    return { owner_tai_khoan: ma, owner_don_vi_ma: phong ? phong.ma : 'VAN_PHONG_TINH_UY', capMacDinh: cap };
  }
  const dv = dm.donVi.find((d) => d.ma === ma);
  return { owner_don_vi_ma: ma, owner_tai_khoan: null, capMacDinh: dv?.phong ? 'PHO_CHANH_VAN_PHONG' : 'THUONG_TRUC' };
}

// v3.31 (0128): người theo dõi nội bộ gửi kèm (không hiện) khi giao cho phòng / Văn phòng — giao_viec gửi tin "Giao việc" và tin theo độ khẩn tới
// người theo dõi được truyền vào (không đọc lại dòng đã ghi), nên truyền đúng người đại diện như CSDL sẽ ghi (daiDienDonVi = kl_dai_dien_chu_tri).
// "Văn phòng Tỉnh ủy" → Chánh VP chỉ khi người giao là Chánh VP (hoặc toàn quyền — hồ sơ hiệu dụng is_chief): giao_viec không nhận Chánh VP làm
// người theo dõi ngoài phạm vi của Phó Chánh VP / lãnh đạo được thay mặt (rà soát 23/10); khi thay mặt, Chánh VP đã nhận tin qua thay mặt.
// Giao cho cán bộ: không gửi (CSDL ghi theo chủ trì). me: state.user. Unit: giao-thang.test.mjs.
export function theoDoiTheoChuTri(value, dm, accounts, me) {
  const [kieu, ma] = (value || '').split(':');
  const dv = kieu === 'dv' ? dm.donVi.find((d) => d.ma === ma) : null;
  return dv && (dv.phong || me?.is_chief) ? daiDienDonVi(dv, accounts) : null;
}

export const LOAI_VAN_BAN = [['KL_BTV', 'Kết luận Hội nghị Ban Thường vụ'], ['TB_THUONG_TRUC', 'Thông báo của Thường trực Tỉnh ủy'],
  ['KL_BCH', 'Kết luận Ban Chấp hành Đảng bộ tỉnh'], ['NQ_BCH', 'Nghị quyết Ban Chấp hành Đảng bộ tỉnh'],   // 0087 (Đợt C2)
  ['NQ_TW', 'Nghị quyết Trung ương'], ['CONG_VAN', 'Công văn'], ['KHAC', 'Văn bản khác']];
export const LOAI_CO_HOI_NGHI = ['KL_BTV', 'KL_BCH', 'NQ_BCH'];   // ô "Số hội nghị" hiện (bắt buộc với KL_BTV — CHECK 0022)
export const tenLoaiVanBan = (ma) => LOAI_VAN_BAN.find(([m]) => m === ma)?.[1] || ma;
// Ngành/lĩnh vực bắt buộc với việc từ kết luận BTV / thông báo Thường trực (GV-2, phục vụ phân công PCVP).
export const canNganh = (loaiVanBan) => ['KL_BTV', 'TB_THUONG_TRUC'].includes(loaiVanBan);
