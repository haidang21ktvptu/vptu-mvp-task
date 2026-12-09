'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { taoLuuTru } = require('../src/chinh/luu-tru.cjs');
const { thuMucTam, maHoaGia } = require('./tro-giup.cjs');

test('trạng thái: ghi rồi đọc lại bằng một đối tượng mới (như lần chạy sau)', (t) => {
  const thuMuc = thuMucTam(t);
  const a = taoLuuTru({ thuMuc, maHoa: maHoaGia() });
  assert.deepEqual(a.docTrangThai(), { phienBan: 2, thongTin: null, buoc: {}, ketQua: {} });
  a.capNhat((d) => { d.thongTin = { tenDonVi: 'Đơn vị thử' }; d.buoc['to-chuc'] = 'xong'; d.ketQua.supabaseToChuc = 'tc1'; });
  const b = taoLuuTru({ thuMuc, maHoa: maHoaGia() });
  assert.deepEqual(b.docTrangThai(), { phienBan: 2, thongTin: { tenDonVi: 'Đơn vị thử' }, buoc: { 'to-chuc': 'xong' }, ketQua: { supabaseToChuc: 'tc1' } });
  assert.ok(!fs.existsSync(`${a.tepTrangThai}.tam`));
});

test('trạng thái hỏng hoặc khác phiên bản: coi như chưa có', (t) => {
  const thuMuc = thuMucTam(t);
  const l = taoLuuTru({ thuMuc, maHoa: maHoaGia() });
  fs.writeFileSync(l.tepTrangThai, '{ hỏng');
  assert.deepEqual(l.docTrangThai().buoc, {});
  fs.writeFileSync(l.tepTrangThai, JSON.stringify({ phienBan: 99, buoc: { x: 'xong' } }));
  assert.deepEqual(l.docTrangThai().buoc, {});
  fs.writeFileSync(l.tepTrangThai, JSON.stringify({ phienBan: 1, buoc: { 'to-chuc': 'xong' } }));   // trạng thái của bản thử (đợt 0) không dùng lại
  assert.deepEqual(l.docTrangThai().buoc, {});
});

test('bí mật: tệp trên đĩa không chứa chữ gốc, lần chạy sau giải lại được', (t) => {
  const thuMuc = thuMucTam(t);
  const a = taoLuuTru({ thuMuc, maHoa: maHoaGia() });
  a.ghiBiMat((d) => { d.maKichHoat = 'THU-2026-ABCD'; d.supabase = { maTruyCap: 'ma-truy-cap-rat-bi-mat' }; });
  const tho = fs.readFileSync(a.tepBiMat);
  assert.ok(!tho.includes('THU-2026-ABCD') && !tho.includes('ma-truy-cap-rat-bi-mat'));
  assert.ok(!fs.readFileSync(a.tepTrangThai, { encoding: 'utf8', flag: 'a+' }).includes('THU-2026-ABCD'));
  const b = taoLuuTru({ thuMuc, maHoa: maHoaGia() });
  assert.equal(b.docBiMat().maKichHoat, 'THU-2026-ABCD');
  assert.equal(b.docBiMat().supabase.maTruyCap, 'ma-truy-cap-rat-bi-mat');
});

test('máy không mã hoá được: bí mật chỉ nằm trong bộ nhớ, không ghi ra đĩa', (t) => {
  const thuMuc = thuMucTam(t);
  const a = taoLuuTru({ thuMuc, maHoa: maHoaGia(false) });
  a.ghiBiMat((d) => { d.maKichHoat = 'THU-2026-ABCD'; });
  assert.equal(a.docBiMat().maKichHoat, 'THU-2026-ABCD');
  assert.equal(a.luuDuocBiMat(), false);
  assert.ok(!fs.existsSync(a.tepBiMat));
  assert.deepEqual(taoLuuTru({ thuMuc, maHoa: maHoaGia(false) }).docBiMat(), {});
});

test('tệp bí mật hỏng (đổi tài khoản Windows): coi như chưa có; xoá hết thì sạch cả hai tệp', (t) => {
  const thuMuc = thuMucTam(t);
  const a = taoLuuTru({ thuMuc, maHoa: maHoaGia() });
  a.ghiBiMat((d) => { d.maKichHoat = 'THU-2026-ABCD'; });
  a.capNhat((d) => { d.buoc.x = 'xong'; });
  fs.writeFileSync(a.tepBiMat, 'không giải được');
  assert.deepEqual(taoLuuTru({ thuMuc, maHoa: maHoaGia() }).docBiMat(), {});
  a.xoaHet();
  assert.ok(!fs.existsSync(a.tepBiMat) && !fs.existsSync(a.tepTrangThai));
  assert.deepEqual(a.docBiMat(), {});
  assert.deepEqual(a.docTrangThai().buoc, {});
});
