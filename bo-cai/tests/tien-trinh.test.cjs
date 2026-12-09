// Tiến trình cài đặt với Supabase / Cloudflare / hệ thống cấp phép giả và một gói sản phẩm nhỏ: chạy trọn, hỏng giữa chừng rồi chạy lại, kiểm tra địa chỉ.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { taoTienTrinh, ghepBuoc, THU_TU } = require('../src/chinh/tien-trinh.cjs');
const { buocNenTang } = require('../src/chinh/buoc-nen-tang.cjs');
const { buocHeThong, docCauHinhDaDua } = require('../src/chinh/buoc-he-thong.cjs');
const { taoLuuTru } = require('../src/chinh/luu-tru.cjs');
const { taoGoiSanPham } = require('../src/chung/goi-san-pham.cjs');
const { DOC_DA_AP } = require('../src/chung/csdl.cjs');
const { DU_AN, HAM, choGiu } = require('../src/chung/cho-giu.cjs');
const { thuMucTam, nhatKyGia, maHoaGia } = require('./tro-giup.cjs');

const REF = 'duan1234567890abcdef';
const MA_CAI = '123e4567-e89b-42d3-a456-426614174000';
const THONG_TIN = { tenDonVi: 'Sở Công Thương tỉnh Cao Bằng', tenNgan: 'Sở Công Thương', capTren: '', diaDanh: 'Cao Bằng', quanTri: 'Nguyễn Văn A', tenDiaChi: 'so-cong-thuong', thu: 'donvi@example.vn',
  phong: [{ ma: 'P01', ten: 'Văn phòng Sở', ngan: 'VP Sở' }, { ma: 'P02', ten: 'Phòng Quản lý thương mại', ngan: 'Quản lý thương mại' }] };
const CSDL = { '0001_goc.sql': 'CREATE TABLE a (id int);', '0002_them.sql': 'ALTER TABLE a ADD COLUMN b text;' };

function goiSanPham(goc) {
  const d = path.join(goc, 'san-pham');
  for (const x of ['csdl', 'giao-dien/brand', ...HAM.map((h) => `ham/${h}`)]) fs.mkdirSync(path.join(d, x), { recursive: true });
  for (const [t, nd] of Object.entries(CSDL)) fs.writeFileSync(path.join(d, 'csdl', t), nd);
  for (const h of HAM) fs.writeFileSync(path.join(d, 'ham', h, 'index.ts'), `// ${h}`);
  fs.writeFileSync(path.join(d, 'giao-dien', 'index.html'), `<meta content="connect-src https://${DU_AN}.supabase.co"><script src="/cau-hinh.js"></script><b>${choGiu('VITE_DV_TEN')}</b>`);
  fs.writeFileSync(path.join(d, 'giao-dien', 'brand', 'bieu-trung.png'), 'ANH');
  fs.writeFileSync(path.join(d, 'ma-nguon.zip'), 'MA-NGUON');
  fs.writeFileSync(path.join(d, 'san-pham.json'), JSON.stringify({ phienBan: 'v3.40.0', commit: 'abc', ham: HAM.map((ten) => ({ ten })), giaoDien: { soTep: 2 },
    csdl: Object.keys(CSDL).map((tep) => ({ tep, phienBan: tep.slice(0, 4), ten: tep.slice(5, -4), bam: createHash('sha256').update(CSDL[tep]).digest('hex') })) }));
  return taoGoiSanPham({ thuMuc: d });
}

function dung(t, { toChuc = [], duAn = [], sua = {} } = {}) {
  const thuMuc = thuMucTam(t);
  const luuTru = taoLuuTru({ thuMuc, maHoa: maHoaGia() });
  luuTru.capNhat((d) => { d.thongTin = THONG_TIN; });
  luuTru.ghiBiMat((d) => { d.maKichHoat = 'HTQT-AAAAA-BBBBB-CCCCC-DDDDD'; });
  const goi = []; const daAp = new Set(); const sql = [];
  const supabase = {
    dsToChuc: async () => { goi.push('dsToChuc'); return toChuc; },
    taoToChuc: async (ten) => { goi.push(`taoToChuc:${ten}`); return { ma: 'tc-moi', ten }; },
    dsDuAn: async () => { goi.push('dsDuAn'); return duAn; },
    taoDuAn: async ({ ten, toChuc: tc, matKhau }) => { goi.push(`taoDuAn:${tc}`); assert.equal(luuTru.docBiMat().csdlMatKhau, matKhau, 'mật khẩu phải được cất trước khi gọi tạo'); return { ma: REF, ten, trangThai: 'COMING_UP', vung: 'ap-southeast-1' }; },
    choSanSang: async (ref, { baoTienDo }) => { goi.push(`choSanSang:${ref}`); baoTienDo('COMING_UP', 5); return { ma: ref, trangThai: 'ACTIVE_HEALTHY', vung: 'ap-southeast-1' }; },
    chaySql: async (ref, cau) => {
      assert.equal(ref, REF); sql.push(cau);
      if (cau === DOC_DA_AP) return [...daAp].sort().map((version) => ({ version }));
      const m = cau.match(/VALUES \('(\d{4})', '([\w-]+)'\) ON CONFLICT/);
      if (m) { goi.push(`csdl:${m[1]}`); daAp.add(m[1]); return []; }
      if (cau.includes('UPDATE public.dm_don_vi')) {
        goi.push('khoi-tao');
        assert.ok(luuTru.docTrangThai().ketQua.quanTriId && luuTru.docBiMat().quanTriMatKhauTam, 'mã và mật khẩu tạm của quản trị phải được cất trước khi gửi lệnh');
        assert.ok(cau.includes(luuTru.docBiMat().quanTriMatKhauTam) && cau.includes(luuTru.docTrangThai().ketQua.quanTriId));
        return [{ so_phong: 2, phong_hien_co: 'Văn phòng Sở\nPhòng Quản lý thương mại', quan_tri: 1, quan_tri_id: luuTru.docTrangThai().ketQua.quanTriId, cho_doi_mat_khau: true, so_lich: 4 }];
      }
      return [];
    },
    trienKhaiHam: async (ref, { ten, tep }) => { goi.push(`ham:${ten}:${tep.map((x) => x.ten).join(',')}`); return { ten }; },
    datCauHinhDangNhap: async (ref, { diaChi }) => { goi.push(`dang-nhap:${diaChi}`); return { matKhau: true }; },
    khoaCongKhai: async () => { goi.push('khoa'); return 'khoa-cong-khai-thu'; },
    ...sua.supabase,
  };
  const lamViec = path.join(thuMuc, 'lam-viec');
  const cloudflare = {
    taoDuAn: async (ten) => { goi.push(`trang:${ten}`); return { ten, tenMien: `${ten}.pages.dev`, daCo: false }; },
    duaLen: async (nguon, ten) => { goi.push(`duaLen:${ten}`); assert.ok(fs.existsSync(path.join(nguon, 'cau-hinh.js'))); return { diaChiLan: `https://abc123.${ten}.pages.dev` }; },
    ...sua.cloudflare,
  };
  const capPhep = {
    diaChi: () => 'https://thu.supabase.co/functions/v1/bo-cai-uy-quyen',
    kichHoat: async ({ ma, maCaiDat, thongTin }) => { goi.push(`kich-hoat:${maCaiDat || 'moi'}:${thongTin.dia_chi || ''}`); assert.equal(ma, 'HTQT-AAAAA-BBBBB-CCCCC-DDDDD'); return { maCaiDat: MA_CAI, tenDonVi: 'Sở Công Thương', hetHan: '2027-12-31' }; },
    ...sua.capPhep,
  };
  const cauHinhDaDua = () => fs.readFileSync(path.join(lamViec, 'giao-dien', 'cau-hinh.js'), 'utf8');
  const fetch = sua.fetch || (async (url, tc) => (String(url).endsWith('/cau-hinh.js') ? new Response(cauHinhDaDua(), { status: 200 }) : (goi.push(`rpc:${tc.headers.apikey}`), new Response('false', { status: 200 }))));
  const chung = { supabase, cloudflare, luuTru, nhatKy: nhatKyGia() };
  const taiLieu = path.join(thuMuc, 'Tai lieu');
  const buoc = ghepBuoc(buocNenTang(chung), buocHeThong({ ...chung, capPhep, sanPham: goiSanPham(thuMuc), thuMucLamViec: lamViec, thuMucTaiLieu: taiLieu, fetch, phienBanBoCai: '1.0.0',
    cho: async () => {}, bayGio: sua.bayGio || (() => Date.parse('2026-12-09T20:00:00Z')) }));
  return { tt: taoTienTrinh({ buoc, luuTru, nhatKy: chung.nhatKy, bayGio: sua.bayGio }), luuTru, goi, sql, lamViec, taiLieu, cauHinhDaDua };
}

test('chạy trọn trên tài khoản mới: đủ mười hai bước theo thứ tự, ghi kết quả từng bước, có thư mục bàn giao', async (t) => {
  const { tt, luuTru, goi, lamViec, taiLieu, cauHinhDaDua } = dung(t);
  const bao = [];
  const k = await tt.chay((b) => bao.push(`${b.ma}:${b.trangThai}`));
  assert.equal(k.xong, true, k.thongBao);
  const d = luuTru.docTrangThai();
  assert.deepEqual(tt.BUOC.map((b) => b.ma), [...THU_TU]);
  for (const b of tt.BUOC) assert.equal(d.buoc[b.ma], 'xong', b.ma);
  assert.deepEqual(goi, ['dsToChuc', `taoToChuc:${THONG_TIN.tenDonVi}`, 'dsDuAn', 'taoDuAn:tc-moi', `choSanSang:${REF}`, 'kich-hoat:moi:', 'csdl:0001', 'csdl:0002', 'khoi-tao',
    ...HAM.map((h) => `ham:${h}:index.ts`), 'trang:so-cong-thuong', 'dang-nhap:https://so-cong-thuong.pages.dev', 'khoa', 'duaLen:so-cong-thuong', 'rpc:khoa-cong-khai-thu',
    `kich-hoat:${MA_CAI}:https://so-cong-thuong.pages.dev`]);
  const { thoiGian, quanTriId, thuMucBanGiao, ...kq } = d.ketQua;
  assert.deepEqual(kq, { supabaseToChuc: 'tc-moi', supabaseDuAn: REF, supabaseDiaChi: `https://${REF}.supabase.co`, supabaseVung: 'ap-southeast-1',
    maCaiDat: MA_CAI, giayPhepHetHan: '2027-12-31', mayChuGiayPhep: 'https://thu.supabase.co/functions/v1/bo-cai-uy-quyen', csdlSoPhan: 2,
    quanTriChoDoi: true, soLich: 4, soPhong: 2, hamDaCai: 3, pagesTen: 'so-cong-thuong', pagesTenMien: 'so-cong-thuong.pages.dev', pagesDiaChi: 'https://so-cong-thuong.pages.dev',
    chinhSachMatKhau: true, pagesDiaChiLan: 'https://abc123.so-cong-thuong.pages.dev', giaoDienSoTep: 3, pagesDaKiem: 'https://so-cong-thuong.pages.dev', daBaoDiaChi: true });
  assert.match(quanTriId, /^[0-9a-f-]{36}$/);
  assert.deepEqual(Object.keys(thoiGian), [...THU_TU]);
  assert.equal(bao[0], 'to-chuc:dang-chay');
  assert.equal(bao.at(-1), 'ban-giao:xong');
  // Giao diện đã hoàn thiện: chỗ giữ đã thay, tệp cấu hình đúng dự án, khoá công khai, máy chủ giấy phép và mã cài đặt.
  const html = fs.readFileSync(path.join(lamViec, 'giao-dien', 'index.html'), 'utf8');
  assert.ok(html.includes(`https://${REF}.supabase.co`) && html.includes('<b>Sở Công Thương</b>') && !html.includes('@@'));
  const ch = docCauHinhDaDua(cauHinhDaDua());
  assert.equal(ch.VITE_SUPABASE_URL, `https://${REF}.supabase.co`);
  assert.equal(ch.VITE_SUPABASE_ANON_KEY, 'khoa-cong-khai-thu');
  assert.equal(ch.VITE_GIAY_PHEP_MA_CAI_DAT, MA_CAI);
  assert.equal(ch.VITE_GIAY_PHEP_MAY_CHU, 'https://thu.supabase.co/functions/v1/bo-cai-uy-quyen');
  assert.deepEqual(ch.VITE_DV_PHONG, [['P01', 'Văn phòng Sở', 'VP Sở'], ['P02', 'Phòng Quản lý thương mại', 'Quản lý thương mại']]);
  // Thư mục bàn giao: phiếu (có mật khẩu tạm đang cất), bản giao diện, mã nguồn.
  assert.equal(thuMucBanGiao, path.join(taiLieu, 'Ban giao HTQTNV - so-cong-thuong'));
  const phieu = fs.readFileSync(path.join(thuMucBanGiao, 'Phieu-ban-giao.html'), 'utf8');
  assert.ok(phieu.includes(luuTru.docBiMat().quanTriMatKhauTam) && phieu.includes('https://so-cong-thuong.pages.dev') && phieu.includes('Ngày cài: 10/12/2026.'), 'ngày theo giờ Việt Nam');
  assert.equal(fs.readFileSync(path.join(thuMucBanGiao, 'ma-nguon.zip'), 'utf8'), 'MA-NGUON');
  assert.ok(fs.existsSync(path.join(thuMucBanGiao, 'giao-dien', 'cau-hinh.js')));
  assert.equal(luuTru.docBiMat().csdlMatKhau.length, 32);
  assert.equal(luuTru.docBiMat().quanTriMatKhauTam.length, 12);
});

test('tài khoản chưa có tổ chức và quyền đã cấp không tạo được: dừng ở bước đầu, chỉ cách làm cho người cài', async (t) => {
  const { tt, luuTru } = dung(t, { sua: { supabase: { taoToChuc: async () => { const e = new Error('Tài khoản Supabase không cho phép thao tác này.'); e.loai = 'quyen'; throw e; } } } });
  const k = await tt.chay();
  assert.deepEqual({ xong: k.xong, buocLoi: k.buocLoi, loai: k.loai }, { xong: false, buocLoi: 'to-chuc', loai: 'to-chuc' });
  assert.match(k.thongBao, /tạo một tổ chức gói Free/);
  assert.deepEqual(luuTru.docTrangThai().buoc, {});
});

test('hỏng giữa lúc cài cơ sở dữ liệu: chạy lại làm tiếp từ phần dở, không tạo lại dự án, không kích hoạt như lần cài mới', async (t) => {
  let lan = 0;
  const daAp = new Set();
  const c = dung(t, { toChuc: [{ ma: 'tc-san', ten: 'Có sẵn' }], sua: { supabase: { chaySql: async (ref, cau) => {
    if (cau === DOC_DA_AP) return [...daAp].map((version) => ({ version }));
    const m = cau.match(/VALUES \('(\d{4})'/);
    if (m && m[1] === '0002' && (lan += 1) === 1) throw Object.assign(new Error('Supabase từ chối yêu cầu (mã 400).'), { goc: 'ERROR: syntax error' });
    if (m) { c.goi.push(`csdl:${m[1]}`); daAp.add(m[1]); return []; }
    if (cau.includes('UPDATE public.dm_don_vi')) return [{ so_phong: 2, phong_hien_co: 'Văn phòng Sở\nPhòng Quản lý thương mại', quan_tri: 1, quan_tri_id: c.luuTru.docTrangThai().ketQua.quanTriId, cho_doi_mat_khau: true, so_lich: 0 }];
    return [];
  } } } });
  const k1 = await c.tt.chay();
  assert.deepEqual({ xong: k1.xong, buocLoi: k1.buocLoi, loai: k1.loai }, { xong: false, buocLoi: 'csdl', loai: 'csdl' });
  assert.match(k1.thongBao, /0002_them\.sql/);
  assert.equal(c.luuTru.docTrangThai().buoc['kich-hoat'], 'xong');
  const k2 = await c.tt.chay();
  assert.equal(k2.xong, true, k2.thongBao);
  assert.deepEqual(c.goi.filter((g) => g.startsWith('csdl:')), ['csdl:0001', 'csdl:0002']);
  assert.equal(c.goi.filter((g) => g.startsWith('taoDuAn')).length, 1);
  assert.deepEqual(c.goi.filter((g) => g.startsWith('kich-hoat')), ['kich-hoat:moi:', `kich-hoat:${MA_CAI}:https://so-cong-thuong.pages.dev`]);
  assert.equal(c.luuTru.docTrangThai().ketQua.soLich, 0, 'chưa đặt được lịch hằng ngày vẫn cài xong');
  assert.ok(fs.readFileSync(path.join(c.luuTru.docTrangThai().ketQua.thuMucBanGiao, 'Phieu-ban-giao.html'), 'utf8').includes('Chưa đặt được lịch chạy hằng ngày'));
});

test('bộ cài dừng ngay sau lệnh tạo dự án: lần sau nhận lại dự án trùng tên trong tổ chức, không tạo trùng', async (t) => {
  const { tt, luuTru, goi } = dung(t, { toChuc: [{ ma: 'tc-san', ten: 'Có sẵn' }],
    duAn: [{ ma: REF, ten: THONG_TIN.tenDonVi, toChuc: 'tc-san', trangThai: 'COMING_UP', vung: 'ap-southeast-1' }, { ma: 'khac', ten: 'Việc khác', toChuc: 'tc-san', trangThai: 'ACTIVE_HEALTHY' }] });
  assert.equal((await tt.chay()).xong, true);
  assert.equal(luuTru.docTrangThai().ketQua.supabaseToChuc, 'tc-san');
  assert.ok(!goi.some((g) => g.startsWith('taoDuAn') || g.startsWith('taoToChuc')));
});

test('cơ sở dữ liệu chưa nhận tài khoản quản trị: dừng ở bước đó; hệ thống đang dùng mà danh sách phòng khác: dừng, nêu các phòng đang có', async (t) => {
  const tra = (dong) => ({ supabase: { chaySql: async (ref, cau) => (cau.includes('UPDATE public.dm_don_vi') ? [dong] : []) } });
  const a = dung(t, { toChuc: [{ ma: 'tc', ten: 'x' }], sua: tra({ so_phong: 2, phong_hien_co: 'Văn phòng Sở\nPhòng Quản lý thương mại', quan_tri: 0 }) });
  const k = await a.tt.chay();
  assert.equal(k.buocLoi, 'khoi-tao');
  assert.match(k.thongBao, /chưa nhận tài khoản quản trị/);
  // Cơ sở dữ liệu giữ nguyên ba phòng cũ (đang dùng) trong khi người cài nhập hai phòng.
  const b = dung(t, { toChuc: [{ ma: 'tc', ten: 'x' }], sua: tra({ so_phong: 3, phong_hien_co: 'Văn phòng Sở\nPhòng Kế hoạch\nThanh tra Sở', quan_tri: 1, quan_tri_id: 'id', cho_doi_mat_khau: false, so_lich: 4 }) });
  const k2 = await b.tt.chay();
  assert.equal(k2.buocLoi, 'khoi-tao');
  assert.equal(k2.loai, 'dang-dung');
  assert.match(k2.thongBao, /không đổi danh sách phòng/);
  assert.match(k2.thongBao, /Văn phòng Sở; Phòng Kế hoạch; Thanh tra Sở\./);
  assert.notEqual(b.luuTru.docTrangThai().buoc['khoi-tao'], 'xong');
});

test('kiểm tra sau khi đưa lên: chờ tới khi địa chỉ phục vụ đúng bản mới; máy chủ dữ liệu không trả lời thì dừng ngay; quá thời gian thì dừng để chạy lại', async (t) => {
  let lan = 0;
  const a = dung(t, { toChuc: [{ ma: 'tc', ten: 'x' }], sua: { fetch: async (url) => {
    if (!String(url).endsWith('/cau-hinh.js')) return new Response('false', { status: 200 });
    lan += 1;
    return lan < 3 ? new Response('window.__CAU_HINH__ = {"VITE_SUPABASE_URL":"https://cu.supabase.co"};', { status: 200 }) : new Response(a.cauHinhDaDua(), { status: 200 });
  } } });
  assert.equal((await a.tt.chay()).xong, true);
  assert.equal(lan, 3);
  const b = dung(t, { toChuc: [{ ma: 'tc', ten: 'x' }], sua: { fetch: async (url) => (String(url).endsWith('/cau-hinh.js') ? new Response(b.cauHinhDaDua(), { status: 200 }) : new Response('{"message":"Invalid API key"}', { status: 401 })) } });
  const kb = await b.tt.chay();
  assert.equal(kb.buocLoi, 'kiem-dia-chi');
  assert.match(kb.thongBao, /máy chủ dữ liệu chưa trả lời đúng \(mã 401\)/);
  let gio = 0;
  const c = dung(t, { toChuc: [{ ma: 'tc', ten: 'x' }], sua: { fetch: async () => new Response('không có', { status: 404 }), bayGio: () => (gio += 60000) } });
  const kc = await c.tt.chay();
  assert.equal(kc.buocLoi, 'kiem-dia-chi');
  assert.match(kc.thongBao, /chưa mở được/);
  assert.equal(c.luuTru.docTrangThai().buoc['giao-dien'], 'xong');
});

test('không báo được địa chỉ cho hệ thống cấp phép: vẫn bàn giao; thiếu bước thì báo ngay lúc ghép', async (t) => {
  let lan = 0;
  const { tt, luuTru } = dung(t, { toChuc: [{ ma: 'tc', ten: 'x' }], sua: { capPhep: { kichHoat: async () => { lan += 1; if (lan > 1) throw new Error('mất mạng'); return { maCaiDat: MA_CAI, hetHan: null }; } } } });
  assert.equal((await tt.chay()).xong, true);
  assert.equal(luuTru.docTrangThai().ketQua.daBaoDiaChi, false);
  assert.equal(luuTru.docTrangThai().ketQua.giayPhepHetHan, null);
  assert.throws(() => ghepBuoc({ 'to-chuc': { ten: 'x', lam: async () => ({}) } }), /Thiếu bước cài đặt: du-an/);
});

test('không cho hai lượt chạy cùng lúc', async (t) => {
  let tha;
  const { tt } = dung(t, { sua: { supabase: { dsToChuc: () => new Promise((r) => { tha = () => r([{ ma: 'tc', ten: 'x' }]); }) } } });
  const dau = tt.chay();
  await assert.rejects(tt.chay(), /đang chạy/);
  tha();
  assert.equal((await dau).xong, true);
});
