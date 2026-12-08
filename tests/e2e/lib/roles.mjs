// Tài khoản seed theo vai trò và đường dẫn storageState (phiên đăng nhập sẵn do global-setup tạo).
// GĐ18 (2 worker): mỗi spec ghi dữ liệu có tài khoản riêng (E2E_*) để không đè nhau; A1/A2/A3 chuẩn cho dang-nhap, quan-tri,
// nhiem-vu (A2 giao việc), dieu-hanh/kl-realtime (A1 xem); PCVP2 cho kl-dashboard (khối Quản trị không spec nào ghi).
// GĐ20 (giao diện v7): mọi vai vào thẳng màn hình điều hành của mình (#viewDieuHanh: Trung tâm điều hành / Điều hành hôm nay /
// Phòng tôi hôm nay / Việc của tôi); các màn khác là section dùng chung. v9: A0/A1/A2 vào thẳng Tổng quan (#viewTongQuan), màn hình điều
// hành đổi tên "Cần xử lý" (id giữ nguyên) — pageAs() mở tiếp "Cần xử lý" để các kịch bản cũ chạy nguyên; tong-quan.spec kiểm trang mở đầu.
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

// GĐ23: dòng 2 dải nhận diện = chức danh theo mẫu dhtn, sinh bằng CÙNG hàm nhanChucDanh của app từ vai + phòng của từng tài khoản (như
// supabase/seed.sql / scripts/seed-demo.mjs) — không gõ tay; phòng ngoài DEPT_NAMES (E2E_RT) hiện mã phòng. PCVP: phần "Phụ trách …" phụ thuộc
// dữ liệu phân công nên expectLoggedIn dùng toContainText.
import { nhanChucDanh } from '../../../frontend/src/lib/constants.js';

const DH = '#viewDieuHanh';
export const TQ = '#viewTongQuan';
const tk = (username, fullName, role_group, department, extra = {}) => ({
  username, fullName, section: ['A0', 'A1', 'A2'].includes(role_group) ? TQ : DH, roleLabel: nhanChucDanh({ role_group, department, is_chief: extra.is_chief === true, position_title: extra.position_title || 'Chuyên viên' }), ...extra,
});

export const USERS = {
  A1: tk('demo_cvp', 'Demo Chánh Văn phòng', 'A1', 'LANH_DAO_VAN_PHONG', { is_chief: true }),
  A2: tk('demo_truongphong', 'Demo Trưởng phòng', 'A2', 'TONG_HOP'),
  A3: tk('demo_cv1', 'Demo Chuyên viên Một', 'A3', 'TONG_HOP'),
  PCVP2: tk('demo_pcvp2', 'Demo Phó Chánh Văn phòng Hai', 'A1', 'LANH_DAO_VAN_PHONG'),
  E2E_KL: tk('demo_e2e_kl', 'Demo E2E Chuyên viên KL', 'A3', 'TONG_HOP'),
  E2E_MC: tk('demo_e2e_mc', 'Demo E2E Chuyên viên MC', 'A3', 'TONG_HOP'),
  E2E_NV: tk('demo_e2e_nv', 'Demo E2E Chuyên viên NV', 'A3', 'TONG_HOP'),
  E2E_DH: tk('demo_e2e_dh', 'Demo E2E Chuyên viên DH', 'A3', 'TONG_HOP'),
  E2E_TP: tk('demo_e2e_tp', 'Demo E2E Trưởng phòng RT', 'A2', 'E2E_RT'),
  E2E_CV: tk('demo_e2e_cv', 'Demo E2E Chuyên viên RT', 'A3', 'E2E_RT'),
};

export const AUTH_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '.auth');

// .auth/<vai>.json = phiên (cặp token) mới nhất của vai, do global-setup tạo và lib/app.js làm mới theo chuỗi (CI-4).
export function sessionPath(role) {
  return join(AUTH_DIR, `${role}.json`);
}
export const storageStatePath = sessionPath; // tên cũ, giữ cho các spec kiểm tra existsSync

// Tài khoản ngoài bộ chuẩn, đăng nhập "nếu có" (global-setup bỏ qua khi đăng nhập lỗi; kịch bản tự skip):
// demo_qtht (A3 giữ quan_tri_he_thong, GĐ8), demo_a0 (Thường trực Tỉnh ủy, GĐ18 — có từ migration 0030 + seed mới).
export const OPTIONAL_USERS = {
  QTHT: tk('demo_qtht', 'Demo Quản trị hệ thống', 'A3', 'CDS_CY'),
  A0: tk('demo_a0', 'Demo Thường trực Tỉnh ủy', 'A0', null),
  E2E_CV2: tk('demo_e2e_cv2', 'Demo E2E Chuyên viên GL', 'A3', 'E2E_RT'), // chủ trì mới khi giao lại (0045); seed.sql + seed-demo.mjs (PR-2a D1)
  E2E_TK: tk('demo_e2e_tk', 'Demo E2E Thư ký TT', 'A3', 'TONG_HOP'),       // thư ký Thường trực (0047); spec thu-ky-tt cấp cờ lúc chạy rồi thu lại
  E2E_ANH: tk('demo_e2e_anh', 'Demo E2E Chuyên viên Ảnh', 'A3', 'TONG_HOP'), // ảnh hồ sơ (PR-2a C2); chỉ spec ca-nhan-anh đăng nhập
  E2E_TQ: tk('demo_e2e_tq', 'Demo E2E Toàn quyền', 'A3', 'CDS_CY'),      // tài khoản toàn quyền (0100); spec toan-quyen bật cờ lúc chạy rồi thu lại
  E2E_OWNER: tk('demo_e2e_owner', 'Demo E2E Chuyên viên Owner', 'A3', 'TONG_HOP'), // PR-2b b4-b6: A3 giữ quan_tri_kl (cờ tạm) là người theo dõi
  E2E_XEM: tk('demo_e2e_xem', 'Demo E2E Chỉ xem', 'A3', null, { position_title: 'Tài khoản xem thử' }), // tài khoản chỉ xem (0144, v3.38); spec xem-chi-xem — dòng 2 thực tế có thêm "(chỉ xem)"
  PCVP: tk('demo_pcvp', 'Demo Phó Chánh Văn phòng', 'A1', 'LANH_DAO_VAN_PHONG', { position_title: 'Phó Chánh Văn phòng (Phụ trách Tổng hợp)' }), // PR-2a C3: PCVP phụ trách cả Tổng hợp
};
