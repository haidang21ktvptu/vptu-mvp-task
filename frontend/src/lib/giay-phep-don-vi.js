// Kiểm giấy phép của bản ĐÃ CÀI Ở ĐƠN VỊ KHÁC (v3.40 — docs/BO-CAI.md đợt 1, SPEC GP-6). Bản của hệ thống gốc không có địa chỉ máy chủ giấy phép
// (VITE_GIAY_PHEP_MAY_CHU trống) nên không kiểm gì. Bản sản phẩm: mỗi lần mở, hỏi máy chủ giấy phép của hệ thống gốc bằng MÃ CÀI ĐẶT (không gửi mã
// kích hoạt, không gửi dữ liệu nào của đơn vị); kết quả tốt dùng lại 12 giờ. Bị khoá / hết hạn → dừng ở trang thông báo. Không hỏi được máy chủ
// (mất mạng) → cho dùng tiếp tối đa 14 ngày kể từ lần hỏi được gần nhất. Thuần — unit test frontend/tests/giay-phep.test.mjs.
export const KHOA_LUU = 'htqt.giay-phep';
const NHO_MS = 12 * 3600 * 1000;
const AN_HAN_MS = 14 * 24 * 3600 * 1000;
const CHO_MS = 12000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function docNho(luu) {
  try { const d = JSON.parse(luu.getItem(KHOA_LUU) || 'null'); return d && typeof d.luc === 'number' ? d : null; } catch { return null; }
}
function ghiNho(luu, d) { try { luu.setItem(KHOA_LUU, JSON.stringify(d)); } catch { /* trình duyệt không cho lưu: lần sau hỏi lại */ } }

// Nơi nhớ mặc định: localStorage của trình duyệt (trình duyệt cấm lưu thì docNho / ghiNho bỏ qua, lần sau hỏi lại máy chủ).
const LUU_TRINH_DUYET = { getItem: (k) => globalThis.localStorage.getItem(k), setItem: (k, v) => globalThis.localStorage.setItem(k, v) };
const goiMang = (diaChi, tuyChon) => globalThis.fetch(diaChi, tuyChon);

// Trả { duoc, lyDo?, hetHan? }. lyDo: 'khoa' | 'het-han' | 'khong-thay' | 'chua-kich-hoat' | 'mat-ket-noi'.
export async function kiemGiayPhep({ mayChu, maCaiDat, goi = goiMang, luu = LUU_TRINH_DUYET, bayGio = Date.now() }) {
  if (!mayChu) return { duoc: true };
  if (!UUID.test(String(maCaiDat || ''))) return { duoc: false, lyDo: 'chua-kich-hoat' };
  const nho = docNho(luu);
  const cungMa = nho && nho.ma === maCaiDat;
  if (cungMa && nho.hieuLuc && bayGio - nho.luc < NHO_MS && bayGio >= nho.luc) return { duoc: true, hetHan: nho.hetHan || null };
  const dung = new AbortController();
  const hen = setTimeout(() => dung.abort(), CHO_MS);   // máy chủ giấy phép không trả lời trong 12 giây thì coi như mất liên lạc
  try {
    const tl = await goi(mayChu, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ hanh_dong: 'kiem-tra', ma_cai_dat: maCaiDat }), signal: dung.signal });
    const d = await tl.json();
    if (!tl.ok || d?.ok !== true) throw new Error('máy chủ giấy phép không trả lời đúng');
    const kq = { ma: maCaiDat, luc: bayGio, hieuLuc: d.hieu_luc === true, lyDo: d.ly_do || null, hetHan: d.het_han || null };
    ghiNho(luu, kq);
    return kq.hieuLuc ? { duoc: true, hetHan: kq.hetHan } : { duoc: false, lyDo: kq.lyDo || 'khong-thay', hetHan: kq.hetHan };
  } catch {
    if (cungMa && !nho.hieuLuc) return { duoc: false, lyDo: nho.lyDo || 'khong-thay', hetHan: nho.hetHan || null };   // đang bị dừng: chờ máy chủ cho phép lại
    if (cungMa && bayGio - nho.luc > AN_HAN_MS) return { duoc: false, lyDo: 'mat-ket-noi' };
    return { duoc: true, hetHan: cungMa ? nho.hetHan || null : null };
  } finally {
    clearTimeout(hen);
  }
}

const CAU = {
  khoa: 'Giấy phép sử dụng của đơn vị đang bị khoá.',
  'het-han': 'Giấy phép sử dụng của đơn vị đã hết hạn.',
  'khong-thay': 'Hệ thống cấp phép không ghi nhận giấy phép của lần cài này.',
  'chua-kich-hoat': 'Bản cài này chưa được kích hoạt giấy phép.',
  'mat-ket-noi': 'Đã quá 14 ngày hệ thống không liên lạc được với máy chủ cấp phép.',
};
const thoat = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Trang thông báo khi không được dùng (thay toàn bộ thân trang; kiểu viết nội tuyến để không phụ thuộc tệp kiểu nào).
export function trangDungHtml({ lyDo, hetHan }, tenDonVi) {
  const han = lyDo === 'het-han' && hetHan ? ` Hạn dùng: ${thoat(String(hetHan).split('-').reverse().join('/'))}.` : '';
  return `<main style="max-width:620px;margin:12vh auto 0;padding:28px 32px;font:17px/1.6 system-ui,'Segoe UI',sans-serif;color:#14243B;background:#fff;border:1px solid #D8E1EC;border-top:4px solid #C92A1E;border-radius:12px">
<h1 style="margin:0 0 8px;font-size:24px;line-height:1.25">Hệ thống tạm dừng hoạt động</h1>
<p style="margin:0">${thoat(CAU[lyDo] || CAU['khong-thay'])}${han}</p>
<p style="margin:12px 0 0;color:#4F607A">Dữ liệu của ${thoat(tenDonVi)} vẫn còn nguyên. Quản trị hệ thống của đơn vị liên hệ nơi cung cấp bộ cài để được gia hạn hoặc mở lại; sau đó tải lại trang này.</p></main>`;
}
