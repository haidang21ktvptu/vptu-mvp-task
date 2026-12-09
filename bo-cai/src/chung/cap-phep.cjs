// Khách gọi Edge Function bo-cai-uy-quyen của hệ thống gốc (docs/BO-CAI.md mục 10): kiểm mã kích hoạt, kích hoạt (gắn mã với lần cài này), lấy mã khách
// của ứng dụng uỷ quyền, đổi mã cấp quyền lấy mã truy cập Supabase (khoá bí mật của ứng dụng uỷ quyền chỉ nằm ở hàm, không nằm trong bộ cài).
// Có hai máy chủ giấy phép được phép (hệ thống thật, hệ thống thử — src/chung/cho-giu.cjs): kiemMa hỏi lần lượt, máy chủ nào nhận mã thì các lời gọi
// sau dùng máy chủ đó (ghi nhớ qua luuDiaChi). Thuần logic, fetch truyền vào — có unit test.
'use strict';
const { THOI_GIAN } = require('./cau-hinh.cjs');
const { MAY_CHU_GIAY_PHEP } = require('./cho-giu.cjs');

class LoiCapPhep extends Error {
  constructor(thongBao, { ma = 0, loai = 'khac', goc = '', lyDo = '' } = {}) { super(thongBao); this.name = 'LoiCapPhep'; this.ma = ma; this.loai = loai; this.goc = goc; this.lyDo = lyDo; }
}

const CAU = {
  'ma-khong-hop-le': 'Mã kích hoạt không đúng. Hãy kiểm tra lại mã được cấp.',
  'da-kich-hoat': 'Mã kích hoạt này đã dùng cho một lần cài khác. Muốn cài lại, hãy đề nghị đơn vị cung cấp bộ cài cho phép cài lại.',
  'chua-cau-hinh': 'Hệ thống cấp phép chưa được cấu hình xong. Hãy báo cho đơn vị cung cấp bộ cài.',
  'doi-ma-that-bai': 'Supabase không chấp nhận lần cấp quyền này. Hãy bấm "Mở trang cấp quyền" lại.',
  'thieu-tham-so': 'Bộ cài gửi thiếu thông tin tới hệ thống cấp phép.',
  'qua-nhieu': 'Đã thử quá nhiều lần. Chờ một phút rồi thử lại.',
};
const CAU_LY_DO = {
  khoa: 'Mã kích hoạt đang bị khoá. Hãy liên hệ đơn vị cung cấp bộ cài.',
  'het-han': 'Mã kích hoạt đã hết hạn. Hãy liên hệ đơn vị cung cấp bộ cài để được gia hạn.',
};

// taoKhachCapPhep({ fetch, dsDiaChi, layDiaChi, luuDiaChi }) — layDiaChi(): máy chủ đã chọn ở lần trước (hoặc null); luuDiaChi(url): ghi nhớ.
function taoKhachCapPhep({ fetch: goi = globalThis.fetch, dsDiaChi = MAY_CHU_GIAY_PHEP, layDiaChi = () => null, luuDiaChi = () => {} } = {}) {
  const dangDung = () => { const d = layDiaChi(); return d && dsDiaChi.includes(d) ? d : dsDiaChi[0]; };

  async function gui(than, diaChi = dangDung()) {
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
      const lyDo = dl?.ly_do || '';
      throw new LoiCapPhep((maLoi === 'ma-khong-hop-le' && CAU_LY_DO[lyDo]) || CAU[maLoi] || `Hệ thống cấp phép báo lỗi (mã ${tl.status}).`,
        { ma: tl.status, lyDo, loai: maLoi === 'ma-khong-hop-le' || maLoi === 'da-kich-hoat' ? 'ma' : tl.status >= 500 || tl.status === 404 || tl.status === 429 ? 'mang' : 'khac' });
    }
    return dl;
  }

  return {
    diaChi: dangDung,

    // Kiểm mã trước khi cài. Hỏi lần lượt các máy chủ: máy chủ không biết mã (hoặc không tới được) thì hỏi máy chủ kế; máy chủ biết mã nhưng mã bị
    // khoá / hết hạn thì dừng và báo đúng lý do. Trả { tenDonVi, hetHan, daKichHoat, diaChi } và ghi nhớ máy chủ.
    async kiemMa(ma) {
      let loiMang = null; let loiMa = null;
      for (const diaChi of dsDiaChi) {
        try {
          const d = await gui({ hanh_dong: 'kiem-ma', ma }, diaChi);
          luuDiaChi(diaChi);
          return { tenDonVi: d.ten_don_vi || '', hetHan: d.het_han || null, daKichHoat: d.da_kich_hoat === true, diaChi };
        } catch (e) {
          if (!(e instanceof LoiCapPhep)) throw e;
          if (e.loai === 'ma' && e.lyDo && e.lyDo !== 'khong-thay') throw e;   // mã có ở máy chủ này nhưng bị khoá / hết hạn
          if (e.loai === 'ma') loiMa = e; else loiMang = loiMang || e;
        }
      }
      // Mọi máy chủ đều không biết mã: mã không đúng. Có máy chủ không biết mã và có máy chủ chưa hỏi được: chưa kết luận được — nêu cả hai khả năng.
      if (loiMa && loiMang) {
        throw new LoiCapPhep('Chưa xác nhận được mã kích hoạt: một máy chủ cấp phép không nhận mã này, máy chủ còn lại chưa kết nối được. Hãy kiểm tra lại mã, kiểm tra mạng rồi thử lại.',
          { loai: 'mang', ma: loiMang.ma, goc: loiMang.goc });
      }
      throw loiMang || loiMa;
    },

    // Gắn mã với lần cài này. maCaiDat: mã cài đặt đã được cấp ở lần gọi trước (chạy lại, hoặc báo địa chỉ sau khi cài xong). Trả { maCaiDat, tenDonVi, hetHan }.
    async kichHoat({ ma, maCaiDat = null, thongTin = {} }) {
      const d = await gui({ hanh_dong: 'kich-hoat', ma, ma_cai_dat: maCaiDat, thong_tin: thongTin });
      if (!/^[0-9a-f-]{36}$/i.test(String(d.ma_cai_dat || ''))) throw new LoiCapPhep('Hệ thống cấp phép trả lời không đúng dạng. Hãy thử lại.', { loai: 'mang' });
      return { maCaiDat: d.ma_cai_dat, tenDonVi: d.ten_don_vi || '', hetHan: d.het_han || null };
    },

    // { clientId, chuyenVe } — mã khách của ứng dụng uỷ quyền Supabase (cần mã kích hoạt còn hiệu lực).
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
