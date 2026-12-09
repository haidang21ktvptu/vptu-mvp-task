// Cổng nhận địa chỉ chuyển về trên CHÍNH máy này (http://localhost:<cổng>/<đường>), dùng khi trang cấp quyền của Supabase được mở bằng trình
// duyệt của máy thay vì khung nhúng (nền tảng không chạy được trong khung). Chỉ nghe ở địa chỉ nội bộ (127.0.0.1 và ::1), chỉ trong lúc chờ
// người dùng bấm đồng ý, đóng ngay khi xong. Cách làm theo RFC 8252 (ứng dụng trên máy nhận mã cấp quyền qua cổng nội bộ).
'use strict';
const httpGoc = require('node:http');

const thoat = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const trang = ({ ok, thongBao }) => `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Bộ cài Hệ thống quản trị nhiệm vụ</title></head>
<body style="font:17px/1.6 system-ui,'Segoe UI',sans-serif;color:#14243B;background:#E9EEF5;margin:0;padding:48px">
<div style="max-width:560px;margin:0 auto;padding:28px 32px;background:#fff;border:1px solid #D8E1EC;border-top:4px solid ${ok ? '#1F7A4D' : '#C92A1E'};border-radius:12px">
<h1 style="margin:0 0 8px;font-size:22px">${ok ? 'Đã cấp quyền xong' : 'Chưa cấp quyền được'}</h1>
<p style="margin:0">${thoat(thongBao || (ok ? 'Đồng chí đóng thẻ này và quay lại cửa sổ bộ cài.' : 'Đồng chí quay lại cửa sổ bộ cài và thử lại.'))}</p></div></body></html>`;

function taoCongChuyenVe({ http = httpGoc, nhatKy } = {}) {
  let mayChu = [];
  let henDong = null;

  function dong() {
    clearTimeout(henDong);
    for (const s of mayChu) { try { s.close(); s.closeAllConnections?.(); } catch { /* đã đóng */ } }
    mayChu = [];
  }

  // Mở cổng của diaChiChuyenVe. Mỗi yêu cầu tới đúng đường dẫn được đưa cho xuLy(địa chỉ đầy đủ) → { ok, thongBao } để hiện trên trình duyệt.
  async function mo(diaChiChuyenVe, xuLy, { toiDaMs = 15 * 60 * 1000 } = {}) {
    dong();
    const u = new URL(diaChiChuyenVe);
    const cong = Number(u.port);
    const nhan = async (req, res) => {
      let duong;
      try { duong = new URL(req.url, u.origin); } catch { res.writeHead(400).end(); return; }
      if (req.method !== 'GET' || duong.pathname !== u.pathname) { res.writeHead(404).end(); return; }
      let kq;
      try { kq = (await xuLy(duong.toString())) || { ok: true }; } catch (e) { kq = { ok: false, thongBao: e?.message || String(e) }; }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(trang(kq));
    };
    const nghe = (may) => new Promise((tra) => {
      const s = http.createServer(nhan);
      s.once('error', (e) => tra(e));
      s.listen(cong, may, () => { mayChu.push(s); tra(null); });
    });
    const loi = [await nghe('127.0.0.1'), await nghe('::1')];
    if (!mayChu.length) {
      nhatKy?.loi('không mở được cổng chuyển về', cong, loi[0]);
      throw new Error(`Không mở được cổng ${cong} trên máy này (có chương trình khác đang dùng). Hãy đóng bộ cài, mở lại rồi thử lần nữa.`);
    }
    henDong = setTimeout(dong, toiDaMs);
    henDong.unref?.();
    nhatKy?.tin('đã mở cổng chuyển về', cong);
  }

  return { mo, dong, dangMo: () => mayChu.length > 0 };
}

module.exports = { taoCongChuyenVe };
