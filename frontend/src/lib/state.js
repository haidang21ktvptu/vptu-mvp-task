// Trạng thái dùng chung giữa các module (thay cho các biến toàn cục của index.html cũ).
// Không lưu xuống sessionStorage/localStorage: phiên do Supabase Auth quản.
import { TEN_KHACH } from './khach.js';

export const state = {
  user: null,            // hồ sơ accounts_public của người đang đăng nhập
  accounts: [],          // toàn bộ accounts_public (danh bạ) — không gồm tài khoản hệ thống, tài khoản chỉ xem, tài khoản đã xoá
  accountsAn: [],        // v3.38 (0144, 0145): tài khoản chỉ xem / đã xoá — không vào danh sách chọn người, chỉ để hiện tên trong lịch sử
  nhiemVu: [],           // dòng v_nhiem_vu trong phạm vi RLS, nạp khi mở cây cán bộ / KPI phòng (GĐ14)
  dmUnread: {},          // sender_id -> số tin nhắn chưa đọc
  currentDMPeerId: null, // người đang trò chuyện 1-1
};

export function isChief() {
  return state.user?.is_chief === true; // cùng nguồn với RLS (accounts.is_chief)
}

// Danh sách của Quản trị › Tài khoản: danh bạ + tài khoản chỉ xem (không gồm tài khoản đã xoá; v3.39: không gồm tài khoản khách của cổng thông
// tin — tài khoản đó chỉ mở, đóng ở thẻ Cổng thông tin).
export const taiKhoanQuanTri = () => [...state.accounts, ...state.accountsAn.filter((a) => !a.da_xoa && a.username !== TEN_KHACH)];

// Tài khoản đã xoá (0145) vẫn tìm được để hiện tên ở việc, lịch sử cũ: họ tên kèm "(đã xoá)".
export function findAccount(id) {
  return state.accounts.find((a) => a.id === id) || state.accountsAn.find((a) => a.id === id);
}
