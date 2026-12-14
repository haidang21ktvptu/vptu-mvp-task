# Bộ cài cho đơn vị khác (`bo-cai/`)

Cập nhật: 9/12/2026 — **bộ cài hoàn chỉnh 1.0.0 (đợt 0 đến 3) đã xong ở mức kiểm tự động; chưa chạy lần nào trên máy thật với tài khoản thật** (mục 12 nêu rõ đã kiểm gì, chưa kiểm gì). Tài liệu này là nơi ghi thiết kế, giới hạn và cách kiểm thử của bộ cài; mã nằm ở `bo-cai/`, hàm cấp phép ở `supabase/functions/bo-cai-uy-quyen/`, dây chuyền dựng ở `.github/workflows/bo-cai.yml`.

## 1. Yêu cầu và quyết định của chủ dự án (9/12/2026)

- Đóng gói Hệ thống quản trị nhiệm vụ thành bộ cài để **bàn giao trọn** cho từng đơn vị: đơn vị làm chủ cơ sở dữ liệu, nơi đặt giao diện, địa chỉ truy cập và mã nguồn; tự tuỳ chỉnh được về sau. Không dùng chung giao diện giữa các đơn vị.
- Không thuê máy chủ, tên miền, nơi lưu trữ: mỗi đơn vị dùng một dự án **Supabase** (cơ sở dữ liệu, đăng nhập, hàm) và một trang **Cloudflare Pages** (giao diện, địa chỉ `<tên>.pages.dev`), đều ở gói miễn phí, đứng tên đơn vị. Không viết lại hệ thống.
- Người cài là một người dùng máy tính bình thường: bấm đúp **một tệp `Setup-HTQTNV.exe`**, điền một màn thông tin, còn lại bộ cài tự làm. Trang đăng ký và trang đồng ý cấp quyền của hai nền tảng hiện **ngay trong cửa sổ bộ cài**.
- Phải có **mã kích hoạt** do chủ dự án cấp mới cài và dùng được; hệ thống gốc quản lý giấy phép (cấp, khoá, mở, gia hạn, theo dõi hạn).
- Sản phẩm cuối: một tệp cài dạng setup, chứa đủ mọi thứ cần để chạy. Tệp mang tên **`Setup-HTQTNV.exe`** chứ không đúng chữ `setup.exe`: trình đóng gói (NSIS) cảnh báo tên `setup.exe` kém an toàn vì Windows tự nạp lớp tương thích vào tệp mang đúng tên đó.

## 2. Các đợt

| Đợt | Nội dung | Tình trạng |
|---|---|---|
| 0 | Bản thử bộ cài: màn thông tin, kiểm tra trước, đăng ký và cấp quyền trong cửa sổ, tạo một dự án Supabase **trống** và một **trang thử** trên Cloudflare; đo số thao tác thật. Chỉ dùng staging của hệ thống gốc. | Xong (PR #238; chưa thử trên máy thật) |
| 1 | Giấy phép trên hệ thống gốc: migration 0148, Quản trị › Giấy phép (cấp mã, khoá, mở, gia hạn, cho cài lại, hạn dùng, nhật ký), hàm kiểm mã chính thức (mục 10). Production cần câu đồng ý của chủ dự án trong phiên. | Xong; có trên production từ 10/12/2026 (phát hành v3.42.0, migration 0148; hàm `bo-cai-uy-quyen` đã triển khai) |
| 2 | Bản sản phẩm: tên đơn vị, danh sách phòng, địa danh lấy từ cấu hình (2a, mục 11); gói gồm cơ sở dữ liệu, hàm, giao diện dựng sẵn và mã nguồn đầy đủ (2b, mục 12). | Xong (2a ở v3.40.0; 2b ở bộ cài 1.0.0) |
| 3 | Bộ cài hoàn chỉnh: áp cơ sở dữ liệu, triển khai hàm, đưa giao diện thật lên, tạo tài khoản quản trị, kiểm mã định kỳ, phiếu bàn giao, khôi phục dự án bị tạm dừng (mục 12). | Xong ở bộ cài 1.0.0 (PR #242), kiểm tự động trên Supabase cục bộ; **chưa chạy trên dự án Supabase thật** |
| 4 | Hoàn thiện: thử trên máy sạch với tài khoản thật, cập nhật phiên bản cho đơn vị đã cài, sao lưu, ký số, thuật ngữ cho đơn vị ngoài khối đảng. | Chờ kết quả lần chạy thật đầu tiên của chủ dự án |

## 3. Người cài làm gì (số thao tác thật phải đo lại ở lần chạy trên máy thật)

1. Bấm đúp `Setup-HTQTNV.exe` (Windows hỏi thì chọn "Run anyway").
2. Điền một màn: mã kích hoạt, tên đơn vị (đầy đủ, tên gọi ngắn, cơ quan cấp trên, địa danh), các phòng ban (mỗi dòng một tên), họ tên người quản trị hệ thống, biểu trưng (không bắt buộc), tên địa chỉ truy cập, thư điện tử của đơn vị.
3. Ở khung Supabase trong bộ cài: gõ một mật khẩu, bấm "Sign up".
4. Ở khung Cloudflare trong bộ cài: gõ một mật khẩu, bấm "Sign up".
5. Mở hộp thư, bấm hai đường dẫn xác nhận (việc duy nhất ngoài bộ cài).
6. Trong bộ cài bấm "Authorize" (Supabase) và "Allow" (Cloudflare).
7. Bấm "Bắt đầu cài đặt" và chờ khoảng 5 đến 10 phút; nhận địa chỉ truy cập, tên đăng nhập `quantri` và mật khẩu tạm của người quản trị, thư mục bàn giao.

## 4. Kiến trúc

- **Ứng dụng Electron** (`bo-cai/`, CommonJS, không khung giao diện nào khác). Lý do thêm Electron (chủ dự án duyệt trong kế hoạch 9/12): cần một cửa sổ Windows tự chứa trình duyệt để hiện trang thật của nền tảng ngay trong bộ cài, và đóng được thành một tệp.
  - `src/chinh/` — tiến trình chính: cửa sổ, khung nhúng (`khung-nen-tang.cjs`), cấp quyền Supabase (`uy-quyen-supabase.cjs`), Cloudflare qua wrangler (`cloudflare.cjs`), công cụ đi kèm (`cong-cu.cjs`), kiểm tra trước (`kiem-tra-truoc.cjs`), tiến trình cài (`tien-trinh.cjs`), lưu trạng thái (`luu-tru.cjs`), nhật ký (`nhat-ky.cjs`), danh sách việc màn hình được gọi (`ipc.cjs`), tự kiểm (`tu-kiem.cjs`).
  - `src/chung/` — phần thuần logic có unit test: kiểm thông tin, PKCE, đọc chữ wrangler in ra, khách Management API của Supabase, khách hàm cấp phép, che khoá trong nhật ký; từ bộ cài 1.0.0 thêm áp cơ sở dữ liệu (`csdl.cjs`), câu lệnh khởi tạo (`khoi-tao.cjs`), hoàn thiện giao diện (`giao-dien.cjs`), đọc gói sản phẩm (`goi-san-pham.cjs`), phiếu bàn giao, quy tắc làm lại khi sửa thông tin (`lam-lai.cjs`).
  - `san-pham/` — dựng gói sản phẩm (`dung.mjs`) và cài thử gói đó trên Supabase cục bộ trống (`thu-cai.mjs`); chỉ chạy trên máy dựng, không nằm trong tệp cài.
  - `src/giao-dien/` — một trang, năm bước; bảng màu và phông theo `docs/DESIGN.md`; chữ tiếng Việt; không dùng hộp thoại `alert()`.
- **Supabase**: trang đồng ý chuẩn OAuth (PKCE). Supabase đòi khoá bí mật của ứng dụng uỷ quyền khi đổi mã, nên việc đổi mã làm ở Edge Function **`bo-cai-uy-quyen`** (hàm công khai, kiểm mã kích hoạt trước). Bộ cài nhận mã truy cập của **chính tài khoản đơn vị** rồi gọi Management API: tạo tổ chức (nếu chưa có), tạo dự án ở Singapore, chờ sẵn sàng.
- **Cloudflare**: dùng **wrangler** (công cụ chính hãng) chạy ngầm. `wrangler login` in địa chỉ trang đồng ý; bộ cài mở địa chỉ đó trong khung; người dùng bấm "Allow"; wrangler tự nhận quyền qua cổng tạm trên chính máy đó. Sau đó `pages project create` và `pages deploy`.
- **Đường dự phòng — trình duyệt của máy**: dưới mỗi nút mở trang có dòng "Mở bằng trình duyệt của máy". Khi trang của nền tảng không chạy được trong khung nhúng (ví dụ bước xác minh người dùng của nền tảng không nhận khung), người cài bấm dòng đó: trang mở ở trình duyệt mặc định, làm xong thì bộ cài tự nhận kết quả. Với Supabase, địa chỉ chuyển về được nhận ở một cổng nội bộ trên chính máy đó (`cong-chuyen-ve.cjs`, chỉ nghe 127.0.0.1 / ::1, chỉ trong lúc chờ, theo RFC 8252); với Cloudflare, wrangler vốn nhận quyền qua cổng tạm nên hai đường như nhau. Bộ cài **không** giả làm trình duyệt khác để vượt bước xác minh của nền tảng.
- **Một tệp**: `Setup-HTQTNV.exe` (electron-builder, kiểu portable) chứa Electron, mã bộ cài, `cong-cu.zip` (Node.js + wrangler) và gói sản phẩm `san-pham/` (mục 12). Lần chạy đầu bộ cài giải nén công cụ vào thư mục dữ liệu của mình (`%APPDATA%\BoCai-HTQTNV`).
- **Chạy lại là làm tiếp**: mỗi bước xong ghi vào `trang-thai.json`; mật khẩu cơ sở dữ liệu được cất trước khi gọi lệnh tạo dự án; dự án, trang đã có thì dùng lại, không tạo trùng.

## 5. An toàn thông tin

- Bộ cài **không đọc mật khẩu**, không bấm thay nút đăng ký hay nút đồng ý. Người dùng thao tác trên trang thật của nền tảng; bộ cài chỉ mở đúng trang và điền sẵn địa chỉ thư vào ô thư.
- Không khoá bí mật nào nằm trong mã nguồn hay trong `Setup-HTQTNV.exe`. Mã khách và khoá bí mật của ứng dụng uỷ quyền là secrets của Edge Function (chủ dự án tự đặt): `BO_CAI_SUPABASE_CLIENT_ID`, `BO_CAI_SUPABASE_CLIENT_SECRET`. Mã kích hoạt nằm ở bảng `giay_phep` của hệ thống gốc (từ v3.40; danh sách mã thử `BO_CAI_MA_THU` của đợt 0 đã bỏ).
- Hàm `bo-cai-uy-quyen` chỉ gọi ba hàm `gp_may_chu_*` của cơ sở dữ liệu gốc (kiểm mã, kích hoạt, hỏi lại), không đọc bảng nào khác; không lưu và không ghi nhật ký mã truy cập nào của đơn vị; có giới hạn số lượt và số lần sai mã theo địa chỉ gọi.
- Trên máy đơn vị: mã kích hoạt, mã truy cập Supabase, mật khẩu cơ sở dữ liệu nằm trong `bi-mat.bin`, mã hoá bằng kho khoá của Windows (chỉ tài khoản Windows đó giải được); máy không mã hoá được thì chỉ giữ trong bộ nhớ. Nhật ký `nhat-ky.txt` đi qua bộ che khoá.
- Cửa sổ bộ cài: `contextIsolation`, `sandbox`, không `nodeIntegration`; màn hình chỉ gọi được các việc có trong danh sách của `ipc.cjs`. Khung nền tảng dùng vùng lưu riêng, từ chối mọi quyền (máy ảnh, vị trí…), không cho tải tệp.
- wrangler chạy trong môi trường riêng (thư mục nhà và thư mục cấu hình của bộ cài), không đọc khoá Cloudflare có sẵn trên máy, không gửi số liệu sử dụng.

## 6. Giới hạn đã biết của phần đăng ký, cấp quyền (đo ở đợt 0)

- Chỉ chạy trên Windows 10 trở lên, 64-bit. Tệp chưa ký số nên Windows SmartScreen cảnh báo ở lần chạy đầu.
- Tệp `Setup-HTQTNV.exe` tự bung ra thư mục tạm mỗi lần mở (có màn chờ); lần đầu còn giải nén công cụ đi kèm, mất khoảng một phút.
- **Đã đo trên máy dựng của GitHub (9/12/2026, lượt tự kiểm của chính tệp cài):** tệp cài 187,7 MB (Electron + Node.js + wrangler 4.172); tự bung và tự kiểm hết 47 giây; màn hình, cầu nối, công cụ đi kèm chạy được từ bên trong tệp; trang đăng ký của Supabase và của Cloudflare **hiện đủ ô thư, ô mật khẩu trong khung nhúng**; wrangler in được địa chỉ trang đồng ý. Trên máy dựng, trang đăng nhập Cloudflare báo "There was a problem with verification" (bước xác minh người dùng của Cloudflare) — có thể do máy dựng là máy chủ, phải thử lại trên máy thật; nếu máy thật cũng vậy thì dùng đường "Mở bằng trình duyệt của máy". Trang đăng ký Cloudflare có bảng hỏi cookie (thêm một lần bấm).
- Chưa rõ, phải đo bằng bản thử trên máy thật: (a) đăng ký, đăng nhập, đồng ý ở hai nền tảng có đi trọn trong khung nhúng hay phải dùng trình duyệt của máy; (b) tài khoản Supabase mới tinh có sẵn tổ chức sau khi đăng ký hay người cài phải tạo tổ chức trên trang Supabase — theo tài liệu của Supabase, quyền cấp cho ứng dụng **không gồm việc tạo tổ chức** (Organizations chỉ có quyền đọc), bộ cài vẫn thử và báo cách làm nếu không được; (c) Cloudflare có đòi xác nhận thư trước khi tạo trang hay không; (d) số thao tác thật của người cài.
- "Đăng nhập bằng Google" không dùng được trong khung nhúng (Google chặn); hướng dẫn dùng thư và mật khẩu.
- Phiên bản wrangler ghim ở 4.172.1 (bản đã qua lượt tự kiểm 9/12/2026; `bo-cai/cong-cu/package.json`).
- Mạng cơ quan đi qua máy chủ uỷ nhiệm: phần gọi của bộ cài dùng cấu hình mạng của Windows; wrangler thì chưa được thử trong điều kiện đó.

## 7. Việc phải quyết trước khi giao bộ cài cho đơn vị đầu tiên

- **Kho mã đang công khai.** Trước khi giao, chủ dự án quyết chuyển kho sang riêng tư hay tách kho (kho riêng tư gói miễn phí mất GitHub Pages, ruleset, environment).
- **Điều khoản Supabase** cấm đăng ký tài khoản tự động hoặc hàng loạt khi chưa được phép. Bộ cài không tự đăng ký (người dùng tự bấm), nhưng trước khi dùng rộng cần hỏi Supabase bằng văn bản hoặc đăng ký chương trình đối tác.
- **Ký số** tệp cài (chứng thư ký mã) để bớt cảnh báo của Windows.
- **Thuật ngữ riêng của cơ quan đảng** ("Thường trực", "Chánh Văn phòng", "Lãnh đạo Văn phòng", Nhiệm vụ quý của Ban Thường vụ…) và **các danh mục** (ngành, lĩnh vực, cơ quan trình, mục tiêu) giữ nguyên ở bản 1.0.0; đơn vị ngoài khối đảng cần bản thuật ngữ và danh mục khác (đợt 4).

## 8. Dựng và kiểm thử

- Nhánh làm bộ cài đặt tên `feature/bo-cai-*` hoặc `fix/bo-cai-*`: mỗi lần đẩy lên, `bo-cai.yml` chạy ba việc — **goi-san-pham** (Linux: dựng gói sản phẩm), rồi song song **cai-thu** (Linux: cài thử gói đó trên Supabase cục bộ trống, mục 12) và **dung** (Windows: giới hạn 300 dòng, ESLint, unit test, dựng `Setup-HTQTNV.exe` kèm gói sản phẩm, cho **chính tệp đó tự kiểm** bằng `--tu-kiem=<thư mục>`). Tệp cài lưu ở mục Artifacts của lượt chạy (`Setup-HTQTNV`, giữ 14 ngày); **chỉ dùng tệp của lượt chạy có cả ba việc xanh**.
- `bo-cai.yml` cũng chạy khi `main` đổi phần đi vào gói sản phẩm (`frontend/`, `supabase/migrations/`, `supabase/functions/`, `CHANGELOG.md`) và khi đẩy thẻ phát hành `v*`: **bản phát cho đơn vị lấy từ lượt chạy của thẻ phát hành** (cùng mã với bản đã qua staging và production của hệ thống gốc).
- Tự kiểm ghi `bao-cao.json`, ảnh chụp, nhật ký. Ba mục bắt buộc: màn hình tải được và có cầu nối; công cụ đi kèm giải nén và chạy được; gói sản phẩm trong tệp cài đầy đủ và hoàn thiện được giao diện cho một đơn vị mẫu. Các mục còn lại (trang nền tảng trong khung, địa chỉ đồng ý của wrangler, cổng nội bộ nhận địa chỉ chuyển về, mạng) chỉ ghi nhận vì phụ thuộc nền tảng. Bước cuối của workflow in ảnh chụp bản nhỏ ra nhật ký (base64) để xem được mà không cần tải tệp đính kèm.
- `ci.yml` coi `bo-cai/` là "không ảnh hưởng app" (`.github/scripts/phan-loai.sh`): PR chỉ sửa bộ cài không chạy build giao diện, RLS, e2e. Các tệp dựng gói sản phẩm đặt trong `bo-cai/san-pham/` vì lý do đó.
- Trên máy lập trình (không cần Docker): `cd bo-cai && npm install && npm test && npm run lint`; chạy thử cửa sổ bằng `npm start` (cần cài wrangler vào `bo-cai/cong-cu` bằng `npm install` ở thư mục đó).
- Hàm `bo-cai-uy-quyen` triển khai lên staging (`deploy-staging.yml`) và, từ v3.40, lên production khi phát hành (`deploy-prod.yml`), đều với `--no-verify-jwt`; `deno check` trong `ci.yml`.

## 9. Việc chỉ chủ dự án làm được

1. Tạo ứng dụng uỷ quyền (OAuth app) trong tổ chức Supabase của mình (Organization settings › OAuth Apps), địa chỉ chuyển về `http://localhost:54621/uy-quyen-supabase`. Quyền của bộ cài 1.0.0 (đã chốt theo các lời gọi bộ cài dùng): Organizations (đọc), Projects (đọc, ghi), Database (đọc, ghi), Edge Functions (đọc, ghi), Secrets (đọc — để đọc khoá công khai của dự án), Auth (đọc, ghi). Không bật hai lựa chọn giới hạn quyền theo từng dự án (bộ cài cần tạo dự án mới).
2. Đặt hai secrets `BO_CAI_SUPABASE_CLIENT_ID`, `BO_CAI_SUPABASE_CLIENT_SECRET` cho hàm `bo-cai-uy-quyen` (staging để thử; production khi dùng thật).
3. ~~Phát hành v3.40 lên production~~ — **đã xong 10/12/2026** (v3.42.0): giấy phép và hàm cấp phép đã có ở hệ thống thật; dùng thật thì đặt thêm hai secrets ở production (việc 2).
4. Cấp một mã kích hoạt ở Quản trị › Giấy phép (staging để thử), rồi chạy `Setup-HTQTNV.exe` trên một máy Windows với một hộp thư mới; gửi lại báo cáo (nút "Sao chép báo cáo") và số thao tác đã làm.

## 10. Giấy phép (đợt 1 — v3.40, migration 0148, SPEC mục 12)

- Bảng `giay_phep` của hệ thống gốc: mã kích hoạt (`HTQT-XXXXX-XXXXX-XXXXX-XXXXX`), tên đơn vị, hạn dùng (trống là không thời hạn), khoá / lý do khoá, mã cài đặt (gắn với một lần cài), thông tin lần cài, lần hỏi lại gần nhất. Chỉ quản trị hệ thống đọc; ghi qua hàm `gp_cap`, `gp_khoa`, `gp_mo`, `gp_gia_han`, `gp_dat_lai` (lý do bắt buộc, ghi nhật ký hệ thống). Màn Quản trị › Giấy phép.
- Hàm `bo-cai-uy-quyen` (công khai) nhận: `kiem-ma` (bộ cài kiểm mã trước khi cài), `kich-hoat` (gắn mã với lần cài, trả mã cài đặt; gọi lại với đúng mã cài đặt để báo địa chỉ sau khi cài xong), `kiem-tra` (hệ thống đã cài hỏi lại bằng mã cài đặt), `cau-hinh` / `doi-ma` / `lam-moi` (cấp quyền Supabase cho bộ cài, cần mã kích hoạt còn hiệu lực).
- Một mã, một lần cài. Cài lại phải được quản trị bấm **Cho cài lại**; mã cài đặt cũ mất hiệu lực.
- Hệ thống đã cài hỏi lại mỗi lần mở (kết quả tốt dùng lại 12 giờ). Bị khoá, hết hạn: dừng ở trang thông báo, dữ liệu giữ nguyên. Không liên lạc được với máy chủ giấy phép: vẫn dùng tiếp; trình duyệt đã từng hỏi được thì tối đa 14 ngày.
- **Giới hạn phải nói rõ với chủ dự án**: việc kiểm nằm ở giao diện của bản đã cài. Đơn vị được bàn giao trọn (mã nguồn, cơ sở dữ liệu, nơi đặt giao diện) nên người có chuyên môn có thể gỡ bước kiểm. Giấy phép ngăn được việc dùng thông thường khi bị khoá / hết hạn và cho chủ dự án biết mã đang dùng ở đâu; ràng buộc đầy đủ phải nằm ở thoả thuận khi bàn giao.

## 11. Cấu hình của bản sản phẩm (đợt 2a — v3.40)

- Tên đơn vị, dòng nhận diện, cơ quan cấp trên, nơi hỗ trợ, địa danh, danh sách phòng đọc từ `frontend/src/lib/don-vi.js` (mặc định ở `don-vi-mac-dinh.js` = Văn phòng Tỉnh ủy Cao Bằng, không đổi gì ở hệ thống gốc). `index.html` dùng chỗ giữ `%VITE_DV_…%`.
- Bản sản phẩm dựng với `BAN_SAN_PHAM=1`: trang nạp thêm tệp **`cau-hinh.js`** đặt cạnh `index.html` (`window.__CAU_HINH__ = { … }`) do bộ cài ghi lúc cài — địa chỉ máy chủ dữ liệu, khoá công khai (anon), tên đơn vị, danh sách phòng, mã cài đặt. Gói giao diện dựng sẵn không bị sửa lúc cài (chỉ thay chỗ giữ trong các tệp `.html` và ghi `cau-hinh.js`), nên đơn vị đổi tên phòng về sau chỉ cần sửa tệp này. Bản của hệ thống gốc không đọc tệp này.
- Máy chủ giấy phép: danh sách địa chỉ được phép đặt lúc dựng (`VITE_GIAY_PHEP_MAY_CHU`, cách nhau dấu phẩy — hệ thống thật và hệ thống thử của chủ dự án). `cau-hinh.js` chỉ chọn được một địa chỉ trong danh sách đó (bộ cài ghi địa chỉ đã nhận mã kích hoạt); để trống hay ghi địa chỉ khác thì dùng địa chỉ đầu, không tắt được việc kiểm.
- **Khoá của dự án Supabase mới** (tài liệu Supabase, tra 9/12/2026): dự án tạo mới không còn khoá `anon` / `service_role` mà dùng khoá *publishable* / *secret* (`sb_publishable_…`, `sb_secret_…`); khoá kiểu cũ của dự án đang chạy được Supabase báo ngừng dùng từ đầu năm 2027. Vì vậy: giao diện của bản sản phẩm dùng khoá publishable; ba Edge Function đọc `SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY` nếu có, không có thì đọc `SUPABASE_PUBLISHABLE_KEYS` / `SUPABASE_SECRET_KEYS`; bộ cài triển khai ba hàm với `verify_jwt = false` (cả ba đều tự kiểm người gọi trong mã: `auth.getUser()` + `me_quan_tri_he_thong`, `ai_toi`, khoá dịch vụ cho việc học đêm). **Hệ thống gốc cũng phải chuyển khoá trước khi Supabase ngừng khoá cũ** — việc riêng, chưa làm.
- Giữ nguyên ở bản đầu: vai trò và thuật ngữ của cơ quan đảng, các danh mục, phân hệ Nhiệm vụ quý BTV, đuôi tên đăng nhập `@vptu.caobang.local` (người dùng không nhìn thấy), mã `LANH_DAO_VAN_PHONG` của nhóm lãnh đạo.

## 12. Bộ cài hoàn chỉnh (đợt 2b và 3 — bộ cài 1.0.0, 9/12/2026)

**Gói sản phẩm** — `bo-cai/san-pham/dung.mjs` dựng từ chính kho mã này vào `bo-cai/ket-xuat-tam/san-pham/`; trong tệp cài nằm ở `resources/san-pham/`:
- `san-pham.json`: bảng kê — phiên bản (mục cuối có số phiên bản của `CHANGELOG.md`), commit, từng migration kèm mã băm SHA-256, ba hàm, số tệp giao diện.
- `giao-dien/`: bản dựng `BAN_SAN_PHAM=1`, đường dẫn gốc `/`; các tệp `.html` mang chỗ giữ `@@VITE_DV_…@@` và mã dự án giữ chỗ trong chính sách nội dung; ảnh riêng của tỉnh Cao Bằng được thay bằng ảnh trung tính (`bo-cai/san-pham/tai-nguyen/brand/`); có `_headers` cho Cloudflare Pages. Riêng ở bản này: thẻ `<html>` mang lớp `ban-san-pham` (tên cơ quan dài ở đầu trang tự xuống dòng, không có dấu sao của thể thức văn bản Đảng — `styles/khung.css`); không có thẻ Quản trị › Giấy phép (chỉ hệ thống gốc cấp mã); biểu mẫu đăng nhập không tự tải lại trang trong lúc chờ máy chủ giấy phép.
- `csdl/`: toàn bộ migration, không sửa; `ham/`: ba Edge Function `quan-tri-tai-khoan`, `cong-thong-tin`, `tro-ly-ai`; `ma-nguon.zip`: mã nguồn bàn giao (giao diện, cơ sở dữ liệu, hàm, tài liệu, kiểm thử — không gồm `bo-cai/` và hàm cấp phép).

**Mười hai bước của tiến trình cài** (`src/chinh/tien-trinh.cjs`, nội dung ở `buoc-nen-tang.cjs` và `buoc-he-thong.cjs`; bước nào chạy lại cũng an toàn):

| Bước | Việc |
|---|---|
| to-chuc, du-an, cho-du-an | Tổ chức và dự án Supabase của đơn vị (Singapore), chờ sẵn sàng; dự án bị tạm dừng thì yêu cầu Supabase chạy lại. |
| kich-hoat | Gắn mã kích hoạt với lần cài (gửi tên đơn vị, phiên bản), nhận mã cài đặt. |
| csdl | Áp từng migration qua Management API (`database/query`), mỗi tệp một lời gọi kèm dòng ghi nhận vào `supabase_migrations.schema_migrations` trong cùng giao dịch; kiểm mã băm trước khi gửi; trục trặc tạm thời thì đọc lại bảng ghi nhận rồi mới gửi lại. Đơn vị dùng tiếp được công cụ Supabase với bảng ghi nhận này. |
| khoi-tao | Tên đơn vị; danh sách phòng (mã `P01`, `P02`… theo thứ tự dòng); tài khoản `quantri` (quản trị hệ thống, mật khẩu tạm, buộc đổi ở lần đăng nhập đầu); bốn lịch pg_cron lúc 07:30 (cảnh báo, bản tin sáng, nhắc nhiệm vụ quý, chụp số liệu) thay cho GitHub Actions của hệ thống gốc. Hai điều rút ra từ lượt cài thử: đặt lại mật khẩu tạm thì phải đặt lại cờ buộc đổi (trigger của migration 0004 bỏ cờ khi mật khẩu đổi); chỉ tạo pg_cron khi chưa có và không tự cấp quyền trên schema `cron` (Supabase đã cấp; tự cấp làm lần tạo phần mở rộng sau lỗi). |
| ham | Triển khai ba hàm từ mã nguồn (`verify_jwt = false`, hàm tự kiểm người gọi). |
| trang | Tạo trang Cloudflare Pages `<tên>.pages.dev`. |
| dang-nhap | Cấu hình đăng nhập của dự án: không cho tự đăng ký, địa chỉ trang, mật khẩu tối thiểu 8 ký tự gồm chữ và số. |
| giao-dien | Đọc khoá công khai của dự án, thay chỗ giữ trong các tệp `.html`, ghi `cau-hinh.js`, đặt biểu trưng của đơn vị, đưa lên bằng wrangler. |
| kiem-dia-chi | Đọc `cau-hinh.js` ở địa chỉ thật (đúng dự án, đúng mã cài đặt) rồi gọi hàm công khai `cong_thong_tin_mo` bằng khoá công khai. |
| ban-giao | Báo địa chỉ cho hệ thống cấp phép; ghi thư mục `Ban giao HTQTNV - <tên địa chỉ>` trong Tài liệu: `Phieu-ban-giao.html` (in được), `giao-dien/`, `ma-nguon.zip`. |

- **Bộ cài gửi gì cho hệ thống gốc**: mã kích hoạt, tên đơn vị, phiên bản, địa chỉ truy cập (lúc kích hoạt và lúc cài xong). Hệ thống đã cài gửi mã cài đặt mỗi lần mở. Không gửi dữ liệu nghiệp vụ nào. Màn thông tin của bộ cài nói rõ điều này.
- **Sửa thông tin sau khi đã cài** (`src/chung/lam-lai.cjs`): mở lại bộ cài trên máy đã cài thì vào thẳng màn kết quả; bấm "Sửa thông tin đơn vị", bộ cài chỉ làm lại các bước dùng thông tin đã đổi. **Hệ thống đã có cán bộ, nhiệm vụ hoặc văn bản thì bộ cài không đổi danh sách phòng** (mã phòng đặt theo thứ tự dòng, đổi sẽ làm lệch phòng của cán bộ): bước khởi tạo dừng và nêu các phòng đang có. Người có chuyên môn của đơn vị đổi phòng trên hệ thống đang dùng bằng cách sửa bảng `dm_don_vi` (thêm dòng mã mới, hoặc sửa cột `ten`) và mục `VITE_DV_PHONG` của `cau-hinh.js`; không đổi mã, không xoá phòng còn cán bộ.
- **Mật khẩu**: mật khẩu tạm của `quantri` do bộ cài sinh, cất mã hoá trong `bi-mat.bin`, hiện ở màn kết quả và phiếu bàn giao; bộ cài không biết mật khẩu mới sau khi người quản trị đổi. Mật khẩu của hai tài khoản nền tảng do người cài tự đặt, bộ cài không đọc.

**Kiểm tự động ở `bo-cai.yml`** (mỗi lần đẩy):
- `cai-thu` — một Supabase cục bộ **trống** (không migration), đúng các mô-đun của bộ cài: áp đủ toàn bộ migration qua cổng chạy lệnh pg-meta (cùng kiểu thực thi với `database/query`), chạy lại không áp thêm; khởi tạo hai lần cho cùng kết quả; bốn hàm chạy hằng ngày gọi được bằng vai `postgres`; ba hàm của gói sản phẩm khởi động được; hoàn thiện giao diện và phục vụ như Cloudflare Pages; trình duyệt: màn đăng nhập mang tên đơn vị, không còn tên hệ thống gốc → `quantri` đăng nhập bằng mật khẩu tạm → buộc đổi mật khẩu → tạo tài khoản một Trưởng phòng (qua hàm `quan-tri-tai-khoan`) → người đó đăng nhập, đổi mật khẩu, vào đúng phòng; giấy phép bị khoá thì dừng ở trang thông báo; hệ thống đã có cán bộ thì chạy lại khởi tạo với danh sách phòng khác không đổi gì.
- `dung` — unit test của bộ cài, ESLint, đóng gói, và lượt tự kiểm của chính `Setup-HTQTNV.exe` (mục 8).
- **Đã đo 9/12/2026**: gói sản phẩm v3.40.0 gồm 148 migration, 3 hàm, 63 tệp giao diện (4,2 MB), mã nguồn nén 10,5 MB; áp 148 migration lên cơ sở dữ liệu trống hết 2 đến 3 giây (cục bộ; trên dự án thật mỗi lời gọi cách nhau ít nhất 0,55 giây nên khoảng 2 đến 4 phút); tệp cài 198,7 MB, tự kiểm 56 giây. Lượt cài thử dùng **khoá công khai kiểu mới** (publishable) của Supabase cục bộ cho giao diện.
- **Đo lại 10/12/2026 (lượt chạy của thẻ `v3.42.1`; từ 14/12 thay bằng bản của thẻ `v3.42.2` ở dòng dưới)**: gói sản phẩm v3.42.1 (`41d8a0c`) gồm 152 migration, 3 hàm, 66 tệp giao diện, mã nguồn nén 10,6 MB; cài thử trên Supabase trống áp 152/152 migration trong 4 giây, đủ các mục kiểm (khởi tạo đơn vị, ba hàm, đăng nhập, tạo tài khoản, giấy phép khoá thì dừng); `Setup-HTQTNV.exe` 198,8 MB, tự kiểm đạt. Tệp cài: mục Artifacts của lượt https://github.com/haidang21ktvptu/vptu-mvp-task/actions/runs/48499749924 (tên `Setup-HTQTNV`, giữ đến 24/12/2026).
- **Đo lại 14/12/2026 (lượt chạy của thẻ `v3.42.2`, bản phát hiện hành — https://github.com/haidang21ktvptu/vptu-mvp-task/actions/runs/49207910806, mục Artifacts › `Setup-HTQTNV`, giữ đến 28/12/2026)**: gói sản phẩm v3.42.2 (`310733e`) gồm 152 migration, 3 hàm, 66 tệp giao diện, mã nguồn nén 10,6 MB; cài thử trên Supabase trống áp 152/152 migration trong 3 giây, "CÀI THỬ ĐẠT"; `Setup-HTQTNV.exe` 198,8 MB, tự kiểm 56 giây, đạt. Bản này mang bản sửa hộp Cập nhật (v3.42.2); **lần chạy thật đầu tiên dùng tệp này, không dùng tệp của `v3.42.1`**. Ghi nhận ở cả hai lượt (thẻ `v3.42.1` và `v3.42.2`): mục tự kiểm `khung-cloudflare-dang-ky` "không đạt" trên máy chạy của GitHub — trang đăng ký Cloudflare trả trang chống máy tự động ("Just a moment..."); mục này không tính vào kết quả chung, `wrangler-dia-chi-dong-y` đạt. Cần xem mục này trong báo cáo của lần chạy trên máy thật.

**Chưa kiểm được, phải chờ lần chạy thật** (cần máy Windows thật, hộp thư thật, ứng dụng uỷ quyền do chủ dự án tạo):
- Các lời gọi Management API trên một dự án Supabase **thật, mới tạo**: `database/query` với toàn bộ migration (vai chạy lệnh, giới hạn thời gian, giới hạn số lời gọi), `functions/deploy` (dạng nhiều phần), `config/auth`, `api-keys` (dự án mới chỉ có khoá kiểu mới), pg_cron trên gói miễn phí. Mã viết theo tài liệu của Supabase tra ngày 9/12/2026.
- Ba hàm chạy với khoá kiểu mới (`SUPABASE_PUBLISHABLE_KEYS` / `SUPABASE_SECRET_KEYS`) trên dự án thật.
- Đăng ký, cấp quyền của hai nền tảng trong khung nhúng trên máy thật (mục 6); `wrangler pages deploy` với gói giao diện thật; thời gian Cloudflare kích hoạt địa chỉ mới.

**Giới hạn của bộ cài 1.0.0**:
- Thuật ngữ, vai trò và danh mục của cơ quan đảng giữ nguyên (mục 7).
- Chưa có cách cập nhật phiên bản cho đơn vị đã cài: đơn vị (hoặc chủ dự án) áp migration mới bằng công cụ Supabase từ mã nguồn mới và đưa lại giao diện.
- Trợ lý AI chưa bật (cần khoá của nhà cung cấp AI đặt ở secrets của dự án đơn vị). Gói miễn phí của Supabase tạm dừng dự án khi không dùng 7 ngày và không tự sao lưu — phiếu bàn giao có ghi.
- Việc kiểm giấy phép nằm ở giao diện (mục 10).

