// Edge Function bo-cai-uy-quyen (đợt 0 của bộ cài — docs/BO-CAI.md): hàm CÔNG KHAI để bộ cài chạy trên máy của đơn vị khác gọi tới.
// Việc của hàm: (1) kiểm tra mã kích hoạt; (2) cho bộ cài biết mã khách (client id) của ứng dụng uỷ quyền Supabase; (3) đổi mã cấp quyền mà
// người dùng vừa đồng ý lấy mã truy cập Management API của CHÍNH tài khoản Supabase của đơn vị đó. Bước (3) phải làm ở máy chủ vì Supabase đòi
// khoá bí mật của ứng dụng uỷ quyền khi đổi mã — khoá đó chỉ nằm trong secrets của hàm, không nằm trong bộ cài.
//   POST { hanh_dong: 'cau-hinh', ma }                                   → { ok, client_id, redirect_uri }
//   POST { hanh_dong: 'doi-ma', ma, code, code_verifier, redirect_uri }  → { ok, access_token, refresh_token, expires_in }
//   POST { hanh_dong: 'lam-moi', ma, refresh_token }                     → { ok, access_token, refresh_token, expires_in }
//   Lỗi: { ok: false, loi: 'ma-khong-hop-le' | 'chua-cau-hinh' | 'doi-ma-that-bai' | 'thieu-tham-so' | 'qua-nhieu' }
// Hàm KHÔNG đọc, không ghi cơ sở dữ liệu của hệ thống gốc và không giữ lại mã nào: mã truy cập đi thẳng về bộ cài, không ghi nhật ký.
// Secrets (đặt tay ở Edge Function Secrets, không bao giờ nằm trong mã nguồn):
//   BO_CAI_SUPABASE_CLIENT_ID, BO_CAI_SUPABASE_CLIENT_SECRET — của ứng dụng uỷ quyền (OAuth app) tạo trong tổ chức Supabase của chủ dự án;
//   BO_CAI_MA_THU — danh sách mã kích hoạt thử, cách nhau dấu phẩy (đợt 1 thay bằng bảng giấy phép).
// Deploy: supabase functions deploy bo-cai-uy-quyen --project-ref <ref> --no-verify-jwt (chỉ staging ở đợt 0 — deploy-staging.yml).

const DIA_CHI_DOI_MA = 'https://api.supabase.com/v1/oauth/token';
const CHUYEN_VE = 'http://localhost:54621/uy-quyen-supabase';   // trùng bo-cai/src/chung/cau-hinh.cjs và khai báo của ứng dụng uỷ quyền
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const loi = (ma: string, status: number) => json({ ok: false, loi: ma }, status);

// Giới hạn theo địa chỉ gọi (trong bộ nhớ của tiến trình — đủ để chặn dò mã thô, không thay cho giới hạn ở đợt 1).
const GIOI_HAN = 30;            // lượt mỗi phút mỗi địa chỉ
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

// So sánh hai chuỗi qua mã băm để thời gian so không lộ vị trí ký tự sai.
async function bam(s: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
}
async function bangNhau(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([bam(a), bam(b)]);
  let khac = 0;
  for (let i = 0; i < x.length; i++) khac |= x[i] ^ y[i];
  return khac === 0;
}
async function maHopLe(ma: unknown): Promise<boolean> {
  if (typeof ma !== 'string' || ma.length < 8 || ma.length > 64) return false;
  const ds = (Deno.env.get('BO_CAI_MA_THU') || '').split(',').map((s) => s.trim()).filter((s) => s.length >= 8);
  let dung = false;
  for (const m of ds) if (await bangNhau(m, ma)) dung = true;   // duyệt hết danh sách, không dừng sớm
  return dung;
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

  const than = await req.json().catch(() => null) as Record<string, unknown> | null;
  if (!than || typeof than.hanh_dong !== 'string') return loi('thieu-tham-so', 400);
  if (!(await maHopLe(than.ma))) { luot.sai += 1; return loi('ma-khong-hop-le', 403); }

  const clientId = Deno.env.get('BO_CAI_SUPABASE_CLIENT_ID') || '';
  const clientSecret = Deno.env.get('BO_CAI_SUPABASE_CLIENT_SECRET') || '';
  if (!clientId || !clientSecret) return loi('chua-cau-hinh', 503);

  if (than.hanh_dong === 'cau-hinh') return json({ ok: true, client_id: clientId, redirect_uri: CHUYEN_VE });

  if (than.hanh_dong === 'doi-ma') {
    const { code, code_verifier: xacMinh, redirect_uri: chuyenVe } = than;
    if (typeof code !== 'string' || typeof xacMinh !== 'string' || chuyenVe !== CHUYEN_VE || code.length > 2000 || xacMinh.length > 200) return loi('thieu-tham-so', 400);
    return doiMa({ grant_type: 'authorization_code', code, redirect_uri: CHUYEN_VE, code_verifier: xacMinh }, clientId, clientSecret);
  }
  if (than.hanh_dong === 'lam-moi') {
    const lamMoi = than.refresh_token;
    if (typeof lamMoi !== 'string' || lamMoi.length > 2000) return loi('thieu-tham-so', 400);
    return doiMa({ grant_type: 'refresh_token', refresh_token: lamMoi }, clientId, clientSecret);
  }
  return loi('thieu-tham-so', 400);
});
