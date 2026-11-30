// v3.36 (CAU-HOI V-13 — số trước, chi tiết bấm mới mở; sau khi kiểm bản staging ở cỡ chữ lớn, mặc định của lãnh đạo). Cán bộ: dòng của một người hai
// cột (tên không bị ép), điện thoại xếp dọc. Nhiệm vụ: ô số "sắp đến hạn" ghi ngắn, số ngày ở gợi ý; "Thêm bộ lọc" đang gập đứng cùng hàng các ô lọc;
// tên chủ trì một dòng. Báo cáo: danh sách việc dưới hàng mở rộng hiện 10 việc đầu, bản in đủ dòng. Theo văn bản: dòng phụ chỉ ghi ngày ban hành
// ("nhập lên hệ thống" ở title và bản in), nhãn cảnh báo ghi ngắn. Phím Esc ẩn hộp gợi ý. Chỉ đọc; số dòng đọc tại chỗ nên chỉ so theo mẫu.
// Điện thoại (≤ 600px, kịch bản thứ hai): ô lọc, chú giải, thanh sắp xếp gập sau nút "Lọc, sắp xếp" (số ô lọc đang áp dụng ghi cạnh tên nút); thẻ nhiệm vụ
// không nhãn ô, không dòng phụ; thẻ văn bản đang gập chỉ còn tên, trích yếu, tiến độ, cảnh báo (mở văn bản thì hiện đủ); Báo cáo không hiện ô số bằng 0
// (bản in vẫn ghi). Màn rộng không đổi.
// Việc của tôi trên điện thoại (kịch bản thứ ba): ô sắp xếp, "Nhóm theo văn bản giao", chú giải gập sau nút "Lọc, sắp xếp"; dòng tóm tắt không hiện; thẻ
// không nhãn ở ô văn bản giao; hai nút việc cần làm cùng một hàng.
import { test, expect } from '@playwright/test';
import { pageAs, nav, NAP } from './lib/app.js';

test('A1: Cán bộ, Nhiệm vụ, Báo cáo, Theo văn bản — dòng gọn ở cỡ chữ lớn, số ngày của nhãn ở gợi ý, Esc ẩn gợi ý', async ({ browser }, testInfo) => {
  const page = await pageAs(browser, 'A1', testInfo, { dsGon: true });

  await nav(page, 'navCanBo');
  const cb = page.locator('#viewCanBo');
  await expect(cb.locator('.cb section').first()).toBeVisible(NAP);
  await expect(cb.locator('.dau .nut-goi')).toHaveAttribute('data-goi', /sắp đến hạn \(còn ≤ \d+ ngày\)/);
  const doNguoi = () => cb.locator('.nguoi-hang').evaluateAll((ds) => ds.map((d) => {
    const h = d.getBoundingClientRect(); const t = d.querySelector('.nguoi-ten').getBoundingClientRect(); const s = d.querySelector('.tai-so');
    return { khuon: globalThis.getComputedStyle(d).gridTemplateAreas, rong: h.width, ten: t.width, soPhai: s.getBoundingClientRect().right, hangPhai: h.right, chu: s.innerText };
  }));
  let nguoi = await doNguoi();
  if (nguoi.length) {
    for (const n of nguoi) {
      expect(n.khuon).toBe('"ten tai" "ten so"');
      expect(n.ten, 'cột tên không bị dòng số ép').toBeGreaterThan(n.rong * 0.3);
      expect(n.soPhai, 'dòng số nằm trong dòng').toBeLessThanOrEqual(n.hangPhai + 1);
      expect(n.chu).not.toContain('(còn');
    }
    await page.setViewportSize({ width: 360, height: 740 });
    nguoi = await doNguoi();
    for (const n of nguoi) {
      expect(n.khuon, 'điện thoại: tên, thanh tải, dòng số xếp dọc').toBe('"ten" "tai" "so"');
      expect(n.ten).toBeGreaterThan(n.rong * 0.8);
      expect(n.soPhai, 'điện thoại: dòng số không tràn').toBeLessThanOrEqual(n.hangPhai + 1);
    }
    await page.setViewportSize(testInfo.project.use.viewport);
  }

  await nav(page, 'navKl');
  await expect(page.locator('#klBody')).toHaveAttribute('data-nap', /./, NAP);
  await expect(page.locator('#klStats .o-so[data-nhom="SAP_DEN_HAN"]')).toHaveAttribute('data-goi', /^Còn ≤ \d+ ngày đến hạn xử lý$/);
  await expect(page.locator('#klSapGoi')).toHaveText(/^\s*\(còn ≤ \d+ ngày\)$/);
  const them = page.locator('#viewKl .kl-them'); const coSo = () => them.evaluate((d) => globalThis.getComputedStyle(d).flexBasis);
  expect(await coSo(), '"Thêm bộ lọc" đang gập: cùng hàng các ô lọc').toBe('auto');
  await them.locator('summary').click();
  expect(await coSo(), 'mở ra: trọn một hàng').toBe('100%');
  await them.locator('summary').click();
  const tenChuTri = page.locator('#klBody .bnv-ten').first();
  if (await tenChuTri.count()) expect(await tenChuTri.evaluate((d) => globalThis.getComputedStyle(d).whiteSpace)).toBe('nowrap');

  await nav(page, 'navBaoCao');
  const bc = page.locator('#viewBaoCao');
  await expect(bc.locator('#bcTheoPhong tbody tr.bc-hang').first()).toBeVisible(NAP);
  const tong = bc.locator('#bcTheoPhong tr.bc-hang td[data-nhan="Tổng"] button');
  const giaTri = await tong.evaluateAll((ds) => ds.map((d) => Number(d.textContent)));
  if (giaTri.length) {   // ô Tổng lớn nhất của bảng theo phòng
    const lon = giaTri.indexOf(Math.max(...giaTri));
    await tong.nth(lon).click();
    const viec = bc.locator('#bcMoRong .nv-dong'); const nut = bc.locator('[data-action="dsHet"][data-ds="bcViec"]');
    await expect(viec.first()).toBeVisible();
    if (await viec.count() > 10) {
      await expect(nut).toHaveText(/^Xem tất cả \d+ việc$/);
      await expect(viec.nth(9)).toBeVisible();
      await expect(viec.nth(10)).toBeHidden();
      await nut.click();
      await expect(nut).toHaveText('Chỉ hiện 10 việc đầu');
      await expect(viec.nth(10)).toBeVisible();
      await nut.click();
      await expect(viec.nth(10)).toBeHidden();
      await page.emulateMedia({ media: 'print' });
      await expect(viec.nth(10), 'bản in đủ dòng').toBeVisible();
      await page.emulateMedia({ media: 'screen' });
    } else await expect(nut).toHaveCount(0);   // ít việc: không có nút, mọi dòng hiện
    await bc.locator('#bcTheoPhong tr.bc-hang.dang td[data-nhan="Tổng"] button').click();
    await expect(bc.locator('#bcMoRong')).toHaveCount(0);
  }

  await nav(page, 'navTheoVanBan');
  const tvb = page.locator('#viewTheoVanBan');
  await expect(tvb.locator('#tvbCay')).toHaveAttribute('data-nap', /./, NAP);
  const vb = tvb.locator('.tvb-goc').first();
  if (await vb.count()) {
    await expect(vb.locator('.bnv-c-nv').first()).toHaveAttribute('title', /nhập lên hệ thống/);
    await expect(vb.locator('.bnv-hang .bnv-phu .chi-in-dong')).toBeHidden();
    await expect(vb.locator('.tvb-nguoi')).toHaveAttribute('title', /.+/);
    const nhan = tvb.locator('.tvb-goc .trang-thai.tt-cho[data-goi]').first();
    if (await nhan.count()) {
      expect(await nhan.evaluate((d) => d.firstChild.textContent)).toMatch(/^\d+ sắp đến hạn$/);
      await expect(nhan).toHaveAttribute('data-goi', /^\d+ nhiệm vụ sắp đến hạn \(còn ≤ \d+ ngày\)$/);
    }
    await page.emulateMedia({ media: 'print' });
    await expect(vb.locator('.bnv-hang .bnv-phu .chi-in-dong'), 'bản in ghi ngày nhập lên hệ thống').toBeVisible();
    await page.emulateMedia({ media: 'screen' });
  }
  const i = tvb.locator('.dau .nut-goi');
  await i.focus();
  await expect(page.locator('#goiChung')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#goiChung')).toBeHidden();
  await expect(i, 'Esc ẩn gợi ý, tiêu điểm giữ nguyên').toBeFocused();
  await page.context().close();
});

test('A1 ở khổ điện thoại: ô lọc sau nút "Lọc, sắp xếp", thẻ nhiệm vụ và thẻ văn bản gọn, Báo cáo không hiện ô số bằng 0', async ({ browser }, testInfo) => {
  const page = await pageAs(browser, 'A1', testInfo, { dsGon: true });
  const rong = testInfo.project.use.viewport; const DT = { width: 360, height: 740 };
  const khongTranNgang = async () => expect(await page.evaluate(() => globalThis.document.documentElement.scrollWidth - globalThis.innerWidth), 'không cuộn ngang').toBeLessThanOrEqual(0);

  await nav(page, 'navKl');
  await expect(page.locator('#klBody')).toHaveAttribute('data-nap', /./, NAP);
  const kl = page.locator('#viewKl'); const nut = kl.locator('.loc-nut'); const oKl = page.locator('#klLocKetLuan');
  const gap = [oKl, kl.locator('.kl-them'), kl.locator('.bnv-chu-giai'), kl.locator('.kl-sap')];
  await expect(nut, 'màn rộng: không có nút, các ô lọc hiện sẵn').toBeHidden();
  for (const o of gap) await expect(o).toBeVisible();
  await page.setViewportSize(DT);
  await expect(nut).toBeVisible();
  await expect(nut).toHaveAttribute('aria-expanded', 'false');
  for (const o of gap) await expect(o, 'điện thoại: gập sau nút').toBeHidden();
  await expect(page.locator('#klTimKiem')).toBeVisible();
  await expect(page.locator('#klStats .o-so').first()).toBeVisible();
  await khongTranNgang();
  const oVb = kl.locator('#klBody .bnv-c[data-nhan="Văn bản giao"]').first();
  if (await oVb.count()) {
    expect(await oVb.evaluate((d) => globalThis.getComputedStyle(d, '::before').display), 'thẻ nhiệm vụ không nhãn ô').toBe('none');
    const phu = kl.locator('#klBody .bnv-c[data-nhan="Văn bản giao"] > .bnv-phu').first();
    if (await phu.count()) await expect(phu, 'dòng phụ của ô chỉ còn ở ngăn chi tiết').toBeHidden();
    await expect(kl.locator('#klBody .bnv-c.han').first()).toBeVisible();
    const thuTu = await kl.locator('#klBody .hang-nv').first().evaluate((d) => ['Chủ trì theo dõi', 'Văn bản giao', 'Hạn xử lý'].map((n) => globalThis.getComputedStyle(d.querySelector(`.bnv-c[data-nhan="${n}"]`)).order));
    expect(thuTu, 'thẻ: chủ trì, văn bản giao, rồi hạn').toEqual(['1', '2', '3']);
  }
  await nut.click();
  await expect(nut).toHaveAttribute('aria-expanded', 'true');
  for (const o of gap) await expect(o).toBeVisible();
  if (await oKl.locator('option').count() > 1) {
    await oKl.selectOption({ index: 1 });
    await expect(nut).toHaveText('Lọc, sắp xếp (1)');
    await nut.click();
    await expect(oKl).toBeHidden();
    await expect(nut, 'đang gập vẫn ghi số ô lọc đang áp dụng').toHaveText('Lọc, sắp xếp (1)');
    await page.locator('#klXoaLoc').click();
    await expect(nut).toHaveText('Lọc, sắp xếp');
  } else await nut.click();
  await page.setViewportSize(rong);
  for (const o of gap) await expect(o).toBeVisible();

  await nav(page, 'navTheoVanBan');
  const tvb = page.locator('#viewTheoVanBan');
  await expect(tvb.locator('#tvbCay')).toHaveAttribute('data-nap', /./, NAP);
  const dau = tvb.locator('.tvb-goc[data-mo="0"]').first();
  if (await dau.count()) {
    const goc = tvb.locator(`[id="${await dau.getAttribute('id')}"]`);   // giữ đúng văn bản này khi data-mo đổi
    const nguoi = goc.locator('.bnv-hang .bnv-c[data-nhan="Người giao"]');
    await expect(nguoi).toBeVisible();
    await page.setViewportSize(DT);
    await expect(nguoi, 'điện thoại, văn bản đang gập: người giao hiện khi mở văn bản').toBeHidden();
    await expect(goc.locator('.bnv-hang .bnv-c[data-nhan="Ngày nhận"]')).toBeHidden();
    await expect(goc.locator('.tvb-thanh')).toBeVisible();
    await expect(tvb.locator('#tvbLoai')).toBeHidden();
    await expect(tvb.locator('.loc-nut')).toBeVisible();
    await khongTranNgang();
    await goc.locator('.tvb-mo-vb').click();
    await expect(goc).toHaveAttribute('data-mo', '1');
    await expect(nguoi).toBeVisible();
    await goc.locator('.tvb-mo-vb').click();
    await expect(goc).toHaveAttribute('data-mo', '0');
    await page.setViewportSize(rong);
  }

  await nav(page, 'navBaoCao');
  const bc = page.locator('#viewBaoCao');
  await expect(bc.locator('#bcTheoPhong tbody tr.bc-hang').first()).toBeVisible(NAP);
  const o0 = bc.locator('#bcTheoPhong .bc-hang td.so-0, #bcTheoChuyenVien .bc-hang td.so-0, #bcTheoNguon .bc-hang td.so-0').first();   // ba bảng không ẩn dòng
  if (await o0.count()) {
    await expect(o0, 'màn rộng: ô số bằng 0 ghi dấu chấm').toBeVisible();
    await page.setViewportSize(DT);
    await expect(o0, 'điện thoại: ô số bằng 0 không hiện').toBeHidden();
    await expect(bc.locator('.bc-hang td.so:not(.so-0)').first()).toBeVisible();
    await khongTranNgang();
    await page.emulateMedia({ media: 'print' });
    await expect(o0, 'bản in vẫn ghi ô số bằng 0').toBeVisible();
    await page.emulateMedia({ media: 'screen' });
    await page.setViewportSize(rong);
  }
  await page.context().close();
});

test('A3 ở khổ điện thoại: Việc của tôi — ô sắp xếp sau nút "Lọc, sắp xếp", thẻ gọn, các nút việc cần làm cùng hàng', async ({ browser }, testInfo) => {
  const page = await pageAs(browser, 'A3', testInfo);
  const man = page.locator('#viewDieuHanh');
  await expect(man.locator('#vctBang')).toHaveAttribute('data-nap', /./, NAP);
  const nut = man.locator('.loc-nut');
  const gap = [page.locator('#vctSapXep'), man.locator('.bnv-gat'), man.locator('.bnv-chu-giai'), page.locator('#vctTom')];
  await expect(nut, 'màn rộng: không có nút, ô sắp xếp hiện sẵn').toBeHidden();
  for (const o of gap) await expect(o).toBeVisible();
  await page.setViewportSize({ width: 360, height: 740 });
  await expect(nut).toBeVisible();
  for (const o of gap) await expect(o, 'điện thoại: gập sau nút (dòng tóm tắt không hiện)').toBeHidden();
  await expect(page.locator('#vctTim')).toBeVisible();
  await expect(man.locator('#vctSo .o-so').first()).toBeVisible();
  expect(await page.evaluate(() => globalThis.document.documentElement.scrollWidth - globalThis.innerWidth), 'không cuộn ngang').toBeLessThanOrEqual(0);
  const oVb = man.locator('#vctBang .bnv-c[data-nhan="Văn bản giao"]').first();
  if (await oVb.count()) expect(await oVb.evaluate((d) => globalThis.getComputedStyle(d, '::before').display), 'thẻ không nhãn ở ô văn bản giao').toBe('none');
  const haiNut = man.locator('#vctBang .bnv-dong[data-viec="nhan"] .bnv-c-viec').first();
  if (await haiNut.count()) {
    const tren = await haiNut.locator('.nut').evaluateAll((ds) => ds.map((d) => Math.round(d.getBoundingClientRect().top)));
    expect(new Set(tren).size, 'Xác nhận đã nhận việc và Từ chối cùng một hàng').toBe(1);
  }
  await nut.click();
  await expect(nut).toHaveAttribute('aria-expanded', 'true');
  for (const o of gap.slice(0, 3)) await expect(o).toBeVisible();
  await nut.click();
  await expect(page.locator('#vctSapXep')).toBeHidden();
  await page.setViewportSize(testInfo.project.use.viewport);
  for (const o of gap) await expect(o).toBeVisible();
  await page.context().close();
});
