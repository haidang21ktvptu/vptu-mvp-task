// Điểm vào của bộ cài (tiến trình chính của Electron): dựng cửa sổ, các dịch vụ và cầu nối với màn hình.
// Tham số dòng lệnh:
//   --tu-kiem=<thư mục>  chế độ tự kiểm cho CI: chạy các phép thử không cần người bấm, ghi bao-cao.json và ảnh chụp vào thư mục rồi thoát
//                         (mã thoát 0 = đạt). Dữ liệu của lượt tự kiểm nằm riêng trong thư mục đó, không đụng dữ liệu thật của bộ cài.
'use strict';
const path = require('node:path');
const electron = require('electron');
const { taoNhatKy } = require('./nhat-ky.cjs');
const { taoLuuTru } = require('./luu-tru.cjs');
const { taoCongCu } = require('./cong-cu.cjs');
const { taoKhung } = require('./khung-nen-tang.cjs');
const { taoUyQuyenSupabase } = require('./uy-quyen-supabase.cjs');
const { taoCloudflare } = require('./cloudflare.cjs');
const { taoTienTrinh } = require('./tien-trinh.cjs');
const { dangKyIpc } = require('./ipc.cjs');
const { taoKhach } = require('../chung/supabase-api.cjs');
const { taoKhachCapPhep } = require('../chung/cap-phep.cjs');

const { app, BrowserWindow, safeStorage, net } = electron;
const TEN_UNG_DUNG = 'BoCai-HTQTNV';
const thuMucTuKiem = (process.argv.find((a) => a.startsWith('--tu-kiem=')) || '').slice('--tu-kiem='.length) || null;

app.setName(TEN_UNG_DUNG);
if (thuMucTuKiem) app.setPath('userData', path.join(path.resolve(thuMucTuKiem), 'du-lieu'));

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
  const uyQuyen = taoUyQuyenSupabase({ khung, capPhep, luuTru, nhatKy, bao });
  const supabase = taoKhach({ fetch: goi, layMa: uyQuyen.layMa });
  const cloudflare = taoCloudflare({ congCu, khung, luuTru, nhatKy, bao });
  const tienTrinh = taoTienTrinh({ supabase, cloudflare, luuTru, nhatKy, thuMucTaiNguyen: path.join(goc, 'tai-nguyen'), thuMucLamViec: congCu.thuMucLamViec, fetch: goi });
  const dv = { electron, cuaSo, luuTru, nhatKy, congCu, capPhep, khung, uyQuyen, supabase, cloudflare, tienTrinh, thuMucDuLieu, fetch: goi, bao };
  dangKyIpc(dv);

  cuaSo.on('closed', () => { cloudflare.dungCapQuyen(); cuaSo = null; });
  const taiXong = cuaSo.loadFile(path.join(__dirname, '..', 'giao-dien', 'trang.html'));

  if (thuMucTuKiem) {
    const { chayTuKiem } = require('./tu-kiem.cjs');
    taiXong.then(() => chayTuKiem({ ...dv, thuMuc: path.resolve(thuMucTuKiem) }))
      .then((dat) => { nhatKy.tin('tự kiểm xong', dat ? 'đạt' : 'KHÔNG đạt'); app.exit(dat ? 0 : 1); })
      .catch((e) => { nhatKy.loi('tự kiểm lỗi', e); app.exit(2); });
  }
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => { if (cuaSo) { if (cuaSo.isMinimized()) cuaSo.restore(); cuaSo.focus(); } });
  app.on('window-all-closed', () => app.quit());
  app.on('web-contents-created', (_e, wc) => { wc.on('will-attach-webview', (suKien) => suKien.preventDefault()); });
  app.whenReady().then(dungUngDung).catch((e) => { console.error(e); app.exit(3); });
}
