// Bước Supabase với khung nhúng giả và hàm cấp phép giả: mở trang đồng ý, bắt địa chỉ chuyển về, đổi mã, làm mới mã.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { taoUyQuyenSupabase } = require('../src/chinh/uy-quyen-supabase.cjs');
const { taoLuuTru } = require('../src/chinh/luu-tru.cjs');
const pkce = require('../src/chung/pkce.cjs');
const { DIA_CHI_CHUYEN_VE } = require('../src/chung/cau-hinh.cjs');
const { thuMucTam, nhatKyGia, maHoaGia } = require('./tro-giup.cjs');

function dung(t, { capPhepSua = {}, bayGio = () => 1_000_000 } = {}) {
  const luuTru = taoLuuTru({ thuMuc: thuMucTam(t), maHoa: maHoaGia() });
  luuTru.ghiBiMat((d) => { d.maKichHoat = 'THU-2026-ABCD'; });
  const daMo = [];
  const suKien = [];
  const chan = [];
  const goiCapPhep = [];
  const khung = {
    mo: async (url) => { daMo.push(url); },
    dienThu: async () => true,
    chanChuyenVe: (tienTo, xuLy) => { const o = { tienTo, xuLy }; chan.push(o); return () => { chan.splice(chan.indexOf(o), 1); }; },
  };
  const capPhep = {
    cauHinh: async (ma) => { goiCapPhep.push(['cau-hinh', ma]); return { clientId: 'khach-1', chuyenVe: DIA_CHI_CHUYEN_VE }; },
    doiMa: async (d) => { goiCapPhep.push(['doi-ma', d]); return { maTruyCap: 'truy-cap-1', maLamMoi: 'lam-moi-1', hetHan: d.bayGio + 3600_000 }; },
    lamMoi: async (d) => { goiCapPhep.push(['lam-moi', d]); return { maTruyCap: 'truy-cap-2', maLamMoi: 'lam-moi-2', hetHan: d.bayGio + 3600_000 }; },
    ...capPhepSua,
  };
  const moNgoai = [];
  const cong = { dangMo: null, soLanDong: 0 };
  const congChuyenVe = { mo: async (diaChi, xuLy) => { cong.dangMo = { diaChi, xuLy }; }, dong: () => { cong.soLanDong += 1; cong.dangMo = null; } };
  const uq = taoUyQuyenSupabase({ khung, capPhep, luuTru, nhatKy: nhatKyGia(), bao: (kenh, dl) => suKien.push(`${dl.nenTang}:${dl.trangThai}${dl.ngoai ? ':ngoai' : ''}`), moNgoai: async (url) => { moNgoai.push(url); }, congChuyenVe, bayGio });
  return { uq, luuTru, daMo, suKien, chan, goiCapPhep, moNgoai, cong };
}

test('cấp quyền trọn vẹn: trang đồng ý có PKCE, chuyển về đúng phiên thì đổi mã và cất mã truy cập (đã mã hoá)', async (t) => {
  const { uq, luuTru, daMo, suKien, chan, goiCapPhep } = dung(t);
  assert.equal(uq.daCapQuyen(), false);
  await uq.moCapQuyen();
  const u = new URL(daMo[0]);
  assert.equal(u.origin + u.pathname, 'https://api.supabase.com/v1/oauth/authorize');
  assert.equal(u.searchParams.get('client_id'), 'khach-1');
  assert.equal(u.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(chan.length, 1);
  assert.equal(chan[0].tienTo, DIA_CHI_CHUYEN_VE);

  await chan[0].xuLy(`${DIA_CHI_CHUYEN_VE}?code=ma-cap-quyen&state=${u.searchParams.get('state')}`);
  const doi = goiCapPhep.find((g) => g[0] === 'doi-ma')[1];
  assert.equal(doi.ma, 'THU-2026-ABCD');
  assert.equal(doi.maCapQuyen, 'ma-cap-quyen');
  assert.equal(pkce.thuThach(doi.maXacMinh), u.searchParams.get('code_challenge'));   // mã xác minh gửi đi khớp thử thách đã trình
  assert.deepEqual(suKien, ['supabase:dang-mo', 'supabase:cho-dong-y', 'supabase:dang-doi-ma', 'supabase:da-cap-quyen']);
  assert.equal(luuTru.docBiMat().supabase.maTruyCap, 'truy-cap-1');
  assert.equal(luuTru.docTrangThai().buoc.supabaseCapQuyen, 'xong');
  assert.equal(uq.daCapQuyen(), true);
  assert.equal(chan.length, 0);                                   // đã gỡ chặn địa chỉ chuyển về
  assert.ok(daMo[1].startsWith('data:text/html'));                // khung chuyển sang trang báo xong, không để lại trang lỗi
  assert.equal(await uq.layMa(), 'truy-cap-1');
});

test('đường trình duyệt của máy: mở trang đồng ý bằng trình duyệt, nhận địa chỉ chuyển về qua cổng nội bộ, trả câu báo cho trang', async (t) => {
  const { uq, luuTru, daMo, suKien, chan, moNgoai, cong } = dung(t);
  await uq.moDangKy('donvi@gmail.com', { ngoai: true });
  assert.deepEqual(moNgoai, ['https://supabase.com/dashboard/sign-up']);
  await uq.moCapQuyen({ ngoai: true });
  assert.deepEqual(daMo, []);                                      // không mở gì trong khung
  assert.equal(chan.length, 0);
  const u = new URL(moNgoai[1]);
  assert.equal(u.origin + u.pathname, 'https://api.supabase.com/v1/oauth/authorize');
  assert.equal(cong.dangMo.diaChi, DIA_CHI_CHUYEN_VE);
  assert.deepEqual(suKien, ['supabase:dang-mo', 'supabase:cho-dong-y:ngoai']);

  const sai = await cong.dangMo.xuLy(`${DIA_CHI_CHUYEN_VE}?code=x&state=sai`);
  assert.equal(sai.ok, false);
  assert.match(sai.thongBao, /không khớp phiên/);
  const dung1 = await cong.dangMo.xuLy(`${DIA_CHI_CHUYEN_VE}?code=ma-cap-quyen&state=${u.searchParams.get('state')}`);
  assert.deepEqual(dung1, { ok: true });
  assert.equal(luuTru.docBiMat().supabase.maTruyCap, 'truy-cap-1');
  assert.equal(suKien.at(-1), 'supabase:da-cap-quyen');
  assert.deepEqual(daMo, []);                                      // trang "đã xong" không hiện trong khung khi đi đường ngoài
  // Địa chỉ chuyển về đến lần nữa sau khi đã xong: không đổi mã lần hai.
  const lai = await uq.moCapQuyen({ ngoai: true }).then(() => cong.dangMo.xuLy(`${DIA_CHI_CHUYEN_VE}?error=access_denied`));
  assert.equal(lai.ok, false);
});

test('chuyển về sai phiên hoặc người dùng từ chối: không đổi mã, báo lỗi rõ', async (t) => {
  const { uq, suKien, chan, goiCapPhep, luuTru } = dung(t);
  await uq.moCapQuyen();
  await chan[0].xuLy(`${DIA_CHI_CHUYEN_VE}?code=ma-la&state=khong-phai-cua-toi`);
  await chan[0].xuLy(`${DIA_CHI_CHUYEN_VE}?error=access_denied`);
  assert.deepEqual(suKien.slice(2), ['supabase:loi', 'supabase:loi']);
  assert.ok(!goiCapPhep.some((g) => g[0] === 'doi-ma'));
  assert.equal(luuTru.docBiMat().supabase, undefined);
});

test('mã kích hoạt sai: không mở trang đồng ý', async (t) => {
  const { uq, daMo } = dung(t, { capPhepSua: { cauHinh: async () => { throw new Error('Mã kích hoạt không đúng hoặc đã bị khoá.'); } } });
  await assert.rejects(uq.moCapQuyen(), /Mã kích hoạt không đúng/);
  assert.deepEqual(daMo, []);
});

test('lấy mã: còn hạn thì dùng luôn, gần hết hạn thì làm mới, không làm mới được thì yêu cầu cấp quyền lại', async (t) => {
  let gio = 1_000_000;
  const a = dung(t, { bayGio: () => gio });
  await assert.rejects(a.uq.layMa(), (e) => e.loai === 'quyen' && /Chưa được cấp quyền/.test(e.message));
  a.luuTru.ghiBiMat((d) => { d.supabase = { maTruyCap: 'cu', maLamMoi: 'lam-moi-cu', hetHan: gio + 10 * 60_000 }; });
  assert.equal(await a.uq.layMa(), 'cu');
  gio += 9 * 60_000;                                              // còn 1 phút: dưới ngưỡng 2 phút
  assert.equal(await a.uq.layMa(), 'truy-cap-2');
  assert.deepEqual(a.goiCapPhep.at(-1), ['lam-moi', { ma: 'THU-2026-ABCD', maLamMoi: 'lam-moi-cu', bayGio: gio }]);
  assert.equal(a.luuTru.docBiMat().supabase.maLamMoi, 'lam-moi-2');

  const b = dung(t, { capPhepSua: { lamMoi: async () => { throw new Error('Supabase không chấp nhận'); } } });
  b.luuTru.ghiBiMat((d) => { d.supabase = { maTruyCap: 'cu', maLamMoi: 'lm', hetHan: 0 }; });
  await assert.rejects(b.uq.layMa(), (e) => e.loai === 'quyen' && /hết hạn/.test(e.message));
  b.uq.boQuyen();
  assert.equal(b.uq.daCapQuyen(), false);
});
