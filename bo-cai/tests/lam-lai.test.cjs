'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { canLamLai, apLamLai } = require('../src/chung/lam-lai.cjs');

const CU = { tenDonVi: 'Sở A', tenNgan: 'Sở A', capTren: '', diaDanh: 'Cao Bằng', quanTri: 'Nguyễn Văn A', tenDiaChi: 'so-a', thu: 'a@b.vn', phong: [{ ma: 'P01', ten: 'Văn phòng', ngan: 'Văn phòng' }] };

test('lần nhập đầu hoặc không đổi gì: không bước nào phải làm lại', () => {
  assert.deepEqual(canLamLai(null, CU), { buoc: [], xoaKetQua: [] });
  assert.deepEqual(canLamLai(CU, { ...CU, phong: [{ ma: 'P01', ten: 'Văn phòng', ngan: 'Văn phòng' }] }), { buoc: [], xoaKetQua: [] });
});

test('đổi tên đơn vị hoặc danh sách phòng: đặt lại dữ liệu đơn vị, đưa lại giao diện, kiểm tra và bàn giao lại', () => {
  assert.deepEqual(canLamLai(CU, { ...CU, tenDonVi: 'Sở B' }).buoc.sort(), ['ban-giao', 'giao-dien', 'khoi-tao', 'kiem-dia-chi']);
  assert.deepEqual(canLamLai(CU, { ...CU, phong: [...CU.phong, { ma: 'P02', ten: 'Phòng X', ngan: 'X' }] }).buoc.sort(), ['ban-giao', 'giao-dien', 'khoi-tao', 'kiem-dia-chi']);
  assert.deepEqual(canLamLai(CU, { ...CU, diaDanh: 'Hà Nội' }).buoc.sort(), ['ban-giao', 'giao-dien', 'kiem-dia-chi']);
  assert.deepEqual(canLamLai(CU, { ...CU, thu: 'khac@b.vn' }), { buoc: ['ban-giao'], xoaKetQua: [] });
});

test('đổi tên địa chỉ: tạo trang khác, bỏ kết quả của trang cũ; đổi mã kích hoạt: kích hoạt lại, bỏ mã cài đặt cũ', () => {
  const k = canLamLai(CU, { ...CU, tenDiaChi: 'so-b' });
  assert.deepEqual(k.buoc.sort(), ['ban-giao', 'dang-nhap', 'giao-dien', 'kiem-dia-chi', 'trang']);
  assert.deepEqual(k.xoaKetQua.sort(), ['pagesDaKiem', 'pagesDiaChi', 'pagesDiaChiLan', 'pagesTen', 'pagesTenMien']);
  const m = canLamLai(CU, CU, { doiMa: true });
  assert.deepEqual(m.buoc.sort(), ['ban-giao', 'giao-dien', 'kich-hoat', 'kiem-dia-chi']);
  assert.deepEqual(m.xoaKetQua.sort(), ['giayPhepHetHan', 'maCaiDat', 'mayChuGiayPhep']);
  assert.deepEqual(canLamLai(CU, CU, { doiBieuTrung: true }).buoc.sort(), ['ban-giao', 'giao-dien', 'kiem-dia-chi']);
});

test('áp vào trạng thái: bỏ dấu xong và kết quả liên quan, giữ phần còn lại', () => {
  const tt = { buoc: { 'du-an': 'xong', csdl: 'xong', trang: 'xong', 'giao-dien': 'xong', 'ban-giao': 'xong' }, ketQua: { supabaseDuAn: 'abc', pagesTen: 'so-a', pagesDiaChi: 'https://so-a.pages.dev', maCaiDat: 'x' } };
  apLamLai(tt, canLamLai(CU, { ...CU, tenDiaChi: 'so-b' }));
  assert.deepEqual(tt, { buoc: { 'du-an': 'xong', csdl: 'xong' }, ketQua: { supabaseDuAn: 'abc', maCaiDat: 'x' } });
});
