// 0144 (v3.38, chủ dự án duyệt 8/12/2026 — CAU-HOI X-2, SPEC TK-CX): tài khoản CHỈ XEM (accounts.chi_xem) — ngoại lệ thứ năm của quy tắc 7.
// ĐỌC: mọi nhiệm vụ cùng lịch sử, chỉ đạo, minh chứng, văn bản (như thư ký Thường trực ở phía đọc; không phụ thuộc cấu hình xem toàn bộ), mọi việc
// trong_pham_vi = false; tập đọc trùng chuẩn đối chiếu kl_tham_chieu_pham_vi. GHI: bị chặn ở cơ sở dữ liệu — trigger aa_chan_ghi_chi_xem trên MỌI
// bảng public (kể cả lệnh ghi nằm trong hàm SECURITY DEFINER, kể cả câu lệnh không đụng dòng nào), ba policy RESTRICTIVE trên storage.objects.
// Ngoại lệ có chủ đích: bảng accounts (đặt xong mật khẩu lần đầu, hồ sơ, tuỳ chọn của chính mình) và nhat_ky_dang_nhap.
// Ràng buộc: chi_xem chỉ đi với vai A3, không kèm thư ký Thường trực / quản trị hệ thống / Chánh Văn phòng.
// Tài khoản tạm "tk0144_xem" (tạo bằng service_role, mật khẩu seed); khoá dữ liệu "TK-0144"; tự dọn trước và sau.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { adminClient, userClient, anonClient, assertOk, assertDenied, songSong, IDS, EMAIL_DOMAIN, SEED_PASSWORD } from './lib.mjs';
import { setupKlFixtures, klSchemaReady } from './fixtures-kl.mjs';

const db = () => adminClient();
const KHOA = 'TK-0144';
const XEM = 'tk0144_xem';
const CAU_CHAN = /Tài khoản chỉ xem không thay đổi được dữ liệu/;
const coMig = async () => !(await db().rpc('kl_bang_thieu_chan_ghi')).error;
const SKIP = !(await klSchemaReady()) ? 'Chưa có migration KL trên project này.' : !(await coMig()) ? 'Chưa có migration 0144.' : false;
let fx; let xemId;
const xem = () => userClient(XEM);
const BANG_DOC = ['nhiem_vu', 'v_nhiem_vu', 'van_ban_giao_viec', 'lich_su', 'chi_dao', 'minh_chung', 'canh_bao', 'dinh_chinh'];

// Đọc đủ mọi dòng theo trang 1000 (max_rows của PostgREST); truy vấn truyền vào đã sắp theo id để các trang không trùng, không sót.
async function tatCa(taoTruyVan, label) {
  const kq = [];
  for (let i = 0; ; i += 1000) {
    const r = await taoTruyVan().range(i, i + 999);
    assertOk(r, label); kq.push(...r.data);
    if (r.data.length < 1000) return kq;
  }
}
const don = async () => {
  const cu = (await db().from('accounts').select('id').eq('username', XEM)).data || [];
  await db().from('direct_messages').delete().like('content', `${KHOA}%`);
  await db().from('nhiem_vu').delete().like('noi_dung', `${KHOA}%`);
  await db().from('van_ban_giao_viec').delete().like('so_ket_luan', `${KHOA}%`);
  for (const a of cu) {
    await db().storage.from('anh-ho-so').remove([`${a.id}/${KHOA}.png`]).catch(() => null);
    await db().from('accounts').delete().eq('id', a.id); await db().auth.admin.deleteUser(a.id);
  }
};

describe('0144 — tài khoản chỉ xem: đọc toàn bộ nhiệm vụ, mọi lệnh ghi bị chặn ở cơ sở dữ liệu', { skip: SKIP }, () => {
  before(async () => {
    await don();
    fx = await setupKlFixtures();
    const u = await db().auth.admin.createUser({ email: `${XEM}@${EMAIL_DOMAIN}`, password: SEED_PASSWORD, email_confirm: true });
    assert.equal(u.error, null, `tạo tài khoản tạm: ${u.error?.message}`); xemId = u.data.user.id;
    assertOk(await db().from('accounts').insert({ id: xemId, username: XEM, full_name: `${KHOA} Tài khoản chỉ xem`, role_group: 'A3', position_title: 'Chỉ xem (test)',
      department: null, is_chief: false, must_change_password: true, is_system: false, chi_xem: true }), 'hồ sơ tài khoản chỉ xem');
  });
  after(don);

  test('1. Ràng buộc: chỉ xem chỉ đi với vai A3; không kèm thư ký Thường trực, quản trị hệ thống, Chánh Văn phòng; quản trị không cấp cờ được', async () => {
    const sua = (p) => db().from('accounts').update(p).eq('id', xemId);
    for (const [p, ten] of [[{ role_group: 'A1' }, 'đổi vai'], [{ thu_ky_thuong_truc: true }, 'thư ký Thường trực'], [{ quan_tri_he_thong: true }, 'quản trị hệ thống'],
      [{ is_chief: true }, 'Chánh Văn phòng'], [{ toan_quyen: true }, 'toàn quyền'], [{ is_system: true }, 'tài khoản hệ thống']]) {
      const r = await sua(p);
      assert.equal(r.error?.code, '23514', `${ten}: phải vi phạm ràng buộc accounts_chi_xem_check — ${r.error?.message}`);
    }
    const co = await (await userClient('demo_qtht')).rpc('admin_dat_co', { p_username: XEM, p_co: 'thu_ky_thuong_truc', p_bat: true, p_ly_do: `${KHOA} thử cấp` });
    assert.ok(co.error, 'quản trị hệ thống cấp thư ký Thường trực cho tài khoản chỉ xem phải bị từ chối');
    const tk = (await db().from('accounts').select('role_group, chi_xem, thu_ky_thuong_truc, quan_tri_he_thong, is_chief').eq('id', xemId).single()).data;
    assert.deepEqual(tk, { role_group: 'A3', chi_xem: true, thu_ky_thuong_truc: false, quan_tri_he_thong: false, is_chief: false });
  });

  test('2. Đọc: thấy mọi nhiệm vụ (trùng chuẩn đối chiếu), mọi việc trong_pham_vi = false; danh bạ có cột chi_xem; anon không đọc được gì', async () => {
    const c = await xem();
    const [r, ...doc] = await songSong([() => db().rpc('kl_tham_chieu_pham_vi', { p_nguoi: xemId }), ...BANG_DOC.map((b) => () => tatCa(() => c.from(b).select('id').order('id'), b))]);
    assertOk(r, 'tham chiếu');
    const goc = Object.fromEntries(r.data.map((x) => [x.bang, x.ids]));
    for (const [k, b] of BANG_DOC.entries()) {
      const moi = new Set(doc[k].map((x) => String(x.id))); const cu = new Set(goc[b] || []);
      assert.deepEqual([[...moi].filter((x) => !cu.has(x)).length, [...cu].filter((x) => !moi.has(x)).length], [0, 0], `${b}: đọc ${moi.size} dòng, chuẩn ${cu.size}`);
    }
    const tatCaViec = await tatCa(() => db().from('nhiem_vu').select('id').order('id'), 'đếm bằng service_role');
    assert.equal(doc[0].length, tatCaViec.length, 'thấy đủ mọi nhiệm vụ của hệ thống');
    assert.ok(doc[0].some((x) => x.id === fx.n4), 'cả việc của phòng khác');
    const pv = await tatCa(() => c.from('v_nhiem_vu').select('id, trong_pham_vi').eq('trong_pham_vi', true).order('id'), 'việc trong phạm vi');
    assert.equal(pv.length, 0, 'không việc nào thuộc phạm vi xử lý');
    const toi = await c.from('accounts_public').select('username, role_group, chi_xem, da_xoa').eq('id', xemId).single();
    assertOk(toi, 'đọc hồ sơ của mình'); assert.equal(toi.data.chi_xem, true);
    const cv1 = await (await userClient('demo_cv1')).from('accounts_public').select('chi_xem').eq('id', xemId).single();
    assertOk(cv1, 'cán bộ khác đọc cột chi_xem'); assert.equal(cv1.data.chi_xem, true);
    const a = await anonClient().from('v_nhiem_vu').select('id').limit(1);
    assert.ok(a.error || (a.data || []).length === 0, 'anon không đọc được nhiệm vụ');
  });

  test('3. Ghi qua hàm SECURITY DEFINER bị chặn bằng chốt của tài khoản chỉ xem (kể cả câu lệnh không đụng dòng nào)', async () => {
    const c = await xem();
    const kq = await songSong([
      () => c.rpc('tin_he_thong_doc_het', { p_muc: 'BIET' }),
      () => c.rpc('mark_messages_read', { p_peer_id: IDS.cv1 }),
      () => c.rpc('nvq_tin_da_doc', { p_nv: fx.n1 }),
    ]);
    kq.forEach((r, i) => { assert.equal(r.error?.code, '42501', `lệnh ${i + 1}: ${r.error?.message}`); assert.match(r.error.message, CAU_CHAN, `lệnh ${i + 1}`); });
    const cv1 = await (await userClient('demo_cv1')).rpc('tin_he_thong_doc_het', { p_muc: 'BIET' });
    assertOk(cv1, 'tài khoản thường không bị ảnh hưởng');
  });

  test('4. Các thao tác nghiệp vụ đều bị từ chối, dữ liệu không đổi: giao việc, nhận việc, nộp minh chứng, chỉ đạo, gửi tin, ghi thẳng bảng', async () => {
    const c = await xem();
    const truoc = (await db().from('nhiem_vu').select('id', { count: 'exact', head: true })).count;
    const vb = { loai: 'CONG_VAN', so_ket_luan: `${KHOA} CV`, ngay_ban_hanh: '2026-11-01', ngay_nhan: '2026-11-01' };
    const kq = await songSong([
      () => c.rpc('giao_viec', { p: { van_ban_id: null, van_ban: vb, noi_dung: `${KHOA} giao thử`, san_pham_loai: 'BAO_CAO', han_xu_ly: '2027-01-15',
        nguon_nhiem_vu_ma: 'NHIEM_VU_PHAT_SINH', owner_don_vi_ma: 'TONG_HOP', owner_tai_khoan: IDS.cv1 } }),
      () => c.rpc('xac_nhan_nhan_viec', { p_id: fx.n1 }),
      () => c.rpc('nop_minh_chung', { p: { nhiem_vu_id: fx.n1, so_hieu: `${KHOA}-01`, ngay_van_ban: '2026-11-02', cap_nhan: 'TRUONG_PHONG', trich_yeu: `${KHOA} thử`, mo_ta_ket_qua: 'thử' } }),
      () => c.rpc('chi_dao_gui', { p: { nhiem_vu_id: fx.n1, loai: 'DON_DOC', noi_dung: `${KHOA} thử` } }),
      () => c.rpc('chi_dao_danh_dau_doc', { p_nhiem_vu: fx.n1 }),
      () => c.from('direct_messages').insert({ sender_id: xemId, receiver_id: IDS.cv1, content: `${KHOA} tin thử` }),
      () => c.from('nhiem_vu').update({ ghi_chu: `${KHOA} sửa thẳng` }).eq('id', fx.n1).select('id'),
      () => c.from('nhiem_vu').delete().eq('id', fx.n1).select('id'),
    ]);
    const ten = ['giao_viec', 'xac_nhan_nhan_viec', 'nop_minh_chung', 'chi_dao_gui', 'chi_dao_danh_dau_doc', 'gửi tin', 'sửa thẳng nhiem_vu', 'xoá thẳng nhiem_vu'];
    kq.forEach((r, i) => assert.ok(r.error || (r.data || []).length === 0, `${ten[i]}: phải bị từ chối hoặc không đụng dòng nào`));
    kq.slice(0, 6).forEach((r, i) => assert.ok(r.error, `${ten[i]}: phải báo lỗi — ${JSON.stringify(r.data)}`));
    assert.equal((await db().from('nhiem_vu').select('id', { count: 'exact', head: true })).count, truoc, 'không thêm, không mất nhiệm vụ');
    assert.equal(((await db().from('direct_messages').select('id').like('content', `${KHOA}%`)).data || []).length, 0, 'không có tin nào được gửi');
    const n1 = (await db().from('nhiem_vu').select('ghi_chu').eq('id', fx.n1).single()).data;
    assert.ok(!String(n1.ghi_chu || '').includes(KHOA), 'ghi chú không đổi');
    assert.equal(((await db().from('minh_chung').select('id').eq('so_hieu', `${KHOA}-01`)).data || []).length, 0, 'không có minh chứng');
  });

  test('5. Tệp: không tải lên được ở kho nào (kể cả thư mục ảnh hồ sơ của chính mình)', async () => {
    const c = await xem(); const png = () => new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], { type: 'image/png' });
    const anh = await c.storage.from('anh-ho-so').upload(`${xemId}/${KHOA}.png`, png(), { contentType: 'image/png' });
    assert.ok(anh.error, 'ảnh hồ sơ: phải bị chặn');
    const mc = await c.storage.from('minh-chung').upload(`${fx.n1}/${KHOA}.pdf`, new Blob(['%PDF-1.4 thu'], { type: 'application/pdf' }), { contentType: 'application/pdf' });
    assert.ok(mc.error, 'kho minh chứng: phải bị chặn');
    const coTep = await db().storage.from('anh-ho-so').list(xemId);
    assert.equal((coTep.data || []).length, 0, 'không có tệp nào được ghi');
  });

  test('6. Việc của chính tài khoản vẫn làm được: ghi nhận đăng nhập, đặt xong mật khẩu lần đầu, số điện thoại, tuỳ chọn', async () => {
    const c = await xem();
    assertOk(await c.rpc('ghi_nhan_dang_nhap'), 'ghi nhận đăng nhập (bảng nhat_ky_dang_nhap không gắn chốt)');
    assert.ok(((await db().from('nhat_ky_dang_nhap').select('tai_khoan').eq('tai_khoan', xemId)).data || []).length >= 1, 'có dòng nhật ký đăng nhập');
    assertOk(await c.rpc('xoa_co_doi_mat_khau'), 'đặt xong mật khẩu lần đầu');
    assertOk(await c.rpc('cap_nhat_ho_so', { p_dien_thoai: '0206 385 0000', p_anh_url: null }), 'số điện thoại');
    assertOk(await c.rpc('dat_tuy_chon', { p_tuy_chon: { am_chuong: true } }), 'tuỳ chọn');
    const tk = (await db().from('accounts').select('must_change_password, dien_thoai, tuy_chon').eq('id', xemId).single()).data;
    assert.equal(tk.must_change_password, false); assert.equal(tk.dien_thoai, '0206 385 0000'); assert.equal(tk.tuy_chon?.am_chuong, true);
    const ten = await c.from('accounts').update({ full_name: `${KHOA} tự đổi tên` }).eq('id', xemId).select('id');
    assert.ok(ten.error || (ten.data || []).length === 0, 'không tự sửa họ tên qua bảng');
    assert.equal((await db().from('accounts').select('full_name').eq('id', xemId).single()).data.full_name, `${KHOA} Tài khoản chỉ xem`);
  });

  test('7. Tài khoản chỉ xem không nhận nhiệm vụ: ghi tên làm chủ trì, người theo dõi, người được thay mặt đều bị từ chối (kể cả bằng quyền dịch vụ)', async () => {
    const dong = (them) => db().from('nhiem_vu').insert({ van_ban_id: fx.hn, noi_dung: `${KHOA} giao cho chỉ xem`, loai_thoi_han_ma: 'CO_HAN_CU_THE', han_xu_ly: '2027-01-15',
      nganh_ma: 'KINH_TE_TONG_HOP', linh_vuc_ma: 'LV08_TAI_CHINH', theo_1400: true, owner_don_vi_ma: 'TONG_HOP', owner_tai_khoan: IDS.cv1, nguoi_theo_doi: IDS.cv1, tao_boi: IDS.pcvp,
      san_pham_loai: 'BAO_CAO', cap_nhan_san_pham: 'TRUONG_PHONG', nguon_nhiem_vu_ma: 'NHIEM_VU_PHAT_SINH', ...them }).select('id');
    const chuTri = await dong({ owner_tai_khoan: xemId, nguoi_theo_doi: xemId });   // chốt sẵn có (chủ trì phải thuộc phòng của đơn vị) hoặc chốt mới
    assert.equal(chuTri.error?.code, '22023', `chủ trì: ${chuTri.error?.message}`);
    const thayMat = await dong({ giao_thay_mat_cho: xemId });
    assert.equal(thayMat.error?.code, '22023', `người được thay mặt: ${thayMat.error?.message}`);
    assert.match(thayMat.error.message, /Tài khoản chỉ xem không nhận nhiệm vụ/);
    const doi = await db().from('nhiem_vu').update({ giao_thay_mat_cho: xemId }).eq('id', fx.n1).select('id');
    assert.match(doi.error?.message || '', /Tài khoản chỉ xem không nhận nhiệm vụ/, 'ghi tên tài khoản chỉ xem vào việc có sẵn');
    assert.equal((await db().from('nhiem_vu').select('giao_thay_mat_cho').eq('id', fx.n1).single()).data.giao_thay_mat_cho, null, 'việc có sẵn không đổi');
    assert.equal(((await db().from('nhiem_vu').select('id').like('noi_dung', `${KHOA}%`)).data || []).length, 0, 'không dòng nào được ghi');
  });

  test('8. Mọi bảng public đều có chốt ghi (trừ accounts, nhat_ky_dang_nhap); hàm kiểm chỉ service_role gọi được', async () => {
    const r = await db().rpc('kl_bang_thieu_chan_ghi');
    assertOk(r, 'kl_bang_thieu_chan_ghi');
    assert.deepEqual(r.data, [], `bảng thiếu trigger aa_chan_ghi_chi_xem (migration thêm bảng phải gọi kl_gan_chan_ghi_chi_xem): ${r.data}`);
    assertDenied(await (await xem()).rpc('kl_bang_thieu_chan_ghi'), 'tài khoản chỉ xem');
    assertDenied(await (await userClient('demo_cvp')).rpc('kl_bang_thieu_chan_ghi'), 'Chánh Văn phòng');
    assert.ok((await anonClient().rpc('me_chi_xem')).error, 'anon không gọi được me_chi_xem');
    const la = await (await xem()).rpc('me_chi_xem'); assertOk(la, 'me_chi_xem'); assert.equal(la.data, true);
    const kh = await (await userClient('demo_cv1')).rpc('me_chi_xem'); assertOk(kh, 'me_chi_xem cv1'); assert.equal(kh.data, false);
  });
});
