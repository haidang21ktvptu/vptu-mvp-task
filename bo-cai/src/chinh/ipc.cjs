// Danh sách việc mà màn hình của bộ cài được phép nhờ tiến trình chính làm (một kênh 'bo-cai:goi', tên việc phải có trong bảng VIEC).
// Chỉ nhận lời gọi từ chính cửa sổ của bộ cài — trang của nền tảng trong khung nhúng không có cầu nối này.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { kiemThongTin, goiYTenDiaChi, phongThanhVan } = require('../chung/ten.cjs');
const { canLamLai, apLamLai } = require('../chung/lam-lai.cjs');
const { TEN_DANG_NHAP_QUAN_TRI } = require('../chung/don-vi.cjs');
const { MAY_CHU_GIAY_PHEP } = require('../chung/cho-giu.cjs');
const { kiemTraMay, kiemTraTruocCai } = require('./kiem-tra-truoc.cjs');
const { NGOAI_DUOC_MO } = require('../chung/cau-hinh.cjs');

const DAU_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const BIEU_TRUNG_TOI_DA = 1024 * 1024;

// dv: { electron, cuaSo, luuTru, nhatKy, congCu, capPhep, sanPham, khung, uyQuyen, supabase, cloudflare, tienTrinh, thuMucDuLieu, tepBieuTrung, fetch, bao }
function dangKyIpc(dv) {
  const { electron, cuaSo, luuTru, nhatKy, khung, uyQuyen, cloudflare, tienTrinh, sanPham, tepBieuTrung, bao } = dv;
  const { ipcMain, shell, clipboard, dialog, app } = electron;
  const BUOC = tienTrinh.BUOC;
  const lamLai = (k) => { if (k.buoc.length || k.xoaKetQua.length) { luuTru.capNhat((d) => apLamLai(d, k)); nhatKy.tin('thông tin đổi, làm lại các bước:', k.buoc.join(', ')); } };

  function trangThai() {
    const tt = luuTru.docTrangThai();
    let phienBanSanPham = '';
    try { phienBanSanPham = sanPham.banKe().phienBan; } catch { /* thiếu gói: bước kiểm tra sẽ báo */ }
    return {
      phienBan: app.getVersion(),
      phienBanSanPham,
      thongTin: tt.thongTin ? { ...tt.thongTin, phong: phongThanhVan(tt.thongTin.phong) } : null,   // màn hình sửa danh sách phòng dạng chữ, mỗi dòng một phòng
      coBieuTrung: fs.existsSync(tepBieuTrung),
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
    const mayChu = kq.mayChuGiayPhep ? (kq.mayChuGiayPhep === MAY_CHU_GIAY_PHEP[0] ? 'hệ thống thật' : 'hệ thống thử') : '(chưa kiểm mã)';
    const dong = [
      `Bộ cài bản ${app.getVersion()} — báo cáo lúc ${new Date().toLocaleString('vi-VN')}`,
      `Đơn vị: ${tt.thongTin?.tenDonVi || '(chưa nhập)'}; ${tt.thongTin?.phong?.length || 0} phòng`,
      `Giấy phép: ${mayChu}${kq.maCaiDat ? '; đã kích hoạt' : ''}${kq.giayPhepHetHan ? `; hạn ${kq.giayPhepHetHan}` : ''}`,
      `Dự án Supabase: ${kq.supabaseDuAn || '(chưa tạo)'}${kq.supabaseVung ? ` — vùng ${kq.supabaseVung}` : ''}`,
      `Địa chỉ trang: ${kq.pagesDiaChi || '(chưa tạo)'}`,
      'Các bước: ' + BUOC.map((b) => `${b.ten}: ${tt.buoc[b.ma] === 'xong' ? `xong${kq.thoiGian?.[b.ma] !== undefined ? ` (${kq.thoiGian[b.ma]} giây)` : ''}` : 'chưa'}`).join('; '),
      `Lịch chạy hằng ngày: ${kq.soLich === undefined ? '(chưa tới bước)' : kq.soLich ? 'đã đặt' : 'CHƯA đặt được'}; chính sách mật khẩu: ${kq.chinhSachMatKhau === false ? 'CHƯA đặt được' : 'bình thường'}`,
      `Cấp quyền: Supabase ${tt.buoc.supabaseCapQuyen === 'xong' ? 'xong' : 'chưa'}, Cloudflare ${tt.buoc.cloudflareCapQuyen === 'xong' ? 'xong' : 'chưa'}`,
      `Hệ điều hành: ${process.platform} ${process.getSystemVersion?.() || ''}; Electron ${process.versions.electron}`,
    ];
    return nhatKy.sach(dong.join('\n'));
  }

  // Kết quả cho màn cuối: địa chỉ, tài khoản quản trị, mật khẩu tạm (chỉ khi người quản trị chưa đổi), thư mục bàn giao.
  function ketQuaCai() {
    const tt = luuTru.docTrangThai();
    const kq = tt.ketQua || {};
    return { xong: BUOC.every((b) => tt.buoc[b.ma] === 'xong'), diaChi: kq.pagesDiaChi || null, tenDangNhap: TEN_DANG_NHAP_QUAN_TRI, hoTen: tt.thongTin?.quanTri || '',
      matKhauTam: kq.quanTriChoDoi ? luuTru.docBiMat().quanTriMatKhauTam || null : null, thuMucBanGiao: kq.thuMucBanGiao || null, hetHan: kq.giayPhepHetHan || null,
      soLich: kq.soLich ?? null, daBaoDiaChi: kq.daBaoDiaChi !== false };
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
      // Sửa thông tin sau khi một số bước đã xong: bước nào dùng thông tin đó sẽ được làm lại (src/chung/lam-lai.cjs).
      const maCu = luuTru.docBiMat().maKichHoat;
      lamLai(canLamLai(luuTru.docTrangThai().thongTin, con, { doiMa: Boolean(maCu) && maCu !== maKichHoat }));
      luuTru.ghiBiMat((d) => { d.maKichHoat = maKichHoat; });
      luuTru.capNhat((d) => { d.thongTin = con; });
      nhatKy.tin('đã lưu thông tin đơn vị', con.tenDiaChi, `${con.phong.length} phòng`);
      return { hopLe: true, loi: {} };
    },

    // Biểu trưng của đơn vị (không bắt buộc): một tệp PNG, tối đa 1 MB, chép vào dữ liệu của bộ cài; đưa lên cùng giao diện.
    async 'chon-bieu-trung'() {
      const k = await dialog.showOpenDialog(cuaSo, { title: 'Chọn biểu trưng của đơn vị', properties: ['openFile'], filters: [{ name: 'Ảnh PNG', extensions: ['png'] }] });
      if (k.canceled || !k.filePaths?.[0]) return { daChon: false };
      const nd = fs.readFileSync(k.filePaths[0]);
      if (nd.length > BIEU_TRUNG_TOI_DA) throw new Error('Tệp ảnh lớn hơn 1 MB. Hãy chọn ảnh nhỏ hơn.');
      if (!nd.subarray(0, 8).equals(DAU_PNG)) throw new Error('Tệp không phải ảnh PNG.');
      fs.writeFileSync(tepBieuTrung, nd);
      lamLai(canLamLai(null, null, { doiBieuTrung: true }));
      return { daChon: true, ten: path.basename(k.filePaths[0]) };
    },
    'bo-bieu-trung'() { fs.rmSync(tepBieuTrung, { force: true }); lamLai(canLamLai(null, null, { doiBieuTrung: true })); return true; },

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

    'ket-qua': () => ketQuaCai(),
    async 'mo-ban-giao'() {
      const thuMuc = luuTru.docTrangThai().ketQua.thuMucBanGiao;
      if (!thuMuc || !fs.existsSync(thuMuc)) throw new Error('Chưa có thư mục bàn giao.');
      const loi = await shell.openPath(thuMuc);
      if (loi) throw new Error(`Không mở được thư mục bàn giao: ${loi}`);
      return true;
    },
    'bao-cao': () => baoCao(),
    'chep': (van) => { clipboard.writeText(nhatKy.sach(String(van || '')).slice(0, 20000)); return true; },
    // Sao chép mật khẩu tạm của tài khoản quản trị (màn kết quả): chỉ chép đúng giá trị bộ cài đang cất, không nhận chuỗi tuỳ ý.
    'chep-kin'(van) {
      const mk = luuTru.docBiMat().quanTriMatKhauTam;
      if (!mk || String(van) !== mk) throw new Error('Không có mật khẩu tạm để sao chép.');
      clipboard.writeText(mk);
      return true;
    },
    'mo-nhat-ky': () => { shell.showItemInFolder(nhatKy.tep); return true; },
    'mo-ngoai'(url) { if (!NGOAI_DUOC_MO.test(String(url))) throw new Error('Địa chỉ không được phép mở.'); return shell.openExternal(String(url)); },

    async 'xoa-du-lieu'() {
      const k = await dialog.showMessageBox(cuaSo, {
        type: 'warning', buttons: ['Không xoá', 'Xoá dữ liệu của bộ cài'], defaultId: 0, cancelId: 0, noLink: true,
        title: 'Xoá dữ liệu của bộ cài', message: 'Xoá thông tin đã nhập, các quyền đã cấp và tiến độ cài trên máy này?',
        detail: 'Dự án đã tạo trên Supabase, trang đã tạo trên Cloudflare và thư mục bàn giao KHÔNG bị xoá. Lần chạy sau bộ cài bắt đầu lại từ đầu; mã kích hoạt đã dùng cho lần cài này thì phải được nơi cấp cho phép cài lại.',
      });
      if (k.response !== 1) return false;
      cloudflare.dungCapQuyen();
      uyQuyen.dung();
      await cloudflare.boQuyen().catch(() => {});
      await khung.xoaPhien().catch(() => {});
      luuTru.xoaHet();
      fs.rmSync(tepBieuTrung, { force: true });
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

  return { trangThai, baoCao, ketQuaCai };
}

module.exports = { dangKyIpc };
