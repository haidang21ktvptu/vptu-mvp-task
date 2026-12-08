// Playwright chạy trên bản build Vite (vite preview) trỏ tới staging; 2 kích thước màn hình
// (1280px máy tính, 360px điện thoại — SPEC NF-4).
//
// Tiết kiệm lượt đăng nhập (giới hạn 30 lượt/5 phút/IP): project `desktop` và `mobile` dùng phiên do global-setup
// tạo, mỗi context một cặp token riêng qua refresh (lib/app.js, CI-4); project `dang-nhap` (kịch bản 1–3: đăng nhập thật
// qua form rồi đăng xuất, kịch bản 3 đã ở kích thước điện thoại) chạy SAU CÙNG vì đăng xuất huỷ phiên ở mọi thiết bị.
// Tổng 7 lượt đăng nhập/lần chạy.
//
// workers = 2 (GĐ18): mỗi spec ghi dữ liệu có tài khoản A3 riêng (seed demo_e2e_*), realtime có cặp A2/A3 riêng phòng E2E_RT,
// kl-dashboard đọc bằng PCVP khối Quản trị (không spec nào ghi ở đó); các assert "ô Tổng + 1" đổi thành "≥" vì worker kia có
// thể thêm việc cùng lúc. Project mobile chạy SAU desktop (dependencies) để cùng một spec không chạy chồng trên cùng tài khoản.
//
// Thời gian CI (GĐ15, mục tiêu job kiem-thu-staging < 3 phút): điện thoại CHỈ chạy các spec nhạy bố cục — đăng nhập,
// màn hình chuyên viên, form giao việc, luồng nhận việc (thẻ dọc, modal, bàn phím). Dashboard, realtime, quản trị,
// điều hành ngoại lệ chỉ chạy máy tính: logic không phụ thuộc kích thước và phần realtime là phần tốn thời gian nhất.
import { defineConfig } from '@playwright/test';
import { getKeys } from './lib/keys.mjs';
import { BASE_URL } from './global-setup.mjs';
import { DESKTOP, MOBILE } from './lib/devices.mjs';

const keys = getKeys();


export default defineConfig({
  testDir: '.',
  testMatch: /.*\.spec\.js/,
  testIgnore: ['**/smoke/**'],
  fullyParallel: false,
  workers: Number(process.env.E2E_WORKERS) || 2,   // v3.18: CI đặt theo đích (cục bộ trên runner 3, staging 2)
  retries: Number(process.env.E2E_RETRIES) || 0,   // chỉ đích hosted chập chờn (staging đêm) mới đặt 1
  timeout: 60_000,
  expect: { timeout: 10_000 },
  // Trên GitHub Actions thêm reporter `github`: mỗi test đỏ thành một annotation (tệp, dòng, thông báo lỗi) ngay trên PR và đọc được qua API
  // check-runs — không phải tải artifact playwright-report mới biết test nào đỏ.
  reporter: process.env.GITHUB_ACTIONS ? [['github'], ['list'], ['html', { open: 'never' }]] : [['list'], ['html', { open: 'never' }]],
  globalSetup: './global-setup.mjs',
  use: {
    baseURL: BASE_URL,
    locale: 'vi-VN',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: DESKTOP, testIgnore: ['**/dang-nhap.spec.js', '**/doi-mat-khau.spec.js', '**/chi-dao-tt.spec.js', '**/bo-cuc-mobile.spec.js', '**/tt-giao-viec.spec.js', '**/tu-choi-ba-phia.spec.js', '**/viec-moi-tung-nguoi.spec.js', '**/giao-lai-chu-tri.spec.js', '**/ca-nhan-anh.spec.js', '**/id-duy-nhat.spec.js', '**/cap-nhat-nhanh-han.spec.js', '**/giao-viec-kiem-nhiem.spec.js', '**/giao-viec-ma-tran.spec.js', '**/giao-viec-nhieu.spec.js', '**/nghiem-thu.spec.js', '**/hanh-trinh-5-loai-van-ban.spec.js', '**/b4-b6-lanh-dao.spec.js', '**/pr3-*.spec.js', '**/thay-mat-nhom.spec.js', '**/cv-giao-viec.spec.js', '**/cv-xem-phong.spec.js', '**/nguon-van-ban.spec.js', '**/quan-tri-sua-tai-khoan.spec.js', '**/nhap-theo-tang.spec.js', '**/nhap-excel.spec.js', '**/theo-van-ban-chuyen-vien.spec.js', '**/xem-toan-bo.spec.js', '**/tong-quan-lanh-dao.spec.js', '**/ra-soat-muc-tieu.spec.js', '**/phan-loai.spec.js', '**/quyen-v329.spec.js', '**/cong-thong-tin.spec.js', '**/_dem-goi/**', '**/smoke/**'] },
    // GĐ19: chi-dao-tt ghi nhiệm vụ vào phạm vi PCVP2 (Quản trị) — chạy SAU desktop để không đua với bộ số kl-dashboard (PCVP2).
    { name: 'chi-dao-tt', use: DESKTOP, testMatch: /chi-dao-tt\.spec\.js/, dependencies: ['desktop'] },
    // Spec nhạy bố cục — chạy cả hai kích thước (dang-nhap ở project riêng bên dưới).
    { name: 'mobile', use: MOBILE, testMatch: [/kl-chuyen-vien\.spec\.js/, /kl-them-nhiem-vu\.spec\.js/, /nhiem-vu\.spec\.js/], testIgnore: ['**/smoke/**'], dependencies: ['desktop'] },
    // GĐ23: bố cục điện thoại mở 3 trang phạm vi rộng (A0/A1/A2) — chạy riêng SAU mobile (một file = một worker) để không cùng lúc với các spec KL
    // nặng làm staging chạm statement timeout (v_nhiem_vu / v_ngoai_le).
    { name: 'bo-cuc', use: MOBILE, testMatch: /bo-cuc-mobile\.spec\.js/, dependencies: ['mobile'] },
    // GĐ22: Thường trực giao việc (A0 → CVP) và từ chối ba phía (E2E_NV ↔ A2) đổi trang chủ của A1/A2/E2E_NV — chạy sau các project trên.
    { name: 'gd22', use: DESKTOP, testMatch: [/tt-giao-viec\.spec\.js/, /tu-choi-ba-phia\.spec\.js/, /viec-moi-tung-nguoi\.spec\.js/, /giao-lai-chu-tri\.spec\.js/], dependencies: ['desktop', 'mobile', 'bo-cuc', 'chi-dao-tt'] },
    // PR-2a (logic, chỉ máy tính): ảnh hồ sơ, id duy nhất, Cập nhật nhanh khoá hạn (Q7), Giao việc theo phạm vi kiêm nhiệm (C3 — đổi phân công
    // PCVP/PCVP2 trong lúc chạy nên chạy SAU mọi project đọc số liệu của hai tài khoản này; tài khoản A3 riêng mỗi spec).
    { name: 'pr2a', use: DESKTOP, testMatch: [/ca-nhan-anh\.spec\.js/, /id-duy-nhat\.spec\.js/, /cap-nhat-nhanh-han\.spec\.js/, /giao-viec-kiem-nhiem\.spec\.js/],
      dependencies: ['desktop', 'mobile', 'bo-cuc', 'chi-dao-tt', 'gd22'] },
    // PR-2b (logic, chỉ máy tính): ma trận biểu mẫu Giao việc (0077: không còn hạn nộp), nghiệm thu, hành trình 5 loại văn bản, B4–B6 — chạy SAU mọi project nặng (pr2a đổi cờ /
    // phân công tạm) và NỐI TIẾP nhau (mỗi lúc một spec): CI #97 — nhiều phiên realtime cùng nạp lại làm staging Nano statement timeout.
    // Chạy riêng cả chuỗi: npx playwright test --project='pr2b-*' --no-deps --workers=1 (kèm biến đích).
    { name: 'pr2b-giao-viec', use: DESKTOP, testMatch: /giao-viec-ma-tran\.spec\.js/, dependencies: ['desktop', 'mobile', 'bo-cuc', 'chi-dao-tt', 'gd22', 'pr2a'] },
    { name: 'pr2b-giao-nhieu', use: DESKTOP, testMatch: /giao-viec-nhieu\.spec\.js/, dependencies: ['pr2b-giao-viec'] },   // v3.17: lưới nhiều nhiệm vụ, tự giao, tìm nhanh
    { name: 'pr2b-nghiem-thu', use: DESKTOP, testMatch: /nghiem-thu\.spec\.js/, dependencies: ['pr2b-giao-nhieu'] },
    { name: 'pr2b-hanh-trinh', use: DESKTOP, testMatch: /hanh-trinh-5-loai-van-ban\.spec\.js/, dependencies: ['pr2b-nghiem-thu'] },
    { name: 'pr2b-b4-b6', use: DESKTOP, testMatch: /b4-b6-lanh-dao\.spec\.js/, dependencies: ['pr2b-hanh-trinh'] },
    // PR-3 (chỉ máy tính): giao thật mỗi vai (cờ quan_tri_kl / kiêm nhiệm tạm), vướng mắc, hiển thị + Xuất Excel — nối tiếp sau pr2b-b4-b6, mỗi lúc một
    // spec. Ma trận ô Nguồn 7 vai × 5 loại nằm trong pr2b-giao-viec (cùng phiên). Chạy riêng: npx playwright test --project='pr3-*' --no-deps --workers=1.
    { name: 'pr3-giao-that', use: DESKTOP, testMatch: /pr3-giao-that\.spec\.js/, dependencies: ['pr2b-b4-b6'] },
    { name: 'pr3-thay-mat-nhom', use: DESKTOP, testMatch: /thay-mat-nhom\.spec\.js/, dependencies: ['pr3-giao-that'] },   // v3.18: thay mặt nhóm (demo_qtht cờ tạm), duyệt theo nhóm (PCVP)
    { name: 'dot-e-cv-giao', use: DESKTOP, testMatch: /cv-giao-viec\.spec\.js/, dependencies: ['pr3-thay-mat-nhom'] },   // v3.18 Đợt E: chuyên viên giao thẳng, cấu hình coi như đã nhận (tạm)
    { name: 'dot-c1-cv-xem-phong', use: DESKTOP, testMatch: /cv-xem-phong\.spec\.js/, dependencies: ['dot-e-cv-giao'] },   // v3.19 Đợt C1: chuyên viên xem cả phòng (cấu hình 2 tạm), cập nhật + minh chứng nhanh
    { name: 'dot-c2-nguon', use: DESKTOP, testMatch: /nguon-van-ban\.spec\.js/, dependencies: ['dot-c1-cv-xem-phong'] },   // v3.19 Đợt C2: ba ô nguồn, mã theo nguồn, giao thêm từ văn bản
    { name: 'pr3-vuong-mac', use: DESKTOP, testMatch: /pr3-vuong-mac\.spec\.js/, dependencies: ['dot-c2-nguon'] },
    { name: 'pr3-hien-thi', use: DESKTOP, testMatch: /pr3-hien-thi\.spec\.js/, dependencies: ['pr3-vuong-mac'] },
    // PR-4 (chỉ máy tính, một phiên demo_qtht): sửa phòng + chức danh demo_e2e_dh rồi trả lại — nối sau pr3-hien-thi, trước dang-nhap.
    { name: 'pr4', use: DESKTOP, testMatch: /quan-tri-sua-tai-khoan\.spec\.js/, dependencies: ['pr3-hien-thi'] },
    // v9 đợt 2 (chỉ máy tính): nhập theo tầng + Đề nghị sửa — hàm DB gửi tin hệ thống cho demo_e2e_cv (realtime.spec đếm huy hiệu tin của tài khoản
    // này) nên chạy nối sau pr4, không song song với desktop. Project chưa áp 0071 → spec tự skip.
    { name: 'v9-dot2', use: DESKTOP, testMatch: /nhap-theo-tang\.spec\.js/, dependencies: ['pr4'] },
    // v9 đợt 2 (chỉ máy tính): nhập Excel toàn trình — demo_e2e_tk cấp tạm quan_tri_kl; tin tổng hợp của lô tới demo_e2e_cv / demo_e2e_tp nên
    // nối sau v9-dot2. Project chưa áp 0072 → spec tự skip.
    { name: 'v9-nhap-excel', use: DESKTOP, testMatch: /nhap-excel\.spec\.js/, dependencies: ['v9-dot2'] },
    // v3.22.1: Theo văn bản cho Trưởng phòng / chuyên viên (demo_e2e_cv, demo_e2e_tp) — nối sau v9-nhap-excel để không dùng chung phiên với spec khác.
    { name: 'v3221-tvb', use: DESKTOP, testMatch: /theo-van-ban-chuyen-vien\.spec\.js/, dependencies: ['v9-nhap-excel'] },
    // v3.23: cấu hình xem toàn bộ (0103, đặt tạm — chung cả hệ thống) → chạy MỘT MÌNH, nối sau v3221-tvb; Việc của tôi tối giản, vướng mắc gửi tới.
    { name: 'v323-xem-toan-bo', use: DESKTOP, testMatch: /xem-toan-bo\.spec\.js/, dependencies: ['v3221-tvb'] },
    // v3.24: Tổng quan cho lãnh đạo (9 khối, thanh lọc nhớ theo máy) + gắn mục tiêu then chốt (Giao việc, ngăn chi tiết, lọc Nhiệm vụ) — đọc số toàn
    // Văn phòng của Chánh VP và tạo việc của Trưởng phòng nên chạy MỘT MÌNH, nối sau v323-xem-toan-bo.
    { name: 'v324-tong-quan', use: DESKTOP, testMatch: /tong-quan-lanh-dao\.spec\.js/, dependencies: ['v323-xem-toan-bo'] },
    // v3.25: Rà soát mục tiêu then chốt (Trưởng phòng E2E_RT chấp nhận mục tích sẵn → ghi DB) — ghi mục tiêu nên chạy MỘT MÌNH, nối sau v324-tong-quan.
    { name: 'v325-ra-soat', use: DESKTOP, testMatch: /ra-soat-muc-tieu\.spec\.js/, dependencies: ['v324-tong-quan'] },
    // v3.26: phân loại bắt buộc khi giao, "Không thuộc", Tổng quan khối 2–3, rà soát bằng tệp (ghi phân loại cả việc đã hoàn thành) — đọc số toàn Văn
    // phòng của Chánh VP và ghi phân loại nên chạy MỘT MÌNH, nối sau v325-ra-soat.
    { name: 'v326-phan-loai', use: DESKTOP, testMatch: /phan-loai\.spec\.js/, dependencies: ['v325-ra-soat'] },
    // v3.29 (0123–0126): điều chỉnh hạn, thư ký Thường trực ghi mọi việc chưa hoàn thành, tài khoản quản trị sửa / mở lại — đổi cờ thư ký, toàn quyền
    // của tài khoản dùng chung (thu-ky-tt, nghiem-thu, toan-quyen cũng đổi) nên chạy MỘT MÌNH, nối sau v326-phan-loai.
    { name: 'v329-quyen', use: DESKTOP, testMatch: /quyen-v329\.spec\.js/, dependencies: ['v326-phan-loai'] },
    // GĐ23: doi-mat-khau tạo tài khoản tạm bằng service_role và đăng nhập qua form — chạy cùng lượt cuối với dang-nhap.
    { name: 'dang-nhap', use: DESKTOP, testMatch: [/dang-nhap\.spec\.js/, /doi-mat-khau\.spec\.js/], dependencies: ['desktop', 'mobile', 'chi-dao-tt', 'gd22', 'pr2a', 'pr2b-b4-b6', 'pr3-hien-thi', 'pr4', 'v9-dot2', 'v9-nhap-excel', 'v3221-tvb', 'v323-xem-toan-bo', 'v324-tong-quan', 'v325-ra-soat', 'v326-phan-loai', 'v329-quyen'] },
    // v3.39 (0147): cổng thông tin — trong lúc cổng mở, người chưa đăng nhập vào thẳng chế độ khách thay cho màn đăng nhập (mọi kịch bản chờ màn đăng
    // nhập sẽ sai) nên chạy MỘT MÌNH, sau cùng; kịch bản tự đóng cổng và xoá tài khoản khách khi xong.
    { name: 'v339-cong-thong-tin', use: DESKTOP, testMatch: /cong-thong-tin\.spec\.js/, dependencies: ['dang-nhap'] },
  ],
  webServer: {
    command: 'npm --prefix ../../frontend run build && npm --prefix ../../frontend run preview',
    url: BASE_URL,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { VITE_SUPABASE_URL: keys.url, VITE_SUPABASE_ANON_KEY: keys.anon },
  },
});
