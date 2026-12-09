'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { taoKhachCapPhep, LoiCapPhep } = require('../src/chung/cap-phep.cjs');
const { HAM_CAP_PHEP, DIA_CHI_CHUYEN_VE } = require('../src/chung/cau-hinh.cjs');
const { fetchGia } = require('./tro-giup.cjs');

test('cấu hình: gửi mã kích hoạt, nhận mã khách và địa chỉ chuyển về', async () => {
  const g = fetchGia([{ body: { ok: true, client_id: 'khach-1', redirect_uri: DIA_CHI_CHUYEN_VE } }]);
  const k = taoKhachCapPhep({ fetch: g.fetch });
  assert.deepEqual(await k.cauHinh('THU-2026-ABCD'), { clientId: 'khach-1', chuyenVe: DIA_CHI_CHUYEN_VE });
  assert.equal(g.goi[0].url, HAM_CAP_PHEP);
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
