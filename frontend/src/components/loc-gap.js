// Điện thoại (≤ 600px): ô lọc, thanh sắp xếp và chú giải màu của màn danh sách gập sau nút "Lọc, sắp xếp" (v3.36, CAU-HOI V-13, DESIGN mục 17
// quy tắc 5 — bộ lọc sau một nút). Hàng lọc mang lớp co-gap (.kl-loc.co-gap) và chứa nút do nutLocHtml() dựng; nút chỉ hiện ở màn hẹp (styles/dien-thoai-gon.css), bấm
// nút đặt data-mo="1" trên hàng lọc để CSS hiện lại các ô. Màn rộng hơn 600px không đổi gì. Số ô lọc đang áp dụng ghi cạnh tên nút (demLoc — màn
// hình gọi sau mỗi lần vẽ danh sách) để khi đang gập vẫn biết danh sách đang bị lọc. Trạng thái mở không lưu lại: tải lại trang thì gập.
import { registerActions } from '../lib/actions.js';

export const nutLocHtml = () => '<button type="button" class="nut nho loc-nut" data-action="locGap" aria-expanded="false">Lọc, sắp xếp<span class="so-loc"></span></button>';

// Đếm ô chọn đang lọc (có giá trị) trong hàng lọc; ô sắp xếp (data-khong-dem) không tính.
export function demLoc(vung) {
  const so = vung?.querySelector('.loc-nut > .so-loc'); if (!so) return;
  const n = [...vung.querySelectorAll('select:not([data-khong-dem])')].filter((o) => o.value !== '').length;
  so.textContent = n ? ` (${n})` : '';
}

function locGap(_, el) {
  const vung = el?.closest('.co-gap'); if (!vung) return;
  const mo = vung.dataset.mo !== '1';
  vung.dataset.mo = mo ? '1' : '0';
  el.setAttribute('aria-expanded', String(mo));
}

export function mountLocGap() { registerActions({ locGap }); }
