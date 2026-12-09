// Bước Cloudflare với wrangler giả (trả chữ in mẫu) và khung nhúng giả.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { taoCloudflare, LoiCloudflare } = require('../src/chinh/cloudflare.cjs');
const { taoLuuTru } = require('../src/chinh/luu-tru.cjs');
const { thuMucTam, nhatKyGia, maHoaGia } = require('./tro-giup.cjs');

const TK = '0123456789abcdef0123456789abcdef';
const WHOAMI = `👋 You are logged in with an OAuth Token, associated with the email donvi@gmail.com.\n│ Donvi's Account │ ${TK} │\n`;
const bang = (dong) => `│ Project Name │ Project Domains │ Git Provider │ Last Modified │\n${dong.map(([ten, mien]) => `│ ${ten} │ ${mien} │ No │ 1 minute ago │`).join('\n')}\n`;
const URL_DONG_Y = 'https://dash.cloudflare.com/oauth2/auth?response_type=code&state=tt';

// kichBan: { 'pages project list': [kq1, kq2…] | kq | (thamSo, tuyChon) => kq } — khoá là phần đầu của dòng lệnh.
function dung(t, kichBan) {
  const luuTru = taoLuuTru({ thuMuc: thuMucTam(t), maHoa: maHoaGia() });
  const lenh = [];
  const suKien = [];
  const daMo = [];
  const congCu = {
    chayWrangler(thamSo, tuyChon = {}) {
      const dong = thamSo.join(' ');
      lenh.push({ dong, env: tuyChon.env || {} });
      const khoa = Object.keys(kichBan).filter((k) => dong.startsWith(k)).sort((a, b) => b.length - a.length)[0];
      if (!khoa) throw new Error(`wrangler giả không có kịch bản cho: ${dong}`);
      let kq = kichBan[khoa];
      if (Array.isArray(kq)) kq = kq.length > 1 ? kq.shift() : kq[0];
      if (typeof kq === 'function') kq = kq(thamSo, tuyChon);
      const xong = Promise.resolve(kq).then((k) => ({ ma: 0, ra: '', ...k }));
      return { xong, daDung: xong.then(() => {}), huy() { lenh.push({ dong: `HUY ${dong}` }); } };
    },
  };
  const khung = { mo: async (url) => { daMo.push(url); }, dienThu: async () => true };
  const moNgoai = [];
  const cf = taoCloudflare({ congCu, khung, luuTru, nhatKy: nhatKyGia(), bao: (kenh, dl) => suKien.push(`${kenh}:${dl.nenTang}:${dl.trangThai}`), moNgoai: async (url) => { moNgoai.push(url); } });
  return { cf, luuTru, lenh, suKien, daMo, moNgoai };
}
const choDen = async (dk) => { for (let i = 0; i < 200 && !dk(); i++) await new Promise((r) => setTimeout(r, 5)); assert.ok(dk(), 'điều kiện chờ không xảy ra'); };

test('trạng thái đăng nhập theo wrangler whoami', async (t) => {
  const co = dung(t, { whoami: { ra: WHOAMI } });
  assert.deepEqual(await co.cf.trangThai(), { dangNhap: true, taiKhoan: [TK] });
  const chua = dung(t, { whoami: { ma: 1, ra: 'You are not authenticated. Please run `wrangler login`.' } });
  assert.deepEqual(await chua.cf.trangThai(), { dangNhap: false, taiKhoan: [] });
});

test('cấp quyền: mở trang đồng ý trong khung, wrangler báo xong thì ghi nhận tài khoản', async (t) => {
  const { cf, luuTru, suKien, daMo, lenh } = dung(t, {
    'login --browser=false': (_ts, tc) => { tc.khiCoChu('Attempting…\n', 'Attempting…\n'); tc.khiCoChu(`Visit: ${URL_DONG_Y}\n`, `Attempting…\nVisit this link to authenticate: ${URL_DONG_Y}\n`); return new Promise((r) => setTimeout(() => r({ ra: `Visit this link to authenticate: ${URL_DONG_Y}\nSuccessfully logged in.\n` }), 20)); },
    whoami: { ra: WHOAMI },
  });
  cf.moCapQuyen();
  await choDen(() => suKien.includes('nen-tang:cloudflare:da-cap-quyen'));
  assert.deepEqual(suKien, ['nen-tang:cloudflare:dang-mo', 'nen-tang:cloudflare:cho-dong-y', 'nen-tang:cloudflare:da-cap-quyen']);
  assert.deepEqual(daMo, [URL_DONG_Y]);
  const d = luuTru.docTrangThai();
  assert.equal(d.buoc.cloudflareCapQuyen, 'xong');
  assert.equal(d.ketQua.cloudflareTaiKhoan, TK);
  // Các lệnh sau khi đã biết tài khoản đều kèm mã tài khoản (wrangler không hỏi được khi chạy ngầm).
  assert.deepEqual(lenh[0].env, {});
});

test('đường trình duyệt của máy: trang đăng ký và trang đồng ý mở bằng trình duyệt, không mở trong khung', async (t) => {
  const { cf, suKien, daMo, moNgoai } = dung(t, {
    'login --browser=false': (_ts, tc) => { tc.khiCoChu('', `Visit this link to authenticate: ${URL_DONG_Y}\n`); return new Promise((r) => setTimeout(() => r({ ra: 'Successfully logged in.' }), 20)); },
    whoami: { ra: WHOAMI },
  });
  await cf.moDangKy('donvi@gmail.com', { ngoai: true });
  await cf.moCapQuyen({ ngoai: true });
  await choDen(() => suKien.includes('nen-tang:cloudflare:da-cap-quyen'));
  assert.deepEqual(moNgoai, ['https://dash.cloudflare.com/sign-up', URL_DONG_Y]);
  assert.deepEqual(daMo, []);
});

test('cấp quyền: hết giờ chờ thì báo để bấm lại; wrangler không in địa chỉ thì báo lỗi khởi động', async (t) => {
  const hetGio = dung(t, { 'login --browser=false': (_ts, tc) => { tc.khiCoChu('', `Visit this link to authenticate: ${URL_DONG_Y}\n`); return { ma: 1, ra: '✘ [ERROR] Timed out waiting for authorization code, please try again.' }; } });
  hetGio.cf.moCapQuyen();
  await choDen(() => hetGio.suKien.includes('nen-tang:cloudflare:het-gio'));
  assert.equal(hetGio.luuTru.docTrangThai().buoc.cloudflareCapQuyen, undefined);
  const hong = dung(t, { 'login --browser=false': { ma: 1, ra: 'Error: Cannot find module' } });
  hong.cf.moCapQuyen();
  await choDen(() => hong.suKien.includes('nen-tang:cloudflare:loi'));
  assert.deepEqual(hong.daMo, []);
});

test('bấm cấp quyền lần hai khi lần một còn chờ: dừng lần một, chờ nó thoát hẳn rồi mới chạy lần hai', async (t) => {
  let thaLanMot;
  let lan = 0;
  const { cf, lenh, suKien } = dung(t, {
    'login --browser=false': () => { lan += 1; return lan === 1 ? new Promise((r) => { thaLanMot = () => r({ ma: 1, ra: '', daHuy: true }); }) : { ra: 'Successfully logged in.' }; },
    whoami: { ra: WHOAMI },
  });
  await cf.moCapQuyen();
  const lanHai = cf.moCapQuyen();
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(lenh.map((l) => l.dong), ['login --browser=false', 'HUY login --browser=false']);   // lần hai CHƯA chạy
  thaLanMot();
  await lanHai;
  await choDen(() => suKien.includes('nen-tang:cloudflare:da-cap-quyen'));
  assert.equal(lenh.filter((l) => l.dong === 'login --browser=false').length, 2);
  assert.ok(!suKien.includes('nen-tang:cloudflare:loi'));   // lần một bị dừng không báo lỗi lên màn hình
});

test('tạo trang: chưa có thì tạo, lấy đúng tên miền Cloudflare cấp (kể cả khi bị thêm đuôi)', async (t) => {
  const { cf, lenh, luuTru } = dung(t, {
    'pages project list': [{ ra: bang([['viec-khac', 'viec-khac.pages.dev']]) }, { ra: bang([['viec-khac', 'viec-khac.pages.dev'], ['xa-hoa-an', 'xa-hoa-an-7ab.pages.dev']]) }],
    'pages project create': { ra: "✨ Successfully created the 'xa-hoa-an' project. It will be available at https://xa-hoa-an-7ab.pages.dev/ once you create your first deployment." },
  });
  luuTru.capNhat((d) => { d.ketQua.cloudflareTaiKhoan = TK; });
  assert.deepEqual(await cf.taoDuAn('xa-hoa-an'), { ten: 'xa-hoa-an', tenMien: 'xa-hoa-an-7ab.pages.dev', daCo: false });
  assert.deepEqual(lenh.map((l) => l.dong), ['pages project list', 'pages project create xa-hoa-an --production-branch main', 'pages project list']);
  assert.ok(lenh.every((l) => l.env.CLOUDFLARE_ACCOUNT_ID === TK));
});

test('tạo trang: đã có thì dùng lại, không gọi lệnh tạo; lệnh tạo báo "đã tồn tại" cũng coi là có', async (t) => {
  const a = dung(t, { 'pages project list': { ra: bang([['xa-hoa-an', 'xa-hoa-an.pages.dev, nhiemvu.hoaan.vn']]) } });
  assert.deepEqual(await a.cf.taoDuAn('xa-hoa-an'), { ten: 'xa-hoa-an', tenMien: 'xa-hoa-an.pages.dev', daCo: true });
  assert.equal(a.lenh.length, 1);
  const b = dung(t, { 'pages project list': { ra: 'No projects found.' }, 'pages project create': { ma: 1, ra: 'A project with this name already exists. [code: 8000002]' } });
  assert.deepEqual(await b.cf.taoDuAn('xa-hoa-an'), { ten: 'xa-hoa-an', tenMien: 'xa-hoa-an.pages.dev', daCo: false });
});

test('đưa trang lên: trả địa chỉ riêng của lần đưa lên; lỗi thì ra câu tiếng Việt theo nguyên nhân', async (t) => {
  const { cf, lenh } = dung(t, { 'pages deploy': { ra: '✨ Success! Uploaded 1 files\n✨ Deployment complete! Take a peek over at https://3f2a1b9c.xa-hoa-an.pages.dev\n' } });
  assert.deepEqual(await cf.duaLen('C:\\tam\\trang-thu', 'xa-hoa-an'), { diaChiLan: 'https://3f2a1b9c.xa-hoa-an.pages.dev' });
  assert.equal(lenh[0].dong, 'pages deploy C:\\tam\\trang-thu --project-name xa-hoa-an --branch main --commit-dirty=true');
  const thu = dung(t, { 'pages deploy': { ma: 1, ra: 'Please verify your email address to continue [code: 10034]' } });
  await assert.rejects(thu.cf.duaLen('x', 'y'), (e) => e instanceof LoiCloudflare && e.loai === 'thu' && /xác nhận địa chỉ thư/.test(e.message));
  const quyen = dung(t, { 'pages project list': { ma: 1, ra: 'You are not authenticated. Please run `wrangler login`.' } });
  await assert.rejects(quyen.cf.dsDuAn(), (e) => e.loai === 'quyen');
  const khac = dung(t, { 'pages deploy': { ma: 1, ra: 'fetch failed' } });
  await assert.rejects(khac.cf.duaLen('x', 'y'), (e) => e.loai === 'khac' && /kiểm tra mạng/.test(e.message) && /fetch failed/.test(e.goc));
});

test('bỏ quyền: gọi wrangler logout và xoá ghi nhận', async (t) => {
  const { cf, luuTru, lenh } = dung(t, { logout: { ra: 'Successfully logged out.' } });
  luuTru.capNhat((d) => { d.buoc.cloudflareCapQuyen = 'xong'; d.ketQua.cloudflareTaiKhoan = TK; });
  await cf.boQuyen();
  assert.equal(lenh.at(-1).dong, 'logout');
  assert.equal(luuTru.docTrangThai().buoc.cloudflareCapQuyen, undefined);
  assert.equal(luuTru.docTrangThai().ketQua.cloudflareTaiKhoan, undefined);
});
