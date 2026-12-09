// Chỗ giữ trong BẢN SẢN PHẨM dựng sẵn (docs/BO-CAI.md mục 11). san-pham/dung.mjs đặt các chuỗi này lúc dựng giao diện; lúc cài, src/chung/giao-dien.cjs
// thay chúng trong các tệp .html và ghi tệp cau-hinh.js. Gói mã JavaScript đã dựng không bị sửa lúc cài.
'use strict';

// Mã dự án Supabase giữ chỗ: 20 chữ thường như mã thật, để địa chỉ https://<mã>.supabase.co hợp lệ lúc dựng (chính sách nội dung của trang).
const DU_AN = 'htqtchogiuduanthayab';
const KHOA_CONG_KHAI = '@@KHOA_CONG_KHAI@@';
// Các mục chữ của index.html (frontend/src/lib/don-vi-mac-dinh.js): chỗ giữ là "@@<tên biến>@@".
const TRUONG_HTML = Object.freeze(['VITE_DV_TEN', 'VITE_DV_TEN_DAY_DU', 'VITE_DV_TIEU_DE', 'VITE_DV_NHAN_DIEN', 'VITE_DV_CAP_TREN', 'VITE_DV_DONG_DUOI',
  'VITE_DV_HO_TRO', 'VITE_DV_BIEU_TRUNG', 'VITE_DV_DIA_DANH']);
const choGiu = (ten) => `@@${ten}@@`;

// Máy chủ giấy phép được phép (hàm bo-cai-uy-quyen của hệ thống gốc): hệ thống thật trước, hệ thống thử sau. Bộ cài hỏi lần lượt, máy chủ nào nhận
// mã kích hoạt thì bản cài dùng máy chủ đó. Mã dự án là thông tin công khai (địa chỉ trang), không phải khoá.
const MAY_CHU_GIAY_PHEP = Object.freeze([
  'https://frwyxcmbonjaimziiuqr.supabase.co/functions/v1/bo-cai-uy-quyen',
  'https://vojmrjezspdftovzinek.supabase.co/functions/v1/bo-cai-uy-quyen',
]);

// Ba Edge Function của hệ thống được triển khai cho đơn vị (hàm bo-cai-uy-quyen chỉ chạy ở hệ thống gốc).
const HAM = Object.freeze(['quan-tri-tai-khoan', 'cong-thong-tin', 'tro-ly-ai']);

module.exports = { DU_AN, KHOA_CONG_KHAI, TRUONG_HTML, choGiu, MAY_CHU_GIAY_PHEP, HAM };
