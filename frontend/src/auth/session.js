// Vòng đời phiên: nạp danh bạ, vào app, đăng xuất, khôi phục phiên khi tải lại trang.
import { COT_TAI_KHOAN } from '../lib/kl/cot.js';
import { supabase, sessionStorageKey } from '../lib/supabase.js';
import { show, showInlineError } from '../lib/dom.js';
import { state } from '../lib/state.js';
import { initUserInterface } from '../views/shell/index.js';
import { loadCauHinhKl } from '../lib/kl/du-lieu.js';
import { napDanhMuc as napDanhMucNvq, nq } from '../lib/nvq/du-lieu.js';
import { batDemPhien, tatDemPhien, phienDaQuaHan, soPhut } from './het-phien.js';
import { CAU_HET_PHIEN } from '../lib/het-phien.js';
import { ghiDangNhap, boMaTruocKhiThoat } from '../views/shell/duong-dan.js';
import { DUONG_DANG_NHAP } from '../lib/tuyen.js';
import { hienManCho, boManCho } from '../views/shell/mo-dau.js';   // v3.36 (V-12): màn chờ tới khi khung ứng dụng hiện

// Hook cho các tính năng gắn thêm khi phiên bắt đầu/kết thúc (realtime ở PR c của GĐ4).
const hooks = { onEnter: [], onLeave: [] };
export function onSessionEnter(fn) { hooks.onEnter.push(fn); }
export function onSessionLeave(fn) { hooks.onLeave.push(fn); }

// Danh bạ dùng cho mọi danh sách cán bộ (chọn người, cây phân cấp, KPI, nhắn tin). Tài khoản hệ thống
// (is_system, ví dụ smoke_test sau phát hành) bị lọc ngay tại đây nên không xuất hiện ở đâu cả.
// v3.38: tài khoản chỉ xem (0144 — không nhận việc, không giao việc) và tài khoản đã xoá (0145) cũng không vào danh bạ; giữ riêng ở
// state.accountsAn để việc, lịch sử cũ vẫn hiện tên (findAccount).
export async function loadAccountsCache() {
  const { data } = await supabase.from('accounts_public').select(COT_TAI_KHOAN);
  if (!data) return;
  const an = (a) => a.chi_xem || a.da_xoa;
  state.accounts = data.filter((a) => !a.is_system && !an(a));
  state.accountsAn = data.filter((a) => !a.is_system && an(a)).map((a) => (a.da_xoa ? { ...a, full_name: `${a.full_name} (đã xoá)` } : a));
}

export async function enterApp() {
  hienManCho();   // vừa đặt xong mật khẩu mới: che màn đăng nhập trong lúc nạp cấu hình (đăng nhập / tải lại trang thì đã có màn chờ)
  show('changePasswordModal', false);
  nq.quyen = {}; nq.daNap = false; nq.kyChon = '';   // v3.35: tài khoản khác đăng nhập trên cùng máy — quyền phân hệ Nhiệm vụ quý đọc lại
  await Promise.all([
    loadCauHinhKl().catch(() => null),   // không đọc được cấu hình: menu theo mặc định (0086: chuyên viên chưa có mục phòng)
    napDanhMucNvq().catch(() => null),   // v3.35: quyền quản lý danh mục quý → mục "Quản lý danh mục quý" trên menu
  ]);
  initUserInterface();
  hooks.onEnter.forEach((fn) => fn());
  if (!state.user?.khach) batDemPhien(() => hooks.onLeave.forEach((fn) => fn()));   // v3.15.1: tự đăng xuất khi không thao tác (lib/het-phien.js); v3.39: khách không có phiên để hết
}

export async function handleLogout() {
  tatDemPhien();
  hooks.onLeave.forEach((fn) => fn());
  const { error } = await supabase.auth.signOut();
  if (error) {
    // Mất mạng: supabase-js giữ nguyên phiên cục bộ khi máy chủ không huỷ được.
    // Tự xoá khoá phiên để máy dùng chung không còn đăng nhập.
    localStorage.removeItem(sessionStorageKey());
  }
  location.replace(`${import.meta.env.BASE_URL}${DUONG_DANG_NHAP}`);   // v3.29: về "/Dang-nhap" — người đăng nhập sau không vào chức năng của người trước
}

// Khôi phục phiên do Supabase Auth lưu (localStorage) khi tải lại trang.
// v3.39 (0147): chưa đăng nhập mà cổng thông tin đang mở → vaoKhach() đưa vào ứng dụng ở chế độ khách (auth/khach.js); không thì màn đăng nhập như cũ.
export async function restoreSession(startSession, vaoKhach = null, hienLoiXemKhach = null) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    if (vaoKhach && await vaoKhach()) return;
    boManCho(); ghiDangNhap();   // v3.29: chưa đăng nhập → "/Dang-nhap" (nhớ chức năng đang mở)
    if (hienLoiXemKhach) hienLoiXemKhach();
    return;
  }
  if (phienDaQuaHan()) {   // treo qua đêm rồi mở lại: coi như hết phiên, không vào app, giải thích ngay trên màn đăng nhập
    tatDemPhien();
    await supabase.auth.signOut({ scope: 'local' });
    boManCho(); boMaTruocKhiThoat(); ghiDangNhap();   // như tự đăng xuất: giữ chức năng, không giữ mã việc
    showInlineError('loginError', CAU_HET_PHIEN(soPhut()));
    if (hienLoiXemKhach) hienLoiXemKhach();
    return;
  }
  await startSession(session);
}
