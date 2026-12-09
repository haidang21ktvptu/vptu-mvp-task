// Edge Function cong-thong-tin (v3.39, migration 0147 — CAU-HOI X-5): CỔNG THÔNG TIN xem không cần đăng nhập.
// Hàm CÔNG KHAI (gọi bằng khoá anon, không cần phiên): khi cổng đang mở thì trả mã truy cập ngắn hạn của tài khoản chỉ xem dành riêng
// "khach-cong-thong-tin" để trình duyệt của khách đọc dữ liệu như một tài khoản chỉ xem (0144: đọc toàn bộ nhiệm vụ, cơ sở dữ liệu chặn mọi lệnh ghi,
// không có Quản trị; 0147: không đọc tên đăng nhập, số điện thoại, ảnh hồ sơ của cán bộ, không ghi hồ sơ của chính tài khoản khách).
//   POST {}  →  { mo: false }  |  { mo: true, access_token, het_han (giây epoch), id }
// Không có mật khẩu nào trong mã nguồn hay trong trình duyệt: function tự xin phiên bằng khoá dịch vụ (SUPABASE_SERVICE_ROLE_KEY do Supabase cấp sẵn
// trong secrets của function). Mã truy cập nhớ trong bộ nhớ của function và dùng chung cho mọi khách tới khi còn dưới 20 phút — không cấp mã làm mới
// (refresh token). Cổng mở / đóng ở Quản trị › Cổng thông tin (function quan-tri-tai-khoan: mo_cong, dong_cong = mở khoá / khoá tài khoản khách);
// đóng cổng thì mã đã cấp không đọc được nhiệm vụ, tệp, danh bạ nữa (các quyền đọc đó đòi tài khoản không bị khoá).
// Mã của khách cũng gọi được Supabase Auth dưới tên tài khoản khách (đổi email, ghi dữ liệu kèm theo tài khoản): mỗi lần xin mã mới, function trả
// email về quy ước và xoá dữ liệu kèm theo — mã cấp ra luôn gọn, không mang nội dung người lạ ghi vào.
// Deploy: supabase functions deploy cong-thong-tin --project-ref <ref> --no-verify-jwt (deploy-staging.yml, deploy-prod.yml; supabase/config.toml đặt
// verify_jwt = false cho hàm này — hàm công khai, không dựa vào danh tính người gọi).
import { createClient } from 'npm:@supabase/supabase-js@2';

const TEN_KHACH = 'khach-cong-thong-tin';
const EMAIL_KHACH = `${TEN_KHACH}@vptu.caobang.local`;
const CON_LAI_TOI_THIEU = 20 * 60;   // giây: mã còn dưới mức này thì xin mã mới
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
// v3.40 (bản sản phẩm cho đơn vị khác — docs/BO-CAI.md): dự án Supabase tạo mới chỉ có khoá kiểu mới (publishable / secret); Supabase đặt chúng ở biến
// SUPABASE_PUBLISHABLE_KEYS / SUPABASE_SECRET_KEYS (JSON { "default": "…" }). Dự án đang chạy có SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY thì dùng như trước.
const khoaMoi = (bien: string): string => { try { return String(JSON.parse(Deno.env.get(bien) || '{}')?.default || ''); } catch { return ''; } };
const khoaCongKhai = (): string => Deno.env.get('SUPABASE_ANON_KEY') || khoaMoi('SUPABASE_PUBLISHABLE_KEYS');
const khoaDichVu = (): string => Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || khoaMoi('SUPABASE_SECRET_KEYS');
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

type Phien = { access_token: string; expires_at: number };
let nho: (Phien & { id: string }) | null = null;   // mã đang dùng chung (theo từng tiến trình của function)
let dangXin: Promise<Phien | null> | null = null;   // nhiều khách hỏi cùng lúc khi chưa có mã: chỉ xin một lần
const KEM_CUA_AUTH = new Set(['sub', 'email', 'email_verified', 'phone_verified']);   // dữ liệu kèm theo do Supabase Auth tự ghi — giữ nguyên

const khongLuu = { auth: { persistSession: false, autoRefreshToken: false } };
const phienCua = (s: { access_token: string; expires_at?: number; expires_in?: number } | null | undefined): Phien | null =>
  (s?.access_token ? { access_token: s.access_token, expires_at: s.expires_at || Math.floor(Date.now() / 1000) + (s.expires_in || 3600) } : null);

// Xin một phiên của tài khoản khách. Cách 1: liên kết đăng nhập một lần (không gửi thư, không đụng mật khẩu). Cách 2 (dự phòng): đặt mật khẩu ngẫu
// nhiên rồi đăng nhập — mật khẩu không lưu ở đâu, không ai biết.
async function xinPhien(admin: ReturnType<typeof createClient>, url: string, khoaAnon: string, id: string): Promise<Phien | null> {
  const { data: u } = await admin.auth.admin.getUserById(id);
  if (!u?.user) return null;
  // Email đăng nhập hoặc dữ liệu kèm theo tài khoản khách bị ai đó đổi (bằng chính mã của khách): trả email về quy ước, xoá dữ liệu kèm theo lạ
  // hoặc dài bất thường (dữ liệu này nằm trong mã truy cập — để phình ra thì mã cấp cho mọi khách hỏng theo). Khoá đặt null = xoá khoá đó.
  const kem = Object.entries(u.user.user_metadata || {}).filter(([k, v]) => !KEM_CUA_AUTH.has(k) || JSON.stringify(v ?? null).length > 120).map(([k]) => k);
  const doi: Record<string, unknown> = {};
  if ((u.user.email || '').toLowerCase() !== EMAIL_KHACH) { doi.email = EMAIL_KHACH; doi.email_confirm = true; }
  if (kem.length) doi.user_metadata = Object.fromEntries(kem.map((k) => [k, null]));
  if (Object.keys(doi).length) await admin.auth.admin.updateUserById(id, doi);
  const khach = () => createClient(url, khoaAnon, khongLuu);
  try {
    const lk = await admin.auth.admin.generateLink({ type: 'magiclink', email: EMAIL_KHACH });
    const bam = lk.data?.properties?.hashed_token;
    if (bam) {
      const r = await khach().auth.verifyOtp({ token_hash: bam, type: 'magiclink' });
      const p = phienCua(r.data?.session);
      if (p) return p;
    }
  } catch { /* thử cách 2 */ }
  const mk = `${crypto.randomUUID()}${crypto.randomUUID()}`;
  const dat = await admin.auth.admin.updateUserById(id, { password: mk });
  if (dat.error) return null;
  const r = await khach().auth.signInWithPassword({ email: EMAIL_KHACH, password: mk });
  return phienCua(r.data?.session);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST' && req.method !== 'GET') return json({ mo: false, error: 'Chỉ nhận POST hoặc GET.' }, 405);
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const admin = createClient(url, khoaDichVu(), khongLuu);
    // Cổng mở = có tài khoản khách là tài khoản chỉ xem, không bị khoá, chưa xoá (cùng điều kiện với hàm SQL cong_thong_tin_mo — 0147).
    const { data: tk, error } = await admin.from('accounts').select('id, chi_xem, bi_khoa, da_xoa_luc, is_system').eq('username', TEN_KHACH).maybeSingle();
    if (error) return json({ mo: false, error: 'Không đọc được trạng thái cổng thông tin.' }, 500);
    if (!tk || !tk.chi_xem || tk.bi_khoa || tk.da_xoa_luc || tk.is_system) { nho = null; return json({ mo: false }); }
    const bayGio = Math.floor(Date.now() / 1000);
    if (!nho || nho.id !== tk.id || nho.expires_at - bayGio < CON_LAI_TOI_THIEU) {
      dangXin ??= xinPhien(admin, url, khoaCongKhai(), tk.id).finally(() => { dangXin = null; });
      const p = await dangXin;
      if (!p) return json({ mo: false, error: 'Chưa cấp được mã xem cho khách.' }, 503);
      nho = { ...p, id: tk.id };
    }
    return json({ mo: true, access_token: nho.access_token, het_han: nho.expires_at, id: nho.id });
  } catch (e) {
    return json({ mo: false, error: `Lỗi xử lý: ${(e as Error).message}` }, 500);
  }
});
