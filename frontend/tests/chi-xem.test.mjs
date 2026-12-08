// v3.38 (migration 0144, 0145 — CAU-HOI X-2, X-3): tài khoản CHỈ XEM và tài khoản đã xoá ở phía giao diện — menu chỉ có các màn xem, đường dẫn của màn
// ghi bị từ chối, chức danh, danh bạ (không vào danh sách chọn người; Quản trị vẫn thấy tài khoản chỉ xem; tài khoản đã xoá vẫn hiện tên), phiếu bàn giao.
// Chốt thật ở cơ sở dữ liệu (test RLS tk-0144, tk-0145).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { menuCuaVai, menuNvq } from '../src/views/shell/menu.js';
import { chonMo } from '../src/lib/tuyen.js';
import { nhanChucDanh } from '../src/lib/constants.js';
import { state, findAccount, taiKhoanQuanTri } from '../src/lib/state.js';
import { laChiXem } from '../src/lib/chi-xem.js';
import { dongBanGiao } from '../src/lib/ban-giao-xuat.js';

const XEM = { id: 'x1', username: 'xem_bto', full_name: 'Hoàng Thị Xem', role_group: 'A3', department: null, chi_xem: true, position_title: 'Chuyên viên Ban Tổ chức' };

test('Menu của tài khoản chỉ xem: bốn màn xem toàn Văn phòng và các màn xem của Nhiệm vụ quý; không màn ghi, không Quản trị', () => {
  const m = menuCuaVai(XEM, { xemToanBo: true, nvq: { quanLy: true, phanQuyen: true } });
  assert.deepEqual(m.map((x) => x.id), ['navTongQuan', 'navKl', 'navTheoVanBan', 'navBaoCao', 'navNqTongQuan', 'navNqDanhMuc', 'navNqBaoCao']);
  assert.equal(m.find((x) => x.id === 'navKl').action, 'openKlToanBo');
  assert.equal(m.find((x) => x.id === 'navKl').label, 'Toàn bộ nhiệm vụ');
  assert.deepEqual(m.filter((x) => x.duoi).map((x) => x.ngan), ['Tổng quan', 'Nhiệm vụ', 'Văn bản'], 'ba mục trên thanh dưới điện thoại');
  ['navDieuHanh', 'navGiaoViec', 'navDaGiao', 'navNqCapNhat', 'navNqQuanLy', 'navQuanTri', 'navNhapExcel', 'navChiDaoTTThuKy'].forEach((id) => assert.ok(!m.some((x) => x.id === id), id));
  assert.deepEqual(menuCuaVai(XEM).map((x) => x.id), ['navTongQuan', 'navKl', 'navTheoVanBan', 'navBaoCao'], 'không phụ thuộc cấu hình xem toàn bộ');
  assert.deepEqual(menuNvq(XEM, { quanLy: true }).map((x) => x.id), ['navNqTongQuan', 'navNqDanhMuc', 'navNqBaoCao']);
  assert.ok(menuCuaVai({ role_group: 'A3' }).some((x) => x.id === 'navGiaoViec'), 'chuyên viên thường không đổi');
});

test('Đường dẫn: tài khoản chỉ xem mở được các màn xem; màn ghi và Quản trị bị từ chối (về trang đầu)', () => {
  const menu = menuCuaVai(XEM, { nvq: {} }); const mo = (duong, the = '') => chonMo({ duong, the }, { vai: 'A3', menu, quyen: { quanTri: false, raSoat: false, nhapExcel: false } });
  assert.deepEqual(mo('Tong-quan'), { action: 'openTongQuan', ds: {} });
  assert.deepEqual(mo('Nhiem-vu'), { action: 'openKlToanBo', ds: {} });
  assert.deepEqual(mo('Theo-van-ban'), { action: 'openTheoVanBan', ds: {} });
  assert.deepEqual(mo('Bao-cao'), { action: 'openBaoCao', ds: {} });
  assert.deepEqual(mo('Tong-quan-quy'), { action: 'openNqTongQuan', ds: {} });
  ['Viec-cua-toi', 'Can-xu-ly', 'Giao-viec', 'Nhap-Excel', 'Viec-toi-da-giao', 'Cap-nhat-tuan', 'Quan-ly-danh-muc-quy', 'Ra-soat-phan-loai', 'Can-bo']
    .forEach((d) => assert.deepEqual(mo(d), { tuChoi: true }, d));
  assert.deepEqual(mo('Quan-tri', 'Tai-khoan'), { tuChoi: true });
  assert.deepEqual(mo('Ca-nhan'), { action: 'openCaNhan', ds: {} }, 'trang Cá nhân (đổi mật khẩu, số điện thoại) vẫn mở');
});

test('Chức danh dưới tên và nhận biết tài khoản chỉ xem', () => {
  assert.equal(nhanChucDanh(XEM), 'Chuyên viên Ban Tổ chức (chỉ xem)');
  assert.equal(nhanChucDanh({ ...XEM, position_title: '' }), 'Tài khoản chỉ xem');
  assert.ok(laChiXem(XEM)); assert.ok(!laChiXem({ role_group: 'A3' })); assert.ok(!laChiXem(null));
  state.user = XEM; assert.ok(laChiXem(), 'mặc định đọc người đang đăng nhập'); state.user = null;
});

test('Danh bạ: tài khoản chỉ xem, đã xoá không vào danh sách chọn người; Quản trị thấy tài khoản chỉ xem; tên tài khoản đã xoá vẫn tra được', () => {
  const a = { id: 'a', username: 'cv_a', full_name: 'Nông Văn A', role_group: 'A3', department: 'TH' };
  const xoa = { id: 'd', username: 'cv_d.xoa.1a2b3c4d', full_name: 'Lý Văn D (đã xoá)', role_group: 'A3', bi_khoa: true, da_xoa: true };
  state.accounts = [a]; state.accountsAn = [XEM, xoa];
  assert.deepEqual(taiKhoanQuanTri().map((x) => x.id), ['a', 'x1'], 'Quản trị › Tài khoản: không gồm tài khoản đã xoá');
  assert.equal(findAccount('a').full_name, 'Nông Văn A');
  assert.equal(findAccount('d').full_name, 'Lý Văn D (đã xoá)', 'việc, lịch sử cũ vẫn hiện tên');
  assert.equal(findAccount('x1').username, 'xem_bto');
  assert.equal(findAccount('khong-co'), undefined);
  assert.ok(!state.accounts.some((x) => x.chi_xem || x.da_xoa));
  const [phieu] = dongBanGiao([{ id: 'x1', username: 'xem_bto', full_name: 'Hoàng Thị Xem', mat_khau_tam: 'Abc23456xy' }], taiKhoanQuanTri());
  assert.equal(phieu.vai, 'Chỉ xem', 'phiếu bàn giao ghi đúng loại tài khoản');
  assert.equal(phieu.chuc_danh, 'Chuyên viên Ban Tổ chức');
  state.accounts = []; state.accountsAn = [];
});
