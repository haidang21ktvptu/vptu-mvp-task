'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { boDau, goiYTenDiaChi, kiemThongTin, tachPhong, phongThanhVan, matKhauCsdl, matKhauTam, TEN_DIA_CHI } = require('../src/chung/ten.cjs');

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

const DU = { maKichHoat: ' htqt-0a1b2-c3d4e-5f607-18293 ', tenDonVi: '  Sở   Công Thương tỉnh Cao Bằng ', tenNgan: ' Sở Công Thương ', capTren: 'Ủy ban nhân dân tỉnh Cao Bằng',
  diaDanh: ' Cao Bằng ', phong: 'Văn phòng Sở | VP Sở\n\n  Phòng Quản lý   thương mại \r\nPhòng Kế hoạch - Tài chính', quanTri: ' Nguyễn Văn   A ', tenDiaChi: ' So-Cong-Thuong ', thu: ' DonVi@Gmail.com ' };

test('kiểm thông tin: hợp lệ thì trả bản đã chuẩn hoá, phòng được đánh mã P01…', () => {
  const k = kiemThongTin(DU);
  assert.deepEqual(k.loi, {});
  assert.equal(k.hopLe, true);
  assert.deepEqual(k.sach, { maKichHoat: 'HTQT-0A1B2-C3D4E-5F607-18293', tenDonVi: 'Sở Công Thương tỉnh Cao Bằng', tenNgan: 'Sở Công Thương', capTren: 'Ủy ban nhân dân tỉnh Cao Bằng',
    diaDanh: 'Cao Bằng', quanTri: 'Nguyễn Văn A', tenDiaChi: 'so-cong-thuong', thu: 'donvi@gmail.com',
    phong: [{ ma: 'P01', ten: 'Văn phòng Sở', ngan: 'VP Sở' }, { ma: 'P02', ten: 'Phòng Quản lý thương mại', ngan: 'Quản lý thương mại' }, { ma: 'P03', ten: 'Phòng Kế hoạch - Tài chính', ngan: 'Kế hoạch - Tài chính' }] });
  // Không nhập tên ngắn thì dùng tên đầy đủ; cơ quan cấp trên được để trống.
  const k2 = kiemThongTin({ ...DU, tenNgan: '', capTren: '' });
  assert.equal(k2.hopLe, true);
  assert.equal(k2.sach.tenNgan, 'Sở Công Thương tỉnh Cao Bằng');
  assert.equal(k2.sach.capTren, '');
  assert.equal(phongThanhVan(k.sach.phong), 'Văn phòng Sở | VP Sở\nPhòng Quản lý thương mại\nPhòng Kế hoạch - Tài chính', 'điền lại ô nhập khi mở lại bộ cài');
});

test('kiểm thông tin: báo lỗi đúng ô, câu tiếng Việt', () => {
  const k = kiemThongTin({ maKichHoat: 'ngắn', tenDonVi: 'ab', tenDiaChi: 'có dấu', thu: 'khong-phai-thu' });
  assert.equal(k.hopLe, false);
  assert.deepEqual(Object.keys(k.loi).sort(), ['diaDanh', 'maKichHoat', 'phong', 'quanTri', 'tenDiaChi', 'tenDonVi', 'thu']);
  assert.match(k.loi.tenDiaChi, /chữ thường không dấu/);
  assert.equal(kiemThongTin(null).hopLe, false);
});

test('tên không nhận ký tự có nghĩa trong HTML và trong chuỗi lệnh', () => {
  for (const [truong, xau] of [['tenDonVi', 'Sở <b>Công</b> Thương'], ['tenNgan', 'Sở "Công Thương"'], ['capTren', "UBND tỉnh O'Bang"], ['diaDanh', 'Cao & Bằng'], ['quanTri', 'A\\B C'], ['quanTri', 'A`B C']]) {
    const k = kiemThongTin({ ...DU, [truong]: xau });
    assert.equal(k.hopLe, false, `${truong}: ${xau}`);
    assert.match(k.loi[truong], /Không dùng các ký tự/);
  }
  assert.match(kiemThongTin({ ...DU, phong: 'Phòng A\nPhòng <B>' }).loi.phong, /Không dùng các ký tự/);
});

test('danh sách phòng: mỗi dòng một phòng; không trùng, không rỗng, tối đa 30', () => {
  assert.match(tachPhong('').loi, /ít nhất một phòng/);
  assert.match(tachPhong('Phòng A\nphòng a').loi, /bị lặp/);
  assert.match(tachPhong('A').loi, /từ 2 đến 80/);
  assert.match(tachPhong(Array.from({ length: 31 }, (_, i) => `Phòng số ${i + 1}`).join('\n')).loi, /Tối đa 30/);
  const k = tachPhong(Array.from({ length: 12 }, (_, i) => `Phòng số ${i + 1}`).join('\n'));
  assert.equal(k.loi, '');
  assert.deepEqual(k.ds.map((p) => p.ma).slice(8), ['P09', 'P10', 'P11', 'P12']);
  assert.deepEqual(tachPhong('Ban Tổ chức').ds, [{ ma: 'P01', ten: 'Ban Tổ chức', ngan: 'Ban Tổ chức' }]);
});

test('mật khẩu tạm của tài khoản quản trị: 12 ký tự, có cả chữ và số', () => {
  for (let i = 0; i < 50; i++) { const m = matKhauTam(); assert.equal(m.length, 12); assert.match(m, /[0-9]/); assert.match(m, /[A-Za-z]/); assert.match(m, /^[A-HJ-NP-Za-km-z2-9]+$/); }
});

test('mật khẩu cơ sở dữ liệu: đủ dài, chỉ chữ và số dễ đọc, mỗi lần một khác', () => {
  const a = matKhauCsdl();
  const b = matKhauCsdl();
  assert.equal(a.length, 32);
  assert.match(a, /^[A-HJ-NP-Za-km-z2-9]+$/);
  assert.notEqual(a, b);
  assert.equal(matKhauCsdl(48).length, 48);
});
