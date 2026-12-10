// Tổng hợp nhiệm vụ theo loại văn bản (v3.41): đọc thêm dữ liệu cho tệp — minh chứng của việc đã hoàn thành (kết quả) và diễn biến điều chỉnh hạn của việc
// chưa hoàn thành (lý do gia hạn, hạn ban đầu). Chỉ đọc; RLS giới hạn theo người xem như trên màn hình. Đọc theo nhóm 80 việc (địa chỉ truy vấn không quá
// dài) và theo trang (đủ dòng, không phụ thuộc giới hạn số dòng của máy chủ).
import { supabase } from '../../supabase.js';
import { taiTheoTrang } from '../cot.js';

const CO_NHOM = 80; const CUNG_LUC = 4;   // mỗi lượt gửi tối đa 4 nhóm cùng lúc
async function theoNhom(ids, taoTruyVan, viec) {
  const nhom = []; const ra = [];
  for (let i = 0; i < ids.length; i += CO_NHOM) nhom.push(ids.slice(i, i + CO_NHOM));
  for (let i = 0; i < nhom.length; i += CUNG_LUC) ra.push(...(await Promise.all(nhom.slice(i, i + CUNG_LUC).map((n) => taiTheoTrang(() => taoTruyVan(n), viec)))).flat());
  return ra;
}
export const napMinhChung = (ids) => theoNhom(ids, (nhom) => supabase.from('minh_chung')
  .select('id, nhiem_vu_id, loai, so_hieu, ngay_van_ban, trich_yeu, mo_ta_ket_qua, noi_dung_chu, hop_le, nop_luc').in('nhiem_vu_id', nhom).order('nop_luc').order('id'), 'đọc minh chứng');
export const napDieuChinhHan = (ids) => theoNhom(ids, (nhom) => supabase.from('v_dien_bien')
  .select('id, nhiem_vu_id, luc, loai, noi_dung').in('nhiem_vu_id', nhom).eq('loai', 'dieu_chinh_han').order('luc').order('id'), 'đọc diễn biến điều chỉnh hạn');
