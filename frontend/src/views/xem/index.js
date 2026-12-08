// Trang Xem (v3.38, migration 0146 — CAU-HOI X-1): theo dõi nhiệm vụ không cần đăng nhập, mở bằng liên kết có mã "…/Xem#k=<mã>".
// Không có phiên đăng nhập: trang gọi đúng MỘT hàm xem_cong_khai(mã) bằng khoá anon; cơ sở dữ liệu kiểm mã và chỉ trả các cột dành cho trang này
// (không tệp minh chứng, chỉ đạo, ghi chú, vướng mắc). Mã chỉ giữ trong bộ nhớ và trên thanh địa chỉ (phần sau dấu # không gửi lên máy chủ trang).
import { supabase } from '../../lib/supabase.js';
import { $, show } from '../../lib/dom.js';
import { laDuongXem, docMa, locDs } from '../../lib/xem.js';
import { boManCho } from '../shell/mo-dau.js';
import { khungHtml, thanHtml, danhSachHtml, demHtml, khongHopLeHtml, loiTaiHtml } from './ve.js';

const LOC_TRONG = { tim: '', loai: null, vanBan: '', tinhTrang: '' };
const x = { ma: '', kq: null, loc: { ...LOC_TRONG }, dangMo: new Set(), henTim: null };

// Đang ở đường dẫn "…/Xem" (không phân biệt chữ hoa / thường)?
export const laTrangXem = () => laDuongXem(location.pathname, import.meta.env.BASE_URL);

const dsLoc = () => locDs(x.kq.nhiem_vu, x.loc);
const coLoc = () => Boolean(x.loc.tim || x.loc.vanBan || x.loc.tinhTrang || x.loc.loai != null);

function ve() {
  $('xemThan').innerHTML = thanHtml(x.kq, x.loc, dsLoc(), x.dangMo);
}
// Gõ tìm: chỉ vẽ lại danh sách và dòng đếm (ô đang gõ giữ nguyên).
function veDanhSach() {
  const ds = dsLoc();
  $('xemDs').innerHTML = danhSachHtml(ds, coLoc(), x.dangMo);
  const dem = document.querySelector('#xemThan .xem-dem');
  if (dem) dem.textContent = demHtml(ds.length, x.kq.nhiem_vu.length, coLoc());
}

async function tai() {
  if (!x.ma) { x.kq = null; $('xemThan').innerHTML = khongHopLeHtml(true); return; }
  if (!x.kq) $('xemThan').innerHTML = '<p class="trong">Đang tải số liệu…</p>';
  const { data, error } = await supabase.rpc('xem_cong_khai', { p_ma: x.ma });
  if (error) { $('xemThan').innerHTML = loiTaiHtml(); return; }
  if (!data?.hop_le) { x.kq = null; $('xemThan').innerHTML = khongHopLeHtml(false); return; }
  x.kq = { ...data, nhiem_vu: data.nhiem_vu || [] };
  ve();
}

function khiBam(e) {
  const el = e.target.closest('[data-xem]');
  if (!el) return;
  const viec = el.dataset.xem;
  if (viec === 'tai-lai') { tai(); return; }
  if (!x.kq) return;
  if (viec === 'tt') { x.loc.tinhTrang = el.dataset.tt || ''; ve(); return; }
  if (viec === 'loai') { x.loc.loai = x.loc.loai === el.dataset.loai ? null : el.dataset.loai; x.loc.vanBan = ''; ve(); return; }
  if (viec === 'bo-loc') { x.loc = { ...LOC_TRONG }; ve(); return; }
  if (viec === 'mo') {   // mở / thu gọn nội dung đầy đủ của một nhiệm vụ tại chỗ (nút là mã nhiệm vụ; bấm phần nội dung đang rút gọn cũng mở)
    const ma = el.dataset.ma; const mo = !x.dangMo.has(ma);
    if (mo) x.dangMo.add(ma); else x.dangMo.delete(ma);
    const dong = el.closest('tr');
    dong.querySelector('.xem-nd.cat')?.classList.toggle('mo', mo);
    dong.querySelector('.xem-phu')?.classList.toggle('hidden', !mo);
    dong.querySelector('button[data-xem="mo"]')?.setAttribute('aria-expanded', String(mo));
  }
}
function khiDoi(e) {
  if (!x.kq) return;
  const { id, value } = e.target;
  if (id === 'xemLoai') { x.loc.loai = value || null; x.loc.vanBan = ''; ve(); }
  else if (id === 'xemVb') { x.loc.vanBan = value; ve(); }
  else if (id === 'xemTt') { x.loc.tinhTrang = value; ve(); }
}
function khiGo(e) {
  if (e.target.id !== 'xemTim' || !x.kq) return;
  x.loc.tim = e.target.value;
  clearTimeout(x.henTim); x.henTim = setTimeout(veDanhSach, 200);
}
// Dán một liên kết khác vào cùng thẻ trình duyệt (chỉ đổi phần sau dấu #): đọc lại mã, tải lại.
function khiDoiMa() {
  x.ma = docMa(location.hash); x.kq = null; x.loc = { ...LOC_TRONG }; x.dangMo.clear();
  tai();
}

// Mở trang Xem thay cho màn đăng nhập (main.js gọi khi đường dẫn là "…/Xem").
export async function moTrangXem() {
  x.ma = docMa(location.hash);
  show('loginSection', false); show('appShell', false);
  document.title = 'Theo dõi thực hiện nhiệm vụ — Tỉnh ủy Cao Bằng';
  document.body.insertAdjacentHTML('afterbegin', khungHtml());
  const trang = $('xemSection');
  trang.addEventListener('click', khiBam);
  trang.addEventListener('change', khiDoi);
  trang.addEventListener('input', khiGo);
  window.addEventListener('hashchange', khiDoiMa);
  boManCho();
  await tai();
}
