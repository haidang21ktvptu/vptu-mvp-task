// v3.29 (0123–0126, chủ dự án quyết 22/10/2026 — CAU-HOI O-4…O-6): quyền mới trên nhiệm vụ — chỉ để ẩn / hiện nút cho đúng; hàm DB là chốt.
// - Chủ trì theo dõi (tài khoản chủ trì; việc giao cho phòng / đơn vị: người theo dõi) điều chỉnh hạn (dieu_chinh_han) — v3.34 (0131): kể cả khi
//   việc đã quá hạn (lịch sử, Diễn biến, tin báo ghi như cũ).
// - Thư ký Thường trực: mọi việc chưa hoàn thành, kể cả ngoài phạm vi cũ (v_nhiem_vu.trong_pham_vi = false) — cập nhật, nộp minh chứng, ghi
//   vướng mắc, sửa thông tin giao, điều chỉnh hạn, đổi chủ trì; v3.43 (0153): giao tiếp xuống. Không: chỉ đạo, trả lại / đánh giá minh chứng, đóng nhiệm vụ.
// - Tài khoản toàn quyền (0100): sửa toàn bộ thông tin, mở lại việc đã hoàn thành, sửa văn bản giao, sửa / gỡ minh chứng, đổi chủ trì, điều chỉnh hạn.
// - v3.32 (0130): chủ trì theo dõi sửa minh chứng đã nộp của việc mình (chưa bị trả lại), kể cả thay tệp; không gỡ.
// Thuần: không DOM, không Supabase (unit test frontend/tests/quyen-them.test.mjs).
import { laToanQuyen } from '../toan-quyen.js';
import { chiXem } from './pham-vi.js';

export const laThuKyTT = (u) => Boolean(u?.thu_ky_thuong_truc) && u.role_group !== 'A0' && !u.bi_khoa && !u.is_system;
export const daXong = (r) => r?.tien_do_ma === 'HOAN_THANH';
export const chuTriTheoDoi = (r) => r?.owner_tai_khoan || r?.nguoi_theo_doi || null;   // người chịu trách nhiệm của việc
export const thuKyGhi = (r, u) => Boolean(r) && laThuKyTT(u) && !daXong(r);
// Việc "chỉ xem" với người này (thay chiXem ở các vị từ ẩn / hiện nút ghi): ngoài phạm vi xử lý (0103) mà không phải thư ký ghi được (0124).
export const chiXemVoi = (r, u) => chiXem(r) && !thuKyGhi(r, u);

// Điều chỉnh hạn → 'duoc' | '' (không có). v3.34 (0131 — CAU-HOI T-2): chủ trì điều chỉnh cả khi việc đã quá hạn (bỏ 'qua-han' và tham số hôm nay).
export function cheDoDieuChinhHan(r, u) {
  if (!r?.han_xu_ly || !u) return '';
  if (laToanQuyen(u)) return 'duoc';
  if (daXong(r)) return '';
  if (laThuKyTT(u)) return 'duoc';
  return chuTriTheoDoi(r) === u.id ? 'duoc' : '';
}
export const duocDoiChuTri = (r, u) => Boolean(r) && (laToanQuyen(u) || thuKyGhi(r, u));
// Giao tiếp xuống (v3.43 — 0153, CAU-HOI AA-1): việc chưa hoàn thành; người giao là chủ trì theo dõi của việc đó (cán bộ chủ trì, hoặc người đại diện
// của phòng / Văn phòng — nguoi_theo_doi nội bộ 0128), thư ký Thường trực hoặc tài khoản toàn quyền; vai được giao việc (Thường trực không giao tiếp
// xuống). Người nhận việc con vẫn theo quy tắc giao việc của vai người giao. Hàm giao_viec là chốt (kl_duoc_giao_tiep_xuong).
export const duocGiaoTiepXuong = (r, u) => Boolean(r && u) && !daXong(r) && (['A1', 'A2', 'A3'].includes(u.role_group) || Boolean(u.quan_tri_kl))
  && (r.owner_tai_khoan === u.id || r.nguoi_theo_doi === u.id || laToanQuyen(u) || laThuKyTT(u));
export const duocSuaToanBo = (r, u) => Boolean(r) && laToanQuyen(u);
export const duocMoLai = (r, u) => laToanQuyen(u) && daXong(r);
export const duocSuaVanBan = (r, u) => Boolean(r?.van_ban_id) && laToanQuyen(u);
// Minh chứng đã nộp (v3.32 — 0130, CAU-HOI R-1…R-3): sửa (mọi ô, thay tệp) — tài khoản quản trị, hoặc chủ trì theo dõi khi minh chứng chưa bị trả
// lại (mọi lúc, kể cả việc đã hoàn thành / đã đánh giá); gỡ — chỉ tài khoản quản trị. m: dòng minh chứng (hop_le false = bị trả lại).
export const duocSuaMinhChung = (u, r, m) => Boolean(u) && (laToanQuyen(u) || (Boolean(r) && chuTriTheoDoi(r) === u.id && m?.hop_le !== false));
export const duocGoMinhChung = (u) => laToanQuyen(u);
// v3.37 (0143, CAU-HOI W-1): chuyên viên nhập việc cho lãnh đạo tự chủ trì (người giao = chủ trì: giao_thay_mat_cho = owner_tai_khoan) chỉ là người
// nhập — không trả lại / đánh giá minh chứng của lãnh đạo (kl_duoc_xem_lai_minh_chung). Tài khoản quản trị (toàn quyền) không thuộc quy tắc này.
export const nguoiNhapChoLanhDao = (r, u) => Boolean(r?.giao_thay_mat_cho && u) && r.giao_thay_mat_cho === r.owner_tai_khoan && r.tao_boi === u.id
  && r.tao_boi !== r.giao_thay_mat_cho && !laToanQuyen(u);
// Lần gia hạn tiếp theo nếu lùi hạn (đúng như hàm DB: lùi = so_lan_gia_han + 1, rút ngắn không cộng). → chữ ghi chú dưới ô hạn mới. homNay: hạn mới
// không trước hôm nay (trừ tài khoản toàn quyền — choQuaKhu, đính chính).
export function ghiChuHanMoi(r, hanMoi, { homNay = '', choQuaKhu = false } = {}) {
  if (!hanMoi) return '';
  if (hanMoi === r?.han_xu_ly) return 'Hạn mới trùng hạn hiện tại.';
  if (r?.ngay_ban_hanh && hanMoi < r.ngay_ban_hanh) return 'Hạn mới không được trước ngày ban hành văn bản.';
  if (!choQuaKhu && homNay && hanMoi < homNay) return 'Hạn mới không được trước hôm nay.';
  if (!r?.han_xu_ly) return '';
  return hanMoi > r.han_xu_ly ? `Lùi hạn: tính là gia hạn lần ${(r.so_lan_gia_han || 0) + 1}.` : 'Rút ngắn hạn: không tính lần gia hạn.';
}
