// Che các chuỗi nhạy cảm trước khi ghi nhật ký hoặc hiện lên màn hình: mã truy cập, mã làm mới, mã cấp quyền, mật khẩu cơ sở dữ liệu.
// Nhật ký của bộ cài có thể được gửi cho người hỗ trợ, nên không dòng nào được chứa khoá dùng được.
'use strict';

const MAU = [
  [/\bsbp_[A-Za-z0-9_]{12,}/g, 'sbp_***'],                                         // mã truy cập cá nhân / uỷ quyền của Supabase
  [/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, 'eyJ***'],     // JWT (khoá anon, khoá dịch vụ, phiên)
  [/\b(sb_(?:secret|publishable)_)[A-Za-z0-9_-]{8,}/g, '$1***'],                   // khoá kiểu mới của Supabase
  [/((?:access_token|refresh_token|code|code_verifier|client_secret|db_pass|password|apikey|token)["']?\s*[=:]\s*["']?)[^"'&\s,}]{6,}/gi, '$1***'],
  [/(Bearer\s+)[A-Za-z0-9._~+/-]{10,}=*/g, '$1***'],
  [/(Basic\s+)[A-Za-z0-9+/]{10,}=*/g, '$1***'],
];

function cheGiau(van) {
  let kq = String(van ?? '');
  for (const [mau, thay] of MAU) kq = kq.replace(mau, thay);
  return kq;
}

// Che thêm các giá trị cụ thể đang giữ trong bộ nhớ (ví dụ mật khẩu cơ sở dữ liệu vừa sinh) — so khớp nguyên văn.
function cheGiaTri(van, dsGiaTri) {
  let kq = cheGiau(van);
  for (const g of dsGiaTri || []) if (g && String(g).length >= 6) kq = kq.split(String(g)).join('***');
  return kq;
}

module.exports = { cheGiau, cheGiaTri };
