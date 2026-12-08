// 0147 (v3.39, chủ dự án duyệt 8/12/2026 — CAU-HOI X-5, SPEC CTT): CỔNG THÔNG TIN — người không đăng nhập xem bằng mã của tài khoản chỉ xem dành riêng
// "khach-cong-thong-tin" (Edge Function cong-thong-tin cấp mã; ở đây đăng nhập thẳng bằng mật khẩu seed để có đúng mã của tài khoản đó).
//   - Gỡ 0146: không còn xem_cong_khai, lien_ket_xem_*; anon chỉ gọi được cong_thong_tin_mo() (true / false), không đọc bảng, view nào.
//   - Khách đọc mọi nhiệm vụ như tài khoản chỉ xem; danh bạ KHÔNG có tên đăng nhập, số điện thoại, ảnh hồ sơ (cán bộ vẫn đọc như cũ qua
//     accounts_public; ba cột đó không ai đọc thẳng trên bảng accounts nữa).
//   - Khách không ghi được gì, kể cả hai bảng 0144 để ngỏ (accounts, nhat_ky_dang_nhap); tài khoản chỉ xem thường không đổi.
//   - Tệp: khách đọc kho minh-chung, không đọc kho ảnh hồ sơ. Trợ lý AI: tài khoản chỉ xem (gồm khách) không dùng được.
//   - Đóng cổng (khoá tài khoản khách): mã đã cấp không đọc được nhiệm vụ, nhiệm vụ quý, tệp; danh bạ chỉ còn dòng của chính tài khoản khách.
// Chỉ chạy trên Supabase cục bộ (CI): test tạo và xoá chính tài khoản khách — trên staging sẽ đóng cổng đang mở để kiểm tay.
// Khoá dữ liệu "CONG-0147"; tài khoản đối chứng "cong0147_xem" (chỉ xem thường); tự dọn trước và sau.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { adminClient, userClient, anonClient, assertOk, assertDenied, IDS, EMAIL_DOMAIN, SEED_PASSWORD, CHI_CUC_BO } from './lib.mjs';
import { setupKlFixtures, klSchemaReady } from './fixtures-kl.mjs';

const db = () => adminClient();
const KHOA = 'CONG-0147';
const KHACH = 'khach-cong-thong-tin';
const XEM = 'cong0147_xem';
const CAU_KHACH = /Khách của cổng thông tin không thay đổi được dữ liệu/;
const coMig = async () => !(await anonClient().rpc('cong_thong_tin_mo')).error;
const SKIP = !(await klSchemaReady()) ? 'Chưa có migration KL trên project này.' : !(await coMig()) ? 'Chưa có migration 0147.' : CHI_CUC_BO;
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const ANH = `${IDS.cv1}/cong-0147.png`;
let fx; let khachId; let xemId; let cuCv1; let tepMc;
const khach = () => userClient(KHACH);
const mo = async (c = anonClient()) => { const r = await c.rpc('cong_thong_tin_mo'); assertOk(r, 'cong_thong_tin_mo'); return r.data; };
const datKhach = async (p) => assertOk(await db().from('accounts').update(p).eq('id', khachId), `đặt tài khoản khách ${JSON.stringify(p)}`);

const don = async () => {
  await db().storage.from('anh-ho-so').remove([ANH]).catch(() => null);
  if (tepMc) await db().storage.from('minh-chung').remove([tepMc]).catch(() => null);
  if (cuCv1) await db().from('accounts').update(cuCv1).eq('id', IDS.cv1);
  const cu = (await db().from('accounts').select('id').in('username', [KHACH, XEM])).data || [];
  for (const a of cu) { await db().from('accounts').delete().eq('id', a.id); await db().auth.admin.deleteUser(a.id); }
};
const taoTaiKhoan = async (username, hoTen) => {
  const u = await db().auth.admin.createUser({ email: `${username}@${EMAIL_DOMAIN}`, password: SEED_PASSWORD, email_confirm: true });
  assert.equal(u.error, null, `tạo ${username}: ${u.error?.message}`);
  assertOk(await db().from('accounts').insert({ id: u.data.user.id, username, full_name: hoTen, role_group: 'A3', position_title: 'Chỉ xem (test)', department: null,
    is_chief: false, must_change_password: false, is_system: false, chi_xem: true }), `hồ sơ ${username}`);
  return u.data.user.id;
};

describe('0147 — cổng thông tin: khách xem bằng tài khoản chỉ xem dành riêng, bị siết thêm so với tài khoản chỉ xem thường', { skip: SKIP }, () => {
  before(async () => {
    await don();
    fx = await setupKlFixtures();
    assert.equal(await mo(), false, 'chưa có tài khoản khách: cổng đóng');
    khachId = await taoTaiKhoan(KHACH, 'Khách xem cổng thông tin');
    xemId = await taoTaiKhoan(XEM, `${KHOA} Tài khoản chỉ xem thường`);
    cuCv1 = (await db().from('accounts').select('dien_thoai, anh_url').eq('id', IDS.cv1).single()).data;
    assertOk(await db().from('accounts').update({ dien_thoai: '0206 3852 147', anh_url: ANH }).eq('id', IDS.cv1), 'số điện thoại, ảnh hồ sơ mẫu của cv1');
    assert.equal((await db().storage.from('anh-ho-so').upload(ANH, new Blob([PNG], { type: 'image/png' }), { contentType: 'image/png', upsert: true })).error, null, 'ảnh mẫu');
    tepMc = `${fx.n1}/cong-0147.pdf`;
    assert.equal((await db().storage.from('minh-chung').upload(tepMc, new Blob(['%PDF-1.4 cong-0147'], { type: 'application/pdf' }), { contentType: 'application/pdf', upsert: true })).error, null, 'tệp minh chứng mẫu');
  });
  after(don);

  test('1. Gỡ liên kết xem (0146); anon chỉ hỏi được cổng mở hay đóng; cổng mở = tài khoản khách là tài khoản chỉ xem đang hoạt động', async () => {
    assert.ok((await anonClient().rpc('xem_cong_khai', { p_ma: 'x' })).error, 'xem_cong_khai đã gỡ');
    assert.ok((await db().rpc('lien_ket_xem_ds')).error, 'lien_ket_xem_ds đã gỡ');
    assert.ok((await db().from('lien_ket_xem').select('id').limit(1)).error, 'bảng lien_ket_xem đã gỡ');
    assert.equal(await mo(), true, 'có tài khoản khách đang hoạt động: cổng mở');
    assert.equal(await mo(await userClient('demo_cv1')), true, 'tài khoản đăng nhập cũng hỏi được');
    for (const b of ['accounts_public', 'accounts', 'nhiem_vu', 'v_nhiem_vu', 'lich_su', 'minh_chung']) {
      const r = await anonClient().from(b).select('id').limit(1);
      assert.ok(r.error || (r.data || []).length === 0, `anon đọc ${b}: phải bị chặn hoặc rỗng`);
    }
    assertDenied(await anonClient().rpc('me_la_khach'), 'anon gọi me_la_khach');
    assertDenied(await anonClient().rpc('tk_cot_rieng', { p_id: IDS.cv1, p_cot: 'username' }), 'anon gọi tk_cot_rieng');
    await datKhach({ bi_khoa: true }); assert.equal(await mo(), false, 'tài khoản khách bị khoá: cổng đóng');
    await datKhach({ bi_khoa: false, chi_xem: false }); assert.equal(await mo(), false, 'tài khoản tên khách nhưng không phải tài khoản chỉ xem: cổng đóng');
    await datKhach({ chi_xem: true }); assert.equal(await mo(), true);
  });

  test('2. Khách đọc mọi nhiệm vụ; danh bạ không có tên đăng nhập, số điện thoại, ảnh hồ sơ; cán bộ đọc như cũ; không ai đọc thẳng ba cột trên bảng accounts', async () => {
    const c = await khach(); const cv1 = await userClient('demo_cv1'); const x = await userClient(XEM);
    assert.equal((await c.rpc('me_la_khach')).data, true); assert.equal((await cv1.rpc('me_la_khach')).data, false); assert.equal((await x.rpc('me_la_khach')).data, false);
    const viec = await c.from('v_nhiem_vu').select('id, trong_pham_vi').in('id', [fx.n1, fx.n4]);
    assertOk(viec, 'khách đọc nhiệm vụ'); assert.equal(viec.data.length, 2, 'thấy việc của các phòng'); assert.ok(viec.data.every((v) => v.trong_pham_vi === false));
    const db1 = await c.from('accounts_public').select('id, username, dien_thoai, anh_url, full_name, role_group, department');
    assertOk(db1, 'khách đọc danh bạ'); assert.ok(db1.data.length > 5, 'danh bạ đủ cán bộ');
    assert.deepEqual(db1.data.filter((a) => a.username !== null || a.dien_thoai !== null || a.anh_url !== null).map((a) => a.id), [], 'không dòng nào lộ tên đăng nhập, số điện thoại, ảnh');
    const dongCv1 = db1.data.find((a) => a.id === IDS.cv1);
    assert.ok(dongCv1?.full_name && dongCv1.role_group === 'A3', 'họ tên, vai trò vẫn có (để hiện tên trên nhiệm vụ)');
    assert.equal((await c.from('accounts_public').select('id').eq('username', 'demo_cv1')).data.length, 0, 'khách không dò được tài khoản theo tên đăng nhập');
    assert.equal((await c.rpc('tk_cot_rieng', { p_id: IDS.cv1, p_cot: 'username' })).data, null, 'khách gọi thẳng tk_cot_rieng: NULL');
    for (const cl of [c, cv1, x]) for (const cot of ['username', 'dien_thoai', 'anh_url']) assertDenied(await cl.from('accounts').select(cot).limit(1), `đọc thẳng accounts.${cot}`);
    assertOk(await c.from('accounts').select('id, full_name').limit(1), 'các cột khác của accounts đọc như cũ');
    for (const [cl, ten] of [[cv1, 'cán bộ'], [x, 'tài khoản chỉ xem thường'], [db(), 'service_role']]) {
      const r = await cl.from('accounts_public').select('username, dien_thoai, anh_url').eq('id', IDS.cv1).single();
      assertOk(r, `${ten} đọc danh bạ`); assert.deepEqual(r.data, { username: 'demo_cv1', dien_thoai: '0206 3852 147', anh_url: ANH }, `${ten}: đủ ba cột`);
    }
    assert.equal((await cv1.rpc('tk_cot_rieng', { p_id: IDS.cv2, p_cot: 'username' })).data, 'demo_cv2');
    assert.equal((await cv1.from('accounts_public').select('id').eq('username', 'demo_cv2')).data.length, 1, 'cán bộ lọc theo tên đăng nhập như cũ');
  });

  test('3. Khách không ghi được gì, kể cả hồ sơ, tuỳ chọn, nhật ký đăng nhập của chính tài khoản khách; tài khoản chỉ xem thường không đổi', async () => {
    const c = await khach(); const x = await userClient(XEM);
    for (const [ten, goi] of [['dat_tuy_chon', () => c.rpc('dat_tuy_chon', { p_tuy_chon: { am_chuong: true } })],
      ['cap_nhat_ho_so', () => c.rpc('cap_nhat_ho_so', { p_dien_thoai: '0206 3000 000', p_anh_url: null })], ['xoa_co_doi_mat_khau', () => c.rpc('xoa_co_doi_mat_khau')]]) {
      const r = await goi();
      assert.equal(r.error?.code, '42501', `${ten}: ${r.error?.message}`); assert.match(r.error.message, CAU_KHACH, ten);
    }
    await c.rpc('ghi_nhan_dang_nhap');   // bị chặn (báo lỗi hoặc bỏ qua): quan trọng là không có dòng nào được ghi
    assert.equal(((await db().from('nhat_ky_dang_nhap').select('id').eq('tai_khoan', khachId)).data || []).length, 0, 'không có nhật ký đăng nhập của khách');
    const kh = (await db().from('accounts').select('tuy_chon, dien_thoai, must_change_password').eq('id', khachId).single()).data;
    assert.deepEqual(kh, { tuy_chon: {}, dien_thoai: null, must_change_password: false }, 'hồ sơ tài khoản khách không đổi');
    const doc = await c.rpc('tin_he_thong_doc_het', { p_muc: 'BIET' });
    assert.equal(doc.error?.code, '42501', 'bảng khác: chốt ghi của tài khoản chỉ xem (0144)');
    assertOk(await x.rpc('dat_tuy_chon', { p_tuy_chon: { am_chuong: true } }), 'tài khoản chỉ xem thường vẫn đặt được tuỳ chọn của mình');
    assertOk(await x.rpc('ghi_nhan_dang_nhap'), 'tài khoản chỉ xem thường vẫn ghi nhận đăng nhập');
    assertOk(await (await userClient('demo_cv1')).rpc('dat_tuy_chon', { p_tuy_chon: {} }), 'cán bộ không bị ảnh hưởng');
  });

  test('4. Tệp: khách tải được tệp minh chứng, không liệt kê / tải được ảnh hồ sơ; tài khoản khác đọc ảnh hồ sơ như cũ', async () => {
    const c = await khach(); const cv2 = await userClient('demo_cv2'); const x = await userClient(XEM);
    const mc = await c.storage.from('minh-chung').download(tepMc);
    assert.equal(mc.error, null, `khách tải tệp minh chứng: ${mc.error?.message}`); assert.ok(mc.data.size > 0);
    assert.equal(((await c.storage.from('anh-ho-so').list(IDS.cv1, { search: 'cong-0147' })).data || []).length, 0, 'khách liệt kê ảnh hồ sơ: rỗng');
    assert.ok((await c.storage.from('anh-ho-so').download(ANH)).error, 'khách tải ảnh hồ sơ: bị chặn');
    assert.ok((await c.storage.from('anh-ho-so').createSignedUrl(ANH, 60)).error, 'khách xin đường dẫn ảnh hồ sơ: bị chặn');
    for (const [cl, ten] of [[cv2, 'cán bộ'], [x, 'tài khoản chỉ xem thường']]) {
      assert.equal(((await cl.storage.from('anh-ho-so').list(IDS.cv1, { search: 'cong-0147' })).data || []).length, 1, `${ten} liệt kê ảnh hồ sơ như cũ`);
      assert.equal((await cl.storage.from('anh-ho-so').download(ANH)).error, null, `${ten} tải ảnh hồ sơ như cũ`);
    }
  });

  test('5. Trợ lý AI: tài khoản chỉ xem (gồm khách) không hoạt động với ai_toi; cán bộ như cũ', async () => {
    const [k, x, cv1] = await Promise.all([khach(), userClient(XEM), userClient('demo_cv1')]);
    assert.equal((await k.rpc('ai_toi')).data?.hoat_dong, false, 'khách');
    assert.equal((await x.rpc('ai_toi')).data?.hoat_dong, false, 'tài khoản chỉ xem thường');
    assert.equal((await cv1.rpc('ai_toi')).data?.hoat_dong, true, 'cán bộ');
  });

  test('6. Đóng cổng: mã đã cấp không đọc được nhiệm vụ, nhiệm vụ quý, tệp; danh bạ chỉ còn dòng của tài khoản khách; mở lại thì đọc lại được', async () => {
    const c = await khach();
    assert.ok((await c.from('nvq_ky').select('id').limit(1)).error === null, 'trước khi đóng: đọc được phân hệ nhiệm vụ quý');
    await datKhach({ bi_khoa: true });
    try {
      assert.equal(await mo(), false);
      for (const b of ['nhiem_vu', 'v_nhiem_vu', 'lich_su', 'chi_dao', 'minh_chung', 'nvq_ky', 'nvq_nhiem_vu']) {
        const r = await c.from(b).select('id').limit(3);
        assertOk(r, `đọc ${b} khi cổng đóng`); assert.equal(r.data.length, 0, `${b}: không còn dòng nào`);
      }
      const dbK = await c.from('accounts_public').select('id, bi_khoa');
      assertOk(dbK, 'danh bạ khi cổng đóng'); assert.deepEqual(dbK.data, [{ id: khachId, bi_khoa: true }], 'chỉ còn dòng của chính tài khoản khách');
      assert.ok((await c.storage.from('minh-chung').download(tepMc)).error, 'tệp minh chứng: không tải được nữa');
      assert.equal(((await (await userClient('demo_cv1')).from('accounts_public').select('id')).data || []).length > 5, true, 'cán bộ đọc danh bạ như cũ');
    } finally { await datKhach({ bi_khoa: false }); }
    assert.equal(await mo(), true);
    assert.equal((await c.from('v_nhiem_vu').select('id').eq('id', fx.n4)).data.length, 1, 'mở lại: đọc lại được');
  });
});
