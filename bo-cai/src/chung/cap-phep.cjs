// Khách gọi Edge Function bo-cai-uy-quyen của hệ thống gốc: kiểm tra mã kích hoạt, lấy mã khách của ứng dụng uỷ quyền, đổi mã cấp quyền
// lấy mã truy cập Supabase (khoá bí mật của ứng dụng uỷ quyền chỉ nằm ở hàm, không nằm trong bộ cài). Thuần logic, fetch truyền vào.
'use strict';
const { HAM_CAP_PHEP, THOI_GIAN } = require('./cau-hinh.cjs');

class LoiCapPhep extends Error {
  constructor(thongBao, { ma = 0, loai = 'khac', goc = '' } = {}) { super(thongBao); this.name = 'LoiCapPhep'; this.ma = ma; this.loai = loai; this.goc = goc; }
}

const CAU = {
  'ma-khong-hop-le': 'Mã kích hoạt không đúng hoặc đã bị khoá. Hãy kiểm tra lại mã được cấp.',
  'chua-cau-hinh': 'Hệ thống cấp phép chưa được cấu hình xong. Hãy báo cho đơn vị cung cấp bộ cài.',
  'doi-ma-that-bai': 'Supabase không chấp nhận lần cấp quyền này. Hãy bấm "Mở trang cấp quyền" lại.',
  'thieu-tham-so': 'Bộ cài gửi thiếu thông tin tới hệ thống cấp phép.',
};

function taoKhachCapPhep({ fetch: goi = globalThis.fetch, diaChi = HAM_CAP_PHEP } = {}) {
  async function gui(than) {
    let tl;
    try {
      tl = await goi(diaChi, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(than), signal: AbortSignal.timeout(THOI_GIAN.mangMs * 2) });
    } catch (e) {
      throw new LoiCapPhep('Không kết nối được tới hệ thống cấp phép. Hãy kiểm tra mạng rồi thử lại.', { loai: 'mang', ma: 0, goc: String(e?.message || e) });
    }
    let dl = null;
    try { dl = await tl.json(); } catch { /* không phải JSON */ }
    if (!tl.ok || !dl?.ok) {
      const maLoi = dl?.loi || '';
      throw new LoiCapPhep(CAU[maLoi] || `Hệ thống cấp phép báo lỗi (mã ${tl.status}).`, { ma: tl.status, loai: maLoi === 'ma-khong-hop-le' ? 'ma' : tl.status >= 500 ? 'mang' : 'khac' });
    }
    return dl;
  }

  return {
    // { clientId, chuyenVe } — cũng là phép kiểm tra mã kích hoạt ở bước "Kiểm tra trước".
    async cauHinh(ma) { const d = await gui({ hanh_dong: 'cau-hinh', ma }); return { clientId: d.client_id, chuyenVe: d.redirect_uri }; },
    // Đổi mã cấp quyền → { maTruyCap, maLamMoi, hetHan } (hetHan: mốc thời gian tính bằng mili giây).
    async doiMa({ ma, maCapQuyen, maXacMinh, chuyenVe, bayGio = Date.now() }) {
      const d = await gui({ hanh_dong: 'doi-ma', ma, code: maCapQuyen, code_verifier: maXacMinh, redirect_uri: chuyenVe });
      return { maTruyCap: d.access_token, maLamMoi: d.refresh_token || null, hetHan: bayGio + Math.max(60, Number(d.expires_in) || 3600) * 1000 };
    },
    async lamMoi({ ma, maLamMoi, bayGio = Date.now() }) {
      const d = await gui({ hanh_dong: 'lam-moi', ma, refresh_token: maLamMoi });
      return { maTruyCap: d.access_token, maLamMoi: d.refresh_token || maLamMoi, hetHan: bayGio + Math.max(60, Number(d.expires_in) || 3600) * 1000 };
    },
  };
}

module.exports = { taoKhachCapPhep, LoiCapPhep };
