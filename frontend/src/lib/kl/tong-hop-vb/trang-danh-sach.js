// Tổng hợp nhiệm vụ theo loại văn bản (v3.41): các trang DANH SÁCH — một trang cho mỗi nhóm văn bản (nhiệm vụ xếp theo từng văn bản; hàng chưa hoàn thành
// nền vàng nhạt, hàng chậm tiến độ nền đỏ nhạt) và trang "Chưa hoàn thành" (A chậm tiến độ | B đã gia hạn, hiện còn trong hạn | C còn trong hạn). Thuần.
import { taoTrang, datO, datCao, themLienKet, tenTrongCongThuc } from '../../xlsx-kieu.js';
import { soNgay } from '../ngay.js';
import { dem, dmy, nhomChuaXong } from './chuan-bi.js';
import { soDong, caoHang } from './do-chu.js';
import { MAU, NEN, T_CHUA, T_XONG, nhanTinhTrang, mauTinhTrang, k, hangDau, dongNhom, dauTrang, vung, IN_NGANG } from './kieu.js';

const RONG_DS = [5, 11.5, 8.5, 118, 16.5, 14, 10.5, 15.5, 11, 40];
const DAU_DS = ['TT', 'Số, ký hiệu', 'Mã nhiệm vụ', 'Nội dung nhiệm vụ', 'Cơ quan, đơn vị trình', 'Chủ trì theo dõi', 'Hạn xử lý', 'Tình trạng', 'Ngày hoàn thành',
  'Kết quả, tiến độ thực hiện (theo ghi nhận trên hệ thống)'];
const CO_DS = 10.5;
const CHU_GIAI_DS = 'Nhiệm vụ xếp theo từng văn bản; mỗi văn bản mở đầu bằng một dòng nền xanh ghi số, ngày và số nhiệm vụ. Hàng nền vàng nhạt là nhiệm vụ chưa hoàn thành, còn trong hạn; '
  + 'hàng nền đỏ nhạt là nhiệm vụ chậm tiến độ. Dùng nút lọc ở cột Tình trạng để chỉ xem nhiệm vụ chưa hoàn thành. Ở nhiệm vụ đã hoàn thành, cột Hạn xử lý ghi hạn ban đầu '
  + '(để trống: không có hạn ban đầu); ngày hoàn thành in đỏ là hoàn thành chậm so với hạn ban đầu; ô Ngày hoàn thành để trống là nhiệm vụ chưa có ngày hoàn thành cụ thể '
  + `(ngày ước tính không ghi vào đây). Số ngày chậm của từng nhiệm vụ ở trang tính "${T_XONG}".`;

export const cauSo = (d) => `tổng số ${d.tong} nhiệm vụ; đã hoàn thành ${d.xong}`;
// Tên đầy đủ của một nhóm văn bản, viết hoa: "KẾT LUẬN (SỐ …-KL/TU)".
export const tenNhomHoa = (g) => `${g.ten.toUpperCase()}${g.kyHieu ? ` (SỐ ${g.kyHieu})` : ''}`;
const dauVanBan = (g) => (g.kyHieu ? `${g.ten} số` : 'Văn bản');

// Một trang danh sách của nhóm g. viTri: Map mã nhiệm vụ → "'Tên trang'!D<hàng>" (điền ở đây, các trang khác liên kết tới).
export function trangDanhSach(g, { tenLoai, khoang, nhieuNhom }, viTri) {
  const t = taoTrang(g.trang, RONG_DS, { dongBang: 4, thuPhong: 85, in: IN_NGANG, mauThe: g.khac ? '7F7F7F' : g.ma === 'TB' ? '8FAADC' : '2F5597' });
  const d = dem(g.viec);
  const tieuDe = nhieuNhom ? `${tenLoai.toUpperCase()}: NHIỆM VỤ THEO ${g.khac ? 'VĂN BẢN KHÁC (KHÔNG GHI ĐÚNG SỐ KÝ HIỆU)' : `${g.ten.toUpperCase()} (VĂN BẢN SỐ ${g.kyHieu})`}`
    : `NHIỆM VỤ THEO ${tenLoai.toUpperCase()}`;
  const cham = d.cham ? `, trong đó chậm tiến độ (quá hạn) ${d.cham}` : d.chua ? ', không có nhiệm vụ chậm tiến độ (quá hạn)' : '';
  dauTrang(t, 10, tieuDe, `Gồm ${g.vanBan.length} văn bản ban hành ${khoang}: ${cauSo(d)}; chưa hoàn thành ${d.chua}${cham}.`, CHU_GIAI_DS);
  hangDau(t, 4, DAU_DS);
  let h = 5;
  for (const v of g.vanBan) {
    const dv = dem(v.viec);
    dongNhom(t, h, `${dauVanBan(g)} ${v.so_kl}, ngày ${dmy(v.ngay_bh)}${v.hoi_nghi != null ? ` (Hội nghị lần thứ ${v.hoi_nghi})` : ''}: ${cauSo(dv)}`
      + `${dv.chua ? `; chưa hoàn thành ${dv.chua}${dv.cham ? ` (trong đó chậm tiến độ ${dv.cham})` : ''}` : ''}.`, 10);
    h += 1;
    v.viec.forEach((r, i) => {
      const nhan = nhanTinhTrang(r); const nen = r.tt === 'han' ? NEN.hangHan : r.tt === 'cham' ? NEN.hangCham : undefined;
      const gt = [i + 1, r.so_kl, r.ma, r.noi_dung, r.co_quan, r.can_bo, r.tt === 'xong' ? r.han_goc : r.han, nhan, r.ngay_ht, r.ket_qua];   // v3.42: việc đã xong ghi hạn ban đầu
      gt.forEach((gia, c) => {
        const giua = [0, 1, 2, 6, 7, 8].includes(c);
        const rieng = c === 7 ? { dam: true, mau: mauTinhTrang(r) } : c === 8 && r.kq === 'cham' ? { dam: true, mau: MAU.do } : {};   // cột 8 đỏ: hoàn thành chậm so với hạn ban đầu
        datO(t, c, h, gia, k(CO_DS, { nen, khung: true, ngang: giua ? 'center' : 'left', doc: 'top', dang: c === 6 || c === 8 ? 'dd/mm/yyyy' : undefined, ...rieng }));
      });
      const dong = Math.max(soDong(r.noi_dung, RONG_DS[3], CO_DS), soDong(r.ket_qua, RONG_DS[9], CO_DS), soDong(r.co_quan, RONG_DS[4], CO_DS), soDong(r.can_bo, RONG_DS[5], CO_DS),
        soDong(nhan, RONG_DS[7], CO_DS, true));
      datCao(t, h, caoHang(dong, CO_DS));
      viTri.set(r.ma, `${tenTrongCongThuc(g.trang)}!D${h}`);
      h += 1;
    });
  }
  t.loc = vung(0, 4, 9, h - 1);
  return t;
}

const RONG_CHUA = [5, 13, 9, 56, 15, 11.5, 13, 17.5, 52];
const DAU_CHUA = ['TT', 'Văn bản\n(số, ngày)', 'Mã nhiệm vụ', 'Nội dung nhiệm vụ (trích phần đầu)', 'Chủ trì theo dõi', 'Hạn xử lý', 'Gia hạn\n(số lần, hạn ban đầu)', 'Tình trạng',
  'Tiến độ thực hiện (theo ghi nhận trên hệ thống)'];
const chuGiaiChua = (theoHanGoc) => `${theoHanGoc ? 'Phần A: nhiệm vụ chậm tiến độ, gồm nhiệm vụ đã quá hạn xử lý và nhiệm vụ đã được gia hạn nhưng đã qua hạn ban đầu (theo lựa chọn khi xuất tệp). '
  + 'Phần B: nhiệm vụ đã được gia hạn, chưa qua hạn ban đầu' : 'Phần A: nhiệm vụ chậm tiến độ (đã quá hạn xử lý). Phần B: nhiệm vụ đã được gia hạn nên hiện còn trong hạn'} `
  + '(cột Gia hạn ghi số lần gia hạn và hạn ban đầu). Phần C: nhiệm vụ còn trong hạn, chưa gia hạn. Trong mỗi phần, nhiệm vụ đến hạn sớm xếp trước. Cột Nội dung trích phần đầu của nhiệm vụ '
  + '(chỗ lược bớt ghi […]); bấm vào mã nhiệm vụ để xem nội dung đầy đủ. Cột Tiến độ gồm kết quả đã báo cáo, văn bản triển khai, lý do các lần gia hạn và vướng mắc do chủ trì theo dõi ghi '
  + 'trên hệ thống.';
const MAU_NHOM = { A: { nen: NEN.do, mau: MAU.do }, B: { nen: NEN.vang, mau: MAU.vang }, C: { nen: NEN.nhom, mau: MAU.navy } };
const TEN_NHOM_DEM = { THUONG_XUYEN: 'Nhiệm vụ thường xuyên', CHO_DIEU_KIEN: 'Chờ điều kiện', CAN_DIEN_HAN: 'Chưa có hạn xử lý' };

// Chữ ở cột Tình trạng của việc chưa hoàn thành: "Quá hạn 5 ngày" | "Đến hạn trong ngày" | "Còn 21 ngày" | việc không tính hạn. → [chữ, mức: 'do' | 'vang' | '']
export function tinhTrangChua(r, homNay) {
  if (r.cham_goc) return [`Quá hạn ban đầu ${r.so_ngay_qua} ngày`, 'do'];   // v3.42: đã gia hạn, tính chậm theo hạn ban đầu (lựa chọn khi xuất)
  if (r.tt === 'cham') return [r.han ? `Quá hạn ${Math.max(soNgay(r.han, homNay), r.so_ngay_qua || 0)} ngày` : 'Quá hạn', 'do'];
  if (TEN_NHOM_DEM[r.nhom_dem] || !r.han) return [TEN_NHOM_DEM[r.nhom_dem] || 'Chưa có hạn xử lý', ''];
  const n = soNgay(homNay, r.han);
  return [n <= 0 ? 'Đến hạn trong ngày' : `Còn ${n} ngày`, n <= 7 ? 'vang' : ''];
}
export const chuGiaHan = (r) => (r.gia_han ? `${r.gia_han} lần${r.han_dau ? `\nHạn ban đầu:\n${dmy(r.han_dau)}` : ''}` : null);

// Trang "Chưa hoàn thành". ds: mọi nhiệm vụ (thứ tự trình bày); viTri: vị trí của từng mã ở trang danh sách (liên kết ở cột Mã nhiệm vụ).
export function trangChuaXong(ds, { tenLoai, homNay, chamTheoHanGoc = false }, viTri) {
  const t = taoTrang(T_CHUA, RONG_CHUA, { dongBang: 4, thuPhong: 90, in: IN_NGANG, mauThe: 'C62828' });
  const d = dem(ds); const nhom = nhomChuaXong(ds, chamTheoHanGoc); const b = nhom[1].viec.length;
  const cau = d.chua ? `Đến ngày ${dmy(homNay)} còn ${d.chua} nhiệm vụ thuộc loại văn bản ${tenLoai} chưa hoàn thành, trong đó `
    + `${d.cham ? `${d.cham} nhiệm vụ chậm tiến độ (${chamTheoHanGoc ? 'đã quá hạn; nhiệm vụ đã gia hạn tính theo hạn ban đầu' : 'đã quá hạn xử lý'})` : 'không có nhiệm vụ chậm tiến độ (quá hạn)'}; `
    + `${b ? `${b} nhiệm vụ đã được gia hạn, ${chamTheoHanGoc ? 'chưa qua hạn ban đầu' : 'hiện còn trong hạn'}` : chamTheoHanGoc ? 'không có nhiệm vụ đã gia hạn mà chưa qua hạn ban đầu' : 'không có nhiệm vụ đã được gia hạn'}.`
    : `Đến ngày ${dmy(homNay)} không còn nhiệm vụ nào thuộc loại văn bản ${tenLoai} chưa hoàn thành.`;
  dauTrang(t, 9, 'NHIỆM VỤ CHƯA HOÀN THÀNH, CHẬM TIẾN ĐỘ VÀ TIẾN ĐỘ THỰC HIỆN', cau, chuGiaiChua(chamTheoHanGoc));
  hangDau(t, 4, DAU_CHUA);
  let h = 5;
  for (const g of nhom) {
    dongNhom(t, h, `${g.ky}. ${g.ten}: ${g.viec.length ? `${g.viec.length} nhiệm vụ` : 'không có'}`, 9, MAU_NHOM[g.ky]);
    h += 1;
    g.viec.forEach((r, i) => {
      const o = (c, gia, them = {}) => datO(t, c, h, gia, k(11, { khung: true, ngang: 'left', doc: 'top', ...them }));
      const [tt, muc] = tinhTrangChua(r, homNay); const gh = chuGiaHan(r); const chua = r.ket_qua.startsWith('Chưa có cập nhật');
      o(0, i + 1, { ngang: 'center' }); o(1, `${r.so_kl}\n${dmy(r.ngay_bh)}`, { ngang: 'center', dam: true });
      o(2, r.ma, { ngang: 'center', mau: MAU.lienKet, gach: true }); if (viTri.has(r.ma)) themLienKet(t, 2, h, viTri.get(r.ma));
      o(3, r.trich); o(4, r.can_bo); o(5, r.han, { ngang: 'center', dang: 'dd/mm/yyyy' }); o(6, gh, { ngang: 'center', dam: true, mau: MAU.vang });
      o(7, tt, { ngang: 'center', dam: true, ...(muc === 'do' ? { mau: MAU.do, nen: NEN.do } : muc === 'vang' ? { mau: MAU.vang, nen: NEN.vang } : {}) });
      o(8, r.ket_qua, chua ? { nghieng: true, mau: MAU.xam } : {});
      datCao(t, h, caoHang(Math.max(2, soDong(r.trich, RONG_CHUA[3], 11), soDong(r.ket_qua, RONG_CHUA[8], 11), soDong(r.can_bo, RONG_CHUA[4], 11), soDong(gh || '', RONG_CHUA[6], 11, true)), 11));
      h += 1;
    });
  }
  t.loc = vung(0, 4, 8, h - 1);
  return t;
}
