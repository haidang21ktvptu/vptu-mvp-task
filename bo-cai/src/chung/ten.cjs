// Kiểm tra và chuẩn hoá thông tin người cài nhập (màn "Thông tin đơn vị"). Thuần logic, không phụ thuộc Electron — có unit test.
'use strict';
const { randomBytes } = require('node:crypto');

const BO_DAU = [
  ['aàáảãạăằắẳẵặâầấẩẫậ', 'a'], ['eèéẻẽẹêềếểễệ', 'e'], ['iìíỉĩị', 'i'], ['oòóỏõọôồốổỗộơờớởỡợ', 'o'],
  ['uùúủũụưừứửữự', 'u'], ['yỳýỷỹỵ', 'y'], ['đ', 'd'],
];
function boDau(s) {
  let kq = String(s || '').normalize('NFC').toLowerCase();
  for (const [nhom, thay] of BO_DAU) kq = kq.replace(new RegExp(`[${nhom}]`, 'g'), thay);
  return kq;
}

// Tên địa chỉ (tên dự án Cloudflare Pages, thành <tên>.pages.dev): chữ thường không dấu, số, gạch nối; 3–40 ký tự; không bắt đầu / kết thúc
// bằng gạch nối. Cloudflare cho tới 58 ký tự, bộ cài giữ 40 cho dễ đọc.
const TEN_DIA_CHI = /^[a-z0-9](?:[a-z0-9-]{1,38})[a-z0-9]$/;
const goiYTenDiaChi = (ten) => boDau(ten).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');

const THU = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MA_KICH_HOAT = /^[A-Za-z0-9-]{8,64}$/;

// Trả { hopLe, loi: { truong: 'câu báo lỗi' }, sach } — sach là bản đã cắt khoảng trắng, dùng để lưu.
function kiemThongTin(vao) {
  const v = vao || {};
  const sach = {
    maKichHoat: String(v.maKichHoat || '').trim(),
    tenDonVi: String(v.tenDonVi || '').trim().replace(/\s+/g, ' '),
    tenDiaChi: String(v.tenDiaChi || '').trim().toLowerCase(),
    thu: String(v.thu || '').trim().toLowerCase(),
  };
  const loi = {};
  if (!MA_KICH_HOAT.test(sach.maKichHoat)) loi.maKichHoat = 'Mã kích hoạt gồm 8 đến 64 chữ, số hoặc gạch nối.';
  if (sach.tenDonVi.length < 3 || sach.tenDonVi.length > 120) loi.tenDonVi = 'Tên đơn vị dài từ 3 đến 120 ký tự.';
  if (!TEN_DIA_CHI.test(sach.tenDiaChi)) loi.tenDiaChi = 'Tên địa chỉ dài 3 đến 40 ký tự, chỉ gồm chữ thường không dấu, số và gạch nối.';
  if (!THU.test(sach.thu)) loi.thu = 'Địa chỉ thư điện tử chưa đúng dạng.';
  return { hopLe: Object.keys(loi).length === 0, loi, sach };
}

// Mật khẩu cơ sở dữ liệu của dự án Supabase mới: 32 ký tự chữ và số (không ký tự đặc biệt để không phải mã hoá trong chuỗi kết nối).
const BANG_CHU = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
function matKhauCsdl(doDai = 32) {
  let kq = '';
  while (kq.length < doDai) {
    for (const b of randomBytes(doDai)) {
      if (b < 228 && kq.length < doDai) kq += BANG_CHU[b % BANG_CHU.length];   // 228 = 4 × 57: bỏ phần dư để phân bố đều
    }
  }
  return kq;
}

module.exports = { boDau, goiYTenDiaChi, kiemThongTin, matKhauCsdl, TEN_DIA_CHI };
