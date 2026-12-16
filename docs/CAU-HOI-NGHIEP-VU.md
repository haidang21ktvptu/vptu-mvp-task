# CÂU HỎI NGHIỆP VỤ — những điểm chủ dự án phải quyết trước khi làm v3

Ngày lập: 16/9/2026. Đối chiếu: `MUC-TIEU-1400.md` (mã NT/CN/QT), `RA-SOAT-HIEN-TRANG.md`, `SPEC.md` v3 mục tương ứng. Số liệu lấy từ production ngày 15/9/2026 (chỉ đọc) và cấu trúc file Excel gốc (không chép nội dung dòng).

Cách dùng: mỗi câu có bối cảnh, các phương án kèm hệ quả kỹ thuật, **đề xuất của người viết** (để chủ dự án bác hoặc chọn nhanh), và ô "Quyết định" để trống. `SPEC.md` v3 được viết theo phương án đề xuất và **đánh dấu `[CH-n]`** ở mọi chỗ phụ thuộc; câu nào quyết khác đề xuất thì sửa SPEC ở đúng chỗ đánh dấu. Không câu nào được tự giả định trong mã.

---

## Nhóm A — Owner và chuỗi trách nhiệm (NT-1, CN-4.2, CN-5.2)

### CH-1. Owner là "Cơ quan/đơn vị trình", không phải "Chủ trì theo dõi" — vậy Owner ngoài Văn phòng Tỉnh ủy có nằm trong app không?

**Bối cảnh.** Excel có hai cột khác bản chất: *Cơ quan/đơn vị trình* (đơn vị thực hiện, 13 giá trị) và *Chủ trì theo dõi* (cán bộ Văn phòng Tỉnh ủy giúp việc, 8 người + "VPTU"). Module KL hiện coi chủ trì theo dõi là trục chính (RLS, dashboard "theo chủ trì", màn hình chuyên viên). Theo 1400, **Owner = người/cơ quan chịu trách nhiệm cuối cùng** = cơ quan trình. Trên production: 29/185 việc có cơ quan trình là Văn phòng Tỉnh ủy; **156/185** là đơn vị ngoài (Đảng ủy UBND tỉnh 93, các ban Đảng, đảng ủy trực thuộc…). Những đơn vị này không có tài khoản trong app (app có 49 cán bộ Văn phòng).

| Phương án | Nội dung | Hệ quả kỹ thuật |
|---|---|---|
| A — Owner ngoài app là **đơn vị** (danh mục), không đăng nhập | Nhiệm vụ có `owner_don_vi` (FK danh mục đơn vị = 13 cơ quan **+ 5 phòng của Văn phòng**, để "Owner là phòng" biểu diễn được cùng một cột) **và** `nguoi_theo_doi` (cán bộ VPTU). Vàng gửi người theo dõi; Đỏ gửi lãnh đạo Văn phòng phụ trách; Đỏ đặc biệt lên dashboard Thường trực. Minh chứng do người theo dõi nộp thay (tờ trình đơn vị đã gửi). | Không thêm tài khoản, không mở app ra ngoài cơ quan. Cảnh báo 1:1 tới Owner (CN-4.1) chỉ đúng nghĩa với 29 việc Owner là VPTU/phòng/chuyên viên. |
| B — Tạo **tài khoản đại diện** cho 13 cơ quan | Mỗi cơ quan một tài khoản đăng nhập, tự nộp minh chứng, nhận nhắc Vàng. | Mở app ra ngoài Văn phòng: thêm vai trò "đơn vị ngoài", RLS mới (chỉ thấy việc của mình), quản lý mật khẩu 13 đơn vị, hỗ trợ người dùng ngoài cơ quan. Lớn hơn MVP. |
| C — MVP chỉ áp 1-1-1-1-3 **đầy đủ** cho việc Owner trong Văn phòng (29 việc + việc nội bộ mới); 156 việc ngoài chỉ **theo dõi** như hiện nay | Hai "chế độ" nhiệm vụ. | Hai luồng cảnh báo, hai bộ quy tắc; dashboard phải ghi rõ chế độ; phức tạp hơn A về lâu dài. |

**Đề xuất:** **A**, với ghi chú: khi nối V-Office (CV-4) tài khoản đơn vị ngoài có thể xuất hiện tự nhiên qua hệ thống văn bản, khi đó xét lại B. Mô hình dữ liệu của A chứa được B (thêm `owner_tai_khoan` nullable), không phải làm lại.

**Quyết định (chủ dự án, 16/9/2026):** ☑ **A** — Owner ngoài Văn phòng là đơn vị trong danh mục, không đăng nhập.

### CH-2. "Chủ trì theo dõi" giữ vai gì, và mọi con số "theo chủ trì" hiện nay xử lý thế nào?

**Bối cảnh.** Bản nội bộ tuần 34 xếp hạng khối lượng theo chủ trì; dashboard 10C có ô "theo chủ trì (việc đang mở)"; RLS `kl_pham_vi` lấy phòng của chủ trì làm gốc phân quyền; điều kiện xong GĐ10 là "≥ 9 chuyên viên chủ trì tự cập nhật". Theo 1400 đây là **người theo dõi**, không phải người chịu trách nhiệm kết quả.

| Phương án | Nội dung |
|---|---|
| A | Giữ cột, đổi tên thành **"Người theo dõi"** (`nguoi_theo_doi`); là trục phân quyền nội bộ (ai thấy gì) và trục nhắc việc trong Văn phòng; **mọi số liệu đánh giá kết quả tính theo Owner** (cơ quan trình / phòng / chuyên viên thực hiện). Xếp hạng "theo người theo dõi" chỉ còn ở bản nội bộ, đổi nhãn thành "khối lượng theo dõi", không dùng để đánh giá. |
| B | Bỏ hẳn cột chủ trì; mỗi việc chỉ có Owner. | Với 156 việc Owner ngoài app thì không còn ai trong Văn phòng "đứng tên" để nhắc — trái với cách phòng Tổng hợp đang vận hành. |

**Đề xuất:** **A**.

**Quyết định (16/9):** ☑ **A** — giữ cột, đổi tên "Người theo dõi"; số liệu đánh giá tính theo Owner.

**Thay thế (23/10/2026, `v3.31` — nhóm Q, Q-1):** bỏ vai "Người theo dõi" trên giao diện — chỉ còn **"Chủ trì theo dõi"**; cột `nguoi_theo_doi` thành
trường nội bộ luôn bằng người đại diện của chủ trì (cán bộ chủ trì; phòng → Trưởng phòng; Văn phòng Tỉnh ủy → Chánh Văn phòng). Các bổ sung dưới đây
về "người theo dõi" chỉ còn giá trị lịch sử.

**Bổ sung (22/10/2026, `v3.28.1` — nhóm N):** trên giao diện, ô người / phòng chịu trách nhiệm (Owner) ghi **"Chủ trì theo dõi"** đúng cột E bảng Phụ lục (nhập Excel từ v3.27 ghi cột E vào cả chủ trì và người theo dõi); vai theo dõi riêng giữ tên **"Người theo dõi"**.

**Bổ sung (17/9/2026, `v3.6.1`):** chủ trì (Owner tài khoản) và người theo dõi **mỗi người tự xác nhận nhận việc**, người này nhận không thay cho người kia (dải "Cần xử lý ngay", thẻ "Việc mới giao", nút ở ngăn chi tiết và `kl_so_chua_xu_ly.viec_moi` đều tính theo chính người xem); khâu nghẽn "Chưa nhận việc" và cảnh báo tự động (`da_nhan_viec`, `v_ngoai_le`) tính khi **chưa ai** nhận.

### CH-3. Chuỗi 4 cấp: cấp phòng có bắt buộc trong chuỗi giao việc không?

**Bối cảnh.** Mô hình 1400 (theo chủ dự án): Thường trực → Văn phòng → Lãnh đạo phòng chuyên môn → Chuyên viên. Hiện 185 việc đều do phòng Tổng hợp theo dõi; 5 phòng chưa có dữ liệu giao việc. CN-1.2: người giao **chỉ đặt Owner, Product, Deadline**.

| Phương án | Nội dung | Hệ quả |
|---|---|---|
| A — Chuỗi **mở**, mỗi mắt xích là một nhiệm vụ con có Owner riêng | Việc cấp Văn phòng (Owner = VPTU) có thể được lãnh đạo Văn phòng **giao tiếp** cho một phòng (Owner = phòng, người nhận = trưởng phòng) rồi trưởng phòng giao cho chuyên viên (Owner = chuyên viên). Mỗi cấp một deadline ≤ deadline cấp trên. Không bắt buộc đủ cấp: có thể giao thẳng chuyên viên. | Cột `nhiem_vu_cha`; deadline con ≤ cha (CHECK); hoàn thành cha không tự động — cần quyết ở CH-4. |
| B — Cố định 2 cấp trong Văn phòng (Văn phòng → chuyên viên), phòng chỉ là thuộc tính | Đơn giản; không có "việc của phòng". | Không phản ánh "lãnh đạo phòng chuyên môn" trong mô hình 4 cấp. |

**Đề xuất:** **A**, trường "giao tiếp cho phòng" **để mở** (nullable, không bắt buộc), nhập dần khi có dữ liệu (điểm 6 của chủ dự án).

**Quyết định (16/9):** ☑ **A** — chuỗi mở, `nhiem_vu_cha`; "giao tiếp cho phòng" để mở, không bắt buộc.

### CH-4. Khi có nhiệm vụ con, việc cha "Hoàn thành" thế nào? Ai là "thủ trưởng trực tiếp" ở mỗi cấp (CN-4.2)?

| Câu | Phương án | Đề xuất |
|---|---|---|
| 4a. Cha hoàn thành khi | (i) Owner cha nộp minh chứng của cha (tờ trình đã trình lên cấp trên), không phụ thuộc con; (ii) tự động khi mọi con xong | **(i)** — đúng CN-3.2 (bằng chứng là sản phẩm đã trình đúng cấp); con xong không có nghĩa cha đã trình. Dashboard cảnh báo nếu cha còn mở mà mọi con đã xong quá 2 ngày. |
| 4b. Thủ trưởng trực tiếp của Owner | Chuyên viên → trưởng phòng (`accounts.department`); phòng → PCVP phụ trách phòng (`phu_trach_phong` tại ngày) ; Văn phòng → Chánh Văn phòng; đơn vị ngoài → **lãnh đạo Văn phòng phụ trách lĩnh vực** (kiêm nhiệm lĩnh vực nếu có, không thì PCVP phụ trách phòng Tổng hợp) | như cột bên; điểm cần chốt là mắt xích **đơn vị ngoài**. |

**Quyết định 4a (16/9):** ☑ **(i)** cha hoàn thành bằng minh chứng của cha — **4b:** ☑ **đồng ý** (đơn vị ngoài → lãnh đạo Văn phòng phụ trách lĩnh vực/phòng theo dõi).

---

## Nhóm B — Product và Evidence (NT-2, NT-4, CN-3)

### CH-5. Product (sản phẩm đầu ra) — bắt buộc khi giao việc mới; 185 việc cũ để trống nhập bổ sung: ai nhập, đến khi nào, có chặn gì không?

**Bối cảnh.** Excel không có cột sản phẩm đầu ra. Cột "Nội dung kết luận / Văn bản trình" mô tả yêu cầu, không phải sản phẩm. 1400 đòi Product định nghĩa rõ ngay từ đầu (Tờ trình, Dự thảo, Báo cáo…).

| Phương án | Nội dung |
|---|---|
| A | Trường `san_pham` (loại từ danh mục: Tờ trình / Dự thảo văn bản / Báo cáo / Kế hoạch / Quyết định / Công văn / Khác + mô tả ngắn) **bắt buộc khi tạo mới**. 185 dòng cũ: NULL, nhãn "chưa định nghĩa sản phẩm (dữ liệu chuyển đổi)"; **việc còn mở** (39) phải được người theo dõi điền trong 10 ngày làm việc sau phát hành (dashboard đếm); việc đã đóng (146) điền khi tiện, không chặn. Không chặn Hoàn thành vì thiếu Product với dòng cũ. |
| B | Bắt buộc với cả dòng cũ khi bất kỳ ai sửa dòng (không lưu được nếu chưa điền). | Cản chuyên viên cập nhật nhanh; ngược lại mục tiêu "cập nhật < 30 giây". |

**Đề xuất:** **A**. Danh mục sản phẩm là câu hỏi phụ: chủ dự án cho danh sách hoặc dùng 7 loại trên.

**Quyết định (16/9):** ☑ **A** — Danh mục sản phẩm: ☑ **dùng 7 loại đề xuất**.

### CH-6. Minh chứng hợp lệ là gì? Tệp bắt buộc hay số hiệu văn bản là đủ?

**Bối cảnh.** 1400: "tài liệu đính kèm", "Owner đã tải lên tệp minh chứng hợp lệ", "sản phẩm đã gửi/trình đến đúng cấp có thẩm quyền tiếp theo". Excel: 76/185 có minh chứng, **toàn bộ là chữ** (số hiệu văn bản, ngày; 0 đường dẫn, 0 tệp); 78/146 việc Hoàn thành không có minh chứng. Từ GĐ10 (migration 0021) chuyển Hoàn thành phải có minh chứng dạng chữ + ngày hoàn thành. Dạng điển hình (theo ví dụ chủ dự án nêu): một thông báo kết luận giao việc cho Văn phòng → sản phẩm là một hoặc nhiều **tờ trình có số hiệu** của Văn phòng gửi cấp trên; minh chứng hợp lệ là các tờ trình đó.

| Phương án | Định nghĩa "hợp lệ" | Hệ quả |
|---|---|---|
| A — **Tệp bắt buộc** | Ít nhất một tệp (PDF/DOC/DOCX/XLSX, ≤ 20 MB) **và** số hiệu + ngày + cấp nhận. | Cần Supabase Storage (bucket riêng, RLS theo nhiệm vụ), quét dung lượng, tải lên từ điện thoại. Đúng nguyên văn 1400. |
| B — **Số hiệu văn bản là đủ**, tệp tuỳ chọn | Số hiệu + ngày + cấp nhận (ba trường có cấu trúc, không còn ô chữ tự do); tệp đính kèm khuyến khích. | Không cần Storage ngay; văn bản đã tồn tại trên V-Office nên số hiệu tra được. Lệch với chữ "tải lên tệp" của 1400. |
| C — Tệp **hoặc** liên kết V-Office | Như A nhưng chấp nhận liên kết tới văn bản trên V-Office thay tệp. | Cần biết dạng liên kết V-Office; hiện chưa nối. |

**Xử lý dữ liệu cũ (áp cho mọi phương án):** 76 minh chứng chữ giữ nguyên, tách tự động thành số hiệu/ngày khi nhận dạng được (52/76 có dạng số-ký hiệu), gắn cờ `minh_chung_kieu = 'chu_truoc_1400'`; **không** coi là vi phạm, không đánh giá lại 146 việc đã đóng. Việc còn mở (39) khi chuyển Hoàn thành phải theo định nghĩa mới.

**Đề xuất:** **A** cho việc tạo mới từ ngày phát hành v3 (đúng 1400, Storage trên gói Pro đủ dung lượng), **B** làm bước đệm một giai đoạn nếu chưa kịp làm Storage — ghi rõ trong lộ trình là bước đệm, không phải đích.

**Quyết định (16/9):** ☑ **B** — **số hiệu + ngày + cấp nhận** là minh chứng hợp lệ; tệp **tuỳ chọn**, **không dùng Supabase Storage** (chưa có kinh phí gói Pro). Tệp đính kèm là **việc chờ điều kiện kinh phí**, không phải bước đệm có hạn; khi có kinh phí mới mở lại A. Hệ quả: GĐ15B rút còn nộp minh chứng có cấu trúc, bỏ migration policy Storage, NF-12 chuyển thành "khi có tệp".

### CH-7. Cấp có thẩm quyền "tiếp theo" ghi ở đâu, và "Cấp nào cần quyết định" (CN-5.2 mục 4) lấy từ đâu?

**Bối cảnh.** Hai khái niệm khác nhau: (a) cấp nhận sản phẩm (để minh chứng hợp lệ — CN-3.2); (b) cấp có thẩm quyền gỡ vướng khi việc nghẽn (dashboard ngoại lệ). Excel không có cả hai. Luồng tasks cũ có cột `authority_level` (cấp có thẩm quyền) chưa dùng.

**Đề xuất:** hai trường riêng, đều **danh mục**: Thường trực Tỉnh ủy / Ban Thường vụ / Chánh Văn phòng / Phó Chánh Văn phòng / Trưởng phòng / Đơn vị trình. (a) bắt buộc khi tạo mới, mặc định = cấp ngay trên Owner; (b) **để mở** khi tạo, người theo dõi hoặc lãnh đạo điền khi việc chuyển Đỏ (dashboard ngoại lệ hiện "chưa xác định" cho tới khi điền, và đếm số việc Đỏ chưa có cấp quyết định). Dòng cũ: cả hai NULL.

**Quyết định (16/9):** ☑ **đồng ý** — hai danh mục cấp riêng; cấp nhận bắt buộc khi tạo mới, cấp quyết định để mở.

---

## Nhóm C — Deadline và mốc bắt đầu (NT-3, CN-1.1, CN-2)

### CH-8. Bốn loại thời hạn (Có hạn cụ thể / Ký ban hành 10 ngày / Thường xuyên / Chờ quyết định) đối chiếu với "1 Deadline" — và ba trạng thái "Thường xuyên / Chờ điều kiện / Cần điền hạn"

**Bối cảnh (production 15/9).** Có hạn cụ thể 110 (trong đó **65 không có hạn**: 62 đã Hoàn thành từ Excel + 3 đang mở đã gán lý do "phụ thuộc yếu tố bên ngoài"); Ký ban hành 25 (hạn tự tính = ngày ban hành + 10); Thường xuyên 20; Chờ quyết định 30. Hàm `kl_trang_thai` sinh ra ba trạng thái không có deadline: Thường xuyên (16 đang mở), Chờ điều kiện (6), Cần điền hạn (3). 1400 không có khái niệm việc không hạn; CN-1.2 cấm trường định tính.

| Phương án | Nội dung | Hệ quả |
|---|---|---|
| A — Mọi nhiệm vụ **tạo mới** bắt buộc có deadline; ba trạng thái không hạn chỉ tồn tại cho **dữ liệu cũ** và tự hết theo thời gian | "Thường xuyên" → tạo nhiệm vụ theo **kỳ** (mỗi kỳ một deadline, ví dụ báo cáo tháng); "Chờ quyết định" → deadline = **ngày phải có quyết định/điều kiện** (nếu chưa biết, người giao đặt ngày rà soát, tối đa 30 ngày, đến hạn phải gia hạn có lý do); "Cần điền hạn" bị loại bỏ với việc mới. | Đúng 1400. Form tạo mới bỏ chọn loại thời hạn không hạn; giữ enum cho dòng cũ. Việc thường xuyên cũ (20) giữ nguyên, hiển thị nhóm riêng, không vào leo thang. |
| B — Giữ 4 loại cho cả việc mới; chỉ "Có hạn cụ thể" và "Ký ban hành" vào leo thang; hai loại còn lại có **hạn rà soát định kỳ** (30 ngày) để không vô hình | Gần cách phòng Tổng hợp đang làm. | Hai loại việc "ngoài" 1-1-1-1-3 tồn tại lâu dài; dashboard phải luôn có nhóm ngoại lệ. |
| C — Bỏ hẳn loại thời hạn, chỉ còn deadline; dữ liệu cũ không hạn → gán deadline giả | Sạch nhất. | Gán hạn giả cho 65 việc là suy đoán hồi tố — trái nguyên tắc đã chốt ở GĐ8. |

**Đề xuất:** **A**. Ba trạng thái không hạn là **di sản chuyển đổi**, có ngày kết thúc: sau khi mọi việc cũ đóng, chúng biến mất khỏi dashboard. Tham số "ngày rà soát tối đa 30" đặt trong cấu hình.

**Câu phụ 8b — 3 việc đang mở "Cần điền hạn"** (đã có lý do "phụ thuộc yếu tố bên ngoài" chốt 14/9): (i) ép người theo dõi điền hạn (hoặc ngày rà soát) trong 10 ngày làm việc sau phát hành v3; (ii) giữ nguyên tới khi yếu tố bên ngoài rõ, chỉ đếm tuổi. Đề xuất (i).

**Quyết định (16/9):** ☑ **A** — việc mới bắt buộc có deadline; ☑ việc thường xuyên mới **tạo theo kỳ**; 8b: ☑ **(i)** — 3 việc "Cần điền hạn" điền hạn hoặc ngày rà soát trong 10 ngày làm việc sau phát hành v3.

### CH-9. Ngày bắt đầu đếm khi chưa nối V-Office: trường "ngày nhận văn bản", tạm bằng ngày ban hành, sửa dần — ai sửa, sửa đến khi nào, và "Ký ban hành trong 10 ngày" tính từ ngày nào?

**Bối cảnh.** Excel chỉ có *Ngày ban hành*; 1400 cấm dùng ngày ký để đếm (CN-1.1). Lead time (QT-4) và tuổi việc cần mốc bắt đầu. Với loại "Ký ban hành (trong 10 ngày)" hạn hiện = ngày ban hành + 10 (khớp 25/25 dòng).

**Đề xuất:**
- Thêm `ngay_nhan_van_ban` (ngày, sau này là ngày giờ từ log V-Office). Khi nhập từ Excel/nhập tay không có ngày nhận: **tạm = ngày ban hành**, cờ `ngay_nhan_uoc_tinh = true`; dashboard ghi rõ "n việc dùng ngày ban hành thay ngày nhận". Người theo dõi sửa khi biết ngày nhận thật (tra sổ văn bản đến); không đặt hạn chót sửa cho việc đã đóng.
- Với việc tạo mới từ v3: ngày nhận **bắt buộc**, mặc định = hôm nay, không được sau hôm nay, không được trước ngày ban hành.
- "Ký ban hành trong 10 ngày": hạn = **ngày ban hành + 10** (giữ, vì đây là quy định về thời hạn ký ban hành tính từ ngày ban hành kết luận), còn **lead time** tính từ ngày nhận. Hai mốc dùng cho hai việc khác nhau.

**Quyết định (16/9):** ☑ **đồng ý** — `ngay_nhan_van_ban` tạm = ngày ban hành có cờ ước tính; việc mới bắt buộc ngày nhận; "Ký ban hành" hạn = ngày ban hành + 10, lead time từ ngày nhận.

### CH-10. Ngưỡng cảnh báo: Vàng 3 ngày (1400) thay 7 ngày "sắp đến hạn" hiện tại; Đỏ đặc biệt 3 hay 5 ngày; áp ngay cho 8 việc quá hạn cũ?

**Bối cảnh.** `kl_cau_hinh` hiện: sắp đến hạn 7 ngày. 1400: Vàng khi còn 3 ngày; Đỏ đặc biệt khi quá hạn "từ 3–5 ngày". Production có 8 việc quá hạn (4–30 ngày) — nếu áp ngay, toàn bộ 8 lên dashboard Thường trực ngày đầu.

**Đề xuất:** Vàng = **3** ngày; Đỏ đặc biệt = quá hạn **≥ 3 ngày** (lấy cận dưới, để cảnh báo sớm; tham số cấu hình 3–5 do chủ dự án chỉnh); áp cho **mọi việc đang mở kể cả cũ** từ ngày phát hành, vì che đi việc cũ là trái tinh thần 1400 — nhưng dashboard Thường trực chỉ bật (CH-11) sau khi lãnh đạo Văn phòng đã rà 8 việc này một lần.

**Câu phụ 10b — ngưỡng "sắp đến hạn" 7 ngày hiện có** (`nguong_sap_den_han_ngay`, dùng cho ô "Sắp đến hạn" ở tổng quan và danh sách): (i) giữ hai ngưỡng — trạng thái "Sắp đến hạn" vẫn 7 ngày để lọc/xem, mức cảnh báo Vàng 3 ngày để gửi nhắc; (ii) gộp: sắp đến hạn = Vàng = 3 ngày. Đề xuất (i) — bộ số hồi quy 14/9 không đổi và lãnh đạo vẫn nhìn được việc sắp tới sớm hơn.

**Quyết định (16/9):** Vàng ☑ **3** — Đỏ đặc biệt ☑ **3** — Áp cho việc cũ ☑ **có** — 10b: ☑ **(i)** giữ hai ngưỡng (Sắp đến hạn 7 để xem, Vàng 3 để nhắc).

---

## Nhóm D — Thường trực Tỉnh ủy và kênh thông báo (CN-4.3, CN-5)

### CH-11. Ba tài khoản Thường trực Tỉnh ủy có đăng nhập trực tiếp không?

| Phương án | Nội dung | Hệ quả |
|---|---|---|
| A — Có, vai trò mới **A0 (Thường trực)**, chỉ đọc dashboard ngoại lệ + được ghi "ý kiến chỉ đạo" | 3 tài khoản thật; thấy mọi việc Đỏ đặc biệt (và tuỳ chọn mọi việc). | RLS thêm vai trò; seed staging thêm 1 tài khoản giả; đào tạo 3 người dùng cấp cao; rủi ro mật khẩu. |
| B — Không; dashboard "cấp Thường trực" là một **màn hình của Chánh Văn phòng** (và bản xuất PDF/HTML) để trình | Thường trực nhận bản in/PDF hoặc xem qua máy của Văn phòng. | Không thêm vai trò; "đẩy lên dashboard Thường trực" = xuất hiện ở màn hình đó + báo Chánh Văn phòng. Sát thực tế vận hành hiện nay (PDF tuần 34). |
| C — B trước, A khi Thường trực yêu cầu | | Mô hình dữ liệu chuẩn bị sẵn vai trò A0 (không mất gì). |

**Đề xuất:** **C**.

**Quyết định (16/9):** ☑ **A** — vai trò `A0` cho 3 tài khoản Thường trực Tỉnh ủy, **chỉ đọc + ghi ý kiến chỉ đạo**; PR 17B làm theo nhánh A. Tài liệu ghi chức danh, không ghi tên.

### CH-12. "Tự động gửi thông báo" qua kênh nào khi cơ quan chưa có email nội bộ và Zalo/SMS ngoài phạm vi?

**Đề xuất:** giai đoạn v3: thông báo **trong app** (ô chuông + tin nhắn hệ thống trong `direct_messages`, realtime) là kênh chính thức; ghi nhật ký gửi (`thong_bao` bảng riêng, có `da_doc`). Kênh ngoài (Zalo OA/SMS/email) là giai đoạn sau, cần hợp đồng dịch vụ. Thông báo tự động sinh bởi job chạy ngầm trong DB (`pg_cron`, mỗi giờ) — cần bật extension trên gói Pro.

**Quyết định (16/9):** ☑ **đồng ý** — thông báo trong app là kênh chính thức. **Cách chạy ngầm đổi theo KT-4**: workflow cron GitHub Actions gọi RPC bằng service_role (không có `pg_cron`).

---

## Nhóm E — Dữ liệu chuyển đổi (185 việc)

### CH-13. 146 việc Hoàn thành không có ngày hoàn thành gốc: xử lý thế nào?

| Phương án | Nội dung | Hệ quả |
|---|---|---|
| A | Giữ NULL, gắn nhãn "dữ liệu chuyển đổi, không đánh giá đúng/trễ hạn"; mọi chỉ số kết quả (đúng hạn, lead time) chỉ tính trên việc có ngày thật và **ghi mẫu số** ngay trên ô. | Như thiết kế GĐ8; trung thực; 146 việc không bao giờ có lead time. |
| B | Người theo dõi nhập bổ sung **ngày của văn bản minh chứng** cho 68 việc có minh chứng (tách tự động khi nhận dạng được ngày trong chuỗi; xác nhận tay); 78 việc không minh chứng giữ NULL. | Có lead time cho ~68 việc; công sức nhập ước 2–3 giờ. |
| C | Coi ngày hoàn thành = ngày cập nhật cuối. | Suy đoán hồi tố, sai với 149 dòng không có ngày cập nhật gốc. Không đề xuất. |

**Đề xuất:** **A ngay, B tuỳ chọn** (không là điều kiện xong giai đoạn nào).

**Quyết định (16/9):** ☑ **A + B tuỳ chọn** — giữ NULL và không đánh giá; nhập bổ sung ngày văn bản minh chứng cho 68 việc khi tiện, không là điều kiện xong giai đoạn.

### CH-14. Phạm vi "văn bản giao việc": chỉ thông báo/kết luận của Thường trực, Ban Thường vụ hay mọi văn bản đến Văn phòng?

**Bối cảnh.** Chủ dự án chốt: thông báo/kết luận của Thường trực Tỉnh ủy chính là bước "văn bản đến → tạo nhiệm vụ". 185 việc hiện có đều từ kết luận Hội nghị BTV (32 số văn bản, 30 hội nghị). Công văn gốc nói "theo dõi việc thực hiện Nghị quyết Trung ương" và "văn bản đến được nhận".

**Đề xuất:** thực thể **văn bản giao việc** (`van_ban_giao_viec`) tổng quát: loại (Kết luận BTV / Thông báo Thường trực / Nghị quyết TW / Công văn / Khác), số hiệu, ngày ban hành, ngày nhận, cơ quan ban hành, số hội nghị (nullable, chỉ với BTV). Bảng `kl_hoi_nghi` hiện có chuyển thành bảng này. MVP nhập từ hai nguồn: kết luận BTV (như nay) và thông báo Thường trực; loại khác cho phép nhưng không bắt buộc dùng.

**Quyết định (16/9):** ☑ **đồng ý tổng quát** — thực thể `van_ban_giao_viec` tổng quát; MVP nhập từ kết luận BTV và thông báo Thường trực, loại khác cho phép.

### CH-15. Điều kiện "chạy song song 2 kỳ với Google Sheet" và "≥ 9 chuyên viên tự cập nhật" còn giữ không khi mô hình đổi?

**Đề xuất:** giữ nguyên tắc **một kỳ đối chiếu số tổng** với sheet sau khi hợp nhất thực thể (số tổng 185 và bộ trạng thái 146/16/8/6/6/3/0 tại 14/9 phải không đổi: việc đổi tên bảng/hàm và thêm màu cảnh báo không đụng thứ tự quy tắc dẫn xuất; ngưỡng "sắp đến hạn" giữ 7 nếu CH-10b = (i)), rồi tắt sheet; bỏ điều kiện "≥ 9 chuyên viên" thay bằng "mọi việc đang mở đã có Product và ngày nhận (ước tính hay thật) do người theo dõi xác nhận".

**Quyết định (16/9):** ☑ **đồng ý** — một kỳ đối chiếu số tổng sau hợp nhất rồi tắt sheet; bỏ điều kiện "≥ 9 chuyên viên".

### CH-16. Thường trực Tỉnh ủy (A0) có ra "chỉ đạo" trên nhiệm vụ không, hay chỉ ghi ý kiến?

**Bối cảnh:** GĐ18 (`v3.4.0`) cho A0 xem toàn bộ và ghi chỉ đạo loại `Y_KIEN` (bình luận, không tính chờ phản hồi). Thường trực cần một kênh chỉ đạo có hạn phản hồi và có người chịu trách nhiệm trả lời, tách khỏi ý kiến thông thường.

**Quyết định (16/9):** ☑ **có — loại chỉ đạo riêng `CHI_DAO_TT`** (làm ở GĐ19):
- Chỉ A0 gửi; A1/A2 không dùng loại này.
- Người nhận bắt buộc: Chánh Văn phòng + PCVP phụ trách phạm vi của nhiệm vụ (phòng/ngành–lĩnh vực).
- Hạn phản hồi mặc định **2 ngày làm việc** (A0 sửa được khi gửi).
- Hiện ở **đầu Dashboard A1** và đếm vào ô "cấp cần quyết định".
- A1 **phản hồi** hoặc **chuyển thành giao việc/đôn đốc** (chỉ đạo con gắn với chỉ đạo Thường trực); A0 thấy trạng thái phản hồi.
- Quá hạn phản hồi → tin hệ thống cho A1 (Chánh VP + PCVP), **không leo thang thêm**.

---

## Nhóm F — Câu hỏi kỹ thuật có ảnh hưởng nghiệp vụ (chủ dự án chỉ cần phản đối nếu không đồng ý)

| # | Đề xuất | Lý do |
|---|---|---|
| KT-1 | Hợp nhất bằng cách **phát triển `kl_nhiem_vu` thành `nhiem_vu`** (đổi tên, thêm cột) và **bỏ** `tasks`, `task_evidences`, `task_directives` (production 0 dòng, staging chỉ dữ liệu giả). | Bên có dữ liệu, ràng buộc, lịch sử, RLS đã kiểm (113 test RLS, hơn nửa cho KL) là bên KL; luồng cũ rỗng. |
| KT-2 | `direct_messages` giữ làm kênh thông báo và nhắn tin; `kl_chi_dao` thành `chi_dao` dùng chung. | Tránh hai bảng chỉ đạo. |
| KT-3 | Trạng thái nhiệm vụ = **một hàm** `trang_thai(nv, ngay)` mở rộng từ `kl_trang_thai` (thêm màu XANH/VÀNG/ĐỎ/ĐỎ ĐẶC BIỆT, lead time). Frontend không tự tính. | Đã chốt GĐ8, giữ. |
| KT-4 | ~~Cảnh báo tự động chạy bằng `pg_cron` trong Postgres (gói Pro)~~ **Đổi (chủ dự án 16/9):** cảnh báo tự động chạy bằng **workflow cron GitHub Actions** gọi RPC `canh_bao_quet()` bằng service_role (secret repository), vì không có gói Pro nên không có `pg_cron`. Không thêm server. | Ghi rõ trong SPEC mục 6, LO-TRINH 16A, `kien-truc.md`. |
| KT-5 | Tệp minh chứng ở Supabase Storage, bucket `minh-chung`, RLS theo phạm vi nhiệm vụ; không lưu tệp trong repo/Pages. | Duy nhất chỗ lưu tệp trong stack hiện có. |

**Quyết định (16/9):** KT-1, 2, 3, 5 ☑ **không phản đối**; KT-4 ☑ **đổi** như trên.

## Nhóm G — Quyết định khi làm PR-2a (tối ưu DB và phân quyền giao việc, migration 0048–0052)

| # | Câu hỏi | Quyết định | Kiểm bằng |
|---|---|---|---|
| G-1 | Phó Chánh Văn phòng có giao việc cho lãnh đạo Văn phòng (Chánh VP, PCVP khác) được không? | **Không (29/9/2026) — giữ nguyên hành vi DB.** Lãnh đạo Văn phòng thuộc `department` = lãnh đạo, ngoài mọi phòng PCVP phụ trách; Owner hay người theo dõi là lãnh đạo đều bị chặn. Chỉ Chánh VP giao việc cho lãnh đạo Văn phòng. Biểu mẫu Giao việc của PCVP không hiện các lựa chọn này. | RLS `kl-pq-pham-vi-giao` #7 |
| G-2 | PCVP kiêm nhiệm theo ngành–lĩnh vực giao việc thế nào (C3)? | **Giao đúng lĩnh vực kiêm nhiệm (28/9/2026).** Quyền giao theo đúng quy tắc phạm vi xem (phòng, ngành, lĩnh vực): PCVP kiêm nhiệm chỉ giao việc thuộc lĩnh vực mình kiêm nhiệm ở phòng đó; lĩnh vực đã có lãnh đạo khác kiêm nhiệm thì PCVP phụ trách cả phòng **không** giao được. Biểu mẫu chỉ liệt kê tổ hợp được giao (`kl_pham_vi_giao`, cùng hàm `giao_viec` dùng để chặn). | RLS `kl-pq-pham-vi-giao` #1–6; e2e `giao-viec-kiem-nhiem` |
| G-3 | Ai xem được ảnh hồ sơ (Q5)? | **(a) Mọi người đã đăng nhập (28/9/2026); anon bị chặn.** Bucket riêng tư, hiển thị bằng signed URL. | RLS `kl-pq-storage-anh-ho-so`; e2e `ca-nhan-anh` |
| G-4 | Owner/người theo dõi có tự đổi hạn xử lý được không (Q7)? | **Không (28/9/2026).** Chỉ điền hạn khi đang trống (việc "Cần điền hạn"); mọi lần đổi khác đi qua chỉ đạo `GIA_HAN`; `quan_tri_kl` giữ quyền sửa. **Đổi từ v3.29 (22/10/2026, O-4):** chủ trì theo dõi tự điều chỉnh hạn khi việc chưa quá hạn, lý do bắt buộc, có nhật ký (`dieu_chinh_han`, SPEC DL-7); sửa thẳng cột hạn ở Cập nhật vẫn bị chặn. | RLS `kl-pq-q7-khoa-han-xu-ly`, `kl-0123`; e2e `cap-nhat-nhanh-han`, `quyen-v329` |

## Nhóm H — Quyết định khi làm PR-2b (hạn nộp minh chứng, nghiệm thu, migration 0053–0060)

> **Từ v3.17 (0077, yêu cầu của chủ dự án 7/10/2026, mục 4.1): bỏ hẳn hạn nộp minh chứng** — mỗi việc chỉ còn hạn hoàn thành; nộp minh chứng và nghiệm thu đều tính theo hạn đó; trả lại chỉ cần lý do (không còn hạn nộp lại); nhắc `CHAM_NOP_MC`, nhãn cam "Chậm nộp minh chứng", màn sửa hạn nộp không còn. Các dòng H-1, H-3, H-4, H-6, H-8, H-10, H-11 dưới đây là **lịch sử**; H-2, H-5, H-7, H-9, H-12 vẫn hiệu lực (H-2 nay áp cho mọi việc theo 1400; H-6 đổi thành: nộp đúng hạn = ngày nộp lượt được nghiệm thu ≤ hạn hoàn thành).

| # | Câu hỏi | Quyết định | Kiểm bằng |
|---|---|---|---|
| H-1 (Q1) | Việc cũ chưa có hạn nộp minh chứng chuyển đổi thế nào? | **Không còn (29/9/2026)** — production đã reset, 0 nhiệm vụ. Không có phần chuyển đổi. Nhập Excel qua giao diện (2/10/2026): việc còn mở đi qua `giao_viec` (`nguon = app`, có hạn nộp gợi ý); chỉ việc "đã xong ngoài hệ thống" ghi `nguon = excel`, để trống hạn nộp như việc cũ. | RLS `kl-0058-trang-thai-nghiem-thu` |
| H-2 (Q2) | Lãnh đạo xác nhận hợp lệ có đóng việc không? | **Có (a)** — nghiệm thu = đóng trong cùng giao dịch, ngày hoàn thành = ngày văn bản minh chứng. Việc có hạn nộp chỉ đóng khi có minh chứng hợp lệ, ở mọi đường (nút Đóng, Cập nhật nhanh, trigger). | RLS `kl-0028-minh-chung`; e2e `nghiem-thu` |
| H-3 (Q3) | Trả lại khi đã qua hạn hoàn thành? | **(b)** hạn nộp lại ∈ [hôm nay, 2 ngày làm việc sau]; chưa qua hạn: ∈ [hôm nay, H]. Hạn hoàn thành giữ nguyên, vẫn tính Quá hạn. | RLS `kl-0028-minh-chung` |
| H-4 (Q4) | Ai sửa hạn nộp khi không còn người giao? | **Quản trị KL (a)**, bắt buộc lý do, có lịch sử; không suy người giao từ người theo dõi. | RLS `kl-0054-han-nop-minh-chung` |
| H-5 (Q8) | Ai nghiệm thu việc Thường trực giao Chánh VP? | **Thư ký Thường trực**, lịch sử "thay mặt Thường trực — <tên>"; không có thư ký thì quản trị KL. Quyền đọc thêm đúng các việc này. | RLS `kl-0057-nghiem-thu-thu-ky`; e2e `nghiem-thu` |
| H-6 (Q9) | "Nộp minh chứng đúng hạn" nghĩa là gì? | Minh chứng **được nghiệm thu** có ngày nộp (giờ VN) ≤ hạn áp dụng cho lượt nộp đó (hạn gốc hoặc hạn nộp lại liền trước); báo cáo kèm số lần trả lại. | RLS `kl-0058-trang-thai-nghiem-thu` |
| H-7 (Q10) | Danh mục ngày nghỉ khởi tạo? | **Để trống**; quản trị nhập lịch 2026–2027 ở Quản trị › Ngày nghỉ sau phát hành (việc tay trong `TRANG-THAI.md`). | RLS `kl-0053-ngay-lam-viec` |
| H-8 (Mới 1) | "Chậm nộp minh chứng" hiển thị ra sao? | Nhãn riêng **màu cam** (token `--cam` trong `DESIGN-V8.md`), mức Vàng, **không** leo thang Đỏ. | e2e `han-nop-minh-chung` |
| H-9 (Mới 2) | Quá hạn ở bước nghiệm thu tính chậm cho ai? | **Lãnh đạo nghiệm thu** (`nguoi_chiu_cham`); người nộp thấy nhãn trung tính "Đã nộp — chờ nghiệm thu", không bị tính chậm. | e2e `nghiem-thu` |
| H-10 | Việc có hạn hoàn thành đã qua lúc giao? | **Không để trống (30/9)** — hạn nộp bắt buộc trong [hôm nay, 2 ngày làm việc sau], gợi ý mốc cuối; việc vẫn tính Quá hạn. Hạn còn < 1 ngày làm việc: đường "việc gấp có lý do". | RLS `kl-0054-han-nop-minh-chung` |
| H-11 | Hạn nộp bắt buộc với cả service_role? | **Không (30/9)** — chỉ ép với phiên người dùng (nhập liệu, test dựng dữ liệu bằng service_role không bị ép). | RLS `kl-0054-han-nop-minh-chung` |
| H-12 | GIAO_LAI của PCVP theo phạm vi nào? | **Theo phạm vi giao (30/9)** — như `giao_viec`, kể cả kiêm nhiệm; các vai khác giữ nguyên như 0045. | RLS `kl-pq-giao-lai-pham-vi` |
| H-13 | Nhịp nhắc việc? | **Một lần mỗi ngày 07:30 (30/9)** — `canh-bao.yml` giữ lịch; nhắc lặp chỉ vào ngày làm việc. | RLS `kl-0060-nhac-nghiem-thu` |


## Nhóm I — Quyết định 1/10/2026: tiếp thu tính năng phần mềm điều hành của lãnh đạo (PR-3, migration 0062–0067)

| # | Câu hỏi | Quyết định | Kiểm bằng |
|---|---|---|---|
| I-1 | Nhập dữ liệu của phần mềm điều hành? | **Không** — chỉ tiếp thu tính năng; dữ liệu đó là thử nghiệm. | — |
| I-2 | Chất lượng hoàn thành? | 4 mức, **bắt buộc khi nghiệm thu đóng việc**; trả lại không kèm; đường đóng cũ tuỳ chọn, **Owner tự đóng không được chấm** (lãnh đạo / quản trị KL thì được). | RLS `kl-pr3-chat-luong-nguon`; e2e `pr3-hien-thi`, `nghiem-thu` |
| I-3 | Nguồn nhiệm vụ? | 6 mục cố định, **bắt buộc khi giao** (phiên người dùng); mặc định theo loại văn bản ở cả văn bản mới và có sẵn; người giao / quản trị KL đổi được. | RLS `kl-pr3-chat-luong-nguon`; e2e `han-nop-minh-chung` (ma trận), `pr3-giao-that` |
| I-4 | Vướng mắc / đề nghị lãnh đạo quyết định? | Owner, người theo dõi, lãnh đạo A1/A2 trong phạm vi, quản trị KL sửa; xoá trống = đã giải quyết; tin lần đầu tới người giao vai A1/A2 + PCVP phụ trách (không có ⇒ `nguoi_nghiem_thu_chinh`); **không gửi A0** (A0 chỉ đọc và chỉ đạo; việc Thường trực giao ⇒ thư ký theo nhánh dự phòng). Đếm "Cần xử lý ngay" cho A1 và A2. | RLS `kl-pr3-vuong-mac-ra-soat`; e2e `pr3-vuong-mac` |
| I-5 | "Trước hạn"? | Trường mới `tien_do_hoan_thanh`; `ket_qua` giữ nguyên ⇒ số liệu, bộ mốc 14/9 không đổi; chỉ tách ở hiển thị. | RLS `kl-pr3-chat-luong-nguon` (D), `kl-moc-2026-09-14` |
| I-6 | Đơn vị phối hợp? | Chữ tự do ≤ 300, tuỳ chọn; người giao / quản trị KL sửa. | RLS `kl-pr3-chat-luong-nguon` |
| I-7 | Rà soát văn bản? | Số nhiệm vụ dự kiến + cờ đã rà soát toàn văn; "đã nhập" = **tổng thật** (hàm DB, chỉ trả cho văn bản người xem được); quyền sửa như trích yếu. | RLS `kl-pr3-vuong-mac-ra-soat`; e2e `pr3-hien-thi` |
| I-8 | Xuất Excel / In? | .xlsx thật (tự ghi, không thư viện ngoài, nạp động); Nhiệm vụ: danh sách đang lọc; Báo cáo: theo phòng + theo nguồn + Đỏ; tên `vptu-nhiem-vu-<yyyymmdd>.xlsx`, `vptu-bao-cao-<yyyymmdd>.xlsx`; A3 cũng xuất được (RLS giới hạn). | unit `frontend/tests/xlsx.test.mjs`; e2e `pr3-hien-thi` |
| I-9 | Chuyên viên tự ghi nhận việc? | **Không làm** — giữ nguyên tắc chỉ lãnh đạo giao. Hoãn: chu kỳ lặp (sau go-live), xuất lịch .ics. Nhập Excel qua giao diện **đã làm** (giao diện v9 đợt 2, cho quản trị nhiệm vụ / quản trị hệ thống). | — |

## Nhóm J — Quyết định 1/10/2026: sửa vai trò / phòng / chức danh tài khoản (PR-4, migration 0068)

| # | Câu hỏi | Quyết định | Kiểm bằng |
|---|---|---|---|
| J-1 | Ai sửa vai trò / phòng / chức danh tài khoản đã tạo? | Chỉ quản trị hệ thống, lý do bắt buộc, nhật ký cũ → mới từng cột; không tự đổi vai của mình; không sửa tài khoản hệ thống. | RLS `kl-0068-sua-tai-khoan`, e2e `pr4` |
| J-2 | Phòng theo vai? | A0 không phòng; A1 = Lãnh đạo Văn phòng; A2/A3 = phòng chuyên môn trong `dm_don_vi`. Một Trưởng phòng (A2) chưa khoá mỗi phòng. | RLS `kl-0068-sua-tai-khoan` |
| J-3 | Đổi vai Chánh Văn phòng? | **Chặn** — chỉ sửa chức danh (cờ `is_chief` không đổi qua màn hình). | RLS `kl-0068-sua-tai-khoan` |
| J-4 | Rời A1 khi còn phân công phụ trách / kiêm nhiệm hiệu lực? | **Chặn** — kết thúc ở bảng Phân công trước. Cùng tinh thần (0069, sau review): còn là lãnh đạo phụ trách đơn vị ngoài (`dm_don_vi`) cũng chặn — đổi lãnh đạo phụ trách trước. | RLS `kl-0068-sua-tai-khoan` |
| J-5 | Sang A0 khi còn cờ quản trị KL / thư ký Thường trực? | **Chặn** — thu cờ trước. | RLS `kl-0068-sua-tai-khoan` |
| J-6 | ~~Mở~~ **Đã quyết 8/10/2026:** việc đang mở có người theo dõi là Trưởng phòng cũ (lưu cố định lúc giao) — khi người đó đổi vai/phòng, có chuyển sang Trưởng phòng mới không? | **Có, chuyển hàng loạt có lý do** (v3.20 Đợt D, migration 0092 `admin_chuyen_theo_doi`): Quản trị → Tài khoản → "Chuyển việc theo dõi" (quản trị hệ thống hoặc Chánh Văn phòng) — xem trước số việc đang mở, lý do bắt buộc, việc đã hoàn thành giữ nguyên, lịch sử từng việc + tin cho người nhận. SPEC QT-8. | Chủ dự án duyệt kế hoạch Đợt D (8/10/2026) |

## Nhóm K — Quyết định 19/10/2026: phân loại nhiệm vụ cho Tổng quan khối 2–3 (v3.26, migration 0116)

Chủ dự án (19/10/2026): khối 2 "Thực hiện các mục tiêu then chốt", khối 3 "Thực hiện theo lĩnh vực trọng tâm" phải hiển thị đúng; khung Giao việc nhắc người giao điền; nhiệm vụ không thuộc lĩnh vực nào thì chọn "Không thuộc". Duyệt kế hoạch cùng ngày.

| # | Câu hỏi | Quyết định | Kiểm bằng |
|---|---|---|---|
| K-1 | Ghi "không thuộc" thế nào? | Mục **cố định** của danh mục (không thêm cột): ngành "Không thuộc ngành, lĩnh vực nào" (lĩnh vực `LV99_KHONG_THUOC`, khối "Không thuộc lĩnh vực trọng tâm"), mục tiêu "Không thuộc mục tiêu then chốt". Khoá sửa, xoá, gộp, kiêm nhiệm, quy tắc; mục tiêu "Không thuộc" không chọn cùng mục khác. | RLS `kl-0116` (A4, B2) |
| K-2 | Bắt buộc với ai, loại văn bản nào? | Biểu mẫu Giao việc: **mọi loại văn bản, mọi vai trừ Thường trực** — ngành + lĩnh vực (hoặc "Không thuộc") và mục tiêu then chốt (hoặc "Không thuộc"). Kết luận BTV / Thông báo Thường trực giữ quy tắc 1400: chỉ ngành, lĩnh vực cụ thể (DB chặn "Không thuộc" ở mọi đường ghi). | RLS `kl-0116` (A3); e2e `phan-loai` |
| K-3 | Việc tạo ngoài biểu mẫu? | Không chặn (nhập Excel, API, Thường trực giao) — hiện "Chưa phân loại — cần rà soát" ở Tổng quan, màn Rà soát. | unit `phan-loai` |
| K-4 | Sửa phân loại việc đã hoàn thành? | **Được, chỉ qua màn Rà soát (nhập tệp)**: chỉ ngành, lĩnh vực, mục tiêu; người được sửa như gắn mục tiêu (người giao, người nhập việc, lãnh đạo phụ trách, toàn quyền); bắt buộc lý do, ghi diễn biến, **không gửi tin**; cảnh báo khi đổi lãnh đạo kiêm nhiệm phụ trách. | RLS `kl-0116` (B3–B5) |
| K-5 | Trợ lý AI và bộ tự học với "Không thuộc"? | Bỏ qua mục "Không thuộc" (cách chọn và chi phí AI giữ nguyên); AI không đề xuất mục tiêu nào thì giao diện tích sẵn "Không thuộc" để người giao kiểm tra. | RLS `kl-0116` (B1); unit `phan-loai` |
| K-6 | Dữ liệu production đã có? | Claude phân loại từ tệp "Xuất theo mẫu nhập" chủ dự án gửi (không đọc / ghi production); hai lượt độc lập, chỗ khác nhau xem lại, "Cần xem lại" để chủ dự án quyết; chủ dự án nhập bằng màn Rà soát sau khi v3.26.0 lên production; tệp dữ liệu thật không vào repo. | `docs/GO-LIVE-V3.26.md` |

## Nhóm L — Quyết định 20/10/2026: chuẩn hoá nhập liệu theo bảng Phụ lục, tạm ẩn mục tiêu then chốt (v3.27, migration 0117–0118)

Chủ dự án (20/10/2026): danh sách chờ hoàn thiện báo sai "thiếu đơn vị chủ trì"; dòng tóm tắt khi giao dễ hiểu nhầm; bỏ mục tiêu then chốt (chưa đủ dữ liệu), tối thiểu việc phải điền; chuẩn hoá tệp Excel nhập liệu theo tệp "TUCB XX — kết quả thực hiện KL BTVTU" (đủ cột B–M thì nhập ngay); bảng đề xuất của trợ lý AI sửa được, bỏ từng nhiệm vụ, có sẵn ô Chịu trách nhiệm / Sản phẩm đầu ra / Hạn hoàn thành; Giao việc theo cột của hai tệp; Tổng quan hiển thị tối đa, chính xác theo dữ liệu đang có; đưa hai tệp lên production, giữ 9 dòng chờ hoàn thiện của lô LO-0003. Duyệt kế hoạch cùng ngày.

| # | Câu hỏi | Quyết định | Kiểm bằng |
|---|---|---|---|
| L-1 | Mục tiêu then chốt? | **Tạm ẩn** ở mọi màn người dùng bằng một cờ trong mã (`HIEN_MUC_TIEU`); dữ liệu đã gắn và danh mục quản trị giữ nguyên, bật lại được khi đủ dữ liệu. Khối 2 của Tổng quan thay bằng "Theo chủ trì theo dõi". Trợ lý AI thôi nhận danh mục mục tiêu. | unit `tro-ly-ai`, `phan-loai`; e2e `tong-quan-lanh-dao` |
| L-2 | Mẫu nhập chuẩn? | Đúng các cột A–O của bảng Phụ lục; điền đủ B–M là nhập ngay. Ô hệ thống cần mà bảng không có điền theo **quy tắc cố định** (không AI), xem trước ghi rõ: đơn vị theo phòng của cán bộ chủ trì, sản phẩm theo từ khoá nội dung (mặc định Báo cáo), lĩnh vực theo ngành + lĩnh vực chi tiết + nội dung, hạn việc đang làm còn trống = 1 tháng kể từ ngày nhập. | unit `nhap-excel-v327`; e2e `nhap-excel` |
| L-3 | Cột "Cơ quan/đơn vị trình" có "1. Văn phòng Tỉnh ủy"? | **Có** — cơ quan trình nhận Văn phòng Tỉnh ủy (các phòng trong Văn phòng vẫn không). | RLS `kl-0117` (A2) |
| L-4 | Hạn còn trống trong hai tệp? | Việc đang làm của tệp Thường trực: **20/11/2026**. Việc đã hoàn thành: ngày ban hành + 1 tháng (Ký ban hành: + 10 ngày) — chỉ để đủ hồ sơ, không đổi trạng thái. Hạn ghi trước ngày ban hành coi như trống. | Phần 2 `docs/GO-LIVE-V3.27.md` |
| L-5 | Văn bản 06-TB/TU? | Là **Thông báo của Thường trực**: đổi loại văn bản; 3 việc đã có giữ mã, chủ trì theo tệp Thường trực; nhập thêm các việc còn lại của văn bản. | RLS `kl-0117` (B3–B4) |
| L-6 | Tự điền ô trống khi chuyển đổi? | **Chỉ cho hai tệp chủ dự án gửi** (giai đoạn chuyển đổi): Claude đọc nội dung từng việc để điền ô trống, kể cả "Kết quả thực hiện / Minh chứng" (mở đầu "[Tự điền]", không đặt ra số hiệu / ngày văn bản; chỉ việc đã hoàn thành); ô có giá trị giữ nguyên; tệp xem trước (ô tự điền tô màu) gửi chủ dự án duyệt trước khi ghi; ghi bằng tài khoản toàn quyền (`bo_sung_chuyen_doi`, Nhập từ Excel), mỗi việc có diễn biến "Bổ sung dữ liệu chuyển đổi". Nhập liệu thường ngày không tự điền bằng AI. | RLS `kl-0117` (B1–B4) |

## Nhóm M — Quyết định 21/10/2026: theo dõi giải ngân vốn đầu tư công trên Tổng quan (v3.28, migration 0119)

Chủ dự án (21/10/2026): "Trong bảng điều hành dashboard tôi muốn theo dõi từng nhiệm vụ theo tiến độ giải ngân vốn của tỉnh Cao Bằng" — lãnh đạo nhìn tổng thể
trên Tổng quan trước, rồi từng nhiệm vụ; giao Claude đề xuất phương pháp tổng hợp sát và chính xác nhất. Duyệt kế hoạch cùng ngày.

| # | Câu hỏi | Quyết định | Kiểm bằng |
|---|---|---|---|
| M-1 | Số liệu lấy từ đâu? | **Cán bộ theo dõi nhập tay** từ **báo cáo định kỳ chính thức** của UBND tỉnh / Sở Tài chính (không lấy số báo chí — cùng tháng 7/2026 báo chí có 24% và 32,52% vì khác mẫu số, khác ước tính / thực hiện). Mỗi kỳ ghi văn bản căn cứ, ngày số liệu, ước tính hay thực hiện; nhập bù được kỳ cũ. Không dùng AI. | RLS `kl-0119` (2) |
| M-2 | Tổng thể gồm gì? | Số tổng toàn tỉnh, chia theo nguồn vốn, theo chủ đầu tư / đơn vị, biểu đồ % qua các kỳ. Mẫu số cố định: kế hoạch vốn năm theo báo cáo của tỉnh. | unit `giai-ngan`; e2e `giai-ngan` |
| M-3 | Nhiệm vụ gắn với số liệu thế nào? | Mỗi nhiệm vụ gắn **toàn tỉnh** (việc "Số liệu toàn tỉnh", mỗi năm một việc) hoặc **một nguồn vốn / một chủ đầu tư**; số của nhiệm vụ lấy từ kỳ mới nhất có đối tượng đó — nhập một lần, mọi nơi cùng số, **không cộng dồn** từ nhiệm vụ. | unit `giai-ngan` |
| M-4 | Mục tiêu và báo chậm? | **Mục tiêu riêng từng nhiệm vụ** (mặc định 100% kế hoạch vốn trước 31/12); so với **tiến độ đều** tại ngày số liệu: đúng tiến độ (thiếu ≤ 10 điểm %), chậm (10–20), chậm nhiều (> 20 hoặc tới mốc chưa đạt). Chữ khác "Vàng / Đỏ" của cảnh báo hạn. | unit `giai-ngan` |
| M-5 | Ai nhập, ai xem? | Chọn việc toàn tỉnh: lãnh đạo Văn phòng (gồm toàn quyền). Nhập / xoá kỳ: lãnh đạo Văn phòng, chủ trì / người theo dõi việc toàn tỉnh. Gắn việc với nguồn vốn / chủ đầu tư: như ghi vướng mắc; đổi mục tiêu: lãnh đạo trong phạm vi hoặc người giao. Việc đã gắn — đổi đối tượng / năm, bỏ theo dõi: lãnh đạo trong phạm vi hoặc người giao; người tự gắn mà mục tiêu còn mặc định được tự sửa / bỏ (0120 — để chủ trì không gỡ việc lãnh đạo gắn hoặc hạ mục tiêu bằng cách bỏ rồi gắn lại). **0121 (Claude làm rõ theo mục đích "người thực hiện không tự hạ mục tiêu"; chủ dự án đồng ý 21/10/2026):** người chủ trì không được coi là lãnh đạo / người giao của chính việc mình — chuyên viên tự giao việc cho mình, Trưởng phòng chủ trì việc của mình không tự đặt / hạ mục tiêu, không bỏ việc cấp trên gắn; mục tiêu do lãnh đạo cấp trên trong phạm vi đặt. **0122:** việc giao cho phòng (chưa giao cán bộ — kiểu Thường trực / Phó Chánh VP giao phòng) thì Trưởng phòng của phòng đó là chủ trì, như trên; Chánh Văn phòng (và tài khoản toàn quyền) là cấp cao nhất nên vẫn đặt mục tiêu cho việc mình chủ trì. Xem số liệu kỳ: mọi tài khoản; việc toàn tỉnh: mọi người; việc gắn khác: theo phạm vi. | RLS `kl-0119` |
| M-6 | Khi nào nhắc "số liệu cũ"? | Kế hoạch duyệt ghi 30 ngày; khi làm Claude **đổi thành 45 ngày** vì báo cáo tháng thường có sau 5–10 ngày (30 ngày sẽ nhắc sai mỗi tháng gần một tuần) — **chủ dự án đồng ý 21/10/2026**; nhắc tách khỏi mức chậm; chỉ nhắc khi năm kế hoạch vốn còn nhập được (chưa qua 31/1 năm sau) và chưa tới mốc. | unit `giai-ngan` |

## Nhóm N — Quyết định 22/10/2026: tên ô nhiệm vụ theo cột bảng Phụ lục (v3.28.1, chỉ giao diện)

Chủ dự án (22/10/2026) chỉ ra màn Giao việc ghi "Chủ trì theo dõi", "Cơ quan/đơn vị trình" còn ngăn chi tiết màn Nhiệm vụ ghi "Chủ trì", "Theo dõi",
"Cơ quan trình" — dễ hiểu nhầm ("Theo dõi" là ô Người theo dõi, khác hẳn chủ trì). Quyết định: "Phải theo đúng như các cột ở file excel. Chủ trì theo dõi,
ngành/lĩnh vực, Cơ quan/đơn vị trình,... Phải giống như các cột trong file excel để thuận tiện sử dụng." Duyệt kế hoạch cùng ngày.

| # | Câu hỏi | Quyết định | Kiểm bằng |
|---|---|---|---|
| N-1 | Tên ô trên các màn hình? | **Đúng tên cột bảng Phụ lục** (mẫu nhập chuẩn): Chủ trì theo dõi, Ngành/lĩnh vực, Cơ quan/đơn vị trình, Nội dung kết luận / Văn bản trình, Hạn xử lý, Mã nhiệm vụ, Số TB/KL… ở mọi màn hình, Xuất Excel, Diễn biến (DESIGN mục 12). | unit `ten-o-phu-luc` |
| N-2 | Ô không có trong bảng Phụ lục? | Theo tên ở màn Giao việc: Người theo dõi (thay "Theo dõi"), Sản phẩm đầu ra, Nguồn nhiệm vụ, Đơn vị phối hợp, Cấp nhận sản phẩm (cả trong hộp nộp minh chứng). | unit `ten-o-phu-luc` |
| N-3 | Chỗ nào giữ nguyên? | Nghĩa khác cột Excel: "Trạng thái" (tính theo hạn), "Số hiệu" văn bản ở Giao việc (mọi loại văn bản), cột "Nhiệm vụ" của bảng, các ô riêng của minh chứng (số hiệu, ngày, trích yếu, mô tả kết quả), màn và tệp rà soát phân loại (tệp đọc lại theo tiêu đề cũ), chữ "Theo dõi" ở nhóm menu và hộp "Theo dõi giải ngân". Nhập Excel vẫn nhận tiêu đề cũ (mẫu 29 cột). Thông báo lỗi do cơ sở dữ liệu trả về còn chữ "Owner" — cần migration, để sau. | unit `ten-o-phu-luc` (mẫu cũ) |

**Thay thế một phần (23/10/2026, nhóm Q — Q-1):** ô "Người theo dõi" nêu ở N-2 đã bỏ khỏi giao diện; chỉ còn "Chủ trì theo dõi".

## Nhóm O — Quyết định 22/10/2026: bỏ ô Lĩnh vực, ghi rõ mức cảnh báo, Báo cáo theo phòng / chuyên viên, đường dẫn riêng, quyền điều chỉnh hạn và sửa (v3.29)

Chủ dự án (22/10/2026, 10:50) yêu cầu năm việc: (1) khung 2 Nhiệm vụ còn ô Lĩnh vực — "kiểm tra lại cột trong file excel xem có nội dung này không,
nếu không có thì bỏ đi"; (2) chủ trì theo dõi điều chỉnh, gia hạn được thời hạn, có nhật ký; tài khoản quản trị của chủ dự án sửa được mọi thông tin;
thư ký Thường trực nộp minh chứng, gia hạn, đổi chủ trì theo dõi… với mọi nhiệm vụ; (3) Báo cáo theo phòng chuyên môn và theo chuyên viên của mỗi phòng
(Tổng số, quá hạn, sắp đến hạn, đang thực hiện, hoàn thành, trước hạn), bỏ "Không đạt, đạt, đạt tốt, đạt xuất sắc"; (4) mỗi chức năng một đường dẫn
(ví dụ `…/vptu-mvp-task/Tong-quan`), chuyên nghiệp và tăng bảo mật; (5) Tổng quan ghi "13 cảnh báo, 8 nhiệm vụ gần tới hạn, … 5 nhiệm vụ quá hạn" thay
cho "8 vàng, 0 đỏ, 5 đỏ đặc biệt", các thông tin khác cũng tường minh. Trả lời các câu hỏi và duyệt kế hoạch cùng ngày.

| # | Câu hỏi | Quyết định | Kiểm bằng |
|---|---|---|---|
| O-1 | Ô "Lĩnh vực" ở Giao việc? | Bảng Phụ lục chỉ có **Ngành/lĩnh vực** (cột F) và **Lĩnh vực chi tiết** (cột H) → **bỏ ô Lĩnh vực** ở mọi màn hình; lĩnh vực trong danh mục (dùng cho kiêm nhiệm, khối lĩnh vực) hệ thống tự xác định trong phạm vi được giao (SPEC GV-27). Giữ ở Quản trị: Kiêm nhiệm lĩnh vực, Danh mục lĩnh vực. | unit `nhap-excel-v327`, `phan-loai`; e2e `giao-viec-kiem-nhiem`, `pr3-giao-that`, `hanh-trinh-5-loai-van-ban` |
| O-2 | Ghi mức cảnh báo thế nào? | **Ghi đúng quy tắc**: "sắp đến hạn (còn ≤ 3 ngày)", "quá hạn dưới 3 ngày", "quá hạn từ 3 ngày trở lên"; ở **mọi màn hình**, giữ màu; chú giải vẫn ghi tên mức Vàng / Đỏ / Đỏ đặc biệt theo Công văn 1400 (DESIGN mục 13). Nhóm xem "Sắp đến hạn" 7 ngày (CH-10b) ghi kèm "(còn ≤ 7 ngày)" để khỏi lẫn. | unit `muc-canh-bao`, `tong-quan-lanh-dao`; e2e `tong-quan`, `cv-xem-phong` |
| O-3 | Cột "Sắp đến hạn" ở Báo cáo? | **Như Tổng quan**: còn ≤ 3 ngày (mức Vàng); Tổng = Quá hạn + Sắp đến hạn + Đang thực hiện + Hoàn thành; Trước hạn thuộc Hoàn thành; bỏ 4 cột chất lượng ở màn và tệp Excel của Báo cáo (SPEC DB-12). | unit `bao-cao`; e2e `bao-cao-phong`, `pr3-hien-thi` |
| O-4 | Chủ trì theo dõi điều chỉnh hạn? | **Tự điều chỉnh, bắt buộc ghi lý do**, mỗi lần lưu nhật ký, báo người giao và lãnh đạo phụ trách; **chỉ khi việc chưa quá hạn** (đã quá hạn: lãnh đạo, thư ký Thường trực hoặc tài khoản quản trị gia hạn); áp dụng **mọi loại văn bản**, kể cả Kết luận BTV, Thông báo Thường trực. Cách làm: hạn mới không trước hôm nay (tài khoản quản trị được đính chính hạn đã qua). | RLS `kl-0123`; e2e `quyen-v329`, `cap-nhat-nhanh-han` (SPEC DL-7) |
| O-5 | Thư ký Thường trực làm gì với mọi nhiệm vụ? | Nộp minh chứng, gia hạn, đổi chủ trì theo dõi, **cập nhật tiến độ / kết quả, ghi vướng mắc, sửa thông tin giao** — với **mọi** nhiệm vụ; không thêm quyền chỉ đạo, xác nhận minh chứng, đóng việc (thư ký không ghi thẳng "Hoàn thành" — việc hoàn thành khi nộp minh chứng). | RLS `kl-0124`, `kl-0047`, `kl-0057`, `kl-pq-ghi-truc-tiep`, `kl-pq-tuong-duong-pham-vi`; e2e `quyen-v329`, `thu-ky-tt` (SPEC QT-12) |
| O-6 | Tài khoản quản trị (toàn quyền) sửa được gì? | **Mọi ô của nhiệm vụ** (kể cả việc đã hoàn thành), **thông tin văn bản giao**, **minh chứng đã nộp** (sửa / gỡ), **mở lại việc đã hoàn thành**; mọi thay đổi ghi nhật ký. Cách làm: mở lại thì minh chứng đang hợp lệ chuyển "Bị trả lại" (giữ để xem), việc hoàn thành lại khi nộp minh chứng mới; sửa văn bản giao không gửi tin (nhật ký ở từng việc). | RLS `kl-0125`, `kl-0126`; e2e `quyen-v329` (SPEC QT-13) |
| O-7 | Đường dẫn riêng từng chức năng? | Mỗi mục menu một đường dẫn (`/Tong-quan`, `/Giao-viec`, `/Bao-cao`…); chỉ mở được chức năng thuộc vai của người đăng nhập; kèm chính sách nội dung (CSP), chống nhúng khung, không gửi đường dẫn ra trang ngoài. Đường dẫn không chứa dữ liệu nhiệm vụ. **Bổ sung 22/10/2026 (16:54):** chưa đăng nhập thì thanh địa chỉ ghi `/Dang-nhap` (đăng nhập xong vào đúng chức năng đã mở). **Bổ sung 22/10/2026 (17:02, duyệt 17:20):** mở chi tiết một nhiệm vụ thì đường dẫn dẫn tới đúng việc — `…/<chức năng>/NV-…` (thay ý "không chứa dữ liệu nhiệm vụ": chỉ có mã việc, không nội dung, tên người, tên đăng nhập); mở bằng đường dẫn vẫn qua đăng nhập và RLS, việc không có / ngoài phạm vi báo chung một câu; không sinh tệp riêng cho từng việc trên trang công khai. | e2e `duong-dan` (PR 2, bổ sung) |
| O-8 | Chuông của người thao tác hiện cả tin mình gửi người khác? | **Sửa luôn trong v3.29** (chủ dự án chọn 22/10/2026 tối, sau kiểm tay staging): chuông chỉ đọc tin hệ thống gửi **tới** mình, số chưa đọc chỉ tính tin mình nhận; hội thoại của từng việc vẫn hai chiều. Lỗi có từ trước (tin hệ thống mỗi người nhận một dòng, người gửi là người thao tác; RLS cho đọc cả tin mình gửi). | e2e `quyen-v329`, `tu-choi-ba-phia`, `dieu-hanh` |
| O-9 | Trước phát hành: cờ thư ký Thường trực và kiêm nhiệm lĩnh vực trên production? | Claude đọc production bằng `qt_vptu` (chỉ đọc, 22/10/2026 21:22): **7 tài khoản** có cờ thư ký Thường trực — chủ dự án **giữ cả 7** (từ v3.29 cờ này ghi được trên mọi việc chưa hoàn thành). Kiêm nhiệm: đúng một trường hợp một ngành có lĩnh vực do các lãnh đạo khác nhau phụ trách trong cùng phòng (ngành 4 ở Phòng Tổng hợp: một Phó Chánh VP kiêm nhiệm 2/3 lĩnh vực, lĩnh vực còn lại thuộc lãnh đạo phụ trách cả phòng) — chủ dự án chọn **phát hành như hiện tại**, theo dõi sau phát hành; lĩnh vực tự chọn sai thì ghi ô "Lĩnh vực chi tiết" đúng tên lĩnh vực để hệ thống chọn lại. Tên cán bộ không ghi ở kho (dữ liệu thật). | — |


## Nhóm P — Quyết định 23/10/2026: Báo cáo theo kỳ, bỏ các dòng "Cách tính" (v3.30, chỉ giao diện)

Chủ dự án (23/10/2026, 08:09): "Ở Menu "Báo cáo" thêm chức năng cho xem báo cáo theo từ ngày đến ngày,... Bỏ các dòng "Các tính...." ở mọi chỗ
cho đỡ rối mắt." Trả lời hai câu hỏi và duyệt kế hoạch cùng ngày.

| # | Câu hỏi | Quyết định | Kiểm bằng |
|---|---|---|---|
| P-1 | Báo cáo theo kỳ tính số thế nào? | **Như Tổng quan**: hoàn thành = hoàn thành trong khoảng ngày (chưa ghi ngày hoàn thành thì tính theo ngày giao); quá hạn, sắp đến hạn, đang thực hiện = việc chưa hoàn thành, tính tới hôm nay — cùng kỳ, cùng phạm vi thì số Báo cáo khớp Tổng quan (Báo cáo luôn theo phạm vi phụ trách của người xem; khi cấu hình xem toàn bộ bật, Tổng quan của Phó Chánh VP mặc định "Toàn Văn phòng" — chọn "Phạm vi của tôi" để so). Áp cho dải số, bốn bảng, danh sách khi bấm, bản in, tệp Excel (thêm sheet "Kỳ báo cáo"; tên tệp `vptu-bao-cao-<ngày xuất>_<từ>-<đến>.xlsx` thay tên ở I-8); "Việc cần lãnh đạo quyết định" giữ việc đang mở (SPEC DB-12). | unit `bao-cao`; e2e `bao-cao-phong` |
| P-2 | Kỳ mặc định khi mở Báo cáo? | **Năm hiện tại** (như Tổng quan); nút nhanh Tháng · Quý · Năm · Nhiệm kỳ 2025–2030; hai ô Từ ngày – Đến ngày (trống một đầu: từ đầu dữ liệu / đến hôm nay; ngược thì đổi chỗ); kỳ giữ trong phiên. | e2e `bao-cao-phong` |
| P-3 | Bỏ những dòng nào? | Ba dòng "Cách tính" trên màn hình: dưới dải đầu Tổng quan, trong khối Giải ngân vốn, dưới dải số Báo cáo. Cách tính ghi ở Hướng dẫn sử dụng (mục 5.1, 5.7). Giữ các dòng gợi ý ngắn khác (ví dụ "Bấm tên loại để lọc…"). | e2e `cv-xem-phong`, `bao-cao-phong` |

## Nhóm Q — Quyết định 23/10/2026: chỉ còn "Chủ trì theo dõi" — bỏ vai "Người theo dõi" (v3.31, migration 0128–0129)

Chủ dự án (23/10/2026, 14:25, kèm hình ngăn chi tiết ghi lặp "Chủ trì theo dõi: Trần Thị Hiền (Phòng Tổng hợp)" và "Người theo dõi: Trần Thị
Hiền"): "Tại sao vẫn còn chủ trì theo dõi và người theo dõi → Hiển thị thống nhất 1 kiểu thôi không để như hiện tại." Trả lời câu hỏi: "Bỏ đi → Chỉ
còn chủ trì theo dõi"; duyệt kế hoạch cùng ngày. Thay CH-2 (phương án A) và N-2 (tên ô "Người theo dõi").

| # | Câu hỏi | Quyết định | Kiểm bằng |
|---|---|---|---|
| Q-1 | Giữ hai vai "Chủ trì theo dõi" và "Người theo dõi"? | **Bỏ "Người theo dõi"** khỏi mọi màn hình, ô nhập, bộ lọc, cột Excel. Cột `nguoi_theo_doi` giữ làm trường nội bộ = người đại diện của chủ trì: cán bộ chủ trì; chủ trì là phòng → Trưởng phòng; "Văn phòng Tỉnh ủy" → Chánh Văn phòng; đơn vị ngoài Văn phòng / phòng chưa có Trưởng phòng → giữ giá trị đang ghi. Trigger ghi trên mọi đường (giao việc, giao lại, đổi chủ trì, nhập Excel, bổ sung dữ liệu). | RLS `kl-0128`; unit `chu-tri` |
| Q-2 | Việc có người theo dõi khác chủ trì (production 23/10: 7 việc, 5 đang mở)? | Căn một lần theo quy tắc Q-1 (lịch sử tự ghi, Diễn biến ẩn dòng này); chủ trì giữ nguyên; lãnh đạo nhận thay (Trưởng phòng / Chánh VP) được ghi "đã nhận" tự động như khi giao (0129). Trước khi phát hành, Claude gửi chủ dự án mã 2 việc đang mở do chuyên viên theo dõi — nếu chuyên viên đó mới là người làm thì "Đổi chủ trì theo dõi" sang chuyên viên. | Migration 0128 (khối căn dữ liệu), 0129 |
| Q-3 | Người giao việc (lãnh đạo, Trưởng phòng, chuyên viên giao thẳng) còn làm gì với việc giao cho người khác? | Không còn là "người theo dõi": không phải xác nhận nhận việc, không nhận cảnh báo mức "sắp đến hạn" của việc đó (cảnh báo quá hạn theo quy tắc hiện nay). Vẫn xem (người nhập), đôn đốc, giao lại, trả lại / đánh giá minh chứng. Chuyên viên giao thẳng cho chuyên viên khác không còn nhận tin hoạt động của việc, trừ khi đã chỉ đạo trên việc đó. Việc chuyên viên giao thẳng cho chuyên viên **phòng khác**: Trưởng phòng / Phó Chánh VP phụ trách phòng của người giao không còn thấy (trước thấy vì người theo dõi là người giao) — đúng quy tắc phạm vi (CLAUDE.md quy tắc 7); người giao vẫn thấy. | e2e `cv-giao-viec`, `nhiem-vu`; RLS `kl-0085` |
| Q-4 | Ai trả lại / đánh giá minh chứng? | Bỏ nhánh "người theo dõi" (`kl_duoc_nghiem_thu`) — chủ trì không tự xem lại việc của mình; vẫn được: người giao việc, lãnh đạo trong phạm vi (gồm Trưởng phòng), quản trị nhiệm vụ. | RLS `kl-0128` |
| Q-5 | Hộp Quản trị "Chuyển việc đang theo dõi"? | Thành **"Chuyển việc đang chủ trì theo dõi"**: chuyển chủ trì các việc đang mở từ cán bộ cũ sang cán bộ mới (đơn vị, cấp nhận theo người mới); việc giao cho phòng / Văn phòng chỉ chuyển khi người nhận đang giữ chức Trưởng phòng / Chánh VP (đổi chức danh ở Tài khoản trước), không thì giữ nguyên và báo mã. | RLS `kl-0128` |
| Q-6 | "Việc tôi theo dõi" của chuyên viên? | Thành **"Việc tôi đã giao"** — việc mình giao hoặc nhập mà người khác chủ trì theo dõi; đường dẫn `/Viec-toi-da-giao` (đường dẫn cũ vẫn mở); bỏ nút quan hệ. "Việc của tôi" bỏ lọc "Mọi vai trò / Chủ trì / Người theo dõi". | Unit `tuyen`, `tong-hop`; e2e `duong-dan`, `cv-giao-viec` |
| Q-7 | Ghi chủ trì thế nào? | **Một kiểu ở mọi nơi**: cán bộ "Họ tên (Phòng …)" (lãnh đạo: "(Văn phòng Tỉnh ủy)"); phòng / Văn phòng: tên đơn vị. Bảng danh sách giữ tên ở dòng trên, phòng ở dòng dưới; Xuất Excel giữ cột "Chủ trì theo dõi" và cột "Phòng" riêng. | Unit `chu-tri` |

**Chưa sửa (đề xuất để sau):** vài câu báo lỗi do cơ sở dữ liệu trả về còn chữ "người theo dõi" (ít gặp — ví dụ khi giao việc thay mặt với dữ liệu sai).

## Nhóm R — Quyết định 26/10/2026: chủ trì theo dõi sửa minh chứng đã nộp (v3.32, migration 0130)

Chủ dự án (26/10/2026, 11:13, kèm hình ngăn chi tiết của một việc đã hoàn thành — minh chứng có số hiệu và tệp kèm): "Hiện tôi muốn thay đổi minh
chứng hoàn thành nhiệm vụ mà tôi chủ trì không thực hiện được → Bổ sung chức năng này. Cho phép chủ trì thực hiện theo dõi nhiệm vụ chỉnh sửa được
minh chứng." Trả lời ba câu hỏi và duyệt kế hoạch cùng ngày. Bổ sung O-6 / QT-13 (d) — trước đây chỉ tài khoản quản trị sửa, gỡ minh chứng.

| # | Câu hỏi | Quyết định | Kiểm bằng |
|---|---|---|---|
| R-1 | Chủ trì được sửa những gì? | **Mọi thông tin và thay tệp**: số hiệu, ngày văn bản, cấp nhận, trích yếu, mô tả kết quả (minh chứng chữ cũ: nội dung); thay hoặc thêm tệp với minh chứng có số hiệu (không bỏ tệp; tệp cũ giữ trong kho). Đổi ngày văn bản của minh chứng đã làm việc hoàn thành → ngày hoàn thành đổi theo. Chủ trì = cán bộ chủ trì theo dõi; việc giao cho phòng / Văn phòng → Trưởng phòng / Chánh Văn phòng (người đại diện, Q-1). Mỗi lần sửa: lý do bắt buộc, lưu bản cũ, ghi Diễn biến, báo người giao việc và lãnh đạo liên quan. | RLS `kl-0130`; e2e `quyen-v329` |
| R-2 | Sửa đến khi nào? | **Bất cứ lúc nào** — kể cả việc đã hoàn thành, đã được lãnh đạo đánh giá chất lượng (đánh giá giữ nguyên; lãnh đạo nhận tin, cần thì đánh giá lại). Riêng minh chứng **đã bị trả lại** không sửa (giữ làm vết của lần trả lại) — chủ trì nộp minh chứng mới. | RLS `kl-0130` |
| R-3 | Chủ trì có gỡ (xoá) minh chứng? | **Không, chỉ sửa.** Gỡ minh chứng vẫn chỉ tài khoản quản trị (QT-13 d). | RLS `kl-0130`, `kl-0126` |

## Nhóm S — Quyết định 27/10/2026: mọi tài khoản theo dõi toàn Văn phòng, chỉ thao tác việc được phân công (v3.33, chỉ giao diện)

Chủ dự án (27/10/2026, 10:53, kèm hình Tổng quan của một Phó Chánh Văn phòng ở "Toàn Văn phòng" và bảng Báo cáo "Theo phòng chuyên môn" chỉ có hai
phòng phụ trách): "Tôi cần mọi tài khoản đều theo dõi được các nhiệm vụ của cả văn phòng → Chỉ có thể thao tác được với các nhiệm vụ được phân công
phụ trách … ở tổng quan nhìn được số liệu nhưng ở báo cáo lại chỉ nhìn được lĩnh vực phụ trách → Chỉnh sửa ngay." Trả lời hai câu hỏi và duyệt kế
hoạch cùng ngày. Áp dụng khi cấu hình `xem_toan_bo = 2` (GV-21, đang bật trên production); quyền ghi không đổi.

| # | Câu hỏi | Quyết định | Kiểm bằng |
|---|---|---|---|
| S-1 | Báo cáo hiển thị theo phạm vi nào? | **Mặc định Toàn Văn phòng** (như Tổng quan), nút **Phạm vi của tôi**; dải số, bảng, danh sách khi bấm, "Việc cần lãnh đạo quyết định", In, Xuất Excel theo phạm vi đang xem (dòng đầu trang, sheet "Kỳ báo cáo" ghi phạm vi). Thay ghi chú "Báo cáo luôn theo phạm vi phụ trách" ở P-1. | e2e `xem-toan-bo` test 5 |
| S-2 | Danh sách Nhiệm vụ? | Mở từ menu là **Toàn Văn phòng** (trước mặc định "Phạm vi của tôi"); "Việc của tôi" của chuyên viên giữ như cũ; lối vào từ màn khác (Cần xử lý, chip lọc, tìm nhanh) giữ bộ lọc truyền sang. | e2e `xem-toan-bo` test 5 |
| S-3 | Màn Cán bộ? | **Toàn Văn phòng** mặc định (Lãnh đạo Văn phòng rồi mọi phòng, mọi cán bộ), nút Phạm vi của tôi; Giao lại / Nhắc chỉ ở việc trong phạm vi phụ trách. | e2e `xem-toan-bo` test 5 |
| S-4 | Báo cáo cho Trưởng phòng, chuyên viên? | **Có**: Trưởng phòng luôn có mục Báo cáo; chuyên viên có khi đã có Tổng quan (bật xem toàn bộ hoặc xem cả phòng). Khi xem toàn bộ, tên mục bỏ "của phòng" / "thuộc quyền": "Nhiệm vụ", "Cán bộ" (chuyên viên: "Toàn bộ nhiệm vụ"). | unit `xem-toan-bo` |

## Nhóm T — Quyết định 30/10/2026: chủ trì theo dõi tự sửa nhiệm vụ mình chủ trì (v3.34, migration 0131)

Chủ dự án (30/10/2026, 15:14): "Chủ trì theo dõi ban đầu sẽ tự thay đổi hạn và chỉnh sửa được hết mọi nội dung nhiệm vụ → Sau khi đổi chủ trì theo
dõi thì cán bộ được chuyển sang làm chủ trì theo dõi lại không chỉnh sửa được các nội dung và trường thông tin trong nhiệm vụ đang chủ trì → Chỉnh sửa
lại ngay." Nguyên nhân: chủ trì ban đầu là người nhập việc (tầng giao) nên sửa ngay được; người nhận chủ trì chỉ "Đề nghị sửa", và chủ trì không tự điều
chỉnh hạn việc đã quá hạn (O-4). Trả lời hai câu hỏi; 15:25 bổ sung: "Việc quá hạn thì chủ trì theo dõi có thể thay đổi được chỉ cần lưu lại lịch sử
thay đổi là được." Duyệt kế hoạch cùng ngày.

| # | Câu hỏi | Quyết định | Kiểm bằng |
|---|---|---|---|
| T-1 | Chủ trì theo dõi sửa thông tin giao thế nào? | **Sửa ngay mọi ô** (13 ô thông tin giao; nguồn / đơn vị phối hợp cả ở hộp Cập nhật) khi việc chưa hoàn thành — mọi chủ trì theo dõi (cả Trưởng phòng / Chánh VP chủ trì việc của phòng / Văn phòng, Phó Chánh VP chủ trì), kể cả người được chuyển sang; lý do bắt buộc, lưu lịch sử, báo người giao việc. Không cần "Đề nghị sửa" nữa. Việc đã hoàn thành: như cũ (tài khoản quản trị). | RLS `kl-0131`; e2e `quyen-v329` test 1 |
| T-2 | Chủ trì điều chỉnh hạn khi việc đã quá hạn? | **Được** — chỉ cần lưu lịch sử thay đổi (thay O-4 phần "chỉ khi chưa quá hạn"); hạn mới không trước hôm nay, lý do bắt buộc, lùi hạn tính lần gia hạn, Diễn biến và tin báo như cũ. | RLS `kl-0131`, `kl-0123`; e2e `quyen-v329` test 1 |

## Nhóm U — Quyết định 13/11/2026: phân hệ Nhiệm vụ quý của Ban Thường vụ (v3.35, migration 0132–0139)

Chủ dự án (13/11/2026, 15:51), kèm Phụ lục 2 (Công văn 888-CV/TU ngày 30/10/2026) và Kế hoạch 193-KH/TU ngày 08/10/2026: "Bổ sung phân hệ mới để theo
dõi việc thực hiện các nhiệm vụ của Ban Thường vụ … tách riêng hoàn toàn … theo từng quý, giai đoạn này làm cho quý 4 trước … đầy đủ các chức năng như
phân hệ cũ nhưng tùy biến … trong tệp docx đã có phân công chủ trì theo dõi (cột Stt, họ tên chữ màu đỏ) → tổng hợp luôn dữ liệu … nhiệm vụ ở rất nhiều
lĩnh vực … cách cập nhật tiến độ không giống nhau." 16:13 bổ sung: "cán bộ chủ trì theo dõi là người cập nhật chính, lãnh đạo chỉ nhìn các chỉ tiêu và
nắm thông tin mà cán bộ chủ trì theo dõi đã cập nhật … khi lãnh đạo nhìn vào nắm được ngay tình hình." Trả lời bốn câu hỏi, duyệt kế hoạch cùng ngày.

| # | Câu hỏi | Quyết định | Kiểm bằng |
|---|---|---|---|
| U-1 | Tách riêng hay dùng chung bảng nhiệm vụ cũ? | **Tách riêng hoàn toàn**: bảng `nvq_*`, menu nhóm "Nhiệm vụ quý BTV", mã `NQ-<số>`, ngăn chi tiết riêng; chỉ dùng chung tài khoản, chuông thông báo, ngưỡng cảnh báo (`kl_cau_hinh`). | RLS `nvq-0132`; e2e `nhiem-vu-quy` |
| U-2 | Làm một đợt hay chia đợt? | **Một đợt đủ cả**: danh mục theo quý (Quý IV/2026 trước), nhập từ Word / Excel, cập nhật tuần (hạn 11h00 thứ Năm), Tổng quan quý, báo cáo Word / Excel, chốt tuần, đánh giá, chốt quý, chuyển quý sau, nhắc tự động. | RLS `nvq-0132` |
| U-3 | Ô chủ trì theo dõi ghi hai người? | **Người đầu chủ trì, người sau phối hợp** (phối hợp cũng cập nhật được); "PHÒNG …" = phòng theo dõi (cán bộ của phòng cùng cập nhật). Tên viết nhầm trong tệp: chọn đúng tài khoản ở bước xem trước khi nhập (chủ dự án xác nhận tên đúng). | unit `nvq-tach` |
| U-4 | Ai xem? | **Mọi cán bộ xem toàn bộ** danh mục quý; cập nhật: chủ trì / phối hợp theo dõi, cán bộ phòng được giao, Trưởng phòng của các đồng chí đó, lãnh đạo Văn phòng, đầu mối tổng hợp (Chánh Văn phòng chỉ định; quản trị hệ thống chỉ định được người khác, không tự chỉ định mình); Thường trực xem, chỉ đạo, không cập nhật. | RLS `nvq-0132`; unit `nvq-tinh` |
| U-5 | Trình bày cho lãnh đạo? | Tổng quan quý: một câu tóm tắt → ô số → **05 chỉ tiêu cơ bản** → tiến độ 6 trục → việc cần lãnh đạo quan tâm (đơn vị, số ngày chậm, sản phẩm còn thiếu, lãnh đạo phụ trách) → kết quả mới trong tuần, đến mốc trong tháng → theo lãnh đạo / đơn vị / chủ trì theo dõi → diễn biến các tuần. Mọi nhiệm vụ hiện **kết quả thực hiện mới nhất** do chủ trì theo dõi ghi, kèm ngày. | e2e `nhiem-vu-quy` |
| U-6 | Cập nhật tiến độ theo loại kết quả? | Mỗi kết quả / sản phẩm một loại, một mốc: **văn bản** (đã ban hành phải có số, ký hiệu hoặc mô tả), **chỉ tiêu** (số thực hiện lũy kế, ngày, nguồn, ước tính), **hoạt động** (ngày tổ chức, kết quả), **định kỳ** (mỗi tháng một mốc), **khác**; "Không có thay đổi trong tuần" một bấm. | RLS `nvq-0132`; e2e `nhiem-vu-quy` |

## Nhóm V — Quyết định 25/11/2026: rà soát toàn diện, kế hoạch Đợt 1–3, kinh phí
Chủ dự án yêu cầu rà soát toàn bộ web app (11:01), vào vai lãnh đạo trên production, đối chiếu dashboard của các hệ thống lớn; 14:41 yêu cầu dự toán kinh phí
và tóm tắt chỉnh sửa; 14:58 duyệt; 15:07 yêu cầu dự toán một phương án tốt nhất, dùng tối thiểu 5 năm, tính cả Claude và dữ liệu tăng hằng năm.

| # | Câu hỏi | Quyết định | Kiểm bằng |
|---|---|---|---|
| V-1 | Đợt 1 giao diện, UI/UX? | **Duyệt**, kèm viết lại DESIGN.md thành một bản hiện hành; làm ngay, ưu tiên UI/UX | Kiểm staging các vai, chủ dự án duyệt trước phát hành |
| V-2 | 275/337 việc hoàn thành chưa có ngày hoàn thành? | **"Tự thêm 30 ngày những việc chưa có ngày hoàn thành."** Cách hiểu: lấy ngày thật từ lịch sử chuyển trạng thái nếu có; còn lại ngày giao + 30 ngày, không quá ngày bổ sung; đánh dấu là ngày bổ sung. Làm (0141, SPEC DL-8): thêm "không quá ngày nhập việc vào hệ thống" (việc nhập đã hoàn thành thì xong trước ngày nhập) và luôn trong khoảng ngày ban hành đến hôm nay (kiểm tra sẵn có của dữ liệu); có xem trước, hoàn tác | Báo số việc, chủ dự án xác nhận trước khi chạy production; RLS `kl-0141` |
| V-3 | Xác thực hai lớp? | **Bỏ** | |
| V-4 | Tailwind? | Theo đề xuất: **đồng bộ cấu hình với token DESIGN.md**, không đổi stack | |
| V-5 | Kiểm tra kiểu TypeScript? | Theo đề xuất: **để sau Đợt 2** | |
| V-6 | Sao lưu mức 1 (không tốn kinh phí)? | **Làm**: hằng ngày, giữ 30 ngày trên GitHub, hằng tuần tải một bản về thiết bị lưu trữ của Văn phòng | PR #194 |
| V-7 | Kinh phí? | **Một phương án tốt nhất, dùng tối thiểu 5 năm**: tên miền .vn mua riêng (không dùng chung tên miền đang thuê), repo riêng tư (GitHub Pro), Supabase Pro máy Medium + PITR 7 ngày, Claude gói Ultra (tối thiểu Max); có dự báo dữ liệu tăng hằng năm, hạn mức dung lượng, I/O. Chờ kinh phí | Bảng Excel 25/11 (ngoài repo) |
| V-8 | Repo phụ thuộc một tài khoản cá nhân? | **Bỏ qua**: chủ dự án là chủ quản sản phẩm | |
| V-9 | Cách đếm năm thẻ tầng 1 của Tổng quan (V-1, chi tiết do Claude đề xuất theo phương án đã duyệt; chủ dự án xem khi kiểm staging) | (1) **Quá hạn chưa hoàn thành** = việc đang mở mức Đỏ + Đỏ đặc biệt (việc đang đính chính không tính). (2) **Cần lãnh đạo cho ý kiến** = việc đang mở có vướng mắc / đề xuất, hoặc quá hạn đã ghi cấp cần quyết định. (3) **Chỉ đạo chờ phản hồi** = số **nhiệm vụ** có ý kiến chỉ đạo của cấp người xem chưa được phản hồi (mọi thời điểm gửi), tách quá hạn / trong hạn phản hồi. (4) **Đang thực hiện trong hạn** = mọi việc đang mở không quá hạn (gồm sắp đến hạn, chưa có hạn, thường xuyên) — (1) + (4) = toàn bộ việc đang thực hiện. (5) **Đã hoàn thành** trong kỳ đang chọn; tỷ lệ đúng hạn chỉ ghi khi ≥ 5 việc xét được và ≥ 70% việc có hạn đã ghi ngày hoàn thành. So với tuần trước theo bản chụp hằng ngày (0140), không tính lại từ dữ liệu hiện tại; câu kết luận không nêu tên cán bộ | Unit `tong-quan-tang`, RLS `kl-0140`, e2e `tong-quan` |
| V-10 | Phân mức thông báo (V-1 "thông báo chia hai mức"; chi tiết do Claude đề xuất theo phương án đã duyệt, chủ dự án xem khi kiểm staging) | **Cần đồng chí xử lý** (đếm trên chuông, có toast, âm chuông) khi tin đòi chính người nhận làm một việc: việc mới giao, giao lại, đổi chủ trì (gửi chủ trì mới), chỉ đạo chờ phản hồi (đôn đốc, gia hạn, yêu cầu minh chứng, kiểm tra số liệu) gửi chủ trì / người theo dõi; chỉ đạo Thường trực gửi người nhận chỉ đạo; phản hồi gửi người đã ra chỉ đạo còn mở, hoặc gửi chủ trì khi việc còn chỉ đạo chờ phản hồi hay người gửi là người ra chỉ đạo chưa đóng (trả lời thêm trong luồng, kể cả "chưa đạt" sau khi chủ trì đã phản hồi); đề nghị từ chối, đề nghị sửa gửi người có quyền duyệt; không đồng ý từ chối (tiếp tục thực hiện); vướng mắc cần lãnh đạo quyết định; nhắc sắp đến hạn, quá hạn, chậm nộp minh chứng, chưa xác nhận nhận việc, Hỏa tốc chưa Đã nhận gửi người phải làm; nhắc nghiệm thu; minh chứng bị trả lại, mở lại việc, gỡ minh chứng làm việc trở lại đang thực hiện; nhập Excel cần xác nhận nhận việc; nhiệm vụ quý: được phân công, nhắc cập nhật tuần, ý kiến chỉ đạo và nhắc mốc gửi người theo dõi, vướng mắc gửi Chánh Văn phòng. **Để biết**: các tin còn lại (nộp minh chứng, hoàn thành, đóng việc, sửa thông tin giao, điều chỉnh hạn, ý kiến, đã nhận chỉ đạo, kết quả duyệt, tin báo kèm cấp trên, bản tin 7h30). Tin có nhãn chưa phân loại: cần xử lý. Tin cũ phân một lần theo dữ liệu lúc áp migration. | migration 0142 |
| V-11 | Giao diện tầng 1 của Tổng quan. Chủ dự án xem bản đầu của v3.36 trên staging (nền phẳng, năm thẻ chữ) ngày 26/11/2026 15:46: "xấu quá, thiếu chuyên nghiệp quá… còn tệ hơn cả production", yêu cầu đề xuất bản tốt hơn; Claude gửi bản mẫu ba phương án (A dải điều hành, B thẻ chỉ số nền sáng, C ô màu đặc) | **Chủ dự án chọn phương án A — "Dải điều hành" (26/11/2026 16:09).** Dải màu nhận diện (đổi theo kiểu giao diện và nền tối, ba lớp núi mờ, không ảnh) mang vòng tỷ lệ hoàn thành đúng hạn và ba số tổng; bốn thẻ việc cần quan tâm; câu kết luận kèm nút "Xem và chỉ đạo"; thanh quá hạn theo phòng, đơn vị; biểu đồ giao mới và hoàn thành 12 tuần (bỏ chấm quá hạn trên biểu đồ — mức tăng, giảm quá hạn ghi ở thẻ); dòng Nhiệm vụ quý có thanh cơ cấu. Cách đếm giữ như V-9; bản in báo cáo nhanh giữ bảng năm chỉ tiêu. Bản mẫu: https://claude.ai/artifact/JtqU8sTPLhzB1X3zxEYjtu (riêng của chủ dự án) | `views/shared/tong-quan/tang-1.js`, `tang-1-khoi.js`, `styles/tong-quan-tang.css`, `in.css`; DESIGN mục 10; e2e `tong-quan`, `v336-giao-dien`, `anh-chup-giao-dien` |
| V-12 | Chuyển động và cách hiển thị của giao diện. Chủ dự án gửi video mẫu (bảng điều hành viết bằng React và framer-motion, 26/11/2026 17:15): "tôi muốn web app cũng có giao diện chuyển động và hiển thị tương tự vậy", "đầy đủ các hiệu ứng chuyển động cho chuyên nghiệp". Claude tách khung hình video, nêu tám nhóm chuyển động và ba mức thay đổi diện mạo (theo video, giữ menu chữ; chỉ thêm chuyển động; làm lại khung như video) | **Chủ dự án chọn "Theo video, giữ menu chữ" (26/11/2026).** Đủ tám nhóm chuyển động bằng CSS và JavaScript thuần, không thêm thư viện (DESIGN mục 7): mở đầu hình tròn, khối hiện lần lượt, tiêu đề hiện từng chữ, số lăn, biểu đồ tự vẽ, chuyển trang, dấu chọn menu trượt, hiện ra / rê chuột / bấm. Diện mạo: quầng màu nhạt sau nội dung, thẻ hơi trong, bóng mềm, tiêu đề có cụm nhấn in nghiêng, đường xu hướng nhỏ cạnh số; **giữ** dải điều hành phương án A (V-11), menu bốn nhóm có chữ, kiểu Trang nghiêm, nền tối. Hiệu ứng chỉ chạy khi vào trang hoặc thao tác; tắt được ở bánh răng ("Hiệu ứng chuyển động"), theo máy đặt giảm chuyển động, không có ở bản in. Làm hai phần: phần 1 khung chung và Tổng quan (CHANGELOG mục 101); phần 2 các màn còn lại (CHANGELOG mục 102). Việc này thay quy định cũ "không hiệu ứng khi tải trang" của DESIGN mục 7 và "không in nghiêng để nhấn" cho riêng tiêu đề trang (mục 3) |
| V-13 | Lượng chữ trên giao diện. Chủ dự án xem bản staging của v3.36 (27/11/2026 09:00): "Vẫn hiển thị quá nhiều chữ vào thông tin chi tiết không cần thiết, tối ưu lại lần nữa cách hiển thị thông tin". Claude đo trên staging (tài khoản demo_cvp, 1366×768): Tổng quan dài gần 12 màn hình, khoảng 2.400 chữ; Cần xử lý hơn 18 màn hình, khoảng 6.000 chữ; Nhiệm vụ hơn 8 màn hình; Báo cáo 19 màn hình. Nguyên nhân: mỗi con số kèm 1 đến 3 dòng giải thích, số lặp lại, bộ lọc và 11 khối phân tích mở sẵn, danh sách hiện hết. Ba phương án kèm bản mẫu: (1) gọn chữ, giữ nguyên bố cục; (2) số trước, chi tiết bấm mới mở; (3) tối giản, phần phân tích tách thành mục riêng | **Chủ dự án chọn phương án 2 (27/11/2026).** Quy tắc ở DESIGN mục 17, SPEC NF-17: mỗi con số một nhãn ngắn, phần tách ở gợi ý khi rê chuột, nhãn đọc màn hình và danh sách mở khi bấm; không câu hướng dẫn thao tác; bộ lọc gập, bấm mới mở, không nhớ theo máy; các khối phân tích gập, bấm mới mở, nhớ theo máy, có "Mở tất cả"; danh sách chỉ hiện các dòng đầu, mỗi dòng tối đa hai dòng chữ; bản in giữ đủ chữ; không đổi cách tính số, không đổi cơ sở dữ liệu. Làm lần lượt: Tổng quan (CHANGELOG mục 104; staging 27/11: 2,5 màn hình, 366 chữ), Cần xử lý (CHANGELOG mục 105; trước khi sửa đo trên staging 18,8 màn hình, 5.983 chữ, 91 thẻ), Nhiệm vụ (CHANGELOG mục 106; trước khi sửa 8,6 màn hình, 2.540 chữ, mỗi dòng 94 đến 117 px), Báo cáo và Cán bộ (CHANGELOG mục 107; trước khi sửa Báo cáo 19,2 màn hình, 4.866 chữ, Cán bộ 479 chữ), Tổng quan nhiệm vụ quý (CHANGELOG mục 108; bản xem thử cục bộ với 96 nhiệm vụ giả: từ 9,9 màn hình, 3.143 chữ xuống 3,5 màn hình, 1.161 chữ), các màn của Trưởng phòng, chuyên viên và Theo văn bản (CHANGELOG mục 109). Staging sau khi sửa Cần xử lý (27/11 11:15): 2,8 màn hình, 1.000 chữ. Các điểm Claude tự quyết trong phạm vi phương án 2, chủ dự án có thể đổi lại: (a) bỏ nhãn mặc định "Thường trực chưa chỉ đạo" trên thẻ, chỉ hiện nhãn khi đã có chỉ đạo; (b) thẻ việc gồm nội dung tối đa hai dòng và một dòng bốn trường bắt buộc của SPEC DB-1 (không rút nội dung còn một dòng vì ở 1366 px một dòng chỉ được khoảng 45 chữ); (c) lựa chọn "Xem tất cả" của danh sách nhớ theo máy như các khối của Tổng quan; (d) màn Nhiệm vụ ở bề rộng 1201 đến 1600 px không còn dòng "nhập lúc, người nhập" dưới nội dung (xem ở gợi ý của ô, ngăn chi tiết, bản in; màn rộng hơn 1600 px vẫn có cột Thời gian nhập); (e) Báo cáo: "Việc cần lãnh đạo quyết định" hiện 5 dòng đầu, "Theo kết luận, văn bản giao việc" hiện 10 dòng đầu, nút "Xem tất cả" ở cuối khối; (g) Cán bộ: dòng số của phòng ghi "N cán bộ, N việc đang mở, N quá hạn", cách tính ở gợi ý. Lỗi có từ trước, sửa kèm vì thuộc yêu cầu "bản in giữ đủ": (f) bản in của Báo cáo không có số trong bốn bảng (số là nút bấm, bản in ẩn mọi nút); nay bản in ghi số, và ở màn hẹp cũng như bản in khổ dọc mỗi số có nhãn ngắn. Tổng quan nhiệm vụ quý: (h) bỏ câu tóm tắt đầu trang vì lặp lại bảy ô số, chỉ giữ "còn N ngày đến hết quý" ở dòng phụ; (i) ba bảng theo lãnh đạo phụ trách, đơn vị, chủ trì theo dõi và biểu đồ diễn biến thành khối gập mặc định, bấm tên khối để mở, nhớ theo máy; (k) "Cần lãnh đạo quan tâm" hiện 5 nhiệm vụ đầu, bỏ giới hạn 15 mục (nút "Xem tất cả" mở tại chỗ, số ở đầu khối mở Danh mục đã lọc); vướng mắc, đề xuất mỗi mục một dòng. Màn của Trưởng phòng, chuyên viên: (l) Phòng tôi: chỉ đạo chờ phản hồi hiện 5 dòng đầu, việc quá hạn 10, việc sắp đến hạn 5; (m) Việc của tôi: dòng "Giao giờ, ngày" dưới nội dung chỉ còn ở bản in (xem ở cột Thời gian giao trên màn rộng và ở ngăn chi tiết), dòng "Sản phẩm đầu ra" còn một dòng. Kiểm bản staging sau sáu phần (27/11 14:00, tài khoản demo_cvp, cỡ chữ lớn là mặc định của lãnh đạo, 1366×768): Nhiệm vụ 5,6 màn hình, 2.096 chữ (50 dòng mỗi trang, mỗi dòng 71 px); Báo cáo 4,2 màn hình, 873 chữ; Cán bộ 2,6 màn hình, 381 chữ; Tổng quan nhiệm vụ quý 2,7 màn hình, 582 chữ (danh mục thử 10 nhiệm vụ); Theo văn bản chưa gọn, 9,6 màn hình, 2.177 chữ. Sửa tiếp sau khi kiểm (CHANGELOG mục 110), các điểm Claude tự quyết, chủ dự án có thể đổi lại: (n) Cán bộ: dòng của một người chia hai cột (tên, chức danh bên trái; thanh tải và dòng số bên phải), dòng số ghi "n sắp đến hạn", số ngày ở ghi chú của màn; đây là lỗi có từ trước (dòng số dài ép cột tên còn một chữ mỗi dòng, điện thoại tràn chữ); (o) Nhiệm vụ: ô số "sắp đến hạn" ghi ngắn, "còn ≤ 7 ngày" ở gợi ý; "Thêm bộ lọc" đang gập đứng cùng hàng các ô lọc; tên chủ trì một dòng; số hiệu văn bản không cắt; (p) Theo văn bản (màn chưa nằm trong sáu phần đã báo): dòng văn bản đang gập còn trích yếu một dòng, người giao tối đa hai dòng, dòng phụ chỉ ghi ngày ban hành ("nhập lên hệ thống" ở gợi ý của ô và bản in), nhãn cảnh báo ghi ngắn như chú giải; mở văn bản ra thì hiện như trước; (q) Báo cáo: danh sách việc dưới hàng đang mở rộng hiện 10 việc đầu, nút "Xem tất cả" ở cuối; (r) Tổng quan nhiệm vụ quý: hai nhãn ô số ghi ngắn ("nhiệm vụ", "chưa báo cáo tuần") để bảy ô đứng một hàng ở cỡ chữ lớn; (s) phím Esc ẩn hộp gợi ý. Đo lại trên staging sau khi sửa (27/11 15:00, cùng điều kiện): Nhiệm vụ 5,4 màn hình, 2.092 chữ; Báo cáo 4,2 màn hình (hàng mở rộng 159 việc còn 761 px); Cán bộ 2,0 màn hình, 373 chữ, mỗi dòng 65 đến 86 px (trước 72 đến 261 px); Tổng quan nhiệm vụ quý 2,6 màn hình; Theo văn bản 5,6 màn hình, 1.789 chữ, mỗi dòng 70 đến 120 px (trước 70 đến 191 px); Tổng quan 2,5 và Cần xử lý 2,8 màn hình không đổi. Điện thoại (30/11, CHANGELOG mục 111; đo trên staging 27/11 ở 375×812: Nhiệm vụ 16,7 màn hình, Theo văn bản 18,3, Báo cáo 10,6), các điểm Claude tự quyết, chủ dự án có thể đổi lại: (t) ở ≤ 600px các ô chọn, "Thêm bộ lọc", chú giải màu, thanh sắp xếp của Nhiệm vụ và Theo văn bản gập sau nút "Lọc, sắp xếp" cạnh ô tìm, số ô lọc đang áp dụng ghi cạnh tên nút; (u) thẻ nhiệm vụ trên điện thoại không ghi nhãn ô và không ghi dòng phụ (phòng của chủ trì, ngày ban hành): còn nội dung, một dòng chủ trì và văn bản giao, một dòng hạn và trạng thái, đủ thông tin ở ngăn chi tiết; (v) thẻ văn bản đang gập trên điện thoại không ghi ngày nhận, người giao, số nhiệm vụ đã nhập / dự kiến (hiện khi mở văn bản); (x) Báo cáo ở màn hẹp không hiện ô số bằng 0, bản in vẫn ghi; (y) ô số của bảng trên điện thoại ghi số trước nhãn cùng một dòng (áp cả Việc của tôi). Kèm sửa lỗi có từ trước: dòng việc trong bảng con của Theo văn bản lệch khỏi hàng tiêu đề 38px. Bản xem thử cục bộ ở 375×812, cỡ chữ lớn: Nhiệm vụ 50 dòng từ 17,1 còn 10,7 màn hình; Theo văn bản 11 văn bản từ 5,9 còn 3,0; Báo cáo từ 10,3 còn 8,7. Đo trên staging sau khi sửa (30/11 09:40, demo_cvp, 375×812, cỡ chữ lớn): Nhiệm vụ 11,0 màn hình (trước 16,7), thẻ 130 đến 210px; Theo văn bản 6,8 (trước 18,3), thẻ 100 đến 160px; Báo cáo 9,4 (trước 10,6); không tràn ngang; ở 1366×768 ba màn không đổi. Việc của tôi trên điện thoại (30/11, CHANGELOG mục 112; staging demo_cv1 ở 375×812: 10,7 màn hình với 26 việc, thẻ 220 đến 340px, việc đầu tiên ở vị trí 1.006px), Claude tự quyết, chủ dự án có thể đổi lại: (z) ô sắp xếp, "Nhóm theo văn bản giao", chú giải gập sau nút "Lọc, sắp xếp"; dòng tóm tắt đầu trang không hiện; thẻ không nhãn ở ô văn bản giao và ô hạn; hai nút "Xác nhận đã nhận việc" và "Từ chối" đứng cùng một hàng (trước xếp dọc, mỗi nút rộng hết thẻ). Đo lại trên staging sau khi sửa (30/11 10:35, demo_cv1, 375×812): 7,7 màn hình, thẻ 170 đến 250px |

## Nhóm W — Quyết định 3/12/2026: chuyên viên giao việc được cho tất cả lãnh đạo (v3.37, migration 0143)

Chủ dự án (3/12/2026, 16:57): "Chỉnh sửa lại cho tôi, cơ chế chuyên viên có thể giao việc được cho tất cả lãnh đạo." Hiện trạng: chuyên viên để trống ô
Thay mặt chỉ chọn được chuyên viên làm chủ trì theo dõi (GV-14); muốn chủ trì là lãnh đạo phải ghi Thay mặt và chỉ chọn được người trong phạm vi của
lãnh đạo được thay mặt. Claude trình kế hoạch kèm ba phương án về quyền của chuyên viên sau khi giao; chủ dự án chọn phương án "Chỉ là người nhập".

| # | Câu hỏi | Quyết định | Kiểm bằng |
|---|---|---|---|
| W-1 | Chuyên viên giao việc cho lãnh đạo thế nào? | **Chọn thẳng lãnh đạo ở ô Chủ trì theo dõi, không cần ghi Thay mặt**: Chánh Văn phòng, các Phó Chánh Văn phòng, Trưởng phòng của mọi phòng. Không gồm Thường trực Tỉnh ủy; giao cho phòng vẫn ghi Thay mặt. Áp dụng cho Giao việc một thẻ, nhiều thẻ, Giao tiếp xuống và hoàn thiện dòng chờ; lô nhập Excel không đổi. Lãnh đạo được báo tin và tính đã nhận ngay. | RLS `kl-0143`, `kl-0085`; unit `giao-thang`; e2e `cv-giao-viec` ca 1, 4 |
| W-2 | Sau khi giao, chuyên viên có quyền gì với việc của lãnh đạo? | **Chỉ là người nhập**: người giao ghi là chính lãnh đạo chủ trì, diễn biến ghi "Nhập bởi" chuyên viên. Chuyên viên xem việc, sửa thông tin giao, xử lý đề nghị sửa, nộp minh chứng thay; **không** đôn đốc, không gia hạn, không điều chỉnh hạn, không trả lại hay đánh giá minh chứng của lãnh đạo. Lãnh đạo chủ trì tự điều chỉnh hạn, tự sửa (T-1, T-2); lãnh đạo trong phạm vi đánh giá như cũ. Hai phương án không chọn: chuyên viên là người giao đầy đủ; chuyên viên là người giao có hạn chế. | RLS `kl-0143` ca 4, 5, 6; unit `quyen-them`; e2e `cv-giao-viec` ca 5 |

## Nhóm X — Quyết định 8/12/2026: xem không cần đăng nhập (liên kết xem v3.38 → cổng thông tin v3.39), tài khoản chỉ xem, xoá tài khoản (migration 0144–0147)

Chủ dự án (8/12/2026, 16:45): "Tôi trang web sẽ thành 1 cổng thông tin điện tử để bất kỳ ai cũng có thể truy cập và theo dõi được các nhiệm vụ khi có
link mà không cần phải đăng nhập. Khi đăng nhập sẽ được chỉnh sửa và cập nhật các nhiệm vụ. Ở tạo tài khoản bổ sung cho tôi tài khoản chỉ có quyền view
(view-only). Thực hiện nhanh nhất có thể, lãnh đạo đang yêu cầu gấp." 16:46: "Bổ sung cả chức năng xóa tài khoản." Claude trình kế hoạch, nêu rõ địa chỉ
trang là công khai nên mở hẳn quyền đọc thì bất kỳ ai trên Internet cũng tải được toàn bộ nội dung và không thu hồi được; đề xuất liên kết có mã riêng.
Chủ dự án chọn "Duyệt, xem rút gọn".

| # | Câu hỏi | Quyết định | Kiểm bằng |
|---|---|---|---|
| X-1 | Người không đăng nhập xem nhiệm vụ bằng cách nào, thấy những gì? | *(Đã thay bằng X-5 từ v3.39 — migration 0147 gỡ liên kết xem.)* **Liên kết xem có mã riêng**, do quản trị hệ thống tạo (nhiều liên kết, có hạn dùng, thu hồi từng liên kết, ghi lượt xem và nhật ký). Phương án **xem rút gọn**: số liệu tổng hợp; danh sách nhiệm vụ chia theo loại văn bản, từng văn bản (lọc, tìm); nội dung nhiệm vụ, văn bản giao, chủ trì theo dõi, đơn vị, hạn xử lý, tình trạng, ngày hoàn thành, số lần gia hạn, cơ quan trình, lĩnh vực. **Không hiện** minh chứng và tệp, ý kiến chỉ đạo, ghi chú, vướng mắc, văn bản triển khai, lịch sử, số điện thoại. Chỉ nhiệm vụ gốc (không việc giao tiếp). Phạm vi của một liên kết: mọi nhiệm vụ, hoặc chỉ nhiệm vụ theo kết luận, thông báo, nghị quyết. Trang có nút Đăng nhập; đăng nhập thì cập nhật như cũ | RLS `xem-0146`; e2e `xem-chi-xem`; kiểm tay staging |
| X-2 | Tài khoản chỉ xem có quyền gì? | **Chọn "Chỉ xem" khi tạo tài khoản.** Xem toàn bộ nhiệm vụ, Tổng quan, Báo cáo, Theo văn bản, Nhiệm vụ quý (kể cả minh chứng, chỉ đạo như cán bộ khi bật xem toàn bộ). **Không** giao việc, cập nhật, nộp minh chứng, chỉ đạo, không tải tệp lên; không nhận nhiệm vụ; không giữ quyền quản trị, thư ký Thường trực. Chặn ghi ở cơ sở dữ liệu. Vẫn đổi được mật khẩu, số điện thoại của chính mình. Ngoại lệ thứ năm của quy tắc 7 (CLAUDE.md) | RLS `tk-0144`; unit `chi-xem`; e2e `xem-chi-xem` |
| X-3 | Xoá tài khoản xử lý dữ liệu cũ thế nào? | **Chưa phát sinh dữ liệu thì xoá hẳn. Đã có nhiệm vụ, lịch sử thì gỡ khỏi danh sách**: không đăng nhập được, không còn trong danh sách cán bộ và ô chọn người, họ tên giữ ở nhiệm vụ và lịch sử cũ (kèm "đã xoá"), tên đăng nhập cũ dùng lại được. **Không xoá**: chính mình; tài khoản hệ thống; tài khoản đang giữ quản trị hệ thống, toàn quyền; tài khoản còn nhiệm vụ chưa hoàn thành đang chủ trì theo dõi hoặc còn theo dõi nhiệm vụ quý của quý đang thực hiện (chuyển việc trước); lãnh đạo còn phân công phụ trách phòng. Lý do bắt buộc, ghi nhật ký hệ thống, không khôi phục được | RLS `tk-0145`; kiểm tay staging (Edge Function) |
| X-4 | Mã của liên kết xem giữ thế nào? (chi tiết do Claude đề xuất theo phương án đã duyệt) | *(Đã thay bằng X-5 từ v3.39.)* Mã 64 ký tự sinh ngẫu nhiên, **chỉ hiện một lần lúc tạo**; cơ sở dữ liệu chỉ lưu băm nên không ai xem lại được, kể cả quản trị. Mã nằm sau dấu `#` của đường liên kết nên không gửi tới máy chủ trang. Mã sai, hết hạn, đã thu hồi báo cùng một câu. Lộ liên kết thì thu hồi và tạo liên kết mới | RLS `xem-0146` |
| X-5 | (Chủ dự án bổ sung 8/12/2026 18:51, sau khi xem bản liên kết có mã) Người không đăng nhập xem theo mô hình nào? | **Cổng thông tin**: mở địa chỉ trang là xem được ngay, giao diện như web hiện tại nhưng không có giao việc, cập nhật, sửa và không có Quản trị; không dùng liên kết riêng có hạn. Muốn sửa thì đăng nhập, đăng nhập xong dùng như cũ. 19:00 chọn **"Xem hết, mở được cả tệp"** (Claude đã nêu: khi cổng mở, ai biết địa chỉ trang cũng xem được nội dung nhiệm vụ, lịch sử, ý kiến chỉ đạo, minh chứng, họ tên cán bộ). Quản trị có nút Mở cổng, Đóng cổng; production mặc định đóng. **Thay X-1 và X-4** (v3.39, migration 0147: gỡ thẻ Liên kết xem, trang `/Xem`). 19:04: **phát hành trước** tài khoản chỉ xem và xoá tài khoản (v3.38.0), cổng thông tin làm sau | RLS `cong-0147`; e2e `cong-thong-tin`; kiểm tay staging (Edge Function) |
| X-6 | Khách của cổng thông tin được và không được gì ở mức cơ sở dữ liệu? (chi tiết do Claude đề xuất theo phương án X-5 đã duyệt; **chủ dự án cần biết**) | Khách dùng một tài khoản chỉ xem dành riêng (`khach-cong-thong-tin`); trình duyệt nhận mã ngắn hạn từ Edge Function `cong-thong-tin`, không có mật khẩu nào trong mã nguồn; không cấp quyền bảng nào cho người chưa đăng nhập. Vì khách là người ngoài nên siết thêm so với tài khoản chỉ xem: **không đọc được tên đăng nhập, số điện thoại, ảnh hồ sơ của cán bộ** (họ tên, chức danh, phòng vẫn hiện vì nằm trên nhiệm vụ); không ghi được cả hồ sơ, tuỳ chọn, nhật ký đăng nhập của tài khoản khách; **không dùng được trợ lý AI** (áp cho mọi tài khoản chỉ xem — tài khoản chỉ xem không nhập việc nên không cần). Đóng cổng: nhiệm vụ, tệp, danh bạ khoá ngay với mã đã cấp; các danh mục dùng chung (ngành, lĩnh vực, ngày nghỉ, ngưỡng, chỉ tiêu, kỳ giải ngân) còn đọc được bằng mã cũ tới khi mã hết hạn (mặc định 1 giờ). **Rủi ro còn lại đã cân nhắc**: khi cổng mở, người ngoài tải được toàn bộ nội dung khách xem được và không thu hồi được phần đã tải; ai cũng gọi được máy chủ dưới tên tài khoản khách (đọc nhiều lần gây tải) — không có giới hạn lượt riêng. Muốn dừng thì Đóng cổng | RLS `cong-0147` |
| X-7 | (Chủ dự án 9/12/2026 07:56, sau khi xem chế độ khách trên staging: "Trình bày hiển thị của cổng thông tin vẫn chưa ổn. Hãy nghiên cứu các trang cổng thông tin lớn của chính phủ và khối đảng… Miễn sao vẫn bảo đảm hiển thị các thông tin như cổng thông tin hiện tại và giao diện chức năng vẫn vậy") Cổng thông tin trình bày theo khung nào? | Claude xem 7 cổng (Thuế, Bộ Công an, Cổng Dịch vụ công quốc gia, Chính phủ, Đảng Cộng sản Việt Nam, Tỉnh ủy Cao Bằng, Tuyên giáo Cao Bằng) và trình ba phương án trên bản vẽ. **Chủ dự án chọn A (9/12/2026 08:53)**: ở chế độ khách, khung gồm băng nhận diện (biểu trưng, "Tỉnh ủy Cao Bằng · Văn phòng Tỉnh ủy", tên hệ thống, nút Đăng nhập kèm dòng "Dành cho cán bộ Văn phòng Tỉnh ủy"), thanh menu ngang màu menu (Tổng quan, Toàn bộ nhiệm vụ, Theo văn bản, Báo cáo, Nhiệm vụ quý BTV thả xuống, Trợ giúp, ô tìm), dòng ngày kèm nút Kiểu giao diện, chân trang; bỏ ô tên "Khách" và bánh răng. Các màn và số liệu giữ nguyên; cán bộ đăng nhập xong thấy khung cũ; chỉ sửa giao diện, không đổi cơ sở dữ liệu. **Chưa có, chờ Văn phòng cung cấp**: địa chỉ, điện thoại, thư điện tử ghi ở chân trang. **Không làm**: cờ Đảng, Quốc huy (DESIGN mục 1); trang chủ riêng cho cổng | e2e `cong-thong-tin`; unit `khach` |

## Nhóm Y — Quyết định 9/12/2026: đóng gói hệ thống thành bộ cài bàn giao cho đơn vị khác, giấy phép (v3.40, migration 0148; `docs/BO-CAI.md`)

| Mã | Câu hỏi / quyết định | Nơi thể hiện |
|---|---|---|
| Y-1 | (Chủ dự án 9/12/2026) Đóng gói hệ thống thành bộ cài để **bàn giao trọn** cho từng đơn vị (sở, đảng ủy, ủy ban xã…): đơn vị làm chủ cơ sở dữ liệu, giao diện, địa chỉ, mã nguồn; không dùng chung giao diện. Không thuê máy chủ: Supabase + Cloudflare Pages, không viết lại. Người cài chỉ bấm một tệp cài, điền thông tin; trang đăng ký và cấp quyền của hai nền tảng hiện trong cửa sổ bộ cài | `docs/BO-CAI.md`; `bo-cai/` |
| Y-2 | (Chủ dự án 9/12/2026) Phải nhập **mã do chủ dự án cấp** mới cài và dùng được; hệ thống gốc quản lý giấy phép: khoá bất cứ lúc nào, gia hạn, theo dõi hạn | SPEC GP-1…GP-6; migration 0148; Quản trị › Giấy phép |
| Y-3 | (Claude chọn mặc định, chủ dự án có thể đổi) Một mã dùng cho một đơn vị và một lần cài, cài lại phải được quản trị cho phép. Khoá hoặc hết hạn: hệ thống của đơn vị **dừng ở trang thông báo** từ lần mở kế tiếp (chậm nhất sau 12 giờ), dữ liệu giữ nguyên. Không liên lạc được với máy chủ giấy phép: vẫn dùng tiếp, tối đa 14 ngày với trình duyệt đã từng hỏi được. Việc kiểm nằm ở giao diện của bản đã cài: đơn vị được bàn giao trọn mã nguồn nên người có chuyên môn gỡ được; ràng buộc chính là thoả thuận khi bàn giao | SPEC GP-3, GP-6 |
| Y-4 | (Chủ dự án 9/12/2026 19:18) Không hỏi từng bước; làm liền tới bộ cài hoàn chỉnh, chỉ dừng khi cần chủ dự án quyết định | `docs/TRANG-THAI.md` việc -24 |
| Y-5 | (Mặc định đã nêu trong kế hoạch 9/12, chủ dự án không đổi) Bản đầu chỉ đưa **tên đơn vị và danh sách phòng** vào cấu hình; vai trò, thuật ngữ của cơ quan đảng ("Thường trực", "Chánh Văn phòng"…), các danh mục và phân hệ riêng của Văn phòng Tỉnh ủy giữ nguyên. Đơn vị tự tuỳ chỉnh tiếp trên mã nguồn được bàn giao | SPEC GP-7; `frontend/src/lib/don-vi.js` |

## Nhóm Z — Quyết định 10/12/2026: xuất Excel tổng hợp theo loại văn bản, nêu rõ nhiệm vụ chưa hoàn thành, chậm tiến độ (v3.41, chỉ giao diện)

| Mã | Câu hỏi / quyết định | Nơi thể hiện |
|---|---|---|
| Z-1 | (Chủ dự án 10/12/2026 07:58) Bổ sung vào ứng dụng **bộ lọc và chức năng xuất Excel** số liệu nhiệm vụ theo kết luận của Ban Thường vụ như tệp Claude đã lập tay ngày 05/12 và 10/12 | Hộp Xuất Excel tổng hợp theo loại văn bản (Theo văn bản; Nhiệm vụ › Xuất, in); SPEC mục Xuất Excel; CHANGELOG 121 |
| Z-2 | (Chủ dự án 10/12/2026 08:15) Tệp Excel phải **trình bày rõ nhiệm vụ chưa hoàn thành, chậm tiến độ** | Khối "Nhiệm vụ chậm tiến độ" ở trang Tổng hợp; trang "Chưa hoàn thành" chia A / B / C; hàng tô nền ở trang danh sách; cột Tình trạng ba mức |
| Z-3 | (Claude chọn mặc định, đã báo chủ dự án 10/12 — chủ dự án có thể đổi) **Chậm tiến độ = đã quá hạn xử lý mà chưa hoàn thành.** Nhiệm vụ đã được gia hạn nên hiện còn trong hạn không tính là chậm tiến độ nhưng để riêng nhóm B, ghi số lần gia hạn và hạn ban đầu | `lib/kl/tong-hop-vb/chuan-bi.js` (`nhomChuaXong`) |
| Z-4 | (Chủ dự án hỏi 10/12/2026 08:21: vì sao bộ lọc trên màn hình thấy nhiều nhiệm vụ quá hạn hơn tệp lập tay) Tệp lập tay đã loại các nhiệm vụ nội bộ ghi nhầm loại văn bản. **Tệp xuất từ ứng dụng không loại nhiệm vụ nào**: tính đủ như bộ lọc trên màn hình; văn bản không ghi đúng số ký hiệu …-KL/…, …-TB/… xếp nhóm "Văn bản khác" và nêu ở ghi chú. Cách xử lý gốc: sửa loại văn bản của các nhiệm vụ đó trên hệ thống | Trang "Văn bản khác", ghi chú trang Tổng hợp |
| Z-5 | (Claude chọn mặc định) Dùng được cho **mọi loại văn bản** (không riêng Kết luận Hội nghị Ban Thường vụ); mọi tài khoản xem được màn hình đều xuất được, số liệu theo quyền xem của người xuất, tệp ghi rõ phạm vi khi người xuất không xem được toàn bộ | `views/shared/theo-van-ban/xuat-tong-hop.js` (`phamViXuat`) |
| Z-6 | (Chủ dự án 10/12/2026 09:07, 09:48) Khi đánh giá nhiệm vụ đã hoàn thành đúng hạn hay chậm: **hạn thực tế** là hạn ghi ở tệp Excel gốc của bảng theo dõi (nhiệm vụ nhập mới sau đó: hạn đặt khi giao), **không tính hạn do quản trị hệ thống cộng thêm 1 tháng** (L-2, L-4) và không tính hạn sau gia hạn; ngày hoàn thành là ngày văn bản minh chứng (việc đã xong trước khi nhập: ngày văn bản ghi ở cột kết quả của tệp gốc), không dùng ngày hoàn thành ước tính (V-2). Nhiệm vụ không có hạn ở bản gốc và nhiệm vụ không có ngày hoàn thành cụ thể để riêng, không xếp đúng hạn hay chậm | Tệp rà soát Claude lập tay 10/12/2026 (giao chủ dự án, không vào repo). **Đã đưa vào ứng dụng ở v3.42.0** (chủ dự án 10/12/2026 11:05: "Hoàn thiện hết cả đề xuất"): migration 0149–0152, SPEC DL-9, CHANGELOG 122 |
| Z-7 | (Chủ dự án 10/12/2026 09:48) **Ngày chính thức vận hành hệ thống = ngày nhập tệp Excel gốc lần cuối.** Theo lịch sử hệ thống: tệp gốc kết luận Ban Thường vụ nhập lần cuối ngày 13/10/2026 (lô LO-0002); tệp gốc thông báo kết luận của Thường trực nhập ngày 21/10/2026. Claude ghi 13/10/2026 trong tệp rà soát và **chờ chủ dự án xác nhận** có tính tệp của Thường trực hay không | Tệp rà soát 10/12/2026 |
| Z-8 | (Chủ dự án 10/12/2026 11:05, đề xuất b) **Tuỳ chọn tính nhiệm vụ đã gia hạn là chậm so với hạn ban đầu**: ô chọn ở hộp Xuất Excel tổng hợp theo loại văn bản, **mặc định không chọn** (giữ Z-3: nhiệm vụ đã gia hạn để riêng phần B). Chỉ áp cho tệp xuất; trạng thái, cảnh báo trên màn hình vẫn theo hạn hiện tại | `views/shared/theo-van-ban/xuat-tong-hop.js` (`#thvbHanGoc`), `lib/kl/tong-hop-vb/chuan-bi.js` (`tinhTrangDong`); SPEC [v3.42] |
| Z-9 | (Claude chọn mặc định khi làm Z-6, đã báo chủ dự án 10/12 — chủ dự án có thể đổi) (1) Ngày hoàn thành bổ sung **theo lịch sử cập nhật** (LICH_SU) là ngày việc được ghi hoàn thành trên hệ thống nên **vẫn xét** đúng hạn; chỉ ngày **ước tính** (UOC_TINH) không xét. (2) Việc giao chưa có hạn: hạn điền lần đầu là hạn ban đầu. (3) Hạn tự điền khi nhập tệp chỉ đánh dấu ở dòng tạo việc ngay; dòng "Chờ hoàn thiện" người nhập xác nhận hạn ở biểu mẫu nên là hạn người nhập đặt (như 15 nhiệm vụ của lô LO-0001 trong tệp rà soát). (4) Tổng quan: tỷ lệ đúng hạn chỉ tính nhiệm vụ có hạn ban đầu và ngày hoàn thành cụ thể; ngày ước tính của V-2 không còn dùng để xét đúng hạn (vẫn dùng để xếp nhiệm vụ vào kỳ). (5) Nhiệm vụ được **đính chính thành loại không có hạn** (định chính được duyệt, bổ sung dữ liệu chuyển đổi; hoặc văn bản của việc "Ký ban hành" mất ngày ban hành) thì **không còn hạn ban đầu, không xét đúng hạn, chậm** — kể cả khi trước đó đã gia hạn; lý do: điều chỉnh hạn luôn có ngày mới, hạn chỉ bị bỏ khi phân loại lại nhiệm vụ, và nhiệm vụ hiện không có hạn không nên bị ghi "chậm" theo hạn đã đính chính bỏ. Nếu chủ dự án muốn vẫn xét theo hạn cũ thì đổi ở trigger `kl_nhiem_vu_han_goc` | SPEC DL-9; migration 0149 (mục 4), 0150, 0152 |
| Z-10 | (Việc cần chủ dự án làm cùng trên production sau khi phát hành v3.42.0) Nạp tệp bổ sung do Claude lập từ tệp rà soát 10/12: ngày hoàn thành cụ thể của 68 nhiệm vụ kết luận Ban Thường vụ chuyển từ bảng theo dõi cũ (2 nhiệm vụ có ngày văn bản trước ngày ban hành kết luận không đưa vào) và đổi loại 2 văn bản nội bộ đang ghi là Kết luận Hội nghị Ban Thường vụ sang Văn bản khác (Z-4) | Giao việc › Nhập từ Excel › Bổ sung dữ liệu chuyển đổi (tài khoản toàn quyền); tệp giao chủ dự án, không vào repo |
| Z-11 | (Chủ dự án 10/12/2026 14:21, sau khi v3.42.0 lên production: "Production mất tỉ lệ") Vòng **Hoàn thành đúng hạn** ở Tổng quan trống vì quy tắc đủ dữ liệu của đợt rà soát 25/11 (ít nhất 70% việc cần xét có ngày hoàn thành) gặp quy tắc Z-6 (chỉ xét ngày hoàn thành cụ thể): production có 72 trên 313 nhiệm vụ có ngày cụ thể; nạp hết ngày tìm được trong lời ghi kết quả (68 nhiệm vụ kết luận Ban Thường vụ, khoảng 16 nhiệm vụ thông báo của Thường trực) cũng mới khoảng 43%, vì 229 nhiệm vụ thông báo của Thường trực không ghi ngày văn bản kết quả. **Claude chọn (chủ dự án yêu cầu không hỏi lại, có thể đổi):** ghi tỷ lệ khi có ít nhất 5 nhiệm vụ xét được; chưa tới 70% thì chữ nhỏ trong vòng ghi "xét N/M" (thay cho "đúng hạn") để không đọc nhầm thành tỷ lệ của mọi nhiệm vụ; lời nhắc nêu số nhiệm vụ chưa xét; không thêm dòng chữ phụ (giữ V-13). Không dùng lại ngày ước tính (trái Z-6). Số nhiệm vụ xét được tăng dần khi nhiệm vụ mới hoàn thành trên hệ thống và khi bổ sung được ngày từ bảng theo dõi gốc | SPEC DL-9; `lib/kl/tong-quan-tang.js` (`tyLeDungHan`, `thieuNgay`); v3.42.1 |

## Nhóm AA — Quyết định 16/12/2026: thư ký Thường trực giao tiếp xuống từ mọi nhiệm vụ (v3.43, migration 0153)

Chủ dự án (16/12/2026, 14:22, kèm ảnh hai tài khoản có cờ thư ký Thường trực — một chuyên viên, một Phó Trưởng phòng phụ trách phòng cùng phòng): "Trên
production kiểm tra lại phân quyền trên web app cho tôi, tôi muốn biết xem tài khoản [chuyên viên] có phân công công việc cho tài khoản [Phó Trưởng
phòng] được không? Nếu tôi muốn cho phép 1 vài tài khoản có thể phân công công việc được như vậy (khi không phải chủ trì theo dõi của nhiệm vụ đó) thì cần
có cờ cho phép tài khoản đó có thêm quyền như vậy (add luôn vào quyền thư ký thường trực)." Hiện trạng Claude đối chiếu trên mã đang chạy ở production
(v3.42.2): (1) ở mục **Giao việc**, chuyên viên chọn được Trưởng phòng làm chủ trì theo dõi — được từ v3.37 (W-1), việc ghi người giao là chính lãnh đạo
đó; (2) **Giao tiếp xuống** từ một nhiệm vụ đã có: nút chỉ hiện với cán bộ chủ trì theo dõi của nhiệm vụ đó (v3.31), người giao, người nhập, thư ký
đều không có; (3) **Đổi chủ trì theo dõi**: thư ký làm được với mọi việc chưa hoàn thành từ v3.29 (O-5). Claude hiểu "phân công công việc … khi không phải
chủ trì theo dõi của nhiệm vụ đó" là việc (2) và làm theo cách hiểu này; **chờ chủ dự án xác nhận trước khi phát hành production**.

| # | Câu hỏi | Quyết định | Kiểm bằng |
|---|---|---|---|
| AA-1 | Ai được giao tiếp xuống từ một nhiệm vụ? | **Cán bộ chủ trì theo dõi của nhiệm vụ đó** (như cũ; việc giao cho phòng / Văn phòng: Trưởng phòng / Chánh Văn phòng) **và tài khoản có cờ thư ký Thường trực — từ mọi nhiệm vụ chưa hoàn thành**, kể cả khi không chủ trì. Người giao, người nhập việc, lãnh đạo phụ trách mà không chủ trì: không (như giao diện từ v3.31). Không thêm cờ mới: quyền gộp vào cờ thư ký Thường trực theo yêu cầu. | RLS `kl-0153` ca 1–3, 6; unit `quyen-them`; e2e `quyen-v329` ca 2, `cv-giao-viec` ca 2 |
| AA-2 | Thư ký giao tiếp xuống cho ai? | **Theo đúng quy tắc giao việc của vai người đó, không mở rộng**: thư ký là chuyên viên giao cho chuyên viên phòng bất kỳ hoặc cho lãnh đạo (Chánh, Phó Chánh Văn phòng, Trưởng phòng — việc ghi người giao là chính lãnh đạo đó, thư ký là người nhập, W-1, W-2); thư ký là Trưởng phòng chỉ giao cho chuyên viên phòng mình hoặc chính mình; giao cho phòng vẫn phải ghi Thay mặt. Hạn việc con không sau hạn việc cấp trên (như cũ). | RLS `kl-0153` ca 3–5 |
| AA-3 | (Claude chọn khi làm, chủ dự án có thể đổi) Việc đi kèm | (a) Quy tắc AA-1 đưa vào cơ sở dữ liệu: trước đây hàm `giao_viec` nhận việc cấp trên bất kỳ, quy tắc "chỉ chủ trì" chỉ nằm ở nút của giao diện (trái quy tắc 2 của CLAUDE.md). (b) Thư ký giao tiếp xuống từ việc người khác chủ trì: Diễn biến của việc cấp trên ghi một dòng **Giao tiếp xuống**, cán bộ chủ trì theo dõi việc cấp trên được báo tin (không báo lại khi chính người đó nhận việc con). (c) **Tài khoản quản trị (toàn quyền)** cũng giao tiếp xuống được từ mọi việc chưa hoàn thành, như mọi quyền khác của thư ký (O-4…O-6). (d) Việc cấp trên đã hoàn thành: không ai giao tiếp xuống. | RLS `kl-0153` ca 2, 4, 6; `kl-0087` ca 4 |

