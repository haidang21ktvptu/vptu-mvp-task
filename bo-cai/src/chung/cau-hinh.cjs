// Hằng số dùng chung của bộ cài. Không có khoá bí mật nào ở đây: mã khách (client id) và khoá bí mật của ứng dụng uỷ quyền nằm trong secrets của
// Edge Function bo-cai-uy-quyen; bộ cài chỉ biết địa chỉ hàm (danh sách máy chủ giấy phép ở cho-giu.cjs).
'use strict';

// Địa chỉ Supabase chuyển về sau khi người dùng bấm đồng ý. Bộ cài KHÔNG mở cổng này: yêu cầu tới địa chỉ này bị chặn ngay trong khung nhúng để
// lấy mã (src/chinh/uy-quyen-supabase.cjs). Phải trùng từng ký tự với "Authorization callback URL" khai khi tạo ứng dụng uỷ quyền.
const DIA_CHI_CHUYEN_VE = 'http://localhost:54621/uy-quyen-supabase';

const SUPABASE = Object.freeze({
  api: 'https://api.supabase.com',
  uyQuyen: 'https://api.supabase.com/v1/oauth/authorize',
  dangKy: 'https://supabase.com/dashboard/sign-up',
  dangNhap: 'https://supabase.com/dashboard/sign-in',
  vung: 'ap-southeast-1',          // Singapore — gần Việt Nam nhất
  nhomVung: 'apac',                // dự phòng khi vùng cụ thể hết chỗ: để Supabase tự chọn trong châu Á - Thái Bình Dương
});

const CLOUDFLARE = Object.freeze({
  dangKy: 'https://dash.cloudflare.com/sign-up',
  dangNhap: 'https://dash.cloudflare.com/login',
  api: 'https://api.cloudflare.com/client/v4',
  nhanhChinh: 'main',
});

// Máy chủ phải tới được trước khi cho bấm Bắt đầu (src/chinh/kiem-tra-truoc.cjs). Chỉ cần có phản hồi HTTP, mã nào cũng được.
const MAY_CHU_CAN_TOI = Object.freeze([
  { ten: 'Supabase (trang quản lý)', url: 'https://supabase.com/dashboard/sign-in' },
  { ten: 'Supabase (giao tiếp lập trình)', url: 'https://api.supabase.com/v1/projects' },
  { ten: 'Cloudflare (trang quản lý)', url: 'https://dash.cloudflare.com/login' },
  { ten: 'Cloudflare (giao tiếp lập trình)', url: 'https://api.cloudflare.com/client/v4/' },
]);

const THOI_GIAN = Object.freeze({
  choDuAnMs: 6 * 60 * 1000,        // dự án Supabase mới thường sẵn sàng sau 1–3 phút
  hoiDuAnMs: 5000,
  choTrangMs: 3 * 60 * 1000,       // trang Cloudflare mới lên mất vài chục giây
  mangMs: 15000,
  wranglerMs: 5 * 60 * 1000,
  sqlMs: 2 * 60 * 1000,            // một lời gọi chạy lệnh trên cơ sở dữ liệu (mỗi tệp migration một lời gọi)
  hamMs: 3 * 60 * 1000,            // triển khai một Edge Function (Supabase đóng gói ở máy chủ)
  gianCachMs: 550,                 // khoảng cách giữa hai lời gọi chạy lệnh (Supabase giới hạn 120 lời gọi mỗi phút)
  cho429Ms: 15000,                 // bị báo quá nhiều lời gọi: chờ 15 giây × số lần đã thử
});

// Địa chỉ bộ cài được phép mở bằng trình duyệt của máy: chỉ https, chỉ trang của hai nền tảng và địa chỉ pages.dev của đơn vị.
const NGOAI_DUOC_MO = /^https:\/\/([a-z0-9-]+\.)*(pages\.dev|supabase\.com|cloudflare\.com)(\/|$)/i;

module.exports = { DIA_CHI_CHUYEN_VE, SUPABASE, CLOUDFLARE, MAY_CHU_CAN_TOI, THOI_GIAN, NGOAI_DUOC_MO };
