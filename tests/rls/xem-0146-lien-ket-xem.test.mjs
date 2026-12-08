// 0146 (v3.38, chủ dự án duyệt 8/12/2026 — CAU-HOI X-1, SPEC XEM-1…): LIÊN KẾT XEM — theo dõi nhiệm vụ không cần đăng nhập bằng liên kết có mã riêng.
//   - Quản trị hệ thống tạo / xem danh sách / thu hồi (lien_ket_xem_tao, lien_ket_xem_ds, lien_ket_xem_thu_hoi); người khác và anon bị chặn.
//   - Cơ sở dữ liệu chỉ lưu BĂM của mã; mã chỉ trả một lần lúc tạo. Bảng lien_ket_xem không cấp quyền cho anon / authenticated.
//   - anon chỉ gọi được xem_cong_khai(mã): mã đúng → danh sách nhiệm vụ GỐC với đúng 15 trường cho phép (không ghi chú, vướng mắc, minh chứng, chỉ
//     đạo, id nội bộ); mã sai / hết hạn / đã thu hồi → { hop_le: false }. Phạm vi KET_LUAN chỉ gồm kết luận, thông báo, nghị quyết.
//   - Lượt xem: các lần mở trong 10 phút tính một; tài khoản chỉ xem (0144) mở liên kết không lỗi và không cộng lượt.
// Khoá dữ liệu "XEM-0146"; tài khoản tạm "xem0146_cx"; tự dọn trước và sau.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { adminClient, userClient, anonClient, assertOk, assertDenied, IDS, EMAIL_DOMAIN, SEED_PASSWORD, homNayVN } from './lib.mjs';
import { setupKlFixtures, klSchemaReady } from './fixtures-kl.mjs';

const db = () => adminClient();
const KHOA = 'XEM-0146';
const CX = 'xem0146_cx';
const coMig = async () => !(await anonClient().rpc('xem_cong_khai', { p_ma: 'x' })).error;
const SKIP = !(await klSchemaReady()) ? 'Chưa có migration KL trên project này.' : !(await coMig()) ? 'Chưa có migration 0146.' : false;
const cong = (n) => { const d = new Date(`${homNayVN()}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const TRUONG = ['chu_tri', 'co_quan_trinh', 'don_vi', 'han', 'hoi_nghi', 'linh_vuc', 'loai', 'ma', 'ngay_ban_hanh', 'ngay_hoan_thanh', 'noi_dung', 'so_ky_hieu', 'so_lan_gia_han', 'so_ngay_qua', 'trang_thai'];
const qt = () => userClient('demo_qtht');
const tao = async (ten, phamVi = 'TAT_CA', hetHan = null) => (await qt()).rpc('lien_ket_xem_tao', { p_ten: `${KHOA} ${ten}`, p_pham_vi: phamVi, p_het_han: hetHan });
const xem = (ma, c = anonClient()) => c.rpc('xem_cong_khai', { p_ma: ma });
const dong = async (id) => (await db().from('lien_ket_xem').select('*').eq('id', id).single()).data;
let fx; let vb; let cha; let cxId; const lk = {};

const don = async () => {
  await db().from('lien_ket_xem').delete().like('ten', `${KHOA}%`);
  await db().from('nhat_ky_he_thong').delete().in('hanh_dong', ['tao_lien_ket_xem', 'thu_hoi_lien_ket_xem']).like('doi_tuong', `${KHOA}%`);
  await db().from('nhiem_vu').delete().like('noi_dung', `${KHOA}%`);
  await db().from('van_ban_giao_viec').delete().like('so_ket_luan', `${KHOA}%`);
  const cu = (await db().from('accounts').select('id').eq('username', CX)).data || [];
  for (const a of cu) { await db().from('accounts').delete().eq('id', a.id); await db().auth.admin.deleteUser(a.id); }
};
const viec = async (ma, row = {}) => {
  const r = await db().from('nhiem_vu').insert({ van_ban_id: vb, noi_dung: `${KHOA} ${ma}`, loai_thoi_han_ma: 'CO_HAN_CU_THE', han_xu_ly: cong(40), nganh_ma: 'KINH_TE_TONG_HOP',
    linh_vuc_ma: 'LV08_TAI_CHINH', theo_1400: true, owner_don_vi_ma: 'TONG_HOP', owner_tai_khoan: IDS.cv1, nguoi_theo_doi: IDS.cv1, tao_boi: IDS.pcvp, san_pham_loai: 'BAO_CAO',
    cap_nhan_san_pham: 'TRUONG_PHONG', nguon_nhiem_vu_ma: 'NHIEM_VU_PHAT_SINH', ...row }).select('id, ma').single();
  assertOk(r, `việc ${ma}`); return r.data;
};

describe('0146 — liên kết xem không cần đăng nhập: mã riêng, chỉ các trường cho phép, hết hạn, thu hồi', { skip: SKIP }, () => {
  before(async () => {
    await don();
    fx = await setupKlFixtures();
    const r = await db().from('van_ban_giao_viec').insert({ loai: 'CONG_VAN', so_ket_luan: `${KHOA} CV`, ngay_ban_hanh: cong(-10), ngay_nhan: cong(-9) }).select('id').single();
    assertOk(r, 'văn bản'); vb = r.data.id;
    cha = await viec('việc gốc', { ghi_chu: `${KHOA} GHI-CHU-NOI-BO`, vuong_mac: `${KHOA} VUONG-MAC-NOI-BO`, van_ban_trien_khai: `${KHOA} VB-TRIEN-KHAI` });
    await viec('việc con', { nhiem_vu_cha: cha.id });
  });
  after(don);

  test('1. Quyền: chỉ quản trị hệ thống tạo / xem danh sách / thu hồi; anon và tài khoản thường không đọc được bảng liên kết', async () => {
    const cv1 = await userClient('demo_cv1'); const a = anonClient();
    const p = { p_ten: `${KHOA} thử`, p_pham_vi: 'TAT_CA', p_het_han: null };
    assert.match((await cv1.rpc('lien_ket_xem_tao', p)).error?.message || '', /Chỉ người có quyền quản trị hệ thống tạo được liên kết xem/);
    assert.match((await (await userClient('demo_cvp')).rpc('lien_ket_xem_tao', p)).error?.message || '', /quản trị hệ thống/, 'Chánh Văn phòng không phải quản trị hệ thống');
    assert.match((await cv1.rpc('lien_ket_xem_ds')).error?.message || '', /quản trị hệ thống/);
    assert.ok((await a.rpc('lien_ket_xem_tao', p)).error, 'anon tạo');
    assert.ok((await a.rpc('lien_ket_xem_ds')).error, 'anon xem danh sách');
    for (const [c, ten] of [[a, 'anon'], [cv1, 'chuyên viên'], [await qt(), 'quản trị hệ thống']]) {
      const r = await c.from('lien_ket_xem').select('id').limit(1);
      assert.ok(r.error || (r.data || []).length === 0, `${ten} đọc thẳng bảng lien_ket_xem`);
    }
    const nv = await a.from('v_nhiem_vu').select('id').limit(1);
    assert.ok(nv.error || (nv.data || []).length === 0, 'anon không đọc thẳng được nhiệm vụ (chỉ qua xem_cong_khai)');
  });

  test('2. Tạo: tên bắt buộc, phạm vi hợp lệ, hạn không trước hôm nay; mã 64 ký tự chỉ trả một lần, cơ sở dữ liệu chỉ lưu băm; ghi nhật ký', async () => {
    assert.match(((await (await qt()).rpc('lien_ket_xem_tao', { p_ten: '   ', p_pham_vi: 'TAT_CA', p_het_han: null })).error?.message) || '', /Phải ghi tên gợi nhớ/);
    assert.match((await tao('sai phạm vi', 'KHAC')).error?.message || '', /Phạm vi không hợp lệ/);
    assert.match((await tao('hạn cũ', 'TAT_CA', cong(-1))).error?.message || '', /Hạn dùng không được trước hôm nay/);
    const r = await tao('tất cả'); assertOk(r, 'tạo liên kết');
    assert.match(r.data.ma, /^[0-9a-f]{64}$/); lk.tatCa = r.data;
    const d = await dong(r.data.id);
    assert.ok(!JSON.stringify(d).includes(r.data.ma), 'bảng không lưu mã gốc');
    assert.equal(d.tao_boi, IDS.qtht); assert.equal(d.so_luot_xem, 0); assert.equal(d.thu_hoi_luc, null);
    const ds = await (await qt()).rpc('lien_ket_xem_ds'); assertOk(ds, 'danh sách');
    const toi = ds.data.find((x) => x.id === r.data.id);
    assert.deepEqual([toi.ten, toi.pham_vi, toi.con_hieu_luc, toi.so_luot_xem], [`${KHOA} tất cả`, 'TAT_CA', true, 0]);
    assert.ok(!('ma' in toi) && !('ma_bam' in toi), 'danh sách không trả mã');
    const nk = (await db().from('nhat_ky_he_thong').select('nguoi').eq('hanh_dong', 'tao_lien_ket_xem').eq('doi_tuong', `${KHOA} tất cả`)).data;
    assert.deepEqual(nk.map((x) => x.nguoi), [IDS.qtht]);
  });

  test('3. anon mở bằng mã đúng: đủ nhiệm vụ gốc, đúng 15 trường; không lộ ghi chú, vướng mắc, văn bản triển khai, minh chứng, id; không gồm việc con', async () => {
    const r = await xem(lk.tatCa.ma); assertOk(r, 'anon xem');
    assert.equal(r.data.hop_le, true); assert.equal(r.data.pham_vi, 'TAT_CA'); assert.equal(r.data.hom_nay, homNayVN());
    const goc = (await db().from('nhiem_vu').select('id', { count: 'exact', head: true }).is('nhiem_vu_cha', null)).count;
    assert.equal(r.data.nhiem_vu.length, goc, 'mọi nhiệm vụ gốc');
    r.data.nhiem_vu.forEach((x) => assert.deepEqual(Object.keys(x).sort(), TRUONG, `trường của ${x.ma}`));
    const v = r.data.nhiem_vu.find((x) => x.ma === cha.ma);
    const cv1 = (await db().from('accounts').select('full_name').eq('id', IDS.cv1).single()).data.full_name;
    assert.deepEqual([v.noi_dung, v.loai, v.so_ky_hieu, v.chu_tri, v.han, v.trang_thai, v.ngay_hoan_thanh], [`${KHOA} việc gốc`, 'CONG_VAN', `${KHOA} CV`, cv1, cong(40), 'DANG_THUC_HIEN', null]);
    assert.ok(v.don_vi && v.linh_vuc, 'tên đơn vị chủ trì, lĩnh vực');
    assert.ok(!r.data.nhiem_vu.some((x) => x.noi_dung === `${KHOA} việc con`), 'không gồm việc giao tiếp (việc con)');
    const chu = JSON.stringify(r.data);
    for (const cam of ['GHI-CHU-NOI-BO', 'VUONG-MAC-NOI-BO', 'VB-TRIEN-KHAI', 'Công văn 12/CV-VPTU', cha.id, IDS.cv1, fx.n1]) assert.ok(!chu.includes(cam), `không lộ ${cam}`);
    const n1 = r.data.nhiem_vu.find((x) => x.ma === 'NV-T01'); const n2 = r.data.nhiem_vu.find((x) => x.ma === 'NV-T02');
    assert.ok(['QUA_HAN', 'QUA_HAN_NGHIEM_THU'].includes(n1.trang_thai), `N1: ${n1.trang_thai}`); assert.ok(n1.so_ngay_qua > 0); assert.equal(n1.hoi_nghi, 999);
    assert.deepEqual([n2.trang_thai, n2.ngay_hoan_thanh], ['HOAN_THANH', '2026-08-25']);
  });

  test('4. Lượt xem: lần mở đầu cộng một, các lần trong 10 phút không cộng; tài khoản đã đăng nhập cũng mở được', async () => {
    const d1 = await dong(lk.tatCa.id);
    assert.equal(d1.so_luot_xem, 1); assert.ok(d1.xem_gan_nhat);
    assertOk(await xem(lk.tatCa.ma), 'anon mở lần hai');
    const r = await xem(lk.tatCa.ma, await userClient('demo_cv1')); assertOk(r, 'chuyên viên đã đăng nhập mở'); assert.equal(r.data.hop_le, true);
    assert.equal((await dong(lk.tatCa.id)).so_luot_xem, 1, 'trong 10 phút tính một lượt');
    assertOk(await db().from('lien_ket_xem').update({ xem_gan_nhat: new Date(Date.now() - 11 * 60e3).toISOString() }).eq('id', lk.tatCa.id), 'lùi mốc xem');
    assertOk(await xem(lk.tatCa.ma), 'mở sau 11 phút');
    assert.equal((await dong(lk.tatCa.id)).so_luot_xem, 2);
  });

  test('5. Mã sai, mã ngắn, thiếu mã: chỉ trả { hop_le: false }, không lộ lý do, không cộng lượt', async () => {
    for (const ma of ['0'.repeat(64), lk.tatCa.ma.toUpperCase(), `${lk.tatCa.ma}0`, 'ngan', '', null]) {
      const r = await xem(ma); assertOk(r, `mã ${String(ma).slice(0, 8)}`);
      assert.deepEqual(r.data, { hop_le: false });
    }
    assert.equal((await dong(lk.tatCa.id)).so_luot_xem, 2);
  });

  test('6. Phạm vi "kết luận, thông báo, nghị quyết": không gồm nhiệm vụ theo công văn', async () => {
    const r = await tao('kết luận', 'KET_LUAN'); assertOk(r, 'tạo');
    const x = await xem(r.data.ma); assertOk(x, 'xem'); assert.equal(x.data.pham_vi, 'KET_LUAN');
    assert.ok(!x.data.nhiem_vu.some((v) => v.ma === cha.ma), 'không gồm việc theo công văn');
    assert.ok(x.data.nhiem_vu.some((v) => v.ma === 'NV-T01'), 'gồm việc theo kết luận Ban Thường vụ');
    x.data.nhiem_vu.forEach((v) => assert.ok(['KL_BTV', 'TB_THUONG_TRUC', 'KL_BCH', 'NQ_BCH', 'NQ_TW'].includes(v.loai), `${v.ma}: ${v.loai}`));
  });

  test('7. Hết hạn: liên kết có hạn hôm nay còn dùng được; quá hạn thì không; danh sách ghi hết hiệu lực', async () => {
    const r = await tao('có hạn', 'TAT_CA', homNayVN()); assertOk(r, 'tạo');
    assert.equal((await xem(r.data.ma)).data.hop_le, true, 'ngày cuối vẫn dùng được');
    assertOk(await db().from('lien_ket_xem').update({ het_han: cong(-1) }).eq('id', r.data.id), 'lùi hạn');
    assert.deepEqual((await xem(r.data.ma)).data, { hop_le: false });
    const ds = await (await qt()).rpc('lien_ket_xem_ds'); assertOk(ds, 'danh sách');
    assert.equal(ds.data.find((x) => x.id === r.data.id).con_hieu_luc, false);
  });

  test('8. Thu hồi: lý do bắt buộc, chỉ quản trị hệ thống; thu hồi xong mã không dùng được nữa; thu hồi lần hai bị từ chối; ghi nhật ký', async () => {
    const th = async (c, lyDo) => c.rpc('lien_ket_xem_thu_hoi', { p_id: lk.tatCa.id, p_ly_do: lyDo });
    assert.match((await th(await userClient('demo_cv1'), `${KHOA} thử`)).error?.message || '', /quản trị hệ thống/);
    assert.ok((await th(anonClient(), `${KHOA} thử`)).error, 'anon thu hồi');
    assert.match((await th(await qt(), '  ')).error?.message || '', /Phải ghi lý do thu hồi liên kết/);
    assert.equal((await xem(lk.tatCa.ma)).data.hop_le, true, 'chưa thu hồi');
    assertOk(await th(await qt(), `${KHOA} không còn cần`), 'thu hồi');
    assert.deepEqual((await xem(lk.tatCa.ma)).data, { hop_le: false });
    const d = await dong(lk.tatCa.id);
    assert.ok(d.thu_hoi_luc); assert.equal(d.thu_hoi_boi, IDS.qtht); assert.equal(d.ly_do_thu_hoi, `${KHOA} không còn cần`);
    assert.match((await th(await qt(), `${KHOA} lần hai`)).error?.message || '', /đã thu hồi từ trước/);
    const nk = (await db().from('nhat_ky_he_thong').select('chi_tiet').eq('hanh_dong', 'thu_hoi_lien_ket_xem').eq('doi_tuong', `${KHOA} tất cả`)).data;
    assert.equal(nk.length, 1); assert.equal(nk[0].chi_tiet.ly_do, `${KHOA} không còn cần`);
  });

  test('9. Tài khoản chỉ xem (0144) đang đăng nhập mở liên kết: không lỗi, không cộng lượt xem', async () => {
    const u = await db().auth.admin.createUser({ email: `${CX}@${EMAIL_DOMAIN}`, password: SEED_PASSWORD, email_confirm: true });
    assert.equal(u.error, null, `tạo tài khoản tạm: ${u.error?.message}`); cxId = u.data.user.id;
    assertOk(await db().from('accounts').insert({ id: cxId, username: CX, full_name: `${KHOA} chỉ xem`, role_group: 'A3', position_title: 'Chỉ xem (test)', department: null,
      is_chief: false, must_change_password: false, is_system: false, chi_xem: true }), 'hồ sơ chỉ xem');
    const r = await tao('cho tài khoản chỉ xem'); assertOk(r, 'tạo');
    const x = await xem(r.data.ma, await userClient(CX)); assertOk(x, 'tài khoản chỉ xem mở liên kết');
    assert.equal(x.data.hop_le, true);
    assert.equal((await dong(r.data.id)).so_luot_xem, 0, 'không ghi lượt xem (chốt ghi của tài khoản chỉ xem)');
    assertDenied(await (await userClient(CX)).rpc('lien_ket_xem_tao', { p_ten: `${KHOA} cx`, p_pham_vi: 'TAT_CA', p_het_han: null }), 'tài khoản chỉ xem tạo liên kết');
  });
});
