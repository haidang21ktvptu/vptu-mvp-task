// Tổng hợp nhiệm vụ theo loại văn bản (v3.42 — CAU-HOI Z-6, chủ dự án chốt 10/12/2026): trang "Đã hoàn thành" — nhiệm vụ đã hoàn thành xét ĐÚNG HẠN,
// CHẬM THEO HẠN BAN ĐẦU (hạn ghi lúc giao việc hoặc ở tệp gốc; không tính hạn sau gia hạn và hạn do quản trị hệ thống bổ sung) và ngày hoàn thành cụ
// thể: A hoàn thành chậm (số ngày chậm, chậm nhiều xếp trước) | B hoàn thành đúng hạn | C không có hạn ban đầu | D chưa có ngày hoàn thành cụ thể.
// Hai phần C, D không xét đúng hạn, chậm. Thuần.
import { taoTrang, datO, datCao, themLienKet } from '../../xlsx-kieu.js';
import { demXong, dmy, nhomDaXong } from './chuan-bi.js';
import { soDong, caoHang } from './do-chu.js';
import { MAU, NEN, T_XONG, k, hangDau, dongNhom, dauTrang, vung, IN_NGANG } from './kieu.js';

const RONG = [5, 13, 9, 50, 15, 11.5, 11.5, 21, 52];
const DAU = ['TT', 'Văn bản\n(số, ngày)', 'Mã nhiệm vụ', 'Nội dung nhiệm vụ (trích phần đầu)', 'Chủ trì theo dõi', 'Hạn ban đầu', 'Ngày hoàn thành', 'Đúng hạn, chậm',
  'Kết quả thực hiện (theo ghi nhận trên hệ thống)'];
const CHU_GIAI = 'Đúng hạn, chậm xét theo hạn ban đầu của nhiệm vụ (hạn ghi lúc giao việc hoặc ở tệp gốc), không tính hạn sau gia hạn và hạn do quản trị hệ thống bổ sung; ngày hoàn '
  + 'thành là ngày văn bản kết quả ghi trên hệ thống. Phần A: hoàn thành chậm, chậm nhiều ngày xếp trước. Phần B: hoàn thành đúng hạn. Phần C: nhiệm vụ không có hạn ban đầu (bản gốc không có hạn, hạn trên hệ '
  + 'thống do quản trị hệ thống bổ sung hoặc tự điền khi nhập tệp; hoặc nhiệm vụ giao không có hạn). Phần D: nhiệm vụ chưa có ngày hoàn thành cụ thể (hệ thống chỉ có ngày ước tính). Hai phần C, D không xét đúng hạn, chậm. '
  + 'Bấm vào mã nhiệm vụ để xem nội dung đầy đủ.';
const MAU_NHOM = { A: { nen: NEN.do, mau: MAU.do }, B: { nen: NEN.xanh, mau: MAU.xanh }, C: { nen: NEN.nhom, mau: MAU.navy }, D: { nen: NEN.nhom, mau: MAU.navy } };
const CO_HAN_BS = { QUAN_TRI: 'do quản trị hệ thống bổ sung', NHAP_TEP: 'tự điền khi nhập tệp' };

// Chữ ở cột "Đúng hạn, chậm" của một việc đã hoàn thành. → [chữ, mức: 'do' | 'xanh' | '']
export function ketQuaHan(r) {
  if (r.kq === 'cham') return [`Chậm ${r.so_ngay_cham} ngày`, 'do'];
  if (r.kq === 'dung') return ['Đúng hạn', 'xanh'];
  if (r.kq === 'khong_ngay') return ['Chưa có ngày hoàn thành cụ thể', ''];
  return [r.han ? `Không có hạn ở bản gốc\n(hạn ${dmy(r.han)} ${CO_HAN_BS[r.han_bs] || 'ghi sau khi giao'})` : 'Nhiệm vụ không có hạn', ''];
}
// Phần chữ số liệu đúng hạn, chậm (d: demXong); số bằng 0 viết "không có …" (không viết "0 nhiệm vụ"). Dùng ở câu đầu trang này và ghi chú trang Tổng hợp.
export function chuDungCham(d) {
  const xet = d.xet ? `${d.dung ? `${d.dung} nhiệm vụ hoàn thành đúng hạn` : 'không có nhiệm vụ hoàn thành đúng hạn'}, `
    + `${d.cham ? `${d.cham} nhiệm vụ hoàn thành chậm so với hạn ban đầu` : 'không có nhiệm vụ hoàn thành chậm'}` : 'chưa có nhiệm vụ nào xét được đúng hạn, chậm';
  const khong = [d.khongHan ? `${d.khongHan} nhiệm vụ không có hạn ban đầu` : '', d.khongNgay ? `${d.khongNgay} nhiệm vụ chưa có ngày hoàn thành cụ thể` : ''].filter(Boolean);
  return `${xet}${khong.length ? `; ${khong.join(' và ')} không xét đúng hạn, chậm` : ''}`;
}
export const cauDaXong = (d, tong, { tenLoai, homNay }) => (tong ? `Đến ngày ${dmy(homNay)} có ${tong} nhiệm vụ thuộc loại văn bản ${tenLoai} đã hoàn thành: ${chuDungCham(d)}.`
  : `Đến ngày ${dmy(homNay)} chưa có nhiệm vụ nào thuộc loại văn bản ${tenLoai} hoàn thành.`);

// Trang "Đã hoàn thành". ds: mọi nhiệm vụ (thứ tự trình bày); viTri: vị trí của từng mã ở trang danh sách (liên kết ở cột Mã nhiệm vụ).
export function trangDaXong(ds, tc, viTri) {
  const t = taoTrang(T_XONG, RONG, { dongBang: 4, thuPhong: 90, in: IN_NGANG, mauThe: '2E8B57' });
  const xong = ds.filter((r) => r.tt === 'xong'); const nhom = nhomDaXong(xong);
  dauTrang(t, 9, 'NHIỆM VỤ ĐÃ HOÀN THÀNH: ĐÚNG HẠN, CHẬM SO VỚI HẠN BAN ĐẦU', cauDaXong(demXong(xong), xong.length, tc), CHU_GIAI);
  hangDau(t, 4, DAU);
  let h = 5;
  for (const g of nhom) {
    dongNhom(t, h, `${g.ky}. ${g.ten}: ${g.viec.length ? `${g.viec.length} nhiệm vụ` : 'không có'}`, 9, MAU_NHOM[g.ky]);
    h += 1;
    g.viec.forEach((r, i) => {
      const o = (c, gia, them = {}) => datO(t, c, h, gia, k(11, { khung: true, ngang: 'left', doc: 'top', ...them }));
      const [kq, muc] = ketQuaHan(r);
      o(0, i + 1, { ngang: 'center' }); o(1, `${r.so_kl}\n${dmy(r.ngay_bh)}`, { ngang: 'center', dam: true });
      o(2, r.ma, { ngang: 'center', mau: MAU.lienKet, gach: true }); if (viTri.has(r.ma)) themLienKet(t, 2, h, viTri.get(r.ma));
      o(3, r.trich); o(4, r.can_bo); o(5, r.han_goc, { ngang: 'center', dang: 'dd/mm/yyyy' });
      o(6, r.ngay_ht, { ngang: 'center', dang: 'dd/mm/yyyy', ...(muc === 'do' ? { dam: true, mau: MAU.do } : {}) });
      o(7, kq, { ngang: 'center', ...(muc === 'do' ? { dam: true, mau: MAU.do, nen: NEN.do } : muc === 'xanh' ? { dam: true, mau: MAU.xanh } : { mau: MAU.xam }) });
      o(8, r.ket_qua || 'Chưa ghi kết quả trên hệ thống.', r.ket_qua ? {} : { nghieng: true, mau: MAU.xam });
      datCao(t, h, caoHang(Math.max(2, soDong(r.trich, RONG[3], 11), soDong(r.ket_qua || '', RONG[8], 11), soDong(r.can_bo, RONG[4], 11), soDong(kq, RONG[7], 11, muc !== '')), 11));
      h += 1;
    });
  }
  t.loc = vung(0, 4, 8, h - 1);
  return t;
}
