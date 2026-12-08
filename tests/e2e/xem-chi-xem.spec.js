// v3.38 (migration 0144, chủ dự án duyệt 8/12/2026 — CAU-HOI X-2): TÀI KHOẢN CHỈ XEM (demo_e2e_xem — seed): vào thẳng Tổng quan toàn Văn phòng, menu
// chỉ có các màn xem, không nút Giao việc, đường dẫn của màn ghi bị đưa về trang đầu. Chốt ghi thật ở cơ sở dữ liệu (RLS tk-0144).
// v3.39 (0147): phần liên kết xem có mã (0146) đã gỡ — xem không cần đăng nhập nay là cổng thông tin (cong-thong-tin.spec.js).
import { existsSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { contextAs, nav, NAP } from './lib/app.js';
import { OPTIONAL_USERS, storageStatePath } from './lib/roles.mjs';

const duong = (page) => new URL(page.url()).pathname.replace(/^.*\/vptu-mvp-task\/(staging\/)?/, '/');

test.describe('Tài khoản chỉ xem (v3.38)', () => {
  test('Tài khoản chỉ xem: vào Tổng quan toàn Văn phòng; menu chỉ có các màn xem; không nút Giao việc; đường dẫn của màn ghi về trang đầu', async ({ browser }, testInfo) => {
    test.skip(!existsSync(storageStatePath('E2E_XEM')), 'Chưa có demo_e2e_xem trên project này (cần migration 0144 + nạp seed).');
    const page = await (await contextAs(browser, 'E2E_XEM', testInfo)).newPage();
    await page.goto('./');
    await expect(page.locator('#mainHeader')).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('#currentUserDisplay')).toContainText(OPTIONAL_USERS.E2E_XEM.fullName);
    await expect(page.locator('#currentRoleDisplay')).toHaveText('Tài khoản xem thử (chỉ xem)');
    await expect(page.locator('#viewTongQuan')).toHaveAttribute('data-nap', /./, NAP);   // trang đầu là Tổng quan
    await expect.poll(() => duong(page)).toBe('/Tong-quan');
    await expect(page.locator('#viewTongQuan')).toContainText('tài khoản chỉ xem');
    for (const id of ['navTongQuan', 'navKl', 'navTheoVanBan', 'navBaoCao']) await expect(page.locator(`#${id}`)).toBeVisible();
    for (const id of ['navDieuHanh', 'navGiaoViec', 'navDaGiao', 'navQuanTri', 'navNqCapNhat', 'navNqQuanLy']) await expect(page.locator(`#${id}`)).toHaveCount(0);
    await expect(page.locator('#viewTongQuan [data-action="openGiaoViec"]')).toHaveCount(0);
    await expect(page.locator('#viewTongQuan [data-action="tqToanBo"]')).toHaveCount(0);   // không có "Phạm vi của tôi"
    // Toàn bộ nhiệm vụ: có dữ liệu, không nút thêm nhiệm vụ, không nút đổi phạm vi.
    await nav(page, 'navKl');
    await expect(page.locator('#klBody')).toHaveAttribute('data-nap', /./, NAP);
    expect(Number(await page.locator('#klBody').getAttribute('data-so-loc'))).toBeGreaterThan(0);
    await expect(page.locator('#klNutThem')).toBeHidden(); await expect(page.locator('#klToanBo')).toBeHidden();
    await expect.poll(() => duong(page)).toBe('/Nhiem-vu');
    // Gõ thẳng đường dẫn của màn ghi → về trang đầu kèm thông báo.
    await page.goto('./Giao-viec');
    await expect(page.locator('#viewTongQuan')).toHaveAttribute('data-nap', /./, NAP);
    await expect(page.locator('#viewGiaoViec')).toBeHidden();
    await expect(page.locator('#toastContainer')).toContainText('Đường dẫn không thuộc chức năng');
    await page.context().close();
  });
});
