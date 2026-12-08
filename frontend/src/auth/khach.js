// Chế độ KHÁCH của cổng thông tin (v3.39, migration 0147 — CAU-HOI X-5): chưa đăng nhập mà cổng đang mở thì vào thẳng ứng dụng ở chế độ chỉ xem —
// giao diện như của tài khoản chỉ xem (0144: không giao việc, cập nhật, sửa; không Quản trị), dải đầu có nút Đăng nhập. Trình duyệt đọc dữ liệu bằng mã
// truy cập ngắn hạn của tài khoản chỉ xem dành riêng cho khách do Edge Function cong-thong-tin cấp (lib/supabase.js gắn mã vào lệnh đọc); không có
// phiên Supabase Auth, không có mật khẩu nào ở trình duyệt. Mọi chốt nằm ở cơ sở dữ liệu: chốt ghi của tài khoản chỉ xem, và riêng tài khoản khách
// không đọc được tên đăng nhập, số điện thoại, ảnh hồ sơ của cán bộ (0147).
// Đường dẫn "/Dang-nhap" luôn là màn đăng nhập (kể cả khi cổng mở) — có lối "Xem không cần đăng nhập" quay lại.
import { COT_TAI_KHOAN } from '../lib/kl/cot.js';
import { supabase, datMaKhach, goiHamCongKhai, goiRpcCongKhai, MA_DU_AN } from '../lib/supabase.js';
import { $, show } from '../lib/dom.js';
import { state } from '../lib/state.js';
import { registerActions } from '../lib/actions.js';
import { KHOA_LUU, KHOA_CONG, conHan, docLuu, tuKetQua, choLamMoi } from '../lib/khach.js';
import { DUONG_DANG_NHAP, laDangNhap, tachDuong } from '../lib/tuyen.js';
import { loadAccountsCache, enterApp } from './session.js';
import { ghiDangNhap } from '../views/shell/duong-dan.js';
import { reloadCurrentView } from '../views/shell/index.js';
import { hienManCho } from '../views/shell/mo-dau.js';

const BASE = import.meta.env.BASE_URL;
const KIEM_CONG_MS = 5 * 60_000;   // trang khách đang mở: mỗi 5 phút hỏi lại cổng còn mở không
let ma = null;    // mã đang dùng: { access_token, het_han, id }
let hen = null;

const KHOA = `${KHOA_LUU}.${MA_DU_AN}`;   // mã của khách nhớ riêng từng dự án: mã của staging không đem dùng ở production (chung tên miền trang)
const luu = (k) => { try { if (k) sessionStorage.setItem(KHOA, JSON.stringify(k)); else sessionStorage.removeItem(KHOA); } catch { /* không có sessionStorage: chỉ giữ trong bộ nhớ */ } };
const docDaLuu = () => { try { return docLuu(sessionStorage.getItem(KHOA)); } catch { return null; } };
// Nhớ theo máy lần gần nhất thấy cổng mở hay đóng: lần sau mở trang, index.html hiện màn chờ thay cho màn đăng nhập trong lúc xin mã của khách.
const nhoCong = (mo) => { try { if (mo) localStorage.setItem(KHOA_CONG, '1'); else localStorage.removeItem(KHOA_CONG); } catch { /* trình duyệt chặn lưu trữ */ } };
const oManDangNhap = () => { const t = tachDuong(location.pathname, BASE); return Boolean(t && laDangNhap(t.duong)); };

// Cổng đang mở? Hàm SQL cong_thong_tin_mo (0147) cấp cho anon: nhanh, không phải chờ Edge Function khi cổng đóng. Gọi bằng khoá anon, không kèm mã
// của khách (mã đã hết hạn không làm hỏng câu hỏi). null = không hỏi được (mất mạng).
async function congMo() {
  const kq = await goiRpcCongKhai('cong_thong_tin_mo');
  if (typeof kq !== 'boolean') return null;
  nhoCong(kq);
  return kq;
}
// Xin mã mới: { k } khi được; { dong: true } khi cổng đóng; {} khi không hỏi được. khiMo: gọi ngay khi biết cổng mở, trước lúc chờ Edge Function.
async function xinMa(khiMo = null) {
  const mo = await congMo();
  if (mo === false) return { dong: true };
  if (mo === null) return {};
  if (khiMo) khiMo();
  const k = tuKetQua(await goiHamCongKhai('cong-thong-tin'));
  return k ? { k } : {};
}
function dat(k) {
  ma = k; datMaKhach(k?.access_token || null); luu(k);
  clearTimeout(hen); hen = k ? setTimeout(lamMoi, choLamMoi(k)) : null;
}
// Về màn đăng nhập (cổng vừa đóng, mã hết hạn mà không xin lại được).
function thoatKhach() { dat(null); location.replace(`${BASE}${DUONG_DANG_NHAP}`); }
async function lamMoi() {
  const kq = await xinMa();
  if (kq.k) { dat(kq.k); return true; }
  if (kq.dong || !conHan(ma, Date.now(), 0)) { thoatKhach(); return false; }
  clearTimeout(hen); hen = setTimeout(lamMoi, 60_000);   // mất mạng tạm thời, mã cũ còn hạn: thử lại sau
  return false;
}
// Cổng vừa đóng (Quản trị › Cổng thông tin): trang khách đang mở về màn đăng nhập, không chờ tới lúc mã hết hạn.
async function kiemCong() {
  if (ma && document.visibilityState === 'visible' && await congMo() === false) thoatKhach();
}
// Thẻ trình duyệt quay lại: mã hết hạn (máy ngủ lâu) thì xin mã mới rồi nạp lại màn đang xem; còn hạn thì hỏi lại cổng còn mở không.
function khiHien() {
  if (document.visibilityState !== 'visible' || !ma) return;
  if (conHan(ma)) kiemCong();
  else lamMoi().then((ok) => { if (ok) reloadCurrentView(); });
}

async function hoSoKhach(k) {
  datMaKhach(k.access_token);
  const { data, error } = await supabase.from('accounts_public').select(COT_TAI_KHOAN).eq('id', k.id).single();
  return !error && data?.chi_xem && !data.bi_khoa && !data.da_xoa ? data : null;
}

// Màn đăng nhập: hiện lối "Xem không cần đăng nhập" khi cổng đang mở (không chờ — màn đăng nhập hiện ngay).
export function hienLoiXemKhach() {
  const a = $('dnXemKhach'); if (!a) return;
  a.href = BASE;
  congMo().then((mo) => show('dnVeXem', mo === true));
}

// restoreSession gọi khi chưa có phiên đăng nhập. true = đã vào ứng dụng ở chế độ khách; false = hiện màn đăng nhập như cũ.
export async function vaoKhach() {
  if (oManDangNhap()) return false;
  let k = docDaLuu();
  let hoSo = k ? await hoSoKhach(k) : null;
  if (!hoSo) {   // chưa có mã, hoặc mã đã lưu hết tác dụng (cổng đóng rồi mở lại): xin mã mới một lần; biết cổng mở thì che màn đăng nhập bằng màn chờ
    k = (await xinMa(hienManCho)).k || null;
    hoSo = k ? await hoSoKhach(k) : null;
  }
  if (!hoSo) { dat(null); return false; }
  dat(k); nhoCong(true);
  // Hồ sơ của khách: tên hiển thị "Khách"; không dùng tuỳ chọn lưu trên tài khoản dùng chung (mỗi máy tự nhớ kiểu giao diện).
  state.user = { ...hoSo, full_name: 'Khách', position_title: '', tuy_chon: {}, khach: true };
  await loadAccountsCache();
  await enterApp();
  document.addEventListener('visibilitychange', khiHien);
  setInterval(kiemCong, KIEM_CONG_MS);
  // Đăng nhập ở thẻ khác của cùng trình duyệt: thẻ này tải lại để vào ứng dụng bằng phiên đăng nhập đó (không ở lại chế độ khách với phiên của người khác).
  supabase.auth.onAuthStateChange((suKien) => { if (suKien === 'SIGNED_IN') location.reload(); });
  return true;
}

// Nút "Đăng nhập" của khách: về màn đăng nhập, nhớ chức năng đang xem để đăng nhập xong mở lại đúng chức năng đó.
function dangNhapTuKhach() {
  dat(null);
  ghiDangNhap();
  location.reload();
}

export function initKhach() {
  registerActions({ dangNhapTuKhach });
}
