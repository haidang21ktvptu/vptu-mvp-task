// Kiểm tra trước, để không có lỗi sau khi bấm Bắt đầu. Hai lượt:
//   kiemTraMay      — ngay sau màn "Thông tin đơn vị": gói hệ thống trong tệp cài, đĩa, công cụ đi kèm, mạng tới hai nền tảng, mã kích hoạt;
//   kiemTraTruocCai — sau khi đã được cấp quyền ở cả hai nền tảng: quyền còn hiệu lực, hạn mức dự án miễn phí, tên trang.
// Mỗi mục trả { ma, ten, dat, chiTiet, canhBao? }. Mục không đạt thì màn hình không cho đi tiếp; canhBao chỉ để người cài biết.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { MAY_CHU_CAN_TOI, THOI_GIAN } = require('../chung/cau-hinh.cjs');
const { ngayVN } = require('../chung/phieu-ban-giao.cjs');

const DIA_TRONG_TOI_THIEU = 700 * 1024 * 1024;   // công cụ đi kèm giải nén khoảng 300–400 MB

async function chayMuc(ds, bao, ma, ten, viec) {
  bao({ ma, ten, trangThai: 'dang-chay' });
  let muc;
  try { muc = { ma, ten, dat: true, ...(await viec()) }; } catch (e) { muc = { ma, ten, dat: false, chiTiet: e?.message || String(e) }; }
  ds.push(muc);
  bao({ ...muc, trangThai: muc.dat ? 'dat' : 'khong-dat' });
  return muc;
}

async function kiemTraMay({ congCu, capPhep, sanPham, luuTru, nhatKy, thuMucDuLieu, bao = () => {}, fetch: goi = globalThis.fetch }) {
  const ds = [];
  await chayMuc(ds, bao, 'goi-san-pham', 'Gói hệ thống trong tệp cài đầy đủ', async () => {
    const k = sanPham.kiem();
    return { chiTiet: `Phiên bản ${k.phienBan}: ${k.soCsdl} phần cơ sở dữ liệu, ${k.soHam} chức năng máy chủ, ${k.soTepGiaoDien} tệp giao diện.` };
  });
  await chayMuc(ds, bao, 'o-dia', 'Ghi được vào ổ đĩa và còn đủ chỗ trống', async () => {
    const thu = path.join(thuMucDuLieu, `thu-ghi-${process.pid}.tmp`);
    fs.writeFileSync(thu, 'x');
    fs.rmSync(thu, { force: true });
    let trong = null;
    try { const s = fs.statfsSync(thuMucDuLieu); trong = Number(s.bavail) * Number(s.bsize); } catch { /* hệ điều hành không cho đọc: bỏ qua phần dung lượng */ }
    if (trong !== null && trong < DIA_TRONG_TOI_THIEU && !congCu.daSan()) throw new Error(`Ổ đĩa chỉ còn ${Math.round(trong / 1048576)} MB trống, cần ít nhất 700 MB.`);
    return { chiTiet: trong === null ? 'Ghi được.' : `Còn ${Math.round(trong / 1073741824 * 10) / 10} GB trống.` };
  });

  const cc = await chayMuc(ds, bao, 'cong-cu', 'Công cụ đi kèm chạy được', async () => {
    await congCu.chuanBi((cau) => bao({ ma: 'cong-cu', ten: 'Công cụ đi kèm chạy được', trangThai: 'dang-chay', chiTiet: cau }));
    const [node, wrangler] = [await congCu.phienBanNode(), await congCu.phienBanWrangler()];
    if (!node) throw new Error('Không chạy được Node.js đi kèm. Phần mềm diệt vi-rút có thể đang chặn; hãy cho phép rồi chạy lại.');
    if (!wrangler) throw new Error('Không chạy được công cụ Cloudflare đi kèm. Hãy chạy lại; nếu vẫn lỗi thì tải lại tệp cài.');
    nhatKy.tin('công cụ:', node, wrangler);
    return { chiTiet: `Node.js ${node}, wrangler ${wrangler}.` };
  });

  for (const mc of MAY_CHU_CAN_TOI) {
    await chayMuc(ds, bao, `mang:${new URL(mc.url).host}`, `Kết nối tới ${mc.ten}`, async () => {
      try {
        const tl = await goi(mc.url, { method: 'GET', signal: AbortSignal.timeout(THOI_GIAN.mangMs) });
        return { chiTiet: `Tới được (mã ${tl.status}).` };
      } catch (e) {
        nhatKy.loi('không tới được', mc.url, e);
        throw new Error('Không kết nối được. Mạng của cơ quan có thể đang chặn địa chỉ này; hãy nhờ quản trị mạng mở hoặc thử mạng khác.', { cause: e });
      }
    });
  }

  await chayMuc(ds, bao, 'ma-kich-hoat', 'Mã kích hoạt hợp lệ', async () => {
    const k = await capPhep.kiemMa(luuTru.docBiMat().maKichHoat);
    // Mã đã gắn với một lần cài: chỉ đi tiếp khi chính bộ cài trên máy này đã kích hoạt (đang giữ mã cài đặt) — tức là cài tiếp lần cài dở.
    if (k.daKichHoat && !luuTru.docTrangThai().ketQua.maCaiDat) throw new Error('Mã kích hoạt này đã dùng cho một lần cài khác. Muốn cài lại, hãy đề nghị đơn vị cung cấp bộ cài cho phép cài lại.');
    const han = k.hetHan ? `dùng đến hết ngày ${ngayVN(k.hetHan)}` : 'không thời hạn';
    return { chiTiet: `Mã cấp cho: ${k.tenDonVi || '(không ghi tên)'}; ${han}.${k.daKichHoat ? ' Bộ cài sẽ cài tiếp lần cài dở.' : ''}` };
  });

  if (!luuTru.luuDuocBiMat()) {
    ds.push({ ma: 'kho-khoa', ten: 'Kho khoá của Windows', dat: true, canhBao: true, chiTiet: 'Máy này không cho mã hoá khoá lưu trên đĩa. Nếu đóng bộ cài giữa chừng, đồng chí sẽ phải cấp quyền lại.' });
    bao({ ...ds[ds.length - 1], trangThai: 'dat' });
  }
  return { dat: ds.every((m) => m.dat), ds, congCuSan: cc.dat };
}

const DANG_HOAT_DONG = (tt) => !/INACTIVE|REMOVED|PAUS/i.test(String(tt || ''));

async function kiemTraTruocCai({ supabase, cloudflare, luuTru, bao = () => {} }) {
  const ds = [];
  const tt = luuTru.docTrangThai();
  const { tenDiaChi } = tt.thongTin || {};

  await chayMuc(ds, bao, 'supabase-quyen', 'Quyền trên Supabase còn hiệu lực', async () => {
    const toChuc = await supabase.dsToChuc();
    return { chiTiet: toChuc.length ? `Đọc được ${toChuc.length} tổ chức.` : 'Tài khoản chưa có tổ chức — bộ cài sẽ thử tạo.' };
  });

  await chayMuc(ds, bao, 'supabase-han-muc', 'Còn chỗ cho một dự án miễn phí trên Supabase', async () => {
    const duAn = await supabase.dsDuAn();
    if (tt.ketQua.supabaseDuAn && duAn.some((p) => p.ma === tt.ketQua.supabaseDuAn)) return { chiTiet: 'Dự án của lần cài trước vẫn còn, bộ cài sẽ dùng tiếp.' };
    const dangChay = duAn.filter((p) => DANG_HOAT_DONG(p.trangThai)).length;
    if (dangChay >= 2) throw new Error(`Tài khoản Supabase đang có ${dangChay} dự án hoạt động, đã hết suất miễn phí (tối đa 2). Hãy dùng tài khoản khác hoặc tạm dừng một dự án.`);
    return { chiTiet: `Đang có ${dangChay} dự án hoạt động, còn chỗ.` };
  });

  await chayMuc(ds, bao, 'cloudflare-quyen', 'Quyền trên Cloudflare còn hiệu lực', async () => {
    const t = await cloudflare.trangThai();
    if (!t.dangNhap) throw new Error('Bộ cài chưa được cấp quyền trên Cloudflare. Hãy quay lại bước Tài khoản Cloudflare và bấm "Mở trang cấp quyền".');
    return { chiTiet: t.taiKhoan.length > 1 ? `Đăng nhập được; có ${t.taiKhoan.length} tài khoản, bộ cài dùng tài khoản đầu tiên.` : 'Đăng nhập được.', canhBao: t.taiKhoan.length > 1 };
  });

  await chayMuc(ds, bao, 'cloudflare-ten', 'Tên trang trên Cloudflare dùng được', async () => {
    const duAn = await cloudflare.dsDuAn();
    const co = duAn.find((d) => d.ten === tenDiaChi);
    if (co && tt.ketQua.pagesTen !== tenDiaChi) return { chiTiet: `Tài khoản đã có trang tên "${tenDiaChi}"; bộ cài sẽ đưa giao diện lên trang đó.`, canhBao: true };
    return { chiTiet: co ? 'Trang của lần cài trước vẫn còn, bộ cài sẽ dùng tiếp.' : 'Tên chưa dùng trong tài khoản này.' };
  });

  return { dat: ds.every((m) => m.dat), ds };
}

module.exports = { kiemTraMay, kiemTraTruocCai };
