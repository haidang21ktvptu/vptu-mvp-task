// CÀI THỬ gói sản phẩm lên một Supabase cục bộ TRỐNG, đúng các khâu bộ cài làm trên dự án của đơn vị (docs/BO-CAI.md mục 12), rồi dùng thử bằng trình duyệt:
//   1. áp toàn bộ migration qua cổng chạy lệnh (cùng mô-đun csdl.cjs của bộ cài), chạy lại không áp thêm;
//   2. chạy câu lệnh khởi tạo (khoi-tao.cjs): tên đơn vị, phòng, tài khoản quản trị, lịch hằng ngày — hai lần cho cùng kết quả; bốn hàm chạy hằng ngày
//      gọi được bằng vai postgres (vai của pg_cron);
//   3. hoàn thiện bản giao diện dựng sẵn (giao-dien.cjs: thay chỗ giữ, ghi cau-hinh.js) và phục vụ như Cloudflare Pages;
//   4. trình duyệt: màn đăng nhập mang tên đơn vị → quản trị đăng nhập bằng mật khẩu tạm → buộc đổi mật khẩu → tạo tài khoản cho một Trưởng phòng
//      (qua Edge Function của gói sản phẩm) → người đó đăng nhập, đổi mật khẩu, vào đúng phòng; giấy phép bị khoá thì dừng ở trang thông báo;
//   5. hệ thống đã có cán bộ: chạy lại khởi tạo với danh sách phòng khác thì danh sách phòng giữ nguyên.
// Dùng ở CI (bo-cai.yml, job san-pham):  node bo-cai/san-pham/thu-cai.mjs --du-an <thư mục dự án Supabase cục bộ trống> [--ra <thư mục ảnh>]
/* global document -- hàm truyền cho t.evaluate chạy trong trang của trình duyệt */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { docSupabase, taoChaySql, phucVu, moTrinhDuyet, moNguCanh, chup } from './thu-cai-may.mjs';

const require = createRequire(import.meta.url);
const { apCsdl } = require('../src/chung/csdl.cjs');
const { sqlKhoiTao, docKetQua, LICH } = require('../src/chung/khoi-tao.cjs');
const { hoanThien } = require('../src/chung/giao-dien.cjs');
const { cauHinhDonVi, TEN_DANG_NHAP_QUAN_TRI, DUOI_THU_DANG_NHAP } = require('../src/chung/don-vi.cjs');
const { kiemThongTin, matKhauTam } = require('../src/chung/ten.cjs');
const { taoGoiSanPham } = require('../src/chung/goi-san-pham.cjs');
const { MAY_CHU_GIAY_PHEP } = require('../src/chung/cho-giu.cjs');

const DAY = path.dirname(fileURLToPath(import.meta.url));
const GOC = path.join(DAY, '..', '..');
const thamSo = (ten, macDinh) => { const i = process.argv.indexOf(ten); return i > 0 ? process.argv[i + 1] : macDinh; };
const DU_AN = thamSo('--du-an');
const RA = path.resolve(thamSo('--ra', path.join(DAY, '..', 'ket-xuat-tam', 'thu-cai')));
const CONG = 4180;
const TRANG = `http://127.0.0.1:${CONG}`;
const MA_CAI = '99999999-8888-4777-8666-555555555555';
const CHO = { timeout: 30000 };
if (!DU_AN) throw new Error('Thiếu --du-an <thư mục dự án Supabase cục bộ trống>.');
const cho = (ms) => new Promise((r) => setTimeout(r, ms));
const buoc = (ten) => console.log(`\n=== ${ten}`);
const dat = (dk, cau) => { if (!dk) throw new Error(`KHÔNG ĐẠT: ${cau}`); console.log(`  đạt: ${cau}`); };

// Đăng nhập bằng tên và mật khẩu qua máy chủ đăng nhập (không qua trình duyệt) → mã HTTP.
const dangNhap = async (sb, khoa, ten, matKhau) => (await fetch(`${sb.url}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: khoa, 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: `${ten}${DUOI_THU_DANG_NHAP}`, password: matKhau }) })).status;

async function caiCoSoDuLieu(sanPham, chaySql, k) {
  buoc('Áp cơ sở dữ liệu lên dự án trống');
  const truoc = await chaySql("SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema = 'public'");
  dat(truoc[0]?.n === 0, `dự án trống (schema public có ${truoc[0]?.n} bảng)`);
  const batDau = Date.now();
  const ap = await apCsdl({ chaySql, ds: sanPham.banKe().csdl, docTep: sanPham.docCsdl, bao: (b) => { if (b.thuTu % 25 === 0 || b.thuTu === b.tong) console.log(`  ${b.thuTu}/${b.tong} ${b.tep}`); } });
  dat(ap.moi === k.soCsdl, `áp ${ap.moi}/${k.soCsdl} migration trong ${Math.round((Date.now() - batDau) / 1000)} giây`);
  const lai = await apCsdl({ chaySql, ds: sanPham.banKe().csdl, docTep: sanPham.docCsdl });
  dat(lai.moi === 0 && lai.daCo === k.soCsdl, 'chạy lại: không áp thêm tệp nào');
  const sau = await chaySql("SELECT (SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public')::int AS bang, (SELECT count(*) FROM public.accounts)::int AS tai_khoan, (SELECT count(*) FROM public.dm_don_vi)::int AS don_vi, (SELECT count(*) FROM supabase_migrations.schema_migrations)::int AS ghi_nhan");
  dat(sau[0].bang > 20 && sau[0].tai_khoan === 0 && sau[0].don_vi > 0 && sau[0].ghi_nhan === k.soCsdl, `có ${sau[0].bang} bảng, chưa có tài khoản, ${sau[0].ghi_nhan} phiên bản được ghi nhận`);
}

async function khoiTao(chaySql, tt, quanTri) {
  buoc('Khởi tạo đơn vị');
  const lenh = sqlKhoiTao({ tenDonVi: tt.tenDonVi, phong: tt.phong, quanTri });
  const kt = docKetQua(await chaySql(lenh));
  console.log(`  ${JSON.stringify(kt)}`);
  dat(kt.coQuanTri && kt.quanTriId === quanTri.id && kt.choDoiMatKhau, 'có tài khoản quản trị, đang chờ đổi mật khẩu');
  dat(kt.phongHienCo.join('|') === tt.phong.map((p) => p.ten).join('|'), `danh sách phòng: ${kt.phongHienCo.join('; ')}`);
  const kt2 = docKetQua(await chaySql(lenh));
  if (JSON.stringify(kt2) !== JSON.stringify(kt)) console.log(`  lần hai: ${JSON.stringify(kt2)}`);
  dat(JSON.stringify(kt2) === JSON.stringify(kt), 'chạy lại khởi tạo: cùng kết quả (mật khẩu tạm đặt lại, vẫn buộc đổi)');
  const dv = await chaySql("SELECT (SELECT ten FROM public.dm_don_vi WHERE ma = 'VAN_PHONG_TINH_UY') AS ten, (SELECT string_agg(ma, ',' ORDER BY ma) FROM public.dm_don_vi WHERE trong_van_phong AND phong IS NOT NULL) AS phong");
  dat(dv[0].ten === `1. ${tt.tenDonVi}` && dv[0].phong === tt.phong.map((p) => p.ma).join(','), `danh mục đơn vị: "${dv[0].ten}", phòng ${dv[0].phong}`);
  if (kt.soLich === LICH.length) {
    const lich = await chaySql("SELECT count(*)::int AS n FROM cron.job WHERE jobname LIKE 'htqt-%'");
    dat(lich[0].n === LICH.length, `${LICH.length} lịch chạy hằng ngày (pg_cron)`);
  } else console.log(`::warning::Chưa đặt được lịch chạy hằng ngày trên Supabase cục bộ (so_lich = ${kt.soLich}; ${kt.loiLich || 'không rõ lý do'}).`);
  const chay = await chaySql(`SELECT ${LICH.map(([, lenhLich], i) => `(${lenhLich.replace(/^SELECT /, '')})::text AS h${i}`).join(', ')}`);
  dat(chay.length === 1, `bốn hàm chạy hằng ngày gọi được bằng vai postgres: ${JSON.stringify(chay[0]).slice(0, 200)}`);
  return kt;
}

// Điền tên, mật khẩu rồi bấm Đăng nhập; chờ màn buộc đổi mật khẩu. Bản sản phẩm nối biểu mẫu SAU khi máy chủ giấy phép trả lời, nên bấm sớm quá thì
// chưa có gì xảy ra — bấm lại (tối đa ba lần).
async function dangNhapLanDau(t, ten, matKhau) {
  await t.locator('#loginUsername').fill(ten);
  await t.locator('#loginPassword').fill(matKhau);
  for (let lan = 1; ; lan++) {
    await t.locator('#loginSubmitBtn').click();
    try { await t.locator('#changePasswordModal').waitFor({ state: 'visible', timeout: lan < 3 ? 8000 : 30000 }); return; } catch (e) {
      const loi = (await t.locator('#loginError').innerText().catch(() => '')).trim();
      if (loi || lan >= 3) throw new Error(`KHÔNG ĐẠT: đăng nhập "${ten}" bằng mật khẩu tạm — ${loi || String(e.message).split('\n')[0]}`, { cause: e });
    }
  }
}
async function doiMatKhau(t, duoi) {
  const mk = `${matKhauTam()}${duoi}`;
  await t.locator('#newPassword').fill(mk);
  await t.locator('#newPasswordConfirm').fill(mk);
  await t.locator('#changePasswordBtn').click();
  try { await t.locator('#mainHeader').waitFor({ state: 'visible', ...CHO }); } catch {
    throw new Error(`KHÔNG ĐẠT: đổi mật khẩu lần đầu — ${(await t.locator('#changePasswordError').innerText().catch(() => '')) || 'không vào được ứng dụng'}`);
  }
  return `${(await t.locator('#currentUserDisplay').textContent()).trim()} — ${(await t.locator('#currentRoleDisplay').textContent()).trim()}`;
}

// Chạy một đoạn dùng thử trên một trang; lỗi thì chụp màn hình lúc lỗi (bước sau của workflow in ảnh ra nhật ký) rồi ném lại.
async function coAnhKhiLoi(trang, ten, viec) {
  try { return await viec(); } catch (e) { await chup(trang, RA, `loi-${ten}`).catch(() => {}); throw e; }
}

// Quản trị đăng nhập lần đầu, đổi mật khẩu, tạo tài khoản cho một Trưởng phòng → { ten, matKhauTam } của tài khoản mới.
async function quanTriDungThu(trinhDuyet, tt, quanTri, loiTrang) {
  const a = await moNguCanh(trinhDuyet, { hieu_luc: true, het_han: null }, loiTrang);
  return coAnhKhiLoi(a.trang, 'quan-tri', () => quanTriLam(a, tt, quanTri));
}
async function quanTriLam(a, tt, quanTri) {
  const t = a.trang;
  await t.goto(`${TRANG}/Dang-nhap`);
  await t.locator('#loginUsername').waitFor(CHO);
  for (let i = 0; i < 60 && !a.hoi.length; i++) await cho(250);   // trang hỏi máy chủ giấy phép trước khi chạy
  await chup(t, RA, '1-dang-nhap');
  // Chữ NHÌN THẤY trên trang (innerText theo cả kiểu chữ in hoa của trang) → so không phân biệt hoa thường.
  const chu = (await t.locator('body').innerText()).replace(/\s+/g, ' ');
  const co = (x) => chu.toLowerCase().includes(x.toLowerCase());
  if (!co(`Dành cho cán bộ ${tt.tenNgan}`) || !co(`${tt.capTren} · ${tt.tenNgan}`)) console.log(`  chữ trên trang: ${chu.slice(0, 500)}`);
  dat(co(`Dành cho cán bộ ${tt.tenNgan}`) && co(`${tt.capTren} · ${tt.tenNgan}`), 'màn đăng nhập mang tên đơn vị');
  dat((await t.title()) === `Hệ thống quản trị nhiệm vụ — ${tt.tenNgan}` && !/tỉnh ủy|cao bằng|@@/.test(chu.toLowerCase()), 'không còn tên của hệ thống gốc, không còn chỗ giữ');
  dat(a.hoi.length === 1 && a.hoi[0].hanh_dong === 'kiem-tra' && a.hoi[0].ma_cai_dat === MA_CAI && Object.keys(a.hoi[0]).length === 2, 'hỏi giấy phép một lần, chỉ gửi mã cài đặt');
  await dangNhapLanDau(t, TEN_DANG_NHAP_QUAN_TRI, quanTri.matKhauTam);
  dat(await t.locator('#mainHeader').isHidden(), 'đăng nhập bằng mật khẩu tạm: buộc đổi mật khẩu trước khi vào');
  const nguoi = await doiMatKhau(t, 'x9');
  dat(nguoi.includes(tt.quanTri) && nguoi.includes(tt.phong[0].ten), `vào ứng dụng: ${nguoi}`);
  // Tên cơ quan ở đầu trang (dài hơn tên của hệ thống gốc nhiều): phải nằm gọn trong khối tên, không tràn sang biểu trưng hay dòng ngày.
  const ten = await t.evaluate(() => { const k = document.querySelector('#mainHeader .ten'); const h = document.querySelector('#mainHeader').getBoundingClientRect();
    const q = k.getBoundingClientRect(); return { tran: [...k.children].some((c) => c.scrollWidth > k.clientWidth + 1), cao: Math.round(q.height), trong: q.top >= h.top && q.bottom <= h.bottom, chu: k.innerText.replace(/\s+/g, ' ') }; });
  dat(!ten.tran && ten.trong, `tên cơ quan nằm gọn ở đầu trang (${ten.chu}; khối cao ${ten.cao}px)`);
  await t.goto(`${TRANG}/Quan-tri/Tai-khoan`);
  await t.locator('#qtTaiKhoanBody tr').first().waitFor(CHO);
  await t.locator('#qtTabTaiKhoan').click();
  dat((await t.locator('#qtTaiKhoanBody').textContent()).includes(tt.quanTri), 'Quản trị › Tài khoản: thấy tài khoản quản trị');
  dat(await t.locator('#qtTabTaiKhoan').isVisible() && await t.locator('#qtTabCong').isVisible() && await t.locator('#qtTabGiayPhep').isHidden(), 'có các thẻ quản trị; thẻ Giấy phép (cấp mã) không có ở bản của đơn vị');
  // Tạo tài khoản Trưởng phòng của phòng thứ hai — đi qua Edge Function quan-tri-tai-khoan của gói sản phẩm.
  const moi = { ten: 'truongphong.thu', hoTen: 'Trần Thị Trưởng Phòng' };
  await t.locator('#qtKhuTaiKhoan [data-action="moTaoTaiKhoan"]').click();
  await t.locator('#qtTkModal').waitFor({ state: 'visible', ...CHO });
  const dsPhong = (await t.locator('#qtTkPhong option').allTextContents()).map((x) => x.trim());
  dat(tt.phong.every((p) => dsPhong.includes(p.ten)) && !dsPhong.some((p) => /Tổng hợp|Cơ yếu/.test(p)), `ô Phòng liệt kê phòng của đơn vị: ${dsPhong.join('; ')}`);
  await t.locator('#qtTkUsername').fill(moi.ten);
  await t.locator('#qtTkHoTen').fill(moi.hoTen);
  await t.locator('#qtTkChucDanh').fill('Trưởng phòng');
  await t.locator('#qtTkVai').selectOption('A2');
  await t.locator('#qtTkPhong').selectOption(tt.phong[1].ma);
  await t.locator('#qtTkTao').click();
  try { await t.locator('#qtMkModal').waitFor({ state: 'visible', timeout: 90000 }); } catch {
    throw new Error(`KHÔNG ĐẠT: tạo tài khoản qua Edge Function — ${(await t.locator('#qtTkError').innerText().catch(() => '')) || 'không thấy hộp mật khẩu tạm'}`);
  }
  moi.matKhauTam = (await t.locator('#qtMkGiaTri').textContent()).trim();
  dat(/^[A-Za-z0-9]{10}$/.test(moi.matKhauTam), 'quản trị tạo được tài khoản cho cán bộ (Edge Function của gói sản phẩm), nhận mật khẩu tạm');
  await chup(t, RA, '2-tao-tai-khoan');
  await a.nc.close();
  return moi;
}

async function canBoDungThu(trinhDuyet, tt, moi, loiTrang) {
  const b = await moNguCanh(trinhDuyet, { hieu_luc: true, het_han: '2099-12-31' }, loiTrang);
  await coAnhKhiLoi(b.trang, 'can-bo', () => canBoLam(b, tt, moi));
  const c = await moNguCanh(trinhDuyet, { hieu_luc: false, ly_do: 'khoa' }, loiTrang);
  await coAnhKhiLoi(c.trang, 'tam-dung', () => tamDungLam(c, tt));
}
async function canBoLam(b, tt, moi) {
  const t = b.trang;
  await t.goto(`${TRANG}/Dang-nhap`);
  await t.locator('#loginUsername').waitFor(CHO);
  await dangNhapLanDau(t, moi.ten, moi.matKhauTam);
  const nguoi = await doiMatKhau(t, 'y7');
  dat(nguoi.includes(moi.hoTen) && nguoi.includes(tt.phong[1].ten), `cán bộ mới đăng nhập, đổi mật khẩu, vào đúng phòng: ${nguoi}`);
  await t.waitForTimeout(1500);   // để màn đầu vẽ xong trước khi chụp
  await chup(t, RA, '3-can-bo');
  await b.nc.close();
}
async function tamDungLam(c, tt) {
  await c.trang.goto(`${TRANG}/`);
  await c.trang.getByText('Hệ thống tạm dừng hoạt động').waitFor(CHO);
  const dung = (await c.trang.locator('body').innerText()).toLowerCase();
  dat(dung.includes('đang bị khoá') && dung.includes(tt.tenDonVi.toLowerCase()) && (await c.trang.locator('#loginUsername').count()) === 0, 'giấy phép bị khoá: dừng ở trang thông báo, không có màn đăng nhập');
  await chup(c.trang, RA, '4-tam-dung');
  await c.nc.close();
}

async function chay() {
  fs.rmSync(RA, { recursive: true, force: true });
  fs.mkdirSync(RA, { recursive: true });
  const sanPham = taoGoiSanPham({ thuMuc: path.join(DAY, '..', 'ket-xuat-tam', 'san-pham') });
  buoc('Gói sản phẩm và Supabase cục bộ');
  const k = sanPham.kiem();
  console.log(`  phiên bản ${k.phienBan} (${k.commit.slice(0, 7)}): ${k.soCsdl} migration, ${k.soHam} hàm, ${k.soTepGiaoDien} tệp giao diện`);
  const sb = docSupabase(DU_AN);
  const chaySql = await taoChaySql(sb);
  await caiCoSoDuLieu(sanPham, chaySql, k);

  const nhap = kiemThongTin({ maKichHoat: 'HTQT-CAI-THU-00000', tenDonVi: 'Sở Công Thương tỉnh Thử Nghiệm', tenNgan: 'Sở Công Thương', capTren: 'Ủy ban nhân dân tỉnh Thử Nghiệm', diaDanh: 'Thử Nghiệm',
    phong: 'Văn phòng Sở | VP Sở\nPhòng Quản lý thương mại\nPhòng Kế hoạch - Tài chính', quanTri: 'Nguyễn Văn Quản Trị', tenDiaChi: 'so-cong-thuong-thu', thu: 'thu@example.vn' });
  dat(nhap.hopLe, `thông tin mẫu hợp lệ${nhap.hopLe ? '' : `: ${JSON.stringify(nhap.loi)}`}`);
  const tt = nhap.sach;
  const quanTri = { id: '11111111-2222-4333-8444-555555555555', hoTen: tt.quanTri, matKhauTam: matKhauTam() };
  await khoiTao(chaySql, tt, quanTri);

  buoc('Đăng nhập bằng mật khẩu tạm (máy chủ đăng nhập)');
  const dungDuoc = [];
  for (const kh of sb.congKhai) {
    const ma = await dangNhap(sb, kh, TEN_DANG_NHAP_QUAN_TRI, quanTri.matKhauTam);
    console.log(`  khoá ${kh.slice(0, 14)}…: mã ${ma}`);
    if (ma === 200) dungDuoc.push(kh);
  }
  // Dự án Supabase tạo mới chỉ có khoá kiểu mới (publishable): giao diện cài thử dùng khoá kiểu đó khi Supabase cục bộ có.
  const khoaCongKhai = dungDuoc.find((kh) => kh.startsWith('sb_publishable_')) || dungDuoc[0] || null;
  dat(Boolean(khoaCongKhai), `tài khoản tạo bằng câu lệnh đăng nhập được; giao diện cài thử dùng khoá ${khoaCongKhai?.startsWith('sb_publishable_') ? 'kiểu mới (publishable)' : 'kiểu cũ (anon)'}`);

  buoc('Ba hàm của gói sản phẩm chạy trên Supabase cục bộ');
  for (const ten of sanPham.banKe().ham.map((x) => x.ten)) {
    const tl = await fetch(`${sb.url}/functions/v1/${ten}`, { method: 'POST', headers: { apikey: khoaCongKhai, 'Content-Type': 'application/json' }, body: '{}' });
    const than = (await tl.text()).slice(0, 160);
    dat(tl.status < 500 && tl.status !== 404, `${ten}: khởi động được, trả mã ${tl.status} khi gọi không đăng nhập (${than})`);
  }

  buoc('Hoàn thiện giao diện');
  const dich = path.join(RA, 'giao-dien');
  const h = hoanThien({ nguon: sanPham.thuMucGiaoDien, dich, cauHinh: cauHinhDonVi(tt), supabaseUrl: sb.url, khoaCongKhai, mayChuGiayPhep: MAY_CHU_GIAY_PHEP[1], maCaiDat: MA_CAI });
  dat(h.soHtml > 10 && fs.existsSync(path.join(dich, 'cau-hinh.js')), `${h.soTep} tệp, ${h.soHtml} trang đã thay chỗ giữ`);
  const may = await phucVu(dich, CONG);

  buoc('Dùng thử bằng trình duyệt');
  const { chromium } = createRequire(path.join(GOC, 'tests', 'e2e', 'package.json'))('@playwright/test');
  const trinhDuyet = await moTrinhDuyet(chromium);
  const loiTrang = [];
  try {
    const moi = await quanTriDungThu(trinhDuyet, tt, quanTri, loiTrang);
    dat((await dangNhap(sb, khoaCongKhai, TEN_DANG_NHAP_QUAN_TRI, quanTri.matKhauTam)) === 400, 'quản trị đã đổi mật khẩu: mật khẩu tạm hết tác dụng');
    await canBoDungThu(trinhDuyet, tt, moi, loiTrang);
  } finally {
    await trinhDuyet.close();
    may.close();
  }
  const chan = loiTrang.filter((l) => /Content Security Policy|Refused to/i.test(l));
  if (loiTrang.length) console.log(`  trang ghi ${loiTrang.length} dòng lỗi ở bảng điều khiển, ví dụ: ${loiTrang.slice(0, 4).join(' | ').slice(0, 700)}`);
  dat(chan.length === 0, `chính sách nội dung không chặn gì của ứng dụng${chan.length ? `: ${chan[0].slice(0, 300)}` : ''}`);

  buoc('Hệ thống đã có cán bộ: chạy lại khởi tạo với danh sách phòng khác');
  const khac = docKetQua(await chaySql(sqlKhoiTao({ tenDonVi: tt.tenDonVi, phong: [{ ma: 'P01', ten: 'Phòng Khác' }], quanTri })));
  dat(khac.phongHienCo.join('|') === tt.phong.map((p) => p.ten).join('|') && khac.choDoiMatKhau === false, 'danh sách phòng giữ nguyên; mật khẩu của quản trị không bị đặt lại');
  console.log('\nCÀI THỬ ĐẠT.');
}

chay().catch((e) => { console.error(`\n${e.message}${e.goc ? `\n  gốc: ${e.goc}` : ''}${e.tep ? `\n  tệp: ${e.tep}` : ''}`); process.exit(1); });
