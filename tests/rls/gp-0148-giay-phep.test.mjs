// 0148 (v3.40, chủ dự án duyệt kế hoạch 9/12/2026 — docs/BO-CAI.md đợt 1, SPEC GP-1…GP-7): GIẤY PHÉP của bộ cài bàn giao cho đơn vị khác.
//   - Bảng giay_phep: chỉ quản trị hệ thống đọc; không ai ghi thẳng (kể cả quản trị hệ thống); anon không đọc, không gọi hàm nào.
//   - gp_cap / gp_khoa / gp_mo / gp_gia_han / gp_dat_lai: chỉ quản trị hệ thống; lý do bắt buộc; ghi nhật ký hệ thống.
//   - gp_may_chu_kiem_ma / kich_hoat / kiem_tra: chỉ service_role (Edge Function bo-cai-uy-quyen) gọi được.
//   - Một mã gắn với một lần cài; khoá, hết hạn thì không còn hiệu lực; cho cài lại thì mã cài đặt cũ mất hiệu lực.
// Chỉ chạy trên Supabase cục bộ (CI). Khoá dữ liệu "GP-0148"; tự dọn trước và sau.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { adminClient, userClient, anonClient, assertOk, assertDenied, CHI_CUC_BO, homNayVN } from './lib.mjs';

const db = () => adminClient();
const TEN = 'GP-0148 Đơn vị thử';
const MAU_MA = /^HTQT-[0-9A-F]{5}-[0-9A-F]{5}-[0-9A-F]{5}-[0-9A-F]{5}$/;
const coMig = async () => !(await db().from('giay_phep').select('id').limit(1)).error;
const SKIP = !(await coMig()) ? 'Chưa có migration 0148.' : CHI_CUC_BO;
const ngay = (lech) => new Date(Date.parse(`${homNayVN()}T00:00:00Z`) + lech * 86400e3).toISOString().slice(0, 10);
const don = async () => {
  await db().from('giay_phep').delete().like('ten_don_vi', 'GP-0148%');
  await db().from('nhat_ky_he_thong').delete().like('doi_tuong', 'GP-0148%');
};
const mayChu = async (ham, thamSo) => { const r = await db().rpc(ham, thamSo); assertOk(r, ham); return r.data; };
let qt; let cv; let gp;

describe('0148 — giấy phép của bộ cài: quản trị hệ thống quản lý, hàm cấp phép chỉ service_role gọi', { skip: SKIP }, () => {
  before(async () => { await don(); qt = await userClient('demo_qtht'); cv = await userClient('demo_cv1'); });
  after(don);

  test('1. Người không phải quản trị hệ thống và anon: không đọc, không cấp, không gọi hàm của máy chủ cấp phép', async () => {
    assertDenied(await cv.rpc('gp_cap', { p_ten_don_vi: TEN }), 'chuyên viên cấp giấy phép');
    assertDenied(await anonClient().rpc('gp_cap', { p_ten_don_vi: TEN }), 'anon cấp giấy phép');
    for (const [ten, c] of [['chuyên viên', cv], ['quản trị hệ thống', qt], ['anon', anonClient()]]) {
      assertDenied(await c.rpc('gp_may_chu_kiem_ma', { p_ma: 'x' }), `${ten} gọi gp_may_chu_kiem_ma`);
      assertDenied(await c.rpc('gp_may_chu_kich_hoat', { p_ma: 'x' }), `${ten} gọi gp_may_chu_kich_hoat`);
      assertDenied(await c.rpc('gp_may_chu_kiem_tra', { p_ma_cai_dat: '123e4567-e89b-42d3-a456-426614174000' }), `${ten} gọi gp_may_chu_kiem_tra`);
    }
    const a = await anonClient().from('giay_phep').select('id').limit(1);
    assert.ok(a.error || (a.data || []).length === 0, 'anon đọc giay_phep: phải bị chặn hoặc rỗng');
  });

  test('2. Quản trị hệ thống cấp mã: mã đúng dạng, đọc được danh sách, có nhật ký; người khác không thấy dòng nào; không ai ghi thẳng', async () => {
    const r = await qt.rpc('gp_cap', { p_ten_don_vi: `  ${TEN}  `, p_het_han: null, p_ghi_chu: 'ghi chú thử' });
    assertOk(r, 'gp_cap'); gp = r.data;
    assert.match(gp.ma, MAU_MA);
    assert.equal(gp.ten_don_vi, TEN);
    assert.equal(gp.bi_khoa, false); assert.equal(gp.ma_cai_dat, null);
    const ds = await qt.from('giay_phep').select('id, ma').eq('id', gp.id); assertOk(ds, 'quản trị đọc'); assert.equal(ds.data.length, 1);
    const kh = await cv.from('giay_phep').select('id').eq('id', gp.id); assert.ok(kh.error || kh.data.length === 0, 'chuyên viên không thấy giấy phép');
    const nk = await db().from('nhat_ky_he_thong').select('hanh_dong, chi_tiet').eq('hanh_dong', 'giay_phep_cap').eq('doi_tuong', TEN);
    assert.equal(nk.data.length, 1); assert.equal(nk.data[0].chi_tiet.giay_phep_id, gp.id);
    assertDenied(await qt.from('giay_phep').update({ bi_khoa: true }).eq('id', gp.id).select(), 'quản trị sửa thẳng bảng');
    assertDenied(await qt.from('giay_phep').insert({ ma: 'TU-GHI-THANG-1', ten_don_vi: `${TEN} 2` }).select(), 'quản trị thêm thẳng vào bảng');
    assertDenied(await qt.from('giay_phep').delete().eq('id', gp.id).select(), 'quản trị xoá thẳng');
    assert.ok((await qt.rpc('gp_cap', { p_ten_don_vi: 'ab' })).error, 'tên quá ngắn bị từ chối');
    assert.ok((await qt.rpc('gp_cap', { p_ten_don_vi: `${TEN} quá hạn`, p_het_han: ngay(-1) })).error, 'hạn trước hôm nay bị từ chối');
  });

  test('3. Kiểm mã, kích hoạt (một mã một lần cài), hỏi lại định kỳ bằng mã cài đặt', async () => {
    assert.deepEqual(await mayChu('gp_may_chu_kiem_ma', { p_ma: 'HTQT-KHONG-CO-MA-NAY' }), { hop_le: false, ly_do: 'khong-thay' });
    const k = await mayChu('gp_may_chu_kiem_ma', { p_ma: ` ${gp.ma} ` });
    assert.deepEqual(k, { hop_le: true, ten_don_vi: TEN, het_han: null, da_kich_hoat: false });
    const kh = await mayChu('gp_may_chu_kich_hoat', { p_ma: gp.ma, p_thong_tin: { ten_don_vi: 'Đơn vị nhập khi cài', phien_ban: '1.0.0' } });
    assert.equal(kh.ok, true); assert.match(kh.ma_cai_dat, /^[0-9a-f-]{36}$/);
    gp.ma_cai_dat = kh.ma_cai_dat;
    assert.deepEqual(await mayChu('gp_may_chu_kich_hoat', { p_ma: gp.ma }), { ok: false, ly_do: 'da-kich-hoat' });
    assert.deepEqual(await mayChu('gp_may_chu_kich_hoat', { p_ma: gp.ma, p_ma_cai_dat: '123e4567-e89b-42d3-a456-426614174000' }), { ok: false, ly_do: 'da-kich-hoat' });
    // Bộ cài chạy lại / báo địa chỉ sau khi cài xong: cùng mã cài đặt thì được, thông tin được bổ sung.
    const lai = await mayChu('gp_may_chu_kich_hoat', { p_ma: gp.ma, p_ma_cai_dat: gp.ma_cai_dat, p_thong_tin: { dia_chi: 'https://don-vi-thu.pages.dev' } });
    assert.equal(lai.ma_cai_dat, gp.ma_cai_dat);
    const dong = (await db().from('giay_phep').select('thong_tin_cai, kich_hoat_luc, so_lan_kiem').eq('id', gp.id).single()).data;
    assert.deepEqual(dong.thong_tin_cai, { ten_don_vi: 'Đơn vị nhập khi cài', phien_ban: '1.0.0', dia_chi: 'https://don-vi-thu.pages.dev' });
    assert.ok(dong.kich_hoat_luc); assert.equal(dong.so_lan_kiem, 0);
    assert.equal((await db().from('nhat_ky_he_thong').select('id').eq('hanh_dong', 'giay_phep_kich_hoat').eq('doi_tuong', TEN)).data.length, 1);
    assert.deepEqual(await mayChu('gp_may_chu_kiem_tra', { p_ma_cai_dat: gp.ma_cai_dat }), { hieu_luc: true, het_han: null, ten_don_vi: TEN });
    await mayChu('gp_may_chu_kiem_tra', { p_ma_cai_dat: gp.ma_cai_dat });
    const sau = (await db().from('giay_phep').select('so_lan_kiem, kiem_cuoi_luc').eq('id', gp.id).single()).data;
    assert.equal(sau.so_lan_kiem, 2); assert.ok(sau.kiem_cuoi_luc);
    assert.deepEqual(await mayChu('gp_may_chu_kiem_tra', { p_ma_cai_dat: '123e4567-e89b-42d3-a456-426614174000' }), { hieu_luc: false, ly_do: 'khong-thay' });
    assert.deepEqual(await mayChu('gp_may_chu_kiem_tra', { p_ma_cai_dat: null }), { hieu_luc: false, ly_do: 'khong-thay' });
  });

  test('4. Khoá, mở khoá: lý do bắt buộc; đang khoá thì mã và lần cài đều không còn hiệu lực', async () => {
    assertDenied(await cv.rpc('gp_khoa', { p_id: gp.id, p_ly_do: 'chuyên viên thử khoá' }), 'chuyên viên khoá');
    assert.match((await qt.rpc('gp_khoa', { p_id: gp.id, p_ly_do: ' ' })).error.message, /Phải ghi lý do/);
    const r = await qt.rpc('gp_khoa', { p_id: gp.id, p_ly_do: 'GP-0148 thử khoá' }); assertOk(r, 'gp_khoa');
    assert.equal(r.data.bi_khoa, true); assert.equal(r.data.ly_do_khoa, 'GP-0148 thử khoá');
    assert.deepEqual(await mayChu('gp_may_chu_kiem_tra', { p_ma_cai_dat: gp.ma_cai_dat }), { hieu_luc: false, ly_do: 'khoa' });
    assert.deepEqual(await mayChu('gp_may_chu_kiem_ma', { p_ma: gp.ma }), { hop_le: false, ly_do: 'khoa' });
    assert.deepEqual(await mayChu('gp_may_chu_kich_hoat', { p_ma: gp.ma, p_ma_cai_dat: gp.ma_cai_dat }), { ok: false, ly_do: 'khoa' });
    assertOk(await qt.rpc('gp_mo', { p_id: gp.id, p_ly_do: 'GP-0148 thử mở' }), 'gp_mo');
    assert.equal((await mayChu('gp_may_chu_kiem_tra', { p_ma_cai_dat: gp.ma_cai_dat })).hieu_luc, true);
    const nk = (await db().from('nhat_ky_he_thong').select('hanh_dong, chi_tiet').eq('doi_tuong', TEN).in('hanh_dong', ['giay_phep_khoa', 'giay_phep_mo'])).data;
    assert.deepEqual(nk.map((n) => n.hanh_dong).sort(), ['giay_phep_khoa', 'giay_phep_mo']);
    assert.ok(nk.every((n) => /^GP-0148 thử/.test(n.chi_tiet.ly_do)));
  });

  test('5. Hạn dùng: quá hạn thì hết hiệu lực; gia hạn tới ngày mới hoặc bỏ thời hạn; không gia hạn về trước hôm nay', async () => {
    assertOk(await db().from('giay_phep').update({ het_han: ngay(-1) }).eq('id', gp.id), 'đặt hạn hôm qua (service_role)');
    assert.deepEqual(await mayChu('gp_may_chu_kiem_tra', { p_ma_cai_dat: gp.ma_cai_dat }), { hieu_luc: false, ly_do: 'het-han' });
    assert.deepEqual(await mayChu('gp_may_chu_kiem_ma', { p_ma: gp.ma }), { hop_le: false, ly_do: 'het-han' });
    assert.match((await qt.rpc('gp_gia_han', { p_id: gp.id, p_het_han: ngay(-1), p_ly_do: 'GP-0148 gia hạn sai' })).error.message, /không được trước hôm nay/);
    const r = await qt.rpc('gp_gia_han', { p_id: gp.id, p_het_han: ngay(0), p_ly_do: 'GP-0148 gia hạn tới hôm nay' }); assertOk(r, 'gp_gia_han');
    assert.equal(r.data.het_han, ngay(0));
    assert.deepEqual(await mayChu('gp_may_chu_kiem_tra', { p_ma_cai_dat: gp.ma_cai_dat }), { hieu_luc: true, het_han: ngay(0), ten_don_vi: TEN });   // hạn hôm nay: còn hiệu lực hết ngày
    assertOk(await qt.rpc('gp_gia_han', { p_id: gp.id, p_het_han: null, p_ly_do: 'GP-0148 bỏ thời hạn' }), 'gp_gia_han không thời hạn');
    assert.equal((await mayChu('gp_may_chu_kiem_tra', { p_ma_cai_dat: gp.ma_cai_dat })).het_han, null);
    const nk = (await db().from('nhat_ky_he_thong').select('chi_tiet').eq('doi_tuong', TEN).eq('hanh_dong', 'giay_phep_gia_han')).data;
    assert.equal(nk.length, 2);
  });

  test('6. Cho cài lại: mã cài đặt cũ mất hiệu lực, lần kích hoạt sau được mã cài đặt mới', async () => {
    assertDenied(await cv.rpc('gp_dat_lai', { p_id: gp.id, p_ly_do: 'chuyên viên thử' }), 'chuyên viên cho cài lại');
    const r = await qt.rpc('gp_dat_lai', { p_id: gp.id, p_ly_do: 'GP-0148 cho cài lại' }); assertOk(r, 'gp_dat_lai');
    assert.equal(r.data.ma_cai_dat, null); assert.equal(r.data.so_lan_kiem, 0);
    assert.deepEqual(await mayChu('gp_may_chu_kiem_tra', { p_ma_cai_dat: gp.ma_cai_dat }), { hieu_luc: false, ly_do: 'khong-thay' });
    const moi = await mayChu('gp_may_chu_kich_hoat', { p_ma: gp.ma, p_ma_cai_dat: gp.ma_cai_dat });   // bộ cài cũ gửi kèm mã cài đặt cũ: vẫn được cấp mã mới
    assert.equal(moi.ok, true); assert.notEqual(moi.ma_cai_dat, gp.ma_cai_dat);
    assert.equal((await mayChu('gp_may_chu_kiem_tra', { p_ma_cai_dat: moi.ma_cai_dat })).hieu_luc, true);
    assert.match((await qt.rpc('gp_dat_lai', { p_id: '00000000-0000-4000-8000-000000000000', p_ly_do: 'GP-0148 không có' })).error.message, /Không tìm thấy giấy phép/);
  });
});
