// Đọc GÓI SẢN PHẨM đi kèm trong tệp cài (thư mục san-pham/ do san-pham/dung.mjs dựng): bảng kê, tệp migration, mã các Edge Function, giao diện dựng
// sẵn, mã nguồn nén. Chỉ đọc đĩa — có unit test.
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const tepTrong = (thuMuc, goc = thuMuc) => fs.readdirSync(thuMuc, { withFileTypes: true }).flatMap((m) => (m.isDirectory() ? tepTrong(path.join(thuMuc, m.name), goc)
  : [path.relative(goc, path.join(thuMuc, m.name)).split(path.sep).join('/')]));

function taoGoiSanPham({ thuMuc }) {
  let banKe = null;
  const tepBanKe = path.join(thuMuc, 'san-pham.json');
  const thuMucGiaoDien = path.join(thuMuc, 'giao-dien');
  const tepMaNguon = path.join(thuMuc, 'ma-nguon.zip');

  function docBanKe() {
    if (banKe) return banKe;
    let d;
    try { d = JSON.parse(fs.readFileSync(tepBanKe, 'utf8')); } catch { throw new Error('Tệp cài thiếu gói sản phẩm (san-pham.json). Hãy tải lại tệp cài.'); }
    if (!Array.isArray(d?.csdl) || !d.csdl.length || !Array.isArray(d?.ham) || !d.phienBan) throw new Error('Gói sản phẩm trong tệp cài không đúng dạng. Hãy tải lại tệp cài.');
    banKe = d;
    return d;
  }

  return {
    thuMucGiaoDien, tepMaNguon,
    banKe: docBanKe,
    // Kiểm nhanh gói có đủ phần: bảng kê, mọi tệp migration, mã từng hàm, trang chính của giao diện, mã nguồn nén.
    kiem() {
      const d = docBanKe();
      const thieu = [];
      for (const m of d.csdl) if (!fs.existsSync(path.join(thuMuc, 'csdl', m.tep))) thieu.push(`csdl/${m.tep}`);
      for (const h of d.ham) if (!fs.existsSync(path.join(thuMuc, 'ham', h.ten, 'index.ts'))) thieu.push(`ham/${h.ten}/index.ts`);
      if (!fs.existsSync(path.join(thuMucGiaoDien, 'index.html'))) thieu.push('giao-dien/index.html');
      if (!fs.existsSync(tepMaNguon)) thieu.push('ma-nguon.zip');
      if (thieu.length) throw new Error(`Gói sản phẩm trong tệp cài thiếu ${thieu.length} tệp (ví dụ ${thieu[0]}). Hãy tải lại tệp cài.`);
      return { phienBan: d.phienBan, commit: d.commit || '', soCsdl: d.csdl.length, soHam: d.ham.length, soTepGiaoDien: d.giaoDien?.soTep || 0 };
    },
    // Nội dung một tệp migration (tên lấy từ bảng kê; chỉ lấy tên tệp, không nhận đường dẫn).
    docCsdl: (tep) => fs.readFileSync(path.join(thuMuc, 'csdl', path.basename(tep))),
    // Các tệp mã của một hàm: [{ ten: 'index.ts', noiDung: Buffer }] — tên là đường dẫn tương đối trong thư mục hàm.
    tepHam(ten) {
      if (!docBanKe().ham.some((h) => h.ten === ten)) throw new Error(`Gói sản phẩm không có hàm ${ten}.`);
      const goc = path.join(thuMuc, 'ham', ten);
      return tepTrong(goc).sort().map((t) => ({ ten: t, noiDung: fs.readFileSync(path.join(goc, t)) }));
    },
  };
}

module.exports = { taoGoiSanPham };
