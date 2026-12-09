import { defineConfig, loadEnv } from 'vite';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DS_TEP } from './src/lib/tuyen.js';
import { chinhSachNoiDung, doanScriptNoiTuyen } from './src/lib/csp.js';
import { MAC_DINH_DON_VI } from './src/lib/don-vi-mac-dinh.js';

// v3.40 (docs/BO-CAI.md đợt 2): tên đơn vị, danh sách phòng của bản build. Đặt mặc định vào process.env TRƯỚC khi Vite đọc biến môi trường để
// index.html (%VITE_DV_…%) và mã (import.meta.env.VITE_DV_…) cùng một giá trị; bản sản phẩm đặt sẵn các biến này lúc dựng.
for (const [k, v] of Object.entries(MAC_DINH_DON_VI)) process.env[k] ??= v;
// Bản sản phẩm cho đơn vị khác (BAN_SAN_PHAM=1 — scripts/san-pham): trang nạp tệp cau-hinh.js do bộ cài ghi (máy chủ dữ liệu, tên đơn vị, danh sách phòng,
// mã cài đặt) trước mã của ứng dụng; src/lib/cau-hinh-chay.js chỉ đọc tệp đó khi có cờ này.
const BAN_SAN_PHAM = process.env.BAN_SAN_PHAM === '1';
if (BAN_SAN_PHAM) process.env.VITE_BAN_SAN_PHAM = '1';

// GitHub Pages phục vụ ở https://<user>.github.io/vptu-mvp-task/ nên mọi đường dẫn
// tài nguyên phải có tiền tố /vptu-mvp-task/. Đổi bằng BASE_PATH khi cần (ví dụ "/").
// v3.29 (chủ dự án 22/10/2026 — CAU-HOI O-7), chỉ ở bản build:
// - chính sách nội dung (CSP, thẻ meta ngay sau charset): chỉ chạy mã của chính hệ thống (cùng nguồn + mã băm của đoạn nội tuyến có sẵn), chỉ kết nối
//   tới máy chủ dữ liệu của bản đó (VITE_SUPABASE_URL), không nhúng đối tượng ngoài, biểu mẫu không gửi ra ngoài (src/lib/csp.js);
// - mỗi đường dẫn chức năng (src/lib/tuyen.js DS_TEP) có sẵn một bản sao index.html (Tong-quan.html, Quan-tri/Tai-khoan.html…): Pages trả "/Tong-quan"
//   từ Tong-quan.html, không chuyển hướng; đường dẫn lạ / sai chữ hoa do 404.html chung của site (.github/actions/build-pages-site) chuyển về app.
const GOC = fileURLToPath(new URL('.', import.meta.url));   // thư mục frontend/ (Vite thay import.meta.url khi gói tệp cấu hình)
const OUT = join(GOC, 'dist');
const bam = (s) => createHash('sha256').update(s, 'utf8').digest('base64');

const META = '<meta charset="UTF-8">';
// supabaseUrl: VITE_SUPABASE_URL của bản build (biến môi trường của CI / deploy, hoặc frontend/.env — loadEnv đọc cả hai). Thiếu địa chỉ hay thiếu thẻ
// charset thì dừng build: bản có connect-src 'self' chặn mọi lời gọi tới máy chủ dữ liệu (lỗi lặng lẽ, khó thấy).
const chinhSach = (supabaseUrl, ketNoiThem = []) => ({
  name: 'vptu-chinh-sach-noi-dung',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(html) {
      if (!supabaseUrl) throw new Error('Thiếu VITE_SUPABASE_URL: chính sách nội dung cần địa chỉ máy chủ dữ liệu (biến môi trường hoặc frontend/.env).');
      if (!html.includes(META)) throw new Error(`index.html thiếu ${META} — không chèn được chính sách nội dung.`);
      const csp = chinhSachNoiDung(supabaseUrl, { bamScript: doanScriptNoiTuyen(html).map(bam), ketNoiThem });
      return html.replace(META, `${META}\n  <meta http-equiv="Content-Security-Policy" content="${csp}">`);
    },
  },
});
// Bản sản phẩm: thẻ nạp cau-hinh.js đặt ngay sau thẻ charset (mã cùng nguồn — chính sách nội dung cho phép; chạy trước mã dạng module của ứng dụng).
// order 'post': chèn sau khi Vite đã xử lý trang, để Vite không tìm gói tệp này (tệp do bộ cài ghi lúc cài, không có lúc dựng).
// Thẻ <html> mang thêm lớp "ban-san-pham" để kiểu riêng của bản này có hiệu lực ngay lần vẽ đầu (styles/khung.css: tên cơ quan dài tự xuống dòng).
const THE_HTML = '<html lang="vi">';
const napCauHinh = (base) => ({
  name: 'vptu-nap-cau-hinh',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(html) {
      if (!html.includes(META)) throw new Error(`index.html thiếu ${META} — không chèn được thẻ nạp cau-hinh.js.`);
      if (!html.includes(THE_HTML)) throw new Error(`index.html thiếu ${THE_HTML} — không đặt được lớp của bản sản phẩm.`);
      return html.replace(THE_HTML, '<html lang="vi" class="ban-san-pham">').replace(META, `${META}\n  <script src="${base}cau-hinh.js"></script>`);
    },
  },
});
// Bản sao index.html cho mỗi đường dẫn; thư mục của đường dẫn có cấp con ("Quan-tri/") có thêm index.html — Pages chuyển "/Quan-tri" sang "/Quan-tri/"
// hay trả "Quan-tri.html" thì cũng vào được app.
const tepDuongDan = (out) => ({
  name: 'vptu-tep-duong-dan',
  apply: 'build',
  closeBundle() {
    const goc = readFileSync(join(out, 'index.html'), 'utf8');
    const thuMuc = [...new Set(DS_TEP.filter((d) => d.includes('/')).map((d) => `${d.split('/')[0]}/index`))];
    [...DS_TEP, ...thuMuc].forEach((d) => { const f = join(out, `${d}.html`); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, goc); });
  },
});

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, GOC, 'VITE_');
  const base = process.env.BASE_PATH || '/vptu-mvp-task/';
  return {
    base,
    build: { outDir: OUT, emptyOutDir: true },
    plugins: [...(BAN_SAN_PHAM ? [napCauHinh(base)] : []), chinhSach(env.VITE_SUPABASE_URL, String(env.VITE_GIAY_PHEP_MAY_CHU || '').split(',')), tepDuongDan(OUT)],   // bản sản phẩm: được gọi thêm máy chủ giấy phép
    server: { host: '127.0.0.1', port: 5173, strictPort: true },
    preview: { host: '127.0.0.1', port: 4173, strictPort: true },
  };
});
