// Khách gọi Management API của Supabase (https://api.supabase.com) bằng mã uỷ quyền của chính đơn vị. Thuần logic: fetch và hàm lấy mã được
// truyền vào, nên chạy được trong unit test với fetch giả. Mọi câu báo lỗi trả ra là tiếng Việt để hiện thẳng cho người cài.
'use strict';
const { SUPABASE, THOI_GIAN } = require('./cau-hinh.cjs');

class LoiSupabase extends Error {
  constructor(thongBao, { ma = 0, goc = '', loai = 'khac' } = {}) {
    super(thongBao);
    this.name = 'LoiSupabase';
    this.ma = ma;         // mã HTTP
    this.goc = goc;       // câu báo gốc của Supabase (đã ngắn gọn), ghi nhật ký
    this.loai = loai;     // 'quyen' | 'han-muc' | 'mang' | 'khac'
  }
}

function dienGiai(ma, goc) {
  const g = String(goc || '');
  if (ma === 401) return new LoiSupabase('Quyền truy cập Supabase đã hết hạn hoặc bị thu hồi. Hãy quay lại bước Tài khoản Supabase và bấm "Mở trang cấp quyền".', { ma, goc: g, loai: 'quyen' });
  if (/free[\s\S]*(limit|maximum)|(limit|maximum)[\s\S]*free/i.test(g)) {   // câu của Supabase khi hết suất dự án miễn phí (có cả "free" và "limit"/"maximum")
    return new LoiSupabase('Tài khoản Supabase này đã dùng hết số dự án miễn phí (tối đa 2). Hãy dùng một tài khoản khác hoặc tạm dừng một dự án cũ.', { ma, goc: g, loai: 'han-muc' });
  }
  if (ma === 403) return new LoiSupabase('Tài khoản Supabase không cho phép thao tác này. Hãy quay lại bước Tài khoản Supabase và bấm "Mở trang cấp quyền".', { ma, goc: g, loai: 'quyen' });
  if (ma === 429) return new LoiSupabase('Supabase đang giới hạn số lần gọi. Chờ một phút rồi bấm chạy lại.', { ma, goc: g, loai: 'mang' });
  if (ma >= 500) return new LoiSupabase('Máy chủ Supabase đang trục trặc. Chờ vài phút rồi bấm chạy lại.', { ma, goc: g, loai: 'mang' });
  return new LoiSupabase(`Supabase từ chối yêu cầu (mã ${ma}).`, { ma, goc: g });
}

// taoKhach({ fetch, layMa, cho }) — layMa: () => Promise<string> trả mã truy cập còn hạn; cho: (ms) => Promise (thay được trong test).
function taoKhach({ fetch: goi = globalThis.fetch, layMa, cho = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  async function yeuCau(phuongThuc, duong, than) {
    let tl;
    try {
      tl = await goi(`${SUPABASE.api}${duong}`, {
        method: phuongThuc,
        headers: { Authorization: `Bearer ${await layMa()}`, Accept: 'application/json', ...(than ? { 'Content-Type': 'application/json' } : {}) },
        body: than ? JSON.stringify(than) : undefined,
        signal: AbortSignal.timeout(THOI_GIAN.mangMs * 2),
      });
    } catch (e) {
      throw new LoiSupabase('Không kết nối được tới Supabase. Hãy kiểm tra mạng rồi bấm chạy lại.', { goc: String(e?.message || e), loai: 'mang' });
    }
    const chu = await tl.text();
    let dl = null;
    try { dl = chu ? JSON.parse(chu) : null; } catch { /* không phải JSON */ }
    if (!tl.ok) throw dienGiai(tl.status, dl?.message || dl?.error || chu.slice(0, 300));
    return dl;
  }

  const maToChuc = (o) => o?.slug || o?.id;
  const maDuAn = (p) => p?.ref || p?.id;

  return {
    dsToChuc: async () => (await yeuCau('GET', '/v1/organizations') || []).map((o) => ({ ma: maToChuc(o), ten: o.name })),
    taoToChuc: async (ten) => { const o = await yeuCau('POST', '/v1/organizations', { name: ten }); return { ma: maToChuc(o), ten: o.name }; },
    dsDuAn: async () => (await yeuCau('GET', '/v1/projects') || []).map((p) => ({ ma: maDuAn(p), ten: p.name, toChuc: p.organization_slug || p.organization_id, trangThai: p.status, vung: p.region })),
    duAn: async (ref) => { const p = await yeuCau('GET', `/v1/projects/${encodeURIComponent(ref)}`); return { ma: maDuAn(p), ten: p.name, trangThai: p.status, vung: p.region }; },

    // Tạo dự án ở vùng Singapore; vùng đó hết chỗ (400) thì để Supabase tự chọn trong châu Á - Thái Bình Dương.
    async taoDuAn({ ten, toChuc, matKhau }) {
      const than = (chon) => ({ name: ten, organization_slug: toChuc, db_pass: matKhau, region_selection: chon });
      let p;
      try {
        p = await yeuCau('POST', '/v1/projects', than({ type: 'specific', code: SUPABASE.vung }));
      } catch (e) {
        if (!(e instanceof LoiSupabase) || e.ma !== 400 || e.loai !== 'khac') throw e;
        p = await yeuCau('POST', '/v1/projects', than({ type: 'smartGroup', code: SUPABASE.nhomVung }));
      }
      return { ma: maDuAn(p), ten: p.name, trangThai: p.status, vung: p.region };
    },

    // Chờ dự án mới sẵn sàng (ACTIVE_HEALTHY). baoTienDo(trangThai, giayDaCho) gọi mỗi lần hỏi.
    async choSanSang(ref, { baoTienDo = () => {}, toiDaMs = THOI_GIAN.choDuAnMs, moiMs = THOI_GIAN.hoiDuAnMs, bayGio = () => Date.now() } = {}) {
      const batDau = bayGio();
      for (;;) {
        const p = await this.duAn(ref);
        baoTienDo(p.trangThai, Math.round((bayGio() - batDau) / 1000));
        if (p.trangThai === 'ACTIVE_HEALTHY') return p;
        if (/FAILED|REMOVED|INACTIVE_ERROR/i.test(String(p.trangThai)) && p.trangThai !== 'INACTIVE') {
          throw new LoiSupabase(`Supabase báo dự án ở trạng thái ${p.trangThai}. Hãy bấm chạy lại.`, { goc: p.trangThai });
        }
        if (bayGio() - batDau > toiDaMs) throw new LoiSupabase('Dự án Supabase chưa sẵn sàng sau thời gian chờ. Bấm chạy lại để tiếp tục chờ.', { goc: p.trangThai, loai: 'mang' });
        await cho(moiMs);
      }
    },
  };
}

module.exports = { taoKhach, LoiSupabase, dienGiai };
