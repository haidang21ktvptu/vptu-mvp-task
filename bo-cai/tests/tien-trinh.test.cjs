// Tiến trình cài đặt với Supabase / Cloudflare giả: chạy trọn, hỏng giữa chừng rồi chạy lại, và trường hợp bộ cài dừng ngay sau lệnh tạo dự án.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { taoTienTrinh, BUOC, DAU_TRANG_THU } = require('../src/chinh/tien-trinh.cjs');
const { taoLuuTru } = require('../src/chinh/luu-tru.cjs');
const { thuMucTam, nhatKyGia, maHoaGia } = require('./tro-giup.cjs');

const TAI_NGUYEN = path.join(__dirname, '..', 'tai-nguyen');

function dung(t, { toChuc = [], duAn = [], sua = {} } = {}) {
  const thuMuc = thuMucTam(t);
  const luuTru = taoLuuTru({ thuMuc, maHoa: maHoaGia() });
  luuTru.capNhat((d) => { d.thongTin = { tenDonVi: 'Đảng ủy xã <Hòa An>', tenDiaChi: 'xa-hoa-an', thu: 'donvi@gmail.com' }; });
  const goi = [];
  const supabase = {
    dsToChuc: async () => { goi.push('dsToChuc'); return toChuc; },
    taoToChuc: async (ten) => { goi.push(`taoToChuc:${ten}`); return { ma: 'tc-moi', ten }; },
    dsDuAn: async () => { goi.push('dsDuAn'); return duAn; },
    taoDuAn: async ({ ten, toChuc: tc, matKhau }) => { goi.push(`taoDuAn:${tc}`); assert.equal(luuTru.docBiMat().csdlMatKhau, matKhau, 'mật khẩu phải được cất trước khi gọi tạo'); return { ma: 'duan1234567890abcdef', ten, trangThai: 'COMING_UP', vung: 'ap-southeast-1' }; },
    choSanSang: async (ref, { baoTienDo }) => { goi.push(`choSanSang:${ref}`); baoTienDo('COMING_UP', 5); return { ma: ref, trangThai: 'ACTIVE_HEALTHY', vung: 'ap-southeast-1' }; },
    ...sua.supabase,
  };
  const lamViec = path.join(thuMuc, 'lam-viec');
  const cloudflare = {
    taoDuAn: async (ten) => { goi.push(`trang:${ten}`); return { ten, tenMien: `${ten}.pages.dev`, daCo: false }; },
    duaLen: async (thuMucNguon, ten) => { goi.push(`duaLen:${ten}`); assert.ok(fs.existsSync(path.join(thuMucNguon, 'index.html'))); return { diaChiLan: `https://abc123.${ten}.pages.dev` }; },
    ...sua.cloudflare,
  };
  const trangDaDua = () => fs.readFileSync(path.join(lamViec, 'trang-thu', 'index.html'), 'utf8');
  const fetch = sua.fetch || (async () => new Response(trangDaDua(), { status: 200 }));
  const tt = taoTienTrinh({ supabase, cloudflare, luuTru, nhatKy: nhatKyGia(), thuMucTaiNguyen: TAI_NGUYEN, thuMucLamViec: lamViec, fetch, cho: async () => {}, bayGio: sua.bayGio });
  return { tt, luuTru, goi, trangDaDua };
}

test('chạy trọn trên tài khoản mới: tạo tổ chức, dự án, trang; ghi kết quả từng bước', async (t) => {
  const { tt, luuTru, goi, trangDaDua } = dung(t);
  const bao = [];
  const k = await tt.chay((b) => bao.push(`${b.ma}:${b.trangThai}`));
  assert.equal(k.xong, true);
  const d = luuTru.docTrangThai();
  for (const b of BUOC) assert.equal(d.buoc[b.ma], 'xong', b.ma);
  assert.deepEqual({ ...d.ketQua, thoiGian: undefined }, {
    supabaseToChuc: 'tc-moi', supabaseDuAn: 'duan1234567890abcdef', supabaseDiaChi: 'https://duan1234567890abcdef.supabase.co', supabaseVung: 'ap-southeast-1',
    pagesTen: 'xa-hoa-an', pagesTenMien: 'xa-hoa-an.pages.dev', pagesDiaChi: 'https://xa-hoa-an.pages.dev', pagesDiaChiLan: 'https://abc123.xa-hoa-an.pages.dev',
    pagesDaKiem: 'https://xa-hoa-an.pages.dev', thoiGian: undefined,
  });
  assert.deepEqual(Object.keys(d.ketQua.thoiGian), BUOC.map((b) => b.ma));
  assert.deepEqual(goi, ['dsToChuc', 'taoToChuc:Đảng ủy xã <Hòa An>', 'dsDuAn', 'taoDuAn:tc-moi', 'choSanSang:duan1234567890abcdef', 'trang:xa-hoa-an', 'duaLen:xa-hoa-an']);
  assert.equal(bao[0], 'to-chuc:dang-chay');
  assert.equal(bao.at(-1), 'kiem-dia-chi:xong');
  assert.ok(bao.includes('cho-du-an:dang-chay'));
  // Trang thử: có dấu nhận diện, đã thay hết chỗ giữ, tên đơn vị được thoát ký tự HTML.
  const html = trangDaDua();
  assert.ok(html.includes(DAU_TRANG_THU) && !html.includes('{{') && html.includes('duan1234567890abcdef'));
  assert.ok(html.includes('Đảng ủy xã &lt;Hòa An&gt;') && !html.includes('<Hòa An>'));
  assert.equal(luuTru.docBiMat().csdlMatKhau.length, 32);
});

test('tài khoản chưa có tổ chức và quyền đã cấp không tạo được: dừng ở bước đầu, chỉ cách làm cho người cài', async (t) => {
  const { tt, luuTru } = dung(t, { sua: { supabase: { taoToChuc: async () => { const e = new Error('Tài khoản Supabase không cho phép thao tác này.'); e.loai = 'quyen'; throw e; } } } });
  const k = await tt.chay();
  assert.deepEqual({ xong: k.xong, buocLoi: k.buocLoi, loai: k.loai }, { xong: false, buocLoi: 'to-chuc', loai: 'to-chuc' });
  assert.match(k.thongBao, /tạo một tổ chức gói Free/);
  assert.deepEqual(luuTru.docTrangThai().buoc, {});
});

test('tài khoản đã có tổ chức: dùng tổ chức đó, không tạo thêm', async (t) => {
  const { tt, luuTru, goi } = dung(t, { toChuc: [{ ma: 'tc-san', ten: 'Có sẵn' }] });
  assert.equal((await tt.chay()).xong, true);
  assert.equal(luuTru.docTrangThai().ketQua.supabaseToChuc, 'tc-san');
  assert.ok(!goi.some((g) => g.startsWith('taoToChuc')));
});

test('hỏng ở bước chờ dự án: báo lỗi, chạy lại làm tiếp từ bước đó, không tạo dự án lần hai', async (t) => {
  let lan = 0;
  const { tt, luuTru, goi } = dung(t, { sua: { supabase: { choSanSang: async (ref) => { lan += 1; if (lan === 1) { const e = new Error('Dự án Supabase chưa sẵn sàng sau thời gian chờ.'); e.loai = 'mang'; throw e; } return { ma: ref, trangThai: 'ACTIVE_HEALTHY' }; } } } });
  const bao = [];
  const k1 = await tt.chay((b) => bao.push(`${b.ma}:${b.trangThai}`));
  assert.deepEqual({ xong: k1.xong, buocLoi: k1.buocLoi, loai: k1.loai }, { xong: false, buocLoi: 'cho-du-an', loai: 'mang' });
  assert.equal(bao.at(-1), 'cho-du-an:loi');
  assert.equal(luuTru.docTrangThai().buoc['du-an'], 'xong');
  assert.equal(luuTru.docTrangThai().buoc['cho-du-an'], undefined);
  const k2 = await tt.chay();
  assert.equal(k2.xong, true);
  assert.equal(goi.filter((g) => g.startsWith('taoDuAn')).length, 1);
  assert.equal(goi.filter((g) => g.startsWith('taoToChuc')).length, 1);
});

test('bộ cài dừng ngay sau lệnh tạo dự án: lần sau nhận lại dự án trùng tên trong tổ chức, không tạo trùng', async (t) => {
  const { tt, luuTru, goi } = dung(t, {
    toChuc: [{ ma: 'tc-san', ten: 'Có sẵn' }],
    duAn: [{ ma: 'daco1234567890abcdef', ten: 'Đảng ủy xã <Hòa An>', toChuc: 'tc-san', trangThai: 'COMING_UP', vung: 'ap-southeast-1' }, { ma: 'khac', ten: 'Việc khác', toChuc: 'tc-san', trangThai: 'ACTIVE_HEALTHY' }],
  });
  assert.equal((await tt.chay()).xong, true);
  assert.equal(luuTru.docTrangThai().ketQua.supabaseDuAn, 'daco1234567890abcdef');
  assert.ok(!goi.some((g) => g.startsWith('taoDuAn')));
});

test('địa chỉ mới chưa kích hoạt ngay: thử lại tới khi mở được; quá thời gian thì dừng để chạy lại', async (t) => {
  let lan = 0;
  const a = dung(t, { sua: { fetch: async () => { lan += 1; return lan < 3 ? new Response('chưa có', { status: 404 }) : new Response(`<meta name="bo-cai" content="${DAU_TRANG_THU}">`, { status: 200 }); } } });
  assert.equal((await a.tt.chay()).xong, true);
  assert.equal(lan, 3);                                                                          // vòng đầu hỏi cả hai địa chỉ, vòng sau mới mở được
  assert.equal(a.luuTru.docTrangThai().ketQua.pagesDaKiem, 'https://xa-hoa-an.pages.dev');
  let gio = 0;
  const b = dung(t, { sua: { fetch: async () => new Response('trang khác', { status: 200 }), bayGio: () => (gio += 60000) } });
  const k = await b.tt.chay();
  assert.equal(k.buocLoi, 'kiem-dia-chi');
  assert.match(k.thongBao, /chưa mở được/);
  assert.equal(b.luuTru.docTrangThai().buoc['dua-len'], 'xong');
});

test('không cho hai lượt chạy cùng lúc', async (t) => {
  let tha;
  const { tt } = dung(t, { sua: { supabase: { dsToChuc: () => new Promise((r) => { tha = () => r([{ ma: 'tc', ten: 'x' }]); }) } } });
  const dau = tt.chay();
  await assert.rejects(tt.chay(), /đang chạy/);
  tha();
  assert.equal((await dau).xong, true);
});
