// Mã xác minh PKCE (RFC 7636) cho bước uỷ quyền Supabase và chuỗi "state" chống giả mạo yêu cầu.
'use strict';
const { randomBytes, createHash } = require('node:crypto');

const b64url = (buf) => buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

// 64 byte ngẫu nhiên → 86 ký tự (chuẩn cho phép 43–128).
const taoMaXacMinh = () => b64url(randomBytes(64));
const thuThach = (maXacMinh) => b64url(createHash('sha256').update(maXacMinh, 'ascii').digest());
const taoTrangThai = () => b64url(randomBytes(24));

// Địa chỉ trang đồng ý của Supabase. thamSo: { clientId, chuyenVe, trangThai, thuThach }.
function diaChiUyQuyen(goc, thamSo) {
  const u = new URL(goc);
  u.searchParams.set('client_id', thamSo.clientId);
  u.searchParams.set('redirect_uri', thamSo.chuyenVe);
  u.searchParams.set('response_type', 'code');
  u.searchParams.set('state', thamSo.trangThai);
  u.searchParams.set('code_challenge', thamSo.thuThach);
  u.searchParams.set('code_challenge_method', 'S256');
  return u.toString();
}

// Đọc địa chỉ chuyển về: { ma } khi hợp lệ, { loi } khi người dùng từ chối, sai "state" hoặc thiếu mã.
function docChuyenVe(url, trangThaiMongDoi) {
  let u;
  try { u = new URL(url); } catch { return { loi: 'Địa chỉ chuyển về không hợp lệ.' }; }
  const loi = u.searchParams.get('error');
  if (loi) return { loi: loi === 'access_denied' ? 'Đồng chí đã từ chối cấp quyền.' : `Supabase báo lỗi: ${u.searchParams.get('error_description') || loi}` };
  if (u.searchParams.get('state') !== trangThaiMongDoi) return { loi: 'Phản hồi không khớp phiên cấp quyền đang mở. Hãy bấm "Mở trang cấp quyền" lại.' };
  const ma = u.searchParams.get('code');
  return ma ? { ma } : { loi: 'Supabase không trả mã cấp quyền.' };
}

module.exports = { taoMaXacMinh, thuThach, taoTrangThai, diaChiUyQuyen, docChuyenVe };
