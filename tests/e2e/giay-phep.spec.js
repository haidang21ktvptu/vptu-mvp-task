// v3.40 (migration 0148 — docs/BO-CAI.md đợt 1, SPEC GP-1…GP-5): Quản trị › Giấy phép. Quản trị hệ thống cấp mã kích hoạt cho một đơn vị, khoá (lý do
// bắt buộc), mở khoá, gia hạn; tài khoản thường không có thẻ này và mở thẳng đường dẫn cũng không vào được. Chốt quyền thật ở cơ sở dữ liệu (RLS gp-0148).
import { existsSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { contextAs, pageAs, NAP } from './lib/app.js';
import { storageStatePath } from './lib/roles.mjs';
import { dbAdmin, homNay, cong, dd } from './lib/pr2b.mjs';
import { E2E_TAG } from './global-setup.mjs';

const TEN = `${E2E_TAG} Đơn vị nhận bộ cài`;
const coMig = async () => !(await dbAdmin().from('giay_phep').select('id').limit(1)).error;
const don = async () => {
  await dbAdmin().from('giay_phep').delete().like('ten_don_vi', `${E2E_TAG}%`);
  await dbAdmin().from('nhat_ky_he_thong').delete().like('hanh_dong', 'giay_phep_%').like('doi_tuong', `${E2E_TAG}%`);
};

test.describe.serial('Quản trị › Giấy phép: cấp mã, khoá, mở khoá, gia hạn', () => {
  let co = false;
  test.beforeAll(async () => { co = await coMig(); if (co) await don(); });
  test.afterAll(async () => { if (co) await don(); });
  test.beforeEach(() => {
    test.skip(!co, 'Chưa có migration 0148 trên đích kiểm thử này.');
    test.skip(!existsSync(storageStatePath('QTHT')), 'Chưa có demo_qtht trên project này.');
  });

  test('quản trị hệ thống cấp mã cho một đơn vị, khoá rồi mở khoá, gia hạn; nhật ký hệ thống ghi đủ', async ({ browser }, testInfo) => {
    const context = await contextAs(browser, 'QTHT', testInfo);
    const qt = await context.newPage();
    await qt.goto('./Quan-tri/Giay-phep');
    await expect(qt.locator('#qtTabGiayPhep')).toHaveAttribute('aria-selected', 'true', NAP);
    await expect(qt.locator('#qtGpForm')).toBeVisible(NAP);

    // Cấp mã: tên đơn vị bắt buộc, hạn để trống = không thời hạn.
    await qt.locator('#qtGpForm button[type="submit"]').click();   // chưa nhập tên: không cấp, báo ngay
    await expect(qt.locator('#toastContainer')).toContainText('Nhập tên đơn vị');
    await qt.locator('#qtGpTen').fill(TEN);
    await qt.locator('#qtGpGhiChu').fill('thử tự động');
    await qt.locator('#qtGpForm button[type="submit"]').click();
    const dong = qt.locator('#qtGpBody tr', { hasText: TEN });
    await expect(dong).toHaveCount(1, NAP);
    await expect(dong.locator('.gp-ma')).toHaveText(/^HTQT-[0-9A-F]{5}(-[0-9A-F]{5}){3}$/);
    await expect(dong).toContainText('Không thời hạn');
    await expect(dong.locator('.trang-thai')).toHaveText('Hiệu lực');
    await expect(dong).toContainText('Chưa kích hoạt');

    // Khoá: bỏ trống lý do thì không khoá được.
    await dong.getByRole('button', { name: 'Khoá', exact: true }).click();
    await expect(qt.locator('#qtLyDoModal')).toBeVisible();
    await expect(qt.locator('#qtLyDoMoTa')).toContainText('dừng hoạt động');
    await qt.locator('#qtLyDoXacNhan').click();
    await expect(qt.locator('#qtLyDoModal')).toBeVisible();
    await qt.locator('#qtLyDo').fill(`${E2E_TAG} khoá thử`);
    await qt.locator('#qtLyDoXacNhan').click();
    await expect(dong.locator('.trang-thai')).toHaveText('Đã khoá', NAP);
    await expect(dong).toContainText(`${E2E_TAG} khoá thử`);

    await dong.getByRole('button', { name: 'Mở khoá', exact: true }).click();
    await qt.locator('#qtLyDo').fill(`${E2E_TAG} mở thử`);
    await qt.locator('#qtLyDoXacNhan').click();
    await expect(dong.locator('.trang-thai')).toHaveText('Hiệu lực', NAP);

    // Gia hạn: ô ngày mang nhãn "Hạn dùng mới", để trống được (không thời hạn); đặt hạn sau 10 ngày → "Còn 10 ngày".
    await dong.getByRole('button', { name: 'Gia hạn', exact: true }).click();
    await expect(qt.locator('#qtNgayWrap')).toBeVisible();
    await expect(qt.locator('#qtNgayNhan')).toContainText('Hạn dùng mới');
    await expect(qt.locator('#qtNgay')).toHaveValue('');
    await qt.locator('#qtNgay').fill(cong(homNay(), 10));
    await qt.locator('#qtLyDo').fill(`${E2E_TAG} gia hạn thử`);
    await qt.locator('#qtLyDoXacNhan').click();
    await expect(dong.locator('.trang-thai')).toHaveText('Còn 10 ngày', NAP);
    await expect(dong).toContainText(dd(cong(homNay(), 10)));

    const nk = await dbAdmin().from('nhat_ky_he_thong').select('hanh_dong').like('doi_tuong', `${E2E_TAG}%`).like('hanh_dong', 'giay_phep_%');
    expect((nk.data || []).map((n) => n.hanh_dong).sort()).toEqual(['giay_phep_cap', 'giay_phep_gia_han', 'giay_phep_khoa', 'giay_phep_mo']);
    await context.close();
  });

  test('chuyên viên không có thẻ Giấy phép; mở thẳng đường dẫn cũng không vào được', async ({ browser }, testInfo) => {
    const page = await pageAs(browser, 'A3', testInfo);
    await page.goto('./Quan-tri/Giay-phep');
    await expect(page.locator('#currentUserDisplay')).toBeVisible(NAP);
    await expect(page.locator('#qtGpForm')).toHaveCount(0);
    await expect(page.locator('#qtTabGiayPhep')).toBeHidden();
    await page.context().close();
  });
});
