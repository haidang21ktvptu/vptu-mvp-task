// Edge Function quan-tri-tai-khoan (GĐ23): việc cần service_role (tạo auth user, đặt mật khẩu tạm, khoá/mở) — key chỉ nằm trong secrets
// của function (SUPABASE_SERVICE_ROLE_KEY do Supabase cấp sẵn). Người gọi phải đăng nhập và có accounts.quan_tri_he_thong (kiểm bằng RPC
// me_quan_tri_he_thong với JWT của chính họ). Mọi hành động ghi nhat_ky_he_thong (0041). Mật khẩu tạm chỉ trả về MỘT lần trong response.
//   POST { hanh_dong: 'tao' | 'reset_mat_khau' | 'khoa' | 'mo' | 'cap_co' | 'xoa' | 'mo_cong' | 'dong_cong', ... }  →  { ok, mat_khau_tam?, id? }
//   v3.38 (0144): 'tao' nhận chi_xem: true → tài khoản CHỈ XEM (vai A3, không phòng, cờ chi_xem — cơ sở dữ liệu chặn mọi lệnh ghi).
//   v3.38 (0145): 'xoa' { id, ly_do } → { ok, kieu: 'xoa_han' | 'go_khoi_danh_sach' } — hàm SQL qt_xoa_tai_khoan quyết định kiểu và ghi nhật ký;
//     function làm phần đăng nhập: xoá hẳn người dùng Auth, hoặc chặn đăng nhập + đổi email theo tên đăng nhập mới. Tài khoản đã xoá không nhận
//     hành động nào khác.
//   v3.39 (0147): 'mo_cong' / 'dong_cong' { ly_do } → { ok, mo } — CỔNG THÔNG TIN xem không cần đăng nhập: mở = tạo (lần đầu) hoặc mở khoá tài khoản chỉ
//     xem dành riêng "khach-cong-thong-tin"; đóng = khoá tài khoản đó (mã function cong-thong-tin đã cấp không đọc được nhiệm vụ, tệp, danh bạ nữa).
//     Tài khoản khách không nhận hành động nào khác (đặt mật khẩu, khoá / mở, cấp cờ, xoá); tên có gạch nối nên 'tao' không tạo trùng được.
//   POST { hanh_dong: 'reset_hang_loat', ids: string[] (≤ 100), ly_do, ke_ca_dang_dung? }  →  { ok, dat_lai: [{ id, username, full_name, mat_khau_tam }], bo_qua: [{ username, ly_do }] }
//     (v3.15 bàn giao tài khoản: bỏ qua chính người gọi, tài khoản hệ thống, đang bị khoá, và tài khoản đã đổi mật khẩu lần đầu trừ khi ke_ca_dang_dung;
//      mỗi tài khoản một dòng nhật ký reset_mat_khau + một dòng tổng reset_hang_loat; mật khẩu chỉ nằm trong response).
// Deploy: supabase functions deploy quan-tri-tai-khoan --project-ref <ref> (docs/KIEM-THU.md).
import { createClient } from 'npm:@supabase/supabase-js@2';

const EMAIL_DOMAIN = 'vptu.caobang.local';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
// v3.40 (bản sản phẩm cho đơn vị khác — docs/BO-CAI.md): dự án Supabase tạo mới chỉ có khoá kiểu mới (publishable / secret); Supabase đặt chúng ở biến
// SUPABASE_PUBLISHABLE_KEYS / SUPABASE_SECRET_KEYS (JSON { "default": "…" }). Dự án đang chạy có SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY thì dùng như trước.
const khoaMoi = (bien: string): string => { try { return String(JSON.parse(Deno.env.get(bien) || '{}')?.default || ''); } catch { return ''; } };
const khoaCongKhai = (): string => Deno.env.get('SUPABASE_ANON_KEY') || khoaMoi('SUPABASE_PUBLISHABLE_KEYS');
const khoaDichVu = (): string => Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || khoaMoi('SUPABASE_SECRET_KEYS');
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const loi = (message: string, status = 400) => json({ ok: false, error: message }, status);

// Mật khẩu tạm 10 ký tự: chữ hoa, chữ thường, số; bỏ ký tự dễ nhầm (0/O, 1/l/I).
function matKhauTam(): string {
  const bo = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const so = '23456789'; const chu = 'abcdefghijkmnpqrstuvwxyz';
  const rnd = (s: string) => s[crypto.getRandomValues(new Uint32Array(1))[0] % s.length];
  const mang = [rnd(so), rnd(chu), ...Array.from({ length: 8 }, () => rnd(bo))];
  for (let i = mang.length - 1; i > 0; i--) { const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1); [mang[i], mang[j]] = [mang[j], mang[i]]; }
  return mang.join('');
}

const VAI = ['A0', 'A1', 'A2', 'A3'];
const USERNAME = /^[a-z0-9_.]{3,40}$/;
const TOI_DA_HANG_LOAT = 100;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TEN_KHACH = 'khach-cong-thong-tin';   // tài khoản chỉ xem dành riêng cho khách của cổng thông tin (0147; function cong-thong-tin)
type TaiKhoanNgan = { id: string; username: string; full_name: string; is_system: boolean; bi_khoa: boolean; must_change_password: boolean };

// Lý do bỏ qua một tài khoản khi đặt lại hàng loạt (cùng quy tắc với frontend/src/lib/ban-giao-xuat.js — ở đây là chốt thật).
function lyDoBoQua(tk: TaiKhoanNgan | undefined, meId: string, keCaDangDung: boolean): string | null {
  if (!tk) return 'không tìm thấy tài khoản';
  if (tk.id === meId) return 'chính tài khoản đang thao tác';
  if (tk.is_system) return 'tài khoản hệ thống';
  if (tk.username === TEN_KHACH) return 'tài khoản khách của cổng thông tin';
  if (tk.bi_khoa) return 'đang bị khoá';
  if (!tk.must_change_password && !keCaDangDung) return 'đã đổi mật khẩu lần đầu (đang dùng)';
  return null;
}

// Đặt lại mật khẩu tạm hàng loạt (bàn giao): lọc theo lyDoBoQua, từng nhóm 5 song song; lỗi của một tài khoản không chặn các tài khoản khác.
async function resetHangLoat(body: Record<string, unknown>, meId: string, admin: ReturnType<typeof createClient>,
  ghiNhatKy: (hanh_dong: string, doi_tuong: string, chi_tiet?: Record<string, unknown>) => PromiseLike<unknown>) {
  const ids = Array.isArray(body.ids) ? [...new Set(body.ids.filter((x) => typeof x === 'string' && UUID.test(x)))] as string[] : [];
  const lyDo = String(body.ly_do || '').trim();
  const keCaDangDung = body.ke_ca_dang_dung === true;
  if (!ids.length) return loi('Chưa chọn tài khoản nào.');
  if (ids.length > TOI_DA_HANG_LOAT) return loi(`Mỗi lượt tối đa ${TOI_DA_HANG_LOAT} tài khoản (đang chọn ${ids.length}).`);
  if (!lyDo) return loi('Phải ghi lý do bàn giao / đặt lại hàng loạt.');
  const { data: ds, error: eDs } = await admin.from('accounts').select('id, username, full_name, is_system, bi_khoa, must_change_password').in('id', ids);
  if (eDs) return loi(`Không đọc được danh sách tài khoản: ${eDs.message}`, 500);
  const theoId = new Map((ds as TaiKhoanNgan[]).map((t) => [t.id, t]));
  const datLai: { id: string; username: string; full_name: string; mat_khau_tam: string }[] = [];
  const boQua: { username: string; ly_do: string }[] = [];
  const can: TaiKhoanNgan[] = [];
  for (const id of ids) {
    const tk = theoId.get(id); const ly = lyDoBoQua(tk, meId, keCaDangDung);
    if (ly) boQua.push({ username: tk?.username || id, ly_do: ly }); else can.push(tk!);
  }
  for (let i = 0; i < can.length; i += 5) {
    await Promise.all(can.slice(i, i + 5).map(async (tk) => {
      const mk = matKhauTam();
      const { error } = await admin.auth.admin.updateUserById(tk.id, { password: mk });
      if (error) { boQua.push({ username: tk.username, ly_do: `không đặt được mật khẩu: ${error.message}` }); return; }
      await admin.from('accounts').update({ must_change_password: true }).eq('id', tk.id);
      await ghiNhatKy('reset_mat_khau', tk.username, { hang_loat: true });
      datLai.push({ id: tk.id, username: tk.username, full_name: tk.full_name, mat_khau_tam: mk });
    }));
  }
  datLai.sort((a, b) => a.full_name.localeCompare(b.full_name, 'vi'));
  await ghiNhatKy('reset_hang_loat', `${datLai.length} tài khoản`, { so_dat_lai: datLai.length, so_bo_qua: boQua.length, ke_ca_dang_dung: keCaDangDung, ly_do: lyDo });
  return json({ ok: true, dat_lai: datLai, bo_qua: boQua });
}

// Cổng thông tin (v3.39, 0147): mở = tạo (lần đầu) hoặc mở khoá tài khoản khách; đóng = khoá. Đóng thì khoá trong cơ sở dữ liệu TRƯỚC (quyền đọc
// nhiệm vụ, tệp, danh bạ đòi tài khoản không bị khoá — mã đã cấp không đọc được nữa), rồi mới chặn đăng nhập.
async function congThongTin(mo: boolean, body: Record<string, unknown>, admin: ReturnType<typeof createClient>,
  ghiNhatKy: (hanh_dong: string, doi_tuong: string, chi_tiet?: Record<string, unknown>) => PromiseLike<unknown>) {
  const lyDo = String(body.ly_do || '').trim();
  if (!lyDo) return loi(`Phải ghi lý do ${mo ? 'mở' : 'đóng'} cổng thông tin.`);
  const { data: tk, error } = await admin.from('accounts').select('id, chi_xem, bi_khoa, is_system').eq('username', TEN_KHACH).maybeSingle();
  if (error) return loi(`Không đọc được tài khoản khách: ${error.message}`, 500);
  if (tk && (!tk.chi_xem || tk.is_system)) return loi(`Tên đăng nhập "${TEN_KHACH}" đang dùng cho một tài khoản không phải tài khoản chỉ xem. Đồng chí báo người phụ trách kỹ thuật.`, 409);
  if (!mo) {
    if (!tk || tk.bi_khoa) return json({ ok: true, mo: false });   // đang đóng sẵn
    const { error: e1 } = await admin.from('accounts').update({ bi_khoa: true }).eq('id', tk.id);
    if (e1) return loi(`Không đóng được cổng: ${e1.message}`, 500);
    await admin.auth.admin.updateUserById(tk.id, { ban_duration: '876000h' });
    await ghiNhatKy('dong_cong_thong_tin', TEN_KHACH, { ly_do: lyDo });
    return json({ ok: true, mo: false });
  }
  if (tk) {
    const { error: e1 } = await admin.auth.admin.updateUserById(tk.id, { ban_duration: 'none' });
    if (e1) return loi(`Không mở được cổng: ${e1.message}`, 500);
    const { error: e2 } = await admin.from('accounts').update({ bi_khoa: false, must_change_password: false }).eq('id', tk.id);
    if (e2) return loi(`Không mở được cổng: ${e2.message}`, 500);
  } else {   // lần đầu: tạo tài khoản khách; mật khẩu ngẫu nhiên không lưu ở đâu (khách không đăng nhập bằng mật khẩu)
    const { data: u, error: eU } = await admin.auth.admin.createUser({ email: `${TEN_KHACH}@${EMAIL_DOMAIN}`, password: `${crypto.randomUUID()}${crypto.randomUUID()}`, email_confirm: true });
    if (eU || !u.user) return loi(`Không tạo được tài khoản khách: ${eU?.message || ''}`, 500);
    const { error: eA } = await admin.from('accounts').insert({ id: u.user.id, username: TEN_KHACH, full_name: 'Khách xem cổng thông tin', role_group: 'A3', position_title: 'Khách',
      department: null, manager_id: null, is_chief: false, must_change_password: false, chi_xem: true });
    if (eA) { await admin.auth.admin.deleteUser(u.user.id); return loi(`Không ghi được tài khoản khách: ${eA.message}`, 500); }
  }
  await ghiNhatKy('mo_cong_thong_tin', TEN_KHACH, { ly_do: lyDo });
  return json({ ok: true, mo: true });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return loi('Chỉ nhận POST.', 405);
  const url = Deno.env.get('SUPABASE_URL')!;
  const auth = req.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) return loi('Chưa đăng nhập.', 401);

  // 1. Người gọi: JWT của họ → RPC me_quan_tri_he_thong (RLS/hàm SQL là chốt, không tin frontend)
  const nguoiGoi = createClient(url, khoaCongKhai(), { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data: me, error: eMe } = await nguoiGoi.auth.getUser();
  if (eMe || !me?.user) return loi('Phiên không hợp lệ.', 401);
  const { data: laQtht, error: eQt } = await nguoiGoi.rpc('me_quan_tri_he_thong');
  if (eQt || laQtht !== true) return loi('Chỉ người có quyền quản trị hệ thống mới được thực hiện.', 403);

  const admin = createClient(url, khoaDichVu(), { auth: { persistSession: false } });
  const ghiNhatKy = (hanh_dong: string, doi_tuong: string, chi_tiet: Record<string, unknown> = {}) =>
    admin.from('nhat_ky_he_thong').insert({ nguoi: me.user.id, hanh_dong, doi_tuong, chi_tiet });

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return loi('Nội dung yêu cầu không phải JSON.'); }
  const hanhDong = String(body.hanh_dong || '');
  if (!['tao', 'reset_mat_khau', 'khoa', 'mo', 'cap_co', 'reset_hang_loat', 'xoa', 'mo_cong', 'dong_cong'].includes(hanhDong)) return loi(`Hành động không hợp lệ: "${hanhDong}".`);
  if (hanhDong === 'reset_hang_loat') return resetHangLoat(body, me.user.id, admin, ghiNhatKy);
  if (hanhDong === 'mo_cong' || hanhDong === 'dong_cong') return congThongTin(hanhDong === 'mo_cong', body, admin, ghiNhatKy);
  const id = typeof body.id === 'string' ? body.id : '';
  const taiKhoan = id ? (await admin.from('accounts').select('id, username, full_name, is_system, quan_tri_he_thong, chi_xem, da_xoa_luc').eq('id', id).maybeSingle()).data : null;
  if (hanhDong !== 'tao' && !taiKhoan) return loi('Không tìm thấy tài khoản.', 404);
  // 0145: tài khoản đã xoá không khoá / mở / đặt mật khẩu / cấp cờ; 'xoa' gọi lại chỉ để chặn đăng nhập lần nữa (khi lần trước phần đăng nhập lỗi).
  if (hanhDong !== 'tao' && hanhDong !== 'xoa' && taiKhoan!.da_xoa_luc) return loi('Tài khoản này đã xoá.', 409);
  if (hanhDong !== 'tao' && taiKhoan!.username === TEN_KHACH) return loi('Tài khoản khách của cổng thông tin chỉ mở, đóng ở Quản trị › Cổng thông tin.', 409);

  try {
    if (hanhDong === 'tao') {
      const username = String(body.username || '').trim().toLowerCase();
      const full_name = String(body.full_name || '').trim();
      const chiXem = body.chi_xem === true;   // 0144: tài khoản chỉ xem — vai A3, không phòng, không người quản lý
      const role_group = chiXem ? 'A3' : String(body.role_group || '');
      const position_title = String(body.position_title || '').trim();
      const department = chiXem ? null : body.department ? String(body.department) : null;
      const manager_id = chiXem ? null : body.manager_id ? String(body.manager_id) : null;
      if (!USERNAME.test(username)) return loi('Tên đăng nhập: 3–40 ký tự chữ thường, số, gạch dưới hoặc dấu chấm.');
      if (!full_name || !position_title) return loi('Thiếu họ tên hoặc chức danh.');
      if (!VAI.includes(role_group)) return loi('Vai trò không hợp lệ.');
      if (role_group !== 'A0' && !department && !chiXem) return loi('Phải chọn phòng cho vai A1/A2/A3.');
      const { data: trung } = await admin.from('accounts').select('id').eq('username', username).maybeSingle();
      if (trung) return loi(`Tên đăng nhập "${username}" đã có.`, 409);
      const mk = matKhauTam();
      const { data: u, error: eU } = await admin.auth.admin.createUser({ email: `${username}@${EMAIL_DOMAIN}`, password: mk, email_confirm: true });
      if (eU || !u.user) return loi(`Không tạo được tài khoản đăng nhập: ${eU?.message || ''}`, 500);
      const { error: eA } = await admin.from('accounts').insert({
        id: u.user.id, username, full_name, role_group, position_title, department: role_group === 'A0' ? null : department,
        manager_id, is_chief: body.is_chief === true && role_group === 'A1' && !chiXem, must_change_password: true, chi_xem: chiXem,
      });
      if (eA) { await admin.auth.admin.deleteUser(u.user.id); return loi(`Không ghi được hồ sơ cán bộ: ${eA.message}`, 500); }
      await ghiNhatKy('tao_tai_khoan', username, { full_name, role_group, department, ...(chiXem ? { chi_xem: true } : {}) });
      return json({ ok: true, id: u.user.id, mat_khau_tam: mk });
    }
    if (hanhDong === 'reset_mat_khau') {
      const mk = matKhauTam();
      const { error } = await admin.auth.admin.updateUserById(id, { password: mk });
      if (error) return loi(`Không đặt được mật khẩu tạm: ${error.message}`, 500);
      await admin.from('accounts').update({ must_change_password: true }).eq('id', id);
      await ghiNhatKy('reset_mat_khau', taiKhoan!.username);
      return json({ ok: true, mat_khau_tam: mk });
    }
    if (hanhDong === 'khoa' || hanhDong === 'mo') {
      if (id === me.user.id) return loi('Không tự khoá tài khoản của mình.');
      if (hanhDong === 'khoa' && taiKhoan!.quan_tri_he_thong) return loi('Không khoá tài khoản quản trị hệ thống.');
      const { error } = await admin.auth.admin.updateUserById(id, { ban_duration: hanhDong === 'khoa' ? '876000h' : 'none' });
      if (error) return loi(`Không ${hanhDong === 'khoa' ? 'khoá' : 'mở'} được: ${error.message}`, 500);
      await admin.from('accounts').update({ bi_khoa: hanhDong === 'khoa' }).eq('id', id);
      await ghiNhatKy(hanhDong === 'khoa' ? 'khoa_tai_khoan' : 'mo_tai_khoan', taiKhoan!.username, { ly_do: String(body.ly_do || '') });
      return json({ ok: true });
    }
    if (hanhDong === 'cap_co') {
      const co = String(body.co || ''); const bat = body.bat === true; const ly_do = String(body.ly_do || '').trim();
      if (!['quan_tri_kl', 'quan_tri_he_thong'].includes(co)) return loi('Cờ không hợp lệ.');
      // v3.21 (0096): quyền quản trị nhiệm vụ đã bỏ — chỉ còn thu cờ cũ, không cấp lại (như admin_dat_co).
      if (co === 'quan_tri_kl' && bat) return loi('Quyền quản trị nhiệm vụ đã bỏ từ v3.21: mọi chuyên viên nhập Excel, nhập việc thay mặt lãnh đạo và sửa danh mục lĩnh vực được.');
      if (!ly_do) return loi('Phải ghi lý do cấp/thu cờ.');
      if (bat && taiKhoan!.chi_xem) return loi('Tài khoản chỉ xem không giữ được quyền quản trị hệ thống.');
      if (co === 'quan_tri_he_thong' && id === me.user.id && !bat) return loi('Không tự thu quyền quản trị hệ thống của mình.');
      const doi: Record<string, unknown> = { [co]: bat };
      if (co === 'quan_tri_kl') doi.quan_tri_kl_het_han = null; // cấp thường trực: xoá hạn ủy quyền cũ (nếu có)
      const { error } = await admin.from('accounts').update(doi).eq('id', id);
      if (error) return loi(`Không đổi được cờ: ${error.message}`, 500);
      await admin.from('quyen_lich_su').insert({ cap_boi: me.user.id, cap_boi_ghi_chu: 'Edge Function quan-tri-tai-khoan', tai_khoan: id, co, bat, ly_do });
      await ghiNhatKy(bat ? 'cap_co' : 'thu_co', taiKhoan!.username, { co, ly_do });
      return json({ ok: true });
    }
    if (hanhDong === 'xoa') {
      const ly_do = String(body.ly_do || '').trim();
      if (!ly_do) return loi('Phải ghi lý do xoá tài khoản.');
      // Chặn đăng nhập và đổi email đăng nhập theo tên mới (tên cũ dùng lại được). Đổi email lỗi thì ít nhất vẫn phải chặn được đăng nhập.
      // Trả về null khi xong cả hai, ngược lại là câu báo cho người thao tác.
      const chan = async (ten: string): Promise<string | null> => {
        const ca = await admin.auth.admin.updateUserById(id, { ban_duration: '876000h', email: `${ten}@${EMAIL_DOMAIN}`, email_confirm: true });
        if (!ca.error) return null;
        const rieng = await admin.auth.admin.updateUserById(id, { ban_duration: '876000h' });
        return rieng.error ? `chưa chặn được đăng nhập: ${rieng.error.message}`
          : `đã chặn đăng nhập nhưng chưa đổi được email đăng nhập (${ca.error.message}), tên đăng nhập cũ chưa dùng lại được`;
      };
      if (taiKhoan!.da_xoa_luc) {   // đã gỡ khỏi danh sách từ trước: chỉ làm lại phần chặn đăng nhập (tên đăng nhập đã đổi)
        const con = await chan(taiKhoan!.username);
        if (con) return loi(`Tài khoản đã gỡ khỏi danh sách; ${con}.`, 500);
        return json({ ok: true, kieu: 'go_khoi_danh_sach' });
      }
      // Hàm SQL kiểm mọi điều kiện (không tự xoá, không xoá quản trị / hệ thống, còn việc đang chủ trì, còn phân công phụ trách), chọn kiểu và ghi nhật ký.
      const { data: kq, error: eX } = await admin.rpc('qt_xoa_tai_khoan', { p_id: id, p_nguoi: me.user.id, p_ly_do: ly_do });
      if (eX || !kq) return loi(eX?.message || 'Không xoá được tài khoản.', eX?.code === '42501' ? 403 : 400);
      if (kq.kieu === 'xoa_han') {
        // Ảnh hồ sơ của tài khoản xoá hẳn (kho anh-ho-so, thư mục <id>/): dọn theo, lỗi không chặn.
        try { const kho = admin.storage.from('anh-ho-so'); const { data: tep } = await kho.list(id); if (tep?.length) await kho.remove(tep.map((t) => `${id}/${t.name}`)); } catch { /* bỏ qua */ }
        const { error } = await admin.auth.admin.deleteUser(id);
        if (error) return json({ ok: true, kieu: 'xoa_han', canh_bao: `Đã xoá hồ sơ cán bộ nhưng chưa xoá được tài khoản đăng nhập: ${error.message}. Đồng chí báo người phụ trách kỹ thuật.` });
        return json({ ok: true, kieu: 'xoa_han' });
      }
      const con = await chan(kq.username_moi);
      if (con) return json({ ok: true, kieu: 'go_khoi_danh_sach', canh_bao: `Đã gỡ khỏi danh sách; ${con}. Đồng chí báo người phụ trách kỹ thuật.` });
      return json({ ok: true, kieu: 'go_khoi_danh_sach' });
    }
    return loi(`Hành động không hợp lệ: "${hanhDong}".`);
  } catch (e) {
    return loi(`Lỗi xử lý: ${(e as Error).message}`, 500);
  }
});
