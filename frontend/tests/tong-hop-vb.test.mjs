// v3.41 — tệp tổng hợp nhiệm vụ theo loại văn bản (lib/kl/tong-hop-vb/): chuẩn bị số liệu (nhóm văn bản, thứ tự, tình trạng, kết quả / tiến độ nguyên văn, gia hạn),
// ba nhóm việc chưa hoàn thành (A chậm tiến độ, B đã gia hạn, C còn trong hạn), đo chữ để tính chiều cao hàng và nội dung tệp .xlsx. Dữ liệu trong test là dữ liệu giả.
// v3.42 (CAU-HOI Z-6, Z-8): việc đã hoàn thành xét đúng hạn, chậm theo hạn ban đầu và ngày hoàn thành cụ thể (trang "Đã hoàn thành", khối ở trang Tổng hợp);
// lựa chọn tính việc đã gia hạn là chậm tiến độ khi đã qua hạn ban đầu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sach, trichDau, soMuc, xepTrongVanBan, tienDo, hanBanDau, ketQuaThat, chuanBi, dem, demXong, nhomChuaXong, nhomDaXong, tinhTrangDong, hanGocCua, coQuan, CHUA_GHI, dmy } from '../src/lib/kl/tong-hop-vb/chuan-bi.js';
import { rongChu, soDong, caoHang } from '../src/lib/kl/tong-hop-vb/do-chu.js';
import { tinhTrangChua, chuGiaHan } from '../src/lib/kl/tong-hop-vb/trang-danh-sach.js';
import { ketQuaHan, cauDaXong, chuDungCham } from '../src/lib/kl/tong-hop-vb/trang-da-xong.js';
import { taoTongHopVanBan, locTheoLoai, demXemTruoc, tenTep, khoangChu } from '../src/lib/kl/tong-hop-vb/index.js';
import { docTep, canDoi, chu, crc32 } from './doc-xlsx.mjs';

const HOM_NAY = '2026-12-10';
const v = (o) => ({ id: o.ma, van_ban_loai: 'KL_BTV', van_ban_id: `vb-${o.so_ket_luan}`, so_hoi_nghi: 5, ngay_ban_hanh: '2026-03-01', stt_van_ban: 1, trang_thai: 'DANG_THUC_HIEN', nhom_dem: 'DANG_THUC_HIEN',
  han_xu_ly: '2026-12-31', co_quan_trinh_ten: '1. Đơn vị A', owner_tai_khoan_ten: 'Cán bộ Một', noi_dung: '1. Nội dung thử', so_lan_gia_han: 0, ...o });
const xong = (o) => v({ trang_thai: 'HOAN_THANH', nhom_dem: 'HOAN_THANH', ...o });
const ROWS = [
  xong({ ma: 'NV-1', so_ket_luan: '10-KL/TU', noi_dung: '2. Mục hai', stt_van_ban: 1, han_xu_ly: '2026-04-10', han_goc: '2026-04-10', ngay_hoan_thanh: '2026-04-01' }),
  xong({ ma: 'NV-2', so_ket_luan: '10-KL/TU', noi_dung: '1. Mục một', stt_van_ban: 2, han_xu_ly: '2026-05-10', han_goc: '2026-05-01', so_lan_gia_han: 1, ngay_hoan_thanh: '2026-05-05', co_quan_trinh_ten: '2. Đơn vị B' }),   // đã gia hạn, xong trong hạn mới nhưng sau hạn ban đầu
  xong({ ma: 'NV-3', so_ket_luan: '10-KL/TU', noi_dung: '3. Mục ba', stt_van_ban: 3, han_goc: null, han_bo_sung: 'NHAP_TEP', ngay_hoan_thanh: '2026-06-01', ngay_hoan_thanh_bo_sung: 'LICH_SU', co_quan_trinh_ten: null }),
  xong({ ma: 'NV-4', so_ket_luan: '10-KL/TU', noi_dung: '4. Mục bốn', stt_van_ban: 4, ngay_hoan_thanh: '2026-06-01', ngay_hoan_thanh_bo_sung: 'UOC_TINH' }),
  v({ ma: 'NV-5', so_ket_luan: '20-TB/TU', ngay_ban_hanh: '2026-05-01', so_hoi_nghi: 7, han_xu_ly: '2026-12-15', ghi_chu: 'Dòng khác\nKết quả đã báo cáo (bảng theo dõi Phòng X, 09/10/2026): Đang soạn dự thảo ' }),
  v({ ma: 'NV-6', so_ket_luan: '20-TB/TU', ngay_ban_hanh: '2026-05-01', so_hoi_nghi: 7, han_xu_ly: '2026-12-30', han_goc: '2026-10-31', so_lan_gia_han: 2, vuong_mac: 'Thiếu kinh phí', stt_van_ban: 2 }),
  v({ ma: 'NV-7', so_ket_luan: '20-TB/TU', ngay_ban_hanh: '2026-05-01', so_hoi_nghi: 7, han_xu_ly: '2026-12-05', trang_thai: 'QUA_HAN', nhom_dem: 'QUA_HAN', so_ngay_qua: 5, van_ban_trien_khai: 'Đã có Công văn số 9', stt_van_ban: 3 }),
  v({ ma: 'NV-8', so_ket_luan: 'không có', ngay_ban_hanh: '2026-06-01', so_hoi_nghi: null, han_xu_ly: null, nhom_dem: 'CAN_DIEN_HAN' }),
  v({ ma: 'NV-9', so_ket_luan: '5-CV/VP', van_ban_loai: 'CONG_VAN', so_hoi_nghi: null }),
  v({ ma: 'NV-10', so_ket_luan: '1-KL/TU', ngay_ban_hanh: '2025-12-31' }),
];
const MC = [
  { nhiem_vu_id: 'NV-1', loai: 'so_hieu', so_hieu: '12/BC-A', ngay_van_ban: '2026-03-30', trich_yeu: 'Báo cáo kết quả', mo_ta_ket_qua: 'Đã xong', hop_le: true, nop_luc: '2026-04-01T02:00:00+00:00' },
  { nhiem_vu_id: 'NV-1', loai: 'so_hieu', so_hieu: '12/BC-A', ngay_van_ban: '2026-03-30', trich_yeu: 'Nộp lặp', hop_le: true, nop_luc: '2026-04-02T02:00:00+00:00' },
  { nhiem_vu_id: 'NV-1', loai: 'so_hieu', so_hieu: '99/BC-A', ngay_van_ban: '2026-03-31', trich_yeu: 'Bị trả lại', hop_le: false, nop_luc: '2026-04-03T02:00:00+00:00' },
  { nhiem_vu_id: 'NV-2', loai: 'so_hieu', so_hieu: '45-BC/X (mật)', ngay_van_ban: '2026-05-05', trich_yeu: 'Nội dung không được chép', mo_ta_ket_qua: 'Chi tiết kín', hop_le: true, nop_luc: '2026-05-05T02:00:00+00:00' },
  { nhiem_vu_id: 'NV-3', loai: 'chu_cu', noi_dung_chu: 'Đã ban hành Kế hoạch số 01\n\n(đã rà soát)', nop_luc: '2026-06-01T02:00:00+00:00' },
  { nhiem_vu_id: 'NV-4', loai: 'chu_cu', noi_dung_chu: '[Tự điền] Đã hoàn thành theo kết luận: nội dung tự điền', nop_luc: '2026-06-01T02:00:00+00:00' },
];
const DB = [
  { nhiem_vu_id: 'NV-6', loai: 'dieu_chinh_han', luc: '2026-12-08T18:30:00+00:00', noi_dung: '30/11/2026 → 30/12/2026 (gia hạn lần 2) — lý do: Chờ thẩm định' },
  { nhiem_vu_id: 'NV-6', loai: 'dieu_chinh_han', luc: '2026-11-06T02:00:00+00:00', noi_dung: '31/10/2026 → 30/11/2026 (gia hạn lần 1) — lý do: Chờ ý kiến' },
  { nhiem_vu_id: 'NV-6', loai: 'giao_viec', luc: '2026-05-02T02:00:00+00:00', noi_dung: 'không liên quan' },
];
const THAM_SO = { loai: 'KL_BTV', tu: '2026-01-01', den: HOM_NAY };
const ghiChuCua = (th) => Object.entries(th).filter(([o, x]) => /^A\d+$/.test(o) && typeof x === 'string' && /^\d\. /.test(x)).map(([, x]) => x);
const tao = (them = {}) => taoTongHopVanBan({ ...THAM_SO, rows: locTheoLoai(ROWS, THAM_SO), minhChung: MC, dienBien: DB, tenLoai: 'Kết luận Hội nghị Ban Thường vụ', homNay: HOM_NAY,
  gioPhut: '08 giờ 06 phút', tenDonVi: 'Đơn vị thử', phamVi: '', ...them });

test('lọc theo loại văn bản và khoảng ngày ban hành; số đếm xem trước; tên tệp', () => {
  const chon = locTheoLoai(ROWS, THAM_SO);
  assert.deepEqual(chon.map((r) => r.ma), ['NV-1', 'NV-2', 'NV-3', 'NV-4', 'NV-5', 'NV-6', 'NV-7', 'NV-8']);
  assert.deepEqual(demXemTruoc(chon), { tong: 8, xong: 4, chua: 4, cham: 1, han: 3, chamGoc: 0, vanBan: 3 });
  assert.deepEqual(demXemTruoc(chon, { homNay: HOM_NAY, chamTheoHanGoc: true }), { tong: 8, xong: 4, chua: 4, cham: 2, han: 2, chamGoc: 1, vanBan: 3 }, 'NV-6 đã gia hạn, đã qua hạn ban đầu 31/10');
  assert.equal(locTheoLoai(ROWS, { loai: 'KL_BTV', tu: '', den: HOM_NAY }).length, 9, 'không điền từ ngày = từ đầu dữ liệu');
  assert.equal(tenTep('KL_BTV', HOM_NAY), 'tong-hop-nhiem-vu-kl-btv-den-10-12-2026.xlsx');
  assert.equal(khoangChu('2026-01-01', HOM_NAY), 'từ ngày 01/01/2026 đến ngày 10/12/2026');
  assert.equal(khoangChu('', HOM_NAY), 'đến ngày 10/12/2026');
});

test('chuẩn bị: nhóm Kết luận / Thông báo kết luận / Văn bản khác, xếp theo số mục, tình trạng, kết quả và tiến độ nguyên văn', () => {
  const { nhom, ds } = chuanBi({ rows: locTheoLoai(ROWS, THAM_SO), minhChung: MC, dienBien: DB, loai: 'KL_BTV', tenLoai: 'Kết luận Hội nghị Ban Thường vụ' });
  assert.deepEqual(nhom.map((g) => [g.ma, g.trang, g.kyHieu, g.vanBan.length, g.viec.length]), [['KL', 'Kết luận', '…-KL/TU', 1, 4], ['TB', 'Thông báo kết luận', '…-TB/TU', 1, 3], ['KHAC', 'Văn bản khác', '', 1, 1]]);
  assert.deepEqual(ds.map((r) => r.ma), ['NV-2', 'NV-1', 'NV-3', 'NV-4', 'NV-5', 'NV-6', 'NV-7', 'NV-8'], 'trong văn bản xếp theo số mục ở đầu nội dung');
  const r = Object.fromEntries(ds.map((x) => [x.ma, x]));
  assert.deepEqual(ds.map((x) => x.tt), ['xong', 'xong', 'xong', 'xong', 'han', 'han', 'cham', 'han']);
  assert.equal(r['NV-1'].ket_qua, '12/BC-A, ngày 30/03/2026: Báo cáo kết quả. Đã xong', 'minh chứng nộp lặp cùng số hiệu và minh chứng bị trả lại không ghi');
  assert.equal(r['NV-2'].ket_qua, '45-BC/X (mật), ngày 05/05/2026', 'văn bản mật: không chép trích yếu, mô tả');
  assert.equal(r['NV-3'].ket_qua, 'Đã ban hành Kế hoạch số 01\n(đã rà soát)');
  assert.equal(r['NV-4'].ket_qua, 'Đã hoàn thành theo kết luận.');
  assert.deepEqual([r['NV-1'].ngay_ht, r['NV-3'].ngay_ht, r['NV-4'].ngay_ht, r['NV-5'].ngay_ht], ['2026-04-01', '2026-06-01', null, null], 'ngày ước tính không ghi là ngày hoàn thành; ngày theo lịch sử cập nhật thì ghi');
  assert.deepEqual(ds.map((x) => x.kq), ['cham', 'dung', 'khong_han', 'khong_ngay', null, null, null, null], 'đúng hạn, chậm theo hạn ban đầu và ngày hoàn thành cụ thể');
  assert.deepEqual([r['NV-2'].han, r['NV-2'].han_goc, r['NV-2'].so_ngay_cham, r['NV-3'].han_goc, r['NV-3'].han_bs, r['NV-1'].so_ngay_cham], ['2026-05-10', '2026-05-01', 4, null, 'NHAP_TEP', null]);
  assert.deepEqual(demXong(ds), { dung: 1, cham: 1, khongHan: 1, khongNgay: 1, xet: 2 });
  assert.equal(r['NV-5'].ket_qua, 'Kết quả đã báo cáo đến 09/10/2026: Đang soạn dự thảo');
  assert.equal(r['NV-6'].ket_qua, 'Gia hạn lần 1 (ngày 06/11/2026), từ 31/10/2026 đến 30/11/2026; lý do: Chờ ý kiến\nGia hạn lần 2 (ngày 09/12/2026), từ 30/11/2026 đến 30/12/2026; lý do: Chờ thẩm định\nVướng mắc: Thiếu kinh phí',
    'ngày gia hạn theo giờ Việt Nam (18:30 UTC ngày 8 = ngày 9)');
  assert.deepEqual([r['NV-6'].gia_han, r['NV-6'].han_dau, r['NV-5'].han_dau], [2, '2026-10-31', null]);
  assert.equal(r['NV-7'].ket_qua, 'Văn bản triển khai: Đã có Công văn số 9');
  assert.equal(r['NV-8'].ket_qua, 'Chưa có cập nhật tiến độ trên hệ thống.');
  assert.deepEqual([r['NV-1'].co_quan, r['NV-3'].co_quan, coQuan('  '), dmy('2026-03-01')], ['Đơn vị A', CHUA_GHI, CHUA_GHI, '01/03/2026']);
  assert.deepEqual(dem(ds), { tong: 8, xong: 4, chua: 4, cham: 1, han: 3 });
});

test('việc chưa hoàn thành chia ba nhóm theo mức chậm; chữ tình trạng; chữ gia hạn', () => {
  const { ds } = chuanBi({ rows: locTheoLoai(ROWS, THAM_SO), minhChung: MC, dienBien: DB, loai: 'KL_BTV', tenLoai: 'x' });
  const nhom = nhomChuaXong(ds);
  assert.deepEqual(nhom.map((g) => [g.ky, g.viec.map((x) => x.ma)]), [['A', ['NV-7']], ['B', ['NV-6']], ['C', ['NV-5', 'NV-8']]], 'việc chưa có hạn xếp cuối nhóm C');
  const r = Object.fromEntries(ds.map((x) => [x.ma, x]));
  assert.deepEqual(tinhTrangChua(r['NV-7'], HOM_NAY), ['Quá hạn 5 ngày', 'do']);
  assert.deepEqual(tinhTrangChua(r['NV-5'], HOM_NAY), ['Còn 5 ngày', 'vang']);
  assert.deepEqual(tinhTrangChua(r['NV-6'], HOM_NAY), ['Còn 20 ngày', '']);
  assert.deepEqual(tinhTrangChua({ ...r['NV-5'], han: HOM_NAY }, HOM_NAY), ['Đến hạn trong ngày', 'vang']);
  assert.deepEqual(tinhTrangChua(r['NV-8'], HOM_NAY), ['Chưa có hạn xử lý', '']);
  assert.deepEqual(tinhTrangChua({ tt: 'han', han: '2026-12-31', nhom_dem: 'THUONG_XUYEN' }, HOM_NAY), ['Nhiệm vụ thường xuyên', '']);
  assert.equal(chuGiaHan(r['NV-6']), '2 lần\nHạn ban đầu:\n31/10/2026');
  assert.equal(chuGiaHan(r['NV-5']), null);
});

test('v3.42 — hạn ban đầu: quy tắc xét đúng hạn, chậm; bốn nhóm việc đã hoàn thành; lựa chọn tính việc đã gia hạn là chậm khi đã qua hạn ban đầu', () => {
  assert.deepEqual([hanGocCua({ han_xu_ly: '2026-05-01' }), hanGocCua({ han_xu_ly: '2026-05-01', han_goc: null }), hanGocCua({ han_xu_ly: '2026-05-10', han_goc: '2026-05-01' })],
    ['2026-05-01', null, '2026-05-01'], 'cơ sở dữ liệu chưa có cột han_goc thì hạn hiện tại là hạn ban đầu');
  const mot = (o, lc) => chuanBi({ rows: [o], loai: 'KL_BTV', tenLoai: 'x', homNay: HOM_NAY, ...lc }).ds[0];
  const lichSu = mot(xong({ ma: 'NV-31', so_ket_luan: '10-KL/TU', han_xu_ly: '2026-04-10', ngay_hoan_thanh: '2026-04-10', ngay_hoan_thanh_bo_sung: 'LICH_SU' }));
  assert.deepEqual([lichSu.kq, lichSu.ngay_ht], ['dung', '2026-04-10'], 'ngày theo lịch sử cập nhật là ngày ghi hoàn thành trên hệ thống: vẫn xét; hoàn thành đúng ngày hạn là đúng hạn');
  assert.equal(mot(xong({ ma: 'NV-32', so_ket_luan: '10-KL/TU', han_xu_ly: null, ngay_hoan_thanh: '2026-04-10' })).kq, 'khong_han');
  assert.equal(mot(xong({ ma: 'NV-33', so_ket_luan: '10-KL/TU', ngay_hoan_thanh: null })).kq, 'khong_ngay');
  const { ds } = chuanBi({ rows: locTheoLoai(ROWS, THAM_SO), minhChung: MC, dienBien: DB, loai: 'KL_BTV', tenLoai: 'x', homNay: HOM_NAY });
  assert.deepEqual(nhomDaXong(ds.filter((x) => x.tt === 'xong')).map((g) => [g.ky, g.viec.map((x) => x.ma)]), [['A', ['NV-2']], ['B', ['NV-1']], ['C', ['NV-3']], ['D', ['NV-4']]]);
  const r = Object.fromEntries(ds.map((x) => [x.ma, x]));
  assert.deepEqual([ketQuaHan(r['NV-2']), ketQuaHan(r['NV-1']), ketQuaHan(r['NV-3']), ketQuaHan(r['NV-4'])],
    [['Chậm 4 ngày', 'do'], ['Đúng hạn', 'xanh'], ['Không có hạn ở bản gốc\n(hạn 31/12/2026 tự điền khi nhập tệp)', ''], ['Chưa có ngày hoàn thành cụ thể', '']]);
  assert.deepEqual(ketQuaHan({ kq: 'khong_han', han: '2026-11-20', han_bs: 'QUAN_TRI' }), ['Không có hạn ở bản gốc\n(hạn 20/11/2026 do quản trị hệ thống bổ sung)', '']);
  assert.deepEqual(ketQuaHan({ kq: 'khong_han', han: null }), ['Nhiệm vụ không có hạn', '']);
  assert.equal(chuDungCham({ dung: 3, cham: 0, khongHan: 0, khongNgay: 0, xet: 3 }), '3 nhiệm vụ hoàn thành đúng hạn, không có nhiệm vụ hoàn thành chậm');
  assert.equal(chuDungCham({ dung: 0, cham: 0, khongHan: 2, khongNgay: 0, xet: 0 }), 'chưa có nhiệm vụ nào xét được đúng hạn, chậm; 2 nhiệm vụ không có hạn ban đầu không xét đúng hạn, chậm');
  assert.equal(cauDaXong({}, 0, { tenLoai: 'Công văn', homNay: HOM_NAY }), 'Đến ngày 10/12/2026 chưa có nhiệm vụ nào thuộc loại văn bản Công văn hoàn thành.');
  // Lựa chọn (b): chỉ việc đã được gia hạn (hạn hiện tại sau hạn ban đầu) mà đã qua hạn ban đầu; việc thường xuyên, chưa gia hạn, đã quá hạn theo hạn hiện tại không đổi
  const lc = { homNay: HOM_NAY, chamTheoHanGoc: true }; const mo = (o) => tinhTrangDong(v({ ma: 'NV-40', so_ket_luan: '20-TB/TU', ...o }), lc);
  assert.deepEqual(mo({ han_xu_ly: '2026-12-30', han_goc: '2026-10-31' }), { tt: 'cham', chamGoc: true });
  assert.deepEqual(mo({ han_xu_ly: '2026-12-30', han_goc: '2026-12-20' }), { tt: 'han', chamGoc: false }, 'chưa qua hạn ban đầu');
  assert.deepEqual(mo({ han_xu_ly: '2026-12-30', han_goc: '2026-12-30' }), { tt: 'han', chamGoc: false }, 'chưa gia hạn');
  assert.deepEqual(mo({ han_xu_ly: '2026-12-30', han_goc: '2026-10-31', nhom_dem: 'THUONG_XUYEN' }), { tt: 'han', chamGoc: false });
  assert.deepEqual(mo({ han_xu_ly: '2026-12-05', han_goc: '2026-10-31', nhom_dem: 'QUA_HAN' }), { tt: 'cham', chamGoc: false }, 'đã quá hạn theo hạn hiện tại');
  assert.deepEqual(tinhTrangDong(v({ ma: 'NV-41', so_ket_luan: '20-TB/TU', han_xu_ly: '2026-12-30', han_goc: '2026-10-31' }), { homNay: HOM_NAY }), { tt: 'han', chamGoc: false }, 'mặc định không bật');
  const b = chuanBi({ rows: locTheoLoai(ROWS, THAM_SO), minhChung: MC, dienBien: DB, loai: 'KL_BTV', tenLoai: 'x', ...lc }).ds;
  assert.deepEqual(nhomChuaXong(b, true).map((g) => [g.ky, g.viec.map((x) => x.ma)]), [['A', ['NV-7', 'NV-6']], ['B', []], ['C', ['NV-5', 'NV-8']]]);
  const nv6 = b.find((x) => x.ma === 'NV-6');
  assert.deepEqual([nv6.cham_goc, nv6.so_ngay_qua, tinhTrangChua(nv6, HOM_NAY)], [true, 40, ['Quá hạn ban đầu 40 ngày', 'do']]);
  assert.deepEqual(dem(b), { tong: 8, xong: 4, chua: 4, cham: 2, han: 2 });
});

test('các hàm chữ: sach, trichDau, soMuc, xepTrongVanBan, tienDo, hanBanDau, ketQuaThat', () => {
  assert.equal(sach(' a\t b \r\n\r\n\r\n c\u0001 \n'), 'a  b\n c', 'chỉ bỏ khoảng trắng cuối dòng, dòng trống liên tiếp và ký tự điều khiển');
  assert.deepEqual(trichDau('Ngắn'), ['Ngắn', false]);
  const dai = `1. Tờ trình số 01 về việc xin ý kiến ${'nội dung dài '.repeat(12)}(1) Thống nhất chủ trương ${'chi tiết '.repeat(60)}`;
  const [t, cat] = trichDau(dai);
  assert.ok(cat && t.endsWith(' […]') && !t.includes('(1)') && t.length < 250, t);
  assert.deepEqual([soMuc('3.2. Báo cáo'), soMuc('12) Việc'), soMuc('Không số'), soMuc('2026 là năm')], [[3, 2], [12], null, null]);
  const d = (ma, noi_dung, stt) => ({ ma, noi_dung, stt });
  assert.deepEqual(xepTrongVanBan([d('NV-3', '2. b', 1), d('NV-2', '1.2. a', 2), d('NV-1', '1. a', 3), d('NV-4', 'không số', 0)]).map((x) => x.ma), ['NV-4', 'NV-1', 'NV-2', 'NV-3']);
  const trung = [d('NV-9', '1. a', 3), d('NV-8', '1. b', 2), d('NV-7', '2. c', 1), d('NV-6', '2. d', 4), d('NV-5', '3. e', 6), d('NV-4', '3. f', 5)];
  assert.deepEqual(xepTrongVanBan(trung).map((x) => x.ma), ['NV-7', 'NV-8', 'NV-9', 'NV-6', 'NV-4', 'NV-5'], 'từ 3 số mục trùng: giữ thứ tự trên hệ thống');
  assert.equal(tienDo({ ghi_chu: 'Bảng (cập nhật gần nhất 2026-10-09)\nKết quả đã báo cáo trên bảng theo dõi: Đã ban hành', van_ban_trien_khai: 'Đã ban hành' }, []),
    'Kết quả đã báo cáo đến 09/10/2026: Đã ban hành', 'văn bản triển khai trùng kết quả đã báo cáo thì không ghi lặp');
  assert.equal(tienDo({}, [{ loai: 'dieu_chinh_han', luc: '2026-11-01T02:00:00+00:00', noi_dung: '30/11/2026 → 15/11/2026 (rút ngắn hạn) — lý do: Theo yêu cầu' }]),
    'Điều chỉnh hạn (ngày 01/11/2026): 30/11/2026 → 15/11/2026 (rút ngắn hạn) — lý do: Theo yêu cầu');
  assert.equal(hanBanDau([]), null); assert.equal(hanBanDau(undefined), null);
  assert.equal(ketQuaThat([{ so_hieu: 'Công văn số 5, ngày 01/02/2026', ngay_van_ban: '2026-02-01', trich_yeu: 'Về việc A.' , mo_ta_ket_qua: 'Xong' }]), 'Công văn số 5, ngày 01/02/2026: Về việc A. Xong');
});

test('đo chữ: số dòng khi xuống dòng, chữ đậm rộng hơn, chiều cao hàng có trần 409 pt', () => {
  assert.equal(soDong('', 10, 11), 1); assert.equal(soDong('a\nb\nc', 10, 11), 3);
  assert.ok(rongChu('Nhiệm vụ', 11, true) > rongChu('Nhiệm vụ', 11));
  assert.equal(rongChu('ế', 11), rongChu('e', 11), 'dấu không đổi bề rộng chữ cái gốc');
  assert.ok(rongChu('ư', 11) > rongChu('u', 11));
  const cau = 'Nhiệm vụ xếp theo từng văn bản; mỗi văn bản mở đầu bằng một dòng nền xanh ghi số, ngày và số nhiệm vụ.';
  assert.ok(soDong(cau, 20, 11) > soDong(cau, 60, 11) && soDong(cau, 300, 11) === 1);
  assert.ok(soDong('x'.repeat(200), 10, 11) > 5, 'từ dài hơn ô vẫn được chia dòng');
  assert.deepEqual([caoHang(1, 11), caoHang(2, 10.5), caoHang(1000, 11)], [19, 31, 409]);
});

test('tệp .xlsx: tên trang, số liệu trang Tổng hợp, khối chậm tiến độ, ba nhóm chưa hoàn thành, danh sách có nhãn tình trạng, cơ quan trình', () => {
  const kq = tao(); const t = docTep(kq.bytes);
  assert.deepEqual(t.ten, ['Tổng hợp', 'Chưa hoàn thành', 'Đã hoàn thành', 'Kết luận', 'Thông báo kết luận', 'Văn bản khác', 'Theo cơ quan trình']);
  assert.deepEqual(kq.trang, t.ten); assert.deepEqual(kq.so, { tong: 8, xong: 4, chua: 4, cham: 1, han: 3 });
  assert.deepEqual(kq.soXong, { dung: 1, cham: 1, khongHan: 1, khongNgay: 1, xet: 2 });
  for (const [ten, p] of Object.entries(t.z)) { assert.equal(crc32(p.du), p.crc, ten); assert.ok(canDoi(chu(t.z, ten)), `XML cân đối: ${ten}`); }
  const th = t.trang['Tổng hợp'];
  assert.equal(th.A1, 'TỔNG HỢP NHIỆM VỤ THEO KẾT LUẬN HỘI NGHỊ BAN THƯỜNG VỤ');
  assert.equal(th.A3, 'Số liệu trích từ Hệ thống quản trị nhiệm vụ của Đơn vị thử lúc 08 giờ 06 phút ngày 10/12/2026');
  assert.deepEqual([th.A6, th.C6, th.E6, th.A9, th.D9, th.F10, th.F11, th.F12], [8, 4, 4, 'Thuộc 3 văn bản', 0.5, 4, 3, 1]);
  const hang = (nhan) => Number(Object.keys(th).find((k) => /^A\d+$/.test(k) && th[k] === nhan).slice(1));
  const hKL = hang('Kết luận (số …-KL/TU)'); const hCong = hang('Cộng');
  assert.deepEqual(['D', 'E', 'F', 'G', 'H', 'I'].map((c) => th[`${c}${hKL}`]), [1, 4, 4, 0, 0, 1]);
  assert.deepEqual(['D', 'E', 'F', 'G', 'H', 'I'].map((c) => th[`${c}${hCong}`]), [3, 8, 4, 4, 1, 0.5]);
  const hCham = hang('Nhiệm vụ chậm tiến độ (đã quá hạn xử lý, chưa hoàn thành)') + 2;
  assert.deepEqual(['A', 'B', 'C', 'D', 'G', 'I'].map((c) => th[`${c}${hCham}`]), [1, 'NV-7', '20-TB/TU', '1. Nội dung thử', 'Cán bộ Một', 'Quá hạn 5 ngày']);
  assert.match(t.xml['Tổng hợp'], new RegExp(`<hyperlink ref="B${hCham}" location="&apos;Thông báo kết luận&apos;!D\\d+"/>`));
  const gc = ghiChuCua(th);   // ghi chú nằm ở cột A
  assert.match(gc[0], /còn trong hạn có 1 nhiệm vụ đã được gia hạn .* và 1 nhiệm vụ đến hạn trong 7 ngày tới\./);
  assert.equal(gc[1], '2. Nhiệm vụ đã hoàn thành xét đúng hạn, chậm theo hạn ban đầu (hạn ghi lúc giao việc hoặc ở tệp gốc; không tính hạn sau gia hạn và hạn do quản trị hệ thống bổ sung) và ngày '
    + 'hoàn thành cụ thể. Trong 4 nhiệm vụ đã hoàn thành: 1 nhiệm vụ hoàn thành đúng hạn, 1 nhiệm vụ hoàn thành chậm so với hạn ban đầu; 1 nhiệm vụ không có hạn ban đầu và 1 nhiệm vụ chưa có ngày '
    + 'hoàn thành cụ thể không xét đúng hạn, chậm. Danh sách ở trang tính "Đã hoàn thành".');
  const hXong = hang('Nhiệm vụ đã hoàn thành: đúng hạn, chậm (xét theo hạn ban đầu)');   // khối số liệu đúng hạn, chậm: tiêu đề bảng ở hàng kế tiếp
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((i) => [th[`A${hXong + i}`], th[`G${hXong + i}`], th[`H${hXong + i}`]]), [['Kết quả', 'Số nhiệm vụ', 'Tỷ lệ trong số xét được'],
    ['Hoàn thành đúng hạn', 1, 0.5], ['Hoàn thành chậm so với hạn ban đầu', 1, 0.5], ['Không có hạn ban đầu (không xét đúng hạn, chậm)', 1, undefined],
    ['Chưa có ngày hoàn thành cụ thể (không xét đúng hạn, chậm)', 1, undefined], ['Cộng (đã hoàn thành)', 4, undefined]]);
  assert.match(gc[3], /^4\. Có 1 nhiệm vụ thuộc 1 văn bản .* không ghi đúng số ký hiệu \(NV-8\), xếp ở trang tính "Văn bản khác"/);
  assert.equal(gc.length, 4, 'người xuất xem được toàn bộ thì không có ghi chú phạm vi');
  const ch = t.trang['Chưa hoàn thành'];
  assert.match(ch.A2, /^Đến ngày 10\/12\/2026 còn 4 nhiệm vụ thuộc loại văn bản Kết luận Hội nghị Ban Thường vụ chưa hoàn thành, trong đó 1 nhiệm vụ chậm tiến độ \(đã quá hạn xử lý\); 1 nhiệm vụ đã được gia hạn/);
  assert.deepEqual([ch.A5, ch.A7, ch.A9], ['A. NHIỆM VỤ CHẬM TIẾN ĐỘ (ĐÃ QUÁ HẠN XỬ LÝ): 1 nhiệm vụ', 'B. NHIỆM VỤ ĐÃ ĐƯỢC GIA HẠN, HIỆN CÒN TRONG HẠN: 1 nhiệm vụ', 'C. NHIỆM VỤ CÒN TRONG HẠN, CHƯA GIA HẠN: 2 nhiệm vụ']);
  assert.deepEqual([ch.C6, ch.H6, ch.C8, ch.G8, ch.H8, ch.C10, ch.H10, ch.C11, ch.H11], ['NV-7', 'Quá hạn 5 ngày', 'NV-6', '2 lần\nHạn ban đầu:\n31/10/2026', 'Còn 20 ngày', 'NV-5', 'Còn 5 ngày', 'NV-8', 'Chưa có hạn xử lý']);
  assert.match(t.xml['Chưa hoàn thành'], /<autoFilter ref="A4:I11"\/>/);
  const kl = t.trang['Kết luận'];
  assert.equal(kl.A5, 'Kết luận số 10-KL/TU, ngày 01/03/2026 (Hội nghị lần thứ 5): tổng số 4 nhiệm vụ; đã hoàn thành 4.');
  assert.deepEqual([kl.C6, kl.G6, kl.H6, kl.I6, kl.C7, kl.G7, kl.H7, kl.I7], ['NV-2', 46143, 'Đã hoàn thành, chậm', 46147, 'NV-1', 46122, 'Đã hoàn thành, đúng hạn', 46113],
    'ngày là số ngày Excel; việc đã hoàn thành ghi hạn ban đầu (NV-2: 01/05, không phải hạn sau gia hạn 10/05)');
  assert.deepEqual([kl.C8, kl.G8, kl.H8, kl.I8, kl.C9, kl.H9, kl.I9], ['NV-3', undefined, 'Đã hoàn thành', 46174, 'NV-4', 'Đã hoàn thành', undefined], 'không có hạn ở bản gốc: ô hạn trống; ngày ước tính: ô ngày trống');
  const dx = t.trang['Đã hoàn thành'];
  assert.equal(dx.A2, 'Đến ngày 10/12/2026 có 4 nhiệm vụ thuộc loại văn bản Kết luận Hội nghị Ban Thường vụ đã hoàn thành: 1 nhiệm vụ hoàn thành đúng hạn, 1 nhiệm vụ hoàn thành chậm so với hạn ban đầu; '
    + '1 nhiệm vụ không có hạn ban đầu và 1 nhiệm vụ chưa có ngày hoàn thành cụ thể không xét đúng hạn, chậm.');
  assert.deepEqual([dx.A5, dx.A7, dx.A9, dx.A11], ['A. HOÀN THÀNH CHẬM SO VỚI HẠN BAN ĐẦU: 1 nhiệm vụ', 'B. HOÀN THÀNH ĐÚNG HẠN: 1 nhiệm vụ',
    'C. KHÔNG CÓ HẠN BAN ĐẦU (KHÔNG XÉT ĐÚNG HẠN, CHẬM): 1 nhiệm vụ', 'D. CHƯA CÓ NGÀY HOÀN THÀNH CỤ THỂ (KHÔNG XÉT ĐÚNG HẠN, CHẬM): 1 nhiệm vụ']);
  assert.deepEqual([dx.C6, dx.F6, dx.G6, dx.H6, dx.C8, dx.F8, dx.G8, dx.H8], ['NV-2', 46143, 46147, 'Chậm 4 ngày', 'NV-1', 46122, 46113, 'Đúng hạn']);
  assert.deepEqual([dx.C10, dx.F10, dx.G10, dx.H10, dx.C12, dx.G12, dx.H12], ['NV-3', undefined, 46174, 'Không có hạn ở bản gốc\n(hạn 31/12/2026 tự điền khi nhập tệp)', 'NV-4', undefined, 'Chưa có ngày hoàn thành cụ thể']);
  assert.equal(dx.I6, '45-BC/X (mật), ngày 05/05/2026');
  assert.match(t.xml['Đã hoàn thành'], /<autoFilter ref="A4:I12"\/>/);
  assert.match(t.xml['Đã hoàn thành'], /<hyperlink ref="C6" location="&apos;Kết luận&apos;!D6"\/>/);
  const tb = t.trang['Thông báo kết luận'];
  assert.equal(tb.A5, 'Thông báo kết luận số 20-TB/TU, ngày 01/05/2026 (Hội nghị lần thứ 7): tổng số 3 nhiệm vụ; đã hoàn thành 0; chưa hoàn thành 3 (trong đó chậm tiến độ 1).');
  assert.deepEqual([tb.H6, tb.H8], ['Chưa hoàn thành, còn trong hạn', 'Chưa hoàn thành, chậm tiến độ (quá hạn)']);
  assert.equal(t.trang['Văn bản khác'].A5, 'Văn bản không có, ngày 01/06/2026: tổng số 1 nhiệm vụ; đã hoàn thành 0; chưa hoàn thành 1.');
  const cq = t.trang['Theo cơ quan trình'];
  assert.deepEqual([cq.B5, cq.C5, cq.B6, cq.B7, cq.A8, cq.C8, cq.D8, cq.E8, cq.F8], ['Đơn vị A', 6, 'Đơn vị B', CHUA_GHI, 'Cộng', 8, 4, 4, 1], 'chưa ghi cơ quan trình xếp cuối');
});

test('loại văn bản chỉ có một nhóm: một trang danh sách, không có bảng chia theo nhóm; người xuất không xem được toàn bộ thì có ghi chú phạm vi', () => {
  const p = { loai: 'CONG_VAN', tu: '', den: HOM_NAY };
  const kq = taoTongHopVanBan({ ...p, rows: locTheoLoai(ROWS, p), minhChung: [], dienBien: [], tenLoai: 'Công văn', homNay: HOM_NAY, gioPhut: '09 giờ 00 phút', tenDonVi: 'Đơn vị thử', phamVi: 'việc của phòng đồng chí' });
  const t = docTep(kq.bytes); const th = t.trang['Tổng hợp'];
  assert.deepEqual(t.ten, ['Tổng hợp', 'Chưa hoàn thành', 'Đã hoàn thành', 'Danh sách nhiệm vụ', 'Theo cơ quan trình']);
  assert.equal(th.A2, 'Văn bản ban hành đến ngày 10/12/2026');
  assert.ok(!Object.values(th).includes('Chia theo nhóm văn bản'));
  assert.ok(Object.values(th).includes('Không có nhiệm vụ chậm tiến độ (quá hạn).'));
  assert.ok(Object.values(th).some((x) => typeof x === 'string' && x.endsWith('Số liệu chỉ gồm các nhiệm vụ người xuất tệp được xem trên hệ thống: việc của phòng đồng chí.')));
  assert.equal(t.trang['Danh sách nhiệm vụ'].A1, 'NHIỆM VỤ THEO CÔNG VĂN');
  assert.equal(t.trang['Danh sách nhiệm vụ'].A5, 'Văn bản 5-CV/VP, ngày 01/03/2026: tổng số 1 nhiệm vụ; đã hoàn thành 0; chưa hoàn thành 1.');
  assert.equal(t.trang['Chưa hoàn thành'].A5, 'A. NHIỆM VỤ CHẬM TIẾN ĐỘ (ĐÃ QUÁ HẠN XỬ LÝ): không có');
  assert.equal(t.trang['Chưa hoàn thành'].A2, 'Đến ngày 10/12/2026 còn 1 nhiệm vụ thuộc loại văn bản Công văn chưa hoàn thành, trong đó không có nhiệm vụ chậm tiến độ (quá hạn); không có nhiệm vụ đã được gia hạn.');
  const gc = ghiChuCua(th);
  assert.ok(gc[0].endsWith('Trong số nhiệm vụ chưa hoàn thành còn trong hạn không có nhiệm vụ nào đã được gia hạn; không có nhiệm vụ nào đến hạn trong 7 ngày tới.'), gc[0]);
  assert.equal(gc[1], '2. Chưa có nhiệm vụ nào hoàn thành.');
  assert.equal(t.trang['Đã hoàn thành'].A2, 'Đến ngày 10/12/2026 chưa có nhiệm vụ nào thuộc loại văn bản Công văn hoàn thành.');
  assert.deepEqual([5, 6, 7, 8].map((h) => t.trang['Đã hoàn thành'][`A${h}`].split(': ')[1]), ['không có', 'không có', 'không có', 'không có']);
  assert.ok(!Object.values(th).concat(Object.values(t.trang['Chưa hoàn thành']), Object.values(t.trang['Đã hoàn thành'])).some((x) => typeof x === 'string' && /(^|\D)0 nhiệm vụ/.test(x)), 'không viết "0 nhiệm vụ"');
});

test('loại văn bản không còn nhiệm vụ chưa hoàn thành: trang "Chưa hoàn thành" ghi rõ không còn, ba nhóm đều "không có"', () => {
  const p = { ...THAM_SO, den: '2026-04-30' };   // chỉ còn văn bản 10-KL/TU, cả 4 nhiệm vụ đã hoàn thành
  const kq = tao({ ...p, rows: locTheoLoai(ROWS, p) }); const t = docTep(kq.bytes);
  assert.deepEqual(kq.so, { tong: 4, xong: 4, chua: 0, cham: 0, han: 0 });
  const ch = t.trang['Chưa hoàn thành'];
  assert.equal(ch.A2, 'Đến ngày 10/12/2026 không còn nhiệm vụ nào thuộc loại văn bản Kết luận Hội nghị Ban Thường vụ chưa hoàn thành.');
  assert.deepEqual([ch.A5, ch.A6, ch.A7], ['A. NHIỆM VỤ CHẬM TIẾN ĐỘ (ĐÃ QUÁ HẠN XỬ LÝ): không có', 'B. NHIỆM VỤ ĐÃ ĐƯỢC GIA HẠN, HIỆN CÒN TRONG HẠN: không có', 'C. NHIỆM VỤ CÒN TRONG HẠN, CHƯA GIA HẠN: không có']);
  assert.ok(Object.values(t.trang['Tổng hợp']).includes('Không có nhiệm vụ chậm tiến độ (quá hạn).'));
  const gc = ghiChuCua(t.trang['Tổng hợp']);
  assert.equal(gc[0], '1. Chậm tiến độ (quá hạn) là nhiệm vụ đã qua hạn xử lý mà chưa hoàn thành, tính đến ngày trích số liệu.', 'không còn việc trong hạn thì bỏ câu về gia hạn, sắp đến hạn');
  assert.match(gc[1], /Trong 4 nhiệm vụ đã hoàn thành: 1 nhiệm vụ hoàn thành đúng hạn, 1 nhiệm vụ hoàn thành chậm so với hạn ban đầu; .* Danh sách ở trang tính "Đã hoàn thành"\.$/);
  for (const [ten, x] of Object.entries(t.z)) assert.ok(canDoi(chu(t.z, ten)) && crc32(x.du) === x.crc, ten);
});

test('ghi chú khi một vế bằng 0: không có việc gia hạn nhưng có việc sắp đến hạn; mọi việc hoàn thành đều đúng hạn; việc hoàn thành chỉ có ngày bổ sung', () => {
  const p = { loai: 'NQ_BCH', tu: '', den: HOM_NAY };
  const rows = [xong({ ma: 'NV-21', van_ban_loai: 'NQ_BCH', so_ket_luan: '3-NQ/TU', han_xu_ly: '2026-04-10', ngay_hoan_thanh: '2026-04-01' }),
    v({ ma: 'NV-22', van_ban_loai: 'NQ_BCH', so_ket_luan: '3-NQ/TU', han_xu_ly: '2026-12-15', stt_van_ban: 2 })];
  const mot = (r) => ghiChuCua(docTep(taoTongHopVanBan({ ...p, rows: r, minhChung: [], dienBien: [], tenLoai: 'Nghị quyết', homNay: HOM_NAY, gioPhut: '09 giờ 00 phút', tenDonVi: 'Đơn vị thử', phamVi: '' }).bytes).trang['Tổng hợp']);
  let gc = mot(rows);
  assert.ok(gc[0].endsWith('còn trong hạn không có nhiệm vụ nào đã được gia hạn; có 1 nhiệm vụ đến hạn trong 7 ngày tới.'), gc[0]);
  assert.ok(gc[1].endsWith('Trong 1 nhiệm vụ đã hoàn thành: 1 nhiệm vụ hoàn thành đúng hạn, không có nhiệm vụ hoàn thành chậm. Danh sách ở trang tính "Đã hoàn thành".'), gc[1]);
  gc = mot([xong({ ma: 'NV-23', van_ban_loai: 'NQ_BCH', so_ket_luan: '3-NQ/TU', han_xu_ly: '2026-04-10', ngay_hoan_thanh: '2026-04-20' }),
    v({ ma: 'NV-24', van_ban_loai: 'NQ_BCH', so_ket_luan: '3-NQ/TU', han_xu_ly: '2026-12-30', so_lan_gia_han: 1, stt_van_ban: 2 })]);
  assert.ok(gc[0].endsWith('còn trong hạn có 1 nhiệm vụ đã được gia hạn (hạn ban đầu ghi ở trang tính Chưa hoàn thành); không có nhiệm vụ nào đến hạn trong 7 ngày tới.'), gc[0]);
  assert.ok(gc[1].endsWith('Trong 1 nhiệm vụ đã hoàn thành: không có nhiệm vụ hoàn thành đúng hạn, 1 nhiệm vụ hoàn thành chậm so với hạn ban đầu. Danh sách ở trang tính "Đã hoàn thành".'), gc[1]);
  gc = mot([xong({ ma: 'NV-25', van_ban_loai: 'NQ_BCH', so_ket_luan: '3-NQ/TU', ngay_hoan_thanh: '2026-04-20', ngay_hoan_thanh_bo_sung: 'UOC_TINH' })]);
  assert.ok(gc[1].endsWith('Trong 1 nhiệm vụ đã hoàn thành: chưa có nhiệm vụ nào xét được đúng hạn, chậm; 1 nhiệm vụ chưa có ngày hoàn thành cụ thể không xét đúng hạn, chậm. Danh sách ở trang tính "Đã hoàn thành".'), gc[1]);
});

test('v3.42 — lựa chọn tính nhiệm vụ đã gia hạn là chậm tiến độ khi đã qua hạn ban đầu: số liệu, tên nhóm, câu chữ của tệp', () => {
  const kq = tao({ chamTheoHanGoc: true }); const t = docTep(kq.bytes); const th = t.trang['Tổng hợp']; const ch = t.trang['Chưa hoàn thành'];
  assert.deepEqual(kq.so, { tong: 8, xong: 4, chua: 4, cham: 2, han: 2 });
  assert.deepEqual([th.F10, th.F11, th.F12], [4, 2, 2], 'cơ cấu: đã hoàn thành, còn trong hạn, chậm tiến độ');
  assert.ok(Object.values(th).includes('Nhiệm vụ chậm tiến độ (chưa hoàn thành, đã quá hạn; nhiệm vụ đã gia hạn tính theo hạn ban đầu)'));
  const gc = ghiChuCua(th);
  assert.equal(gc[0], '1. Chậm tiến độ là nhiệm vụ chưa hoàn thành đã quá hạn, tính đến ngày trích số liệu; nhiệm vụ đã được gia hạn tính theo hạn ban đầu (lựa chọn khi xuất tệp), có 1 nhiệm vụ như vậy.'
    + ' Trong số nhiệm vụ chưa hoàn thành còn trong hạn không có nhiệm vụ nào đã gia hạn mà chưa qua hạn ban đầu; có 1 nhiệm vụ đến hạn trong 7 ngày tới.');
  assert.equal(ch.A2, 'Đến ngày 10/12/2026 còn 4 nhiệm vụ thuộc loại văn bản Kết luận Hội nghị Ban Thường vụ chưa hoàn thành, trong đó 2 nhiệm vụ chậm tiến độ (đã quá hạn; nhiệm vụ đã gia hạn tính '
    + 'theo hạn ban đầu); không có nhiệm vụ đã gia hạn mà chưa qua hạn ban đầu.');
  assert.deepEqual([ch.A5, ch.A8, ch.A9], ['A. NHIỆM VỤ CHẬM TIẾN ĐỘ (ĐÃ QUÁ HẠN; NHIỆM VỤ ĐÃ GIA HẠN TÍNH THEO HẠN BAN ĐẦU): 2 nhiệm vụ', 'B. NHIỆM VỤ ĐÃ ĐƯỢC GIA HẠN, CHƯA QUA HẠN BAN ĐẦU: không có',
    'C. NHIỆM VỤ CÒN TRONG HẠN, CHƯA GIA HẠN: 2 nhiệm vụ']);
  assert.deepEqual([ch.C6, ch.H6, ch.C7, ch.G7, ch.H7], ['NV-7', 'Quá hạn 5 ngày', 'NV-6', '2 lần\nHạn ban đầu:\n31/10/2026', 'Quá hạn ban đầu 40 ngày']);
  assert.equal(t.trang['Thông báo kết luận'].H7, 'Chưa hoàn thành, chậm tiến độ (quá hạn)', 'NV-6 ở trang danh sách');
  for (const [ten, x] of Object.entries(t.z)) assert.ok(canDoi(chu(t.z, ten)) && crc32(x.du) === x.crc, ten);
});
