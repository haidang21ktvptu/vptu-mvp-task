// Phần của khách Management API dùng cho bộ cài hoàn chỉnh: chạy lệnh trên cơ sở dữ liệu, khoá công khai, cấu hình đăng nhập, triển khai hàm, khôi phục.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { taoKhach, LoiSupabase, nhieuPhan, chonKhoaCongKhai } = require('../src/chung/supabase-api.cjs');
const { fetchGia } = require('./tro-giup.cjs');

const REF = 'abcdefghijklmnopqrst';
const noi = (...p) => p.join('');   // ghép lúc chạy: tệp nguồn không chứa chuỗi có dạng khoá
const KHOA_CU_ANON = noi('eyJ', 'hbGciOi.', 'eyJyb2xlIjoiYW5vbiJ9', '.chu-ky-thu');
const KHOA_CU_DICH_VU = noi('eyJ', 'hbGciOi.', 'eyJyb2xlIjoic2VydmljZSJ9', '.chu-ky-thu');
const KHOA_MOI = noi('sb_', 'publishable_', 'thuNghiem', '12345');
const KHOA_MOI_BI_MAT = noi('sb_', 'secret_', 'thuNghiem', '12345');   // các mảnh ngắn: công cụ quét rò rỉ không coi là khoá
function khach(ds, them = {}) {
  const g = fetchGia(ds); const cho = [];
  let gio = 1_000_000;
  const k = taoKhach({ fetch: g.fetch, layMa: async () => 'ma-truy-cap-thu', cho: async (ms) => { cho.push(ms); gio += ms; }, bayGio: () => gio, ...them });
  return { ...g, k, cho, tang: (ms) => { gio += ms; } };
}

test('chạy lệnh: gửi đúng địa chỉ và thân; hai lời gọi liền nhau cách nhau ít nhất 0,55 giây', async () => {
  const { k, goi, cho, tang } = khach([{ status: 201, body: [{ version: '0001' }] }, { status: 201, body: [] }, { status: 201, text: '' }]);
  assert.deepEqual(await k.chaySql(REF, 'SELECT 1'), [{ version: '0001' }]);
  assert.equal(goi[0].url, `https://api.supabase.com/v1/projects/${REF}/database/query`);
  assert.equal(goi[0].method, 'POST');
  assert.deepEqual(goi[0].than, { query: 'SELECT 1' });
  assert.deepEqual(cho, [], 'lời gọi đầu không phải chờ');
  tang(200);
  assert.deepEqual(await k.chaySql(REF, 'SELECT 2'), []);
  assert.deepEqual(cho, [350], 'mới qua 0,2 giây: chờ thêm 0,35 giây');
  tang(5000);
  assert.deepEqual(await k.chaySql(REF, 'SELECT 3'), [], 'thân trả lời rỗng → mảng rỗng');
  assert.deepEqual(cho, [350]);
});

test('chạy lệnh: bị báo quá nhiều lời gọi thì chờ rồi gọi lại; lỗi của câu lệnh giữ câu báo gốc', async () => {
  const { k, goi, cho } = khach([{ status: 429, body: { message: 'Too Many Requests' } }, { status: 429, body: { message: 'Too Many Requests' } }, { status: 201, body: [{ a: 1 }] }]);
  assert.deepEqual(await k.chaySql(REF, 'SELECT 1'), [{ a: 1 }]);
  assert.equal(goi.length, 3);
  assert.deepEqual(cho.filter((ms) => ms >= 15000), [15000, 30000]);
  const loi = khach([{ status: 400, body: { message: 'Failed to run sql query: ERROR:  relation "a" already exists' } }]);
  await assert.rejects(loi.k.chaySql(REF, 'CREATE TABLE a()'), (e) => e instanceof LoiSupabase && e.ma === 400 && /already exists/.test(e.goc) && e.loai === 'khac');
  const het = khach(Array.from({ length: 5 }, () => ({ status: 429, body: { message: 'Too Many Requests' } })));
  await assert.rejects(het.k.chaySql(REF, 'SELECT 1'), (e) => e.ma === 429 && e.loai === 'mang');
  assert.equal(het.goi.length, 5, 'thử tối đa năm lần');
});

test('khoá công khai: lấy khoá anon kiểu cũ nếu còn, không thì khoá publishable; không bao giờ lấy khoá dịch vụ', async () => {
  assert.equal(chonKhoaCongKhai([{ name: 'service_role', api_key: KHOA_CU_DICH_VU, type: 'legacy' }, { name: 'anon', api_key: KHOA_CU_ANON, type: 'legacy' }]), KHOA_CU_ANON);
  assert.equal(chonKhoaCongKhai([{ name: 'default', api_key: KHOA_MOI_BI_MAT, type: 'secret' }, { name: 'default', api_key: KHOA_MOI, type: 'publishable' }]), KHOA_MOI);
  assert.equal(chonKhoaCongKhai([{ name: 'default', api_key: KHOA_MOI_BI_MAT, type: 'secret' }, { name: 'service_role', api_key: KHOA_CU_DICH_VU }]), null);
  assert.equal(chonKhoaCongKhai([{ name: 'default', api_key: 'sb_publishable_····', type: 'publishable' }]), null, 'khoá bị che');
  assert.equal(chonKhoaCongKhai(null), null);
  const { k, goi } = khach([{ body: [{ name: 'default', api_key: KHOA_MOI, type: 'publishable' }, { name: 'default', api_key: 'sb_secret_····', type: 'secret' }] }]);
  assert.equal(await k.khoaCongKhai(REF), KHOA_MOI);
  assert.equal(goi[0].url, `https://api.supabase.com/v1/projects/${REF}/api-keys`, 'lần đầu không xin lộ khoá bí mật');
  const hai = khach([{ body: [{ name: 'default', api_key: 'sb_publishable_····', type: 'publishable' }] }, { body: [{ name: 'default', api_key: KHOA_MOI, type: 'publishable' }] }]);
  assert.equal(await hai.k.khoaCongKhai(REF), KHOA_MOI);
  assert.ok(hai.goi[1].url.endsWith('/api-keys?reveal=true'));
  await assert.rejects(khach([{ body: [] }, { body: [] }]).k.khoaCongKhai(REF), /khoá công khai/);
});

test('cấu hình đăng nhập: không cho tự đăng ký, địa chỉ trang của đơn vị; chính sách mật khẩu lỗi thì bỏ qua', async () => {
  const { k, goi } = khach([{ body: {} }, { body: {} }]);
  assert.deepEqual(await k.datCauHinhDangNhap(REF, { diaChi: 'https://don-vi.pages.dev' }), { matKhau: true });
  assert.equal(goi[0].method, 'PATCH');
  assert.equal(goi[0].url, `https://api.supabase.com/v1/projects/${REF}/config/auth`);
  assert.deepEqual(goi[0].than, { site_url: 'https://don-vi.pages.dev', uri_allow_list: 'https://don-vi.pages.dev', disable_signup: true });
  assert.equal(goi[1].than.password_min_length, 8);
  const loi = khach([{ body: {} }, { status: 400, body: { message: 'password_required_characters must be one of …' } }]);
  const kq = await loi.k.datCauHinhDangNhap(REF, { diaChi: 'https://don-vi.pages.dev' });
  assert.equal(kq.matKhau, false);
  assert.match(kq.goc, /password_required_characters/);
  await assert.rejects(khach([{ status: 403, body: { message: 'Forbidden' } }]).k.datCauHinhDangNhap(REF, { diaChi: 'https://x.pages.dev' }), (e) => e.loai === 'quyen');
});

test('triển khai hàm: thân nhiều phần gồm mô tả (không dùng kiểm JWT của nền tảng) và từng tệp mã', async () => {
  const { k, goi } = khach([{ status: 201, body: { slug: 'tro-ly-ai', version: 3, status: 'ACTIVE' } }]);
  const kq = await k.trienKhaiHam(REF, { ten: 'tro-ly-ai', tep: [{ ten: 'index.ts', noiDung: Buffer.from('Deno.serve(() => new Response("ok"))') }, { ten: 'csdl.js', noiDung: Buffer.from('export const a = 1;') }] });
  assert.deepEqual(kq, { ten: 'tro-ly-ai', phienBan: 3, trangThai: 'ACTIVE' });
  assert.equal(goi[0].url, `https://api.supabase.com/v1/projects/${REF}/functions/deploy?slug=tro-ly-ai`);
  const loai = goi[0].headers['Content-Type'];
  assert.match(loai, /^multipart\/form-data; boundary=----bo-cai-[0-9a-f]{24}$/);
  const than = Buffer.from(goi[0].body).toString('utf8');
  const bien = loai.split('boundary=')[1];
  assert.equal(than.split(`--${bien}`).length, 5, 'ba phần và dấu kết');
  assert.ok(than.includes('Content-Disposition: form-data; name="metadata"\r\nContent-Type: application/json\r\n\r\n{"entrypoint_path":"index.ts","name":"tro-ly-ai","verify_jwt":false}\r\n'));
  assert.ok(than.includes('Content-Disposition: form-data; name="file"; filename="index.ts"\r\nContent-Type: application/octet-stream\r\n\r\nDeno.serve(() => new Response("ok"))\r\n'));
  assert.ok(than.includes('name="file"; filename="csdl.js"'));
  assert.ok(than.endsWith(`--${bien}--\r\n`));
  await assert.rejects(k.trienKhaiHam(REF, { ten: 'x', tep: [{ ten: 'khac.ts', noiDung: Buffer.from('') }] }), /thiếu tệp index.ts/);
  assert.throws(() => nhieuPhan([{ ten: 'file', tenTep: 'a"b.ts', noiDung: '' }]), /Tên tệp không hợp lệ/);
});

test('chờ dự án sẵn sàng: dự án đang bị tạm dừng thì yêu cầu chạy lại một lần rồi chờ tiếp', async () => {
  const duAn = (status) => ({ body: { id: REF, name: 'x', status, region: 'ap-southeast-1' } });
  const { k, goi } = khach([duAn('INACTIVE'), { status: 201, body: {} }, duAn('RESTORING'), duAn('ACTIVE_HEALTHY')]);
  const p = await k.choSanSang(REF, { moiMs: 10 });
  assert.equal(p.trangThai, 'ACTIVE_HEALTHY');
  assert.deepEqual(goi.map((g) => `${g.method} ${g.url.split('/v1/projects/')[1]}`), [`GET ${REF}`, `POST ${REF}/restore`, `GET ${REF}`, `GET ${REF}`]);
  const loi = khach([duAn('INACTIVE'), { status: 400, body: { message: 'cannot restore' } }]);
  await assert.rejects(loi.k.choSanSang(REF, { moiMs: 10 }), /Restore project/);
});
