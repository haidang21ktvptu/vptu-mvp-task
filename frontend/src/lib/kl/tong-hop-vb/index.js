// Tổng hợp nhiệm vụ theo loại văn bản (v3.41 — chủ dự án yêu cầu 10/12/2026): ghép các trang tính thành tệp .xlsx. Trang: Tổng hợp | Chưa hoàn thành |
// Đã hoàn thành (v3.42: đúng hạn, chậm theo hạn ban đầu) | một trang danh sách cho mỗi nhóm văn bản | Theo cơ quan trình. Thuần (không DOM, không mạng):
// trả tên tệp và mảng byte; nơi gọi tự tải xuống. Lựa chọn chamTheoHanGoc (v3.42): nhiệm vụ đã gia hạn mà đã qua hạn ban đầu tính là chậm tiến độ.
import { taoXlsxKieu } from '../../xlsx-kieu.js';
import { chuanBi, dem, demXong, dmy, tinhTrangDong } from './chuan-bi.js';
import { trangDanhSach, trangChuaXong } from './trang-danh-sach.js';
import { trangDaXong } from './trang-da-xong.js';
import { trangTongHop, trangCoQuan } from './trang-tong-hop.js';

// Lọc dòng v_nhiem_vu theo loại văn bản và khoảng ngày ban hành ('YYYY-MM-DD'; tu rỗng = từ đầu dữ liệu).
export const locTheoLoai = (rows, { loai, tu, den }) => rows.filter((r) => r.van_ban_loai === loai && (!tu || (r.ngay_ban_hanh || '') >= tu) && (!den || (r.ngay_ban_hanh || '') <= den));
export const khoangChu = (tu, den) => `${tu ? `từ ngày ${dmy(tu)} ` : ''}đến ngày ${dmy(den)}`;
export const tenTep = (loai, homNay) => `tong-hop-nhiem-vu-${String(loai).toLowerCase().replace(/_/g, '-')}-den-${dmy(homNay).replace(/\//g, '-')}.xlsx`;
// Số đếm xem trước ở hộp xuất: { vanBan, tong, xong, chua, cham, chamGoc }. lc: { homNay, chamTheoHanGoc } — cùng cách tính với tệp (tinhTrangDong).
export function demXemTruoc(rows, lc = {}) {
  const tt = rows.map((r) => tinhTrangDong(r, lc)); const d = dem(tt);
  return { ...d, chamGoc: tt.filter((x) => x.chamGoc).length, vanBan: new Set(rows.map((r) => r.van_ban_id)).size };
}

// p: { rows (đã lọc), minhChung, dienBien, loai, tenLoai, tu, den, homNay, gioPhut ("08 giờ 06 phút"), tenDonVi, phamVi, chamTheoHanGoc } → { ten, bytes, so (dem), soXong (demXong), trang }.
export function taoTongHopVanBan(p) {
  const sl = chuanBi(p); const tc = { ...p, khoang: khoangChu(p.tu, p.den), nhieuNhom: sl.nhom.length > 1 };
  const viTri = new Map();
  const danhSach = sl.nhom.map((g) => trangDanhSach(g, tc, viTri));
  const trang = [trangTongHop(sl, tc, viTri), trangChuaXong(sl.ds, tc, viTri), trangDaXong(sl.ds, tc, viTri), ...danhSach, trangCoQuan(sl.ds, tc)];
  return { ten: tenTep(p.loai, p.homNay), bytes: taoXlsxKieu(trang), so: dem(sl.ds), soXong: demXong(sl.ds), trang: trang.map((t) => t.ten) };
}
