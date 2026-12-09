// Edge Function bo-cai-uy-quyen (docs/BO-CAI.md; v3.40 — migration 0148): hàm CÔNG KHAI của hệ thống gốc cho bộ cài và cho hệ thống đã cài ở đơn vị khác.
//   POST { hanh_dong: 'kiem-ma', ma }                                     → { ok, ten_don_vi, het_han, da_kich_hoat }   bộ cài kiểm mã trước khi cài
//   POST { hanh_dong: 'cau-hinh', ma }                                    → { ok, client_id, redirect_uri }             mã khách của ứng dụng uỷ quyền Supabase
//   POST { hanh_dong: 'doi-ma', ma, code, code_verifier, redirect_uri }   → { ok, access_token, refresh_token, expires_in }
//   POST { hanh_dong: 'lam-moi', ma, refresh_token }                      → { ok, access_token, refresh_token, expires_in }
//   POST { hanh_dong: 'kich-hoat', ma, ma_cai_dat?, thong_tin? }          → { ok, ma_cai_dat, ten_don_vi, het_han }     gắn mã với một lần cài
//   POST { hanh_dong: 'kiem-tra', ma_cai_dat }                            → { ok, hieu_luc, ly_do?, het_han? }          hệ thống đã cài hỏi lại định kỳ
//   Lỗi: { ok: false, loi: 'ma-khong-hop-le' | 'da-kich-hoat' | 'chua-cau-hinh' | 'doi-ma-that-bai' | 'thieu-tham-so' | 'qua-nhieu', ly_do? }
// Mã kích hoạt nằm ở bảng giay_phep (Quản trị › Giấy phép); hàm đọc qua ba hàm gp_may_chu_* bằng quyền service_role, không đọc bảng nào khác.
// Việc đổi mã cấp quyền Supabase phải làm ở máy chủ vì Supabase đòi khoá bí mật của ứng dụng uỷ quyền — khoá chỉ nằm trong secrets của hàm:
//   BO_CAI_SUPABASE_CLIENT_ID, BO_CAI_SUPABASE_CLIENT_SECRET (chủ dự án tự đặt ở Edge Function Secrets; không bao giờ nằm trong mã nguồn).
// Hàm không lưu và không ghi nhật ký mã truy cập nào: mã truy cập của đơn vị đi thẳng về bộ cài trên máy của đơn vị.
// Deploy: supabase functions deploy bo-cai-uy-quyen --project-ref <ref> --no-verify-jwt.

const DIA_CHI_DOI_MA = 'https://api.supabase.com/v1/oauth/token';
const CHUYEN_VE = 'http://localhost:54621/uy-quyen-supabase';   // trùng bo-cai/src/chung/cau-hinh.cjs và khai báo của ứng dụng uỷ quyền
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Vat = Record<string, unknown>;
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const loi = (ma: string, status: number, them: Vat = {}) => json({ ok: false, loi: ma, ...them }, status);

// Giới hạn theo địa chỉ gọi (trong bộ nhớ của tiến trình): chặn dò mã thô. Lượt hỏi lại định kỳ của cả một cơ quan đi chung một địa chỉ nên trần lượt để rộng.
const GIOI_HAN = 300;           // lượt mỗi phút mỗi địa chỉ
const SAI_MA_TOI_DA = 8;        // lượt sai mã mỗi phút mỗi địa chỉ
const dem = new Map<string, { moc: number; luot: number; sai: number }>();
function ghiLuot(diaChi: string): { luot: number; sai: number; moc: number } {
  const bayGio = Date.now();
  let o = dem.get(diaChi);
  if (!o || bayGio - o.moc > 60_000) { o = { moc: bayGio, luot: 0, sai: 0 }; dem.set(diaChi, o); }
  o.luot += 1;
  if (dem.size > 5000) for (const [k, v] of dem) if (bayGio - v.moc > 60_000) dem.delete(k);
  return o;
}

// Gọi một hàm gp_may_chu_* của cơ sở dữ liệu bằng quyền service_role. null = không gọi được (chưa có migration 0148, thiếu cấu hình, lỗi mạng).
async function goiHam(ten: string, thamSo: Vat): Promise<Vat | null> {
  const goc = Deno.env.get('SUPABASE_URL') || '';
  const khoa = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!goc || !khoa) return null;
  try {
    const tl = await fetch(`${goc}/rest/v1/rpc/${ten}`, {
      method: 'POST', headers: { apikey: khoa, Authorization: `Bearer ${khoa}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(thamSo), signal: AbortSignal.timeout(10_000),
    });
    if (!tl.ok) return null;
    const d = await tl.json();
    return d && typeof d === 'object' ? d as Vat : null;
  } catch {
    return null;
  }
}

const chuNgan = (v: unknown, toiDa: number): string | undefined => (typeof v === 'string' && v.trim() ? v.trim().slice(0, toiDa) : undefined);
// Chỉ nhận vài mục chữ ngắn về lần cài (để quản trị hệ thống gốc biết mã đang dùng ở đâu).
function thongTinCai(v: unknown): Vat {
  const t = (v && typeof v === 'object' ? v : {}) as Vat;
  const kq: Vat = {};
  for (const [k, toiDa] of [['ten_don_vi', 120], ['dia_chi', 200], ['phien_ban', 40], ['du_an', 40]] as const) {
    const c = chuNgan(t[k], toiDa);
    if (c) kq[k] = c;
  }
  return kq;
}

async function doiMa(thamSo: Record<string, string>, clientId: string, clientSecret: string): Promise<Response> {
  let tl: Response;
  try {
    tl = await fetch(DIA_CHI_DOI_MA, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json', Authorization: `Basic ${btoa(`${clientId}:${clientSecret}`)}` },
      body: new URLSearchParams(thamSo).toString(),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    return loi('doi-ma-that-bai', 502);
  }
  const d = await tl.json().catch(() => null);
  if (!tl.ok || !d?.access_token) return loi('doi-ma-that-bai', tl.status >= 500 ? 502 : 400);
  return json({ ok: true, access_token: d.access_token, refresh_token: d.refresh_token ?? null, expires_in: d.expires_in ?? 3600 });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return loi('thieu-tham-so', 405);
  const diaChi = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'khong-ro';
  const luot = ghiLuot(diaChi);
  if (luot.luot > GIOI_HAN || luot.sai > SAI_MA_TOI_DA) return loi('qua-nhieu', 429);

  const than = await req.json().catch(() => null) as Vat | null;
  const viec = than && typeof than.hanh_dong === 'string' ? than.hanh_dong : '';
  if (!than || !viec) return loi('thieu-tham-so', 400);

  // Hệ thống đã cài hỏi lại: chỉ cần mã cài đặt, không gửi mã kích hoạt.
  if (viec === 'kiem-tra') {
    const maCai = typeof than.ma_cai_dat === 'string' && UUID.test(than.ma_cai_dat) ? than.ma_cai_dat : null;
    if (!maCai) return loi('thieu-tham-so', 400);
    const k = await goiHam('gp_may_chu_kiem_tra', { p_ma_cai_dat: maCai });
    if (!k) return loi('chua-cau-hinh', 503);
    return json({ ok: true, hieu_luc: k.hieu_luc === true, ly_do: k.ly_do ?? null, het_han: k.het_han ?? null });
  }

  // Mọi việc còn lại cần mã kích hoạt còn hiệu lực.
  const ma = typeof than.ma === 'string' ? than.ma.trim() : '';
  if (ma.length < 8 || ma.length > 64) { luot.sai += 1; return loi('ma-khong-hop-le', 403, { ly_do: 'khong-thay' }); }

  if (viec === 'kich-hoat') {
    const maCai = typeof than.ma_cai_dat === 'string' && UUID.test(than.ma_cai_dat) ? than.ma_cai_dat : null;
    const k = await goiHam('gp_may_chu_kich_hoat', { p_ma: ma, p_ma_cai_dat: maCai, p_thong_tin: thongTinCai(than.thong_tin) });
    if (!k) return loi('chua-cau-hinh', 503);
    if (k.ok !== true) {
      if (k.ly_do === 'da-kich-hoat') return loi('da-kich-hoat', 409);
      luot.sai += 1;
      return loi('ma-khong-hop-le', 403, { ly_do: k.ly_do ?? 'khong-thay' });
    }
    return json({ ok: true, ma_cai_dat: k.ma_cai_dat, ten_don_vi: k.ten_don_vi ?? null, het_han: k.het_han ?? null });
  }

  const gp = await goiHam('gp_may_chu_kiem_ma', { p_ma: ma });
  if (!gp) return loi('chua-cau-hinh', 503);
  if (gp.hop_le !== true) { luot.sai += 1; return loi('ma-khong-hop-le', 403, { ly_do: gp.ly_do ?? 'khong-thay' }); }
  if (viec === 'kiem-ma') return json({ ok: true, ten_don_vi: gp.ten_don_vi ?? null, het_han: gp.het_han ?? null, da_kich_hoat: gp.da_kich_hoat === true });

  const clientId = Deno.env.get('BO_CAI_SUPABASE_CLIENT_ID') || '';
  const clientSecret = Deno.env.get('BO_CAI_SUPABASE_CLIENT_SECRET') || '';
  if (!clientId || !clientSecret) return loi('chua-cau-hinh', 503);

  if (viec === 'cau-hinh') return json({ ok: true, client_id: clientId, redirect_uri: CHUYEN_VE });
  if (viec === 'doi-ma') {
    const { code, code_verifier: xacMinh, redirect_uri: chuyenVe } = than;
    if (typeof code !== 'string' || typeof xacMinh !== 'string' || chuyenVe !== CHUYEN_VE || code.length > 2000 || xacMinh.length > 200) return loi('thieu-tham-so', 400);
    return doiMa({ grant_type: 'authorization_code', code, redirect_uri: CHUYEN_VE, code_verifier: xacMinh }, clientId, clientSecret);
  }
  if (viec === 'lam-moi') {
    const lamMoi = than.refresh_token;
    if (typeof lamMoi !== 'string' || lamMoi.length > 2000) return loi('thieu-tham-so', 400);
    return doiMa({ grant_type: 'refresh_token', refresh_token: lamMoi }, clientId, clientSecret);
  }
  return loi('thieu-tham-so', 400);
});
