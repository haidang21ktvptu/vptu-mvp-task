'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { cauHinhDonVi, TEN_DANG_NHAP_QUAN_TRI, DUOI_THU_DANG_NHAP } = require('../src/chung/don-vi.cjs');

const PHONG = [{ ma: 'P01', ten: 'Văn phòng Sở', ngan: 'VP Sở' }, { ma: 'P02', ten: 'Phòng Quản lý thương mại', ngan: 'Quản lý thương mại' }];

test('cấu hình đơn vị: có cơ quan cấp trên thì dải đầu trang hai dòng, dòng nhận diện ghép hai tên', () => {
  const c = cauHinhDonVi({ tenDonVi: 'Sở Công Thương tỉnh Cao Bằng', tenNgan: 'Sở Công Thương', capTren: 'Ủy ban nhân dân tỉnh Cao Bằng', diaDanh: 'Cao Bằng', phong: PHONG });
  assert.deepEqual(c, {
    VITE_DV_TEN: 'Sở Công Thương', VITE_DV_TEN_DAY_DU: 'Sở Công Thương tỉnh Cao Bằng', VITE_DV_TIEU_DE: 'Sở Công Thương',
    VITE_DV_NHAN_DIEN: 'Ủy ban nhân dân tỉnh Cao Bằng · Sở Công Thương', VITE_DV_CAP_TREN: 'Ủy ban nhân dân tỉnh Cao Bằng', VITE_DV_DONG_DUOI: 'Sở Công Thương',
    VITE_DV_HO_TRO: 'Quản trị hệ thống của Sở Công Thương', VITE_DV_BIEU_TRUNG: 'Biểu trưng Sở Công Thương', VITE_DV_DIA_DANH: 'Cao Bằng',
    VITE_DV_PHONG: [['P01', 'Văn phòng Sở', 'VP Sở'], ['P02', 'Phòng Quản lý thương mại', 'Quản lý thương mại']],
  });
});

test('cấu hình đơn vị: không có cơ quan cấp trên, không có tên ngắn', () => {
  const c = cauHinhDonVi({ tenDonVi: 'Đảng ủy xã Hòa An', tenNgan: '', capTren: '', diaDanh: 'Hòa An', phong: PHONG.slice(0, 1) });
  assert.equal(c.VITE_DV_TEN, 'Đảng ủy xã Hòa An');
  assert.equal(c.VITE_DV_NHAN_DIEN, 'Đảng ủy xã Hòa An');
  assert.equal(c.VITE_DV_CAP_TREN, '');
  assert.equal(c.VITE_DV_PHONG.length, 1);
  assert.equal(`${TEN_DANG_NHAP_QUAN_TRI}${DUOI_THU_DANG_NHAP}`, 'quantri@vptu.caobang.local');
});
