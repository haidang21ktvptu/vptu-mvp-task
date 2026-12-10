// Tổng hợp nhiệm vụ theo loại văn bản (v3.41): màu, kiểu ô và các hàm dựng dùng chung cho các trang tính (lib/xlsx-kieu.js ghi tệp). Thuần.
import { datO, gopO, datCao, chuCot } from '../../xlsx-kieu.js';
import { soDong, caoHang } from './do-chu.js';

export const MAU = { xanh: '1E7B34', vang: 'B45309', do: 'C00000', navy: '1F3864', xam: '595959', lienKet: '0563C1' };
export const NEN = { dau: 'DCE6F2', xanh: 'E2F0D9', vang: 'FFF2CC', do: 'FBE5D6', tong: 'EEF2F8', nhom: 'EAF0F8', hangHan: 'FFF8E1', hangCham: 'FDE9E1' };
export const T_HOP = 'Tổng hợp'; export const T_CHUA = 'Chưa hoàn thành'; export const T_XONG = 'Đã hoàn thành'; export const T_CQ = 'Theo cơ quan trình';
// Nhãn tình trạng ghi trong tệp (cột Tình trạng lọc được) và màu chữ tương ứng. v3.42: việc đã hoàn thành ghi thêm đúng hạn / chậm (xét theo hạn ban
// đầu); việc không xét được (không có hạn ở bản gốc, chưa có ngày hoàn thành cụ thể) chỉ ghi "Đã hoàn thành".
export const NHAN_TT = { xong: 'Đã hoàn thành', han: 'Chưa hoàn thành, còn trong hạn', cham: 'Chưa hoàn thành, chậm tiến độ (quá hạn)' };
export const MAU_TT = { xong: MAU.xanh, han: MAU.vang, cham: MAU.do };
export const nhanTinhTrang = (r) => (r.tt !== 'xong' ? NHAN_TT[r.tt] : r.kq === 'dung' ? 'Đã hoàn thành, đúng hạn' : r.kq === 'cham' ? 'Đã hoàn thành, chậm' : NHAN_TT.xong);
export const mauTinhTrang = (r) => (r.tt === 'xong' && r.kq === 'cham' ? MAU.vang : MAU_TT[r.tt]);
export const DAU_SO = ['Tổng số nhiệm vụ', 'Đã hoàn thành', 'Chưa hoàn thành', 'Trong đó chậm tiến độ (quá hạn)', 'Tỷ lệ hoàn thành'];
export const SO_0 = '0;-0;"-"';   // số 0 hiện dấu gạch

// Kiểu ô: k(cỡ chữ, { dam, nghieng, gach, mau, nen, khung, ngang, doc, xuong, thut, dang }).
export const k = (co = 11, them = {}) => ({ co, ...them });
export const GIUA = { ngang: 'center', doc: 'center', xuong: false };
export const TRAI = { ngang: 'left', doc: 'center', xuong: false };
export const tong = (ds) => ds.reduce((s, x) => s + x, 0);
export const tyLe = (a, b) => (b ? a / b : 0);

// Hàng tiêu đề bảng: chữ đậm, nền nhạt, có khung; chiều cao theo ô phải xuống dòng nhiều nhất. gop: { chỉ số cột đầu: chỉ số cột cuối } cho ô gộp ngang.
export function hangDau(t, h, tenCot, { co = 11, gop = {} } = {}) {
  let dong = 1; let c = 0;
  for (const ten of tenCot) {
    const cuoi = gop[c] ?? c; const kieu = k(co, { dam: true, nen: NEN.dau, khung: true, ngang: 'center', doc: 'center' });
    if (cuoi > c) gopO(t, c, h, cuoi, h, ten, kieu); else datO(t, c, h, ten, kieu);
    dong = Math.max(dong, soDong(ten, tong(t.rong.slice(c, cuoi + 1)), co, true));
    c = cuoi + 1;
  }
  datCao(t, h, caoHang(dong, co, 6));
}
// Dòng nhóm nền nhạt: không gộp ô (lọc, in sang trang vẫn gọn), chữ ở cột A tràn sang các ô trống bên phải; khung trên dưới suốt hàng.
export function dongNhom(t, h, chu, soCot, { nen = NEN.nhom, mau = MAU.navy, cao = 20 } = {}) {
  for (let c = 0; c < soCot; c++) {
    const canh = `tb${c === 0 ? 'l' : ''}${c === soCot - 1 ? 'r' : ''}`;
    datO(t, c, h, c === 0 ? chu : null, k(11, { dam: true, mau, nen, khung: { canh, mau: '7F93AD' }, ...TRAI, thut: c === 0 ? 1 : 0 }));
  }
  datCao(t, h, cao);
}
// Ba dòng đầu trang danh sách: tên trang (đậm, lớn), câu số liệu (đậm), chú giải (nghiêng, xám) — gộp suốt bề ngang, chú giải tự tính chiều cao.
export function dauTrang(t, soCot, tieuDe, cau, chuGiai) {
  gopO(t, 0, 1, soCot - 1, 1, tieuDe, k(14, { dam: true, mau: MAU.navy, ...TRAI }));
  gopO(t, 0, 2, soCot - 1, 2, cau, k(12, { dam: true, ngang: 'left', doc: 'center' }));
  gopO(t, 0, 3, soCot - 1, 3, chuGiai, k(11, { nghieng: true, mau: MAU.xam, ngang: 'left', doc: 'center' }));
  datCao(t, 1, 22); datCao(t, 2, caoHang(soDong(cau, tong(t.rong), 12, true), 12, 3.25)); datCao(t, 3, caoHang(soDong(chuGiai, tong(t.rong), 11), 11));
}
export const vung = (c1, h1, c2, h2) => `${chuCot(c1)}${h1}:${chuCot(c2)}${h2}`;
export const IN_NGANG = { ngang: true, lapHang: [4, 4] };
