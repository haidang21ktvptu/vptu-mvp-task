// Đọc và ghi giấy phép (v3.40, migration 0148): bảng giay_phep chỉ quản trị hệ thống đọc; mọi thay đổi qua hàm gp_* (lý do bắt buộc, ghi nhật ký hệ thống).
import { supabase } from './supabase.js';

const loi = (r, viec) => { if (r.error) throw new Error(`${viec}: ${r.error.message}`); return r.data; };
const rpc = async (ham, thamSo, viec) => loi(await supabase.rpc(ham, thamSo), viec);
const COT = 'id, ma, ten_don_vi, ghi_chu, het_han, bi_khoa, ly_do_khoa, ma_cai_dat, kich_hoat_luc, thong_tin_cai, kiem_cuoi_luc, so_lan_kiem, tao_luc';

export const dsGiayPhep = async () => loi(await supabase.from('giay_phep').select(COT).order('tao_luc', { ascending: false }), 'Không đọc được danh sách giấy phép') || [];
export const capGiayPhep = (ten, hetHan, ghiChu) => rpc('gp_cap', { p_ten_don_vi: ten, p_het_han: hetHan || null, p_ghi_chu: ghiChu || '' }, 'Không cấp được giấy phép');
export const khoaGiayPhep = (id, lyDo) => rpc('gp_khoa', { p_id: id, p_ly_do: lyDo }, 'Không khoá được giấy phép');
export const moGiayPhep = (id, lyDo) => rpc('gp_mo', { p_id: id, p_ly_do: lyDo }, 'Không mở khoá được giấy phép');
export const giaHanGiayPhep = (id, hetHan, lyDo) => rpc('gp_gia_han', { p_id: id, p_het_han: hetHan || null, p_ly_do: lyDo }, 'Không gia hạn được giấy phép');
export const datLaiGiayPhep = (id, lyDo) => rpc('gp_dat_lai', { p_id: id, p_ly_do: lyDo }, 'Không đặt lại được giấy phép');
