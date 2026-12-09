// Nhật ký của bộ cài: một tệp văn bản trong thư mục dữ liệu của bộ cài, mọi dòng đi qua bộ che khoá (src/chung/che-giau.cjs).
// Người cài gửi tệp này cho người hỗ trợ khi gặp lỗi, nên tuyệt đối không ghi mã truy cập, mật khẩu hay mã kích hoạt.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { cheGiaTri } = require('../chung/che-giau.cjs');

const thanhChu = (p) => {
  if (p instanceof Error) return `${p.name}: ${p.message}${p.goc ? ` (${p.goc})` : ''}`;
  if (typeof p === 'string') return p;
  try { return JSON.stringify(p); } catch { return String(p); }
};

function taoNhatKy(thuMuc) {
  fs.mkdirSync(thuMuc, { recursive: true });
  const tep = path.join(thuMuc, 'nhat-ky.txt');
  const giuKin = new Set();   // giá trị cụ thể phải che (mật khẩu cơ sở dữ liệu vừa sinh, mã kích hoạt…)
  const sach = (van) => cheGiaTri(van, [...giuKin]);
  const ghi = (muc, phan) => {
    const dong = `${new Date().toISOString()} [${muc}] ${phan.map(thanhChu).join(' ')}`;
    try { fs.appendFileSync(tep, `${sach(dong)}\n`); } catch { /* đĩa đầy / không ghi được: bộ cài vẫn chạy */ }
  };
  return {
    tep,
    thuMuc,
    tin: (...phan) => ghi('tin', phan),
    loi: (...phan) => ghi('LOI', phan),
    giuKin: (giaTri) => { if (giaTri && String(giaTri).length >= 6) giuKin.add(String(giaTri)); },
    sach,
  };
}

module.exports = { taoNhatKy, thanhChu };
