'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { taoKhachCapPhep, LoiCapPhep } = require('../src/chung/cap-phep.cjs');
const { DIA_CHI_CHUYEN_VE } = require('../src/chung/cau-hinh.cjs');
const { MAY_CHU_GIAY_PHEP } = require('../src/chung/cho-giu.cjs');
const [THAT, THU] = MAY_CHU_GIAY_PHEP;
const { fetchGia } = require('./tro-giup.cjs');

test('cấu hình: gửi mã kích hoạt, nhận mã khách và địa chỉ chuyển về', async () => {
  const g = fetchGia([{ body: { ok: true, client_id: 'khach-1', redirect_uri: DIA_CHI_CHUYEN_VE } }]);
  const k = taoKhachCapPhep({ fetch: g.fetch });
  assert.deepEqual(await k.cauHinh('THU-2026-ABCD'), { clientId: 'khach-1', chuyenVe: DIA_CHI_CHUYEN_VE });
  assert.equal(g.goi[0].url, THAT, 'chưa chọn máy chủ: dùng hệ thống thật');
  assert.equal(g.goi[0].method, 'POST');
  assert.deepEqual(g.goi[0].than, { hanh_dong: 'cau-hinh', ma: 'THU-2026-ABCD' });
});

test('đổi mã và làm mới: tính mốc hết hạn, giữ mã làm mới cũ khi không được cấp mã mới', async () => {
  const g = fetchGia([
    { body: { ok: true, access_token: 'tc-1', refresh_token: 'lm-1', expires_in: 3600 } },
    { body: { ok: true, access_token: 'tc-2', refresh_token: null, expires_in: 10 } },
  ]);
  const k = taoKhachCapPhep({ fetch: g.fetch });
  assert.deepEqual(await k.doiMa({ ma: 'MA-THU-1234', maCapQuyen: 'c', maXacMinh: 'v', chuyenVe: DIA_CHI_CHUYEN_VE, bayGio: 1000 }), { maTruyCap: 'tc-1', maLamMoi: 'lm-1', hetHan: 1000 + 3600000 });
  assert.deepEqual(g.goi[0].than, { hanh_dong: 'doi-ma', ma: 'MA-THU-1234', code: 'c', code_verifier: 'v', redirect_uri: DIA_CHI_CHUYEN_VE });
  assert.deepEqual(await k.lamMoi({ ma: 'MA-THU-1234', maLamMoi: 'lm-1', bayGio: 0 }), { maTruyCap: 'tc-2', maLamMoi: 'lm-1', hetHan: 60000 });   // tối thiểu 60 giây
  assert.deepEqual(g.goi[1].than, { hanh_dong: 'lam-moi', ma: 'MA-THU-1234', refresh_token: 'lm-1' });
});

test('lỗi: mã sai, chưa cấu hình, máy chủ lỗi, mất mạng — đều ra câu tiếng Việt', async () => {
  const k = (ds) => taoKhachCapPhep({ fetch: fetchGia(ds).fetch });
  await assert.rejects(k([{ status: 403, body: { ok: false, loi: 'ma-khong-hop-le' } }]).cauHinh('SAI-MA-1234'), (e) => e instanceof LoiCapPhep && e.loai === 'ma' && /Mã kích hoạt không đúng/.test(e.message));
  await assert.rejects(k([{ status: 503, body: { ok: false, loi: 'chua-cau-hinh' } }]).cauHinh('x'), /chưa được cấu hình/);
  await assert.rejects(k([{ status: 502, text: 'Bad gateway' }]).cauHinh('x'), (e) => e.loai === 'mang' && /mã 502/.test(e.message));
  await assert.rejects(k([new Error('ERR_NAME_NOT_RESOLVED')]).cauHinh('x'), (e) => e.loai === 'mang' && /ERR_NAME_NOT_RESOLVED/.test(e.goc));
  await assert.rejects(k([{ status: 400, body: { ok: false, loi: 'doi-ma-that-bai' } }]).doiMa({ ma: 'x', maCapQuyen: 'c', maXacMinh: 'v', chuyenVe: 'u' }), /Mở trang cấp quyền/);
});

test('kiểm mã: hỏi hệ thống thật trước; không biết mã thì hỏi hệ thống thử; máy chủ nào nhận thì ghi nhớ và dùng tiếp', async () => {
  let daChon = null;
  const g = fetchGia([
    { status: 403, body: { ok: false, loi: 'ma-khong-hop-le', ly_do: 'khong-thay' } },
    { body: { ok: true, ten_don_vi: 'Sở Công Thương', het_han: '2027-12-31', da_kich_hoat: false } },
    { body: { ok: true, client_id: 'khach-thu', redirect_uri: DIA_CHI_CHUYEN_VE } },
  ]);
  const k = taoKhachCapPhep({ fetch: g.fetch, layDiaChi: () => daChon, luuDiaChi: (d) => { daChon = d; } });
  assert.deepEqual(await k.kiemMa('HTQT-AAAAA-BBBBB-CCCCC-DDDDD'), { tenDonVi: 'Sở Công Thương', hetHan: '2027-12-31', daKichHoat: false, diaChi: THU });
  assert.deepEqual(g.goi.map((x) => x.url), [THAT, THU]);
  assert.deepEqual(g.goi[1].than, { hanh_dong: 'kiem-ma', ma: 'HTQT-AAAAA-BBBBB-CCCCC-DDDDD' });
  assert.equal(daChon, THU);
  await k.cauHinh('HTQT-AAAAA-BBBBB-CCCCC-DDDDD');
  assert.equal(g.goi[2].url, THU, 'các lời gọi sau dùng máy chủ đã nhận mã');
  assert.equal(k.diaChi(), THU);
});

test('kiểm mã: bị khoá hoặc hết hạn thì dừng ngay với đúng lý do; máy chủ không tới được thì không kết luận mã sai', async () => {
  const k = (ds) => taoKhachCapPhep({ fetch: fetchGia(ds).fetch });
  await assert.rejects(k([{ status: 403, body: { ok: false, loi: 'ma-khong-hop-le', ly_do: 'khoa' } }]).kiemMa('x'), (e) => e.loai === 'ma' && e.lyDo === 'khoa' && /đang bị khoá/.test(e.message));
  await assert.rejects(k([{ status: 403, body: { ok: false, loi: 'ma-khong-hop-le', ly_do: 'khong-thay' } }, { status: 403, body: { ok: false, loi: 'ma-khong-hop-le', ly_do: 'het-han' } }]).kiemMa('x'), /đã hết hạn/);
  await assert.rejects(k([{ status: 403, body: { ok: false, loi: 'ma-khong-hop-le', ly_do: 'khong-thay' } }, { status: 403, body: { ok: false, loi: 'ma-khong-hop-le', ly_do: 'khong-thay' } }]).kiemMa('x'),
    (e) => e.loai === 'ma' && /Mã kích hoạt không đúng/.test(e.message));
  // Hệ thống thật chưa có hàm (404) hoặc mất mạng, hệ thống thử không biết mã → báo lỗi kết nối, không báo mã sai.
  await assert.rejects(k([{ status: 404, text: 'Not found' }, { status: 403, body: { ok: false, loi: 'ma-khong-hop-le', ly_do: 'khong-thay' } }]).kiemMa('x'),
    (e) => e.loai === 'mang' && /Chưa xác nhận được mã kích hoạt/.test(e.message) && /kiểm tra lại mã/.test(e.message));
  await assert.rejects(k([new Error('mất mạng'), new Error('mất mạng')]).kiemMa('x'), (e) => e.loai === 'mang' && /Không kết nối được/.test(e.message));
  // Hệ thống thật chưa có hàm, hệ thống thử nhận mã → dùng hệ thống thử.
  const g = fetchGia([{ status: 404, text: 'Not found' }, { body: { ok: true, ten_don_vi: 'Đơn vị thử', het_han: null, da_kich_hoat: true } }]);
  assert.deepEqual(await taoKhachCapPhep({ fetch: g.fetch }).kiemMa('x'), { tenDonVi: 'Đơn vị thử', hetHan: null, daKichHoat: true, diaChi: THU });
});

test('kích hoạt: gửi mã, mã cài đặt đã có và thông tin lần cài; mã đã dùng cho lần cài khác thì báo rõ', async () => {
  const UUID = '123e4567-e89b-42d3-a456-426614174000';
  const g = fetchGia([{ body: { ok: true, ma_cai_dat: UUID, ten_don_vi: 'Sở Công Thương', het_han: null } }, { status: 409, body: { ok: false, loi: 'da-kich-hoat' } }, { body: { ok: true, ma_cai_dat: 'sai-dang' } }]);
  const k = taoKhachCapPhep({ fetch: g.fetch, layDiaChi: () => THU });
  assert.deepEqual(await k.kichHoat({ ma: 'MA-1', thongTin: { ten_don_vi: 'Sở Công Thương', phien_ban: '1.0.0' } }), { maCaiDat: UUID, tenDonVi: 'Sở Công Thương', hetHan: null });
  assert.equal(g.goi[0].url, THU);
  assert.deepEqual(g.goi[0].than, { hanh_dong: 'kich-hoat', ma: 'MA-1', ma_cai_dat: null, thong_tin: { ten_don_vi: 'Sở Công Thương', phien_ban: '1.0.0' } });
  await assert.rejects(k.kichHoat({ ma: 'MA-1', maCaiDat: UUID }), (e) => e.loai === 'ma' && /đã dùng cho một lần cài khác/.test(e.message));
  await assert.rejects(k.kichHoat({ ma: 'MA-1' }), /không đúng dạng/);
  // Máy chủ đã ghi nhớ không còn trong danh sách được phép → quay về hệ thống thật.
  assert.equal(taoKhachCapPhep({ fetch: g.fetch, layDiaChi: () => 'https://la.example/x' }).diaChi(), THAT);
});

