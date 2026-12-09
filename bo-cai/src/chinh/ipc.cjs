// Danh sách việc mà màn hình của bộ cài được phép nhờ tiến trình chính làm (một kênh 'bo-cai:goi', tên việc phải có trong bảng VIEC).
// Chỉ nhận lời gọi từ chính cửa sổ của bộ cài — trang của nền tảng trong khung nhúng không có cầu nối này.
'use strict';
const { kiemThongTin, goiYTenDiaChi } = require('../chung/ten.cjs');
const { kiemTraMay, kiemTraTruocCai } = require('./kiem-tra-truoc.cjs');
const { BUOC } = require('./tien-trinh.cjs');
const { NGOAI_DUOC_MO } = require('../chung/cau-hinh.cjs');

// dv: { electron, cuaSo, luuTru, nhatKy, congCu, capPhep, khung, uyQuyen, supabase, cloudflare, tienTrinh, thuMucDuLieu, fetch, bao }
function dangKyIpc(dv) {
  const { electron, cuaSo, luuTru, nhatKy, khung, uyQuyen, cloudflare, tienTrinh, bao } = dv;
  const { ipcMain, shell, clipboard, dialog, app } = electron;

  function trangThai() {
    const tt = luuTru.docTrangThai();
    return {
      phienBan: app.getVersion(),
      thongTin: tt.thongTin,
      coMaKichHoat: Boolean(luuTru.docBiMat().maKichHoat),
      buoc: tt.buoc,
      ketQua: tt.ketQua,
      dsBuoc: BUOC,
      luuDuocBiMat: luuTru.luuDuocBiMat(),
      daCapQuyen: { supabase: uyQuyen.daCapQuyen() && tt.buoc.supabaseCapQuyen === 'xong', cloudflare: tt.buoc.cloudflareCapQuyen === 'xong' },
    };
  }

  function baoCao() {
    const tt = luuTru.docTrangThai();
    const kq = tt.ketQua || {};
    const dong = [
      `Bộ cài bản ${app.getVersion()} — báo cáo chạy thử lúc ${new Date().toLocaleString('vi-VN')}`,
      `Đơn vị: ${tt.thongTin?.tenDonVi || '(chưa nhập)'}`,
      `Dự án Supabase: ${kq.supabaseDuAn || '(chưa tạo)'}${kq.supabaseVung ? ` — vùng ${kq.supabaseVung}` : ''}`,
      `Địa chỉ trang: ${kq.pagesDiaChi || '(chưa tạo)'}`,
      'Các bước: ' + BUOC.map((b) => `${b.ten}: ${tt.buoc[b.ma] === 'xong' ? `xong${kq.thoiGian?.[b.ma] !== undefined ? ` (${kq.thoiGian[b.ma]} giây)` : ''}` : 'chưa'}`).join('; '),
      `Cấp quyền: Supabase ${tt.buoc.supabaseCapQuyen === 'xong' ? 'xong' : 'chưa'}, Cloudflare ${tt.buoc.cloudflareCapQuyen === 'xong' ? 'xong' : 'chưa'}`,
      `Hệ điều hành: ${process.platform} ${process.getSystemVersion?.() || ''}; Electron ${process.versions.electron}`,
    ];
    return nhatKy.sach(dong.join('\n'));
  }

  const VIEC = {
    'trang-thai': () => trangThai(),
    'goi-y-ten': (ten) => goiYTenDiaChi(String(ten || '')),

    'luu-thong-tin'(vao) {
      // Ô mã để trống khi đã nhập ở lần trước: dùng lại mã đang cất (màn hình không bao giờ nhận lại mã đã lưu).
      const k = kiemThongTin({ ...vao, maKichHoat: String(vao?.maKichHoat || '').trim() || luuTru.docBiMat().maKichHoat || '' });
      if (!k.hopLe) return { hopLe: false, loi: k.loi };
      const { maKichHoat, ...con } = k.sach;
      nhatKy.giuKin(maKichHoat);
      luuTru.ghiBiMat((d) => { d.maKichHoat = maKichHoat; });
      luuTru.capNhat((d) => { d.thongTin = con; });
      nhatKy.tin('đã lưu thông tin đơn vị', con.tenDiaChi);
      return { hopLe: true, loi: {} };
    },

    'kiem-tra-may': () => kiemTraMay({ ...dv, bao: (muc) => bao('kiem-tra', muc) }),
    'kiem-tra-truoc-cai': () => kiemTraTruocCai({ ...dv, bao: (muc) => bao('kiem-tra', muc) }),

    // ngoai = true: mở trang bằng trình duyệt của máy thay vì khung nhúng (khi trang của nền tảng không chạy được trong khung).
    async 'nen-tang'({ nenTang, viec, ngoai } = {}) {
      const thu = luuTru.docTrangThai().thongTin?.thu || '';
      const tuyChon = { ngoai: ngoai === true };
      if (tuyChon.ngoai) nhatKy.tin('mở bằng trình duyệt của máy:', nenTang, viec);
      if (nenTang === 'supabase') {
        if (viec === 'dang-ky') return uyQuyen.moDangKy(thu, tuyChon);
        if (viec === 'cap-quyen') return uyQuyen.moCapQuyen(tuyChon);
        if (viec === 'bo-quyen') return uyQuyen.boQuyen();
      }
      if (nenTang === 'cloudflare') {
        if (viec === 'dang-ky') return cloudflare.moDangKy(thu, tuyChon);
        if (viec === 'cap-quyen') return cloudflare.moCapQuyen(tuyChon);
        if (viec === 'bo-quyen') return cloudflare.boQuyen();
      }
      if (viec === 'tai-lai') return khung.taiLai();
      throw new Error('Việc không hợp lệ.');
    },

    'dat-vung-khung': (vung) => khung.datVung(vung),
    'thong-tin-khung': () => khung.thongTin(),

    'cai-dat': () => tienTrinh.chay((b) => bao('tien-do', b)),

    'bao-cao': () => baoCao(),
    'chep': (van) => { clipboard.writeText(nhatKy.sach(String(van || '')).slice(0, 20000)); return true; },
    'mo-nhat-ky': () => { shell.showItemInFolder(nhatKy.tep); return true; },
    'mo-ngoai'(url) { if (!NGOAI_DUOC_MO.test(String(url))) throw new Error('Địa chỉ không được phép mở.'); return shell.openExternal(String(url)); },

    async 'xoa-du-lieu'() {
      const k = await dialog.showMessageBox(cuaSo, {
        type: 'warning', buttons: ['Không xoá', 'Xoá dữ liệu của bộ cài'], defaultId: 0, cancelId: 0, noLink: true,
        title: 'Xoá dữ liệu của bộ cài', message: 'Xoá thông tin đã nhập, các quyền đã cấp và tiến độ cài trên máy này?',
        detail: 'Dự án đã tạo trên Supabase và trang đã tạo trên Cloudflare KHÔNG bị xoá. Lần chạy sau bộ cài bắt đầu lại từ đầu.',
      });
      if (k.response !== 1) return false;
      cloudflare.dungCapQuyen();
      uyQuyen.dung();
      await cloudflare.boQuyen().catch(() => {});
      await khung.xoaPhien().catch(() => {});
      luuTru.xoaHet();
      nhatKy.tin('đã xoá dữ liệu của bộ cài theo yêu cầu');
      return true;
    },
  };

  ipcMain.handle('bo-cai:goi', async (suKien, ten, doiSo) => {
    if (suKien.sender !== cuaSo.webContents) throw new Error('Nguồn gọi không hợp lệ.');
    const viec = Object.prototype.hasOwnProperty.call(VIEC, ten) ? VIEC[ten] : null;
    if (!viec) throw new Error(`Việc không có trong danh sách: ${String(ten).slice(0, 40)}`);
    try {
      return { ok: true, dl: await viec(doiSo) };
    } catch (e) {
      nhatKy.loi('việc', ten, 'lỗi', e);
      return { ok: false, thongBao: e?.message || String(e), loai: e?.loai || 'khac' };
    }
  });

  return { trangThai, baoCao };
}

module.exports = { dangKyIpc };
