// Điều hành ngoại lệ (GĐ15, migration 0026; GĐ20 0033): đọc v_ngoai_le (có cột khau), luồng chỉ đạo, tin hệ thống. v3.36: bỏ số liệu tại ngày
// (kl_so_lieu_cac_moc — dải ô số của Cần xử lý đã bỏ; Tổng quan so với tuần trước theo bản chụp 0140).
// MỌI thao tác ghi đi qua hàm SECURITY DEFINER của 0026/0032 (chi_dao_gui / chi_dao_phan_hoi / chi_dao_dong / dat_cap_quyet_dinh /
// đánh dấu đã đọc) — frontend không INSERT/UPDATE thẳng bảng chi_dao hay direct_messages loại hệ thống; quyền thật nằm trong hàm.
import { supabase } from '../supabase.js';
import { laChiXem } from '../chi-xem.js';
import { COT_CHI_DAO, COT_CHI_DAO_TT, COT_DIEN_BIEN, taiTheoTrang } from './cot.js';

const loi = (r, viec) => { if (r.error) throw new Error(`${viec}: ${r.error.message}`); return r.data; };
const rpc = async (ham, thamSo) => loi(await supabase.rpc(ham, thamSo), 'không thực hiện được');

// Kết quả vừa nộp (Đợt D v3.20, 0090): minh chứng số hiệu nộp trong 7 ngày còn hợp lệ (nộp là hoàn thành) + minh chứng nộp trước v3.20 còn chờ
// (hop_le NULL); không lấy minh chứng chữ cũ (chu_cu) của việc chuyển đổi. RLS minh_chung theo phạm vi nhiệm vụ — khối Cần xử lý A1/A2.
export async function loadMinhChungCho() {
  const tu = new Date(Date.now() - 7 * 864e5).toISOString();
  return loi(await supabase.from('minh_chung').select('id, nhiem_vu_id, loai, so_hieu, ngay_van_ban, cap_nhan, trich_yeu, mo_ta_ket_qua, nop_boi, nop_luc, hop_le, tep_path, tep_ten')
    .eq('loai', 'so_hieu').or(`hop_le.is.null,and(hop_le.eq.true,nop_luc.gte.${tu})`).order('nop_luc', { ascending: false }), 'đọc kết quả vừa nộp') || [];
}

// Chỉ đạo đang chờ phản hồi trong phạm vi (mọi loại gốc, trừ PHAN_HOI) — A2 "chỉ đạo từ Văn phòng chờ phòng", A3 "chỉ đạo cần trả lời".
export async function loadChiDaoCho() {
  return loi(await supabase.from('chi_dao').select('id, nhiem_vu_id, loai, noi_dung, nguoi_gui, nguoi_nhan, han_phan_hoi, created_at, tra_loi_cho')
    .eq('trang_thai', 'CHO_PHAN_HOI').neq('loai', 'PHAN_HOI').order('created_at'), 'đọc chỉ đạo chờ phản hồi') || [];
}

// Chỉ đạo gốc (không tính phản hồi) gửi từ một ngày trong phạm vi (RLS) — khối "Chỉ đạo và phản hồi" của Tổng quan (v9); đọc theo trang.
export const loadChiDaoTu = (tu) => taiTheoTrang(() => supabase.from('chi_dao').select('id, nhiem_vu_id, loai, trang_thai, nguoi_gui, created_at, han_phan_hoi, phan_hoi_luc, tra_loi_cho')
  .neq('loai', 'PHAN_HOI').is('tra_loi_cho', null).gte('created_at', `${tu}T00:00:00+07:00`).order('created_at').order('id'), 'đọc chỉ đạo');

// Luồng chỉ đạo của một nhiệm vụ: mọi dòng chi_dao (gốc + phản hồi, theo thời gian) và tập id tôi đã đọc.
export async function loadChiDao(nhiemVuId) {
  const rows = loi(await supabase.from('chi_dao').select(COT_CHI_DAO).eq('nhiem_vu_id', nhiemVuId).order('created_at').order('id'), 'đọc chỉ đạo') || [];
  if (rows.length === 0) return { rows, daDoc: new Set() };
  const dd = loi(await supabase.from('chi_dao_da_doc').select('chi_dao_id').in('chi_dao_id', rows.map((c) => c.id)), 'đọc trạng thái đã đọc') || [];
  return { rows, daDoc: new Set(dd.map((x) => x.chi_dao_id)) };
}

// p: { nhiem_vu_id, loai, noi_dung, han_phan_hoi?, han_moi? (GIA_HAN), chu_tri_moi (GIAO_LAI, 0045: đổi chủ trì theo dõi; v3.31 không gửi người theo dõi — trigger 0128 ghi theo chủ trì), tra_loi_cho? } → id chỉ đạo.
export const chiDaoGui = (p) => rpc('chi_dao_gui', { p });
// p: { chi_dao_id (gốc hoặc một phản hồi), noi_dung } → id phản hồi.
export const chiDaoPhanHoi = (p) => rpc('chi_dao_phan_hoi', { p });
export const chiDaoDong = (id) => rpc('chi_dao_dong', { p_id: id });
// Ghi "đã đọc" cho mọi dòng của luồng (gọi khi mở ngăn chi tiết); lỗi không chặn màn hình.
// v3.38 (0144): tài khoản chỉ xem không gửi các lệnh "đã đọc" (cơ sở dữ liệu từ chối mọi lệnh ghi của tài khoản này).
export const chiDaoDanhDauDoc = (nhiemVuId) => (laChiXem() ? Promise.resolve({ data: null, error: null }) : supabase.rpc('chi_dao_danh_dau_doc', { p_nhiem_vu: nhiemVuId }));
// Cấp cần quyết định điền tại chỗ (CN-5.2(4)); '' = bỏ trống.
export const datCapQuyetDinh = (id, cap) => rpc('dat_cap_quyet_dinh', { p_id: id, p_cap: cap || null });

// Tin hệ thống của tôi (chuông), mới nhất trước.
// RLS cho đọc tin mình gửi lẫn tin mình nhận. nguoiNhan (chuông): chỉ tin gửi TỚI người đó — tin hệ thống mỗi người nhận một dòng, người thao tác
// (người gửi) không thấy các dòng báo người khác trong chuông của mình (v3.29, kiểm tay staging 22/10/2026). Hội thoại của việc đọc cả hai chiều.
// muc (0142): 'XU_LY' (cần đồng chí xử lý) | 'BIET' (để biết) — mỗi thẻ của chuông đọc riêng để thẻ ít tin không bị thẻ nhiều tin đẩy khỏi giới hạn.
export async function loadTinHeThong(gioiHan = 60, { nguoiNhan = null, muc = null } = {}) {
  let q = supabase.from('direct_messages').select('id, sender_id, receiver_id, content, is_read, created_at, nhiem_vu_id, nvq_nhiem_vu_id, muc_tin')
    .eq('loai', 'he_thong');   // v3.35: tin nhiệm vụ quý (0133); v3.36: mức tin (0142)
  if (nguoiNhan) q = q.eq('receiver_id', nguoiNhan);
  if (muc) q = q.eq('muc_tin', muc);
  return loi(await q.order('created_at', { ascending: false }).limit(gioiHan), 'đọc thông báo') || [];
}
export const tinHeThongDaDoc = (nhiemVuId = null) => (laChiXem() ? Promise.resolve(null) : rpc('tin_he_thong_da_doc', { p_nhiem_vu: nhiemVuId }));
export const tinHeThongDocHet = (muc) => (laChiXem() ? Promise.resolve(null) : rpc('tin_he_thong_doc_het', { p_muc: muc }));   // "Đánh dấu đã đọc" của một thẻ (0142)

// Từ chối nhận việc (0034): đề nghị (Owner/người theo dõi chưa xác nhận nhận việc) và duyệt (chỉ cấp duyệt). Lý do chỉ đọc được qua RLS tu_choi.
export const deNghiTuChoi = (nhiemVuId, lyDo) => rpc('de_nghi_tu_choi', { p_nhiem_vu: nhiemVuId, p_ly_do: lyDo });
export const duyetTuChoi = (id, dongY, yKien) => rpc('duyet_tu_choi', { p_id: id, p_dong_y: dongY, p_y_kien: yKien || null });
// GĐ22 (0036/0037): "Đã nhận" chỉ đạo Hỏa tốc (chỉ người nhận); số chưa xử lý cho huy hiệu; dòng thời gian một việc (v_dien_bien, mới nhất trước).
export const xacNhanDaNhanChiDao = (id) => rpc('xac_nhan_da_nhan_chi_dao', { p_id: id });
export const loadSoChuaXuLy = () => rpc('kl_so_chua_xu_ly', {});
export async function loadDienBien(nhiemVuId) {
  return loi(await supabase.from('v_dien_bien').select(COT_DIEN_BIEN).eq('nhiem_vu_id', nhiemVuId), 'đọc diễn biến') || [];
}

// Nhãn loại chỉ đạo (cùng bảng với chi_dao_ten_loai trong 0026).
export const TEN_LOAI_CHI_DAO = {
  DON_DOC: 'Đôn đốc', GIA_HAN: 'Gia hạn', GIAO_LAI: 'Giao lại', YEU_CAU_MINH_CHUNG: 'Yêu cầu minh chứng',
  KIEM_TRA_SO_LIEU: 'Kiểm tra số liệu', Y_KIEN: 'Ý kiến', PHAN_HOI: 'Phản hồi', CHI_DAO_TT: 'Chỉ đạo Thường trực',
};
export const TEN_TRANG_THAI_CHI_DAO = { CHO_PHAN_HOI: 'Chờ phản hồi', DA_PHAN_HOI: 'Đã phản hồi', DA_DONG: 'Đã đóng' };
// Chỉ đạo Thường trực (GĐ19, 0032 v_chi_dao_tt, RLS lọc phạm vi): A1 lọc dòng mình là người nhận, A0 dòng mình gửi.
export async function loadChiDaoTT() {
  return loi(await supabase.from('v_chi_dao_tt').select(COT_CHI_DAO_TT), 'đọc chỉ đạo Thường trực') || [];
}
