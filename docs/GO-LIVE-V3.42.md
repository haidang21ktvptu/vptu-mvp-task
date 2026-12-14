# Phát hành v3.42.0: hạn ban đầu (hạn thực tế), tệp Excel tổng hợp theo loại văn bản, giấy phép của bộ cài

Bản phát hành **v3.42.0** (nhánh `release/v3.42.0`, migration **0148, 0149, 0150, 0151, 0152**, CHANGELOG mục 119, 121, 122; CAU-HOI nhóm Z; SPEC mục 12, DL-9, [v3.41], [v3.42]) đưa lên production ba bản đã ở staging: v3.40.0 (giấy phép của bộ cài, tên đơn vị và phòng theo cấu hình), v3.41.0 (xuất Excel tổng hợp theo loại văn bản) và v3.42.0 (hạn ban đầu). Production trước phát hành là v3.39.0, migration cuối 0147. Chủ dự án gửi câu đồng ý ngày 10/12/2026 lúc 13:51.

Mỗi bước trên production do **chủ dự án** làm (hoặc làm cùng Claude trong phiên). Claude không tự thao tác trên production, không dùng mật khẩu hay khoá. Làm **lần lượt**, xong bước này mới sang bước sau.

## Thay đổi khi áp lên production
- **0148** thêm bảng `giay_phep` và các hàm `gp_*` (cấp, khoá, mở, gia hạn, cho cài lại mã kích hoạt của bộ cài; chỉ quản trị hệ thống). Bảng rỗng, không đụng dữ liệu đang có. Lượt triển khai đưa thêm hàm công khai `bo-cai-uy-quyen` lên production; hai secrets của hàm chỉ cần khi bàn giao bộ cài cho đơn vị (`docs/BO-CAI.md` mục 9).
- **0149** thêm cột `nhiem_vu.han_goc` (hạn ban đầu) và `han_bo_sung`, trigger giữ hạn ban đầu qua các lần điều chỉnh hạn, rồi **dựng hạn ban đầu cho mọi nhiệm vụ đang có** từ lịch sử cập nhật (tắt trigger người dùng trong lúc dựng: không ghi lịch sử, không đổi giờ cập nhật cuối, không gửi tin). Không đổi hạn xử lý của nhiệm vụ nào.
- **0150** đổi cách tính của việc **đã hoàn thành**: đúng hạn, chậm theo hạn ban đầu và ngày hoàn thành cụ thể; nhiệm vụ không có hạn ban đầu hoặc chỉ có ngày hoàn thành ước tính (đợt bổ sung 1/12/2026) thì không xét. **Số đúng hạn, trễ hạn trên Tổng quan, Báo cáo đổi ngay khi áp.** Trạng thái, cảnh báo, số ngày quá hạn của việc đang mở không đổi.
- **0151** màn Bổ sung dữ liệu chuyển đổi nhận thêm hạn ban đầu và ngày hoàn thành; nhập Excel đánh dấu hạn tự điền.
- **0152** nhiệm vụ được đính chính thành loại không có hạn thì không còn hạn ban đầu.
- Giao diện: hộp "Xuất Excel tổng hợp theo loại văn bản" (màn Theo văn bản và menu Xuất, in của màn Nhiệm vụ), có ô chọn tính nhiệm vụ đã gia hạn là chậm tiến độ khi đã qua hạn ban đầu; tệp có trang Đã hoàn thành; ngăn chi tiết có dòng Hạn ban đầu; Quản trị có thẻ Giấy phép.
- Trong vài phút giữa lúc áp migration và lúc bản giao diện mới lên, bản giao diện cũ vẫn chạy được với cơ sở dữ liệu mới (các migration chỉ thêm bảng, cột, hàm; view thêm hai cột ở cuối).

## Bước 1. Kiểm bản cuối trên staging (đã làm)
- 10/12 12:40, bản `9fffddf`, chế độ xem không đăng nhập: Tổng quan; hộp xuất tổng hợp với cả 7 loại văn bản, ô chọn tắt và bật; tệp tải về (các trang tính, khối số liệu, tiêu đề theo lựa chọn); ngăn chi tiết (dòng Hạn ban đầu, lý do không xét, nhiệm vụ đã gia hạn ghi hạn ban đầu cạnh hạn xử lý).
- 10/12 sau 13:00, bản `c7bab31` (mã của bản phát hành): phiên bản, lời nhắc của hai nút xuất.
- CI: đủ bộ xanh ở PR #246 (áp migration, lint schema, RLS cục bộ gồm `kl-0149-han-goc`, e2e) và PR #247; Bộ cài cài thử gói sản phẩm trên Supabase trống đạt.
- Trước CI: bốn migration 0149–0152 chạy trên PostgreSQL 16 cục bộ với 13 tình huống dữ liệu cũ, 53 phép kiểm đạt; quy tắc dựng dữ liệu cũ chạy trên số liệu trích ngày 10/12 cho đúng 61 + 2 nhiệm vụ kết luận Ban Thường vụ không có hạn ở bản gốc như tệp rà soát chủ dự án đã nhận.
- Chưa kiểm tay: màn Bổ sung dữ liệu chuyển đổi với hai ô mới (cần tài khoản quản trị đăng nhập staging) — có test RLS và unit; trên production màn này luôn chạy xem trước rồi mới ghi.

## Bước 2. Phát hành (quy tắc 12 và `docs/kien-truc.md` mục 7)
1. Chủ dự án gửi trong phiên: **"đồng ý áp migration 0148 đến 0152 lên production"** (10/12/2026 13:51).
2. PR `release/v3.42.0` xanh đủ check. Chủ dự án gắn thẻ `v3.42.0` lên **đầu nhánh phát hành** và đẩy thẻ (không đứng ở `main`).
3. GitHub, mục Actions, lượt "Deploy production" của thẻ: bấm **Review deployments**, duyệt; theo dõi tới bước smoke xanh và thẻ `production` được gắn. Các bước tự chạy: sao lưu, xem trước migration, áp migration, đưa hàm lên, dựng và đưa giao diện lên, smoke.
4. Kiểm `https://haidang21ktvptu.github.io/vptu-mvp-task/phien-ban.json` ghi `v3.42.0`, rồi merge PR phát hành bằng **merge commit**.
5. Sau khi đã gắn thẻ, không đẩy thêm commit lên nhánh phát hành cho tới khi xong.

**Kết quả 10/12/2026:** chủ dự án gửi câu xác nhận lúc 13:51, đẩy thẻ lúc 14:00, duyệt lúc 14:03. Lượt triển khai đạt lúc 14:09: sao lưu `prod-20261210-0703-v3.42.0`, áp đúng năm migration 0148, 0149, 0150, 0151, 0152, đưa bốn hàm lên, smoke đạt, thẻ `production` = `81529d5`, `phien-ban.json` ghi `v3.42.0`. PR phát hành #248 merge bằng merge commit `025f9d4`.

## Bước 3. Sau khi triển khai
1. **Claude kiểm production, chỉ xem** (chế độ xem không đăng nhập, cổng production đang mở): số phiên bản; Tổng quan; hộp xuất tổng hợp; tải tệp kết luận Ban Thường vụ và đối chiếu hạn ban đầu của từng nhiệm vụ với tệp rà soát ngày 10/12 (113 nhiệm vụ giữ hạn lúc giao, 11 nhiệm vụ đã gia hạn, 61 nhiệm vụ hạn do quản trị hệ thống bổ sung, 2 nhiệm vụ hạn tự điền khi nhập tệp). Có khác thì thêm dòng `han_goc` vào tệp bổ sung.
2. **Nạp tệp bổ sung** (chủ dự án, tài khoản `qt_vptu`; CAU-HOI Z-4, Z-10): Giao việc › Nhập từ Excel › Bổ sung dữ liệu chuyển đổi, chọn tệp do Claude lập (ngoài repo): ngày hoàn thành cụ thể của 68 nhiệm vụ kết luận Ban Thường vụ và đổi loại 2 văn bản của nhiệm vụ nội bộ sang Văn bản khác. Xem trước, chủ dự án xem số rồi mới ghi. Sau khi ghi, tệp tổng hợp kết luận Ban Thường vụ dự kiến: 55 đúng hạn, 21 chậm, 63 không có hạn ban đầu, 23 chưa có ngày hoàn thành cụ thể (theo số liệu trích ngày 10/12; nhiệm vụ hoàn thành sau lúc trích làm số đổi theo).
3. **Hướng dẫn sử dụng**: dựng lại bản `.docx`, `.pdf` (nguồn đã sửa mục 3, 5.1, 5.5).
4. **Bộ cài**: việc của chủ dự án ở `docs/BO-CAI.md` mục 9 (ứng dụng uỷ quyền, hai secrets, cấp mã kích hoạt), làm khi tiếp tục phần bộ cài.

**Kết quả mục 1 (10/12, 14:10–14:25, chế độ xem không đăng nhập; đã đóng thẻ):** phiên bản `v3.42.0`; hộp xuất tổng hợp chạy với mọi loại văn bản; kết luận Ban Thường vụ 187 nhiệm vụ, 163 đã hoàn thành, 24 chưa hoàn thành, 2 chậm tiến độ (chọn ô tính theo hạn ban đầu: 12, gồm 10 nhiệm vụ đã gia hạn) — đúng dự tính từ số liệu trích sáng 10/12. Hạn ban đầu của 185 trên 187 nhiệm vụ khớp tệp rà soát. Hai nhiệm vụ lệch: **NV-1054, NV-1059** — tạo ngày 21/10/2026 khi quản trị hệ thống hoàn thiện dòng 6 và dòng 11 của lô LO-0003 ở biểu mẫu, hạn 21/11/2026 (ngày nhập cộng 1 tháng); hệ thống coi hạn nhập ở biểu mẫu là hạn ban đầu (CAU-HOI Z-9 điểm 3), còn tệp rà soát chủ dự án đã nhận ghi hai nhiệm vụ này không có hạn ở bản gốc → thêm hai dòng `han_goc: KHONG` vào tệp bổ sung. Tổng quan: vòng "Hoàn thành đúng hạn" trống (72 trên 313 nhiệm vụ có ngày hoàn thành cụ thể, dưới ngưỡng 70%); chủ dự án báo lúc 14:21 → sửa ở v3.42.1 (CAU-HOI Z-11).

**Mục 2:** tệp `bo-sung-kl-btv-10-12-2026.json` (70 dòng nhiệm vụ: 68 ngày hoàn thành cụ thể, 2 dòng không có hạn ở bản gốc; 2 văn bản đổi loại) giao chủ dự án lúc 14:20, kèm bảng kê cách chọn ngày của từng nhiệm vụ (lời ghi kết quả của bảng theo dõi: một ngày thì lấy ngày đó, nhiều ngày lấy ngày muộn nhất, bỏ ngày của văn bản được viện dẫn; 63 nhiệm vụ chuyển đổi không có ngày trong lời ghi thì không bổ sung). Chưa nạp.

## Bản v3.42.1 (không migration)
Sửa vòng "Hoàn thành đúng hạn" của Tổng quan (CAU-HOI Z-11, CHANGELOG 123): ghi tỷ lệ khi có ít nhất 5 nhiệm vụ xét được; chưa tới 70% nhiệm vụ có hạn ban đầu có ngày hoàn thành cụ thể thì chữ nhỏ trong vòng ghi "xét N/M". PR #249 merge `9b52451`, CI xanh; Claude kiểm staging 10/12 lúc 14:51 (bản `9b52451`, chế độ xem không đăng nhập): vòng ghi 69%, lời nhắc "235 trên 341 nhiệm vụ"; ma trận ghi "chưa đủ dữ liệu" khi dưới 5 việc; chữ "xét 117/311" đặt thử vừa trong vòng ở cỡ chữ thường và cỡ lớn hơn 25%. Phát hành: nhánh `release/v3.42.1`, chủ dự án gắn thẻ `v3.42.1` lên đầu nhánh, đẩy thẻ, duyệt lượt Deploy production; không có migration nên lượt triển khai chỉ sao lưu, dựng và đưa giao diện lên, smoke. Dự tính trên production: trước khi nạp tệp bổ sung vòng ghi 74%, xét 72/313; sau khi nạp ghi khoảng 71%, xét 117/311.

**Kết quả phát hành v3.42.1 (10/12/2026):** chủ dự án đẩy thẻ lúc 14:54, duyệt lúc 14:55; lượt triển khai đạt lúc 15:02 (sao lưu `prod-20261210-0755-v3.42.1`, không có migration, thẻ `production` = `41d8a0c`); vòng "Hoàn thành đúng hạn" trên production ghi 74%, xét 72/313; PR phát hành #250 merge `76f5dd5`.

**Tệp bổ sung — đã xem trước, CHƯA GHI (tính đến 13/12/2026 16:40):** ngày 11/12 khoảng 11:20, theo yêu cầu "tự thao tác" của chủ dự án, Claude chọn tệp, ghi lý do và bấm Xem trước trong phiên `qt_vptu` của chủ dự án trên production. Lần đầu báo lỗi ở văn bản "không có" ngày 29/10/2026 vì hệ thống có 2 văn bản trùng số và ngày → thêm `so_hoi_nghi: 1` vào hai dòng văn bản của tệp. Lần hai: 70 việc, 70 bổ sung, 0 giữ nguyên, 0 lỗi; 68 ngày hoàn thành khớp tệp từng dòng; NV-1054, NV-1059 đổi hạn ban đầu thành không có ở bản gốc; 2 văn bản đổi sang Văn bản khác (mỗi văn bản 1 việc). Claude hỏi chủ dự án có đồng ý bấm "Ghi vào hệ thống" hay không, chưa có trả lời; phiên đăng nhập đã hết. Production ngày 13/12: kết luận Ban Thường vụ vẫn 187 nhiệm vụ, vòng tỷ lệ 74%, xét 76/317, còn 241 nhiệm vụ chưa có ngày hoàn thành cụ thể. Muốn ghi: chủ dự án đăng nhập `qt_vptu`, làm lại xem trước rồi ghi (tệp bản cuối có `so_hoi_nghi`, Claude giữ và gửi lại khi cần).

**Tệp bổ sung — ĐÃ GHI ngày 14/12/2026 lúc 09:13:** chủ dự án yêu cầu "hoàn thành web app" và đăng nhập `qt_vptu` lúc 09:08; Claude chọn tệp (bản có `so_hoi_nghi`), ghi lý do, xem trước lại (70 việc, 70 bổ sung, 0 lỗi; 68 ngày khớp tệp từng dòng) rồi bấm "Ghi vào hệ thống"; hộp xác nhận của ứng dụng được bấm đồng ý trên thẻ của chủ dự án. Kết quả: "Đã ghi: 70 việc · 70 việc bổ sung · 0 giữ nguyên · 0 lỗi"; hai văn bản nội bộ đổi sang Văn bản khác (mỗi văn bản 1 việc). Số liệu production sau khi ghi (đọc ở tệp tổng hợp và Tổng quan, 09:15): kết luận Ban Thường vụ 32 văn bản, 185 nhiệm vụ, 163 đã hoàn thành — 55 đúng hạn, 22 chậm so với hạn ban đầu, 63 không có hạn ban đầu, 23 chưa có ngày hoàn thành cụ thể — và 22 chưa hoàn thành (1 chậm tiến độ); so với dự tính ngày 10/12 (55, 21, 63, 23) chỉ khác một nhiệm vụ hoàn thành chậm sau ngày trích số liệu. Văn bản khác: 8 văn bản, 14 nhiệm vụ. Vòng "Hoàn thành đúng hạn": 71%, xét 121/315 (còn 194 nhiệm vụ chưa có ngày hoàn thành cụ thể, phần lớn thuộc thông báo của Thường trực).

## Bản v3.42.2 (không migration)
Sửa hộp Cập nhật báo "Không lưu được: Chưa lưu được do lỗi hệ thống" ngay sau câu "Đã cập nhật …" dù dữ liệu đã lưu đủ (chủ dự án báo 14/12/2026 09:36 trên production; CHANGELOG 124). Nguyên nhân: `luuKlCapNhat` gọi `afterSave(row.id)` sau khi `closeKlCapNhat()` đã đặt `row = null` (có từ 02/10/2026; mọi lần lưu bằng hộp này đều gặp). Chỉ đổi `frontend/src/views/shared/kl/cap-nhat-modal.js` và bốn kịch bản e2e; không đổi cơ sở dữ liệu, không đổi Edge Function.

- PR #253 merge `1d187b4` (CI: build, unit 470 ca, ESLint, 300 dòng, e2e 197 đạt và 4 bỏ qua). Bộ cài trên `main`: gói sản phẩm, cài thử trên Supabase trống, tệp cài tự kiểm đều đạt.
- Trước khi sửa, tái hiện trên staging (NV-15699, cập nhật thường): thông báo thành công rồi 9 mili giây sau thông báo lỗi.
- Sau khi sửa, Claude kiểm tay staging 14/12 lúc 10:40–10:44 (bản `1d187b4`, phiên `demo_qtht`): cập nhật thường; cập nhật kèm minh chứng nhanh; ghi rồi xoá vướng mắc; cập nhật từ ngăn chi tiết trên màn Việc của tôi — mỗi lần chỉ một thông báo thành công, ngăn chi tiết đổi ngay, không lỗi trang.
- Trong lúc phát hành phát hiện `SUPABASE_ACCESS_TOKEN` hết hạn (Deploy staging lỗi "Invalid access token"; Backup định kỳ 13/12 đỏ). Chủ dự án thay token lúc 10:36 (loại toàn quyền, 90 ngày, hết hạn khoảng 14/3/2027); Deploy staging chạy lại đạt; Backup chạy tay đạt (`prod-20261214-0336-dinh-ky`).
- Phát hành: nhánh `release/v3.42.2` → CI xanh → chủ dự án đẩy thẻ `v3.42.2`, duyệt → Claude kiểm production chỉ xem (bản đang chạy; lưu ở hộp Cập nhật do chủ dự án thử, chỉ còn một thông báo) → merge PR phát hành bằng merge commit. Kết quả ghi bổ sung sau khi triển khai.
- Quay lui riêng bản này: phát hành lại thẻ `v3.42.1` (không có migration để lo); lỗi cũ chỉ là câu thông báo sai, không mất dữ liệu.

## Quay lui
Theo `docs/kien-truc.md` mục 6 và `docs/xu-ly-su-co.md`.
- Lỗi trước bước áp migration: production chưa đổi gì.
- Giao diện mới có lỗi nặng: quay lui giao diện về `v3.39.0` bằng nhánh mới có commit rỗng và thẻ số mới; các migration chỉ thêm nên bản giao diện cũ vẫn chạy với cơ sở dữ liệu mới. Cách xét đúng hạn theo hạn ban đầu nằm ở cơ sở dữ liệu nên vẫn giữ; muốn trả cách tính cũ cần migration mới định nghĩa lại `trang_thai_dong` theo bản 0077.
- Hạn ban đầu dựng sai ở một nhiệm vụ: sửa bằng tệp bổ sung (dòng `han_goc`), có xem trước và ghi lịch sử.
- Ngày hoàn thành nạp sai: tài khoản toàn quyền sửa ngày hoàn thành ở chính nhiệm vụ đó (tệp bổ sung không ghi đè ngày đã là ngày cụ thể).
- Bản sao lưu trước khi áp migration nằm ở artifact `prod-<ngày>-v3.42.0.tar.gz.gpg` của lượt phát hành.
