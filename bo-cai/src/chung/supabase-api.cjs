// Khách gọi Management API của Supabase (https://api.supabase.com) bằng mã uỷ quyền của chính đơn vị. Thuần logic: fetch và hàm lấy mã được
// truyền vào, nên chạy được trong unit test với fetch giả. Mọi câu báo lỗi trả ra là tiếng Việt để hiện thẳng cho người cài.
'use strict';
const { randomBytes } = require('node:crypto');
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

// Thân yêu cầu nhiều phần (multipart/form-data) dựng tay: [{ ten, tenTep?, loai?, noiDung }] → { than: Buffer, loaiNoiDung }.
function nhieuPhan(truong, bien = `----bo-cai-${randomBytes(12).toString('hex')}`) {
  const phan = [];
  for (const t of truong) {
    if (t.tenTep && !/^[\w./-]+$/.test(t.tenTep)) throw new Error(`Tên tệp không hợp lệ: ${t.tenTep}`);
    phan.push(Buffer.from(`--${bien}\r\nContent-Disposition: form-data; name="${t.ten}"${t.tenTep ? `; filename="${t.tenTep}"` : ''}\r\n${t.loai ? `Content-Type: ${t.loai}\r\n` : ''}\r\n`));
    phan.push(Buffer.isBuffer(t.noiDung) ? t.noiDung : Buffer.from(String(t.noiDung), 'utf8'));
    phan.push(Buffer.from('\r\n'));
  }
  phan.push(Buffer.from(`--${bien}--\r\n`));
  return { than: Buffer.concat(phan), loaiNoiDung: `multipart/form-data; boundary=${bien}` };
}

const KHOA_KIEU_MOI = /^sb_publishable_[A-Za-z0-9_-]{8,}$/;
const KHOA_KIEU_CU = /^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
// Chọn khoá CÔNG KHAI trong danh sách khoá của dự án: khoá kiểu cũ "anon" nếu dự án còn (giống hệ thống gốc), không thì khoá publishable kiểu mới.
// Không bao giờ trả khoá dịch vụ (service_role / secret).
function chonKhoaCongKhai(ds) {
  const d = Array.isArray(ds) ? ds : [];
  const cu = d.find((k) => k?.name === 'anon' && KHOA_KIEU_CU.test(String(k.api_key || '')));
  if (cu) return cu.api_key;
  const moi = d.find((k) => (k?.type === 'publishable' || KHOA_KIEU_MOI.test(String(k?.api_key || ''))) && KHOA_KIEU_MOI.test(String(k.api_key || '')));
  return moi ? moi.api_key : null;
}

// taoKhach({ fetch, layMa, cho, bayGio }) — layMa: () => Promise<string> trả mã truy cập còn hạn; cho: (ms) => Promise (thay được trong test).
function taoKhach({ fetch: goi = globalThis.fetch, layMa, cho = (ms) => new Promise((r) => setTimeout(r, ms)), bayGio = () => Date.now() }) {
  // than: đối tượng (gửi JSON) hoặc { than: Buffer, loaiNoiDung } (gửi nguyên — nhiều phần).
  async function yeuCau(phuongThuc, duong, than, { hetGioMs = THOI_GIAN.mangMs * 2 } = {}) {
    const nguyen = than && Buffer.isBuffer(than.than);
    let tl;
    try {
      tl = await goi(`${SUPABASE.api}${duong}`, {
        method: phuongThuc,
        headers: { Authorization: `Bearer ${await layMa()}`, Accept: 'application/json', ...(than ? { 'Content-Type': nguyen ? than.loaiNoiDung : 'application/json' } : {}) },
        body: than ? (nguyen ? than.than : JSON.stringify(than)) : undefined,
        signal: AbortSignal.timeout(hetGioMs),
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

  // Supabase giới hạn 120 lời gọi mỗi phút: các lời gọi chạy lệnh cách nhau ít nhất 0,55 giây; bị báo quá nhiều (429) thì chờ rồi gọi lại.
  let lanCuoi = 0;
  async function coGianCach(lam) {
    for (let lan = 1; ; lan++) {
      const con = THOI_GIAN.gianCachMs - (bayGio() - lanCuoi);
      if (con > 0) await cho(con);
      lanCuoi = bayGio();
      try { return await lam(); } catch (e) {
        if (!(e instanceof LoiSupabase) || e.ma !== 429 || lan >= 5) throw e;
        await cho(THOI_GIAN.cho429Ms * lan);
      }
    }
  }

  const maToChuc = (o) => o?.slug || o?.id;
  const maDuAn = (p) => p?.ref || p?.id;

  const duAn = (ref) => `/v1/projects/${encodeURIComponent(ref)}`;

  return {
    // Chạy một câu lệnh (có thể gồm nhiều lệnh, cùng một giao dịch) trên cơ sở dữ liệu của dự án → mảng dòng của lệnh cuối.
    chaySql: (ref, sql) => coGianCach(async () => (await yeuCau('POST', `${duAn(ref)}/database/query`, { query: sql }, { hetGioMs: THOI_GIAN.sqlMs })) || []),

    // Khoá công khai của dự án (đặt vào giao diện). Danh sách trả về có cả khoá dịch vụ: chỉ lấy khoá công khai, phần còn lại bỏ ngay.
    async khoaCongKhai(ref) {
      const khoa = chonKhoaCongKhai(await yeuCau('GET', `${duAn(ref)}/api-keys`)) || chonKhoaCongKhai(await yeuCau('GET', `${duAn(ref)}/api-keys?reveal=true`));
      if (!khoa) throw new LoiSupabase('Chưa lấy được khoá công khai của dự án Supabase. Chờ một phút rồi bấm chạy lại.', { goc: 'api-keys không có khoá anon / publishable' });
      return khoa;
    },

    // Cấu hình đăng nhập: KHÔNG cho tự đăng ký (tài khoản do quản trị tạo), địa chỉ trang của đơn vị. Chính sách mật khẩu đặt riêng — lỗi thì bỏ qua.
    async datCauHinhDangNhap(ref, { diaChi }) {
      await yeuCau('PATCH', `${duAn(ref)}/config/auth`, { site_url: diaChi, uri_allow_list: diaChi, disable_signup: true });
      try {
        await yeuCau('PATCH', `${duAn(ref)}/config/auth`, { password_min_length: 8, password_required_characters: 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ:0123456789' });
        return { matKhau: true };
      } catch (e) {
        if (e?.loai === 'mang' || e?.loai === 'quyen') throw e;
        return { matKhau: false, goc: e?.goc || String(e?.message || e) };
      }
    },

    // Triển khai một Edge Function từ mã nguồn (Supabase đóng gói ở máy chủ). tep: [{ ten: 'index.ts', noiDung: Buffer }]; tự kiểm người gọi trong mã.
    async trienKhaiHam(ref, { ten, tep, diemVao = 'index.ts' }) {
      if (!tep.some((t) => t.ten === diemVao)) throw new Error(`Hàm ${ten} thiếu tệp ${diemVao}.`);
      const than = nhieuPhan([{ ten: 'metadata', loai: 'application/json', noiDung: JSON.stringify({ entrypoint_path: diemVao, name: ten, verify_jwt: false }) },
        ...tep.map((t) => ({ ten: 'file', tenTep: t.ten, loai: 'application/octet-stream', noiDung: t.noiDung }))]);
      const k = await coGianCach(() => yeuCau('POST', `${duAn(ref)}/functions/deploy?slug=${encodeURIComponent(ten)}`, than, { hetGioMs: THOI_GIAN.hamMs }));
      return { ten: k?.slug || ten, phienBan: k?.version ?? null, trangThai: k?.status || null };
    },

    // Dự án bị Supabase tạm dừng (không dùng 7 ngày ở gói miễn phí): yêu cầu chạy lại.
    khoiPhuc: (ref) => yeuCau('POST', `${duAn(ref)}/restore`),

    dsToChuc: async () => (await yeuCau('GET', '/v1/organizations') || []).map((o) => ({ ma: maToChuc(o), ten: o.name })),
    taoToChuc: async (ten) => { const o = await yeuCau('POST', '/v1/organizations', { name: ten }); return { ma: maToChuc(o), ten: o.name }; },
    dsDuAn: async () => (await yeuCau('GET', '/v1/projects') || []).map((p) => ({ ma: maDuAn(p), ten: p.name, toChuc: p.organization_slug || p.organization_id, trangThai: p.status, vung: p.region })),
    duAn: async (ref) => { const p = await yeuCau('GET', duAn(ref)); return { ma: maDuAn(p), ten: p.name, trangThai: p.status, vung: p.region }; },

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
    async choSanSang(ref, { baoTienDo = () => {}, toiDaMs = THOI_GIAN.choDuAnMs, moiMs = THOI_GIAN.hoiDuAnMs, bayGio: dongHo = bayGio } = {}) {
      const batDau = dongHo();
      let daKhoiPhuc = false;
      for (;;) {
        const p = await this.duAn(ref);
        baoTienDo(p.trangThai, Math.round((dongHo() - batDau) / 1000));
        if (p.trangThai === 'ACTIVE_HEALTHY') return p;
        if (p.trangThai === 'INACTIVE' && !daKhoiPhuc) {   // dự án đang bị tạm dừng: yêu cầu Supabase chạy lại một lần rồi chờ tiếp
          daKhoiPhuc = true;
          try { await this.khoiPhuc(ref); } catch (e) {
            throw new LoiSupabase('Dự án Supabase đang bị tạm dừng và bộ cài chưa yêu cầu chạy lại được. Hãy mở trang Supabase, bấm "Restore project", chờ vài phút rồi bấm chạy lại.', { goc: String(e?.goc || e?.message || e) });
          }
        }
        if (/FAILED|REMOVED|INACTIVE_ERROR/i.test(String(p.trangThai)) && p.trangThai !== 'INACTIVE') {
          throw new LoiSupabase(`Supabase báo dự án ở trạng thái ${p.trangThai}. Hãy bấm chạy lại.`, { goc: p.trangThai });
        }
        if (dongHo() - batDau > toiDaMs) throw new LoiSupabase('Dự án Supabase chưa sẵn sàng sau thời gian chờ. Bấm chạy lại để tiếp tục chờ.', { goc: p.trangThai, loai: 'mang' });
        await cho(moiMs);
      }
    },
  };
}

module.exports = { taoKhach, LoiSupabase, dienGiai, nhieuPhan, chonKhoaCongKhai };
