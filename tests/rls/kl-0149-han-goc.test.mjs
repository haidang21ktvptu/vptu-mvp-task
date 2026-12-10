// 0149–0152 (v3.42 — CAU-HOI Z-6, Z-8, Z-9; chủ dự án chốt 10/12/2026): HẠN BAN ĐẦU (han_goc) là căn cứ xét hoàn thành đúng hạn, chậm. Kiểm (CI cục bộ):
// (1) hạn lúc giao là hạn ban đầu; điều chỉnh hạn không đổi hạn ban đầu — hoàn thành trong hạn mới nhưng sau hạn ban đầu là TRE theo hạn ban đầu;
// (2) người dùng không sửa thẳng được han_goc / han_bo_sung; lịch sử không ghi hai cột; (3) hạn đầu tiên điền sau khi giao là hạn ban đầu; sửa thẳng
// trong cơ sở dữ liệu (đính chính) đổi theo khi chưa điều chỉnh hạn; bỏ hạn thì không còn hạn ban đầu (0152); hạn "Ký ban hành"; (4) bo_sung_chuyen_doi: hạn bổ sung mang dấu QUAN_TRI (không
// xét), han_goc ghi ngày / KHONG, ngay_hoan_thanh thay ngày ước tính và bỏ dấu, ngày người dùng ghi thì giữ, việc đang làm bỏ qua, dòng lỗi; (5) nhập
// tệp gửi han_tu_dien → dấu NHAP_TEP. Ngày tính theo hôm nay (giờ Việt Nam). Khoá "KL-0149"; cờ tạm của demo_e2e_tq khôi phục ở before / after; tự dọn.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { adminClient, userClient, assertOk, IDS, homNayVN, CHI_CUC_BO } from './lib.mjs';
import { klSchemaReady } from './fixtures-kl.mjs';

const db = () => adminClient();
const KHOA = 'KL-0149';
const TQ = '00000000-0000-4000-8000-000000000020';   // demo_e2e_tq — toàn quyền (cờ tạm)
const coCot = async () => !(await db().from('nhiem_vu').select('han_goc, han_bo_sung').limit(1)).error;
const SKIP = !(await klSchemaReady()) ? 'Chưa có migration KL trên project này.' : !(await coCot()) ? 'Chưa có migration 0149.' : false;
const cong = (n) => { const d = new Date(`${homNayVN()}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const BH = cong(-60); const COT = 'han_xu_ly, han_goc, han_bo_sung, ket_qua, so_ngay_tre, tien_do_hoan_thanh, ngay_hoan_thanh, ngay_hoan_thanh_bo_sung, so_lan_gia_han, loai_thoi_han_ma';
let vb; const v = {};
const goi = async (u, ham, thamSo) => (await userClient(u)).rpc(ham, thamSo);
const viec = async (k, them = {}) => {
  const r = await db().from('nhiem_vu').insert({ van_ban_id: vb, noi_dung: `${KHOA} ${k}`, loai_thoi_han_ma: 'CO_HAN_CU_THE', han_xu_ly: cong(-5), nganh_ma: 'KINH_TE_TONG_HOP',
    linh_vuc_ma: 'LV08_TAI_CHINH', theo_1400: false, owner_don_vi_ma: 'TONG_HOP', owner_tai_khoan: IDS.cv1, nguoi_theo_doi: IDS.truongphong, tao_boi: IDS.pcvp,
    san_pham_loai: 'BAO_CAO', nguon_nhiem_vu_ma: 'NHIEM_VU_PHAT_SINH', ...them }).select('id, ma').single();
  assertOk(r, `việc ${k}`); v[k] = r.data;
};
const xem = async (k) => (await db().from('v_nhiem_vu').select(COT).eq('id', v[k].id).single()).data;
const sua = (k, p) => db().from('nhiem_vu').update(p).eq('id', v[k].id);
const xong = (k, ngay) => sua(k, { tien_do_ma: 'HOAN_THANH', ngay_hoan_thanh: ngay, minh_chung: `${KHOA}/MC` });
const bs = (viecs, ap = true) => goi('demo_e2e_tq', 'bo_sung_chuyen_doi', { p: { viec: viecs }, p_ly_do: `${KHOA} bổ sung`, p_ap: ap });
const lichSu = async (k) => (await db().from('lich_su').select('cot, gia_tri_moi').eq('nhiem_vu_id', v[k].id)).data || [];
const don = async () => {
  await db().from('accounts').update({ toan_quyen: false }).eq('id', TQ);
  const nv = (await db().from('nhiem_vu').select('id').like('noi_dung', `${KHOA}%`)).data || [];
  if (nv.length) await db().from('direct_messages').delete().in('nhiem_vu_id', nv.map((r) => r.id));
  const lo = (await db().from('lo_nhap').select('id, ma').like('ten_tep', `${KHOA}%`)).data || [];
  for (const l of lo) await db().from('direct_messages').delete().like('content', `Nhập Excel · lô ${l.ma} %`);
  if (lo.length) await db().from('lo_nhap').delete().in('id', lo.map((l) => l.id));
  await db().from('nhiem_vu').delete().like('noi_dung', `${KHOA}%`);
  await db().from('van_ban_giao_viec').delete().like('so_ket_luan', `${KHOA}%`);
  await db().from('nhat_ky_he_thong').delete().eq('hanh_dong', 'bo_sung_chuyen_doi').like('chi_tiet->>ly_do', `${KHOA}%`);
};

describe('0149–0152 — hạn ban đầu: căn cứ xét hoàn thành đúng hạn, chậm', { skip: SKIP || CHI_CUC_BO }, () => {
  before(async () => {
    await don();
    const r = await db().from('van_ban_giao_viec').insert({ loai: 'CONG_VAN', so_ket_luan: `${KHOA} cv`, ngay_ban_hanh: BH, ngay_nhan: cong(-59) }).select('id').single();
    assertOk(r, 'văn bản'); vb = r.data.id;
    assertOk(await db().from('accounts').update({ toan_quyen: true }).eq('id', TQ), 'bật cờ toàn quyền demo_e2e_tq');
  });
  after(don);

  test('1. Hạn lúc giao là hạn ban đầu; điều chỉnh hạn không đổi hạn ban đầu; hoàn thành trong hạn mới nhưng sau hạn ban đầu → TRE theo hạn ban đầu', async () => {
    await viec('A'); await viec('B');
    assert.deepEqual([(await xem('A')).han_goc, (await xem('A')).han_bo_sung], [cong(-5), null]);
    assertOk(await goi('demo_cv1', 'dieu_chinh_han', { p_id: v.A.id, p_han_moi: cong(20), p_ly_do: `${KHOA} gia hạn` }), 'chủ trì gia hạn việc đã quá hạn');
    let a = await xem('A');
    assert.deepEqual([a.han_xu_ly, a.han_goc, a.so_lan_gia_han], [cong(20), cong(-5), 1], 'gia hạn: hạn hiện tại đổi, hạn ban đầu giữ');
    assertOk(await xong('A', cong(-2)), 'hoàn thành A'); assertOk(await xong('B', cong(-6)), 'hoàn thành B');
    a = await xem('A'); const b = await xem('B');
    assert.deepEqual([a.ket_qua, a.so_ngay_tre, a.tien_do_hoan_thanh], ['TRE', 3, 'TRE'], 'trong hạn mới (còn 20 ngày) nhưng sau hạn ban đầu 3 ngày');
    assert.deepEqual([b.ket_qua, b.so_ngay_tre, b.tien_do_hoan_thanh], ['DUNG_HAN', null, 'TRUOC_HAN']);
  });

  test('2. Người dùng không sửa thẳng được hạn ban đầu, dấu hạn bổ sung; lịch sử cập nhật không ghi hai cột', async () => {
    await viec('C', { han_xu_ly: cong(30) });
    for (const u of ['demo_cv1', 'demo_cvp']) await (await userClient(u)).from('nhiem_vu').update({ han_goc: cong(90), han_bo_sung: 'QUAN_TRI' }).eq('id', v.C.id);
    const c = await xem('C');
    assert.deepEqual([c.han_goc, c.han_bo_sung], [cong(30), null], 'giá trị người dùng gửi bị chặn hoặc bỏ qua');
    assert.ok(!(await lichSu('A')).some((l) => ['han_goc', 'han_bo_sung'].includes(l.cot)), 'không có dòng lịch sử cho han_goc / han_bo_sung');
  });

  test('3. Hạn đầu tiên điền sau khi giao là hạn ban đầu; sửa thẳng trong cơ sở dữ liệu là đính chính (chưa điều chỉnh hạn mới đổi theo); bỏ hạn; hạn "Ký ban hành"', async () => {
    await viec('D', { han_xu_ly: null, ly_do_chua_co_han: 'Chưa có hạn' });
    assert.equal((await xem('D')).han_goc, null);
    assertOk(await sua('D', { han_xu_ly: cong(15) }), 'điền hạn lần đầu');
    assert.equal((await xem('D')).han_goc, cong(15), 'hạn đầu tiên là hạn ban đầu');
    assertOk(await sua('D', { han_xu_ly: cong(18) }), 'đính chính hạn');
    assert.equal((await xem('D')).han_goc, cong(18), 'chưa điều chỉnh hạn: đính chính đổi cả hạn ban đầu');
    assertOk(await goi('demo_cv1', 'dieu_chinh_han', { p_id: v.D.id, p_han_moi: cong(40), p_ly_do: `${KHOA} gia hạn` }), 'gia hạn D');
    assertOk(await sua('D', { han_xu_ly: cong(45) }), 'sửa thẳng sau khi đã gia hạn');
    const d = await xem('D');
    assert.deepEqual([d.han_xu_ly, d.han_goc], [cong(45), cong(18)], 'đã điều chỉnh hạn: hạn ban đầu giữ nguyên');
    assertOk(await sua('D', { han_xu_ly: null, loai_thoi_han_ma: 'THUONG_XUYEN' }), 'đính chính sang loại không có hạn');
    const d2 = await xem('D');
    assert.deepEqual([d2.han_xu_ly, d2.han_goc, d2.han_bo_sung], [null, null, null], '0152: bỏ hạn thì không còn hạn ban đầu');
    assertOk(await sua('D', { han_xu_ly: cong(50), loai_thoi_han_ma: 'CO_HAN_CU_THE' }), 'có hạn lại');
    assert.equal((await xem('D')).han_goc, cong(50), 'có hạn lại: hạn ấy là hạn ban đầu');
    await viec('KY', { loai_thoi_han_ma: 'KY_BAN_HANH', han_xu_ly: null });
    const ky = await xem('KY');
    assert.ok(ky.han_xu_ly && ky.han_goc === ky.han_xu_ly, 'hạn tự tính theo ngày ban hành là hạn ban đầu');
    assertOk(await goi('demo_cv1', 'dieu_chinh_han', { p_id: v.KY.id, p_han_moi: cong(10), p_ly_do: `${KHOA} gia hạn` }), 'gia hạn việc ký ban hành');
    const ky2 = await xem('KY');
    assert.deepEqual([ky2.han_xu_ly, ky2.han_goc, ky2.loai_thoi_han_ma], [cong(10), ky.han_goc, 'CO_HAN_CU_THE']);
  });

  test('4. Bổ sung dữ liệu chuyển đổi: hạn bổ sung mang dấu QUAN_TRI; han_goc ghi ngày / KHONG; ngay_hoan_thanh thay ngày ước tính, bỏ dấu; giữ, bỏ qua, lỗi', async () => {
    const cu = { han_xu_ly: null, tien_do_ma: 'HOAN_THANH', nguon: 'excel' };
    await viec('X', cu); await viec('Y', cu); await viec('MO', { han_xu_ly: cong(30) });
    const uoc = await db().rpc('kl_bo_sung_ngay_hoan_thanh', { p_thuc_hien: true, p_ids: [v.X.id, v.Y.id] });
    assertOk(uoc, 'ước tính ngày hoàn thành (0141)'); assert.equal((await xem('X')).ngay_hoan_thanh_bo_sung, 'UOC_TINH');
    const dong = [{ ma: v.X.ma, han_xu_ly: cong(-30), ngay_hoan_thanh: cong(-20) }];
    let r = await bs(dong, false); assertOk(r, 'xem trước');
    assert.deepEqual([r.data.da_ghi, r.data.viec[0].ket_qua, r.data.viec[0].moi], [false, 'DOI', { han_xu_ly: cong(-30), ngay_hoan_thanh: cong(-20) }]);
    assert.deepEqual([(await xem('X')).han_xu_ly, (await xem('X')).ngay_hoan_thanh_bo_sung], [null, 'UOC_TINH'], 'xem trước không ghi gì');
    r = await bs(dong); assertOk(r, 'ghi'); assert.equal(r.data.so_doi, 1, JSON.stringify(r.data.viec));
    let x = await xem('X');
    assert.deepEqual([x.han_xu_ly, x.han_goc, x.han_bo_sung, x.ngay_hoan_thanh, x.ngay_hoan_thanh_bo_sung, x.ket_qua], [cong(-30), null, 'QUAN_TRI', cong(-20), null, 'KHONG_DANH_GIA'],
      'hạn do quản trị hệ thống bổ sung không phải hạn ban đầu: không xét đúng hạn');
    r = await bs([{ ma: v.X.ma, han_goc: cong(-25) }]); assertOk(r, 'ghi hạn ban đầu'); assert.equal(r.data.viec[0].ket_qua, 'DOI', r.data.viec[0].loi);
    x = await xem('X');
    assert.deepEqual([x.han_goc, x.han_bo_sung, x.ket_qua, x.so_ngay_tre], [cong(-25), null, 'TRE', 5], 'có hạn ban đầu và ngày hoàn thành cụ thể: xét được');
    r = await bs([{ ma: v.X.ma, han_goc: 'khong' }]); assertOk(r, 'bản gốc không có hạn');
    x = await xem('X');
    assert.deepEqual([x.han_goc, x.han_bo_sung, x.ket_qua], [null, 'QUAN_TRI', 'KHONG_DANH_GIA']);
    r = await bs([{ ma: v.X.ma, han_goc: 'KHONG', ngay_hoan_thanh: cong(-19) }, { ma: v.MO.ma, ngay_hoan_thanh: cong(-1) }, { ma: v.Y.ma, han_goc: '2026-13-45' },
      { ma: v.Y.ma, ngay_hoan_thanh: cong(-90) }], false);
    assertOk(r, 'xem trước nhiều dòng');
    assert.deepEqual(r.data.viec.map((d) => d.ket_qua), ['GIU', 'GIU', 'LOI', 'LOI'], JSON.stringify(r.data.viec));
    assert.deepEqual([r.data.viec[0].giu, r.data.viec[1].bo_qua], [['ngay_hoan_thanh'], ['ngay_hoan_thanh']], 'ngày người dùng / quản trị đã ghi thì giữ; việc đang làm bỏ qua');
    assert.match(r.data.viec[2].loi, /Hạn ban đầu .* phải là ngày hợp lệ/); assert.match(r.data.viec[3].loi, /Ngày hoàn thành phải từ ngày ban hành tới hôm nay/);
    const ls = await lichSu('X');
    assert.ok(ls.some((l) => l.cot === 'bo_sung_chuyen_doi' && /hạn xử lý, ngày hoàn thành/.test(l.gia_tri_moi)), JSON.stringify(ls.map((l) => l.gia_tri_moi)));
    assert.ok(ls.some((l) => l.cot === 'bo_sung_chuyen_doi' && l.gia_tri_moi.includes('hạn ban đầu (không có ở bản gốc)')));
    assert.ok(!ls.some((l) => ['han_goc', 'han_bo_sung'].includes(l.cot)));
    assert.equal((await goi('demo_cvp', 'bo_sung_chuyen_doi', { p: { viec: [{ ma: v.X.ma, han_goc: cong(-25) }] }, p_ly_do: KHOA, p_ap: true })).error?.code, '42501', 'chỉ tài khoản toàn quyền');
  });

  test('5. Nhập tệp: dòng gửi han_tu_dien (ô hạn của tệp trống, hệ thống điền) → việc mang dấu NHAP_TEP, không có hạn ban đầu; dòng có hạn trong tệp thì không', async () => {
    const lo = await goi('demo_qtht', 'nhap_excel_lo_tao', { p: { ten_tep: `${KHOA}-han.xlsx`, mau: 'CHUAN', che_do_xong: 'CHO_NGHIEM_THU', so_dong: 2 } }); assertOk(lo, 'mở lô');
    const dong = (so, them) => ({ so_dong: so, loai_van_ban: 'CONG_VAN', so_ket_luan: `${KHOA}/EX`, ngay_ban_hanh: BH, noi_dung: `${KHOA} nhập dòng ${so}`, owner_don_vi_ma: 'TONG_HOP',
      owner_tai_khoan: IDS.cv1, nguoi_theo_doi: IDS.cv1, thay_mat_cho: IDS.truongphong, loai_thoi_han_ma: 'CO_HAN_CU_THE', han_xu_ly: cong(30), san_pham_loai: 'DE_AN',
      cap_nhan_san_pham: 'TRUONG_PHONG', nguon_nhiem_vu_ma: 'NHIEM_VU_PHAT_SINH', nganh_ma: 'THAM_MUU_TONG_HOP', linh_vuc_ma: 'LV01_THAM_MUU_TONG_HOP', du_lieu_goc: {}, ...them });
    const r = await goi('demo_qtht', 'nhap_excel_dong', { p_lo: lo.data.id, p_dong: [dong(2, { han_tu_dien: true }), dong(3, {})] });
    assertOk(r, 'nhập'); assert.deepEqual(r.data.map((d) => d.ket_qua), ['GIAO', 'GIAO'], JSON.stringify(r.data.map((d) => d.ghi_chu)));
    const ds = (await db().from('nhiem_vu').select('noi_dung, han_xu_ly, han_goc, han_bo_sung').in('id', r.data.map((d) => d.nhiem_vu_id)).order('noi_dung')).data;
    assert.deepEqual(ds.map((d) => [d.han_xu_ly, d.han_goc, d.han_bo_sung]), [[cong(30), null, 'NHAP_TEP'], [cong(30), cong(30), null]]);
  });
});
