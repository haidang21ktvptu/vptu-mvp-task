# Bộ cài Hệ thống quản trị nhiệm vụ (đợt 0 — bản thử)

Ứng dụng Electron đóng thành **một tệp `Setup-HTQTNV.exe`**, để một đơn vị tự cài hệ thống trên tài khoản Supabase và Cloudflare của chính mình. Thiết kế, giới hạn, cách kiểm thử: [`docs/BO-CAI.md`](../docs/BO-CAI.md).

| Thư mục | Nội dung |
|---|---|
| `src/chinh/` | Tiến trình chính: cửa sổ, khung nhúng trang nền tảng, cấp quyền, tiến trình cài, lưu trạng thái, tự kiểm |
| `src/chung/` | Phần thuần logic (có unit test): kiểm thông tin, PKCE, khách Supabase, đọc chữ wrangler in ra |
| `src/giao-dien/` | Màn hình năm bước của bộ cài |
| `tai-nguyen/` | Trang thử đưa lên Cloudflare, ảnh chờ khi tệp cài tự bung |
| `cong-cu/` | Khai báo công cụ đi kèm (wrangler); CI cài vào đây rồi nén cùng Node.js thành `cong-cu.zip` |
| `tests/` | Unit test (`node --test`) |

```
npm install     # Electron, electron-builder, ESLint
npm test        # unit test
npm run lint
npm start       # mở cửa sổ bộ cài từ mã nguồn (cần `npm install` trong cong-cu/ trước)
npm run dong-goi   # dựng ket-xuat/Setup-HTQTNV.exe (chạy trên Windows; cần ket-xuat-tam/cong-cu.zip — xem .github/workflows/bo-cai.yml)
```

Tệp `Setup-HTQTNV.exe` chính thức do GitHub Actions dựng (`.github/workflows/bo-cai.yml`) khi đẩy lên nhánh `feature/bo-cai-*`, `fix/bo-cai-*` hoặc `main`.
