// Cổng nhận địa chỉ chuyển về trên chính máy: mở cổng thật (số cổng ngẫu nhiên), gọi bằng fetch như trình duyệt của máy sẽ gọi.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const net = require('node:net');
const { taoCongChuyenVe } = require('../src/chinh/cong-chuyen-ve.cjs');
const { nhatKyGia } = require('./tro-giup.cjs');

const congTrong = () => new Promise((tra) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => tra(port)); }); });

test('nhận địa chỉ chuyển về đúng đường dẫn, trả trang báo kết quả bằng tiếng Việt; đường khác thì 404', async (t) => {
  const cong = await congTrong();
  const c = taoCongChuyenVe({ nhatKy: nhatKyGia() });
  t.after(() => c.dong());
  const nhan = [];
  await c.mo(`http://localhost:${cong}/uy-quyen-supabase`, async (url) => { nhan.push(url); return url.includes('code=tot') ? { ok: true } : { ok: false, thongBao: 'Phản hồi <không> khớp' }; });
  assert.equal(c.dangMo(), true);

  const tot = await fetch(`http://127.0.0.1:${cong}/uy-quyen-supabase?code=tot&state=tt`);
  assert.equal(tot.status, 200);
  assert.match(tot.headers.get('content-type'), /text\/html; charset=utf-8/);
  assert.match(await tot.text(), /Đã cấp quyền xong/);
  assert.equal(nhan[0], `http://localhost:${cong}/uy-quyen-supabase?code=tot&state=tt`);

  const hong = await (await fetch(`http://127.0.0.1:${cong}/uy-quyen-supabase?code=khac`)).text();
  assert.match(hong, /Chưa cấp quyền được/);
  assert.ok(hong.includes('Phản hồi &lt;không&gt; khớp') && !hong.includes('<không>'));   // câu báo được thoát ký tự HTML

  assert.equal((await fetch(`http://127.0.0.1:${cong}/duong-khac`)).status, 404);
  assert.equal((await fetch(`http://127.0.0.1:${cong}/uy-quyen-supabase`, { method: 'POST' })).status, 404);
  assert.equal(nhan.length, 2);
});

test('hàm xử lý ném lỗi thì trang vẫn trả lời; đóng cổng thì không còn nghe', async (t) => {
  const cong = await congTrong();
  const c = taoCongChuyenVe({ nhatKy: nhatKyGia() });
  t.after(() => c.dong());
  await c.mo(`http://localhost:${cong}/x`, async () => { throw new Error('đổi mã hỏng'); });
  assert.match(await (await fetch(`http://127.0.0.1:${cong}/x?code=1`)).text(), /đổi mã hỏng/);
  c.dong();
  assert.equal(c.dangMo(), false);
  await assert.rejects(fetch(`http://127.0.0.1:${cong}/x?code=1`));
});

test('cổng đang bị chương trình khác dùng: báo rõ bằng tiếng Việt', async (t) => {
  const ban = net.createServer();
  const ban6 = net.createServer();
  await new Promise((r) => ban.listen(0, '127.0.0.1', r));
  const cong = ban.address().port;
  await new Promise((r) => { ban6.once('error', r); ban6.listen(cong, '::1', r); });   // máy không có IPv6 thì bỏ qua
  t.after(() => { ban.close(); ban6.close(); });
  const c = taoCongChuyenVe({ nhatKy: nhatKyGia() });
  await assert.rejects(c.mo(`http://localhost:${cong}/x`, async () => ({ ok: true })), /Không mở được cổng/);
  assert.equal(c.dangMo(), false);
});
