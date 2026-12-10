// Đo bề rộng chữ Times New Roman để tính số dòng khi ô tự xuống dòng → chiều cao hàng trong tệp Excel (v3.41). Bảng bề rộng ký tự (phần nghìn cỡ chữ; chữ
// thường và chữ đậm; ký tự 32–126) lấy từ phông Liberation Serif — cùng số đo với Times New Roman — nên kết quả như nhau trên mọi máy và trong unit test
// (không cần canvas). Tiếng Việt: dấu thanh, dấu mũ không đổi bề rộng chữ cái gốc; riêng ơ, ư rộng hơn o, u một chút (dấu móc +40).
const THUONG = [250, 333, 408, 500, 500, 833, 778, 180, 333, 333, 500, 564, 250, 333, 250, 278, 500, 500, 500, 500, 500, 500, 500, 500, 500, 500, 278, 278, 564, 564, 564, 444, 921, 722, 667, 667,
  722, 611, 556, 722, 722, 333, 389, 722, 611, 889, 722, 722, 556, 722, 667, 556, 611, 722, 722, 944, 722, 722, 611, 333, 278, 333, 469, 500, 333, 444, 500, 444, 500, 444, 333, 500, 500, 278, 278,
  500, 278, 778, 500, 500, 500, 500, 333, 389, 278, 500, 500, 722, 500, 500, 444, 480, 200, 480, 541];
const DAM = [250, 333, 555, 500, 500, 1000, 833, 278, 333, 333, 500, 570, 250, 333, 250, 278, 500, 500, 500, 500, 500, 500, 500, 500, 500, 500, 333, 333, 570, 570, 570, 500, 930, 722, 667, 722,
  722, 667, 611, 778, 778, 389, 500, 778, 667, 944, 722, 778, 611, 778, 722, 556, 667, 722, 722, 1000, 722, 722, 667, 333, 278, 333, 581, 500, 333, 500, 556, 444, 556, 444, 333, 500, 556, 278, 333,
  556, 278, 833, 556, 500, 556, 556, 444, 389, 333, 556, 500, 722, 500, 500, 444, 394, 220, 394, 520];
const KHAC = { '…': 1000, '–': 500, '—': 1000, '“': 444, '”': 444, '‘': 333, '’': 333 };
const CAO_DONG = { 10: 12.75, 10.5: 13.5, 11: 15, 12: 15.75 };   // chiều cao một dòng chữ (pt) theo cỡ chữ

// Bề rộng (px ở 96 dpi) của chuỗi s, cỡ chữ co (pt); +5% dự phòng khác biệt cách đo của Excel.
export function rongChu(s, co, dam = false) {
  const bang = dam ? DAM : THUONG; let tong = 0;
  for (const ch of String(s).normalize('NFD')) {
    const m = ch.codePointAt(0);
    if (m >= 0x300 && m <= 0x36f) { if (m === 0x31b) tong += 40; continue; }
    const g = (ch === 'đ' ? 'd' : ch === 'Đ' ? 'D' : ch).codePointAt(0);
    tong += g >= 32 && g <= 126 ? bang[g - 32] : KHAC[ch] ?? 500;
  }
  return (tong / 1000) * co * (96 / 72) * 1.05;
}

// Số dòng khi xuống dòng tự động trong ô rộng `rong` đơn vị cột (7 px mỗi đơn vị, trừ lề ô).
export function soDong(text, rong, co, dam = false) {
  const cho = rong * 7 - 5; let tong = 0;
  for (const doan of String(text ?? '').split('\n')) {
    let dong = 1; let hien = 0;
    for (const tu of doan.match(/\S+\s*/g) || []) {
      let w = rongChu(tu, co, dam); let w0 = rongChu(tu.trimEnd(), co, dam);
      if (hien > 0 && hien + w0 > cho) { dong += 1; hien = 0; }
      while (w0 > cho) { dong += 1; w0 -= cho; w -= cho; }   // từ dài hơn cả ô
      hien += w;
    }
    tong += dong;
  }
  return Math.max(1, tong);
}

// Chiều cao hàng (pt) cho `dong` dòng chữ cỡ `co`; Excel giới hạn 409 pt.
export const caoHang = (dong, co, them = 4) => Math.min(409, Math.round((dong * (CAO_DONG[co] || co * 1.36) + them) * 100) / 100);
