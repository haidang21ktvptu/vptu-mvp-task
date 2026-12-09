'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { taoKhach, LoiSupabase, dienGiai } = require('../src/chung/supabase-api.cjs');
const { fetchGia } = require('./tro-giup.cjs');

const khach = (ds, them = {}) => { const g = fetchGia(ds); return { ...g, k: taoKhach({ fetch: g.fetch, layMa: async () => 'ma-truy-cap-thu', cho: async () => {}, ...them }) }; };

test('danh sách tổ chức và dự án: gọi đúng địa chỉ, kèm mã truy cập', async () => {
  const { k, goi } = khach([
    { body: [{ id: 'cu', slug: 'to-chuc-1', name: 'Đơn vị thử' }] },
    { body: [{ id: 'abcdefghijklmnopqrst', ref: 'abcdefghijklmnopqrst', name: 'Đơn vị thử', organization_slug: 'to-chuc-1', status: 'ACTIVE_HEALTHY', region: 'ap-southeast-1' }] },
  ]);
  assert.deepEqual(await k.dsToChuc(), [{ ma: 'to-chuc-1', ten: 'Đơn vị thử' }]);
  assert.deepEqual(await k.dsDuAn(), [{ ma: 'abcdefghijklmnopqrst', ten: 'Đơn vị thử', toChuc: 'to-chuc-1', trangThai: 'ACTIVE_HEALTHY', vung: 'ap-southeast-1' }]);
  assert.equal(goi[0].url, 'https://api.supabase.com/v1/organizations');
  assert.equal(goi[1].url, 'https://api.supabase.com/v1/projects');
  assert.equal(goi[0].headers.Authorization, 'Bearer ma-truy-cap-thu');
  assert.equal(goi[0].method, 'GET');
});

test('tạo dự án ở Singapore; vùng đó bị từ chối thì để Supabase chọn trong châu Á - Thái Bình Dương', async () => {
  const { k, goi } = khach([
    { status: 400, body: { message: 'Region ap-southeast-1 is not available' } },
    { status: 201, body: { id: 'duanmoi1234567890abc', name: 'Đơn vị thử', status: 'COMING_UP', region: 'ap-northeast-1' } },
  ]);
  const p = await k.taoDuAn({ ten: 'Đơn vị thử', toChuc: 'to-chuc-1', matKhau: 'MatKhauThu234567' });
  assert.deepEqual(p, { ma: 'duanmoi1234567890abc', ten: 'Đơn vị thử', trangThai: 'COMING_UP', vung: 'ap-northeast-1' });
  assert.deepEqual(goi[0].than, { name: 'Đơn vị thử', organization_slug: 'to-chuc-1', db_pass: 'MatKhauThu234567', region_selection: { type: 'specific', code: 'ap-southeast-1' } });
  assert.deepEqual(goi[1].than.region_selection, { type: 'smartGroup', code: 'apac' });
});

test('hết suất dự án miễn phí: báo rõ, không thử lại vùng khác', async () => {
  const { k, goi } = khach([{ status: 400, body: { message: 'The following organization members have reached their maximum limits for the number of active free projects: a@b.vn (2 project limit)' } }]);
  await assert.rejects(k.taoDuAn({ ten: 'x', toChuc: 'y', matKhau: 'z' }), (e) => e instanceof LoiSupabase && e.loai === 'han-muc' && /hết số dự án miễn phí/.test(e.message));
  assert.equal(goi.length, 1);
});

test('diễn giải lỗi thành câu tiếng Việt theo loại', () => {
  assert.equal(dienGiai(401, 'Unauthorized').loai, 'quyen');
  assert.equal(dienGiai(403, 'Forbidden').loai, 'quyen');
  assert.equal(dienGiai(429, 'Too many').loai, 'mang');
  assert.equal(dienGiai(503, '').loai, 'mang');
  assert.equal(dienGiai(422, 'gì đó').loai, 'khac');
  assert.match(dienGiai(422, 'gì đó').message, /mã 422/);
  assert.equal(dienGiai(422, 'gì đó').goc, 'gì đó');
});

test('mất mạng: lỗi loại "mang", giữ câu gốc để ghi nhật ký', async () => {
  const { k } = khach([new Error('net::ERR_INTERNET_DISCONNECTED')]);
  await assert.rejects(k.dsToChuc(), (e) => e.loai === 'mang' && /ERR_INTERNET_DISCONNECTED/.test(e.goc) && /Không kết nối được/.test(e.message));
});

test('chờ dự án sẵn sàng: hỏi lại cho tới khi ACTIVE_HEALTHY, báo tiến độ từng lần', async () => {
  const da = { id: 'p1', name: 'x', region: 'ap-southeast-1' };
  const { k, goi } = khach([{ body: { ...da, status: 'COMING_UP' } }, { body: { ...da, status: 'COMING_UP' } }, { body: { ...da, status: 'ACTIVE_HEALTHY' } }]);
  const bao = [];
  const p = await k.choSanSang('p1', { baoTienDo: (tt) => bao.push(tt) });
  assert.equal(p.trangThai, 'ACTIVE_HEALTHY');
  assert.deepEqual(bao, ['COMING_UP', 'COMING_UP', 'ACTIVE_HEALTHY']);
  assert.equal(goi[0].url, 'https://api.supabase.com/v1/projects/p1');
});

test('chờ dự án: trạng thái hỏng thì dừng; quá thời gian thì báo để chạy lại', async () => {
  const hong = khach([{ body: { id: 'p1', status: 'INIT_FAILED' } }]);
  await assert.rejects(hong.k.choSanSang('p1'), /INIT_FAILED/);
  let gio = 0;
  const lau = khach([{ body: { id: 'p1', status: 'COMING_UP' } }, { body: { id: 'p1', status: 'COMING_UP' } }]);
  await assert.rejects(lau.k.choSanSang('p1', { toiDaMs: 1000, bayGio: () => (gio += 800) }), (e) => e.loai === 'mang' && /chưa sẵn sàng/.test(e.message));
});
