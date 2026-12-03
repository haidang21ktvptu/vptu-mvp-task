// Đợt E v3.18 (0085): chuyên viên chủ trì văn bản gốc X nhập từng nhiệm vụ trên văn bản và giao thẳng cho chuyên viên khác / chính mình — ô
// Thay mặt để trống (Đợt F v3.21: mọi chuyên viên có ô, tuỳ chọn), không ô Người theo dõi (v3.31 — 0128: người theo dõi nội bộ = chủ trì); cấu hình xac_nhan_nhan_viec = 2 (đặt tạm bằng service_role, khôi phục) → việc coi như đã
// nhận ngay khi giao. demo_e2e_cv (A3, phòng E2E_RT) giao 2 việc một lượt (thẻ 1 cho demo_e2e_nv phòng Tổng hợp — khác phòng; thẻ 2 cho chính mình)
// → việc 1 ở "Việc tôi đã giao" (v3.31), việc 2 ở "Việc của tôi"; demo_e2e_nv (không bị spec nào đăng xuất — bo-cuc đăng xuất demo_e2e_kl) thấy việc 1 ở "Việc của tôi" nhóm đang làm (không chờ xác nhận, không nút
// Xác nhận), có tin giao, menu có Giao việc (Đợt D: không còn Cần nghiệm thu). v3.25 (bảng): việc đã nhận, còn hạn không ở ô mặc định (Cần xử lý /
// Cần đôn đốc) — chọn ô Tất cả. Một phiên mỗi lúc; dữ liệu theo khoá; tự dọn.
// v3.37 (0143, CAU-HOI W-1): chuyên viên không ghi Thay mặt chọn được lãnh đạo làm chủ trì (nhóm "Lãnh đạo": Chánh VP, Phó Chánh VP, Trưởng phòng) —
// ca 4: ma trận 7 loại văn bản × 3 cấp lãnh đạo trên biểu mẫu thật (Chánh VP, Phó Chánh VP: đủ điều kiện giao, không gửi để khỏi ghi việc cho tài
// khoản các spec khác đang đọc; Trưởng phòng demo_e2e_tp: giao thật) → DB ghi người giao = lãnh đạo chủ trì, người nhập = chuyên viên; ca 5: người
// nhập có Sửa thông tin giao, Nộp minh chứng, không Điều chỉnh hạn, không gửi chỉ đạo, không Đánh giá / Trả lại minh chứng lãnh đạo nộp.
import { test, expect } from '@playwright/test';
import { NAP, moGiaoViec, moViec, nav, chonPhanLoai } from './lib/app.js';
import { khoaRieng, donVanBan, donNhiemVuTheoNoiDung, clientCuaVai } from './lib/du-lieu.mjs';
import { ID, dbAdmin, homNay, cong, voiPhien } from './lib/pr2b.mjs';

const H = cong(homNay(), 20);
const LOAI = ['KL_BTV', 'TB_THUONG_TRUC', 'KL_BCH', 'NQ_BCH', 'NQ_TW', 'CONG_VAN', 'KHAC'];   // v3.37: ma trận loại văn bản
let db; let khoa; let cauHinhCu = '1'; let viec = [];
const the = (p, i) => p.locator(`#gvLuoiThan .gv-nv[data-dong="${i}"]`);
const o = (p, i, cot) => the(p, i).locator(`[data-cot="${cot}"]`);
const datCauHinh = (v) => db.from('kl_cau_hinh').update({ gia_tri: v }).eq('khoa', 'xac_nhan_nhan_viec');

test.describe.serial('Chuyên viên nhập nhiệm vụ từ văn bản gốc và giao thẳng (v3.18 Đợt E)', () => {
  test.describe.configure({ timeout: 150_000 });
  const don = async () => { await donNhiemVuTheoNoiDung(db, khoa); await donVanBan(db, `${khoa}-X`); for (const l of LOAI) await donVanBan(db, `${khoa}-LD-${l}`); };
  test.beforeAll(async () => {
    db = dbAdmin(); khoa = khoaRieng('CVG', test.info());
    const ch = await db.from('kl_cau_hinh').select('gia_tri').eq('khoa', 'xac_nhan_nhan_viec').maybeSingle();
    test.skip(!ch.data, 'Project chưa có migration 0085.');
    cauHinhCu = ch.data.gia_tri;
    const r = await datCauHinh('2'); if (r.error) throw new Error(`Đặt cấu hình thất bại: ${r.error.message}`);
    await don();
  });
  test.afterAll(async () => { if (!db) return; await don(); await datCauHinh(cauHinhCu); });

  test('1. demo_e2e_cv: menu có Giao việc; ô Thay mặt tuỳ chọn để trống, không ô Người theo dõi, Owner là chuyên viên hoặc lãnh đạo (v3.37), không có phòng; giao 2 việc một lượt từ văn bản X → DB: người theo dõi (nội bộ) = chủ trì, đã nhận tự động, tin tới Owner', async ({ browser }, testInfo) => {
    await voiPhien(browser, 'E2E_CV', testInfo, async (p) => {
      await expect(p.locator('#navGiaoViec')).toHaveCount(1); await expect(p.locator('#navNghiemThu')).toHaveCount(0);   // Đợt D: bỏ mục Cần nghiệm thu
      await moGiaoViec(p);
      await expect(p.locator('#klThThayMatWrap')).toBeVisible(); await expect(p.locator('#klThThayMat')).toHaveValue('');   // Đợt F: quyền chung, để trống = giao thẳng
      await expect(p.locator('#klThNguoiTheoDoiWrap')).toHaveCount(0);   // v3.31 (0128): không còn ô người theo dõi
      expect(await p.locator('#klThOwner optgroup').evaluateAll((gs) => gs.map((g) => g.label))).toEqual(['Chuyên viên', 'Lãnh đạo']);   // v3.37 (0143)
      const owner = await p.locator('#klThOwner option').evaluateAll((os) => os.map((x) => x.value).filter(Boolean));
      expect(owner[0]).toBe(`tk:${ID.e2eCv}`);   // chính tôi đứng đầu
      expect(owner).toContain(`tk:${ID.e2eNv}`); expect(owner.some((v) => v.startsWith('dv:'))).toBe(false);
      for (const ld of [ID.cvp, ID.pcvp, ID.tp, ID.e2eTp]) expect(owner, 'v3.37: lãnh đạo chọn được').toContain(`tk:${ld}`);
      expect(owner, 'Thường trực không là chủ trì').not.toContain(`tk:${ID.a0}`);
      expect(await p.locator('#klThOwner optgroup[label="Lãnh đạo"] option').evaluateAll((os) => os.map((x) => x.value))).toEqual(expect.arrayContaining([`tk:${ID.cvp}`, `tk:${ID.pcvp}`, `tk:${ID.e2eTp}`]));
      expect(await p.locator('#klThOwner optgroup[label="Chuyên viên"] option').evaluateAll((os) => os.map((x) => x.value))).not.toContain(`tk:${ID.e2eTp}`);
      await expect(p.locator('#gvBuoc1')).toContainText('không cần xác nhận');
      await p.locator('#klThVanBan').selectOption('__moi__'); await p.locator('#klThLoaiVB').selectOption('CONG_VAN');
      await p.locator('#klThSoKL').fill(`${khoa}-X`); await p.locator('#klThNgayBH').fill(cong(homNay(), -1));
      await p.locator('#klThNoiDung').fill(`${khoa} việc 1 giao chuyên viên Tổng hợp`); await p.locator('#klThOwner').selectOption(`tk:${ID.e2eNv}`);
      await p.locator('#klThSanPham').selectOption('BAO_CAO'); await p.locator('#klThHan').fill(cong(H, 1));
      await expect(p.locator('#klThCapNhan')).toHaveValue('TRUONG_PHONG');
      await p.locator('#gvThemDong').click();
      await expect(the(p, 2).locator('[data-wrap="theo_doi"]')).toHaveCount(0);
      await o(p, 2, 'noi_dung').fill(`${khoa} việc 2 tự làm`); await o(p, 2, 'owner').selectOption(`tk:${ID.e2eCv}`);
      await o(p, 2, 'san_pham').selectOption('TO_TRINH'); await o(p, 2, 'han').fill(cong(H, 2));
      await chonPhanLoai(p); await chonPhanLoai(p, { the: 2 });   // v3.26: phân loại bắt buộc mọi thẻ
      await expect(p.locator('#gvConThieu')).toHaveText('', NAP); await expect(p.locator('#klThLuu')).toHaveText('Giao 2 việc'); await expect(p.locator('#klThLuu')).toBeEnabled();
      await p.locator('#klThLuu').click();
      await expect(p.locator('#toastContainer')).toContainText('Đã giao 2 việc', NAP);
      await p.locator('#nganCTDong').click(); await expect(p.locator('#nganCT')).toBeHidden();
    });
    const { data } = await db.from('nhiem_vu').select('id, noi_dung, owner_tai_khoan, nguoi_theo_doi, tao_boi, giao_thay_mat_cho, van_ban_id').like('noi_dung', `${khoa} việc%`).order('noi_dung');
    viec = data; expect(data.length).toBe(2);
    expect(data.map((x) => [x.owner_tai_khoan, x.nguoi_theo_doi, x.tao_boi, x.giao_thay_mat_cho])).toEqual([[ID.e2eNv, ID.e2eNv, ID.e2eCv, null], [ID.e2eCv, ID.e2eCv, ID.e2eCv, null]]);
    expect(new Set(data.map((x) => x.van_ban_id)).size).toBe(1);
    const { data: ls } = await db.from('lich_su').select('nhiem_vu_id, nguoi_sua').eq('cot', 'xac_nhan_nhan_viec').in('nhiem_vu_id', data.map((x) => x.id));
    expect(ls.filter((l) => l.nhiem_vu_id === data[0].id).map((l) => l.nguoi_sua)).toEqual([ID.e2eNv]);   // chủ trì tự nhận (cấu hình 2); người giao không còn là người theo dõi
    expect(ls.filter((l) => l.nhiem_vu_id === data[1].id).map((l) => l.nguoi_sua)).toEqual([ID.e2eCv]);
    const { data: tin } = await db.from('direct_messages').select('receiver_id').eq('nhiem_vu_id', data[0].id).eq('loai', 'he_thong');
    expect(tin.map((t) => t.receiver_id)).toContain(ID.e2eNv);
  });

  test('2. demo_e2e_cv: việc 1 ở "Việc tôi đã giao" (không Giao tiếp xuống — người khác chủ trì), việc 2 ở "Việc của tôi" — không chờ xác nhận', async ({ browser }, testInfo) => {
    await voiPhien(browser, 'E2E_CV', testInfo, async (p) => {
      await expect(p.locator('#vctBang')).toHaveAttribute('data-nap', /./, NAP);
      await p.locator('#vctSo [data-loc="tat"]').click();   // v3.25: việc đang làm, đã nhận, còn hạn — ở ô Tất cả của bảng
      const dong = p.locator(`#vct-${viec[1].id}`); await expect(dong).toBeVisible(NAP);
      await expect(dong).toHaveAttribute('data-kieu', 'dang-lam');
      await expect(dong.locator('[data-action="xacNhanNhanThe"]')).toHaveCount(0);   // không chờ xác nhận
      await nav(p, 'navDaGiao');
      await expect(p.locator('#klTieuDe')).toHaveText('Việc tôi đã giao');
      await expect(p.locator('#klBody')).toHaveAttribute('data-nap', /./, NAP);
      await p.locator('#klTdSo [data-loc="tat"]').click();   // v3.25: ô mặc định "Cần đôn đốc" — việc đã nhận, còn hạn ở ô Tất cả
      await expect(p.locator('#klTdSo [data-loc="tat"]')).toHaveAttribute('aria-pressed', 'true');
      const row = p.locator(`#klRow-${viec[0].id}`); await expect(row).toBeVisible(NAP); await row.click();
      await expect(p.locator(`#klChiTiet-${viec[0].id}`)).toBeVisible(NAP);
      await expect(p.locator(`#klChiTiet-${viec[0].id}`)).toContainText('đã nhận việc');
      await expect(p.locator(`#klGiaoTiep-${viec[0].id}`)).toHaveCount(0);   // v3.31: người giao không phải chủ trì theo dõi — không tách việc người khác chủ trì
      await expect(p.locator(`#klRow-${viec[1].id}`)).toHaveCount(0);   // việc tự làm (tôi chủ trì) không ở "Việc tôi đã giao"
    });
  });

  test('3. demo_e2e_nv (Owner, phòng khác): việc ở "Việc của tôi" mục đang làm, không nút Xác nhận, có tin giao', async ({ browser }, testInfo) => {
    await voiPhien(browser, 'E2E_NV', testInfo, async (p) => {
      await expect(p.locator('#vctBang')).toHaveAttribute('data-nap', /./, NAP);
      await expect(p.locator(`#vct-${viec[0].id}`)).toHaveCount(0);   // v3.25: đã nhận, còn hạn → không ở ô "Cần xử lý" (mặc định)
      await p.locator('#vctSo [data-loc="tat"]').click();
      const the1 = p.locator(`#vct-${viec[0].id}`);
      await expect(the1).toBeVisible(NAP);
      await expect(the1).toHaveAttribute('data-kieu', 'dang-lam');   // nhóm đang làm (chủ trì)
      await expect(the1.locator('[data-action="xacNhanNhanThe"], [data-action="vctMoKhoi"][data-kieu="tu-choi"]')).toHaveCount(0);   // không chờ xác nhận / từ chối
      await expect(p.locator('#navGiaoViec')).toHaveCount(1);
    });
  });
  test('4. v3.37: ma trận 7 loại văn bản × 3 cấp lãnh đạo — không ghi Thay mặt, chủ trì là Chánh VP / Phó Chánh VP: đủ điều kiện giao; Trưởng phòng: giao thật → người giao = lãnh đạo chủ trì, người nhập = chuyên viên', async ({ browser }, testInfo) => {
    test.setTimeout(300_000);
    await voiPhien(browser, 'E2E_CV', testInfo, async (p) => {
      await moGiaoViec(p);
      await expect(p.locator('#klThThayMat')).toHaveValue('');
      for (const loai of LOAI) {
        await p.locator('#klThVanBan').selectOption('__moi__'); await p.locator('#klThLoaiVB').selectOption(loai);
        await p.locator('#klThSoKL').fill(`${khoa}-LD-${loai}`); await p.locator('#klThNgayBH').fill(cong(homNay(), -1));
        if (loai === 'KL_BTV') await p.locator('#klThSoHN').fill('7');
        await p.locator('#klThNoiDung').fill(`${khoa} LD ${loai} giao lãnh đạo`);
        await p.locator('#klThSanPham').selectOption('BAO_CAO'); await p.locator('#klThHan').fill(cong(H, 3));
        for (const [ld, cap] of [[ID.cvp, 'THUONG_TRUC'], [ID.pcvp, 'THUONG_TRUC'], [ID.e2eTp, 'PHO_CHANH_VAN_PHONG']]) {   // chủ trì cuối (Trưởng phòng) là người được giao thật
          await p.locator('#klThOwner').selectOption(`tk:${ld}`);
          await expect(p.locator('#klThCapNhan'), `${loai}: cấp nhận theo cấp của chủ trì`).toHaveValue(cap);
          if (['KL_BTV', 'TB_THUONG_TRUC'].includes(loai)) { await p.locator('#klThNganh').selectOption('KINH_TE_TONG_HOP'); await p.locator('#klThLvct').fill('Tài chính'); }
          await chonPhanLoai(p);
          await expect(p.locator('#gvConThieu'), `${loai} chủ trì ${ld}`).toHaveText('', NAP); await expect(p.locator('#klThLuu'), `${loai} chủ trì ${ld}`).toBeEnabled();
        }
        await p.locator('#klThLuuTiep').click();
        await expect(p.locator('#toastContainer'), loai).toContainText('Người giao ghi là đồng chí Demo E2E Trưởng phòng RT', NAP);
        await expect(p.locator('#klThNoiDung'), loai).toHaveValue('');
      }
    });
    const { data } = await db.from('nhiem_vu').select('id, ma, owner_tai_khoan, nguoi_theo_doi, tao_boi, giao_thay_mat_cho, giao_thay_mat_nhom, van_ban_giao_viec!inner(loai)').like('noi_dung', `${khoa} LD %`);
    expect(data.map((x) => x.van_ban_giao_viec.loai).sort()).toEqual([...LOAI].sort());
    data.forEach((x) => expect([x.owner_tai_khoan, x.nguoi_theo_doi, x.giao_thay_mat_cho, x.giao_thay_mat_nhom, x.tao_boi], x.van_ban_giao_viec.loai).toEqual([ID.e2eTp, ID.e2eTp, ID.e2eTp, null, ID.e2eCv]));
    const { data: ls } = await db.from('lich_su').select('nguoi_sua, gia_tri_moi').eq('cot', 'giao_viec').in('nhiem_vu_id', data.map((x) => x.id));
    expect(ls.length).toBe(LOAI.length); ls.forEach((l) => { expect(l.nguoi_sua).toBe(ID.e2eCv); expect(l.gia_tri_moi).toMatch(/^Nhập bởi /); });
    viec = [...viec, data.find((x) => x.van_ban_giao_viec.loai === 'CONG_VAN')];
  });

  test('5. v3.37: chuyên viên chỉ là người nhập — có Sửa thông tin giao, Nộp minh chứng; không Điều chỉnh hạn, không gửi chỉ đạo; lãnh đạo nộp minh chứng thì người nhập không có Đánh giá / Trả lại', async ({ browser }, testInfo) => {
    const v = viec[viec.length - 1]; expect(v?.giao_thay_mat_cho).toBe(ID.e2eTp);
    await voiPhien(browser, 'E2E_CV', testInfo, async (p) => {
      await moViec(p, v.id, v.ma, { boCuaToi: true });
      const ct = p.locator(`#klChiTiet-${v.id}`);
      await expect(ct.locator('[data-action="moSuaTang"]').first()).toBeVisible(NAP);
      await expect(ct.getByRole('button', { name: 'Nộp minh chứng' })).toBeVisible();
      await expect(ct.locator('[data-action="moDieuChinhHan"]')).toHaveCount(0);
      await expect(ct.getByRole('button', { name: 'Gửi chỉ đạo' })).toHaveCount(0);
    });
    const nop = await clientCuaVai('E2E_TP').rpc('nop_minh_chung', { p: { nhiem_vu_id: v.id, so_hieu: `${khoa}/KQ`, ngay_van_ban: homNay() } });
    expect(nop.error, nop.error?.message).toBeNull();
    const mc = (await db.from('minh_chung').select('id, nop_boi').eq('nhiem_vu_id', v.id).single()).data;
    expect(mc.nop_boi).toBe(ID.e2eTp);
    await voiPhien(browser, 'E2E_CV', testInfo, async (p) => {
      await moViec(p, v.id, v.ma, { boCuaToi: true });
      await expect(p.locator(`#mc-${mc.id}`)).toBeVisible(NAP);
      await expect(p.locator(`#klChiTiet-${v.id}`).getByRole('button', { name: /^(Đánh giá chất lượng|Sửa đánh giá|Trả lại)$/ })).toHaveCount(0);
    });
  });
});
