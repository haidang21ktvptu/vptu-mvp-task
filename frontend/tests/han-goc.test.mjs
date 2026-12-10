// v3.42 (migration 0149–0151, CAU-HOI Z-6): hạn ban đầu (han_goc) là căn cứ xét hoàn thành đúng hạn, chậm — nhãn, ô hạn của bảng, Tổng quan (việc cần xét),
// tệp xuất Excel danh sách, nhập Excel đánh dấu hạn tự điền, chữ của "Bổ sung dữ liệu chuyển đổi". Dữ liệu trong test là dữ liệu giả.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tenTienDoHoanThanh, ghiHanGoc, lyDoKhongXet, TEN_HAN_BO_SUNG } from '../src/lib/kl/nhan.js';
import { hanO } from '../src/lib/kl/bang-o.js';
import { khoangKy } from '../src/lib/kl/tong-quan.js';
import { theTang1, maTran } from '../src/lib/kl/tong-quan-tang.js';
import { COT_NHIEM_VU } from '../src/lib/kl/xuat.js';
import { danhGia } from '../src/lib/kl/nhap/danh-gia.js';
import { chuanDong } from '../src/lib/kl/nhap/bang.js';
import { chuDoi } from '../src/lib/kl/nhap/bo-sung.js';
import { CTX, DG } from './fixtures-nhap.mjs';

const HOM_NAY = '2026-12-10';
const xong = (o) => ({ tien_do_ma: 'HOAN_THANH', nhom_dem: 'HOAN_THANH', trang_thai: 'HOAN_THANH', ngay_ban_hanh: '2026-03-01', ...o });

test('nhãn tiến độ hoàn thành tính số ngày theo hạn ban đầu, không theo hạn sau điều chỉnh', () => {
  const r = xong({ han_xu_ly: '2026-05-10', han_goc: '2026-05-01', ngay_hoan_thanh: '2026-05-05', tien_do_hoan_thanh: 'TRE', ket_qua: 'TRE' });
  assert.equal(tenTienDoHoanThanh(r), 'Trễ 4 ngày');
  assert.equal(tenTienDoHoanThanh({ ...r, ngay_hoan_thanh: '2026-04-28', tien_do_hoan_thanh: 'TRUOC_HAN' }), 'Trước hạn 3 ngày');
  assert.equal(tenTienDoHoanThanh({ han_xu_ly: '2026-05-10', ngay_hoan_thanh: '2026-05-12', tien_do_hoan_thanh: 'TRE' }), 'Trễ 2 ngày', 'cơ sở dữ liệu chưa có han_goc: theo hạn hiện tại');
  assert.equal(tenTienDoHoanThanh(xong({ han_xu_ly: '2026-05-10', han_goc: null, ngay_hoan_thanh: '2026-05-12', tien_do_hoan_thanh: null })), '');
});

test('chữ cạnh ô hạn: hạn ban đầu khi hạn đã điều chỉnh; hạn không có ở bản gốc; lý do việc đã hoàn thành không xét đúng hạn', () => {
  assert.equal(ghiHanGoc({ han_xu_ly: '2026-05-10', han_goc: '2026-05-01' }), 'hạn ban đầu 1/5/2026');
  assert.equal(ghiHanGoc({ han_xu_ly: '2026-05-10', han_goc: '2026-05-10' }), '');
  assert.equal(ghiHanGoc({ han_xu_ly: '2026-11-20', han_goc: null, han_bo_sung: 'QUAN_TRI' }), TEN_HAN_BO_SUNG.QUAN_TRI);
  assert.match(ghiHanGoc({ han_xu_ly: '2026-11-21', han_goc: null, han_bo_sung: 'NHAP_TEP' }), /tự điền khi nhập tệp .* bản gốc không có hạn/);
  assert.equal(ghiHanGoc({ han_xu_ly: null, han_goc: '2026-05-01' }), '', 'việc không còn hạn');
  assert.equal(ghiHanGoc(null), '');
  assert.equal(lyDoKhongXet(xong({ ket_qua: 'DUNG_HAN', han_goc: '2026-05-01', ngay_hoan_thanh: '2026-05-01' })), '');
  assert.equal(lyDoKhongXet(xong({ ket_qua: 'KHONG_DANH_GIA', han_goc: null, han_bo_sung: 'QUAN_TRI', han_xu_ly: '2026-11-20', ngay_hoan_thanh: '2026-05-01' })), 'không xét đúng hạn: bản gốc không có hạn');
  assert.equal(lyDoKhongXet(xong({ ket_qua: 'KHONG_DANH_GIA', han_goc: null, ngay_hoan_thanh: '2026-05-01' })), 'không xét đúng hạn: nhiệm vụ không có hạn');
  assert.equal(lyDoKhongXet(xong({ ket_qua: 'KHONG_DANH_GIA', han_goc: '2026-05-01', ngay_hoan_thanh: '2026-05-01', ngay_hoan_thanh_bo_sung: 'UOC_TINH' })), 'không xét đúng hạn: ngày hoàn thành là ngày ước tính');
  assert.equal(lyDoKhongXet(xong({ ket_qua: 'KHONG_DANH_GIA', han_goc: '2026-05-01', ngay_hoan_thanh: null })), 'không xét đúng hạn: chưa ghi ngày hoàn thành');
  assert.equal(lyDoKhongXet({ tien_do_ma: 'DANG_THUC_HIEN', han_goc: null }), '', 'việc chưa hoàn thành');
});

test('ô hạn của bảng: việc đã hoàn thành ghi hạn ban đầu; hạn bổ sung ghi "bản gốc không có hạn"', () => {
  const r = xong({ han_xu_ly: '2026-05-10', han_goc: '2026-05-01', ngay_hoan_thanh: '2026-05-05', tien_do_hoan_thanh: 'TRE' });
  assert.deepEqual(hanO(r, HOM_NAY), { ngay: '1/5/2026', chu: 'xong 5/5 · trễ 4 ngày' });
  assert.deepEqual(hanO(xong({ han_xu_ly: '2026-11-20', han_goc: null, han_bo_sung: 'QUAN_TRI', ngay_hoan_thanh: '2026-05-05', tien_do_hoan_thanh: null }), HOM_NAY),
    { ngay: '20/11/2026', chu: 'xong 5/5 · bản gốc không có hạn' });
  assert.deepEqual(hanO(xong({ han_xu_ly: '2026-05-10', ngay_hoan_thanh: '2026-05-10', tien_do_hoan_thanh: 'DUNG_HAN' }), HOM_NAY), { ngay: '10/5/2026', chu: 'xong 10/5 · đúng hạn' });
});

test('Tổng quan: việc cần xét đúng hạn là việc có hạn ban đầu — việc hạn do quản trị hệ thống bổ sung không làm thiếu dữ liệu', () => {
  const k = khoangKy('nam', HOM_NAY);
  const co = Array.from({ length: 6 }, (_, i) => xong({ id: i + 1, han_xu_ly: '2026-06-30', han_goc: '2026-06-30', ngay_hoan_thanh: '2026-06-15', ket_qua: i < 5 ? 'DUNG_HAN' : 'TRE' }));
  const boSung = Array.from({ length: 10 }, (_, i) => xong({ id: 20 + i, han_xu_ly: '2026-07-31', han_goc: null, han_bo_sung: 'QUAN_TRI', ngay_hoan_thanh: '2026-06-20', ket_qua: 'KHONG_DANH_GIA' }));
  const t = theTang1([...co, ...boSung], k, { homNay: HOM_NAY });
  assert.deepEqual([t.xong.so, t.xong.xet, t.xong.canXet, t.xong.tyLe, t.xong.chuaXet, t.xong.thieu], [16, 6, 6, 83, 10, false]);
  const boCot = (r) => { const c = { ...r }; delete c.han_goc; delete c.han_bo_sung; return c; };
  const cu = theTang1([...co, ...boSung].map(boCot), k, { homNay: HOM_NAY });
  assert.deepEqual([cu.xong.canXet, cu.xong.tyLe, cu.xong.thieu], [16, 83, true], 'cơ sở dữ liệu chưa có han_goc: mọi việc có hạn đều cần xét — v3.42.1: vẫn ghi tỷ lệ, kèm mẫu số 6 trên 16');
  const mt = maTran([...co, ...boSung].map((r) => ({ ...r, owner_don_vi_ma: 'A', owner_don_vi_ten: 'Đơn vị A' })), k, (r) => [r.owner_don_vi_ma, r.owner_don_vi_ten, null]);
  assert.equal(mt.tong.tyLe, 83);
});

test('Xuất Excel danh sách: thêm cuối hai cột Hạn ban đầu, Ghi chú về hạn', () => {
  const ten = COT_NHIEM_VU.map((c) => c.nhan); const gt = (nhan, r) => COT_NHIEM_VU.find((c) => c.nhan === nhan).gt(r);
  assert.deepEqual(ten.slice(-2), ['Hạn ban đầu', 'Ghi chú về hạn']);
  const r = xong({ han_xu_ly: '2026-05-10', han_goc: '2026-05-01', ngay_hoan_thanh: '2026-05-05', tien_do_hoan_thanh: 'TRE', ket_qua: 'TRE' });
  assert.deepEqual([gt('Hạn ban đầu', r), gt('Ghi chú về hạn', r), gt('Tiến độ hoàn thành', r)], ['2026-05-01', '', 'Trễ 4 ngày']);
  const bs = xong({ han_xu_ly: '2026-11-21', han_goc: null, han_bo_sung: 'NHAP_TEP', ngay_hoan_thanh: '2026-11-01', ket_qua: 'KHONG_DANH_GIA' });
  assert.deepEqual([gt('Hạn ban đầu', bs), gt('Ghi chú về hạn', bs)], ['', TEN_HAN_BO_SUNG.NHAP_TEP]);
  assert.equal(gt('Ghi chú về hạn', xong({ han_goc: '2026-05-01', ngay_hoan_thanh: '2026-05-01', ngay_hoan_thanh_bo_sung: 'UOC_TINH', ket_qua: 'KHONG_DANH_GIA' })), 'không xét đúng hạn: ngày hoàn thành là ngày ước tính');
});

test('Nhập Excel: ô hạn của tệp trống, hạn do quy tắc mặc định điền → gửi han_tu_dien; tệp có hạn, việc đã xong ngoài hệ thống → không gửi', () => {
  const PL = { so_hoi_nghi: 45, so_ket_luan: '45-KL/TU', ngay_ban_hanh: '01/08/2026', chu_tri: 'Đàm Văn Sơn', nganh: '8. Kinh tế tổng hợp - Tài chính - Đầu tư - Ngân sách',
    co_quan_trinh: '6. Đảng ủy Ủy ban nhân dân tỉnh', linh_vuc_chi_tiet: 'Đầu tư công', noi_dung: 'Báo cáo tiến độ giải ngân vốn', loai_thoi_han: 'Có hạn cụ thể', tien_do: 'Chưa hoàn thành (quá hạn)' };
  const LANH_DAO = { ...DG, me: { id: 'qt', role_group: 'A1', is_chief: true } };
  const dg = (raw) => danhGia(chuanDong({ soDong: 7, raw, goc: {} }, CTX), LANH_DAO);
  const trong = dg(PL);
  assert.deepEqual([trong.ket_qua, trong.du_lieu.han_xu_ly, trong.du_lieu.han_tu_dien], ['GIAO', '2026-11-02', true], 'hạn trống: 1 tháng kể từ ngày nhập (02/10/2026), có dấu tự điền');
  const co = dg({ ...PL, han_xu_ly: '31/12/2026' });
  assert.deepEqual([co.du_lieu.han_xu_ly, co.du_lieu.han_tu_dien], ['2026-12-31', null], 'hạn ghi trong tệp: không có dấu');
  const daXong = dg({ ...PL, tien_do: 'Hoàn thành', kq_mo_ta: 'Đã ban hành Kế hoạch số 12-KH/TU' });
  assert.deepEqual([daXong.ket_qua, daXong.du_lieu.han_xu_ly, daXong.du_lieu.han_tu_dien], ['DA_XONG', null, null], 'đã xong ngoài hệ thống: không tự điền hạn');
});

test('Bổ sung dữ liệu chuyển đổi: chữ "ô: cũ → mới" của hạn ban đầu và ngày hoàn thành', () => {
  const ten = (k, v) => (['han_goc', 'ngay_hoan_thanh'].includes(k) ? v.split('-').reverse().join('/') : v);
  assert.deepEqual(chuDoi({ cu: { ngay_hoan_thanh: '2026-08-30', han_goc: '2026-07-15' }, moi: { ngay_hoan_thanh: '2026-07-20', han_goc: null } }, ten),
    ['Ngày hoàn thành: 30/08/2026 → 20/07/2026', 'Hạn ban đầu: 15/07/2026 → (không có ở bản gốc)']);
  assert.deepEqual(chuDoi({ cu: { han_goc: null }, moi: { han_goc: '2026-07-15' } }, ten), ['Hạn ban đầu: (không có ở bản gốc) → 15/07/2026']);
});
