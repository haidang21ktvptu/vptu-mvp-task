# Bộ cài Hệ thống quản trị nhiệm vụ (bản 1.0.0)

Ứng dụng Electron đóng thành **một tệp `Setup-HTQTNV.exe`**, để một đơn vị tự cài hệ thống trên tài khoản Supabase và Cloudflare của chính mình. Thiết kế, giới hạn, cách kiểm thử: [`docs/BO-CAI.md`](../docs/BO-CAI.md).

| Thư mục | Nội dung |
|---|---|
| `src/chinh/` | Tiến trình chính: cửa sổ, khung nhúng trang nền tảng, cấp quyền, tiến trình cài, lưu trạng thái, tự kiểm |
| `src/chung/` | Phần thuần logic (có unit test): kiểm thông tin, PKCE, khách Supabase, đọc chữ wrangler in ra, áp cơ sở dữ liệu, câu lệnh khởi tạo, hoàn thiện giao diện, phiếu bàn giao |
| `src/giao-dien/` | Màn hình năm bước của bộ cài |
| `san-pham/` | Dựng gói sản phẩm đi kèm tệp cài (`dung.mjs`: giao diện có chỗ giữ, migration, hàm, mã nguồn) và cài thử gói đó trên Supabase cục bộ trống (`thu-cai.mjs`) |
| `tai-nguyen/` | Ảnh chờ khi tệp cài tự bung |
| `cong-cu/` | Khai báo công cụ đi kèm (wrangler); CI cài vào đây rồi nén cùng Node.js thành `cong-cu.zip` |
| `tests/` | Unit test (`node --test`) |

```
npm install     # Electron, electron-builder, ESLint
npm test        # unit test
npm run lint
npm start       # mở cửa sổ bộ cài từ mã nguồn (cần `npm install` trong cong-cu/ trước)
npm run dong-goi   # dựng ket-xuat/Setup-HTQTNV.exe (chạy trên Windows; cần ket-xuat-tam/cong-cu.zip và ket-xuat-tam/san-pham/ — xem .github/workflows/bo-cai.yml)
```

Tệp `Setup-HTQTNV.exe` chính thức do GitHub Actions dựng (`.github/workflows/bo-cai.yml`) khi đẩy lên nhánh `feature/bo-cai-*`, `fix/bo-cai-*`, `main` hoặc thẻ phát hành `v*`; chỉ dùng tệp của lượt chạy có cả ba việc (dựng gói sản phẩm, cài thử, đóng gói và tự kiểm) đều xanh.
