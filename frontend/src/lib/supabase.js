// Client Supabase duy nhất của app. Chỉ anon key (public) được có ở frontend,
// đọc từ biến môi trường VITE_SUPABASE_* (CLAUDE.md quy tắc 1). Phiên đăng nhập
// do Supabase Auth quản trong localStorage, app không tự lưu tài khoản.
// v3.39 (migration 0147 — CAU-HOI X-5): chế độ KHÁCH của cổng thông tin — người không đăng nhập đọc dữ liệu bằng mã truy cập ngắn hạn của tài khoản chỉ
// xem dành riêng (Edge Function cong-thong-tin cấp; không có mật khẩu nào ở trình duyệt). Mã chỉ gắn vào lệnh đọc dữ liệu và tệp (/rest/v1, /storage/v1)
// khi chưa có phiên đăng nhập; lệnh của Supabase Auth (/auth/v1) không bao giờ mang mã của khách.
import { createClient } from '@supabase/supabase-js';
import { chuChay } from './cau-hinh-chay.js';

// v3.40 (docs/BO-CAI.md đợt 2): bản sản phẩm cho đơn vị khác lấy địa chỉ máy chủ dữ liệu và khoá công khai từ tệp cau-hinh.js do bộ cài ghi;
// bản của hệ thống gốc chỉ có giá trị lúc dựng như trước (chuChay luôn trả undefined).
export const SUPABASE_URL = chuChay('VITE_SUPABASE_URL') || import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = chuChay('VITE_SUPABASE_ANON_KEY') || import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error('Thiếu VITE_SUPABASE_URL hoặc VITE_SUPABASE_ANON_KEY (xem frontend/.env.example).');
}

let maKhach = null;   // mã truy cập của khách (chỉ giữ trong bộ nhớ và sessionStorage — auth/khach.js)
export function datMaKhach(ma) { maKhach = ma || null; }

const DUONG_DOC = /\/(rest|storage)\/v1\//;
const ANON = `Bearer ${SUPABASE_ANON_KEY}`;
// supabase-js gắn "Authorization: Bearer <anon key>" khi chưa có phiên: ở chế độ khách đổi thành mã của khách cho lệnh đọc dữ liệu, tệp.
function fetchKhach(input, init) {
  if (maKhach) {
    const url = typeof input === 'string' ? input : input?.url || String(input);
    if (DUONG_DOC.test(url)) {
      const dau = new Headers(init?.headers);
      if (dau.get('Authorization') === ANON) { dau.set('Authorization', `Bearer ${maKhach}`); return fetch(input, { ...init, headers: dau }); }
    }
  }
  return fetch(input, init);
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { global: { fetch: fetchKhach } });

// Lời gọi CÔNG KHAI bằng khoá anon — không kèm phiên, không kèm mã của khách (mã của khách hết hạn không làm hỏng lời gọi); quá hạn chờ thì bỏ.
// Trả JSON hoặc null. goiHamCongKhai: Edge Function; goiRpcCongKhai: hàm SQL đã cấp cho anon.
async function goiCongKhai(duong, choMs) {
  const dung = new AbortController();
  const hen = setTimeout(() => dung.abort(), choMs);
  try {
    const r = await fetch(`${SUPABASE_URL}${duong}`, { method: 'POST', headers: { apikey: SUPABASE_ANON_KEY, Authorization: ANON, 'Content-Type': 'application/json' }, body: '{}', signal: dung.signal });
    return r.ok ? await r.json() : null;
  } catch { return null; } finally { clearTimeout(hen); }
}
export const goiHamCongKhai = (ten, choMs = 8000) => goiCongKhai(`/functions/v1/${ten}`, choMs);
export const goiRpcCongKhai = (ten, choMs = 8000) => goiCongKhai(`/rest/v1/rpc/${ten}`, choMs);

// Mã dự án Supabase của bản đang chạy (staging và production nằm chung một tên miền trang nên chung kho lưu của trình duyệt — khoá lưu phải kèm mã này).
export const MA_DU_AN = new URL(SUPABASE_URL).hostname.split('.')[0];
// Khoá phiên mà supabase-js dùng trong localStorage (sb-<ref>-auth-token).
export function sessionStorageKey() {
  return `sb-${MA_DU_AN}-auth-token`;
}
