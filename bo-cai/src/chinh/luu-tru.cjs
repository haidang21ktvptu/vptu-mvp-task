// Lưu trạng thái của bộ cài để chạy lại là làm tiếp, không tạo trùng:
//   trang-thai.json — thông tin đơn vị (không có mã kích hoạt), bước nào đã xong, kết quả từng bước (mã dự án, địa chỉ trang);
//   bi-mat.bin      — mã kích hoạt, mã truy cập Supabase, mật khẩu cơ sở dữ liệu, mật khẩu tạm của tài khoản quản trị; mã hoá bằng kho khoá của Windows (DPAPI, qua safeStorage
//                     của Electron) nên chỉ tài khoản Windows này trên máy này giải được. Không mã hoá được thì KHÔNG ghi ra đĩa (chỉ giữ
//                     trong bộ nhớ) — chạy lại sẽ phải cấp quyền lại.
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const PHIEN_BAN = 2;   // 2: bộ cài hoàn chỉnh (thêm thông tin đơn vị, các bước cài hệ thống) — trạng thái của bản thử (1) không dùng lại
const rong = () => ({ phienBan: PHIEN_BAN, thongTin: null, buoc: {}, ketQua: {} });

// maHoa: { coThe(): boolean, ma(chuoi): Buffer, giai(Buffer): string } — bộ chuyển của safeStorage (truyền vào để test bằng bản giả).
function taoLuuTru({ thuMuc, maHoa }) {
  fs.mkdirSync(thuMuc, { recursive: true });
  const tepTrangThai = path.join(thuMuc, 'trang-thai.json');
  const tepBiMat = path.join(thuMuc, 'bi-mat.bin');
  let biMatTrongBoNho = null;

  const ghiAnToan = (tep, noiDung) => {   // ghi ra tệp tạm rồi đổi tên: mất điện giữa chừng không làm hỏng tệp cũ
    const tam = `${tep}.tam`;
    fs.writeFileSync(tam, noiDung);
    fs.renameSync(tam, tep);
  };

  function docTrangThai() {
    try {
      const d = JSON.parse(fs.readFileSync(tepTrangThai, 'utf8'));
      if (d?.phienBan !== PHIEN_BAN) return rong();
      return { ...rong(), ...d, buoc: d.buoc || {}, ketQua: d.ketQua || {} };
    } catch { return rong(); }
  }
  const ghiTrangThai = (d) => ghiAnToan(tepTrangThai, JSON.stringify({ ...d, phienBan: PHIEN_BAN }, null, 2));
  function capNhat(sua) {
    const d = docTrangThai();
    const moi = sua(d) || d;
    ghiTrangThai(moi);
    return moi;
  }

  function docBiMat() {
    if (biMatTrongBoNho) return biMatTrongBoNho;
    try {
      if (maHoa.coThe() && fs.existsSync(tepBiMat)) biMatTrongBoNho = JSON.parse(maHoa.giai(fs.readFileSync(tepBiMat)));
    } catch { biMatTrongBoNho = null; }   // tệp hỏng hoặc đổi tài khoản Windows: coi như chưa có
    return biMatTrongBoNho || (biMatTrongBoNho = {});
  }
  function ghiBiMat(sua) {
    const d = { ...docBiMat() };
    const moi = sua(d) || d;
    biMatTrongBoNho = moi;
    if (maHoa.coThe()) ghiAnToan(tepBiMat, maHoa.ma(JSON.stringify(moi)));
    return moi;
  }

  function xoaHet() {
    biMatTrongBoNho = null;
    for (const t of [tepTrangThai, tepBiMat]) { try { fs.rmSync(t, { force: true }); } catch { /* bỏ qua */ } }
  }

  return { docTrangThai, ghiTrangThai, capNhat, docBiMat, ghiBiMat, xoaHet, luuDuocBiMat: () => maHoa.coThe(), tepTrangThai, tepBiMat };
}

module.exports = { taoLuuTru, PHIEN_BAN };
