// Hằng số nghiệp vụ dùng chung (giữ nguyên nhãn tiếng Việt của bản index.html cũ).
import { laToanQuyen } from './toan-quyen.js';
import { DS_PHONG } from './don-vi.js';

export const AUTH_EMAIL_DOMAIN = 'vptu.caobang.local';

// v3.40 (docs/BO-CAI.md đợt 2): danh sách phòng theo cấu hình của bản build (lib/don-vi.js — mặc định năm phòng của Văn phòng Tỉnh ủy); thứ tự khoá
// = thứ tự hiển thị, "Lãnh đạo Văn phòng" luôn đứng đầu.
export const DEPT_NAMES = Object.fromEntries([['LANH_DAO_VAN_PHONG', 'Lãnh đạo Văn phòng'], ...DS_PHONG.map(([ma, ten]) => [ma, ten])]);

export const ROLE_LABELS = {
  A0: 'Thường trực Tỉnh ủy (A0)',
  A1: 'Lãnh đạo Văn phòng (A1)',
  A2: 'Trưởng phòng chuyên môn (A2)',
  A3: 'Cán bộ thực hiện (A3)',
};

// Nhãn vai trò người gửi trong luồng ý kiến chỉ đạo.
export function senderRoleTag(roleGroup) {
  if (roleGroup === 'A0') return 'Thường trực Tỉnh ủy';
  if (roleGroup === 'A1') return 'Lãnh đạo Văn phòng';
  if (roleGroup === 'A2') return 'Trưởng phòng';
  return 'Cán bộ thực hiện';
}

// Tên phòng ngắn cho dòng 2 dải nhận diện ("Phó Chánh Văn phòng · Phụ trách CĐS-CY").
export const TEN_PHONG_NGAN = Object.fromEntries([['LANH_DAO_VAN_PHONG', 'Lãnh đạo VP'], ...DS_PHONG.map(([ma, , ngan]) => [ma, ngan])]);

// Dòng 2 dưới tên trên dải (mẫu dhtn.dcs.vn): chức danh theo vai · đơn vị; không mã vai, không lặp chữ.
// phongPhuTrach: danh sách mã phòng PCVP đang phụ trách (shell nạp từ phu_trach_phong), chỉ dùng cho A1 không phải Chánh VP.
export function nhanChucDanh(user, phongPhuTrach = []) {
  if (!user) return '';
  if (laToanQuyen(user)) return 'Quản trị toàn quyền';   // v3.22 (0100): giao diện như Chánh VP, không xưng Chánh VP
  if (user.khach) return 'Xem không cần đăng nhập';   // v3.39 (0147): khách của cổng thông tin
  if (user.chi_xem) return user.position_title ? `${user.position_title} (chỉ xem)` : 'Tài khoản chỉ xem';   // v3.38 (0144)
  if (user.role_group === 'A0') return 'Thường trực Tỉnh ủy';
  if (user.role_group === 'A1') {
    if (user.is_chief) return 'Chánh Văn phòng';
    const pt = phongPhuTrach.map((p) => TEN_PHONG_NGAN[p] || p).join(', ');
    return pt ? `Phó Chánh Văn phòng · Phụ trách ${pt}` : 'Phó Chánh Văn phòng';
  }
  const phong = DEPT_NAMES[user.department] || user.department || '';
  const chucDanh = user.role_group === 'A2' ? 'Trưởng phòng' : (user.position_title || 'Chuyên viên');
  return phong ? `${chucDanh} · ${phong}` : chucDanh;
}
