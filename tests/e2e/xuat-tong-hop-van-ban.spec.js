// v3.41: màn Theo văn bản → "Xuất Excel tổng hợp…" → hộp chọn loại văn bản và khoảng ngày ban hành (bộ lọc), xem trước số đếm, tải tệp
// tong-hop-nhiem-vu-<loại>-den-<ngày>.xlsx gồm các trang Tổng hợp | Chưa hoàn thành | Đã hoàn thành (v3.42: đúng hạn, chậm theo hạn ban đầu) | danh sách
// theo từng văn bản | Theo cơ quan trình; v3.42: ô chọn tính nhiệm vụ đã gia hạn là chậm tiến độ khi đã qua hạn ban đầu. Cũng mở được từ
// menu "Xuất, in" của màn Nhiệm vụ. Dữ liệu riêng: Chánh Văn phòng giao (RPC giao_viec, token vai) hai việc từ một công văn có khoá riêng; tự dọn.
// Phần xuất chỉ đọc; đọc lại tệp tải về để kiểm tên các trang tính và có đúng văn bản vừa tạo.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { pageAs, nav, NAP } from './lib/app.js';
import { getKeys } from './lib/keys.mjs';
import { E2E_TAG } from './global-setup.mjs';
import { khoaRieng, donVanBan, clientCuaVai } from './lib/du-lieu.mjs';

const CVP_ID = '00000000-0000-4000-8000-000000000001'; // demo_cvp (A1, is_chief)
const KL_ID = '00000000-0000-4000-8000-000000000010';  // demo_e2e_kl (A3, TONG_HOP) — chủ trì
const homNayVN = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
const congNgay = (d, n) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };

test.describe.serial('Xuất Excel tổng hợp theo loại văn bản', () => {
  let db; let khoa;

  test.beforeAll(async ({}, testInfo) => { // eslint-disable-line no-empty-pattern
    const k = getKeys();
    db = createClient(k.url, k.service, { auth: { persistSession: false, autoRefreshToken: false } });
    khoa = khoaRieng('THVB', testInfo);
    await donVanBan(db, khoa); // dấu vết lần chạy dở trước của cùng khoá
    const a1 = clientCuaVai('A1'); const homNay = homNayVN();
    const chung = { owner_don_vi_ma: 'TONG_HOP', owner_tai_khoan: KL_ID, nguoi_theo_doi: CVP_ID, san_pham_loai: 'BAO_CAO', loai_thoi_han_ma: 'CO_HAN_CU_THE',
      han_xu_ly: congNgay(homNay, 12), ngay_nhan_van_ban: homNay, theo_1400: true, do_khan: 'THUONG', nguon_nhiem_vu_ma: 'NHIEM_VU_PHAT_SINH' };
    const r1 = await a1.rpc('giao_viec', { p: { ...chung, noi_dung: `${E2E_TAG} THVB việc một ${testInfo.project.name}`,
      van_ban: { loai: 'CONG_VAN', so_ket_luan: khoa, ngay_ban_hanh: congNgay(homNay, -5), ngay_nhan: homNay } } });
    if (r1.error) throw new Error(`giao_viec (việc một) thất bại: ${r1.error.message}`);
    const r2 = await a1.rpc('giao_viec', { p: { ...chung, noi_dung: `${E2E_TAG} THVB việc hai ${testInfo.project.name}`, van_ban_id: r1.data.van_ban_id } });
    if (r2.error) throw new Error(`giao_viec (việc hai) thất bại: ${r2.error.message}`);
  });
  test.afterAll(async () => { if (db && khoa) await donVanBan(db, khoa); });

  test('A1: bộ lọc loại văn bản và ngày ban hành, số đếm xem trước, tệp tải về có trang Chưa hoàn thành và đúng văn bản vừa tạo; mở được từ màn Nhiệm vụ', async ({ browser }, testInfo) => {
    test.setTimeout(120_000);   // tệp gồm mọi nhiệm vụ của một loại văn bản: đọc thêm minh chứng, diễn biến rồi mới tải
    const page = await pageAs(browser, 'A1', testInfo);
    await nav(page, 'navTheoVanBan');
    await expect(page.locator('#tvbCay')).toHaveAttribute('data-nap', /./, NAP);
    await page.locator('#tvbXuatTongHop').click();
    await expect(page.locator('#thvbModal')).toBeVisible();
    await expect(page.locator('#thvbLoai')).toHaveValue('KL_BTV');   // chưa lọc loại nào trên màn hình → mặc định Kết luận Hội nghị Ban Thường vụ
    await expect(page.locator('#thvbTu')).toHaveValue(/^\d{4}-01-01$/);
    const den = await page.locator('#thvbDen').inputValue();
    expect(den).toBe(homNayVN());
    // Ngày bắt đầu sau ngày kết thúc → báo ngay, không cho tải
    await page.locator('#thvbTu').fill('2099-01-01');
    await expect(page.locator('#thvbXemTruoc')).toContainText('Ngày bắt đầu phải không sau ngày kết thúc', NAP);
    await expect(page.locator('#thvbXuat')).toBeDisabled();
    // Công văn ban hành trong 10 ngày gần đây: có ít nhất hai việc vừa tạo
    await page.locator('#thvbLoai').selectOption('CONG_VAN');
    await page.locator('#thvbTu').fill(congNgay(den, -10));
    await expect(page.locator('#thvbXemTruoc')).toContainText(/\d+ văn bản · \d+ nhiệm vụ: \d+ đã hoàn thành, \d+ chưa hoàn thành \(trong đó \d+ chậm tiến độ, đã quá hạn\)/);
    const so = (await page.locator('#thvbXemTruoc').innerText()).match(/\d+/g).map(Number);
    expect(so[0]).toBeGreaterThanOrEqual(1); expect(so[1]).toBeGreaterThanOrEqual(2); expect(so[3]).toBeGreaterThanOrEqual(2);
    await expect(page.locator('#thvbXuat')).toBeEnabled();
    // v3.42: mặc định không chọn; chọn thì số xem trước tính lại và tệp ghi rõ cách tính
    await expect(page.locator('#thvbHanGoc')).not.toBeChecked();
    await page.locator('#thvbHanGoc').check();
    await expect(page.locator('#thvbXemTruoc')).toContainText(/trong đó \d+ chậm tiến độ/);
    const [tai] = await Promise.all([page.waitForEvent('download', { timeout: 90_000 }), page.locator('#thvbXuat').click()]);
    await expect(page.locator('#toastContainer')).toContainText('Đã xuất');
    expect(tai.suggestedFilename()).toBe(`tong-hop-nhiem-vu-cong-van-den-${den.slice(8, 10)}-${den.slice(5, 7)}-${den.slice(0, 4)}.xlsx`);
    const tep = new TextDecoder().decode(readFileSync(await tai.path()));   // ZIP kiểu STORE: các phần XML nằm nguyên văn trong tệp
    const wb = tep.slice(tep.indexOf('<workbook '), tep.indexOf('</workbook>'));
    expect([...wb.matchAll(/<sheet name="([^"]+)"/g)].map((m) => m[1])).toEqual(['Tổng hợp', 'Chưa hoàn thành', 'Đã hoàn thành', 'Danh sách nhiệm vụ', 'Theo cơ quan trình']);
    expect(tep).toContain(khoa);
    expect(tep).toContain('TỔNG HỢP NHIỆM VỤ THEO CÔNG VĂN');
    expect(tep).toContain('C. NHIỆM VỤ CÒN TRONG HẠN, CHƯA GIA HẠN: ');
    expect(tep).toContain('A. NHIỆM VỤ CHẬM TIẾN ĐỘ (ĐÃ QUÁ HẠN; NHIỆM VỤ ĐÃ GIA HẠN TÍNH THEO HẠN BAN ĐẦU): ');   // theo ô đã chọn
    expect(tep).toContain('B. HOÀN THÀNH ĐÚNG HẠN: ');   // trang "Đã hoàn thành"
    expect(tep).toContain('Nhiệm vụ đã hoàn thành: đúng hạn, chậm (xét theo hạn ban đầu)');
    expect(tep).toContain(`THVB việc hai ${testInfo.project.name}`);
    await expect(page.locator('#thvbModal')).toBeHidden();
    // Đang lọc một loại ở màn Theo văn bản → hộp xuất lấy sẵn loại đó
    await page.locator('#tvbLoai').selectOption('TB_THUONG_TRUC');
    await page.locator('#tvbXuatTongHop').click();
    await expect(page.locator('#thvbLoai')).toHaveValue('TB_THUONG_TRUC');
    await page.locator('#thvbForm [data-action="dongXuatTongHop"]').click();
    await expect(page.locator('#thvbModal')).toBeHidden();
    // Mở từ menu "Xuất, in" của màn Nhiệm vụ
    await nav(page, 'navKl');
    await expect(page.locator('#klBody')).toHaveAttribute('data-nap', /./, NAP);
    await page.locator('#klXuatMo').click();
    await page.locator('#klXuatTongHop').click();
    await expect(page.locator('#thvbModal')).toBeVisible();
    await expect(page.locator('#thvbXemTruoc')).not.toHaveText('Đang nạp số liệu…', NAP);
    await page.context().close();
  });
});
