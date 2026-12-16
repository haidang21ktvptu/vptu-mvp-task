// 0153 (v3.43, chủ dự án yêu cầu 16/12/2026 — CAU-HOI AA-1, AA-2; SPEC GV-31, QT-12; CLAUDE.md quy tắc 7, ngoại lệ thứ tư): giao tiếp xuống
// (giao_viec có nhiem_vu_cha) chỉ từ việc mình CHỦ TRÌ THEO DÕI (cán bộ chủ trì; việc giao cho phòng: Trưởng phòng — người đại diện 0128); thư ký
// Thường trực và tài khoản toàn quyền giao tiếp xuống từ MỌI việc chưa hoàn thành. Người giao, người nhập việc, lãnh đạo phụ trách mà không chủ trì:
// bị chặn (42501) — trước 0153 hàm nhận việc cha bất kỳ, quy tắc chỉ nằm ở nút của giao diện. Cờ thư ký KHÔNG mở rộng người nhận: chuyên viên vẫn giao
// cho chuyên viên / lãnh đạo (nhập thay lãnh đạo — 0143), Trưởng phòng vẫn chỉ trong phòng mình. Thư ký / quản trị giao tiếp xuống từ việc người
// khác chủ trì: một dòng 'giao_tiep_xuong' ở lịch sử việc cha, tin báo chủ trì việc cha (không báo lại khi chính người đó nhận việc con).
// Thư ký = demo_e2e_tk (A3 Tổng hợp) và demo_truongphong (A2 Tổng hợp, cờ tạm); việc cha của demo_cv2 (Quản trị). Khoá "KL-0153"; cờ khôi phục; tự dọn.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { adminClient, userClient, assertOk, assertDenied, IDS, homNayVN } from './lib.mjs';
import { klSchemaReady } from './fixtures-kl.mjs';

const db = () => adminClient();
const KHOA = 'KL-0153';
const TK = '00000000-0000-4000-8000-000000000018';   // demo_e2e_tk
const TQ = '00000000-0000-4000-8000-000000000020';   // demo_e2e_tq
const KHONG_CO = '00000000-0000-4000-8000-0000000f0153';   // không có việc nào mang mã này
const CAU_CHAN = /Chỉ cán bộ chủ trì theo dõi của nhiệm vụ cấp trên, thư ký Thường trực hoặc tài khoản quản trị mới giao tiếp xuống/;
const cong = (n) => { const d = new Date(`${homNayVN()}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const goi = async (u, ham, p) => (await userClient(u)).rpc(ham, p);
// 0153 đã áp: việc cha không có → câu chặn mới (kiểm trước mọi ô khác); trước 0153 lời gọi này dừng ở ô khác hoặc ở khoá ngoại.
const coMig = async () => CAU_CHAN.test((await goi('demo_cv1', 'giao_viec', { p: { noi_dung: 'x', nhiem_vu_cha: KHONG_CO } })).error?.message || '');
const SKIP = !(await klSchemaReady()) ? 'Chưa có migration KL trên project này.' : !(await coMig()) ? 'Chưa có migration 0153.' : false;
let vbId; let dem = 0; const v = {};
const viec = async (k, them = {}) => {
  const r = await db().from('nhiem_vu').insert({ van_ban_id: vbId, noi_dung: `${KHOA} cha ${k}`, loai_thoi_han_ma: 'CO_HAN_CU_THE', han_xu_ly: cong(60), theo_1400: true,
    owner_don_vi_ma: 'QUAN_TRI', owner_tai_khoan: IDS.cv2, nguoi_theo_doi: IDS.cv2, tao_boi: IDS.pcvp2, san_pham_loai: 'BAO_CAO', cap_nhan_san_pham: 'TRUONG_PHONG',
    nguon_nhiem_vu_ma: 'NHIEM_VU_PHAT_SINH', muc_quan_trong: 'B', ...them }).select('id, ma, nguoi_theo_doi').single();
  assertOk(r, `việc cha ${k}`); v[k] = r.data;
};
const CHO = {
  tp: { owner_don_vi_ma: 'TONG_HOP', owner_tai_khoan: IDS.truongphong }, cv1: { owner_don_vi_ma: 'TONG_HOP', owner_tai_khoan: IDS.cv1 },
  cv2: { owner_don_vi_ma: 'QUAN_TRI', owner_tai_khoan: IDS.cv2 }, phong: { owner_don_vi_ma: 'TONG_HOP' },
};
const giaoTiep = (u, cha, cho, them = {}) => goi(u, 'giao_viec', { p: { van_ban_id: vbId, nhiem_vu_cha: cha, noi_dung: `${KHOA} con ${u} ${++dem}`, san_pham_loai: 'BAO_CAO',
  han_xu_ly: cong(30), nguon_nhiem_vu_ma: 'NHIEM_VU_PHAT_SINH', ...cho, ...them } });
const doc = async (id) => (await db().from('nhiem_vu').select('nhiem_vu_cha, owner_tai_khoan, nguoi_theo_doi, tao_boi, giao_thay_mat_cho, muc_quan_trong, van_ban_id').eq('id', id).single()).data;
const vet = async (k) => ((await db().from('lich_su').select('nguoi_sua, gia_tri_moi').eq('nhiem_vu_id', v[k].id).eq('cot', 'giao_tiep_xuong').order('id')).data || []);
const tin = async (k) => ((await db().from('direct_messages').select('receiver_id, content').eq('nhiem_vu_id', v[k].id).like('content', 'Giao tiếp xuống ·%').order('id')).data || []);
const soCon = async (k) => ((await db().from('nhiem_vu').select('id').eq('nhiem_vu_cha', v[k].id)).data || []).length;
const co = (id, cot, bat) => db().from('accounts').update({ [cot]: bat }).eq('id', id);
const don = async () => {
  await co(TK, 'thu_ky_thuong_truc', false); await co(IDS.truongphong, 'thu_ky_thuong_truc', false); await co(TQ, 'toan_quyen', false);
  const nv = (await db().from('nhiem_vu').select('id').like('noi_dung', `${KHOA}%`)).data || [];
  if (nv.length) await db().from('direct_messages').delete().in('nhiem_vu_id', nv.map((r) => r.id));
  await db().from('nhiem_vu').delete().like('noi_dung', `${KHOA}%`).not('nhiem_vu_cha', 'is', null);   // việc con trước (khoá ngoại tới việc cha)
  await db().from('nhiem_vu').delete().like('noi_dung', `${KHOA}%`);
  await db().from('van_ban_giao_viec').delete().like('so_ket_luan', `${KHOA}%`);
};

describe('0153 — giao tiếp xuống: chủ trì theo dõi; thư ký Thường trực và tài khoản toàn quyền từ mọi việc chưa hoàn thành', { skip: SKIP }, () => {
  before(async () => {
    await don();
    const r = await db().from('van_ban_giao_viec').insert({ loai: 'CONG_VAN', so_ket_luan: `${KHOA} vb`, ngay_ban_hanh: cong(-50), ngay_nhan: cong(-49) }).select('id').single();
    assertOk(r, 'văn bản'); vbId = r.data.id;
    await viec('P'); await viec('XONG', { tien_do_ma: 'HOAN_THANH', ngay_hoan_thanh: cong(-10), nguon: 'excel' });
    await viec('PHONG', { owner_don_vi_ma: 'TONG_HOP', owner_tai_khoan: null, nguoi_theo_doi: IDS.truongphong });
    assert.equal(v.PHONG.nguoi_theo_doi, IDS.truongphong, 'việc giao cho phòng: người đại diện là Trưởng phòng (0128)');
  });
  after(don);

  test('1. Không phải chủ trì, không có cờ: chuyên viên khác, người giao kiêm lãnh đạo phụ trách, thư ký chưa cấp cờ, việc cha không có — cùng một câu 42501; không tạo việc', async () => {
    for (const [u, cha, cho, nhan] of [['demo_cv1', v.P.id, CHO.cv1, 'chuyên viên phòng khác (không thấy việc cha)'], ['demo_pcvp2', v.P.id, CHO.cv2, 'người giao, lãnh đạo phụ trách phòng'],
      ['demo_e2e_tk', v.P.id, CHO.cv1, 'demo_e2e_tk chưa có cờ'], ['demo_cv2', KHONG_CO, CHO.cv2, 'việc cha không có'], ['demo_cv1', v.PHONG.id, CHO.cv1, 'chuyên viên của phòng chủ trì (không phải Trưởng phòng)']]) {
      const r = await giaoTiep(u, cha, cho);
      assertDenied(r, nhan); assert.match(r.error.message, CAU_CHAN, nhan);
    }
    assert.equal(await soCon('P'), 0); assert.equal(await soCon('PHONG'), 0);
  });

  test('2. Chủ trì theo dõi giao tiếp xuống như cũ: cán bộ chủ trì; Trưởng phòng với việc giao cho phòng — không ghi dòng "giao tiếp xuống" ở việc cha, không tin báo riêng', async () => {
    const r = await giaoTiep('demo_cv2', v.P.id, CHO.cv2);
    assertOk(r, 'cán bộ chủ trì tách việc cho chính mình'); assert.equal((await doc(r.data.id)).nhiem_vu_cha, v.P.id);
    const r2 = await giaoTiep('demo_truongphong', v.PHONG.id, CHO.cv1);
    assertOk(r2, 'Trưởng phòng giao tiếp xuống việc của phòng'); assert.equal((await doc(r2.data.id)).nhiem_vu_cha, v.PHONG.id);
    assert.deepEqual(await vet('P'), []); assert.deepEqual(await vet('PHONG'), []);
    assert.deepEqual(await tin('P'), []); assert.deepEqual(await tin('PHONG'), []);
  });

  test('3. Thư ký Thường trực (chuyên viên) có cờ: giao tiếp xuống từ việc người khác chủ trì cho Trưởng phòng (ghi như nhập thay lãnh đạo), cho chuyên viên; kế thừa ô nguồn; lịch sử + tin ở việc cha', async () => {
    assertOk(await co(TK, 'thu_ky_thuong_truc', true), 'cấp cờ');
    const r = await giaoTiep('demo_e2e_tk', v.P.id, CHO.tp);
    assertOk(r, 'thư ký giao tiếp xuống cho Trưởng phòng');
    const x = await doc(r.data.id);
    assert.deepEqual([x.nhiem_vu_cha, x.owner_tai_khoan, x.nguoi_theo_doi, x.tao_boi, x.giao_thay_mat_cho, x.muc_quan_trong, x.van_ban_id],
      [v.P.id, IDS.truongphong, IDS.truongphong, TK, IDS.truongphong, 'B', vbId], 'việc con: người giao = lãnh đạo chủ trì, người nhập = thư ký, kế thừa mức quan trọng');
    const ls = await vet('P');
    assert.equal(ls.length, 1); assert.equal(ls[0].nguoi_sua, TK);
    assert.equal(ls[0].gia_tri_moi, `${r.data.ma} cho Demo Trưởng phòng — thư ký Thường trực giao`);
    const t = await tin('P');
    assert.deepEqual(t.map((m) => m.receiver_id), [IDS.cv2], 'chỉ báo cán bộ chủ trì theo dõi việc cha');
    assert.match(t[0].content, new RegExp(`^Giao tiếp xuống · ${v.P.ma}: Demo E2E Thư ký TT đã giao ${r.data.ma} cho Demo Trưởng phòng — ${KHOA} con`));
    const r2 = await giaoTiep('demo_e2e_tk', v.P.id, CHO.cv1);
    assertOk(r2, 'thư ký giao tiếp xuống cho chuyên viên'); assert.equal((await doc(r2.data.id)).giao_thay_mat_cho, null);
    assert.equal((await vet('P')).length, 2); assert.equal((await tin('P')).length, 2);
    // Chính cán bộ chủ trì việc cha nhận việc con: đã có tin "Giao việc" — không báo thêm tin "Giao tiếp xuống"; lịch sử việc cha vẫn ghi.
    assertOk(await giaoTiep('demo_e2e_tk', v.P.id, CHO.cv2), 'việc con giao cho chính chủ trì việc cha');
    assert.equal((await vet('P')).length, 3); assert.equal((await tin('P')).length, 2);
    // Việc giao cho phòng: Trưởng phòng (người đại diện) được báo
    assertOk(await giaoTiep('demo_e2e_tk', v.PHONG.id, CHO.cv1), 'thư ký giao tiếp xuống việc của phòng');
    assert.deepEqual((await tin('PHONG')).map((m) => m.receiver_id), [IDS.truongphong]);
  });

  test('4. Cờ thư ký không mở rộng người nhận, không bỏ chốt khác: chủ trì là phòng (không ghi Thay mặt) bị chặn; hạn việc con sau hạn việc cha bị chặn; việc cha đã hoàn thành: thư ký và chủ trì đều bị chặn', async () => {
    const phong = await giaoTiep('demo_e2e_tk', v.P.id, CHO.phong);
    assertDenied(phong, 'thư ký giao cho phòng'); assert.match(phong.error.message, /không ghi Thay mặt/);
    const han = await giaoTiep('demo_e2e_tk', v.P.id, CHO.cv1, { han_xu_ly: cong(90) });
    assert.match(han.error?.message || '', /không được sau hạn/, 'hạn việc con sau hạn việc cha');
    for (const u of ['demo_e2e_tk', 'demo_cv2']) {
      const r = await giaoTiep(u, v.XONG.id, CHO.cv2);
      assert.equal(r.error?.code, '22023', `${u}: việc cha đã hoàn thành`); assert.match(r.error.message, /đã hoàn thành, không giao tiếp xuống/);
    }
    assert.equal(await soCon('XONG'), 0);
  });

  test('5. Thư ký là Trưởng phòng: giao tiếp xuống từ việc của phòng khác cho chuyên viên phòng mình; cho chuyên viên phòng khác vẫn bị chặn (quy tắc Trưởng phòng)', async () => {
    const truoc = await giaoTiep('demo_truongphong', v.P.id, CHO.cv1);
    assertDenied(truoc, 'Trưởng phòng chưa có cờ, việc của phòng khác'); assert.match(truoc.error.message, CAU_CHAN);
    assertOk(await co(IDS.truongphong, 'thu_ky_thuong_truc', true), 'cấp cờ cho Trưởng phòng');
    const r = await giaoTiep('demo_truongphong', v.P.id, CHO.cv1);
    assertOk(r, 'thư ký là Trưởng phòng giao cho chuyên viên phòng mình');
    const x = await doc(r.data.id); assert.deepEqual([x.nhiem_vu_cha, x.owner_tai_khoan, x.tao_boi, x.giao_thay_mat_cho], [v.P.id, IDS.cv1, IDS.truongphong, null]);
    const khac = await giaoTiep('demo_truongphong', v.P.id, CHO.cv2);
    assertDenied(khac, 'cho chuyên viên phòng khác'); assert.match(khac.error.message, /Trưởng phòng chỉ giao việc cho chuyên viên phòng mình/);
    assertOk(await co(IDS.truongphong, 'thu_ky_thuong_truc', false), 'thu cờ của Trưởng phòng');
  });

  test('6. Tài khoản toàn quyền giao tiếp xuống từ mọi việc chưa hoàn thành (lịch sử ghi "tài khoản quản trị giao"); thu cờ thư ký thì bị chặn lại', async () => {
    assertOk(await co(TQ, 'toan_quyen', true), 'cấp toàn quyền');
    const truoc = (await vet('P')).length;
    const r = await giaoTiep('demo_e2e_tq', v.P.id, CHO.cv1);
    assertOk(r, 'tài khoản toàn quyền giao tiếp xuống');
    const ls = await vet('P'); assert.equal(ls.length, truoc + 1);
    assert.equal(ls.at(-1).gia_tri_moi, `${r.data.ma} cho Demo Chuyên viên Một — tài khoản quản trị giao`);
    assertOk(await co(TQ, 'toan_quyen', false), 'thu toàn quyền');
    assertOk(await co(TK, 'thu_ky_thuong_truc', false), 'thu cờ thư ký');
    const sau = await giaoTiep('demo_e2e_tk', v.P.id, CHO.cv1);
    assertDenied(sau, 'thư ký đã thu cờ'); assert.match(sau.error.message, CAU_CHAN);
  });
});
