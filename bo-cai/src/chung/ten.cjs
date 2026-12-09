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
// Tên hiển thị (đơn vị, phòng, người) được ghép vào trang HTML và câu lệnh khởi tạo: không nhận ký tự có nghĩa trong HTML / chuỗi lệnh.
const KY_TU_CAM = /[<>&"'`\\]/;
const CAU_KY_TU_CAM = 'Không dùng các ký tự < > & " \' ` \\ trong tên.';
const gon = (s) => String(s || '').normalize('NFC').replace(/\s+/g, ' ').trim();
const TOI_DA_PHONG = 30;

// Danh sách phòng, ban: mỗi dòng một tên; muốn đặt tên ngắn riêng thì viết "Tên đầy đủ | Tên ngắn". Mã phòng do bộ cài đặt: P01, P02…
// Trả { ds: [{ ma, ten, ngan }], loi } — loi rỗng khi hợp lệ.
function tachPhong(van) {
  const dong = String(van || '').split(/\r?\n/).map(gon).filter(Boolean);
  if (!dong.length) return { ds: [], loi: 'Nhập ít nhất một phòng, ban (mỗi dòng một tên).' };
  if (dong.length > TOI_DA_PHONG) return { ds: [], loi: `Tối đa ${TOI_DA_PHONG} phòng, ban.` };
  const ds = []; const daCo = new Set();
  for (const d of dong) {
    const [ten, nganNhap] = d.split('|').map(gon);
    if (KY_TU_CAM.test(d.replace('|', ''))) return { ds: [], loi: `${CAU_KY_TU_CAM} (dòng "${d.slice(0, 40)}")` };
    if (ten.length < 2 || ten.length > 80) return { ds: [], loi: `Tên phòng dài từ 2 đến 80 ký tự (dòng "${d.slice(0, 40)}").` };
    const khoa = boDau(ten);
    if (daCo.has(khoa)) return { ds: [], loi: `Tên phòng bị lặp: "${ten}".` };
    daCo.add(khoa);
    const ngan = (nganNhap || ten.replace(/^Phòng\s+/i, '')).slice(0, 40);
    ds.push({ ma: `P${String(ds.length + 1).padStart(2, '0')}`, ten, ngan: ngan || ten });
  }
  return { ds, loi: '' };
}
const phongThanhVan = (ds) => (Array.isArray(ds) ? ds.map((p) => (p.ngan && p.ngan !== p.ten.replace(/^Phòng\s+/i, '') ? `${p.ten} | ${p.ngan}` : p.ten)).join('\n') : '');

// Trả { hopLe, loi: { truong: 'câu báo lỗi' }, sach } — sach là bản đã cắt khoảng trắng, dùng để lưu (sach.phong là danh sách đã tách).
function kiemThongTin(vao) {
  const v = vao || {};
  const tenDonVi = gon(v.tenDonVi);
  const phong = tachPhong(v.phong);
  const sach = {
    maKichHoat: String(v.maKichHoat || '').trim().toUpperCase(),
    tenDonVi,
    tenNgan: gon(v.tenNgan) || tenDonVi,
    capTren: gon(v.capTren),
    diaDanh: gon(v.diaDanh),
    phong: phong.ds,
    quanTri: gon(v.quanTri),
    tenDiaChi: String(v.tenDiaChi || '').trim().toLowerCase(),
    thu: String(v.thu || '').trim().toLowerCase(),
  };
  const loi = {};
  const ten = (truong, nhan, itNhat, nhieuNhat, batBuoc = true) => {
    const g = sach[truong];
    if (!g && !batBuoc) return;
    if (KY_TU_CAM.test(g)) loi[truong] = CAU_KY_TU_CAM;
    else if (g.length < itNhat || g.length > nhieuNhat) loi[truong] = `${nhan} dài từ ${itNhat} đến ${nhieuNhat} ký tự.`;
  };
  if (!MA_KICH_HOAT.test(sach.maKichHoat)) loi.maKichHoat = 'Mã kích hoạt gồm 8 đến 64 chữ, số hoặc gạch nối.';
  ten('tenDonVi', 'Tên đơn vị', 3, 120);
  ten('tenNgan', 'Tên gọi ngắn', 2, 60);
  ten('capTren', 'Tên cơ quan cấp trên', 3, 120, false);
  ten('diaDanh', 'Địa danh', 2, 40);
  ten('quanTri', 'Họ tên người quản trị', 3, 60);
  if (phong.loi) loi.phong = phong.loi;
  if (!TEN_DIA_CHI.test(sach.tenDiaChi)) loi.tenDiaChi = 'Tên địa chỉ dài 3 đến 40 ký tự, chỉ gồm chữ thường không dấu, số và gạch nối.';
  if (!THU.test(sach.thu)) loi.thu = 'Địa chỉ thư điện tử chưa đúng dạng.';
  return { hopLe: Object.keys(loi).length === 0, loi, sach };
}

// Chuỗi ngẫu nhiên chữ và số, bỏ các ký tự dễ nhầm (0 O 1 l I). Dùng cho mật khẩu cơ sở dữ liệu của dự án Supabase mới (32 ký tự, không ký tự đặc
// biệt để không phải mã hoá trong chuỗi kết nối) và mật khẩu tạm của tài khoản quản trị đầu tiên (12 ký tự — người quản trị phải đổi khi đăng nhập lần đầu).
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

// Mật khẩu tạm: 12 ký tự, chắc chắn có cả chữ và số (hệ thống đòi mật khẩu gồm chữ và số).
function matKhauTam() {
  for (;;) { const m = matKhauCsdl(12); if (/[0-9]/.test(m) && /[A-Za-z]/.test(m)) return m; }
}

module.exports = { boDau, goiYTenDiaChi, kiemThongTin, tachPhong, phongThanhVan, matKhauCsdl, matKhauTam, TEN_DIA_CHI, KY_TU_CAM };
