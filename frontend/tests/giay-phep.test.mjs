// v3.40 (migration 0148 — docs/BO-CAI.md đợt 1): phần thuần của Quản trị › Giấy phép và việc kiểm giấy phép ở bản đã cài cho đơn vị khác.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { soNgayConLai, trangThaiGiayPhep, tomTatGiayPhep, sapXepGiayPhep, duocQuanLyGiayPhep } from '../src/lib/giay-phep.js';
import { kiemGiayPhep, trangDungHtml, KHOA_LUU } from '../src/lib/giay-phep-don-vi.js';

const HOM_NAY = '2026-12-10';
const gp = (them) => ({ id: 'x', ten_don_vi: 'Đơn vị', bi_khoa: false, het_han: null, ma_cai_dat: null, tao_luc: '2026-12-01T00:00:00Z', ...them });

test('trạng thái giấy phép: khoá xét trước hạn; hết hạn tính từ ngày sau ngày hạn; còn 30 ngày trở xuống thì báo sắp hết', () => {
  assert.equal(soNgayConLai(null, HOM_NAY), null);
  assert.equal(soNgayConLai('2026-12-10', HOM_NAY), 0);
  assert.equal(soNgayConLai('2026-12-09', HOM_NAY), -1);
  assert.deepEqual(trangThaiGiayPhep(gp({}), HOM_NAY), { ma: 'hieu-luc', nhan: 'Hiệu lực', lop: 'tt-xong' });
  assert.equal(trangThaiGiayPhep(gp({ het_han: '2027-06-30' }), HOM_NAY).ma, 'hieu-luc');
  assert.deepEqual(trangThaiGiayPhep(gp({ het_han: '2026-12-25' }), HOM_NAY), { ma: 'sap-het', nhan: 'Còn 15 ngày', lop: 'tt-cho' });
  assert.equal(trangThaiGiayPhep(gp({ het_han: '2026-12-10' }), HOM_NAY).nhan, 'Hết hạn hôm nay');
  assert.deepEqual(trangThaiGiayPhep(gp({ het_han: '2026-12-09' }), HOM_NAY), { ma: 'het-han', nhan: 'Hết hạn', lop: 'tt-qua' });
  assert.equal(trangThaiGiayPhep(gp({ bi_khoa: true, het_han: '2026-12-09' }), HOM_NAY).ma, 'khoa');
});

test('thẻ Giấy phép: chỉ quản trị hệ thống của hệ thống gốc; bản sản phẩm ở đơn vị khác không có', () => {
  assert.equal(duocQuanLyGiayPhep({ quan_tri_he_thong: true }, false), true);
  assert.equal(duocQuanLyGiayPhep({ quan_tri_he_thong: true }, true), false);
  assert.equal(duocQuanLyGiayPhep({ quan_tri_he_thong: false, role_group: 'A1' }, false), false);
  assert.equal(duocQuanLyGiayPhep(null, false), false);
});

test('tóm tắt và sắp xếp: việc cần để ý lên trước, rồi mới nhất trước', () => {
  const ds = [gp({ id: 'a', tao_luc: '2026-12-01' }), gp({ id: 'b', het_han: '2026-12-01', ma_cai_dat: 'u1' }), gp({ id: 'c', bi_khoa: true }),
    gp({ id: 'd', het_han: '2026-12-20', ma_cai_dat: 'u2' }), gp({ id: 'e', tao_luc: '2026-12-05' })];
  assert.deepEqual(tomTatGiayPhep(ds, HOM_NAY), { tong: 5, 'hieu-luc': 2, 'sap-het': 1, 'het-han': 1, khoa: 1, daKichHoat: 2 });
  assert.deepEqual(sapXepGiayPhep(ds, HOM_NAY).map((g) => g.id), ['b', 'd', 'c', 'e', 'a']);
});

const UUID = '123e4567-e89b-42d3-a456-426614174000';
const MAY_CHU = 'https://goc.supabase.co/functions/v1/bo-cai-uy-quyen';
const luuGia = (dau = {}) => { const d = { ...dau }; return { d, getItem: (k) => d[k] ?? null, setItem: (k, v) => { d[k] = v; } }; };
const goiGia = (tl) => { const ds = []; const goi = async (url, tc) => { ds.push({ url, than: JSON.parse(tc.body) }); if (tl instanceof Error) throw tl; return { ok: true, json: async () => tl }; }; return { goi, ds }; };

test('bản của hệ thống gốc (không có máy chủ giấy phép) không kiểm gì; bản sản phẩm chưa có mã cài đặt thì dừng', async () => {
  assert.deepEqual(await kiemGiayPhep({ mayChu: '', maCaiDat: '', luu: luuGia() }), { duoc: true });
  assert.deepEqual(await kiemGiayPhep({ mayChu: MAY_CHU, maCaiDat: '@@GP_MA_CAI_DAT@@', luu: luuGia() }), { duoc: false, lyDo: 'chua-kich-hoat' });
});

test('hỏi máy chủ bằng mã cài đặt; kết quả tốt dùng lại 12 giờ; bị khoá, hết hạn thì dừng và không dùng kết quả nhớ để cho qua', async () => {
  const luu = luuGia(); const tot = goiGia({ ok: true, hieu_luc: true, het_han: '2027-06-30' });
  assert.deepEqual(await kiemGiayPhep({ mayChu: MAY_CHU, maCaiDat: UUID, goi: tot.goi, luu, bayGio: 1000 }), { duoc: true, hetHan: '2027-06-30' });
  assert.deepEqual(tot.ds[0], { url: MAY_CHU, than: { hanh_dong: 'kiem-tra', ma_cai_dat: UUID } });
  assert.equal((await kiemGiayPhep({ mayChu: MAY_CHU, maCaiDat: UUID, goi: tot.goi, luu, bayGio: 1000 + 11 * 3600e3 })).duoc, true);
  assert.equal(tot.ds.length, 1, 'trong 12 giờ không hỏi lại');
  const khoa = goiGia({ ok: true, hieu_luc: false, ly_do: 'khoa' });
  assert.deepEqual(await kiemGiayPhep({ mayChu: MAY_CHU, maCaiDat: UUID, goi: khoa.goi, luu, bayGio: 1000 + 13 * 3600e3 }), { duoc: false, lyDo: 'khoa', hetHan: null });
  assert.equal(JSON.parse(luu.d[KHOA_LUU]).hieuLuc, false);
  // Đang bị khoá mà mất mạng: vẫn dừng (không lợi dụng việc chặn mạng để dùng tiếp).
  assert.equal((await kiemGiayPhep({ mayChu: MAY_CHU, maCaiDat: UUID, goi: goiGia(new Error('mất mạng')).goi, luu, bayGio: 1000 + 14 * 3600e3 })).duoc, false);
  // Mở khoá ở hệ thống gốc: lần hỏi sau cho dùng lại.
  assert.equal((await kiemGiayPhep({ mayChu: MAY_CHU, maCaiDat: UUID, goi: tot.goi, luu, bayGio: 1000 + 15 * 3600e3 })).duoc, true);
});

test('mất liên lạc với máy chủ giấy phép: dùng tiếp tối đa 14 ngày từ lần hỏi được gần nhất; chưa từng hỏi được thì vẫn cho dùng', async () => {
  const matMang = goiGia(new Error('mất mạng'));
  assert.deepEqual(await kiemGiayPhep({ mayChu: MAY_CHU, maCaiDat: UUID, goi: matMang.goi, luu: luuGia(), bayGio: 5 }), { duoc: true, hetHan: null });
  const luu = luuGia({ [KHOA_LUU]: JSON.stringify({ ma: UUID, luc: 0, hieuLuc: true, hetHan: null }) });
  assert.equal((await kiemGiayPhep({ mayChu: MAY_CHU, maCaiDat: UUID, goi: matMang.goi, luu, bayGio: 13 * 24 * 3600e3 })).duoc, true);
  assert.deepEqual(await kiemGiayPhep({ mayChu: MAY_CHU, maCaiDat: UUID, goi: matMang.goi, luu, bayGio: 15 * 24 * 3600e3 }), { duoc: false, lyDo: 'mat-ket-noi' });
  // Kết quả nhớ của mã cài đặt khác (cài lại) không được dùng.
  const cu = luuGia({ [KHOA_LUU]: JSON.stringify({ ma: 'ma-khac', luc: 0, hieuLuc: true }) });
  const hoi = goiGia({ ok: true, hieu_luc: true });
  await kiemGiayPhep({ mayChu: MAY_CHU, maCaiDat: UUID, goi: hoi.goi, luu: cu, bayGio: 10 });
  assert.equal(hoi.ds.length, 1);
});

test('trình duyệt cấm lưu (localStorage ném lỗi): vẫn hỏi máy chủ và trả kết quả đúng', async () => {
  const luuHong = { getItem: () => { throw new Error('cấm đọc'); }, setItem: () => { throw new Error('cấm ghi'); } };
  assert.deepEqual(await kiemGiayPhep({ mayChu: MAY_CHU, maCaiDat: UUID, goi: goiGia({ ok: true, hieu_luc: true, het_han: null }).goi, luu: luuHong, bayGio: 1 }), { duoc: true, hetHan: null });
  assert.deepEqual(await kiemGiayPhep({ mayChu: MAY_CHU, maCaiDat: UUID, goi: goiGia({ ok: true, hieu_luc: false, ly_do: 'het-han', het_han: '2026-01-01' }).goi, luu: luuHong, bayGio: 1 }),
    { duoc: false, lyDo: 'het-han', hetHan: '2026-01-01' });
  // Máy chủ trả lời sai dạng (không có ok: true) coi như mất liên lạc, không coi là bị khoá.
  assert.equal((await kiemGiayPhep({ mayChu: MAY_CHU, maCaiDat: UUID, goi: goiGia({ loi: 'qua-nhieu' }).goi, luu: luuHong, bayGio: 1 })).duoc, true);
});

test('trang thông báo dừng: câu theo lý do, tên đơn vị được thoát ký tự', () => {
  const h = trangDungHtml({ lyDo: 'het-han', hetHan: '2026-12-09' }, 'Sở <Công Thương>');
  assert.match(h, /Hệ thống tạm dừng hoạt động/);
  assert.match(h, /đã hết hạn\. Hạn dùng: 09\/12\/2026\./);
  assert.ok(h.includes('Sở &lt;Công Thương&gt;') && !h.includes('<Công'));
  assert.match(trangDungHtml({ lyDo: 'khoa' }, 'X'), /đang bị khoá/);
  assert.match(trangDungHtml({ lyDo: 'la' }, 'X'), /không ghi nhận giấy phép/);
});
