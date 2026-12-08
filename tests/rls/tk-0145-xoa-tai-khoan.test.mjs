// 0145 (v3.38, chủ dự án yêu cầu 8/12/2026 — CAU-HOI X-3, SPEC TK-XOA): XOÁ TÀI KHOẢN — hàm qt_xoa_tai_khoan (chỉ service_role: Edge Function
// quan-tri-tai-khoan gọi sau khi kiểm quyền quản trị hệ thống của người thao tác) và qt_tai_khoan_tham_chieu.
//   - Tài khoản chưa phát sinh dữ liệu → XOÁ HẲN dòng accounts.
//   - Tài khoản đã có dữ liệu (khoá ngoại hoặc nằm trong cột mảng uuid[]) → GỠ KHỎI DANH SÁCH: giữ dòng, da_xoa_luc, khoá, đổi tên đăng nhập
//     "<cũ>.xoa.<8 ký tự id>" (tên cũ dùng lại được), accounts_public.da_xoa = true; tên vẫn hiện ở nhiệm vụ cũ.
//   - Từ chối: tự xoá mình, tài khoản hệ thống, tài khoản giữ quản trị hệ thống, còn việc chưa hoàn thành đang chủ trì, thiếu lý do, người thao tác
//     không phải quản trị hệ thống, đã xoá từ trước; tài khoản đăng nhập thường (kể cả quản trị hệ thống) không gọi thẳng được hàm xoá.
// Phần đăng nhập (xoá / chặn người dùng Auth) do Edge Function làm — kiểm tay trên staging (CI không chạy Edge Function).
// Tài khoản tạm "tk0145_*" (service_role, không đăng nhập); khoá dữ liệu "TK-0145"; tự dọn trước và sau.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { adminClient, userClient, assertOk, assertDenied, IDS, EMAIL_DOMAIN, homNayVN } from './lib.mjs';
import { setupKlFixtures, klSchemaReady } from './fixtures-kl.mjs';

const db = () => adminClient();
const KHOA = 'TK-0145';
const TEN = { moi: 'tk0145_moi', cu: 'tk0145_cu', ban: 'tk0145_ban', qt: 'tk0145_qt', mang: 'tk0145_mang' };
const coMig = async () => !(await db().rpc('qt_tai_khoan_tham_chieu', { p_id: IDS.cv1 })).error;
const SKIP = !(await klSchemaReady()) ? 'Chưa có migration KL trên project này.' : !(await coMig()) ? 'Chưa có migration 0145.' : false;
const id = {}; let fx;
const xoa = (p_id, p = {}) => db().rpc('qt_xoa_tai_khoan', { p_id, p_nguoi: IDS.qtht, p_ly_do: `${KHOA} thôi công tác`, ...p });
const tk = async (i) => (await db().from('accounts').select('username, full_name, bi_khoa, da_xoa_luc, manager_id, thu_ky_thuong_truc').eq('id', i).maybeSingle()).data;
const nhatKy = async (ten) => (await db().from('nhat_ky_he_thong').select('nguoi, chi_tiet').eq('hanh_dong', 'xoa_tai_khoan').eq('doi_tuong', ten).order('id', { ascending: false }).limit(1)).data?.[0];

async function tao(khoa, them = {}) {
  const u = await db().auth.admin.createUser({ email: `${TEN[khoa]}@${EMAIL_DOMAIN}`, password: `T${randomUUID()}`, email_confirm: true });
  assert.equal(u.error, null, `tạo tài khoản tạm ${khoa}: ${u.error?.message}`); id[khoa] = u.data.user.id;
  assertOk(await db().from('accounts').insert({ id: id[khoa], username: TEN[khoa], full_name: `${KHOA} ${khoa}`, role_group: 'A3', position_title: 'Chuyên viên (test)',
    department: 'TONG_HOP', is_chief: false, must_change_password: false, is_system: false, ...them }), `hồ sơ ${khoa}`);
}
const cong = (n) => { const d = new Date(`${homNayVN()}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
// Dòng nhiệm vụ ghi bằng quyền dịch vụ (cùng bộ cột với test kl-0128).
const viec = async (ma, row) => {
  const r = await db().from('nhiem_vu').insert({ van_ban_id: fx.hn, noi_dung: `${KHOA} ${ma}`, loai_thoi_han_ma: 'CO_HAN_CU_THE', han_xu_ly: cong(40), nganh_ma: 'KINH_TE_TONG_HOP',
    linh_vuc_ma: 'LV08_TAI_CHINH', theo_1400: true, owner_don_vi_ma: 'TONG_HOP', tao_boi: IDS.pcvp, san_pham_loai: 'BAO_CAO', cap_nhan_san_pham: 'TRUONG_PHONG',
    nguon_nhiem_vu_ma: 'NHIEM_VU_PHAT_SINH', ...row }).select('id').single();
  assertOk(r, `việc ${ma}`); return r.data.id;
};
const don = async () => {
  await db().from('nhat_ky_he_thong').delete().eq('hanh_dong', 'xoa_tai_khoan').like('doi_tuong', 'tk0145_%');
  await db().from('chi_dao').delete().like('noi_dung', `${KHOA}%`);
  await db().from('nhiem_vu').delete().like('noi_dung', `${KHOA}%`);
  const cu = (await db().from('accounts').select('id').like('username', 'tk0145_%')).data || [];
  for (const a of cu) { await db().from('accounts').delete().eq('id', a.id); await db().auth.admin.deleteUser(a.id); }
  // tài khoản đã xoá hẳn dòng accounts ở lần chạy trước nhưng còn người dùng Auth: dọn theo email
  const ds = (await db().auth.admin.listUsers({ page: 1, perPage: 1000 })).data?.users || [];
  for (const u of ds.filter((x) => /^tk0145_/.test(x.email || ''))) await db().auth.admin.deleteUser(u.id);
};

describe('0145 — xoá tài khoản: xoá hẳn khi chưa có dữ liệu, gỡ khỏi danh sách khi đã có; các trường hợp từ chối', { skip: SKIP }, () => {
  before(async () => {
    await don();
    fx = await setupKlFixtures();
    await tao('moi'); await tao('cu', { thu_ky_thuong_truc: true, manager_id: IDS.truongphong }); await tao('ban'); await tao('qt'); await tao('mang');
    await viec('đã xong', { owner_tai_khoan: id.cu, nguoi_theo_doi: id.cu, tien_do_ma: 'HOAN_THANH', ngay_hoan_thanh: cong(-1), nguon: 'excel' });
    await viec('đang làm', { owner_tai_khoan: id.ban, nguoi_theo_doi: id.ban });
    // Chỉ đạo Thường trực (0032): loại duy nhất có người nhận trong cột mảng nguoi_nhan (ràng buộc chi_dao_tt_co_nguoi_nhan).
    assertOk(await db().from('chi_dao').insert({ nhiem_vu_id: fx.n1, nguoi_gui: IDS.a0, loai: 'CHI_DAO_TT', noi_dung: `${KHOA} chỉ đạo`, han_phan_hoi: cong(5),
      nguoi_nhan: [id.mang] }), 'chỉ đạo có người nhận trong mảng');
  });
  after(don);

  test('1. Quyền gọi: tài khoản đăng nhập (kể cả quản trị hệ thống) không gọi thẳng hàm xoá; hàm đếm tham chiếu chỉ quản trị hệ thống', async () => {
    const qt = await userClient('demo_qtht');
    assertDenied(await qt.rpc('qt_xoa_tai_khoan', { p_id: id.moi, p_nguoi: IDS.qtht, p_ly_do: `${KHOA} gọi thẳng` }), 'quản trị hệ thống gọi thẳng');
    assertDenied(await (await userClient('demo_cv1')).rpc('qt_xoa_tai_khoan', { p_id: id.moi, p_nguoi: IDS.qtht, p_ly_do: `${KHOA} gọi thẳng` }), 'chuyên viên gọi thẳng');
    assertDenied(await (await userClient('demo_cv1')).rpc('qt_tai_khoan_tham_chieu', { p_id: id.cu }), 'chuyên viên đếm tham chiếu');
    const dem = await qt.rpc('qt_tai_khoan_tham_chieu', { p_id: id.cu });
    assertOk(dem, 'quản trị hệ thống đếm tham chiếu');
    assert.equal(dem.data.co_du_lieu, true); assert.equal(dem.data.viec_dang_chu_tri, 0);
    const moi = await qt.rpc('qt_tai_khoan_tham_chieu', { p_id: id.moi }); assertOk(moi, 'tài khoản mới');
    assert.deepEqual([moi.data.co_du_lieu, moi.data.so_tham_chieu, moi.data.viec_dang_chu_tri, moi.data.viec_quy_dang_theo_doi], [false, 0, 0, 0]);
    assert.ok(await tk(id.moi), 'chưa có gì bị xoá');
  });

  test('2. Từ chối: thiếu lý do, người thao tác không phải quản trị hệ thống, tự xoá mình, tài khoản hệ thống, tài khoản giữ quản trị hệ thống, còn việc đang chủ trì', async () => {
    assert.match((await xoa(id.moi, { p_ly_do: '  ' })).error?.message || '', /Phải ghi lý do xoá tài khoản/);
    const kq = await xoa(id.moi, { p_nguoi: IDS.cv1 });
    assert.equal(kq.error?.code, '42501'); assert.match(kq.error.message, /không có quyền quản trị hệ thống/);
    assert.match((await xoa(IDS.qtht)).error?.message || '', /Không tự xoá tài khoản của mình/);
    const ht = (await db().from('accounts').select('id').eq('is_system', true).limit(1)).data?.[0];
    if (ht) assert.match((await xoa(ht.id)).error?.message || '', /Không xoá tài khoản hệ thống/);
    assertOk(await db().from('accounts').update({ quan_tri_he_thong: true }).eq('id', id.qt), 'cấp quản trị hệ thống cho tài khoản tạm');
    assert.match((await xoa(id.qt)).error?.message || '', /đang giữ quyền quản trị hệ thống hoặc toàn quyền/);
    assertOk(await db().from('accounts').update({ quan_tri_he_thong: false }).eq('id', id.qt), 'thu lại');
    assert.match((await xoa(id.ban)).error?.message || '', /còn 1 nhiệm vụ chưa hoàn thành đang chủ trì theo dõi/);
    assert.match((await xoa(randomUUID())).error?.message || '', /Không tìm thấy tài khoản/);
    for (const k of ['moi', 'qt', 'ban']) assert.equal((await tk(id[k])).da_xoa_luc, null, `${k} còn nguyên`);
  });

  test('3. Tài khoản chưa phát sinh dữ liệu: xoá hẳn dòng accounts, ghi nhật ký hệ thống', async () => {
    const r = await xoa(id.moi);
    assertOk(r, 'xoá tài khoản mới');
    assert.deepEqual(r.data, { kieu: 'xoa_han', username: TEN.moi, full_name: `${KHOA} moi` });
    assert.equal(await tk(id.moi), null, 'dòng accounts đã xoá');
    const nk = await nhatKy(TEN.moi);
    assert.equal(nk?.nguoi, IDS.qtht); assert.equal(nk.chi_tiet.kieu, 'xoa_han'); assert.equal(nk.chi_tiet.ly_do, `${KHOA} thôi công tác`);
    const qt = await xoa(id.qt); assertOk(qt, 'tài khoản đã thu quyền quản trị, chưa có dữ liệu'); assert.equal(qt.data.kieu, 'xoa_han');
  });

  test('4. Tài khoản đã có nhiệm vụ: gỡ khỏi danh sách — giữ dòng, khoá, đổi tên đăng nhập, thu cờ; tên vẫn hiện ở nhiệm vụ cũ; xoá lần hai bị từ chối', async () => {
    const r = await xoa(id.cu);
    assertOk(r, 'xoá tài khoản đã có việc');
    const tenMoi = `${TEN.cu}.xoa.${id.cu.replace(/-/g, '').slice(0, 8)}`;
    assert.deepEqual(r.data, { kieu: 'go_khoi_danh_sach', username: TEN.cu, username_moi: tenMoi, full_name: `${KHOA} cu` });
    const a = await tk(id.cu);
    assert.ok(a.da_xoa_luc, 'có thời điểm xoá');
    assert.deepEqual([a.username, a.full_name, a.bi_khoa, a.manager_id, a.thu_ky_thuong_truc], [tenMoi, `${KHOA} cu`, true, null, false]);
    const cb = await (await userClient('demo_cv1')).from('accounts_public').select('username, da_xoa, bi_khoa').eq('id', id.cu).single();
    assertOk(cb, 'danh bạ'); assert.deepEqual(cb.data, { username: tenMoi, da_xoa: true, bi_khoa: true });
    assert.equal(((await db().from('accounts').select('id').eq('username', TEN.cu)).data || []).length, 0, 'tên đăng nhập cũ trống, dùng lại được');
    const v = await (await userClient('demo_cvp')).from('v_nhiem_vu').select('owner_tai_khoan_ten').like('noi_dung', `${KHOA} đã xong`).single();
    assertOk(v, 'đọc việc cũ'); assert.equal(v.data.owner_tai_khoan_ten, `${KHOA} cu`, 'nhiệm vụ cũ vẫn ghi tên người chủ trì');
    const nk = await nhatKy(TEN.cu);
    assert.equal(nk?.chi_tiet.kieu, 'go_khoi_danh_sach'); assert.equal(nk.chi_tiet.username_moi, tenMoi); assert.ok(nk.chi_tiet.so_tham_chieu >= 1);
    assert.match((await xoa(id.cu)).error?.message || '', /đã xoá từ trước/);
    const mo = await db().from('accounts').update({ bi_khoa: false }).eq('id', id.cu);
    assert.equal(mo.error?.code, '23514', 'tài khoản đã xoá không mở khoá lại được (accounts_da_xoa_check)');
  });

  test('5. Tài khoản chỉ nằm trong cột mảng (người nhận chỉ đạo): vẫn là có dữ liệu — gỡ khỏi danh sách, không xoá hẳn', async () => {
    const dem = await db().rpc('qt_tai_khoan_tham_chieu', { p_id: id.mang });
    assertOk(dem, 'đếm tham chiếu'); assert.equal(dem.data.co_du_lieu, true);
    assert.equal(dem.data.chi_tiet['chi_dao.nguoi_nhan'], 1, `chi tiết: ${JSON.stringify(dem.data.chi_tiet)}`);
    const r = await xoa(id.mang); assertOk(r, 'xoá'); assert.equal(r.data.kieu, 'go_khoi_danh_sach');
    assert.ok((await tk(id.mang)).da_xoa_luc);
  });

  test('6. Chuyển việc đang chủ trì cho cán bộ khác rồi thì xoá được', async () => {
    assertOk(await db().from('nhiem_vu').update({ owner_tai_khoan: IDS.cv1, nguoi_theo_doi: IDS.cv1 }).like('noi_dung', `${KHOA} đang làm`), 'chuyển chủ trì');
    const dem = await db().rpc('qt_tai_khoan_tham_chieu', { p_id: id.ban }); assertOk(dem, 'đếm lại'); assert.equal(dem.data.viec_dang_chu_tri, 0);
    const r = await xoa(id.ban); assertOk(r, 'xoá sau khi hết việc đang chủ trì');
    assert.ok(['xoa_han', 'go_khoi_danh_sach'].includes(r.data.kieu), `kiểu: ${r.data.kieu}`);
    assert.ok(!(await tk(id.ban)) || (await tk(id.ban)).da_xoa_luc, 'tài khoản không còn trong danh sách');
  });
});
