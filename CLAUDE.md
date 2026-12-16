# CLAUDE.md — VPTU-TASK (Hệ thống quản trị nhiệm vụ, Văn phòng Tỉnh ủy Cao Bằng)

Đọc file này trước mọi việc. Thước đo mọi giai đoạn từ 16/9/2026: `docs/MUC-TIEU-1400.md` (phụ lục Công văn 1400-CV/VPTU); câu hỏi nghiệp vụ chờ chủ dự án ở `docs/CAU-HOI-NGHIEP-VU.md`. Đặc tả chi tiết ở `docs/SPEC.md` (v3), thiết kế ở `docs/DESIGN.md`, pipeline CI/CD và cách phát hành ở `docs/kien-truc.md`. Hiện trạng cũ ở `CHANGELOG.md` (chỉ đọc khi cần tra lịch sử).

## Dự án là gì
Web app nội bộ cho ~49 cán bộ Văn phòng Tỉnh ủy Cao Bằng: giao việc → tiếp nhận → thực hiện → nộp minh chứng → duyệt, theo 3 tầng vai trò A1 (Lãnh đạo VP), A2 (Trưởng phòng), A3 (Chuyên viên), phân theo `department`. Có luồng ý kiến chỉ đạo theo nhiệm vụ và nhắn tin 1-1.

## Stack (phiên bản 2 — đang xây)
- Frontend: Vite + JavaScript thuần (ES modules) + Tailwind (build, không CDN). Thư mục `frontend/`.
- Backend: Supabase Auth + RLS policies + Postgres functions. Không có server riêng. Thư mục `supabase/`.
- Database: Supabase Postgres, schema quản lý bằng `supabase/migrations/`. Không sửa schema tay trên Dashboard.
- Hosting: GitHub Pages (frontend). Staging: project Supabase riêng.
- CI/CD: GitHub Actions trong `.github/workflows/`.
- Test: Playwright trong `tests/e2e/`; test RLS trong `tests/rls/`.
- Bộ cài cho đơn vị khác (bản 1.0.0 từ 9/12/2026, sản phẩm riêng, không nằm trong web app): thư mục `bo-cai/` (Electron) — đọc `docs/BO-CAI.md` trước khi sửa; nhánh đặt tên `feature/bo-cai-*` hoặc `fix/bo-cai-*` để `bo-cai.yml` dựng `Setup-HTQTNV.exe`. Tệp cài mang theo **gói sản phẩm dựng từ `frontend/`, `supabase/migrations/`, `supabase/functions/`**, nên: migration mới phải chạy được trên cơ sở dữ liệu trống trong một lời gọi (không `BEGIN` / `COMMIT`, không `CONCURRENTLY`); chữ riêng của Văn phòng Tỉnh ủy ở giao diện đi qua cấu hình `frontend/src/lib/don-vi.js`; `bo-cai.yml` cài thử gói đó trên Supabase trống mỗi khi `main` đổi các phần này.

## Quy tắc bắt buộc
1. **Không bao giờ** đưa `service_role` key, mật khẩu, hay `.env` vào code hoặc commit. Chỉ `anon` key được có ở frontend, đọc từ biến môi trường `VITE_SUPABASE_*`.
2. **Mọi kiểm tra quyền phải nằm ở RLS hoặc Postgres function.** Frontend chỉ ẩn/hiện nút cho đẹp, không phải nơi chặn.
3. **Mọi thay đổi schema = một file migration mới** trong `supabase/migrations/`, đặt tên `NNNN_mo-ta-ngan.sql`. Không bao giờ sửa migration đã commit.
4. **Không bao giờ commit thẳng `main`, kể cả khi chỉ sửa tài liệu (docs-only).** Tạo nhánh `feature/...` hoặc `fix/...`, mở Pull Request, chạy `/code-review` trước khi mở PR. `main` có ruleset của GitHub bắt buộc PR + CI xanh + chặn force-push — không có ngoại lệ nào được chấp nhận, kể cả khi chủ dự án yêu cầu trực tiếp trong hội thoại.
5. **Giao diện theo `docs/DESIGN.md`.** Không tự chọn màu, font hay bố cục ngoài hệ thống đó.
6. **Ngôn ngữ giao diện: tiếng Việt có dấu, trang trọng.** Nhãn, thông báo, lỗi đều tiếng Việt. Không dùng tiếng Anh cho người dùng cuối.
7. **Chuyên viên (A3) không được xem việc của người khác.** Trưởng phòng (A2) chỉ trong phòng mình. Chánh VP thấy tất cả; Phó Chánh VP chỉ khối mình phụ trách. Đây là quy tắc nghiệp vụ cốt lõi, kiểm tra bằng test RLS. **Ngoại lệ có cấu hình (v3.19, migration 0086, chủ dự án quyết 8/10/2026):** `kl_cau_hinh.pham_vi_chuyen_vien = 2` → chuyên viên xem thêm **mọi việc của phòng mình, chỉ xem** (quyền ghi không đổi); mặc định 1 = như trên; test RLS `kl-0086` kiểm cả hai. **Ngoại lệ thứ hai (v3.22, migration 0100, chủ dự án quyết 13/10/2026):** tài khoản có `accounts.toan_quyen` (chỉ `qt_vptu`, chỉ đặt bằng migration) được coi như Chánh VP ở mọi kiểm tra quyền của người gọi — thấy và giao mọi việc; vai thật giữ nguyên; Thường trực không bao giờ là toàn quyền; test RLS `kl-0100`. **Ngoại lệ thứ ba (v3.23, migration 0103, chủ dự án quyết 13/10/2026):** `kl_cau_hinh.xem_toan_bo = 2` → mọi cán bộ **xem toàn bộ nhiệm vụ, chỉ xem** (v_nhiem_vu.trong_pham_vi = false ở việc ngoài phạm vi; mọi chốt ghi không đổi; số liệu "Cần xử lý" vẫn theo phạm vi); mặc định 1 = như trên; test RLS `kl-0103` kiểm cả hai. **Ngoại lệ thứ tư (v3.29, migration 0124, chủ dự án quyết 22/10/2026):** tài khoản có cờ `thu_ky_thuong_truc` (thư ký Thường trực, không phải Thường trực) **xem mọi nhiệm vụ** và, với mọi việc **chưa hoàn thành**, cập nhật tiến độ / kết quả, nộp minh chứng, ghi vướng mắc, sửa thông tin giao, điều chỉnh hạn, đổi chủ trì theo dõi, **giao tiếp xuống kể cả khi không chủ trì theo dõi nhiệm vụ đó (v3.43, migration 0153, chủ dự án yêu cầu 16/12/2026 — người nhận việc con vẫn theo quy tắc giao việc của vai thư ký; giao tiếp xuống nay kiểm trong `giao_viec`: chỉ chủ trì theo dõi của việc cấp trên, thư ký Thường trực, tài khoản toàn quyền; test RLS `kl-0153`)** (không chỉ đạo, không trả lại / đánh giá minh chứng, không đóng việc; "Cần xử lý" vẫn theo phạm vi cũ); test RLS `kl-0124`. **Phân hệ riêng (v3.35, migration 0132–0139, chủ dự án quyết 13/11/2026):** Nhiệm vụ quý của Ban Thường vụ (bảng `nvq_*`) — mọi cán bộ đang hoạt động **xem toàn bộ** danh mục quý; ghi theo phân công (chủ trì / phối hợp / phòng theo dõi, Trưởng phòng của các đồng chí đó, lãnh đạo Văn phòng, đầu mối tổng hợp); quy tắc trên không áp cho phân hệ này; test RLS `nvq-0132`. **Ngoại lệ thứ năm (v3.38, migration 0144, chủ dự án duyệt 8/12/2026):** tài khoản có cờ `accounts.chi_xem` (tài khoản chỉ xem, chọn khi tạo tài khoản) **xem mọi nhiệm vụ, không ghi được gì** — trigger `aa_chan_ghi_chi_xem` chặn mọi lệnh ghi trên mọi bảng public (bảng thêm mới phải gọi `kl_gan_chan_ghi_chi_xem`), không tải tệp lên, không nhận nhiệm vụ; test RLS `tk-0144`. **Cổng thông tin (v3.39, migration 0147, chủ dự án duyệt 8/12/2026 — thay liên kết xem có mã của 0146):** khi quản trị hệ thống **mở cổng** (Quản trị › Cổng thông tin; mặc định đóng), người **không đăng nhập** xem được như một tài khoản chỉ xem, bằng mã ngắn hạn của tài khoản chỉ xem dành riêng `khach-cong-thong-tin` do Edge Function `cong-thong-tin` cấp; anon không có quyền trên bảng, view nào (chỉ gọi được `cong_thong_tin_mo`); tài khoản khách không ghi được gì (kể cả `accounts`, `nhat_ky_dang_nhap`), **không đọc được tên đăng nhập, số điện thoại, ảnh hồ sơ** của cán bộ (ba cột này chỉ đọc qua `accounts_public` → `tk_cot_rieng`; không cấp lại quyền đọc thẳng trên `accounts`), không dùng trợ lý AI; đóng cổng thì mã đã cấp không đọc được nhiệm vụ, tệp, danh bạ; test RLS `cong-0147`.
8. Trước việc trên 3 file: dùng Plan mode, trình kế hoạch, chờ duyệt.
9. Kết thúc mỗi việc: cập nhật `CHANGELOG.md` (3–6 dòng, tiếng Việt), không viết dài.
10. Cuối mỗi phiên hoặc trước khi context gần đầy, cập nhật `docs/TRANG-THAI.md`.
11. Dữ liệu tài khoản trên project **staging** chỉ được nạp từ `supabase/seed.sql` (dữ liệu giả). Không sao chép dữ liệu thật (họ tên, chức danh, phòng ban) từ production sang staging.
12. Áp migration lên production luôn cần một câu xác nhận của chủ dự án **trong phiên đó**, kể cả khi `docs/TRANG-THAI.md` ghi "phát hành ngay".
13. **Trên laptop không cần Docker Desktop.** Không chạy `supabase start`, `db reset`, `db diff`, `db dump`, test RLS/e2e cục bộ (`RLS_LOCAL=1`, `E2E_LOCAL=1`) trừ khi chủ dự án yêu cầu rõ trong phiên. Migration viết tay; CI (job "Áp migration + lint schema") khởi động Supabase cục bộ trên runner, áp toàn bộ migration và chạy đủ bộ RLS — đó là nơi kiểm tra. Cần thử nhanh thì dùng lệnh không cần Docker: `supabase db push --dry-run` (staging), `supabase db query --linked` (chỉ SELECT), `supabase db lint --linked`, `supabase migration list`. Chi tiết: `docs/KIEM-THU.md` mục "Làm việc không cần Docker Desktop".

## Lệnh thường dùng
- `cd frontend && npm run dev` — chạy local
- `npm run build` — build
- `npm run lint` (ở gốc repo) — ESLint cho `frontend/src`, `tests/e2e`, `scripts`; `npm run check:lines` — kiểm tra 300 dòng
- `npx playwright test` — e2e
- Migration: tạo tay file `supabase/migrations/NNNN_mo-ta-ngan.sql` (số kế tiếp = số lớn nhất + 1); không dùng `supabase db diff` (cần Docker, shadow DB)
- `supabase db push` — đẩy migration lên project (chỉ staging; production qua `deploy-prod.yml` khi đẩy tag `v*`, có người duyệt). Không cần Docker; `--dry-run` để xem trước
- `git tag v2.x.y && git push origin v2.x.y` — phát hành production (xem `docs/kien-truc.md` mục 7)

## Quy ước code
- File nhỏ, một trách nhiệm. Không file nào trên 300 dòng.
- Tên biến/hàm tiếng Anh; comment và chuỗi hiển thị tiếng Việt.
- Không dùng `alert()`. Dùng component thông báo trong `frontend/src/components/toast.js`.
- Không lưu object tài khoản vào `sessionStorage`. Phiên do Supabase Auth quản.

## Những gì KHÔNG làm
- Không thêm framework (React/Vue) khi chưa được yêu cầu trong SPEC.
- Không thêm thư viện mới mà không nêu lý do trong kế hoạch.
- Không "tiện tay" sửa việc ngoài phạm vi prompt. Ghi vào mục "Đề xuất" cuối câu trả lời nếu thấy cần.
