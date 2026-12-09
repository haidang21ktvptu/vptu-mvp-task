// Bảng menu theo vai (mockup v7 "Menu theo từng vai trò"): mục đầu là hộp thư việc của chính người đó; mọi hành động làm ngay trên
// dòng; menu còn lại để tra cứu và cấu hình. Trên điện thoại mỗi vai có thanh dưới 3 mục (duoi: true), mục còn lại vào "Khác".
// nhom: nhóm trên menu dọc (v3.36: Điều hành / Nhiệm vụ / Nhiệm vụ quý BTV / Quản trị — CAU-HOI V-1; nav.js vẽ tiêu đề nhóm thu gọn được). id giữ tên cũ ở những mục e2e đã dùng (navKl, navQuanTri); action là tên hành động đã đăng ký (lib/actions.js).
// GĐ22: mục đầu của mọi vai có huy hiệu số chưa xử lý (dhBadge, features/huy-hieu.js); A0 có "Giao việc" (biểu mẫu chung, bản rút gọn).
// v9: A0/A1/A2 mở đầu bằng "Tổng quan" (shared/tong-quan); màn hình điều hành đổi tên "Cần xử lý" (id navDieuHanh giữ nguyên cho e2e).
// Đợt E v3.18 (0085): mọi chuyên viên có "Giao việc" (giao thẳng cho chuyên viên, không thay mặt). Đợt D v3.20 (0090): bỏ màn "Cần nghiệm thu" —
// nộp minh chứng hợp lệ là hoàn thành; xem / đánh giá / trả lại (không bắt buộc) ở ngăn chi tiết và khối "Kết quả nộp trong 7 ngày" của Cần xử lý.
// Đợt C1 v3.19 (0086): cấu hình pham_vi_chuyen_vien = 2 → chuyên viên có thêm "Tổng quan phòng" và "Nhiệm vụ của phòng" (chỉ xem; xemPhong).
// v3.22.1 (chủ dự án 13/10/2026): Trưởng phòng, chuyên viên có "Theo văn bản" — cây chỉ gồm việc trong phạm vi RLS của người xem (không đổi quyền);
// không lên thanh dưới điện thoại (vào "Khác").
// v3.23 (chủ dự án 13/10/2026): bỏ mục Nhắn tin ở mọi vai (thông báo hệ thống vẫn ở chuông); cấu hình xem toàn bộ (0103) → chuyên viên có
// "Tổng quan" (chung toàn Văn phòng) và "Toàn bộ nhiệm vụ" (danh sách Toàn Văn phòng, chỉ xem việc ngoài phạm vi); Trưởng phòng: "Tổng quan".
// v3.33 (chủ dự án 27/10/2026 — CAU-HOI S-4): Trưởng phòng có "Báo cáo" (phòng mình; xem toàn bộ → toàn Văn phòng); chuyên viên có "Báo cáo" khi đã có
// Tổng quan (xem toàn bộ / xem cả phòng). Xem toàn bộ: Trưởng phòng "Nhiệm vụ" (thay "Nhiệm vụ của phòng"), lãnh đạo / Trưởng phòng "Cán bộ".
export const MENU = {
  A0: [
    { id: 'navTongQuan', label: 'Tổng quan', ngan: 'Tổng quan', action: 'openTongQuan', section: 'viewTongQuan', duoi: true, nhom: 'Điều hành' },
    { id: 'navDieuHanh', label: 'Cần xử lý', ngan: 'Cần xử lý', action: 'openDieuHanh', section: 'viewDieuHanh', duoi: true, badgeId: 'dhBadge', nhom: 'Điều hành' },
    { id: 'navGiaoViec', label: 'Giao việc', ngan: 'Giao việc', action: 'openGiaoViec', section: 'viewGiaoViec', nhom: 'Điều hành' },
    { id: 'navChiDaoDaGui', label: 'Chỉ đạo đã gửi', ngan: 'Chỉ đạo', action: 'openChiDaoDaGui', section: 'viewChiDaoDaGui', duoi: true, nhom: 'Điều hành' },
    { id: 'navKl', label: 'Toàn bộ nhiệm vụ', ngan: 'Tra cứu', action: 'openKl', section: 'viewKl', nhom: 'Nhiệm vụ' },
    { id: 'navTheoVanBan', label: 'Theo văn bản', ngan: 'Văn bản', action: 'openTheoVanBan', section: 'viewTheoVanBan', nhom: 'Nhiệm vụ' },
    { id: 'navCanBo', label: 'Cán bộ', ngan: 'Cán bộ', action: 'openCanBo', section: 'viewCanBo', nhom: 'Nhiệm vụ' },
  ],
  A1: [
    { id: 'navTongQuan', label: 'Tổng quan', ngan: 'Tổng quan', action: 'openTongQuan', section: 'viewTongQuan', duoi: true, nhom: 'Điều hành' },
    { id: 'navDieuHanh', label: 'Cần xử lý', ngan: 'Cần xử lý', action: 'openDieuHanh', section: 'viewDieuHanh', duoi: true, badgeId: 'dhBadge', nhom: 'Điều hành' },
    { id: 'navGiaoViec', label: 'Giao việc', ngan: 'Giao việc', action: 'openGiaoViec', section: 'viewGiaoViec', nhom: 'Điều hành' },
    { id: 'navKl', label: 'Nhiệm vụ', ngan: 'Nhiệm vụ', action: 'openKl', section: 'viewKl', duoi: true, nhom: 'Nhiệm vụ' },
    { id: 'navTheoVanBan', label: 'Theo văn bản', ngan: 'Văn bản', action: 'openTheoVanBan', section: 'viewTheoVanBan', nhom: 'Nhiệm vụ' },
    { id: 'navCanBo', label: 'Cán bộ thuộc quyền', ngan: 'Cán bộ', action: 'openCanBo', section: 'viewCanBo', nhom: 'Nhiệm vụ' },
    { id: 'navBaoCao', label: 'Báo cáo', ngan: 'Báo cáo', action: 'openBaoCao', section: 'viewBaoCao', nhom: 'Nhiệm vụ' },
  ],
  A2: [
    { id: 'navTongQuan', label: 'Tổng quan phòng', ngan: 'Tổng quan', action: 'openTongQuan', section: 'viewTongQuan', duoi: true, nhom: 'Điều hành' },
    { id: 'navDieuHanh', label: 'Cần xử lý', ngan: 'Cần xử lý', action: 'openDieuHanh', section: 'viewDieuHanh', duoi: true, badgeId: 'dhBadge', nhom: 'Điều hành' },
    { id: 'navGiaoViec', label: 'Giao việc trong phòng', ngan: 'Giao việc', action: 'openGiaoViec', section: 'viewGiaoViec', nhom: 'Điều hành' },
    { id: 'navKl', label: 'Nhiệm vụ của phòng', ngan: 'Nhiệm vụ', action: 'openKl', section: 'viewKl', duoi: true, nhom: 'Nhiệm vụ' },
    { id: 'navTheoVanBan', label: 'Theo văn bản', ngan: 'Văn bản', action: 'openTheoVanBan', section: 'viewTheoVanBan', nhom: 'Nhiệm vụ' },   // v3.22.1
    { id: 'navCanBo', label: 'Cán bộ trong phòng', ngan: 'Cán bộ', action: 'openCanBo', section: 'viewCanBo', nhom: 'Nhiệm vụ' },
    { id: 'navBaoCao', label: 'Báo cáo', ngan: 'Báo cáo', action: 'openBaoCao', section: 'viewBaoCao', nhom: 'Nhiệm vụ' },   // v3.33
  ],
  A3: [
    { id: 'navDieuHanh', label: 'Việc của tôi', ngan: 'Việc của tôi', action: 'openDieuHanh', section: 'viewDieuHanh', duoi: true, badgeId: 'dhBadge', nhom: 'Điều hành' },
    { id: 'navGiaoViec', label: 'Giao việc', ngan: 'Giao việc', action: 'openGiaoViec', section: 'viewGiaoViec', duoi: true, nhom: 'Điều hành' },
    { id: 'navDaGiao', label: 'Việc tôi đã giao', ngan: 'Đã giao', action: 'openDaGiao', section: 'viewKl', duoi: true, nhom: 'Nhiệm vụ' },   // v3.31 (0128)
    { id: 'navTheoVanBan', label: 'Theo văn bản', ngan: 'Văn bản', action: 'openTheoVanBan', section: 'viewTheoVanBan', nhom: 'Nhiệm vụ' },   // v3.22.1
  ],
};

// Mục dùng chung mọi vai: Quản trị chỉ khi có cờ. (Nhắn tin 1-1 bỏ ở v3.23 — tin cũ giữ trong cơ sở dữ liệu.)
export const QUAN_TRI_NAV = { id: 'navQuanTri', label: 'Quản trị', ngan: 'Quản trị', action: 'openQuanTri', section: 'viewQuanTri', nhom: 'Quản trị' };
// Thư ký Thường trực (0047, cờ thu_ky_thuong_truc, mọi vai trừ A0): đóng chỉ đạo Thường trực thay mặt.
export const THU_KY_TT_NAV = { id: 'navChiDaoTTThuKy', label: 'Chỉ đạo Thường trực', ngan: 'Chỉ đạo TT', action: 'openChiDaoTTThuKy', section: 'viewChiDaoTTThuKy', nhom: 'Nhiệm vụ' };
// v9 đợt 2: quản trị hệ thống không giữ quyền giao việc vẫn nhập Excel (thẻ trong màn Giao việc); vai đã có Giao việc dùng thẻ ở đó.
export const NHAP_EXCEL_NAV = { id: 'navNhapExcel', label: 'Nhập từ Excel', ngan: 'Nhập Excel', action: 'openNhapExcel', section: 'viewGiaoViec', nhom: 'Điều hành' };

// Chuyên viên giữ quan_tri_kl (cờ cũ — 0096 thu hết, không cấp lại; giữ cho kiểm thử dùng cờ tạm) có thêm Nhiệm vụ toàn phạm vi.
const QTKL_A3 = [{ ...MENU.A1[3], label: 'Toàn bộ nhiệm vụ' }];
// 0086: chuyên viên xem cả phòng — Tổng quan phòng (đầu menu, như các vai lãnh đạo) và Nhiệm vụ của phòng (danh sách, chip Việc của tôi / Cả phòng).
// Không lên thanh dưới điện thoại (duoi: false) — thanh của chuyên viên giữ Việc của tôi / Giao việc / Theo dõi.
const PHONG_A3 = { tongQuan: { ...MENU.A2[0], label: 'Tổng quan phòng', duoi: false }, nhiemVu: { ...MENU.A2[3], label: 'Nhiệm vụ của phòng', duoi: false, action: 'openKlPhong' } };
// 0103: cấu hình xem toàn bộ — Tổng quan chung, Toàn bộ nhiệm vụ (chuyên viên chưa có mục Nhiệm vụ nào khác).
const TOAN_BO_A3 = { tongQuan: { ...MENU.A1[0], duoi: false }, nhiemVu: { ...MENU.A1[3], label: 'Toàn bộ nhiệm vụ', duoi: false, action: 'openKlToanBo' } };
const BAO_CAO = MENU.A1.find((m) => m.id === 'navBaoCao');   // v3.33: chuyên viên có Tổng quan thì có Báo cáo (cuối nhóm Nhiệm vụ)
// v3.33: xem toàn bộ → tên mục không còn giới hạn "của phòng" / "thuộc quyền" (màn mở mặc định Toàn Văn phòng).
const TEN_TOAN_BO = { navTongQuan: 'Tổng quan', navCanBo: 'Cán bộ', navKl: 'Nhiệm vụ' };

// v3.35 (chủ dự án 13/11/2026): phân hệ Nhiệm vụ quý của Ban Thường vụ — nhóm riêng, tách hẳn khỏi nhiệm vụ theo kết luận / văn bản giao việc. Mọi cán bộ
// xem toàn bộ (Tổng quan quý, Danh mục, Báo cáo); "Cập nhật tuần" cho cán bộ Văn phòng (Thường trực không cập nhật); "Quản lý danh mục quý" cho đầu mối
// tổng hợp / Chánh Văn phòng / người chỉ định đầu mối (nvq_quyen_cua_toi). Không lên thanh dưới điện thoại (vào "Khác"). nvq không truyền → không có nhóm.
export const NVQ_NAV = [
  { id: 'navNqTongQuan', label: 'Tổng quan quý', ngan: 'Tổng quan quý', action: 'openNqTongQuan', section: 'viewNvq', nhom: 'Nhiệm vụ quý BTV' },
  { id: 'navNqDanhMuc', label: 'Danh mục nhiệm vụ quý', ngan: 'Danh mục quý', action: 'openNqDanhMuc', section: 'viewNvq', nhom: 'Nhiệm vụ quý BTV' },
  { id: 'navNqCapNhat', label: 'Cập nhật tuần', ngan: 'Cập nhật tuần', action: 'openNqCapNhat', section: 'viewNvq', nhom: 'Nhiệm vụ quý BTV' },
  { id: 'navNqBaoCao', label: 'Báo cáo quý', ngan: 'Báo cáo quý', action: 'openNqBaoCao', section: 'viewNvq', nhom: 'Nhiệm vụ quý BTV' },
  { id: 'navNqQuanLy', label: 'Quản lý danh mục quý', ngan: 'Quản lý quý', action: 'openNqQuanLy', section: 'viewNvq', nhom: 'Nhiệm vụ quý BTV' },
];
export function menuNvq(user, { quanLy = false, phanQuyen = false } = {}) {
  if (user?.chi_xem) return NVQ_NAV.filter((it) => !['navNqCapNhat', 'navNqQuanLy'].includes(it.id));   // v3.38 (0144): chỉ các màn xem
  return NVQ_NAV.filter((it) => (it.id === 'navNqCapNhat' ? user?.role_group !== 'A0' : it.id === 'navNqQuanLy' ? quanLy || phanQuyen : true));
}

// v3.38 (migration 0144 — CAU-HOI X-2): tài khoản chỉ xem — bốn màn xem toàn Văn phòng (ba mục đầu lên thanh dưới điện thoại) và các màn xem của
// Nhiệm vụ quý. Không có Việc của tôi, Giao việc, Việc tôi đã giao, Quản trị.
const CHI_XEM = [{ ...MENU.A1[0], duoi: true }, { ...TOAN_BO_A3.nhiemVu, ngan: 'Nhiệm vụ', duoi: true }, { ...MENU.A3[3], duoi: true }, BAO_CAO];
// v3.39 (CAU-HOI X-7): khách của cổng thông tin — Trợ giúp là một mục của thanh menu (cuối thanh, không thuộc nhóm nào); điện thoại vào "Khác".
export const TRO_GIUP_NAV = { id: 'navTroGiup', label: 'Trợ giúp', ngan: 'Trợ giúp', action: 'openTroGiup', section: 'viewTroGiup', nhom: '' };

export function menuCuaVai(user, { xemPhong = false, xemToanBo = false, nvq = null } = {}) {
  if (user?.chi_xem) return [...CHI_XEM, ...(nvq ? menuNvq(user, nvq) : []), ...(user.khach ? [TRO_GIUP_NAV] : [])];
  const a3 = user?.role_group === 'A3';
  const doiTen = (it) => (xemToanBo && TEN_TOAN_BO[it.id] && !(user?.role_group === 'A0' && it.id === 'navKl') ? { ...it, label: TEN_TOAN_BO[it.id] } : it);
  const vai = (MENU[user?.role_group] || []).map(doiTen);
  const tongQuanA3 = a3 && xemToanBo ? [TOAN_BO_A3.tongQuan] : a3 && xemPhong ? [PHONG_A3.tongQuan] : [];
  const phongA3 = xemToanBo ? { ...PHONG_A3.nhiemVu, label: 'Toàn bộ nhiệm vụ' } : PHONG_A3.nhiemVu;   // v3.33: cả hai cấu hình → mở Toàn Văn phòng, giữ nút Việc của tôi / Cả phòng
  const nhiemVuA3 = !a3 ? [] : user?.quan_tri_kl ? QTKL_A3 : xemPhong ? [phongA3] : xemToanBo ? [TOAN_BO_A3.nhiemVu] : [];
  const goc = [...tongQuanA3, ...vai, ...nhiemVuA3, ...(tongQuanA3.length ? [BAO_CAO] : [])];   // 0096: không còn ngoại lệ quản trị KL
  const thuKy = user?.thu_ky_thuong_truc && user?.role_group !== 'A0' ? [THU_KY_TT_NAV] : [];
  const quanTri = user?.quan_tri_he_thong || user?.quan_tri_kl ? [QUAN_TRI_NAV] : [];
  if (user?.quan_tri_he_thong && user.role_group !== 'A0' && !goc.some((it) => it.id === 'navGiaoViec')) goc.push(NHAP_EXCEL_NAV);
  return [...goc, ...thuKy, ...(nvq ? menuNvq(user, nvq) : []), ...quanTri];
}
