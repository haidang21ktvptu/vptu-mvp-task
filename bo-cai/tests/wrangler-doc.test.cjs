// Mẫu chữ lấy theo cách wrangler 4 in ra (bảng kẻ bằng ký tự khung, có biểu tượng). Khi wrangler đổi cách in, sửa ở đây trước.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const doc = require('../src/chung/wrangler-doc.cjs');

const DANG_NHAP = `
 ⛅️ wrangler 4.42.0
───────────────────
Attempting to login via OAuth...
Visit this link to authenticate: https://dash.cloudflare.com/oauth2/auth?response_type=code&client_id=00000000-0000-4000-8000-000000000000&redirect_uri=http%3A%2F%2Flocalhost%3A8976%2Foauth%2Fcallback&scope=account%3Aread%20user%3Aread%20pages%3Awrite%20offline_access&state=AbC.dEf-123&code_challenge=xyz_123-abc&code_challenge_method=S256
`;
const WHOAMI = `
Getting User settings...
👋 You are logged in with an OAuth Token, associated with the email donvi@gmail.com.
┌───────────────────────────┬──────────────────────────────────┐
│ Account Name              │ Account ID                       │
├───────────────────────────┼──────────────────────────────────┤
│ Donvi@gmail.com's Account │ 0123456789abcdef0123456789abcdef │
└───────────────────────────┴──────────────────────────────────┘
🔓 Token Permissions: If scopes are missing, you may need to logout and re-login.
Scope (Access)
- account (read)
- pages (write)
`;
const DS_TRANG = `
┌──────────────┬───────────────────────────────────────────┬──────────────┬────────────────┐
│ Project Name │ Project Domains                           │ Git Provider │ Last Modified  │
├──────────────┼───────────────────────────────────────────┼──────────────┼────────────────┤
│ xa-hoa-an    │ xa-hoa-an-7ab.pages.dev, nhiemvu.hoaan.vn │ No           │ 2 minutes ago  │
├──────────────┼───────────────────────────────────────────┼──────────────┼────────────────┤
│ thu-2        │ thu-2.pages.dev                           │ No           │ 3 days ago     │
└──────────────┴───────────────────────────────────────────┴──────────────┴────────────────┘
`;

test('tìm địa chỉ trang đồng ý trong kết quả wrangler login, kể cả khi có mã màu', () => {
  const url = doc.timDiaChiDangNhap(DANG_NHAP);
  assert.ok(url.startsWith('https://dash.cloudflare.com/oauth2/auth?response_type=code&client_id='));
  assert.ok(url.endsWith('code_challenge_method=S256'));
  assert.equal(new URL(url).searchParams.get('redirect_uri'), 'http://localhost:8976/oauth/callback');
  assert.equal(doc.timDiaChiDangNhap('\u001b[1mVisit this link\u001b[0m: \u001b[36mhttps://dash.cloudflare.com/oauth2/auth?a=1&b=2\u001b[0m\n'), 'https://dash.cloudflare.com/oauth2/auth?a=1&b=2');
  assert.equal(doc.timDiaChiDangNhap('Attempting to login via OAuth...'), null);
});

test('nhận diện đã / chưa đăng nhập, hết giờ, cần xác nhận thư', () => {
  assert.ok(doc.daDangNhap(`${DANG_NHAP}Successfully logged in.\n`));
  assert.ok(!doc.daDangNhap(DANG_NHAP));
  assert.ok(doc.whoamiDaDangNhap(WHOAMI) && !doc.chuaDangNhap(WHOAMI));
  assert.ok(doc.chuaDangNhap('You are not authenticated. Please run `wrangler login`.'));
  assert.ok(!doc.whoamiDaDangNhap('You are not authenticated. Please run `wrangler login`.'));
  assert.ok(doc.hetGioDangNhap('✘ [ERROR] Timed out waiting for authorization code, please try again.'));
  assert.ok(doc.canXacNhanThu('Please verify your email address before continuing [code: 10034]'));
});

test('mã tài khoản trong wrangler whoami', () => {
  assert.deepEqual(doc.timMaTaiKhoan(WHOAMI), ['0123456789abcdef0123456789abcdef']);
  assert.deepEqual(doc.timMaTaiKhoan(`${WHOAMI}│ Khac │ ffffffffffffffffffffffffffffffff │\n│ Lap  │ 0123456789abcdef0123456789abcdef │`), ['0123456789abcdef0123456789abcdef', 'ffffffffffffffffffffffffffffffff']);
  assert.deepEqual(doc.timMaTaiKhoan('You are not authenticated.'), []);
});

test('danh sách trang: tên và tên miền, bỏ dòng tiêu đề và dòng kẻ', () => {
  assert.deepEqual(doc.dsDuAnPages(DS_TRANG), [
    { ten: 'xa-hoa-an', tenMien: ['xa-hoa-an-7ab.pages.dev', 'nhiemvu.hoaan.vn'] },
    { ten: 'thu-2', tenMien: ['thu-2.pages.dev'] },
  ]);
  assert.deepEqual(doc.dsDuAnPages('Không có trang nào.'), []);
  assert.deepEqual(doc.dsDuAnPages(DS_TRANG.replace(/│/g, '|')), doc.dsDuAnPages(DS_TRANG));   // bảng kẻ bằng ký tự thường
});

test('địa chỉ pages.dev khi tạo trang và khi đưa lên', () => {
  const tao = "✨ Successfully created the 'xa-hoa-an' project. It will be available at https://xa-hoa-an.pages.dev/ once you create your first deployment.";
  assert.deepEqual(doc.timDiaChiPages(tao), ['https://xa-hoa-an.pages.dev']);
  const dua = '✨ Success! Uploaded 1 files (1.42 sec)\n🌎 Deploying...\n✨ Deployment complete! Take a peek over at https://3f2a1b9c.xa-hoa-an.pages.dev\n';
  assert.deepEqual(doc.timDiaChiPages(dua), ['https://3f2a1b9c.xa-hoa-an.pages.dev']);
  assert.equal(doc.diaChiChinh(['https://3f2a1b9c.xa-hoa-an.pages.dev', 'https://xa-hoa-an.pages.dev']), 'https://xa-hoa-an.pages.dev');
  assert.equal(doc.diaChiChinh([]), null);
  assert.ok(doc.duAnDaCo('✘ [ERROR] A request to the Cloudflare API failed.\n  A project with this name already exists. Choose a different project name. [code: 8000002]'));
});
