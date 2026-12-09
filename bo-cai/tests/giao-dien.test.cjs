'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { hoanThien, thayChoGiu, noiDungCauHinh, nguonCua } = require('../src/chung/giao-dien.cjs');
const { DU_AN, TRUONG_HTML, choGiu } = require('../src/chung/cho-giu.cjs');
const { cauHinhDonVi } = require('../src/chung/don-vi.cjs');

const CAU_HINH = cauHinhDonVi({ tenDonVi: 'Sở Công Thương tỉnh Cao Bằng', tenNgan: 'Sở Công Thương', capTren: 'Ủy ban nhân dân tỉnh Cao Bằng', diaDanh: 'Cao Bằng',
  phong: [{ ma: 'P01', ten: 'Văn phòng Sở', ngan: 'VP Sở' }] });
const TRANG = `<!doctype html><html><head><meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; connect-src 'self' https://${DU_AN}.supabase.co wss://${DU_AN}.supabase.co https://goc.supabase.co">
  <script src="/cau-hinh.js"></script><title>Hệ thống quản trị nhiệm vụ — ${choGiu('VITE_DV_TIEU_DE')}</title></head>
  <body><span>${choGiu('VITE_DV_CAP_TREN')}</span><b>${choGiu('VITE_DV_DONG_DUOI')}</b><img alt="${choGiu('VITE_DV_BIEU_TRUNG')}"><p>${choGiu('VITE_DV_NHAN_DIEN')}</p>
  <p>Dành cho cán bộ ${choGiu('VITE_DV_TEN')}</p><footer>${choGiu('VITE_DV_TEN_DAY_DU')} — ${choGiu('VITE_DV_HO_TRO')}</footer></body></html>`;

const banSao = (v) => JSON.parse(JSON.stringify(v));   // giá trị tạo trong ngữ cảnh chạy riêng (vm) có nguyên mẫu khác — so theo nội dung

function taoGoi() {
  const goc = fs.mkdtempSync(path.join(os.tmpdir(), 'bo-cai-gd-'));
  const nguon = path.join(goc, 'giao-dien');
  fs.mkdirSync(path.join(nguon, 'Quan-tri'), { recursive: true });
  fs.mkdirSync(path.join(nguon, 'brand'));
  fs.mkdirSync(path.join(nguon, 'assets'));
  for (const t of ['index.html', 'Tong-quan.html', path.join('Quan-tri', 'Tai-khoan.html')]) fs.writeFileSync(path.join(nguon, t), TRANG);
  fs.writeFileSync(path.join(nguon, 'assets', 'index-abc.js'), `const a="${choGiu('VITE_DV_TEN')}";`);
  fs.writeFileSync(path.join(nguon, 'brand', 'bieu-trung.png'), 'ANH-TRUNG-TINH');
  return { goc, nguon, dich: path.join(goc, 'lam-viec', 'giao-dien') };
}

test('thay chỗ giữ trong trang: tên đơn vị được thoát ký tự, chính sách nội dung trỏ tới máy chủ dữ liệu của đơn vị', () => {
  const html = thayChoGiu(TRANG, { cauHinh: { ...CAU_HINH, VITE_DV_TEN: 'A & B <c>' }, supabaseUrl: 'https://abcdefghijklmnopqrst.supabase.co/' });
  assert.ok(html.includes('connect-src \'self\' https://abcdefghijklmnopqrst.supabase.co wss://abcdefghijklmnopqrst.supabase.co https://goc.supabase.co'));
  assert.ok(html.includes('Dành cho cán bộ A &amp; B &lt;c&gt;'));
  assert.ok(html.includes('<title>Hệ thống quản trị nhiệm vụ — Sở Công Thương</title>'));
  assert.ok(!html.includes('@@') && !html.includes(DU_AN));
  // Máy chủ thử cục bộ (http) → kết nối thời gian thực ws://
  const cucBo = thayChoGiu(TRANG, { cauHinh: CAU_HINH, supabaseUrl: 'http://127.0.0.1:54321' });
  assert.ok(cucBo.includes("connect-src 'self' http://127.0.0.1:54321 ws://127.0.0.1:54321 https://goc.supabase.co"));
  assert.throws(() => nguonCua('ftp://x'), /https/);
  assert.equal(TRUONG_HTML.filter((k) => k !== 'VITE_DV_DIA_DANH').every((k) => TRANG.includes(choGiu(k))), true, 'trang mẫu của test có đủ chỗ giữ');
});

test('tệp cau-hinh.js: là mã chạy được, đặt đúng window.__CAU_HINH__, không chèn được thẻ đóng script', () => {
  const nd = noiDungCauHinh({ VITE_DV_TEN: 'Tên có </script><script>x', VITE_DV_PHONG: [['P01', 'Văn phòng Sở', 'VP Sở']], VITE_SUPABASE_URL: 'https://a.supabase.co' });
  assert.ok(!nd.includes('</script>'));
  const cuaSo = {};
  vm.runInNewContext(nd, { window: cuaSo });
  assert.equal(cuaSo.__CAU_HINH__.VITE_DV_TEN, 'Tên có </script><script>x');
  assert.deepEqual(banSao(cuaSo.__CAU_HINH__.VITE_DV_PHONG), [['P01', 'Văn phòng Sở', 'VP Sở']]);
});

test('hoàn thiện giao diện: chép gói, thay mọi trang, ghi cau-hinh.js, giữ nguyên gói mã, đặt biểu trưng của đơn vị', () => {
  const { goc, nguon, dich } = taoGoi();
  try {
    const bieuTrung = path.join(goc, 'logo.png'); fs.writeFileSync(bieuTrung, 'ANH-CUA-DON-VI');
    const k = hoanThien({ nguon, dich, cauHinh: CAU_HINH, supabaseUrl: 'https://abcdefghijklmnopqrst.supabase.co', khoaCongKhai: 'khoa-cong-khai-thu',
      mayChuGiayPhep: 'https://goc.supabase.co/functions/v1/bo-cai-uy-quyen', maCaiDat: '123e4567-e89b-42d3-a456-426614174000', bieuTrung });
    assert.deepEqual(k, { soTep: 6, soHtml: 3 });
    for (const t of ['index.html', 'Tong-quan.html', path.join('Quan-tri', 'Tai-khoan.html')]) {
      const html = fs.readFileSync(path.join(dich, t), 'utf8');
      assert.ok(html.includes('Ủy ban nhân dân tỉnh Cao Bằng · Sở Công Thương') && !html.includes('@@'), t);
    }
    assert.equal(fs.readFileSync(path.join(dich, 'assets', 'index-abc.js'), 'utf8'), `const a="${choGiu('VITE_DV_TEN')}";`, 'gói mã không bị sửa');
    assert.equal(fs.readFileSync(path.join(dich, 'brand', 'bieu-trung.png'), 'utf8'), 'ANH-CUA-DON-VI');
    assert.equal(fs.readFileSync(path.join(nguon, 'index.html'), 'utf8'), TRANG, 'gói gốc không bị đổi (cài lại vẫn dùng được)');
    const cuaSo = {};
    vm.runInNewContext(fs.readFileSync(path.join(dich, 'cau-hinh.js'), 'utf8'), { window: cuaSo });
    assert.deepEqual(banSao(cuaSo.__CAU_HINH__), { VITE_SUPABASE_URL: 'https://abcdefghijklmnopqrst.supabase.co', VITE_SUPABASE_ANON_KEY: 'khoa-cong-khai-thu', ...CAU_HINH,
      VITE_GIAY_PHEP_MAY_CHU: 'https://goc.supabase.co/functions/v1/bo-cai-uy-quyen', VITE_GIAY_PHEP_MA_CAI_DAT: '123e4567-e89b-42d3-a456-426614174000' });
    // Chạy lại: thư mục đích được làm lại từ đầu; không có biểu trưng thì giữ ảnh trung tính.
    hoanThien({ nguon, dich, cauHinh: CAU_HINH, supabaseUrl: 'https://abcdefghijklmnopqrst.supabase.co', khoaCongKhai: 'k' });
    assert.equal(fs.readFileSync(path.join(dich, 'brand', 'bieu-trung.png'), 'utf8'), 'ANH-TRUNG-TINH');
    assert.throws(() => hoanThien({ nguon, dich, cauHinh: CAU_HINH, supabaseUrl: 'https://a.supabase.co', khoaCongKhai: '' }), /khoá công khai/);
    assert.throws(() => hoanThien({ nguon: path.join(goc, 'khong-co'), dich, cauHinh: CAU_HINH, supabaseUrl: 'https://a.supabase.co', khoaCongKhai: 'k' }), /thiếu index.html/);
  } finally { fs.rmSync(goc, { recursive: true, force: true, maxRetries: 5 }); }
});

test('còn chỗ giữ lạ trong trang thì dừng, không đưa trang lỗi lên', () => {
  const { goc, nguon, dich } = taoGoi();
  try {
    fs.writeFileSync(path.join(nguon, 'index.html'), TRANG + '<p>@@CHO_GIU_LA@@</p>');
    assert.throws(() => hoanThien({ nguon, dich, cauHinh: CAU_HINH, supabaseUrl: 'https://a.supabase.co', khoaCongKhai: 'k' }), /Còn chỗ giữ chưa thay trong index.html/);
  } finally { fs.rmSync(goc, { recursive: true, force: true, maxRetries: 5 }); }
});
