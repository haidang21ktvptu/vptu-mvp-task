// v3.38 (migration 0144–0146, chủ dự án duyệt 8/12/2026 — CAU-HOI X-1, X-2): (1) LIÊN KẾT XEM — quản trị hệ thống tạo liên kết ở Quản trị › Liên kết
// xem (đường liên kết hiện một lần), người KHÔNG đăng nhập mở "…/Xem#k=<mã>" thấy số liệu, bảng chia theo loại văn bản, danh sách nhiệm vụ, lọc / tìm
// được, không có nút ghi nào; thu hồi xong thì liên kết báo không còn dùng được; (2) TÀI KHOẢN CHỈ XEM (demo_e2e_xem — seed): vào thẳng Tổng quan toàn
// Văn phòng, menu chỉ có các màn xem, không nút Giao việc, đường dẫn của màn ghi bị đưa về trang đầu. Chốt ghi thật ở cơ sở dữ liệu (RLS tk-0144).
// Tạo / xoá tài khoản qua Edge Function không chạy ở CI (kiểm tay trên staging). Dữ liệu mang nhãn E2E-TEST, tự dọn.
import { existsSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { contextAs, nav, NAP } from './lib/app.js';
import { OPTIONAL_USERS, storageStatePath } from './lib/roles.mjs';
import { dbAdmin } from './lib/pr2b.mjs';
import { E2E_TAG } from './global-setup.mjs';

const duong = (page) => new URL(page.url()).pathname.replace(/^.*\/vptu-mvp-task\/(staging\/)?/, '/');
const don = async () => {
  await dbAdmin().from('lien_ket_xem').delete().like('ten', `${E2E_TAG}%`);
  await dbAdmin().from('nhat_ky_he_thong').delete().in('hanh_dong', ['tao_lien_ket_xem', 'thu_hoi_lien_ket_xem']).like('doi_tuong', `${E2E_TAG}%`);
};
const coBang = async () => !(await dbAdmin().from('lien_ket_xem').select('id').limit(1)).error;

test.describe('Liên kết xem không cần đăng nhập và tài khoản chỉ xem (v3.38)', () => {
  test.beforeAll(async () => { if (await coBang()) await don(); });
  test.afterAll(async () => { if (await coBang()) await don(); });

  test('Quản trị tạo liên kết xem; người không đăng nhập mở được, lọc và tìm được, không có nút ghi; thu hồi xong thì không dùng được', async ({ browser }, testInfo) => {
    test.skip(!existsSync(storageStatePath('QTHT')), 'Chưa có demo_qtht trên project này.');
    test.skip(!(await coBang()), 'Chưa có migration 0146 trên project này.');
    const qt = await (await contextAs(browser, 'QTHT', testInfo)).newPage();
    await qt.goto('./Quan-tri/Lien-ket-xem');
    await expect(qt.locator('#currentUserDisplay')).toContainText(OPTIONAL_USERS.QTHT.fullName, NAP);
    await expect(qt.locator('#qtKhuLienKet')).toBeVisible(NAP);
    await expect(qt.locator('#qtTabLienKet')).toHaveAttribute('aria-selected', 'true');
    const ten = `${E2E_TAG} ${testInfo.project.name} ${Date.now()}`;
    await qt.locator('#lkxTao').click();
    await expect(qt.locator('#toastContainer')).toContainText('Ghi tên gợi nhớ');   // tên bắt buộc
    await qt.locator('#lkxTen').fill(ten);
    await qt.locator('#lkxTao').click();
    await expect(qt.locator('#lkxGiaTri')).toBeVisible(NAP);
    const url = await qt.locator('#lkxGiaTri').inputValue();
    expect(url).toMatch(/\/vptu-mvp-task\/Xem#k=[0-9a-f]{64}$/);
    const dong = qt.locator('#lkxBody tr', { hasText: ten });
    await expect(dong).toContainText('Đang dùng', NAP); await expect(dong).toContainText('Chưa xem');
    await qt.locator('[data-action="anLienKetXem"]').click();
    await expect(qt.locator('#lkxMoi')).toBeHidden();   // ẩn rồi thì không xem lại được đường liên kết

    // Người không đăng nhập: context mới, không có phiên.
    const { viewport, baseURL, locale } = testInfo.project.use;
    const ngoai = await browser.newContext({ viewport, baseURL, locale, reducedMotion: 'reduce' });
    const p = await ngoai.newPage();
    const loi = []; p.on('console', (m) => { if (m.type() === 'error' && /Content Security Policy|Refused to/i.test(m.text())) loi.push(m.text()); });
    p.on('pageerror', (e) => loi.push(e.message));
    await p.goto(url);
    await expect(p.locator('#xemThan .xem-so')).toBeVisible(NAP);
    await expect(p.locator('#loginSection')).toBeHidden(); await expect(p.locator('#appShell')).toBeHidden();
    await expect(p.locator('.xem-dau')).toContainText('Theo dõi thực hiện nhiệm vụ');
    const so = await p.locator('.xem-o b').allTextContents();
    expect(so).toHaveLength(4);
    const [tong, xong, trong, qua] = so.map(Number);
    expect(tong).toBeGreaterThan(0); expect(xong + trong + qua).toBe(tong);
    await expect(p.locator('.xem-loai')).toContainText('Chia theo loại văn bản');
    await expect(p.locator('#xemDs .xem-vb').first()).toBeVisible();
    expect(await p.locator('#xemSection [data-action], #xemSection [data-submit], #xemSection form').count(), 'trang Xem không có nút / biểu mẫu ghi').toBe(0);
    // Tìm: việc mẫu E2E-SEED của seed.
    await p.locator('#xemTim').fill('e2e-seed');
    await expect(p.locator('.xem-dem')).toContainText(/Đang hiện \d+ trên \d+ nhiệm vụ/);
    await expect(p.locator('#xemDs')).toContainText('E2E-SEED');
    await p.locator('[data-xem="bo-loc"]').click();
    await expect(p.locator('#xemTim')).toHaveValue('');
    // Bấm ô "Đã hoàn thành": danh sách chỉ còn việc đã hoàn thành.
    await p.locator('.xem-o.xong').click();
    await expect(p.locator('.xem-o.xong')).toHaveAttribute('aria-pressed', 'true');
    if (xong > 0) { await expect(p.locator('#xemDs .trang-thai').first()).toHaveText('Đã hoàn thành'); expect(await p.locator('#xemDs .tt-qua, #xemDs .tt-lam, #xemDs .tt-cho').count()).toBe(0); }
    // Nút Đăng nhập đưa về màn đăng nhập của hệ thống.
    await p.locator('.xem-dau a.nut').click();
    await expect(p.locator('#loginSection')).toBeVisible(NAP); expect(duong(p)).toBe('/Dang-nhap');
    expect(loi, `lỗi trên trang Xem: ${loi.join(' | ')}`).toEqual([]);

    // Lượt xem được ghi; thu hồi (lý do bắt buộc) → liên kết không còn dùng được.
    await qt.locator('#qtTabTaiKhoan').click(); await qt.locator('#qtTabLienKet').click();   // mở lại thẻ: đọc lại danh sách
    await expect(dong).toContainText('gần nhất', NAP);
    await dong.getByRole('button', { name: 'Thu hồi' }).click();
    await expect(qt.locator('#qtLyDoModal')).toBeVisible();
    await qt.locator('#qtLyDo').fill(`${ten} không còn cần`);
    await qt.locator('#qtLyDoXacNhan').click();
    await expect(qt.locator('#toastContainer')).toContainText('Đã thu hồi liên kết.');
    await expect(dong).toContainText('Đã thu hồi', NAP);
    await p.goto(url);
    await expect(p.locator('.xem-loi')).toContainText('Liên kết không còn dùng được', NAP);
    await expect(p.locator('.xem-so')).toHaveCount(0);
    // Thiếu mã: báo rõ, không gọi máy chủ.
    await p.goto('./Xem');
    await expect(p.locator('.xem-loi')).toContainText('Đường liên kết chưa đủ');
    await ngoai.close(); await qt.context().close();
  });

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
