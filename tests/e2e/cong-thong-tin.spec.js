// v3.39 (migration 0147, chủ dự án duyệt 8/12/2026 — CAU-HOI X-5): CỔNG THÔNG TIN — người KHÔNG đăng nhập mở địa chỉ trang là vào thẳng ứng dụng ở
// chế độ chỉ xem (khách): giao diện như của tài khoản chỉ xem, dải đầu có nút "Đăng nhập", không có chuông, không Quản trị, không hồ sơ cá nhân.
// Cổng đóng thì màn đăng nhập như cũ. Quản trị hệ thống mở / đóng ở Quản trị › Cổng thông tin.
// Khi Edge Function chạy được ở đích kiểm thử (Supabase cục bộ của CI có edge-runtime): mở, đóng bằng chính giao diện Quản trị và khách xin mã thật
// từ function cong-thong-tin. Không có function: tài khoản khách tạo bằng service_role, function giả bằng route với mã thật của tài khoản đó.
// Chạy MỘT MÌNH, sau cùng (project v339-cong-thong-tin): trong lúc cổng mở, người chưa đăng nhập ở kịch bản khác sẽ không thấy màn đăng nhập.
// Đích đang mở cổng sẵn (staging để kiểm tay) → bỏ qua, không đụng. Chốt quyền thật ở cơ sở dữ liệu (RLS cong-0147).
import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { test, expect } from '@playwright/test';
import { contextAs, nav, NAP } from './lib/app.js';
import { storageStatePath } from './lib/roles.mjs';
import { dbAdmin } from './lib/pr2b.mjs';
import { getKeys, EMAIL_DOMAIN } from './lib/keys.mjs';
import { E2E_TAG } from './global-setup.mjs';

const KHACH = 'khach-cong-thong-tin';
const CHO_HAM = { timeout: 60_000 };   // lần gọi đầu Edge Function ở đích cục bộ phải nạp thư viện
const khongLuu = { auth: { persistSession: false, autoRefreshToken: false } };
const duong = (page) => new URL(page.url()).pathname.replace(/^.*\/vptu-mvp-task\/(staging\/)?/, '/');
const tkKhach = async () => (await dbAdmin().from('accounts').select('id, bi_khoa').eq('username', KHACH).maybeSingle()).data;
const coMig = async () => !(await dbAdmin().rpc('cong_thong_tin_mo')).error;
const don = async () => {
  const tk = await tkKhach();
  if (tk) { await dbAdmin().from('accounts').delete().eq('id', tk.id); await dbAdmin().auth.admin.deleteUser(tk.id); }
  await dbAdmin().from('nhat_ky_he_thong').delete().in('hanh_dong', ['mo_cong_thong_tin', 'dong_cong_thong_tin']).like('chi_tiet->>ly_do', `${E2E_TAG}%`);
};
// Edge Function cong-thong-tin có chạy ở đích này không (cổng đang đóng → { mo: false }).
async function coHam() {
  const k = getKeys(); const dung = new AbortController(); const hen = setTimeout(() => dung.abort(), CHO_HAM.timeout);
  try {
    const r = await fetch(`${k.url}/functions/v1/cong-thong-tin`, { method: 'POST', headers: { apikey: k.anon, Authorization: `Bearer ${k.anon}`, 'Content-Type': 'application/json' }, body: '{}', signal: dung.signal });
    return r.ok && (await r.json()).mo === false;
  } catch { return false; } finally { clearTimeout(hen); }
}
// Client đọc bằng đúng mã mà trang của khách đang dùng.
const bangMa = (ma) => { const k = getKeys(); return createClient(k.url, k.anon, { ...khongLuu, global: { headers: { Authorization: `Bearer ${ma}` } } }); };

test.describe('Cổng thông tin: xem không cần đăng nhập (v3.39)', () => {
  let boQua = '';
  test.beforeAll(async () => {
    if (!(await coMig())) boQua = 'Chưa có migration 0147 trên project này.';
    else if (await tkKhach()) boQua = 'Cổng thông tin đang mở sẵn trên project này (kiểm tay) — không đụng.';
    else await don();
  });
  test.afterAll(async () => { if (!boQua) await don(); });

  test('Cổng đóng: màn đăng nhập; mở cổng: người không đăng nhập vào thẳng chế độ chỉ xem, không ghi được, không thấy tên đăng nhập; đóng cổng: về màn đăng nhập', async ({ browser }, testInfo) => {
    test.skip(Boolean(boQua), boQua);
    test.setTimeout(240_000);
    const { viewport, baseURL, locale } = testInfo.project.use;
    const ngoai = await browser.newContext({ viewport, baseURL, locale, reducedMotion: 'reduce' });
    const p = await ngoai.newPage();
    const loi = []; p.on('pageerror', (e) => loi.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error' && /Content Security Policy|Refused to/i.test(m.text())) loi.push(m.text()); });
    // Lệnh gọi máy chủ bị từ chối ở chế độ khách: ghi vào báo cáo để rà (smoke sau phát hành đòi không lỗi console khi cổng mở), chưa làm đỏ kịch bản.
    const tuChoi = []; p.on('response', (r) => { if (r.status() >= 400 && /\/(rest|storage|auth|functions)\/v1\//.test(r.url())) tuChoi.push(`${r.status()} ${r.request().method()} ${r.url().split('?')[0]}`); });

    // 1. Cổng đóng: như trước — màn đăng nhập, không có lối xem.
    await p.goto('./');
    await expect(p.locator('#loginSection')).toBeVisible(NAP); expect(duong(p)).toBe('/Dang-nhap');
    await expect(p.locator('#dnVeXem')).toBeHidden();

    // 2. Mở cổng.
    const ham = existsSync(storageStatePath('QTHT')) && await coHam();
    console.log(`[cong-thong-tin] ${ham ? 'mở, đóng cổng bằng giao diện Quản trị và Edge Function thật' : 'không có Edge Function ở đích: tạo tài khoản khách bằng service_role, function giả bằng route'}`);
    let qt = null;
    if (ham) {   // bằng giao diện Quản trị › Cổng thông tin (function quan-tri-tai-khoan thật)
      qt = await (await contextAs(browser, 'QTHT', testInfo)).newPage();
      await qt.goto('./Quan-tri/Cong-thong-tin');
      await expect(qt.locator('#qtKhuCong')).toBeVisible(NAP);
      await expect(qt.locator('#qtTabCong')).toHaveAttribute('aria-selected', 'true');
      await expect(qt.locator('#congTrangThai')).toHaveText('Đang đóng');
      await expect(qt.locator('#congDiaChi')).toHaveValue(/\/vptu-mvp-task\/(staging\/)?$/);
      await qt.locator('#congMo').click();
      await expect(qt.locator('#qtLyDoModal')).toBeVisible();
      await expect(qt.locator('#qtLyDoMoTa')).toContainText('ai biết địa chỉ trang đều xem được');
      await qt.locator('#qtLyDoXacNhan').click();
      await expect(qt.locator('#toastContainer')).toContainText('Phải ghi lý do');   // lý do bắt buộc
      await qt.locator('#qtLyDo').fill(`${E2E_TAG} mở cổng thử`);
      await qt.locator('#qtLyDoXacNhan').click();
      await expect(qt.locator('#toastContainer')).toContainText('Đã mở cổng thông tin.', CHO_HAM);
      await expect(qt.locator('#congTrangThai')).toHaveText('Đang mở', NAP);
      await expect(qt.locator('#congDong')).toBeVisible(); await expect(qt.locator('#congMo')).toBeHidden();
      await qt.locator('#qtTabTaiKhoan').click();   // tài khoản khách không nằm trong danh sách tài khoản
      await expect(qt.locator('#qtTaiKhoanBody')).toBeVisible(); await expect(qt.locator('#qtTaiKhoanBody')).not.toContainText('Khách xem cổng thông tin');
      const nk = await dbAdmin().from('nhat_ky_he_thong').select('id').eq('hanh_dong', 'mo_cong_thong_tin').like('chi_tiet->>ly_do', `${E2E_TAG}%`);
      expect(nk.data?.length, 'nhật ký hệ thống ghi việc mở cổng').toBe(1);
    } else {   // không có function: tạo tài khoản khách bằng service_role, function cong-thong-tin giả bằng route với mã thật của tài khoản đó
      const mk = `${randomUUID()}${randomUUID()}`; const email = `${KHACH}@${EMAIL_DOMAIN}`;
      const u = await dbAdmin().auth.admin.createUser({ email, password: mk, email_confirm: true });
      expect(u.error, `tạo tài khoản khách: ${u.error?.message}`).toBeNull();
      const tao = await dbAdmin().from('accounts').insert({ id: u.data.user.id, username: KHACH, full_name: 'Khách xem cổng thông tin', role_group: 'A3', position_title: 'Khách',
        department: null, is_chief: false, must_change_password: false, chi_xem: true });
      expect(tao.error, `hồ sơ tài khoản khách: ${tao.error?.message}`).toBeNull();
      const k = getKeys();
      const dn = await createClient(k.url, k.anon, khongLuu).auth.signInWithPassword({ email, password: mk });
      expect(dn.error, `xin mã của tài khoản khách: ${dn.error?.message}`).toBeNull();
      await ngoai.route('**/functions/v1/cong-thong-tin', (route) => route.fulfill({ json: { mo: true, access_token: dn.data.session.access_token, het_han: dn.data.session.expires_at, id: u.data.user.id } }));
    }
    const khachId = (await tkKhach()).id;

    // 3. Người không đăng nhập: vào thẳng ứng dụng, chế độ chỉ xem.
    await p.goto('./');
    await expect(p.locator('#mainHeader')).toBeVisible(CHO_HAM);
    await expect(p.locator('#loginSection')).toBeHidden();
    // Khung cổng thông tin (X-7): băng nhận diện có tên hệ thống và nút Đăng nhập; không ô tên người dùng, không chuông.
    await expect(p.locator('#mainHeader .kc-ten')).toContainText('Hệ thống quản trị nhiệm vụ theo kết quả');
    await expect(p.locator('#khachDangNhap')).toBeVisible(); await expect(p.locator('#mainHeader .kc-vao')).toContainText('Dành cho cán bộ Văn phòng Tỉnh ủy');
    await expect(p.locator('#currentUserDisplay')).toBeHidden(); await expect(p.locator('#chuongBtn')).toBeHidden();
    await expect(p.locator('#viewTongQuan')).toHaveAttribute('data-nap', /./, NAP);
    await expect.poll(() => duong(p)).toBe('/Tong-quan');
    await expect(p.locator('#viewTongQuan')).toContainText('xem không cần đăng nhập');
    for (const id of ['navTongQuan', 'navKl', 'navTheoVanBan', 'navBaoCao', 'navTroGiup']) await expect(p.locator(`#${id}`)).toBeVisible();
    // Menu nằm ngang trên một thanh: các mục cùng hàng, đứng dưới băng nhận diện; ô tìm ở cuối thanh; dòng ngày và nút Kiểu giao diện ngay trên nội dung; có chân trang.
    const hop = async (bo) => p.locator(bo).boundingBox();
    const [tq, kl, giup, bang, oTim] = [await hop('#navTongQuan'), await hop('#navKl'), await hop('#navTroGiup'), await hop('#mainHeader'), await hop('#timNhanhO')];
    expect(Math.abs(tq.y - kl.y)).toBeLessThan(2); expect(Math.abs(tq.y - giup.y)).toBeLessThan(2); expect(kl.x).toBeGreaterThan(tq.x + tq.width - 1);
    expect(tq.y).toBeGreaterThan(bang.y + bang.height - 2); expect(oTim.x).toBeGreaterThan(giup.x + giup.width);
    await expect(p.locator('#kcTim #timNhanhForm')).toBeVisible(); await expect(p.locator('#kcTienIch #ngayVanBan')).toContainText('Cao Bằng, ngày');
    await expect(p.locator('#kcTienIch #banhRangBtn')).toContainText('Kiểu giao diện');
    await expect(p.locator('#kcChan')).toContainText('Văn phòng Tỉnh ủy Cao Bằng'); await expect(p.locator('#kcPhienBan')).toHaveText(/^(Bản .+)?$/);
    // Nhóm Nhiệm vụ quý BTV thả xuống: đóng sẵn; mở ra, chọn một mục thì vào màn và nhóm đóng lại, nút nhóm sáng.
    const nhomQuy = p.locator('#mainNav .menu-khoi-tha > .menu-nhom');
    await expect(nhomQuy).toHaveAttribute('aria-expanded', 'false'); await expect(p.locator('#navNqTongQuan')).toBeHidden();
    await nhomQuy.click(); await expect(p.locator('#navNqTongQuan')).toBeVisible();
    await p.locator('#navNqTongQuan').click();
    await expect.poll(() => duong(p)).toBe('/Tong-quan-quy');
    await expect(nhomQuy).toHaveAttribute('aria-expanded', 'false'); await expect(nhomQuy).toHaveClass(/co-chon/); await expect(p.locator('#navNqTongQuan')).toBeHidden();
    // Trợ giúp là một mục của thanh menu: phần viết cho khách.
    await p.locator('#navTroGiup').click();
    await expect.poll(() => duong(p)).toBe('/Tro-giup');
    await expect(p.locator('#tgNoiDung')).toContainText('Xem không cần đăng nhập'); await expect(p.locator('#navTroGiup')).toHaveAttribute('aria-selected', 'true');
    await expect(nhomQuy).not.toHaveClass(/co-chon/);
    // Điện thoại (đang ở màn Trợ giúp): thanh đầu có tên cơ quan và nút Đăng nhập; ô tìm và nút Kiểu giao diện ngay dưới thanh; menu ngang không hiện, thanh dưới có "Khác"; không tràn ngang.
    const coCu = p.viewportSize();
    await p.setViewportSize({ width: 375, height: 760 });
    await expect(p.locator('#mainHeader .ten')).toBeVisible(); await expect(p.locator('#mainHeader .kc-ten')).toBeHidden(); await expect(p.locator('#khachDangNhap')).toBeVisible();
    await expect(p.locator('#mainNav')).toBeHidden(); await expect(p.locator('#navKhacDuoi')).toBeVisible();
    await expect(p.locator('#kcTim #timNhanhO')).toBeVisible(); await expect(p.locator('#kcTim #banhRangBtn')).toBeVisible();
    expect(await p.evaluate(() => globalThis.document.documentElement.scrollWidth - globalThis.innerWidth)).toBeLessThanOrEqual(0);
    await p.setViewportSize(coCu);
    await expect(p.locator('#kcTienIch #banhRangBtn')).toBeVisible();
    for (const id of ['navDieuHanh', 'navGiaoViec', 'navDaGiao', 'navQuanTri', 'navNqCapNhat', 'navNqQuanLy']) await expect(p.locator(`#${id}`)).toHaveCount(0);
    await expect(p.locator('#viewTongQuan [data-action="openGiaoViec"]')).toHaveCount(0);
    await nav(p, 'navKl');
    await expect(p.locator('#klBody')).toHaveAttribute('data-nap', /./, NAP);
    expect(Number(await p.locator('#klBody').getAttribute('data-so-loc'))).toBeGreaterThan(0);
    await expect(p.locator('#klNutThem')).toBeHidden(); await expect(p.locator('#klToanBo')).toBeHidden();
    // Nút Kiểu giao diện (bánh răng của khách): chỉ kiểu màu, nền tối, cỡ chữ, chuyển động — không hồ sơ, mật khẩu, trợ giúp, đăng nhập, đăng xuất.
    await p.locator('#banhRangBtn').click();
    await expect(p.locator('#banhRangMenu')).toContainText('Trang nghiêm, đỏ son'); await expect(p.locator('#banhRangMenu')).toContainText('Cỡ chữ lớn');
    for (const chu of ['Hồ sơ cá nhân', 'Đổi mật khẩu', 'Trợ giúp', 'Đăng nhập']) await expect(p.locator('#banhRangMenu')).not.toContainText(chu);
    await expect(p.locator('#logoutBtn')).toHaveCount(0);
    await p.keyboard.press('Escape');
    // Đường dẫn của Quản trị, hồ sơ cá nhân → về trang đầu kèm thông báo.
    for (const d of ['./Quan-tri/Tai-khoan', './Ca-nhan']) {
      await p.goto(d);
      await expect(p.locator('#viewTongQuan')).toHaveAttribute('data-nap', /./, CHO_HAM);
      await expect(p.locator('#viewQuanTri')).toBeHidden();
      await expect(p.locator('#toastContainer')).toContainText('Chức năng này cần đăng nhập');
    }
    // Trình duyệt của khách không có phiên đăng nhập; mã của khách nằm trong sessionStorage.
    const kho = await p.evaluate(() => ({ phien: Object.keys(globalThis.localStorage).filter((x) => /^sb-.+-auth-token$/.test(x)).length, ma: globalThis.sessionStorage.getItem(Object.keys(globalThis.sessionStorage).find((x) => x.startsWith('vptu.khach.')) || '') }));
    expect(kho.phien).toBe(0);
    const ma = JSON.parse(kho.ma);
    expect(ma.id).toBe(khachId);
    // Bằng đúng mã đó: danh bạ không có tên đăng nhập, số điện thoại, ảnh; không ghi được gì (chốt ở cơ sở dữ liệu).
    const c = bangMa(ma.access_token);
    const danhBa = await c.from('accounts_public').select('username, dien_thoai, anh_url, full_name');
    expect(danhBa.error).toBeNull(); expect(danhBa.data.length).toBeGreaterThan(5);
    expect(danhBa.data.filter((a) => a.username !== null || a.dien_thoai !== null || a.anh_url !== null)).toEqual([]);
    expect((await c.rpc('dat_tuy_chon', { p_tuy_chon: { am_chuong: true } })).error?.message).toContain('Khách của cổng thông tin không thay đổi được dữ liệu');
    expect((await c.rpc('tin_he_thong_doc_het', { p_muc: 'BIET' })).error?.code).toBe('42501');

    // 4. Nút Đăng nhập → màn đăng nhập có lối quay lại xem; bấm lối đó → lại vào chế độ khách.
    await p.locator('#khachDangNhap').click();
    await expect(p.locator('#loginSection')).toBeVisible(NAP); expect(duong(p)).toBe('/Dang-nhap');
    await expect(p.locator('#mainHeader')).toBeHidden();
    await expect(p.locator('#dnVeXem')).toBeVisible(NAP);
    await p.locator('#dnXemKhach').click();
    await expect(p.locator('#khachDangNhap')).toBeVisible(CHO_HAM);
    await expect(p.locator('#viewTongQuan')).toHaveAttribute('data-nap', /./, NAP);
    expect(loi, `lỗi ở chế độ khách: ${loi.join(' | ')}`).toEqual([]);
    if (tuChoi.length) { testInfo.annotations.push({ type: 'lệnh bị từ chối ở chế độ khách', description: tuChoi.join(' | ') }); console.log(`[cong-thong-tin] lệnh bị từ chối ở chế độ khách: ${tuChoi.join(' | ')}`); }

    // 5. Đóng cổng: người chưa đăng nhập về màn đăng nhập; mã đã cấp không đọc được nhiệm vụ nữa.
    if (ham) {
      await qt.locator('#qtTabCong').click();
      await qt.locator('#congDong').click();
      await qt.locator('#qtLyDo').fill(`${E2E_TAG} đóng cổng thử`);
      await qt.locator('#qtLyDoXacNhan').click();
      await expect(qt.locator('#toastContainer')).toContainText('Đã đóng cổng thông tin.', CHO_HAM);
      await expect(qt.locator('#congTrangThai')).toHaveText('Đang đóng', NAP);
      await qt.context().close();
    } else {
      expect((await dbAdmin().from('accounts').update({ bi_khoa: true }).eq('id', khachId)).error).toBeNull();
    }
    expect((await c.from('nhiem_vu').select('id').limit(1)).data).toEqual([]);
    expect((await c.from('accounts_public').select('id')).data).toEqual([{ id: khachId }]);
    await p.goto('./');
    await expect(p.locator('#loginSection')).toBeVisible(NAP); expect(duong(p)).toBe('/Dang-nhap');
    await expect(p.locator('#mainHeader')).toBeHidden(); await expect(p.locator('#dnVeXem')).toBeHidden();
    await ngoai.close();
  });
});
