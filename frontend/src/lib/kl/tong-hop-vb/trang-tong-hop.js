// Tổng hợp nhiệm vụ theo loại văn bản (v3.41): trang "Tổng hợp" (thẻ số, cơ cấu và biểu đồ vành, chia theo nhóm văn bản, khối NHIỆM VỤ CHẬM TIẾN ĐỘ, ghi chú,
// chi tiết theo từng văn bản) và trang "Theo cơ quan trình". Mọi số là số tĩnh tính từ danh sách đã chuẩn bị (chuan-bi.js). Thuần.
import { taoTrang, datO, gopO, datCao, themLienKet, tenTrongCongThuc } from '../../xlsx-kieu.js';
import { soNgay } from '../ngay.js';
import { CHUA_GHI, dem, dmy, nhomChuaXong, trichDau } from './chuan-bi.js';
import { soDong, caoHang } from './do-chu.js';
import { MAU, NEN, T_HOP, T_CHUA, T_CQ, DAU_SO, SO_0, k, GIUA, TRAI, tong, tyLe, hangDau, vung } from './kieu.js';
import { tenNhomHoa, tinhTrangChua } from './trang-danh-sach.js';

const RONG = [5, 17, 12, 10, 12, 12, 12, 12, 20];
const LA_MA = ['I', 'II', 'III', 'IV', 'V'];
const KHUNG_THE = 'A6A6A6';
// Các ô số của một hàng bảng tổng hợp, từ cột c0: [tổng, hoàn thành, chưa hoàn thành, chậm tiến độ, tỷ lệ]; noi: ô chưa xong / chậm > 0 tô nền (bảng chi tiết).
function oSo(t, h, c0, d, { dam = false, nen, mau, dangTyLe = '0.0%', noi = false } = {}) {
  const kieu = (them) => k(11, { khung: true, nen, mau, ...GIUA, ...them });
  datO(t, c0, h, d.tong, kieu({ dam: true, dang: '0' })); datO(t, c0 + 1, h, d.xong, kieu({ dam, dang: '0' }));
  datO(t, c0 + 2, h, d.chua, kieu({ dam, dang: SO_0, ...(noi && d.chua ? { dam: true, mau: MAU.vang, nen: NEN.vang } : {}) }));
  datO(t, c0 + 3, h, d.cham, kieu({ dam, dang: SO_0, ...(noi && d.cham ? { dam: true, mau: MAU.do, nen: NEN.do } : {}) }));
  datO(t, c0 + 4, h, tyLe(d.xong, d.tong), kieu({ dam, dang: dangTyLe }));
}

// Ghi chú cuối phần tổng hợp (chữ tĩnh, số tính từ danh sách).
function ghiChu({ nhom, ds }, { tenLoai, homNay, phamVi }) {
  const d = dem(ds); const b = nhomChuaXong(ds)[1].viec.length;
  const sap = ds.filter((r) => r.tt === 'han' && r.han && soNgay(homNay, r.han) <= 7).length;
  const boSung = ds.filter((r) => r.bo_sung).length; const that = ds.filter((r) => r.tt === 'xong' && r.ngay_ht);
  const sau = that.filter((r) => r.han && r.ngay_ht > r.han).length;
  // Số bằng 0 thì viết "không có …" (không viết "0 nhiệm vụ"); không còn việc trong hạn / chưa có việc hoàn thành thì bỏ câu tương ứng.
  const giaHan = b ? `có ${b} nhiệm vụ đã được gia hạn (hạn ban đầu ghi ở trang tính ${T_CHUA})` : 'không có nhiệm vụ nào đã được gia hạn';
  const sapHan = sap ? `${sap} nhiệm vụ đến hạn trong 7 ngày tới` : 'không có nhiệm vụ nào đến hạn trong 7 ngày tới';
  const dungSau = `${that.length - sau ? `có ${that.length - sau} nhiệm vụ hoàn thành đúng hạn` : 'không có nhiệm vụ hoàn thành đúng hạn'}, `
    + `${sau ? `${sau} nhiệm vụ hoàn thành sau hạn` : 'không có nhiệm vụ hoàn thành sau hạn'}.`;
  const gc = ['Chậm tiến độ (quá hạn) là nhiệm vụ đã qua hạn xử lý mà chưa hoàn thành, tính đến ngày trích số liệu.'
    + (d.han ? ` Trong số nhiệm vụ chưa hoàn thành còn trong hạn ${giaHan}${b && sap ? ' và ' : `; ${sap ? 'có ' : ''}`}${sapHan}.` : ''),
  !d.xong ? 'Chưa có nhiệm vụ nào hoàn thành.'
    : boSung ? `Trong số nhiệm vụ đã hoàn thành có ${boSung} nhiệm vụ không có ngày hoàn thành gốc trên hệ thống (ngày do hệ thống bổ sung) nên không thống kê đúng hạn, sau hạn.`
      + (that.length ? ` Trong ${that.length} nhiệm vụ còn lại ${dungSau}` : '')
      : `Trong ${d.xong} nhiệm vụ đã hoàn thành ${dungSau}`,
  `Danh sách nhiệm vụ chưa hoàn thành, chậm tiến độ và tiến độ thực hiện của từng nhiệm vụ ở trang tính "${T_CHUA}". Toàn bộ nhiệm vụ xếp theo từng văn bản ở trang tính `
    + `${nhom.map((g) => `"${g.trang}"${g.kyHieu ? ` (văn bản số ${g.kyHieu})` : ''}`).join(', ')}; số liệu theo cơ quan, đơn vị trình ở trang tính "${T_CQ}".`];
  const khac = nhom.find((g) => g.khac);
  if (khac) {
    const ma = khac.viec.map((r) => r.ma);
    gc.push(`Có ${ma.length} nhiệm vụ thuộc ${khac.vanBan.length} văn bản ghi trên hệ thống ở loại văn bản ${tenLoai} nhưng không ghi đúng số ký hiệu (${ma.slice(0, 12).join(', ')}${ma.length > 12 ? ', …' : ''}), `
      + `xếp ở trang tính "${khac.trang}". Đề nghị rà soát loại văn bản của các nhiệm vụ này trên hệ thống.`);
  }
  if (phamVi) gc.push(`Số liệu chỉ gồm các nhiệm vụ người xuất tệp được xem trên hệ thống: ${phamVi}.`);
  return gc.map((c, i) => `${i + 1}. ${c}`);
}

export function trangTongHop(sl, tc, viTri) {
  const { nhom, ds } = sl; const { tenLoai, khoang, homNay, gioPhut, tenDonVi } = tc;
  const t = taoTrang(T_HOP, RONG, { mauThe: MAU.navy });
  const d = dem(ds); const soVb = tong(nhom.map((g) => g.vanBan.length)); const qua = nhomChuaXong(ds)[0].viec;
  gopO(t, 0, 1, 8, 1, `TỔNG HỢP NHIỆM VỤ THEO ${tenLoai.toUpperCase()}`, k(15, { dam: true, mau: MAU.navy, ...GIUA }));
  gopO(t, 0, 2, 8, 2, `Văn bản ban hành ${khoang}`, k(12, { dam: true, ...GIUA }));
  gopO(t, 0, 3, 8, 3, `Số liệu trích từ Hệ thống quản trị nhiệm vụ của ${tenDonVi} lúc ${gioPhut} ngày ${dmy(homNay)}`, k(11, { nghieng: true, mau: MAU.xam, ...GIUA }));
  // Ba thẻ số (A:B, C:D, E:F); biểu đồ cơ cấu bên phải (G:I)
  for (const [c1, nhan, so, mau, nen] of [[0, 'Tổng số nhiệm vụ', d.tong, MAU.navy, NEN.tong], [2, 'Đã hoàn thành', d.xong, MAU.xanh, NEN.xanh], [4, 'Chưa hoàn thành', d.chua, MAU.vang, NEN.vang]]) {
    const vien = (c, h) => ({ canh: `${c === c1 ? 'l' : 'r'}${h === 5 ? 't' : ''}${h === 9 ? 'b' : ''}`, mau: KHUNG_THE });
    for (let h = 5; h <= 9; h++) for (const c of [c1, c1 + 1]) datO(t, c, h, null, k(11, { nen, khung: vien(c, h) }));
    datO(t, c1, 5, nhan, k(12, { dam: true, mau, nen, khung: vien(c1, 5), ...GIUA })); datO(t, c1, 6, so, k(30, { dam: true, mau, nen, khung: vien(c1, 6), ...GIUA, dang: '0' }));
    t.gop.push(vung(c1, 5, c1 + 1, 5), vung(c1, 6, c1 + 1, 8));
    if (c1 === 0) { datO(t, 0, 9, `Thuộc ${soVb} văn bản`, k(10.5, { nghieng: true, mau: MAU.xam, nen, khung: vien(0, 9), ...GIUA })); t.gop.push(vung(0, 9, 1, 9)); continue; }
    datO(t, c1, 9, 'Chiếm', k(11, { nghieng: true, mau: MAU.xam, nen, khung: vien(c1, 9), ngang: 'right', doc: 'center', xuong: false }));
    datO(t, c1 + 1, 9, tyLe(so, d.tong), k(11, { dam: true, mau, nen, khung: vien(c1 + 1, 9), ...TRAI, dang: '0.0%' }));
  }
  const CC = [['Đã hoàn thành', d.xong, MAU.xanh], ['Chưa hoàn thành, còn trong hạn', d.han, MAU.vang], ['Chậm tiến độ (đã quá hạn)', d.cham, MAU.do]];
  CC.forEach(([nhan, so, mau], i) => { gopO(t, 0, 10 + i, 4, 10 + i, nhan, k(11, { khung: true, ...TRAI, thut: 1 })); datO(t, 5, 10 + i, so, k(11, { dam: true, mau, khung: true, ...GIUA, dang: '0' })); });
  const th = tenTrongCongThuc(T_HOP);
  t.bieuDo = { cot: 6, hang: 4, rong: 3060000, cao: 1706400, vungNhan: `${th}!$A$10:$A$12`, vungSo: `${th}!$F$10:$F$12`, nhan: CC.map((x) => x[0]), so: CC.map((x) => x[1]), mau: ['2E8B57', 'F2A900', 'C62828'] };
  [24, 18, 17, 7, 20, 15, 15, 15, 19, 17, 17, 17, 9].forEach((cao, i) => datCao(t, i + 1, cao));
  let h = 14;
  const tieuDeKhoi = (chu, mau = MAU.navy) => { gopO(t, 0, h, 8, h, chu, k(12, { dam: true, mau, ...TRAI })); datCao(t, h, 21); h += 1; };
  if (nhom.length > 1) {   // chia theo nhóm văn bản (loại có nhiều thể loại văn bản)
    tieuDeKhoi('Chia theo nhóm văn bản');
    hangDau(t, h, ['Nhóm văn bản', 'Số văn bản', ...DAU_SO], { gop: { 0: 2 } }); h += 1;
    const dau = h;
    for (const g of nhom) {
      gopO(t, 0, h, 2, h, `${g.ten}${g.kyHieu ? ` (số ${g.kyHieu})` : ''}`, k(11, { dam: true, khung: true, ...TRAI, thut: 1 }));
      datO(t, 3, h, g.vanBan.length, k(11, { khung: true, ...GIUA, dang: '0' })); oSo(t, h, 4, dem(g.viec)); datCao(t, h, 18); h += 1;
    }
    t.thanh.push({ vung: vung(8, dau, 8, h - 1), mau: '8FD19E' });
    gopO(t, 0, h, 2, h, 'Cộng', k(11, { dam: true, nen: NEN.dau, khung: true, ...GIUA }));
    datO(t, 3, h, soVb, k(11, { dam: true, nen: NEN.dau, khung: true, ...GIUA, dang: '0' })); oSo(t, h, 4, d, { dam: true, nen: NEN.dau }); datCao(t, h, 18);
    datCao(t, h + 1, 9); h += 2;
  }
  // Khối "Nhiệm vụ chậm tiến độ": từng nhiệm vụ đã quá hạn xử lý mà chưa hoàn thành, ngay trên trang đầu
  tieuDeKhoi('Nhiệm vụ chậm tiến độ (đã quá hạn xử lý, chưa hoàn thành)', MAU.do);
  hangDau(t, h, ['TT', 'Mã nhiệm vụ', 'Văn bản', 'Nội dung nhiệm vụ (trích phần đầu)', 'Chủ trì theo dõi', 'Hạn xử lý', 'Tình trạng'], { gop: { 3: 5 } }); h += 1;
  if (!qua.length) { gopO(t, 0, h, 8, h, 'Không có nhiệm vụ chậm tiến độ (quá hạn).', k(11, { nghieng: true, mau: MAU.xam, khung: true, ...TRAI, thut: 1 })); datCao(t, h, 18); h += 1; }
  qua.forEach((r, i) => {
    const o = (c, gia, them = {}) => datO(t, c, h, gia, k(11, { khung: true, ngang: 'center', doc: 'top', ...them })); const ngan = trichDau(r.noi_dung, 220)[0];
    o(0, i + 1); o(1, r.ma, { mau: MAU.lienKet, gach: true }); if (viTri.has(r.ma)) themLienKet(t, 1, h, viTri.get(r.ma));
    o(2, r.so_kl, { dam: true }); gopO(t, 3, h, 5, h, ngan, k(11, { khung: true, ngang: 'left', doc: 'top' })); o(6, r.can_bo, { ngang: 'left' });
    o(7, r.han, { dang: 'dd/mm/yyyy' }); o(8, tinhTrangChua(r, homNay)[0], { dam: true, mau: MAU.do, nen: NEN.do });
    datCao(t, h, caoHang(Math.max(soDong(ngan, RONG[3] + RONG[4] + RONG[5], 11), soDong(r.can_bo, RONG[6], 11)), 11)); h += 1;
  });
  datCao(t, h, 9); h += 1;
  // Ghi chú, ngày trích số liệu (cùng trang in với phần tổng hợp)
  gopO(t, 0, h, 8, h, 'Ghi chú', k(11, { dam: true, ...TRAI })); h += 1;
  for (const c of ghiChu(sl, tc)) { gopO(t, 0, h, 8, h, c, k(11, { ngang: 'left', doc: 'top' })); datCao(t, h, soDong(c, tong(RONG), 11) * 15 + 4); h += 1; }
  gopO(t, 0, h, 1, h, 'Ngày trích số liệu:', k(11, { nghieng: true, mau: MAU.xam, ...TRAI })); datO(t, 2, h, homNay, k(11, { dam: true, ...TRAI, dang: 'dd/mm/yyyy' }));
  gopO(t, 3, h, 8, h, `(số ngày còn lại, số ngày quá hạn ở trang tính "${T_CHUA}" tính đến ngày này)`, k(10.5, { nghieng: true, mau: MAU.xam, ...TRAI })); datCao(t, h, 17);
  const ngat = h + 1; datCao(t, ngat, 9); h += 2;
  // Chi tiết theo từng văn bản (sang trang in thứ hai)
  tieuDeKhoi('Chi tiết theo từng văn bản');
  hangDau(t, h, ['TT', 'Số, ký hiệu', 'Ngày ban hành', 'Hội nghị lần thứ', ...DAU_SO]); h += 1;
  nhom.forEach((g, n) => {
    gopO(t, 0, h, 3, h, `${LA_MA[n] || n + 1}. ${tenNhomHoa(g)}`, k(11, { dam: true, mau: MAU.navy, nen: NEN.nhom, khung: true, ...TRAI, thut: 1 }));
    oSo(t, h, 4, dem(g.viec), { dam: true, nen: NEN.nhom, mau: MAU.navy }); datCao(t, h, 18); h += 1;
    const dau = h;
    g.vanBan.forEach((v, i) => {
      datO(t, 0, h, i + 1, k(11, { khung: true, ...GIUA })); datO(t, 1, h, v.so_kl, k(11, { dam: true, khung: true, ...TRAI, thut: 1 }));
      datO(t, 2, h, v.ngay_bh, k(11, { khung: true, ...GIUA, dang: 'dd/mm/yyyy' })); datO(t, 3, h, v.hoi_nghi, k(11, { khung: true, ...GIUA, dang: '0' }));
      oSo(t, h, 4, dem(v.viec), { dangTyLe: '0%', noi: true }); datCao(t, h, 15.75); h += 1;
    });
    t.thanh.push({ vung: vung(8, dau, 8, h - 1), mau: '8FD19E' });
  });
  if (nhom.length > 1) { gopO(t, 0, h, 3, h, 'Cộng', k(11, { dam: true, nen: NEN.dau, khung: true, ...GIUA })); oSo(t, h, 4, d, { dam: true, nen: NEN.dau }); datCao(t, h, 18); h += 1; }
  t.in = { tyLe: 86, vung: `$A$1:$I$${h - 1}`, ngat: [ngat] };
  return t;
}

// Trang "Theo cơ quan trình": mỗi cơ quan, đơn vị trình một hàng (nhiều nhiệm vụ trước; chưa ghi cơ quan trình xếp cuối).
export function trangCoQuan(ds, { khoang }) {
  const t = taoTrang(T_CQ, [5, 44, 12, 12, 12, 12, 18], { mauThe: '7F7F7F', in: { vuaTrang: true } });
  const theo = new Map(); ds.forEach((r) => { if (!theo.has(r.co_quan)) theo.set(r.co_quan, []); theo.get(r.co_quan).push(r); });
  const cq = [...theo.keys()].sort((a, b) => (a === CHUA_GHI) - (b === CHUA_GHI) || theo.get(b).length - theo.get(a).length || a.localeCompare(b, 'vi'));
  const chu = `Văn bản ban hành ${khoang}. Cơ quan, đơn vị trình là nơi đã trình nội dung để cấp có thẩm quyền cho ý kiến, kết luận (theo ghi nhận trên hệ thống).`;
  gopO(t, 0, 1, 6, 1, 'NHIỆM VỤ THEO CƠ QUAN, ĐƠN VỊ TRÌNH', k(14, { dam: true, mau: MAU.navy, ...TRAI }));
  gopO(t, 0, 2, 6, 2, chu, k(11, { nghieng: true, mau: MAU.xam, ngang: 'left', doc: 'center' }));
  datCao(t, 1, 22); datCao(t, 2, caoHang(soDong(chu, tong(t.rong), 11), 11)); datCao(t, 3, 7);
  hangDau(t, 4, ['TT', 'Cơ quan, đơn vị trình', ...DAU_SO]);
  cq.forEach((ten, i) => {
    const h = 5 + i;
    datO(t, 0, h, i + 1, k(11, { khung: true, ...GIUA })); datO(t, 1, h, ten, k(11, { khung: true, ...TRAI, thut: 1 })); oSo(t, h, 2, dem(theo.get(ten)), { dangTyLe: '0%', noi: true }); datCao(t, h, 17);
  });
  const hc = 5 + cq.length;
  gopO(t, 0, hc, 1, hc, 'Cộng', k(11, { dam: true, nen: NEN.dau, khung: true, ...GIUA })); oSo(t, hc, 2, dem(ds), { dam: true, nen: NEN.dau }); datCao(t, hc, 18);
  if (cq.length) t.thanh.push({ vung: vung(6, 5, 6, hc - 1), mau: '8FD19E' });
  return t;
}
