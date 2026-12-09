// Chế độ tự kiểm (--tu-kiem=<thư mục>) chạy trên máy Windows của CI, không cần người bấm và không cần tài khoản nào:
//   1. màn hình của bộ cài tải được, có cầu nối với tiến trình chính;
//   2. công cụ đi kèm (Node.js, wrangler) giải nén và chạy được từ bên trong tệp cài;
//   3. trang đăng ký của Supabase và của Cloudflare hiện được trong khung nhúng (có bị nền tảng chặn trình duyệt nhúng hay không);
//   4. wrangler in được địa chỉ trang đồng ý, và trang đó mở được trong khung;
//   5. cổng nội bộ nhận địa chỉ chuyển về (đường dự phòng mở bằng trình duyệt của máy) mở được; các máy chủ cần thiết tới được;
//   6. gói hệ thống trong tệp cài đầy đủ (bảng kê, migration, hàm, giao diện, mã nguồn) và hoàn thiện được giao diện cho một đơn vị mẫu.
// Mục 1, 2, 6 quyết định đạt / không đạt; mục 3–5 phụ thuộc mạng và nền tảng nên chỉ ghi nhận vào báo cáo để người làm xem.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { SUPABASE, CLOUDFLARE, MAY_CHU_CAN_TOI, THOI_GIAN, DIA_CHI_CHUYEN_VE } = require('../chung/cau-hinh.cjs');
const { MAY_CHU_GIAY_PHEP } = require('../chung/cho-giu.cjs');
const { hoanThien } = require('../chung/giao-dien.cjs');
const { cauHinhDonVi } = require('../chung/don-vi.cjs');
const { kiemThongTin } = require('../chung/ten.cjs');
const { timDiaChiDangNhap } = require('../chung/wrangler-doc.cjs');

const cho = (ms) => new Promise((r) => setTimeout(r, ms));
const MO_TA_TRANG = `(() => ({ oThu: Boolean(document.querySelector('input[type="email"], input[name="email"]')), oMatKhau: Boolean(document.querySelector('input[type="password"]')),
  soNut: document.querySelectorAll('button').length, chu: (document.body?.innerText || '').replace(/\\s+/g, ' ').slice(0, 400) }))()`;

async function chayTuKiem({ electron, thuMuc, cuaSo, khung, congCu, congChuyenVe, sanPham, nhatKy, fetch: goi }) {
  fs.mkdirSync(thuMuc, { recursive: true });
  const bc = { thoiDiem: new Date().toISOString(), phienBan: { electron: process.versions.electron, chrome: process.versions.chrome, node: process.versions.node }, muc: [] };
  const ghi = (ma, dat, chiTiet, batBuoc = false) => { bc.muc.push({ ma, dat, batBuoc, chiTiet }); nhatKy.tin('tự kiểm', ma, dat ? 'đạt' : 'không đạt', chiTiet); };
  // Mỗi ảnh chụp lưu thêm một bản nhỏ (JPEG, rộng 760) để bước CI in ra nhật ký — xem được kết quả mà không cần tải tệp đính kèm.
  const luuAnh = async (ten, anh) => {
    if (!anh) return;
    fs.writeFileSync(path.join(thuMuc, ten), anh);
    try { fs.writeFileSync(path.join(thuMuc, `nho-${ten.replace(/\.png$/, '.jpg')}`), electron.nativeImage.createFromBuffer(anh).resize({ width: 760 }).toJPEG(60)); } catch { /* bản nhỏ không bắt buộc */ }
  };
  const thu = async (ma, batBuoc, viec) => { try { await viec(); } catch (e) { ghi(ma, false, String(e?.message || e), batBuoc); } };

  cuaSo.show();
  await thu('giao-dien', true, async () => {
    await cho(1500);
    const wc = cuaSo.webContents;
    const k = await wc.executeJavaScript(`({ tieuDe: document.title, cauNoi: typeof window.boCai?.goi === 'function', man: Boolean(document.querySelector('[data-man="thong-tin"]')),
      loi: window.__loiKhoiDong || null, phong: document.fonts ? [...document.fonts].filter((f) => f.status === 'loaded').length : -1 })`);
    const tt = k.cauNoi ? await wc.executeJavaScript('window.boCai.goi("trang-thai").then((r) => ({ ok: r.ok, soBuoc: r.dl?.dsBuoc?.length || 0 }))') : null;
    await luuAnh('1-man-hinh.png', (await wc.capturePage()).toPNG());
    ghi('giao-dien', Boolean(k.cauNoi && k.man && !k.loi && tt?.ok && tt.soBuoc > 0), { ...k, trangThai: tt }, true);
  });

  await thu('cong-cu', true, async () => {
    const batDau = Date.now();
    await congCu.chuanBi();
    const [node, wrangler] = [await congCu.phienBanNode(), await congCu.phienBanWrangler()];
    ghi('cong-cu', Boolean(node && wrangler), { node, wrangler, giay: Math.round((Date.now() - batDau) / 1000) }, true);
  });

  // Gói hệ thống đi kèm: đủ tệp, và hoàn thiện được bản giao diện cho một đơn vị mẫu (thay chỗ giữ, ghi cau-hinh.js) ngay trên máy này.
  await thu('goi-san-pham', true, async () => {
    const k = sanPham.kiem();
    const mau = kiemThongTin({ maKichHoat: 'HTQT-TU-KIEM-0000', tenDonVi: 'Đơn vị tự kiểm', diaDanh: 'Cao Bằng', phong: 'Văn phòng\nPhòng Nghiệp vụ', quanTri: 'Người quản trị', tenDiaChi: 'don-vi-tu-kiem', thu: 'tu-kiem@example.vn' });
    const dich = path.join(thuMuc, 'giao-dien-mau');
    const h = hoanThien({ nguon: sanPham.thuMucGiaoDien, dich, cauHinh: cauHinhDonVi(mau.sach), supabaseUrl: 'https://abcdefghijklmnopqrst.supabase.co', khoaCongKhai: 'khoa-cong-khai-tu-kiem',
      mayChuGiayPhep: MAY_CHU_GIAY_PHEP[1], maCaiDat: '00000000-0000-4000-8000-000000000000' });
    const trang = fs.readFileSync(path.join(dich, 'index.html'), 'utf8');
    const dat = mau.hopLe && h.soHtml > 0 && trang.includes('Đơn vị tự kiểm') && trang.includes('abcdefghijklmnopqrst.supabase.co') && fs.existsSync(path.join(dich, 'cau-hinh.js'));
    fs.rmSync(dich, { recursive: true, force: true });
    ghi('goi-san-pham', dat, { ...k, soTepHoanThien: h.soTep, soHtml: h.soHtml, hamDau: sanPham.tepHam(sanPham.banKe().ham[0].ten).length }, true);
  });

  const [rong, cao] = cuaSo.getContentSize();
  khung.datVung({ x: 460, y: 72, width: Math.max(400, rong - 480), height: Math.max(400, cao - 92) });
  const xemTrang = async (ma, url, tenAnh) => thu(ma, false, async () => {
    await khung.mo(url);
    await cho(7000);
    const [tt, moTa] = [khung.thongTin(), await khung.danhGia(MO_TA_TRANG)];
    await luuAnh(tenAnh, await khung.chup());
    ghi(ma, Boolean(tt?.url && moTa && (moTa.oThu || moTa.soNut > 0)), { ...tt, ...moTa });
  });
  await xemTrang('khung-supabase-dang-ky', SUPABASE.dangKy, '2-supabase-dang-ky.png');
  await xemTrang('khung-cloudflare-dang-ky', CLOUDFLARE.dangKy, '3-cloudflare-dang-ky.png');

  await thu('wrangler-dia-chi-dong-y', false, async () => {
    if (!congCu.daSan()) throw new Error('công cụ chưa sẵn sàng');
    let url = null;
    const tt = congCu.chayWrangler(['login', '--browser=false'], { toiDaMs: 60000, khiCoChu: (_d, toanBo) => { url = url || timDiaChiDangNhap(toanBo); } });
    for (let i = 0; i < 80 && !url; i++) await cho(500);
    if (!url) { tt.huy(); const k = await tt.xong; throw new Error(`wrangler không in địa chỉ đồng ý: ${nhatKy.sach(k.ra).slice(-400)}`); }
    await khung.mo(url);
    await cho(7000);
    const [thongTin, moTa] = [khung.thongTin(), await khung.danhGia(MO_TA_TRANG)];
    await luuAnh('4-cloudflare-dong-y.png', await khung.chup());
    tt.huy();
    await tt.xong;
    ghi('wrangler-dia-chi-dong-y', true, { coDiaChi: true, ...thongTin, ...moTa });
  });

  // Đường dự phòng (mở bằng trình duyệt của máy): cổng nội bộ nhận địa chỉ chuyển về mở được và trả lời được.
  await thu('cong-chuyen-ve', false, async () => {
    let nhan = null;
    await congChuyenVe.mo(DIA_CHI_CHUYEN_VE, async (url) => { nhan = url; return { ok: true }; });
    const tl = await goi(`${DIA_CHI_CHUYEN_VE}?code=tu-kiem&state=tu-kiem`, { signal: AbortSignal.timeout(THOI_GIAN.mangMs) });
    congChuyenVe.dong();
    ghi('cong-chuyen-ve', tl.status === 200 && Boolean(nhan), { ma: tl.status, daNhan: Boolean(nhan) });
  });

  for (const mc of [...MAY_CHU_CAN_TOI, ...MAY_CHU_GIAY_PHEP.map((url, i) => ({ ten: `Máy chủ giấy phép ${i ? 'thử' : 'thật'}`, url, gui: true }))]) {
    await thu(`mang:${new URL(mc.url).host}${mc.gui ? ':ham' : ''}`, false, async () => {
      const tl = await goi(mc.url, mc.gui
        ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ hanh_dong: 'kiem-ma', ma: 'HTQT-TU-KIEM-KHONG-CO-MA' }), signal: AbortSignal.timeout(THOI_GIAN.mangMs) }
        : { method: 'GET', signal: AbortSignal.timeout(THOI_GIAN.mangMs) });
      ghi(`mang:${new URL(mc.url).host}${mc.gui ? ':ham' : ''}`, true, { ma: tl.status, than: mc.gui ? (await tl.text()).slice(0, 120) : undefined });
    });
  }

  await luuAnh('5-cuoi.png', (await cuaSo.webContents.capturePage()).toPNG());
  bc.dat = bc.muc.filter((m) => m.batBuoc).every((m) => m.dat) && ['giao-dien', 'cong-cu', 'goi-san-pham'].every((ma) => bc.muc.some((m) => m.ma === ma));
  fs.writeFileSync(path.join(thuMuc, 'bao-cao.json'), nhatKy.sach(JSON.stringify(bc, null, 2)));
  try { fs.copyFileSync(nhatKy.tep, path.join(thuMuc, 'nhat-ky.txt')); } catch { /* không có nhật ký */ }
  return bc.dat;
}

module.exports = { chayTuKiem };
