'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { kiemTraTruocCai, kiemTraMay } = require('../src/chinh/kiem-tra-truoc.cjs');
const { taoLuuTru } = require('../src/chinh/luu-tru.cjs');
const { thuMucTam, nhatKyGia, maHoaGia } = require('./tro-giup.cjs');

function dung(t, { duAn = [], trang = [], dangNhap = true, taiKhoan = ['a'.repeat(32)], ketQua = {} } = {}) {
  const luuTru = taoLuuTru({ thuMuc: thuMucTam(t), maHoa: maHoaGia() });
  luuTru.capNhat((d) => { d.thongTin = { tenDonVi: 'Đơn vị thử', tenDiaChi: 'don-vi-thu', thu: 'a@b.vn' }; Object.assign(d.ketQua, ketQua); });
  const supabase = { dsToChuc: async () => [], dsDuAn: async () => duAn };
  const cloudflare = { trangThai: async () => ({ dangNhap, taiKhoan }), dsDuAn: async () => trang };
  return { luuTru, supabase, cloudflare };
}
const theoMa = (k) => Object.fromEntries(k.ds.map((m) => [m.ma, m]));

test('trước khi cài: tài khoản mới, đủ điều kiện', async (t) => {
  const bao = [];
  const k = await kiemTraTruocCai({ ...dung(t), bao: (m) => bao.push(`${m.ma}:${m.trangThai}`) });
  assert.equal(k.dat, true);
  assert.deepEqual(k.ds.map((m) => m.ma), ['supabase-quyen', 'supabase-han-muc', 'cloudflare-quyen', 'cloudflare-ten']);
  assert.match(theoMa(k)['supabase-quyen'].chiTiet, /chưa có tổ chức/);
  assert.deepEqual(bao.slice(0, 2), ['supabase-quyen:dang-chay', 'supabase-quyen:dat']);
});

test('trước khi cài: hết suất dự án miễn phí thì không cho bấm Bắt đầu; dự án tạm dừng không tính', async (t) => {
  const hai = [{ ma: 'p1', trangThai: 'ACTIVE_HEALTHY' }, { ma: 'p2', trangThai: 'COMING_UP' }];
  const k = await kiemTraTruocCai(dung(t, { duAn: hai }));
  assert.equal(k.dat, false);
  assert.match(theoMa(k)['supabase-han-muc'].chiTiet, /hết suất miễn phí/);
  const tamDung = await kiemTraTruocCai(dung(t, { duAn: [{ ma: 'p1', trangThai: 'ACTIVE_HEALTHY' }, { ma: 'p2', trangThai: 'INACTIVE' }, { ma: 'p3', trangThai: 'PAUSING' }] }));
  assert.equal(tamDung.dat, true);
  // Chạy lại sau khi đã tạo dự án ở lần trước: dự án đó chiếm một suất nhưng không chặn.
  const chayLai = await kiemTraTruocCai(dung(t, { duAn: hai, ketQua: { supabaseDuAn: 'p2' } }));
  assert.equal(chayLai.dat, true);
  assert.match(theoMa(chayLai)['supabase-han-muc'].chiTiet, /dùng tiếp/);
});

test('trước khi cài: Cloudflare chưa cấp quyền thì dừng; nhiều tài khoản hoặc trùng tên trang thì cảnh báo', async (t) => {
  const chua = await kiemTraTruocCai(dung(t, { dangNhap: false, taiKhoan: [] }));
  assert.equal(chua.dat, false);
  assert.match(theoMa(chua)['cloudflare-quyen'].chiTiet, /chưa được cấp quyền/);
  const k = await kiemTraTruocCai(dung(t, { taiKhoan: ['a'.repeat(32), 'b'.repeat(32)], trang: [{ ten: 'don-vi-thu', tenMien: ['don-vi-thu.pages.dev'] }] }));
  assert.equal(k.dat, true);
  assert.equal(theoMa(k)['cloudflare-quyen'].canhBao, true);
  assert.equal(theoMa(k)['cloudflare-ten'].canhBao, true);
  const cuaMinh = await kiemTraTruocCai(dung(t, { trang: [{ ten: 'don-vi-thu', tenMien: [] }], ketQua: { pagesTen: 'don-vi-thu' } }));
  assert.ok(!theoMa(cuaMinh)['cloudflare-ten'].canhBao);
});

test('kiểm tra máy: gói hệ thống, công cụ, mạng, mã kích hoạt; mã sai thì không đạt và báo câu của hệ thống cấp phép', async (t) => {
  const thuMucDuLieu = thuMucTam(t);
  const luuTru = taoLuuTru({ thuMuc: thuMucDuLieu, maHoa: maHoaGia(false) });
  luuTru.ghiBiMat((d) => { d.maKichHoat = 'HTQT-AAAAA-BBBBB-CCCCC-DDDDD'; });
  const congCu = { daSan: () => true, chuanBi: async () => {}, phienBanNode: async () => 'v22.0.0', phienBanWrangler: async () => '4.42.0' };
  const sanPham = { kiem: () => ({ phienBan: 'v3.40.0', soCsdl: 148, soHam: 3, soTepGiaoDien: 160 }) };
  const chung = { congCu, sanPham, luuTru, nhatKy: nhatKyGia(), thuMucDuLieu, fetch: async () => new Response('', { status: 401 }) };
  const kiemMa = async (ma) => { assert.equal(ma, 'HTQT-AAAAA-BBBBB-CCCCC-DDDDD'); return { tenDonVi: 'Sở Công Thương', hetHan: '2027-12-31', daKichHoat: false }; };
  const dat = await kiemTraMay({ ...chung, capPhep: { kiemMa } });
  assert.equal(dat.dat, true);
  assert.equal(dat.ds[0].ma, 'goi-san-pham');
  assert.match(theoMa(dat)['goi-san-pham'].chiTiet, /Phiên bản v3\.40\.0: 148 phần cơ sở dữ liệu, 3 chức năng máy chủ/);
  assert.equal(theoMa(dat)['kho-khoa'].canhBao, true);                      // máy không mã hoá được: chỉ cảnh báo
  assert.match(theoMa(dat)['cong-cu'].chiTiet, /v22\.0\.0.*4\.42\.0/);
  assert.equal(dat.ds.filter((m) => m.ma.startsWith('mang:')).length, 4);   // mã 401 vẫn là "tới được"
  assert.equal(theoMa(dat)['ma-kich-hoat'].chiTiet, 'Mã cấp cho: Sở Công Thương; dùng đến hết ngày 31/12/2027.');
  const sai = await kiemTraMay({ ...chung, capPhep: { kiemMa: async () => { throw new Error('Mã kích hoạt không đúng. Hãy kiểm tra lại mã được cấp.'); } }, fetch: async () => { throw new Error('ERR_PROXY'); } });
  assert.equal(sai.dat, false);
  assert.match(theoMa(sai)['ma-kich-hoat'].chiTiet, /không đúng/);
  assert.match(theoMa(sai)['mang:api.supabase.com'].chiTiet, /Không kết nối được/);
});

test('kiểm tra máy: mã đã dùng cho lần cài khác thì dừng; chính bộ cài này đã kích hoạt thì cài tiếp; gói hệ thống hỏng thì dừng', async (t) => {
  const thuMucDuLieu = thuMucTam(t);
  const luuTru = taoLuuTru({ thuMuc: thuMucDuLieu, maHoa: maHoaGia() });
  luuTru.ghiBiMat((d) => { d.maKichHoat = 'HTQT-AAAAA-BBBBB-CCCCC-DDDDD'; });
  const congCu = { daSan: () => true, chuanBi: async () => {}, phienBanNode: async () => 'v22.0.0', phienBanWrangler: async () => '4.42.0' };
  const chung = { congCu, sanPham: { kiem: () => ({ phienBan: 'v3.40.0', soCsdl: 1, soHam: 3, soTepGiaoDien: 2 }) }, luuTru, nhatKy: nhatKyGia(), thuMucDuLieu, fetch: async () => new Response('', { status: 200 }),
    capPhep: { kiemMa: async () => ({ tenDonVi: 'Sở Công Thương', hetHan: null, daKichHoat: true }) } };
  const khac = await kiemTraMay(chung);
  assert.equal(khac.dat, false);
  assert.match(theoMa(khac)['ma-kich-hoat'].chiTiet, /đã dùng cho một lần cài khác/);
  luuTru.capNhat((d) => { d.ketQua.maCaiDat = '123e4567-e89b-42d3-a456-426614174000'; });
  const tiep = await kiemTraMay(chung);
  assert.equal(tiep.dat, true);
  assert.equal(theoMa(tiep)['ma-kich-hoat'].chiTiet, 'Mã cấp cho: Sở Công Thương; không thời hạn. Bộ cài sẽ cài tiếp lần cài dở.');
  const hong = await kiemTraMay({ ...chung, sanPham: { kiem: () => { throw new Error('Tệp cài thiếu gói sản phẩm (san-pham.json). Hãy tải lại tệp cài.'); } } });
  assert.equal(hong.dat, false);
  assert.match(theoMa(hong)['goi-san-pham'].chiTiet, /tải lại tệp cài/);
});
