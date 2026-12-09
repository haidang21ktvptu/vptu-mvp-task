// Khung nhúng trang của nền tảng (Supabase, Cloudflare) ngay trong cửa sổ bộ cài: một WebContentsView nằm đè lên vùng bên phải của màn hình
// hướng dẫn. Người dùng thao tác trên TRANG THẬT của nền tảng; bộ cài không đọc mật khẩu, không bấm thay nút đăng ký hay nút đồng ý
// (docs/BO-CAI.md mục "Giới hạn"). Phiên của khung nằm ở vùng lưu riêng (persist:nen-tang), tách khỏi cửa sổ chính của bộ cài.
'use strict';

const VUNG_LUU = 'persist:nen-tang';

// electron: { WebContentsView, session }; cuaSo: BrowserWindow; bao(kenh, duLieu): gửi sự kiện về màn hình hướng dẫn.
function taoKhung({ electron, cuaSo, nhatKy, bao }) {
  const { WebContentsView, session } = electron;
  const phien = session.fromPartition(VUNG_LUU);
  let khung = null;
  let vung = null;                 // { x, y, width, height } do màn hình hướng dẫn báo; null = ẩn
  const chanTheoTienTo = [];       // [{ tienTo, xuLy }] — các địa chỉ chuyển về bị chặn để lấy mã cấp quyền

  phien.setPermissionRequestHandler((_wc, _quyen, tra) => tra(false));   // trang nền tảng không cần máy ảnh, vị trí, thông báo…
  phien.on('will-download', (suKien) => suKien.preventDefault());         // không tải tệp nào về máy qua khung này
  // Không dùng bộ lọc địa chỉ của Electron (mẫu có số cổng dễ sai cú pháp): mọi yêu cầu đi qua, chỉ so tiền tố với danh sách đã đăng ký.
  phien.webRequest.onBeforeRequest((chiTiet, tra) => {
    const o = chanTheoTienTo.length ? chanTheoTienTo.find((c) => chiTiet.url.startsWith(c.tienTo)) : null;
    if (!o) { tra({}); return; }
    tra({ cancel: true });
    nhatKy.tin('khung: đã chặn địa chỉ chuyển về', o.tienTo);
    Promise.resolve().then(() => o.xuLy(chiTiet.url)).catch((e) => nhatKy.loi('xử lý chuyển về lỗi', e));
  });

  function tao() {
    if (khung && !khung.webContents.isDestroyed()) return khung;
    khung = new WebContentsView({ webPreferences: { session: phien, sandbox: true, contextIsolation: true, nodeIntegration: false, webviewTag: false } });
    const wc = khung.webContents;
    wc.setWindowOpenHandler(({ url }) => { if (/^https:\/\//i.test(url)) wc.loadURL(url).catch(() => {}); return { action: 'deny' }; });   // cửa sổ bật lên → mở ngay trong khung
    wc.on('did-navigate', (_e, url) => bao('khung', { loai: 'da-chuyen', url: rutGon(url) }));
    wc.on('did-navigate-in-page', (_e, url, chinh) => { if (chinh) bao('khung', { loai: 'da-chuyen', url: rutGon(url) }); });
    wc.on('did-start-loading', () => bao('khung', { loai: 'dang-tai' }));
    wc.on('did-stop-loading', () => bao('khung', { loai: 'tai-xong', url: rutGon(wc.getURL()), tieuDe: wc.getTitle() }));
    wc.on('did-fail-load', (_e, maLoi, moTa, url, chinh) => {
      if (!chinh || maLoi === -3) return;   // -3: bị huỷ (do chính bộ cài chặn địa chỉ chuyển về hoặc người dùng bấm sang trang khác)
      nhatKy.loi('khung: không tải được trang', maLoi, moTa, rutGon(url));
      bao('khung', { loai: 'loi-tai', maLoi, moTa, url: rutGon(url) });
    });
    wc.on('render-process-gone', (_e, chiTiet) => { nhatKy.loi('khung: tiến trình hiển thị dừng', chiTiet?.reason); bao('khung', { loai: 'loi-tai', maLoi: -1, moTa: 'Khung hiển thị dừng đột ngột.' }); });
    if (typeof khung.setBorderRadius === 'function') khung.setBorderRadius(11);   // khớp góc bo của vùng chứa trên màn hình hướng dẫn
    cuaSo.contentView.addChildView(khung);
    apVung();
    return khung;
  }

  // Bỏ phần tham số của địa chỉ khi báo về màn hình và ghi nhật ký (tham số có thể chứa mã cấp quyền).
  function rutGon(url) { try { const u = new URL(url); return `${u.origin}${u.pathname}`; } catch { return ''; } }

  function apVung() {
    if (!khung || khung.webContents.isDestroyed()) return;
    if (!vung || vung.width < 50 || vung.height < 50) { khung.setVisible(false); return; }
    khung.setBounds({ x: Math.round(vung.x), y: Math.round(vung.y), width: Math.round(vung.width), height: Math.round(vung.height) });
    khung.setVisible(true);
  }

  return {
    datVung(v) { vung = v && [v.x, v.y, v.width, v.height].every(Number.isFinite) ? { x: v.x, y: v.y, width: v.width, height: v.height } : null; apVung(); },
    async mo(url) { const k = tao(); nhatKy.tin('khung: mở', rutGon(url)); try { await k.webContents.loadURL(url); } catch (e) { if (!/ERR_ABORTED/.test(String(e?.message))) throw e; } },
    // Đăng ký chặn một địa chỉ chuyển về (http://localhost:<cổng>/<đường>): yêu cầu bị huỷ, địa chỉ đầy đủ đưa cho xuLy. Trả hàm gỡ đăng ký.
    chanChuyenVe(tienTo, xuLy) { const o = { tienTo, xuLy }; chanTheoTienTo.push(o); return () => { const i = chanTheoTienTo.indexOf(o); if (i >= 0) chanTheoTienTo.splice(i, 1); }; },
    // Điền sẵn địa chỉ thư vào ô thư của trang đang mở (chỉ ô thư, không bao giờ đụng ô mật khẩu). Không tìm thấy ô thì thôi.
    async dienThu(thu) {
      if (!khung || khung.webContents.isDestroyed()) return false;
      const ma = `(() => { const o = document.querySelector('input[type="email"], input[name="email"], input[autocomplete="email"], input[autocomplete="username"]');
        if (!o || o.value) return false; const dat = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; dat.call(o, ${JSON.stringify(String(thu))});
        o.dispatchEvent(new Event('input', { bubbles: true })); o.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`;
      try { return Boolean(await khung.webContents.executeJavaScript(ma, false)); } catch { return false; }
    },
    thongTin() { const wc = khung && !khung.webContents.isDestroyed() ? khung.webContents : null; return wc ? { url: rutGon(wc.getURL()), tieuDe: wc.getTitle(), dangTai: wc.isLoading() } : null; },
    async danhGia(ma) { if (!khung || khung.webContents.isDestroyed()) return null; try { return await khung.webContents.executeJavaScript(ma, false); } catch { return null; } },
    async chup() { if (!khung || khung.webContents.isDestroyed()) return null; try { return (await khung.webContents.capturePage()).toPNG(); } catch { return null; } },
    taiLai() { if (khung && !khung.webContents.isDestroyed()) khung.webContents.reload(); },
    dong() { if (khung) { try { cuaSo.contentView.removeChildView(khung); khung.webContents.close(); } catch { /* cửa sổ đã đóng */ } khung = null; } },
    xoaPhien: () => phien.clearStorageData(),
    rutGon,
  };
}

module.exports = { taoKhung, VUNG_LUU };
