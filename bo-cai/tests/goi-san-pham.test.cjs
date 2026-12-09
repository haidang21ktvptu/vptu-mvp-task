'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { taoGoiSanPham } = require('../src/chung/goi-san-pham.cjs');
const { htmlPhieu, ngayVN } = require('../src/chung/phieu-ban-giao.cjs');
const { thuMucTam } = require('./tro-giup.cjs');

function taoGoi(t, sua = () => {}) {
  const d = path.join(thuMucTam(t), 'san-pham');
  for (const x of ['csdl', path.join('ham', 'tro-ly-ai', 'phu'), path.join('ham', 'cong-thong-tin'), 'giao-dien']) fs.mkdirSync(path.join(d, x), { recursive: true });
  fs.writeFileSync(path.join(d, 'csdl', '0001_goc.sql'), 'SELECT 1;');
  fs.writeFileSync(path.join(d, 'ham', 'tro-ly-ai', 'index.ts'), 'a');
  fs.writeFileSync(path.join(d, 'ham', 'tro-ly-ai', 'csdl.js'), 'b');
  fs.writeFileSync(path.join(d, 'ham', 'tro-ly-ai', 'phu', 'x.js'), 'c');
  fs.writeFileSync(path.join(d, 'ham', 'cong-thong-tin', 'index.ts'), 'd');
  fs.writeFileSync(path.join(d, 'giao-dien', 'index.html'), '<html>');
  fs.writeFileSync(path.join(d, 'ma-nguon.zip'), 'zip');
  const banKe = { ten: 'HTQTNV', phienBan: 'v3.40.0', commit: 'abc', csdl: [{ tep: '0001_goc.sql', phienBan: '0001', ten: 'goc' }], ham: [{ ten: 'tro-ly-ai' }, { ten: 'cong-thong-tin' }], giaoDien: { soTep: 1 } };
  sua(banKe, d);
  fs.writeFileSync(path.join(d, 'san-pham.json'), JSON.stringify(banKe));
  return d;
}

test('gói sản phẩm: đọc bảng kê, tệp migration, các tệp mã của một hàm (kể cả thư mục con, tên dùng gạch chéo xuôi)', (t) => {
  const g = taoGoiSanPham({ thuMuc: taoGoi(t) });
  assert.deepEqual(g.kiem(), { phienBan: 'v3.40.0', commit: 'abc', soCsdl: 1, soHam: 2, soTepGiaoDien: 1 });
  assert.equal(g.docCsdl('0001_goc.sql').toString(), 'SELECT 1;');
  assert.equal(g.docCsdl('../csdl/0001_goc.sql').toString(), 'SELECT 1;', 'chỉ lấy tên tệp');
  assert.deepEqual(g.tepHam('tro-ly-ai').map((x) => [x.ten, x.noiDung.toString()]), [['csdl.js', 'b'], ['index.ts', 'a'], ['phu/x.js', 'c']]);
  assert.throws(() => g.tepHam('ham-la'), /không có hàm/);
});

test('gói sản phẩm thiếu phần hoặc hỏng: báo rõ, bảo tải lại tệp cài', (t) => {
  assert.throws(() => taoGoiSanPham({ thuMuc: path.join(thuMucTam(t), 'khong-co') }).kiem(), /thiếu gói sản phẩm/);
  assert.throws(() => taoGoiSanPham({ thuMuc: taoGoi(t, (b) => { b.csdl = []; }) }).banKe(), /không đúng dạng/);
  assert.throws(() => taoGoiSanPham({ thuMuc: taoGoi(t, (b, d) => fs.rmSync(path.join(d, 'csdl', '0001_goc.sql'))) }).kiem(), /thiếu 1 tệp \(ví dụ csdl\/0001_goc\.sql\)/);
  assert.throws(() => taoGoiSanPham({ thuMuc: taoGoi(t, (b, d) => { fs.rmSync(path.join(d, 'ma-nguon.zip')); fs.rmSync(path.join(d, 'giao-dien', 'index.html')); }) }).kiem(), /thiếu 2 tệp/);
});

const PHIEU = { tenDonVi: 'Sở <Công Thương>', diaChi: 'https://so-cong-thuong.pages.dev', quanTri: { tenDangNhap: 'quantri', hoTen: 'Nguyễn Văn A', matKhauTam: 'Ab3dEf6hJk8m' }, thu: 'donvi@example.vn',
  supabaseDuAn: 'abcdefghijklmnopqrst', supabaseVung: 'ap-southeast-1', pagesTen: 'so-cong-thuong', phienBan: 'v3.40.0', giayPhepHetHan: '2027-12-31', soLich: 4, soPhong: 3, lucCai: '2026-12-09T13:00:00Z' };

test('phiếu bàn giao: đủ địa chỉ, tài khoản, mật khẩu tạm, nơi đặt hệ thống; chữ nhập vào được thoát ký tự', () => {
  const h = htmlPhieu(PHIEU);
  assert.ok(h.includes('Sở &lt;Công Thương&gt;') && !h.includes('<Công'));
  assert.ok(h.includes('<a href="https://so-cong-thuong.pages.dev">https://so-cong-thuong.pages.dev</a>'));
  assert.ok(h.includes('<code>quantri</code> (Nguyễn Văn A)'));
  assert.ok(h.includes('<code>Ab3dEf6hJk8m</code>'));
  assert.ok(h.includes('đến hết ngày 31/12/2027'));
  assert.ok(h.includes('dự án <code>abcdefghijklmnopqrst</code> (vùng ap-southeast-1)'));
  assert.ok(h.includes('Đã đặt lịch chạy hằng ngày lúc 07:30'));
  assert.ok(h.includes('Ngày cài: 09/12/2026. Phiên bản: v3.40.0.'));
  assert.ok(!h.includes('—'), 'phiếu in không dùng gạch ngang dài');
  assert.equal(ngayVN('2026-01-05'), '05/01/2026');
});

test('phiếu bàn giao: không thời hạn, chưa đặt được lịch, không còn mật khẩu tạm', () => {
  const h = htmlPhieu({ ...PHIEU, giayPhepHetHan: null, soLich: 0, quanTri: { ...PHIEU.quanTri, matKhauTam: null } });
  assert.ok(h.includes('không thời hạn'));
  assert.ok(h.includes('Chưa đặt được lịch chạy hằng ngày'));
  assert.ok(h.includes('Người quản trị đã đổi mật khẩu.') && !h.includes('Ab3dEf6hJk8m'));
});
