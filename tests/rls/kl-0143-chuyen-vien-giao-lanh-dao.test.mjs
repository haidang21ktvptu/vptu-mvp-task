// 0143 (v3.37, chủ dự án quyết 3/12/2026 — CAU-HOI W-1, SPEC GV-30): chuyên viên giao việc được cho tất cả lãnh đạo. Chuyên viên KHÔNG ghi Thay mặt
// mà chủ trì theo dõi là Trưởng phòng (phòng bất kỳ), Phó Chánh Văn phòng, Chánh Văn phòng → việc ghi như nhập thay CHÍNH lãnh đạo đó: người giao
// (giao_thay_mat_cho) = lãnh đạo chủ trì, người nhập (tao_boi) = chuyên viên, lịch sử "Nhập bởi …", tin giao tới lãnh đạo, lãnh đạo "đã nhận" tự động.
// Phương án chủ dự án chọn — chuyên viên chỉ là người nhập: thấy việc, sửa thông tin giao, nộp minh chứng thay; KHÔNG đôn đốc, gia hạn, điều chỉnh
// hạn, trả lại / đánh giá minh chứng của lãnh đạo (chốt mới ở kl_duoc_xem_lai_minh_chung). Không đổi: chủ trì là Thường trực / phòng (vẫn 42501),
// giao thẳng cho chuyên viên, việc nhập thay mặt lãnh đạo giao cho NGƯỜI KHÁC (người nhập vẫn xem lại được minh chứng), lô nhập Excel (dòng không
// ghi Lãnh đạo giao mà chủ trì là lãnh đạo vẫn vào vùng chờ; hoàn thiện bằng biểu mẫu thì theo quy tắc mới). Đủ 7 loại văn bản × 3 cấp lãnh đạo.
// Khoá "KL-0143" (nội dung việc, số hiệu văn bản, tên tệp); tự dọn trước và sau.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { adminClient, userClient, assertOk, assertDenied, songSong, homNayVN, IDS } from './lib.mjs';
import { klSchemaReady } from './fixtures-kl.mjs';

const db = () => adminClient();
const KHOA = 'KL-0143';
const HN = 943;   // số hội nghị riêng của file này
const NV = '00000000-0000-4000-8000-000000000012';   // demo_e2e_nv — chuyên viên Tổng hợp (seed.sql)
const LOAI = ['KL_BTV', 'TB_THUONG_TRUC', 'KL_BCH', 'NQ_BCH', 'NQ_TW', 'CONG_VAN', 'KHAC'];
const cong = (n) => { const d = new Date(`${homNayVN()}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const BH = cong(-20); const HAN = cong(60);
const goi = async (u, ham, p) => (await userClient(u)).rpc(ham, p);
let dem = 0;
const vb = (loai = 'CONG_VAN') => ({ loai, so_ket_luan: `${KHOA} ${loai} #${++dem}`, ngay_ban_hanh: BH, ngay_nhan: BH, ...(loai === 'KL_BTV' ? { so_hoi_nghi: HN } : {}) });
const CHUNG = { san_pham_loai: 'BAO_CAO', han_xu_ly: HAN, nguon_nhiem_vu_ma: 'NHIEM_VU_PHAT_SINH' };
const LV = { nganh_ma: 'KINH_TE_TONG_HOP', linh_vuc_ma: 'LV08_TAI_CHINH' };
const giao = (u, p = {}, loai = 'CONG_VAN') => goi(u, 'giao_viec', { p: { van_ban_id: null, van_ban: vb(loai), noi_dung: `${KHOA} ${u} ${dem}`, ...CHUNG, ...p } });
// 0143 đã áp: câu báo của chuyên viên giao cho PHÒNG không ghi Thay mặt đổi thành "… không ghi Thay mặt …" (lần gọi bị chặn, không để lại gì).
const coMig = async () => /không ghi Thay mặt/.test((await giao('demo_cv1', { owner_don_vi_ma: 'TONG_HOP' })).error?.message || '');
const SKIP = !(await klSchemaReady()) ? 'Chưa có migration KL trên project này.' : !(await coMig()) ? 'Chưa có migration 0143.' : false;
const TP = { owner_don_vi_ma: 'TONG_HOP', owner_tai_khoan: IDS.truongphong };
const LDVP = (id) => ({ owner_don_vi_ma: 'VAN_PHONG_TINH_UY', owner_tai_khoan: id });
const doc = async (id) => (await db().from('nhiem_vu').select('tao_boi, nguoi_theo_doi, owner_tai_khoan, owner_don_vi_ma, giao_thay_mat_cho, giao_thay_mat_nhom, uu_tien, do_khan, cap_nhan_san_pham')
  .eq('id', id).single()).data;
const vet = async (id, cot) => (await db().from('lich_su').select('nguoi_sua, gia_tri_moi').eq('nhiem_vu_id', id).eq('cot', cot).order('id')).data;
const nguoiNhanTin = async (id) => (await db().from('direct_messages').select('receiver_id').eq('nhiem_vu_id', id).eq('loai', 'he_thong').like('content', 'Giao việc%')).data.map((x) => x.receiver_id);
const thay = async (u, id) => ((await (await userClient(u)).from('v_nhiem_vu').select('id').eq('id', id)).data || []).length === 1;
const mcMoi = async (id) => (await db().from('minh_chung').select('id, nop_boi, hop_le').eq('nhiem_vu_id', id).order('nop_luc', { ascending: false }).limit(1).single()).data;
const danhGia = (u, mc) => goi(u, 'xac_nhan_minh_chung', { p_id: mc, p_hop_le: true, p_ly_do: null, p_han_nop_lai: null, p_chat_luong: 'DAT' });
const don = async () => {
  const lo = (await db().from('lo_nhap').select('id').like('ten_tep', `${KHOA}%`)).data || [];
  const nv = (await db().from('nhiem_vu').select('id').like('noi_dung', `${KHOA}%`)).data || [];
  if (nv.length) await db().from('direct_messages').delete().in('nhiem_vu_id', nv.map((r) => r.id));
  if (lo.length) await db().from('lo_nhap').delete().in('id', lo.map((l) => l.id));   // dong_nhap theo FK CASCADE
  await db().from('nhiem_vu').delete().like('noi_dung', `${KHOA}%`);
  await db().from('van_ban_giao_viec').delete().like('so_ket_luan', `${KHOA}%`);
};

describe('0143 — chuyên viên giao việc cho lãnh đạo: ghi như nhập thay chính lãnh đạo chủ trì, chuyên viên chỉ là người nhập', { skip: SKIP }, () => {
  before(don);
  after(don);
  let nvTp;

  test('1. cv1 không ghi Thay mặt, chủ trì là Trưởng phòng: người giao = Trưởng phòng, người nhập = cv1, "Nhập bởi", tin tới Trưởng phòng, Trưởng phòng đã nhận tự động', async () => {
    const r = await giao('demo_cv1', TP);
    assertOk(r, 'cv1 giao cho Trưởng phòng'); nvTp = r.data.id;
    assert.deepEqual(await doc(nvTp), { tao_boi: IDS.cv1, nguoi_theo_doi: IDS.truongphong, owner_tai_khoan: IDS.truongphong, owner_don_vi_ma: 'TONG_HOP', giao_thay_mat_cho: IDS.truongphong,
      giao_thay_mat_nhom: null, uu_tien: null, do_khan: 'THUONG', cap_nhan_san_pham: 'PHO_CHANH_VAN_PHONG' });
    assert.deepEqual((await vet(nvTp, 'giao_viec')).map((x) => [x.nguoi_sua, /^Nhập bởi /.test(x.gia_tri_moi)]), [[IDS.cv1, true]], 'lịch sử ghi người nhập, không ghi "chuyên viên giao"');
    assert.deepEqual(await nguoiNhanTin(nvTp), [IDS.truongphong], 'tin giao tới lãnh đạo chủ trì');
    assert.deepEqual((await vet(nvTp, 'xac_nhan_nhan_viec')).map((x) => x.nguoi_sua), [IDS.truongphong], 'lãnh đạo không phải xác nhận nhận việc');
  });

  test('2. Phòng bất kỳ, mọi cấp lãnh đạo: cv2 (Quản trị) giao Trưởng phòng Tổng hợp; cv1 giao hai Phó Chánh VP và Chánh VP — không xét phạm vi, cấp nhận theo cấp của chủ trì', async () => {
    const ca = [['demo_cv2', IDS.cv2, TP, 'PHO_CHANH_VAN_PHONG'], ['demo_cv1', IDS.cv1, LDVP(IDS.pcvp), 'THUONG_TRUC'], ['demo_cv1', IDS.cv1, LDVP(IDS.pcvp2), 'THUONG_TRUC'],
      ['demo_cv1', IDS.cv1, LDVP(IDS.cvp), 'THUONG_TRUC']];
    const rs = await songSong(ca.map(([u, , p]) => () => giao(u, p)));
    for (const [i, [u, toi, p, cap]] of ca.entries()) {
      assertOk(rs[i], `${u} giao cho ${p.owner_tai_khoan}`);
      const d = await doc(rs[i].data.id);
      assert.deepEqual([d.tao_boi, d.owner_tai_khoan, d.nguoi_theo_doi, d.giao_thay_mat_cho, d.giao_thay_mat_nhom, d.cap_nhan_san_pham],
        [toi, p.owner_tai_khoan, p.owner_tai_khoan, p.owner_tai_khoan, null, cap], `${u} giao cho ${p.owner_tai_khoan}`);
      assert.deepEqual(await nguoiNhanTin(rs[i].data.id), [p.owner_tai_khoan]);
    }
  });

  test('3. Đủ 7 loại văn bản × 3 cấp lãnh đạo (Trưởng phòng, Phó Chánh VP, Chánh VP): cv1 giao được; Kết luận BTV / Thông báo Thường trực vẫn đòi ngành và lĩnh vực', async () => {
    const chuTri = [['Trưởng phòng', TP], ['Phó Chánh VP', LDVP(IDS.pcvp)], ['Chánh VP', LDVP(IDS.cvp)]];
    const ca = LOAI.flatMap((loai) => chuTri.map(([ten, p]) => [`${loai} cho ${ten}`, p, loai]));
    const rs = await songSong(ca.map(([, p, loai]) => () => giao('demo_cv1', { ...p, ...LV }, loai)));
    rs.forEach((r, i) => assertOk(r, ca[i][0]));
    const nv = new Map((await db().from('nhiem_vu').select('id, owner_tai_khoan, giao_thay_mat_cho, tao_boi').in('id', rs.map((r) => r.data.id))).data.map((x) => [x.id, x]));
    rs.forEach((r, i) => { const n = nv.get(r.data.id); assert.deepEqual([n.giao_thay_mat_cho, n.tao_boi], [ca[i][1].owner_tai_khoan, IDS.cv1], ca[i][0]); });
    for (const loai of ['KL_BTV', 'TB_THUONG_TRUC']) assert.match((await giao('demo_cv1', TP, loai)).error?.message || '', /ngành và lĩnh vực/, `${loai} thiếu ngành`);
    assertOk(await giao('demo_cv1', TP, 'KHAC'), 'loại khác không đòi ngành');
  });

  test('4. Chuyên viên chỉ là người nhập: thấy việc, sửa thông tin giao; không đôn đốc, không gia hạn, không điều chỉnh hạn; lãnh đạo chủ trì tự điều chỉnh hạn; người ngoài không sửa', async () => {
    assert.equal(await thay('demo_cv1', nvTp), true, 'người nhập thấy việc'); assert.equal(await thay('demo_truongphong', nvTp), true);
    assertOk(await goi('demo_cv1', 'sua_thong_tin_giao', { p_id: nvTp, p_thay_doi: { san_pham_mo_ta: `${KHOA} báo cáo tổng hợp` }, p_ly_do: `${KHOA} bổ sung` }), 'người nhập sửa thông tin giao');
    assertDenied(await goi('demo_cv2', 'sua_thong_tin_giao', { p_id: nvTp, p_thay_doi: { san_pham_mo_ta: 'x' }, p_ly_do: 'x' }), 'chuyên viên ngoài cuộc sửa thông tin giao');
    for (const [loai, them] of [['DON_DOC', {}], ['GIA_HAN', { han_moi: cong(90) }], ['Y_KIEN', {}]]) {
      assertDenied(await goi('demo_cv1', 'chi_dao_gui', { p: { nhiem_vu_id: nvTp, loai, noi_dung: `${KHOA} thử`, ...them } }), `người nhập gửi ${loai}`);
    }
    assertDenied(await goi('demo_cv1', 'dieu_chinh_han', { p_id: nvTp, p_han_moi: cong(90), p_ly_do: `${KHOA} thử` }), 'người nhập điều chỉnh hạn');
    assertOk(await goi('demo_truongphong', 'dieu_chinh_han', { p_id: nvTp, p_han_moi: cong(75), p_ly_do: `${KHOA} lùi hạn` }), 'lãnh đạo chủ trì tự điều chỉnh hạn');
    assert.equal((await db().from('nhiem_vu').select('han_xu_ly').eq('id', nvTp).single()).data.han_xu_ly, cong(75));
  });

  test('5. Minh chứng: lãnh đạo chủ trì nộp → việc hoàn thành; người nhập không trả lại / đánh giá; Phó Chánh VP phụ trách đánh giá được; người nhập nộp thay được ở việc khác', async () => {
    assertOk(await goi('demo_truongphong', 'nop_minh_chung', { p: { nhiem_vu_id: nvTp, so_hieu: `11/BC-${KHOA}`, ngay_van_ban: cong(-1) } }), 'Trưởng phòng nộp minh chứng');
    const mc = await mcMoi(nvTp);
    assert.deepEqual([mc.nop_boi, mc.hop_le], [IDS.truongphong, true]);
    assert.equal((await db().from('nhiem_vu').select('tien_do_ma').eq('id', nvTp).single()).data.tien_do_ma, 'HOAN_THANH');
    assertDenied(await danhGia('demo_cv1', mc.id), 'người nhập đánh giá minh chứng của lãnh đạo');
    assertDenied(await goi('demo_cv1', 'xac_nhan_minh_chung', { p_id: mc.id, p_hop_le: false, p_ly_do: 'x', p_han_nop_lai: null, p_chat_luong: null }), 'người nhập trả lại minh chứng của lãnh đạo');
    assertOk(await danhGia('demo_pcvp', mc.id), 'Phó Chánh VP phụ trách đánh giá');
    const r = await giao('demo_cv1', LDVP(IDS.pcvp)); assertOk(r, 'việc Phó Chánh VP chủ trì');
    assertOk(await goi('demo_cv1', 'nop_minh_chung', { p: { nhiem_vu_id: r.data.id, so_hieu: `12/BC-${KHOA}`, ngay_van_ban: cong(-1) } }), 'người nhập nộp minh chứng thay');
    assert.equal((await mcMoi(r.data.id)).nop_boi, IDS.cv1);
  });

  test('6. Không đổi: nhập thay mặt lãnh đạo giao cho NGƯỜI KHÁC — người nhập vẫn xem lại được minh chứng; giao thẳng cho chuyên viên không ghi thay mặt', async () => {
    const r = await giao('demo_cv1', { owner_don_vi_ma: 'TONG_HOP', owner_tai_khoan: NV, thay_mat_cho: IDS.truongphong });
    assertOk(r, 'cv1 thay mặt Trưởng phòng giao chuyên viên');
    assertOk(await goi('demo_e2e_nv', 'nop_minh_chung', { p: { nhiem_vu_id: r.data.id, so_hieu: `13/BC-${KHOA}`, ngay_van_ban: cong(-1) } }), 'chủ trì nộp');
    assertOk(await danhGia('demo_cv1', (await mcMoi(r.data.id)).id), 'người nhập (tầng giao) đánh giá như trước');
    const t = await giao('demo_cv1', { owner_don_vi_ma: 'QUAN_TRI', owner_tai_khoan: IDS.cv2 });
    assertOk(t, 'giao thẳng cho chuyên viên');
    const d = await doc(t.data.id); assert.deepEqual([d.giao_thay_mat_cho, d.tao_boi, d.owner_tai_khoan], [null, IDS.cv1, IDS.cv2]);
  });

  test('7. Vẫn bị chặn khi không ghi Thay mặt: chủ trì là Thường trực, phòng, Văn phòng; nhiều thẻ một lượt: thẻ chuyên viên giao thẳng, thẻ lãnh đạo ghi nhập thay', async () => {
    for (const [p, nhan] of [[LDVP(IDS.a0), 'Thường trực'], [{ owner_don_vi_ma: 'TONG_HOP' }, 'phòng'], [{ owner_don_vi_ma: 'VAN_PHONG_TINH_UY' }, 'Văn phòng Tỉnh ủy']]) {
      const r = await giao('demo_cv1', p); assertDenied(r, nhan); assert.match(r.error.message, /không ghi Thay mặt/, nhan);
    }
    const dong = (p, k) => ({ noi_dung: `${KHOA} nhiều ${k}`, ...CHUNG, ...p });
    const n = await goi('demo_cv1', 'giao_viec_nhieu', { p_chung: { van_ban_id: null, van_ban: vb() }, p_dong: [dong({ owner_don_vi_ma: 'QUAN_TRI', owner_tai_khoan: IDS.cv2 }, 1), dong(LDVP(IDS.pcvp2), 2)] });
    assertOk(n, 'giao hai thẻ');
    const [a, b] = await Promise.all(n.data.viec.map((x) => doc(x.id)));
    assert.deepEqual([a.giao_thay_mat_cho, a.owner_tai_khoan], [null, IDS.cv2], 'thẻ chuyên viên: giao thẳng');
    assert.deepEqual([b.giao_thay_mat_cho, b.owner_tai_khoan, b.tao_boi], [IDS.pcvp2, IDS.pcvp2, IDS.cv1], 'thẻ lãnh đạo: nhập thay chính lãnh đạo đó');
  });

  test('8. Nhập Excel không đổi: dòng không ghi Lãnh đạo giao mà chủ trì là lãnh đạo vào vùng chờ; hoàn thiện bằng biểu mẫu (giao_viec + dong_nhap_id) thì theo quy tắc mới', async () => {
    const lo = await goi('demo_cv1', 'nhap_excel_lo_tao', { p: { ten_tep: `${KHOA}.xlsx`, mau: 'CHUAN', che_do_xong: 'CHO_NGHIEM_THU', so_dong: 1 } });
    assertOk(lo, 'cv1 mở lô');
    const r = await goi('demo_cv1', 'nhap_excel_dong', { p_lo: lo.data.id, p_dong: [{ so_dong: 2, loai_van_ban: 'CONG_VAN', so_ket_luan: `${KHOA}/CV`, ngay_ban_hanh: BH, noi_dung: `${KHOA} dòng Excel`,
      ...TP, loai_thoi_han_ma: 'CO_HAN_CU_THE', han_xu_ly: HAN, san_pham_loai: 'BAO_CAO', nguon_nhiem_vu_ma: 'NHIEM_VU_PHAT_SINH', tien_do_ma: 'DANG_THUC_HIEN' }] });
    assertOk(r, 'nhập một dòng');
    assert.deepEqual(r.data.map((x) => [x.ket_qua, x.nhiem_vu_id ?? null]), [['CHO_HOAN_THIEN', null]], 'lô nhập: quy tắc cũ, không tạo việc');
    assert.match(r.data[0].ghi_chu || '', /lãnh đạo/i);
    const dongCho = (await db().from('dong_nhap').select('id').eq('lo_id', lo.data.id).single()).data;
    const ok = await goi('demo_cv1', 'giao_viec', { p: { dong_nhap_id: dongCho.id, van_ban_id: null, van_ban: vb(), noi_dung: `${KHOA} dòng Excel (đã hoàn thiện)`, ...CHUNG, ...TP } });
    assertOk(ok, 'hoàn thiện dòng chờ bằng biểu mẫu');
    const d = await doc(ok.data.id); assert.deepEqual([d.giao_thay_mat_cho, d.owner_tai_khoan, d.tao_boi], [IDS.truongphong, IDS.truongphong, IDS.cv1]);
  });
});
