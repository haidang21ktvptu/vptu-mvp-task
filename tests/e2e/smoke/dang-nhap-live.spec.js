// Smoke test production: bản live mở được, đăng nhập 1 tài khoản thật (secret SMOKE_*), vào app
// (đầu trang + tên cán bộ + vai trò), không lỗi console, rồi đăng xuất. Chỉ 1 lượt đăng nhập. v3.29: trước khi đăng nhập mở thẳng một đường dẫn
// chức năng và một đường dẫn lạ (trang 404 chung chuyển về app) — chưa đăng nhập thì thanh địa chỉ "/Dang-nhap"; đăng xuất cũng về "/Dang-nhap".
// v3.39 (0147): cổng thông tin đang mở thì người chưa đăng nhập vào thẳng ứng dụng ở chế độ khách (nút "Đăng nhập" trên dải đầu) thay cho màn đăng
// nhập — smoke chạy đúng ở cả hai trạng thái; màn đăng nhập luôn có ở "/Dang-nhap" và bước đăng nhập đi từ đó.
import { test, expect } from '@playwright/test';

const username = process.env.SMOKE_USERNAME;
const password = process.env.SMOKE_PASSWORD;

test('Bản live: đăng nhập 1 tài khoản vào app rồi đăng xuất', async ({ page }) => {
  test.skip(!username || !password, 'Thiếu SMOKE_USERNAME / SMOKE_PASSWORD');

  const consoleErrors = [];
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => consoleErrors.push(e.message));

  // v3.29: đường dẫn riêng từng chức năng — mở thẳng "/Tong-quan" (tệp dựng sẵn, Pages trả 200) và một đường dẫn lạ (404.html chuyển về app kèm ?p=,
  // app đặt lại thanh địa chỉ): trang đăng nhập hiện, thanh địa chỉ "/Dang-nhap", không lỗi console (kể cả chính sách nội dung chặn nhầm).
  const diaChi = () => new URL(page.url()).pathname;
  // Chưa đăng nhập: màn đăng nhập (thanh địa chỉ "/Dang-nhap"), hoặc — khi cổng thông tin đang mở — khung ứng dụng ở chế độ khách.
  // Trang chỉ đổi thanh địa chỉ sang "/Dang-nhap" SAU khi đã quyết định không vào chế độ khách — chờ một trong hai trạng thái cuối. true = chế độ khách.
  const trangThai = async () => {
    if (await page.locator('#khachDangNhap').isVisible()) return 'khach';
    return /\/Dang-nhap$/.test(diaChi()) && await page.locator('#loginSection').isVisible() ? 'dang-nhap' : '';
  };
  const chuaDangNhap = async (nhan) => {
    await expect.poll(trangThai, { message: nhan, timeout: 30_000 }).not.toBe('');
    return (await trangThai()) === 'khach';
  };
  const mo = await page.goto('./Tong-quan');
  expect(mo?.status(), 'Pages trả tệp Tong-quan.html').toBe(200);
  const congMo = await chuaDangNhap('mở thẳng /Tong-quan');
  for (const d of ['./Dang-nhap', './Quan-tri', './Quan-tri/Tai-khoan']) {   // có cả Quan-tri.html lẫn thư mục Quan-tri/ (index.html): đường nào Pages chọn cũng vào app
    expect((await page.goto(d))?.status(), `Pages trả ${d}`).toBe(200);
    if (d === './Dang-nhap') await expect(page.locator('#loginSection'), '"/Dang-nhap" luôn là màn đăng nhập').toBeVisible();
    else expect(await chuaDangNhap(d), `${d}: cùng trạng thái cổng`).toBe(congMo);
  }
  await page.goto('./khong-co-chuc-nang-nay');
  expect(await chuaDangNhap('đường dẫn lạ'), 'đường dẫn lạ: cùng trạng thái cổng').toBe(congMo);
  expect(consoleErrors.filter((e) => !/404/.test(e)), 'không lỗi console khi mở thẳng đường dẫn').toEqual([]);
  consoleErrors.length = 0;

  await page.goto('./Dang-nhap');
  await expect(page.locator('#loginSection')).toBeVisible();
  await expect.poll(diaChi).toMatch(/\/Dang-nhap$/);
  await page.locator('#loginUsername').fill(username);
  await page.locator('#loginPassword').fill(password);
  await page.locator('#loginSubmitBtn').click();

  await expect(page.locator('#loginError')).toBeEmpty();
  await expect(page.locator('#mainHeader')).toBeVisible();
  await expect(page.locator('#currentUserDisplay')).not.toBeEmpty();
  await expect(page.locator('#currentRoleDisplay')).not.toBeEmpty();
  await expect(page.locator('#loginSection')).toBeHidden();
  await expect.poll(diaChi, 'vào app: đường dẫn của chức năng, không còn "/Dang-nhap"').not.toMatch(/\/Dang-nhap$/);
  expect(consoleErrors, 'không có lỗi console sau khi vào app').toEqual([]);

  await page.locator('#banhRangBtn').click(); // GĐ23: Đăng xuất trong menu bánh răng
  await page.locator('#logoutBtn').click();
  await expect(page.locator('#loginSection')).toBeVisible();
  await expect.poll(diaChi).toMatch(/\/Dang-nhap$/);
});
