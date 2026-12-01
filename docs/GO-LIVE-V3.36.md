# Phát hành v3.36.0: Đợt 1 sau rà soát toàn diện

Bản phát hành **v3.36.0** (nhánh `release/v3.36.0`, migration **0140, 0141, 0142**, CHANGELOG mục 92 đến 112, CAU-HOI nhóm V, SPEC DB-13, NF-16, NF-17) gồm các việc chủ dự án duyệt từ ngày 25/11/2026 sau đợt rà soát toàn diện: Tổng quan ba tầng, thông báo hai mức, ngày hoàn thành bổ sung, menu theo nhóm, cỡ chữ lớn, chuyển động giao diện, cách hiển thị "số trước, chi tiết bấm mới mở" trên mọi màn hình (kể cả điện thoại). Chủ dự án xem bản staging và đồng ý phát hành ngày 30/11/2026.

Mỗi bước trên production do **chủ dự án** làm (hoặc làm cùng Claude trong phiên). Claude không tự thao tác trên production, không dùng mật khẩu hay khoá. Làm **lần lượt**, xong bước này mới sang bước sau.

## Thay đổi khi áp lên production
- **0140** thêm bảng `kl_chup_viec` (bản chụp việc chưa hoàn thành mỗi ngày, quyền đọc như nhiệm vụ) và hàm `kl_chup_so_lieu` (chỉ service_role). Khi áp, migration chụp bản đầu tiên; từ đó `canh-bao.yml` gọi lúc 07:30 mỗi ngày. Không sửa dữ liệu đang có. Tổng quan cần đủ 7 ngày bản chụp mới ghi được "so với tuần trước".
- **0141** thêm cột `nhiem_vu.ngay_hoan_thanh_bo_sung`, hàm `kl_bo_sung_ngay_hoan_thanh` và hàm hoàn tác (chỉ service_role). **Không tự bổ sung ngày khi áp migration**: việc bổ sung chạy riêng ở Bước 3, có xem trước và chờ chủ dự án xác nhận số.
- **0142** thêm cột `direct_messages.muc_tin` và trigger phân mức mọi tin hệ thống thành "Cần đồng chí xử lý" hoặc "Để biết"; tin cũ được phân mức một lần khi áp; chuông chỉ đếm tin cần xử lý chưa đọc. Không xoá tin nào.
- Giao diện: Tổng quan ba tầng theo phương án "Dải điều hành", nút In báo cáo nhanh một trang A4; Cần xử lý gọn; menu bốn nhóm; chuông hai thẻ; cỡ chữ lớn (mặc định cho Thường trực và lãnh đạo Văn phòng); chuyển động giao diện (tắt được ở bánh răng); mọi màn hình ghi số trước, chi tiết bấm mới mở; danh sách dài hiện các dòng đầu kèm nút "Xem tất cả"; trên điện thoại các ô lọc gập sau nút "Lọc, sắp xếp".
- Trong vài phút giữa lúc áp migration và lúc bản giao diện mới lên, bản giao diện cũ vẫn chạy được với cơ sở dữ liệu mới (ba migration chỉ thêm, không đổi cột hay hàm đang dùng theo cách bản cũ không hiểu); riêng số trên chuông giảm ngay vì chỉ còn đếm tin cần xử lý.

## Bước 1. Kiểm bản cuối trên staging (đã làm)
Claude kiểm trong khung trình duyệt bằng dữ liệu giả, chủ dự án đăng nhập từng tài khoản:
- 26/11, `demo_cvp`: chuông hai mức đúng số so với cơ sở dữ liệu, thẻ Cần xử lý đủ bốn điều, Tổng quan 557 việc, In báo cáo nhanh.
- 27/11, `demo_cvp` ở cỡ chữ lớn, 1366×768 và 1536×730: Tổng quan, Cần xử lý, Nhiệm vụ, Báo cáo, Cán bộ, Tổng quan nhiệm vụ quý, Theo văn bản (số đo ở TRANG-THAI).
- 30/11, `demo_cvp`, `demo_truongphong`, `demo_cv1`: máy tính và khổ điện thoại 375×812; Phòng tôi, Việc của tôi, nút "Lọc, sắp xếp", nút "Xem tất cả".
- 30/11, `demo_a0` (Thường trực, cỡ chữ lớn): Tổng quan, Cần xử lý (10 trên 91 việc đang nghẽn, nút "Xem tất cả 91 việc"), Chỉ đạo đã gửi, Giao việc (chỉ mở, không gửi), Toàn bộ nhiệm vụ, Theo văn bản, Cán bộ, Tổng quan nhiệm vụ quý; máy tính 1366×768 và khổ điện thoại 375×812; không tràn ngang, không có phản hồi lỗi từ máy chủ khi đi hết các màn.
- CI của nhánh chính: e2e 190 kịch bản đạt; RLS đủ bộ đạt ở các PR có migration (0140, 0141, 0142).

## Bước 2. Phát hành (quy tắc 12 và `docs/kien-truc.md` mục 7)
1. Chủ dự án gửi trong phiên: **"Đồng ý áp migration 0140–0142 lên production"**.
2. PR `release/v3.36.0` xanh đủ check. Chủ dự án gắn thẻ `v3.36.0` lên **đầu nhánh phát hành** và đẩy thẻ (không đứng ở `main`).
3. GitHub, mục Actions, lượt "Deploy production" của thẻ: bấm **Review deployments**, duyệt; theo dõi tới bước smoke xanh và thẻ `production` được gắn. Các bước tự chạy: sao lưu, xem trước migration, áp migration, dựng và đưa giao diện lên, smoke.
4. Kiểm `https://haidang21ktvptu.github.io/vptu-mvp-task/phien-ban.json` ghi `v3.36.0`, rồi merge PR phát hành bằng **merge commit**.
5. Sau khi đã gắn thẻ, không đẩy thêm commit lên nhánh phát hành cho tới khi xong.

**Kết quả 30/11/2026:** chủ dự án gửi câu xác nhận lúc 14:35, đẩy thẻ lúc 14:40, duyệt lúc 14:43. Lượt triển khai đạt lúc 14:50: sao lưu `prod-20261130-0743-v3.36.0`, áp đúng ba migration 0140, 0141, 0142, smoke đạt, thẻ `production` = `5f9fa4d`, `phien-ban.json` ghi `v3.36.0`. PR phát hành #222 merge bằng merge commit `36ee0dc`.

## Bước 3. Sau khi triển khai
Thứ tự làm ngày 30/11: mục 2 (kiểm production) trước để xác nhận bản vừa lên chạy đúng, rồi mục 1 (bổ sung ngày hoàn thành), sau đó xem lại một việc có ghi "(bổ sung)".

**Kết quả:** mục 2 làm 30/11 từ 15:15 đến 15:30, đạt (chi tiết ở TRANG-THAI). Mục 1 làm 1/12 lúc 09:02: xem trước và thực hiện cùng kết quả, 430 việc được ghi ngày ước tính, 272 đúng hạn, 158 trễ hạn, không việc nào bị từ chối; chủ dự án duyệt từng lượt chạy. Còn: xem lại production sau bổ sung, mục 3 và mục 4.

1. **Bổ sung ngày hoàn thành** (CAU-HOI V-2): GitHub, mục Actions, workflow "Bổ sung ngày hoàn thành", ở "Use workflow from" chọn **thẻ `v3.36.0`** (không chọn `main`), môi trường `production`, thao tác `xem-truoc`; duyệt lượt chạy. Phần Summary ghi số việc sẽ được ghi ngày, số bị từ chối kèm mã việc, số đúng hạn và trễ hạn sau khi ghi. Chủ dự án xem số, đồng ý thì chạy lại với thao tác `thuc-hien`. Cần bỏ thì chạy `hoan-tac` (chỉ bỏ ngày còn mang dấu bổ sung).
2. **Claude kiểm production, chỉ xem** (qua phiên của chủ dự án): số phiên bản ở chân menu; Tổng quan; chuông hai thẻ; Cần xử lý; Nhiệm vụ; Báo cáo; một việc có ngày hoàn thành ghi "(bổ sung)" sau bước 1.
3. **Báo cho cán bộ các thay đổi chính**: menu chia bốn nhóm, bấm tên nhóm để thu gọn; Tổng quan mới, bấm con số để xem danh sách; chuông có hai thẻ "Cần đồng chí xử lý" và "Để biết"; bánh răng có "Cỡ chữ lớn" và "Hiệu ứng chuyển động"; danh sách dài có nút "Xem tất cả"; trên điện thoại bấm "Lọc, sắp xếp" để mở các ô lọc.
4. **Hướng dẫn sử dụng**: viết lại các mục 3.1, 4.1, 5.1, 5.2, 5.4 đến 5.7, 6.1, 9.1 và chụp lại ảnh theo giao diện mới (`docs/huong-dan-su-dung/`), dựng bản `.docx`, `.pdf` mới.

## Quay lui
Theo `docs/kien-truc.md` mục 6 và `docs/xu-ly-su-co.md`.
- Lỗi trước bước áp migration: production chưa đổi gì.
- Giao diện mới có lỗi nặng: quay lui giao diện về `v3.35.1` bằng nhánh mới có commit rỗng và thẻ số mới; ba migration chỉ thêm nên bản giao diện cũ vẫn chạy với cơ sở dữ liệu mới.
- Ngày hoàn thành bổ sung sai: chạy thao tác `hoan-tac` của workflow ở Bước 3.
- Bản sao lưu trước khi áp migration nằm ở artifact `prod-<ngày>-v3.36.0.tar.gz.gpg` của lượt phát hành.
