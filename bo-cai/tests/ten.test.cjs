'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { boDau, goiYTenDiaChi, kiemThongTin, matKhauCsdl, TEN_DIA_CHI } = require('../src/chung/ten.cjs');

test('bỏ dấu tiếng Việt, kể cả chữ hoa và dạng tách dấu', () => {
  assert.equal(boDau('Đảng ủy xã Hòa An'), 'dang uy xa hoa an');
  assert.equal(boDau('ƯỚC NGUYỆN'), 'uoc nguyen');
  assert.equal(boDau('à ế'), 'a e');
});

test('gợi ý tên địa chỉ từ tên đơn vị', () => {
  assert.equal(goiYTenDiaChi('Đảng ủy xã Hòa An'), 'dang-uy-xa-hoa-an');
  assert.equal(goiYTenDiaChi('  Sở Công Thương — tỉnh Cao Bằng  '), 'so-cong-thuong-tinh-cao-bang');
  const dai = goiYTenDiaChi('Văn phòng Hội đồng nhân dân và Ủy ban nhân dân huyện Trùng Khánh');
  assert.ok(dai.length <= 40 && !dai.endsWith('-') && TEN_DIA_CHI.test(dai), dai);
  assert.equal(goiYTenDiaChi(''), '');
});

test('tên địa chỉ: 3–40 ký tự, không gạch nối ở hai đầu', () => {
  for (const dung of ['a-b', 'abc', 'xa-hoa-an-2026', 'a'.repeat(40)]) assert.ok(TEN_DIA_CHI.test(dung), dung);
  for (const sai of ['ab', '-ab', 'ab-', 'Abc', 'a_b', 'a b', 'a'.repeat(41), 'đảng']) assert.ok(!TEN_DIA_CHI.test(sai), sai);
});

test('kiểm thông tin: hợp lệ thì trả bản đã chuẩn hoá', () => {
  const k = kiemThongTin({ maKichHoat: ' THU-2026-ABCD ', tenDonVi: '  Đảng ủy   xã Hòa An ', tenDiaChi: ' Xa-Hoa-An ', thu: ' DonVi@Gmail.com ' });
  assert.equal(k.hopLe, true);
  assert.deepEqual(k.loi, {});
  assert.deepEqual(k.sach, { maKichHoat: 'THU-2026-ABCD', tenDonVi: 'Đảng ủy xã Hòa An', tenDiaChi: 'xa-hoa-an', thu: 'donvi@gmail.com' });
});

test('kiểm thông tin: báo lỗi đúng ô, câu tiếng Việt', () => {
  const k = kiemThongTin({ maKichHoat: 'ngắn', tenDonVi: 'ab', tenDiaChi: 'có dấu', thu: 'khong-phai-thu' });
  assert.equal(k.hopLe, false);
  assert.deepEqual(Object.keys(k.loi).sort(), ['maKichHoat', 'tenDiaChi', 'tenDonVi', 'thu']);
  assert.match(k.loi.tenDiaChi, /chữ thường không dấu/);
  assert.equal(kiemThongTin(null).hopLe, false);
  assert.equal(kiemThongTin({ maKichHoat: 'MA-HOP-LE-1', tenDonVi: 'Đơn vị thử', tenDiaChi: 'don-vi-thu', thu: 'a@b.vn' }).hopLe, true);
});

test('mật khẩu cơ sở dữ liệu: đủ dài, chỉ chữ và số dễ đọc, mỗi lần một khác', () => {
  const a = matKhauCsdl();
  const b = matKhauCsdl();
  assert.equal(a.length, 32);
  assert.match(a, /^[A-HJ-NP-Za-km-z2-9]+$/);
  assert.notEqual(a, b);
  assert.equal(matKhauCsdl(48).length, 48);
});
