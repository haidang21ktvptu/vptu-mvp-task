// Đọc kết quả in ra của wrangler (công cụ chính hãng của Cloudflare). Wrangler in cho người đọc chứ không có định dạng máy ổn định, nên mọi
// chỗ dò chữ gom về đây và có unit test theo mẫu in thật.
'use strict';

const BO_MAU = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*[A-Za-z]`, 'g');   // mã màu ANSI (ESC [ … chữ cái)
const sach = (van) => String(van || '').replace(BO_MAU, '');

// Địa chỉ trang đồng ý mà `wrangler login --browser=false` in ra.
function timDiaChiDangNhap(van) {
  const m = sach(van).match(/https:\/\/dash\.cloudflare\.com\/oauth2\/auth\?[^\s"'<>]+/);
  return m ? m[0] : null;
}

const daDangNhap = (van) => /Successfully logged in/i.test(sach(van));
const whoamiDaDangNhap = (van) => /You are logged in/i.test(sach(van));   // câu của `wrangler whoami` khi có phiên
const chuaDangNhap = (van) => /not authenticated|You are not logged in|wrangler login|In a non-interactive environment/i.test(sach(van));
const hetGioDangNhap = (van) => /Timed out waiting for authorization|timed out/i.test(sach(van));
const canXacNhanThu = (van) => /verify your email|email address.*verif/i.test(sach(van));

// Mã tài khoản Cloudflare (32 ký tự hệ 16) trong kết quả `wrangler whoami`. Nhiều tài khoản → trả tất cả để bộ cài chọn.
function timMaTaiKhoan(van) {
  const kq = new Set();
  for (const m of sach(van).matchAll(/\b[0-9a-f]{32}\b/g)) kq.add(m[0]);
  return [...kq];
}

// Địa chỉ *.pages.dev trong kết quả tạo dự án / đưa trang lên. Trả mọi địa chỉ theo thứ tự xuất hiện.
function timDiaChiPages(van) {
  return [...sach(van).matchAll(/https:\/\/[a-z0-9][a-z0-9.-]*\.pages\.dev/g)].map((m) => m[0]);
}

// Địa chỉ chính của dự án (<tên>.pages.dev, không kèm mã lần đưa lên ở đầu). Ưu tiên địa chỉ ngắn nhất.
function diaChiChinh(dsDiaChi) {
  return [...(dsDiaChi || [])].sort((a, b) => a.split('.').length - b.split('.').length || a.length - b.length)[0] || null;
}

const duAnDaCo = (van) => /already exists|A project with this name already exists|8000002/i.test(sach(van));

// `wrangler pages project list` in bảng: cột 1 là tên dự án, cột 2 là các tên miền của dự án (<tên>.pages.dev; Cloudflare tự thêm đuôi khi
// tên đó đã có người dùng). Trả [{ ten, tenMien: [...] }].
function dsDuAnPages(van) {
  const ds = [];
  for (const dong of sach(van).split(/\r?\n/)) {
    const o = dong.split(/[│|]/).map((s) => s.trim());
    if (o.length < 4 || !/^[a-z0-9][a-z0-9-]{0,57}$/.test(o[1])) continue;   // bỏ dòng kẻ, dòng tiêu đề ("Project Name" có chữ hoa và dấu cách)
    ds.push({ ten: o[1], tenMien: o[2].split(/[,\s]+/).filter((s) => /^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/.test(s)) });
  }
  return ds;
}

module.exports = { sach, timDiaChiDangNhap, daDangNhap, whoamiDaDangNhap, chuaDangNhap, hetGioDangNhap, canXacNhanThu, timMaTaiKhoan, timDiaChiPages, diaChiChinh, duAnDaCo, dsDuAnPages };
