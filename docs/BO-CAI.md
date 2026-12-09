# Bộ cài cho đơn vị khác (`bo-cai/`)

Cập nhật: 9/12/2026 — **đợt 0, bản thử**. Tài liệu này là nơi ghi thiết kế, giới hạn và cách kiểm thử của bộ cài; mã nằm ở `bo-cai/`, hàm cấp phép ở `supabase/functions/bo-cai-uy-quyen/`, dây chuyền dựng ở `.github/workflows/bo-cai.yml`.

## 1. Yêu cầu và quyết định của chủ dự án (9/12/2026)

- Đóng gói Hệ thống quản trị nhiệm vụ thành bộ cài để **bàn giao trọn** cho từng đơn vị: đơn vị làm chủ cơ sở dữ liệu, nơi đặt giao diện, địa chỉ truy cập và mã nguồn; tự tuỳ chỉnh được về sau. Không dùng chung giao diện giữa các đơn vị.
- Không thuê máy chủ, tên miền, nơi lưu trữ: mỗi đơn vị dùng một dự án **Supabase** (cơ sở dữ liệu, đăng nhập, hàm) và một trang **Cloudflare Pages** (giao diện, địa chỉ `<tên>.pages.dev`), đều ở gói miễn phí, đứng tên đơn vị. Không viết lại hệ thống.
- Người cài là một người dùng máy tính bình thường: bấm đúp **một tệp `Setup-HTQTNV.exe`**, điền một màn thông tin, còn lại bộ cài tự làm. Trang đăng ký và trang đồng ý cấp quyền của hai nền tảng hiện **ngay trong cửa sổ bộ cài**.
- Phải có **mã kích hoạt** do chủ dự án cấp mới cài và dùng được; hệ thống gốc quản lý giấy phép (cấp, khoá, mở, gia hạn, theo dõi hạn).
- Sản phẩm cuối: một tệp cài dạng setup, chứa đủ mọi thứ cần để chạy. Tệp mang tên **`Setup-HTQTNV.exe`** chứ không đúng chữ `setup.exe`: trình đóng gói (NSIS) cảnh báo tên `setup.exe` kém an toàn vì Windows tự nạp lớp tương thích vào tệp mang đúng tên đó.

## 2. Các đợt

| Đợt | Nội dung | Tình trạng |
|---|---|---|
| 0 | Bản thử bộ cài: màn thông tin, kiểm tra trước, đăng ký và cấp quyền trong cửa sổ, tạo một dự án Supabase **trống** và một **trang thử** trên Cloudflare; đo số thao tác thật. Chỉ dùng staging của hệ thống gốc. | Đang làm |
| 1 | Giấy phép trên hệ thống gốc: migration 0148, Quản trị › Giấy phép (cấp mã, khoá, mở, gia hạn, hạn dùng, nhật ký), hàm kiểm mã chính thức. Production cần câu đồng ý của chủ dự án trong phiên. | Chưa làm |
| 2 | Bản sản phẩm: tên đơn vị, biểu trưng, địa danh lấy từ cấu hình; gói gồm cơ sở dữ liệu, hàm, giao diện dựng sẵn và mã nguồn đầy đủ. | Chưa làm |
| 3 | Bộ cài hoàn chỉnh: áp cơ sở dữ liệu, triển khai hàm, đưa giao diện thật lên, tạo tài khoản quản trị, kiểm mã định kỳ, phiếu bàn giao, khôi phục dự án bị tạm dừng. | Chưa làm |
| 4 | Hoàn thiện: cập nhật phiên bản, sao lưu, hướng dẫn sử dụng, thử trên máy sạch, phát hành. | Chưa làm |

## 3. Người cài làm gì (mục tiêu của đợt 0 là đo lại danh sách này)

1. Bấm đúp `Setup-HTQTNV.exe` (Windows hỏi thì chọn "Run anyway").
2. Điền một màn: mã kích hoạt, tên đơn vị, tên địa chỉ truy cập, thư điện tử của đơn vị.
3. Ở khung Supabase trong bộ cài: gõ một mật khẩu, bấm "Sign up".
4. Ở khung Cloudflare trong bộ cài: gõ một mật khẩu, bấm "Sign up".
5. Mở hộp thư, bấm hai đường dẫn xác nhận (việc duy nhất ngoài bộ cài).
6. Trong bộ cài bấm "Authorize" (Supabase) và "Allow" (Cloudflare).
7. Bấm "Bắt đầu cài đặt" và chờ; nhận địa chỉ truy cập.

## 4. Kiến trúc

- **Ứng dụng Electron** (`bo-cai/`, CommonJS, không khung giao diện nào khác). Lý do thêm Electron (chủ dự án duyệt trong kế hoạch 9/12): cần một cửa sổ Windows tự chứa trình duyệt để hiện trang thật của nền tảng ngay trong bộ cài, và đóng được thành một tệp.
  - `src/chinh/` — tiến trình chính: cửa sổ, khung nhúng (`khung-nen-tang.cjs`), cấp quyền Supabase (`uy-quyen-supabase.cjs`), Cloudflare qua wrangler (`cloudflare.cjs`), công cụ đi kèm (`cong-cu.cjs`), kiểm tra trước (`kiem-tra-truoc.cjs`), tiến trình cài (`tien-trinh.cjs`), lưu trạng thái (`luu-tru.cjs`), nhật ký (`nhat-ky.cjs`), danh sách việc màn hình được gọi (`ipc.cjs`), tự kiểm (`tu-kiem.cjs`).
  - `src/chung/` — phần thuần logic có unit test: kiểm thông tin, PKCE, đọc chữ wrangler in ra, khách Management API của Supabase, khách hàm cấp phép, che khoá trong nhật ký.
  - `src/giao-dien/` — một trang, năm bước; bảng màu và phông theo `docs/DESIGN.md`; chữ tiếng Việt; không dùng hộp thoại `alert()`.
- **Supabase**: trang đồng ý chuẩn OAuth (PKCE). Supabase đòi khoá bí mật của ứng dụng uỷ quyền khi đổi mã, nên việc đổi mã làm ở Edge Function **`bo-cai-uy-quyen`** (hàm công khai, kiểm mã kích hoạt trước). Bộ cài nhận mã truy cập của **chính tài khoản đơn vị** rồi gọi Management API: tạo tổ chức (nếu chưa có), tạo dự án ở Singapore, chờ sẵn sàng.
- **Cloudflare**: dùng **wrangler** (công cụ chính hãng) chạy ngầm. `wrangler login` in địa chỉ trang đồng ý; bộ cài mở địa chỉ đó trong khung; người dùng bấm "Allow"; wrangler tự nhận quyền qua cổng tạm trên chính máy đó. Sau đó `pages project create` và `pages deploy`.
- **Đường dự phòng — trình duyệt của máy**: dưới mỗi nút mở trang có dòng "Mở bằng trình duyệt của máy". Khi trang của nền tảng không chạy được trong khung nhúng (ví dụ bước xác minh người dùng của nền tảng không nhận khung), người cài bấm dòng đó: trang mở ở trình duyệt mặc định, làm xong thì bộ cài tự nhận kết quả. Với Supabase, địa chỉ chuyển về được nhận ở một cổng nội bộ trên chính máy đó (`cong-chuyen-ve.cjs`, chỉ nghe 127.0.0.1 / ::1, chỉ trong lúc chờ, theo RFC 8252); với Cloudflare, wrangler vốn nhận quyền qua cổng tạm nên hai đường như nhau. Bộ cài **không** giả làm trình duyệt khác để vượt bước xác minh của nền tảng.
- **Một tệp**: `Setup-HTQTNV.exe` (electron-builder, kiểu portable) chứa Electron, mã bộ cài và `cong-cu.zip` (Node.js + wrangler). Lần chạy đầu bộ cài giải nén công cụ vào thư mục dữ liệu của mình (`%APPDATA%\BoCai-HTQTNV`).
- **Chạy lại là làm tiếp**: mỗi bước xong ghi vào `trang-thai.json`; mật khẩu cơ sở dữ liệu được cất trước khi gọi lệnh tạo dự án; dự án, trang đã có thì dùng lại, không tạo trùng.

## 5. An toàn thông tin

- Bộ cài **không đọc mật khẩu**, không bấm thay nút đăng ký hay nút đồng ý. Người dùng thao tác trên trang thật của nền tảng; bộ cài chỉ mở đúng trang và điền sẵn địa chỉ thư vào ô thư.
- Không khoá bí mật nào nằm trong mã nguồn hay trong `Setup-HTQTNV.exe`. Mã khách và khoá bí mật của ứng dụng uỷ quyền, danh sách mã kích hoạt thử là secrets của Edge Function (chủ dự án tự đặt): `BO_CAI_SUPABASE_CLIENT_ID`, `BO_CAI_SUPABASE_CLIENT_SECRET`, `BO_CAI_MA_THU`.
- Hàm `bo-cai-uy-quyen` không đọc, không ghi cơ sở dữ liệu của hệ thống gốc, không lưu và không ghi nhật ký mã nào; có giới hạn số lượt theo địa chỉ gọi; so mã kích hoạt qua mã băm.
- Trên máy đơn vị: mã kích hoạt, mã truy cập Supabase, mật khẩu cơ sở dữ liệu nằm trong `bi-mat.bin`, mã hoá bằng kho khoá của Windows (chỉ tài khoản Windows đó giải được); máy không mã hoá được thì chỉ giữ trong bộ nhớ. Nhật ký `nhat-ky.txt` đi qua bộ che khoá.
- Cửa sổ bộ cài: `contextIsolation`, `sandbox`, không `nodeIntegration`; màn hình chỉ gọi được các việc có trong danh sách của `ipc.cjs`. Khung nền tảng dùng vùng lưu riêng, từ chối mọi quyền (máy ảnh, vị trí…), không cho tải tệp.
- wrangler chạy trong môi trường riêng (thư mục nhà và thư mục cấu hình của bộ cài), không đọc khoá Cloudflare có sẵn trên máy, không gửi số liệu sử dụng.

## 6. Giới hạn đã biết của đợt 0

- Chưa cài hệ thống thật: dự án Supabase còn trống, trang trên Cloudflare là trang thử.
- Chỉ chạy trên Windows 10 trở lên, 64-bit. Tệp chưa ký số nên Windows SmartScreen cảnh báo ở lần chạy đầu.
- Tệp `Setup-HTQTNV.exe` tự bung ra thư mục tạm mỗi lần mở (có màn chờ); lần đầu còn giải nén công cụ đi kèm, mất khoảng một phút.
- **Đã đo trên máy dựng của GitHub (9/12/2026, lượt tự kiểm của chính tệp cài):** tệp cài 187,7 MB (Electron + Node.js + wrangler 4.172); tự bung và tự kiểm hết 47 giây; màn hình, cầu nối, công cụ đi kèm chạy được từ bên trong tệp; trang đăng ký của Supabase và của Cloudflare **hiện đủ ô thư, ô mật khẩu trong khung nhúng**; wrangler in được địa chỉ trang đồng ý. Trên máy dựng, trang đăng nhập Cloudflare báo "There was a problem with verification" (bước xác minh người dùng của Cloudflare) — có thể do máy dựng là máy chủ, phải thử lại trên máy thật; nếu máy thật cũng vậy thì dùng đường "Mở bằng trình duyệt của máy". Trang đăng ký Cloudflare có bảng hỏi cookie (thêm một lần bấm).
- Chưa rõ, phải đo bằng bản thử trên máy thật: (a) đăng ký, đăng nhập, đồng ý ở hai nền tảng có đi trọn trong khung nhúng hay phải dùng trình duyệt của máy; (b) tài khoản Supabase mới tinh có sẵn tổ chức sau khi đăng ký hay người cài phải tạo tổ chức trên trang Supabase — theo tài liệu của Supabase, quyền cấp cho ứng dụng **không gồm việc tạo tổ chức** (Organizations chỉ có quyền đọc), bộ cài vẫn thử và báo cách làm nếu không được; (c) Cloudflare có đòi xác nhận thư trước khi tạo trang hay không; (d) số thao tác thật của người cài.
- "Đăng nhập bằng Google" không dùng được trong khung nhúng (Google chặn); hướng dẫn dùng thư và mật khẩu.
- Phiên bản wrangler chưa ghim (lấy bản 4.x mới nhất lúc dựng); đợt 3 sẽ ghim.
- Mạng cơ quan đi qua máy chủ uỷ nhiệm: phần gọi của bộ cài dùng cấu hình mạng của Windows; wrangler thì chưa được thử trong điều kiện đó.

## 7. Việc phải quyết trước khi giao bộ cài cho đơn vị đầu tiên

- **Kho mã đang công khai.** Trước khi giao, chủ dự án quyết chuyển kho sang riêng tư hay tách kho (kho riêng tư gói miễn phí mất GitHub Pages, ruleset, environment).
- **Điều khoản Supabase** cấm đăng ký tài khoản tự động hoặc hàng loạt khi chưa được phép. Bộ cài không tự đăng ký (người dùng tự bấm), nhưng trước khi dùng rộng cần hỏi Supabase bằng văn bản hoặc đăng ký chương trình đối tác.
- **Ký số** tệp cài (chứng thư ký mã) để bớt cảnh báo của Windows.
- **Thuật ngữ riêng của cơ quan đảng** ("Thường trực"…) giữ nguyên ở bản đầu; đơn vị ngoài khối đảng cần bản thuật ngữ khác (đợt 2).

## 8. Dựng và kiểm thử

- Nhánh làm bộ cài đặt tên `feature/bo-cai-*` hoặc `fix/bo-cai-*`: mỗi lần đẩy lên, `bo-cai.yml` chạy trên máy Windows của GitHub — giới hạn 300 dòng, ESLint, unit test (`node --test`), dựng `Setup-HTQTNV.exe`, rồi cho **chính tệp đó tự kiểm** (`Setup-HTQTNV.exe --tu-kiem=<thư mục>`). Tệp cài lưu ở mục Artifacts của lượt chạy (`Setup-HTQTNV`, giữ 14 ngày).
- Tự kiểm ghi `bao-cao.json`, ảnh chụp, nhật ký. Hai mục bắt buộc: màn hình tải được và có cầu nối; công cụ đi kèm giải nén và chạy được. Các mục còn lại (trang nền tảng trong khung, địa chỉ đồng ý của wrangler, cổng nội bộ nhận địa chỉ chuyển về, mạng) chỉ ghi nhận vì phụ thuộc nền tảng. Bước cuối của workflow in ảnh chụp bản nhỏ ra nhật ký (base64) để xem được mà không cần tải tệp đính kèm.
- `ci.yml` coi `bo-cai/` là "không ảnh hưởng app" (`.github/scripts/phan-loai.sh`): PR chỉ sửa bộ cài không chạy build giao diện, RLS, e2e.
- Trên máy lập trình (không cần Docker): `cd bo-cai && npm install && npm test && npm run lint`; chạy thử cửa sổ bằng `npm start` (cần cài wrangler vào `bo-cai/cong-cu` bằng `npm install` ở thư mục đó).
- Hàm `bo-cai-uy-quyen` chỉ triển khai lên **staging** (`deploy-staging.yml`, `--no-verify-jwt`); `deno check` trong `ci.yml`.

## 9. Việc của chủ dự án để chạy thử đợt 0

1. Tạo ứng dụng uỷ quyền (OAuth app) trong tổ chức Supabase của mình (Organization settings › OAuth Apps), địa chỉ chuyển về `http://localhost:54621/uy-quyen-supabase`; quyền cần cho đợt 0: Organizations (đọc), Projects (đọc, ghi).
2. Đặt ba secrets cho hàm `bo-cai-uy-quyen` trên dự án staging.
3. Tải `Setup-HTQTNV.exe`, chạy trên máy Windows với một hộp thư mới; gửi lại báo cáo (nút "Sao chép báo cáo") và số thao tác đã làm.
