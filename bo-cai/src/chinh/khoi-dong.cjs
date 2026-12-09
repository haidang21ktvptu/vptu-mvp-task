// Điểm vào của bộ cài (tiến trình chính của Electron): dựng cửa sổ, các dịch vụ và cầu nối với màn hình.
// Tham số dòng lệnh:
//   --tu-kiem=<thư mục>  chế độ tự kiểm cho CI: chạy các phép thử không cần người bấm, ghi bao-cao.json và ảnh chụp vào thư mục rồi thoát
//                         (mã thoát 0 = đạt). Dữ liệu của lượt tự kiểm nằm riêng trong thư mục đó, không đụng dữ liệu thật của bộ cài.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const electron = require('electron');
const { taoNhatKy } = require('./nhat-ky.cjs');
const { taoLuuTru } = require('./luu-tru.cjs');
const { taoCongCu } = require('./cong-cu.cjs');
const { taoKhung } = require('./khung-nen-tang.cjs');
const { taoUyQuyenSupabase } = require('./uy-quyen-supabase.cjs');
const { taoCongChuyenVe } = require('./cong-chuyen-ve.cjs');
const { taoCloudflare } = require('./cloudflare.cjs');
const { taoTienTrinh } = require('./tien-trinh.cjs');
const { dangKyIpc } = require('./ipc.cjs');
const { taoKhach } = require('../chung/supabase-api.cjs');
const { taoKhachCapPhep } = require('../chung/cap-phep.cjs');
const { NGOAI_DUOC_MO } = require('../chung/cau-hinh.cjs');

const { app, BrowserWindow, safeStorage, net } = electron;
const TEN_UNG_DUNG = 'BoCai-HTQTNV';
const thuMucTuKiem = (process.argv.find((a) => a.startsWith('--tu-kiem=')) || '').slice('--tu-kiem='.length) || null;

app.setName(TEN_UNG_DUNG);
if (thuMucTuKiem) {
  const duLieu = path.join(path.resolve(thuMucTuKiem), 'du-lieu');
  fs.mkdirSync(duLieu, { recursive: true });
  app.setPath('userData', duLieu);
}

// Lỗi ngoài dự kiến ở tiến trình chính: ghi ra tệp. Tự kiểm thì thoát ngay (không treo ở hộp báo lỗi mặc định của Electron); chạy thật thì báo một lần.
let daBaoLoi = false;
function ghiLoiKhoiDong(e) {
  try {
    const noi = thuMucTuKiem ? path.resolve(thuMucTuKiem) : app.getPath('userData');
    fs.mkdirSync(noi, { recursive: true });
    fs.appendFileSync(path.join(noi, 'loi-khoi-dong.txt'), `${new Date().toISOString()} ${e?.stack || e}\n`);
  } catch { /* không ghi được thì thôi */ }
}
process.on('uncaughtException', (e) => {
  ghiLoiKhoiDong(e);
  if (thuMucTuKiem) { app.exit(4); return; }
  if (daBaoLoi) return;
  daBaoLoi = true;
  electron.dialog.showErrorBox('Bộ cài gặp lỗi', `Bộ cài gặp lỗi ngoài dự kiến. Đồng chí đóng bộ cài rồi mở lại; việc đã làm xong không phải làm lại.\n\n${e?.message || e}`);
});

let cuaSo = null;

function dungUngDung() {
  const thuMucDuLieu = app.getPath('userData');
  const gocMa = path.join(__dirname, '..', '..');                       // thư mục bo-cai/ khi chạy từ mã nguồn
  const goc = app.isPackaged ? process.resourcesPath : gocMa;           // nơi có cong-cu.zip và tai-nguyen/
  const nhatKy = taoNhatKy(thuMucDuLieu);
  nhatKy.tin('khởi động', app.getVersion(), 'electron', process.versions.electron, app.isPackaged ? 'đóng gói' : 'mã nguồn', thuMucTuKiem ? 'tự kiểm' : '');

  const luuTru = taoLuuTru({
    thuMuc: thuMucDuLieu,
    maHoa: { coThe: () => safeStorage.isEncryptionAvailable(), ma: (s) => safeStorage.encryptString(s), giai: (b) => safeStorage.decryptString(b) },
  });
  nhatKy.giuKin(luuTru.docBiMat().maKichHoat);
  nhatKy.giuKin(luuTru.docBiMat().csdlMatKhau);
  nhatKy.giuKin(luuTru.docBiMat().supabase?.maTruyCap);
  nhatKy.giuKin(luuTru.docBiMat().supabase?.maLamMoi);

  const congCu = taoCongCu({ thuMucDuLieu, thuMucTaiNguyen: goc, thuMucPhatTrien: app.isPackaged ? null : path.join(gocMa, 'cong-cu'), phienBan: app.getVersion(), nhatKy });

  cuaSo = new BrowserWindow({
    width: 1320, height: 860, minWidth: 1100, minHeight: 700, show: false, autoHideMenuBar: true, backgroundColor: '#E9EEF5',
    title: 'Bộ cài Hệ thống quản trị nhiệm vụ',
    webPreferences: { preload: path.join(__dirname, '..', 'giao-dien', 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, webviewTag: false, spellcheck: false },
  });
  cuaSo.removeMenu();
  cuaSo.once('ready-to-show', () => cuaSo.show());
  // Màn hình của bộ cài chỉ là tệp đi kèm: không cho chuyển sang địa chỉ khác, không mở cửa sổ mới.
  cuaSo.webContents.on('will-navigate', (suKien) => suKien.preventDefault());
  cuaSo.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  const bao = (kenh, dl) => { if (cuaSo && !cuaSo.isDestroyed()) cuaSo.webContents.send('bo-cai:su-kien', { kenh, dl }); };
  // Gọi mạng bằng ngăn mạng của Chromium (net.fetch): đi qua máy chủ uỷ nhiệm và chứng thư của Windows giống trình duyệt.
  const goi = (url, tuyChon) => net.fetch(url, tuyChon);
  const khung = taoKhung({ electron, cuaSo, nhatKy, bao });
  const capPhep = taoKhachCapPhep({ fetch: goi });
  // Mở bằng trình duyệt của máy (đường dự phòng khi trang của nền tảng không chạy được trong khung nhúng): chỉ các địa chỉ trong danh sách.
  const moNgoai = async (url) => { if (!NGOAI_DUOC_MO.test(String(url))) throw new Error('Địa chỉ không được phép mở.'); await electron.shell.openExternal(String(url)); };
  const congChuyenVe = taoCongChuyenVe({ nhatKy });
  const uyQuyen = taoUyQuyenSupabase({ khung, capPhep, luuTru, nhatKy, bao, moNgoai, congChuyenVe });
  const supabase = taoKhach({ fetch: goi, layMa: uyQuyen.layMa });
  const cloudflare = taoCloudflare({ congCu, khung, luuTru, nhatKy, bao, moNgoai });
  const tienTrinh = taoTienTrinh({ supabase, cloudflare, luuTru, nhatKy, thuMucTaiNguyen: path.join(goc, 'tai-nguyen'), thuMucLamViec: congCu.thuMucLamViec, fetch: goi });
  const dv = { electron, cuaSo, luuTru, nhatKy, congCu, capPhep, khung, uyQuyen, supabase, cloudflare, tienTrinh, congChuyenVe, thuMucDuLieu, fetch: goi, bao };
  dangKyIpc(dv);

  cuaSo.on('closed', () => { cloudflare.dungCapQuyen(); uyQuyen.dung(); cuaSo = null; });
  const taiXong = cuaSo.loadFile(path.join(__dirname, '..', 'giao-dien', 'trang.html'));

  if (thuMucTuKiem) {
    const { chayTuKiem } = require('./tu-kiem.cjs');
    taiXong.then(() => chayTuKiem({ ...dv, thuMuc: path.resolve(thuMucTuKiem) }))
      .then((dat) => { nhatKy.tin('tự kiểm xong', dat ? 'đạt' : 'KHÔNG đạt'); app.exit(dat ? 0 : 1); })
      .catch((e) => { nhatKy.loi('tự kiểm lỗi', e); ghiLoiKhoiDong(e); app.exit(2); });
  }
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => { if (cuaSo) { if (cuaSo.isMinimized()) cuaSo.restore(); cuaSo.focus(); } });
  app.on('window-all-closed', () => app.quit());
  app.on('web-contents-created', (_e, wc) => { wc.on('will-attach-webview', (suKien) => suKien.preventDefault()); });
  app.whenReady().then(dungUngDung).catch((e) => { ghiLoiKhoiDong(e); app.exit(3); });
}
