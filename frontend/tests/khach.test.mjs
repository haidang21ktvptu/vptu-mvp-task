// Chế độ khách của cổng thông tin (v3.39, migration 0147 — CAU-HOI X-5): phần thuần của lib/khach.js — mã truy cập của khách còn hạn hay không, đọc mã đã
// lưu trong sessionStorage, nhận kết quả của Edge Function cong-thong-tin, hẹn giờ xin mã mới; menu bánh răng và nhãn của khách.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KHOA_LUU, KHOA_CONG, TEN_KHACH, DU_TRU_GIAY, conHan, docLuu, tuKetQua, choLamMoi } from '../src/lib/khach.js';
import { state, taiKhoanQuanTri } from '../src/lib/state.js';
import { tenNguoiXuat, nhanChiXem } from '../src/lib/chi-xem.js';
import { readFileSync } from 'node:fs';
import { troGiupHtml } from '../src/views/shared/ca-nhan/tro-giup.js';
import { nhanChucDanh } from '../src/lib/constants.js';
import { menuCuaVai } from '../src/views/shell/menu.js';

const T0 = Date.UTC(2026, 11, 8, 12, 0, 0);   // mốc thời gian (ms)
const giay = Math.floor(T0 / 1000);
const ma = (conLai) => ({ access_token: 'ma-thu', het_han: giay + conLai, id: 'id-khach' });

test('conHan: còn hơn 5 phút mới dùng; thiếu trường là hết hạn', () => {
  assert.equal(KHOA_LUU, 'vptu.khach'); assert.equal(DU_TRU_GIAY, 300);
  assert.equal(conHan(ma(3600), T0), true);
  assert.equal(conHan(ma(301), T0), true);
  assert.equal(conHan(ma(300), T0), false, 'đúng 5 phút: coi như hết hạn');
  assert.equal(conHan(ma(-10), T0), false);
  assert.equal(conHan(ma(10), T0, 0), true, 'dự trữ 0: còn hạn thật');
  assert.equal(conHan({ het_han: giay + 3600, id: 'x' }, T0), false, 'thiếu mã');
  assert.equal(conHan({ access_token: 'a', het_han: giay + 3600 }, T0), false, 'thiếu id tài khoản');
  assert.equal(conHan(null, T0), false);
});

test('docLuu: chuỗi hỏng, rỗng, hết hạn đều trả null; còn hạn trả đúng ba trường', () => {
  assert.equal(docLuu('', T0), null); assert.equal(docLuu(null, T0), null); assert.equal(docLuu('{hong', T0), null);
  assert.equal(docLuu(JSON.stringify(ma(100)), T0), null, 'sắp hết hạn');
  assert.deepEqual(docLuu(JSON.stringify({ ...ma(1800), thua: 1 }), T0), ma(1800), 'bỏ trường thừa');
});

test('tuKetQua: cổng đóng hoặc trả thiếu là null; cổng mở trả mã', () => {
  assert.equal(tuKetQua(null, T0), null);
  assert.equal(tuKetQua({ mo: false }, T0), null);
  assert.equal(tuKetQua({ mo: true, access_token: 'a', het_han: giay + 30, id: 'x' }, T0), null, 'mã còn dưới một phút không nhận');
  assert.equal(tuKetQua({ mo: true, het_han: giay + 3600, id: 'x' }, T0), null, 'thiếu mã');
  assert.deepEqual(tuKetQua({ mo: true, access_token: 'a', het_han: String(giay + 1200), id: 'x' }, T0), { access_token: 'a', het_han: giay + 1200, id: 'x' });
});

test('choLamMoi: xin mã mới trước lúc hết hạn 5 phút, ít nhất 30 giây', () => {
  assert.equal(choLamMoi(ma(3600), T0), (3600 - 300) * 1000);
  assert.equal(choLamMoi(ma(200), T0), 30_000);
});

test('Khách: nhãn trên dải, menu như tài khoản chỉ xem (không Giao việc, Việc của tôi, Quản trị)', () => {
  const khach = { role_group: 'A3', chi_xem: true, khach: true, full_name: 'Khách' };
  assert.equal(nhanChucDanh(khach), 'Xem không cần đăng nhập');
  const menu = menuCuaVai(khach, { nvq: {} }).map((m) => m.id);
  assert.deepEqual(menu.slice(0, 4), ['navTongQuan', 'navKl', 'navTheoVanBan', 'navBaoCao']);
  for (const id of ['navDieuHanh', 'navGiaoViec', 'navDaGiao', 'navQuanTri', 'navNqCapNhat', 'navNqQuanLy']) assert.ok(!menu.includes(id), id);
  assert.ok(menu.includes('navNqTongQuan') && menu.includes('navNqDanhMuc') && menu.includes('navNqBaoCao'), 'các màn xem của Nhiệm vụ quý');
  // v3.39 (X-7): khung cổng thông tin — Trợ giúp là mục cuối thanh menu của khách, không thuộc nhóm nào; tài khoản chỉ xem (đã đăng nhập) không có mục này.
  const cuoi = menuCuaVai(khach, { nvq: {} }).at(-1);
  assert.deepEqual([cuoi.id, cuoi.action, cuoi.nhom, cuoi.duoi], ['navTroGiup', 'openTroGiup', '', undefined]);
  assert.ok(!menuCuaVai({ role_group: 'A3', chi_xem: true }, { nvq: {} }).some((m) => m.id === 'navTroGiup'));
});

test('Tài khoản khách: tên dành riêng không tạo được ở Quản trị, không nằm trong danh sách tài khoản; tên người xuất của khách', () => {
  assert.equal(TEN_KHACH, 'khach-cong-thong-tin');
  assert.equal(/^[a-z0-9_.]{3,40}$/.test(TEN_KHACH), false, 'biểu mẫu Tạo tài khoản (chữ thường, số, gạch dưới, dấu chấm) không nhận tên có gạch nối');
  const cu = [state.accounts, state.accountsAn];
  state.accounts = [{ id: 'a', username: 'cv1', full_name: 'Chuyên viên' }];
  state.accountsAn = [{ id: 'k', username: TEN_KHACH, chi_xem: true }, { id: 'x', username: 'xem1', chi_xem: true }, { id: 'd', username: 'cu.xoa.1', da_xoa: true }];
  assert.deepEqual(taiKhoanQuanTri().map((a) => a.id), ['a', 'x'], 'không gồm tài khoản khách, không gồm tài khoản đã xoá');
  [state.accounts, state.accountsAn] = cu;
  assert.equal(tenNguoiXuat({ khach: true, full_name: 'Khách', username: null }), 'Khách (xem không cần đăng nhập)');
  assert.equal(tenNguoiXuat({ full_name: 'Nguyễn Văn A', username: 'nva' }), 'Nguyễn Văn A (nva)');
  assert.equal(nhanChiXem({ chi_xem: true }), 'tài khoản chỉ xem'); assert.equal(nhanChiXem({ chi_xem: true, khach: true }), 'xem không cần đăng nhập');
  assert.equal(nhanChiXem({ chi_xem: true, khach: true }, true), 'Xem không cần đăng nhập'); assert.equal(nhanChiXem({ chi_xem: true }, true), 'Tài khoản chỉ xem');
});

test('index.html: khoá nhớ "cổng đang mở" trong đoạn mã đầu trang trùng KHOA_CONG; màn đăng nhập có lối xem, dải đầu có nút Đăng nhập của khách', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.equal(KHOA_CONG, 'vptu.cong');
  assert.ok(html.includes(`localStorage.getItem('${KHOA_CONG}') === '1'`), 'đoạn mã đầu trang đọc đúng khoá');
  assert.match(html, /id="khachDangNhap"[^>]*data-action="dangNhapTuKhach"/);
  assert.match(html, /id="dnVeXem" class="dn-xem hidden"><a id="dnXemKhach"/);
});

test('index.html: khung cổng thông tin (X-7) — băng nhận diện, chỗ đặt thanh menu ngang và ô tìm, dòng tiện ích, chân trang; thứ tự cụm phải của dải giữ nguyên', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  // v3.40: tên đơn vị trong index.html là chỗ giữ %VITE_DV_…% — Vite thay lúc dựng bằng giá trị cấu hình (mặc định: Văn phòng Tỉnh ủy Cao Bằng, tests/don-vi.test.mjs).
  assert.match(html, /<div class="kc-ten"><span>%VITE_DV_NHAN_DIEN%<\/span><b>Hệ thống quản trị nhiệm vụ theo kết quả<\/b><\/div>/);
  assert.match(html, /<div class="kc-vao">\s*<button type="button" id="khachDangNhap"[\s\S]*?Đăng nhập<\/button>\s*<span>Dành cho cán bộ %VITE_DV_TEN%<\/span>/);
  assert.match(html, /<div class="kc-thanh">\s*<nav id="mainNav" class="menu"[^>]*><\/nav>\s*<div id="kcTim" class="kc-tim"><\/div>\s*<\/div>/);
  assert.match(html, /<main class="trang">\s*(<!--[\s\S]*?-->\s*)?<div id="kcTienIch" class="kc-tien-ich"><\/div>/);
  assert.match(html, /<footer id="kcChan" class="kc-chan">[\s\S]*?%VITE_DV_TEN_DAY_DU%[\s\S]*?id="kcPhienBan"/);
  const phai = html.slice(html.indexOf('<div class="phai">'), html.indexOf('</header>'));
  const viTri = ['class="tim-nhanh"', 'class="nguoi"', 'class="banh-rang"', 'class="kc-vao"'].map((x) => phai.indexOf(x));
  assert.ok(viTri.every((v, i) => v > -1 && (i === 0 || v > viTri[i - 1])), 'Tìm → tên người dùng → bánh răng → nút Đăng nhập của khách');
});

test('Trợ giúp: khách và tài khoản chỉ xem có phần riêng, không hiện hướng dẫn của chuyên viên; các vai khác như cũ', () => {
  const khach = troGiupHtml('A3', { role_group: 'A3', chi_xem: true, khach: true });
  assert.match(khach, /Xem không cần đăng nhập/); assert.match(khach, /bấm <b>Đăng nhập<\/b>/);
  for (const cu of ['Việc của tôi', 'Chuông', 'Mật khẩu', 'Đăng xuất', 'Bánh răng']) assert.ok(!khach.includes(cu), `khách không thấy "${cu}"`);
  assert.match(khach, /<b>Ô tìm<\/b>/); assert.match(khach, /<b>Kiểu giao diện<\/b>/);
  const xem = troGiupHtml('A3', { role_group: 'A3', chi_xem: true });
  assert.match(xem, /Tài khoản chỉ xem/); assert.ok(!xem.includes('Việc của tôi')); assert.match(xem, /Mật khẩu/, 'tài khoản chỉ xem vẫn có phần chung');
  assert.match(troGiupHtml('A3', { role_group: 'A3' }), /Việc của tôi/);
  assert.match(troGiupHtml('A1'), /Lãnh đạo Văn phòng/);
});
