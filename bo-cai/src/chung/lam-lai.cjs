// Người cài sửa thông tin sau khi một số bước đã xong: bước nào dùng thông tin đó phải làm lại (mọi bước đều chạy lại an toàn). Thuần logic — có unit test.
'use strict';

const SAU_GIAO_DIEN = ['giao-dien', 'kiem-dia-chi', 'ban-giao'];
const PHU_THUOC = Object.freeze({
  tenDonVi: ['khoi-tao', ...SAU_GIAO_DIEN],
  phong: ['khoi-tao', ...SAU_GIAO_DIEN],
  quanTri: ['khoi-tao', 'ban-giao'],
  tenNgan: SAU_GIAO_DIEN,
  capTren: SAU_GIAO_DIEN,
  diaDanh: SAU_GIAO_DIEN,
  tenDiaChi: ['trang', 'dang-nhap', ...SAU_GIAO_DIEN],
  thu: ['ban-giao'],
});
const KET_QUA_CUA_TRANG = ['pagesTen', 'pagesTenMien', 'pagesDiaChi', 'pagesDiaChiLan', 'pagesDaKiem'];
const KET_QUA_CUA_GIAY_PHEP = ['maCaiDat', 'giayPhepHetHan', 'mayChuGiayPhep'];

// cu, moi: thông tin đơn vị trước và sau khi sửa. Trả { buoc: [mã bước phải làm lại], xoaKetQua: [khoá kết quả phải bỏ] }.
function canLamLai(cu, moi, { doiMa = false, doiBieuTrung = false } = {}) {
  const buoc = new Set(); const xoaKetQua = new Set();
  if (cu) {
    for (const [truong, ds] of Object.entries(PHU_THUOC)) {
      if (JSON.stringify(cu[truong] ?? null) !== JSON.stringify(moi?.[truong] ?? null)) ds.forEach((b) => buoc.add(b));
    }
    if (buoc.has('trang')) KET_QUA_CUA_TRANG.forEach((k) => xoaKetQua.add(k));
  }
  if (doiMa) { ['kich-hoat', ...SAU_GIAO_DIEN].forEach((b) => buoc.add(b)); KET_QUA_CUA_GIAY_PHEP.forEach((k) => xoaKetQua.add(k)); }
  if (doiBieuTrung) SAU_GIAO_DIEN.forEach((b) => buoc.add(b));
  return { buoc: [...buoc], xoaKetQua: [...xoaKetQua] };
}

// Áp vào trạng thái đã lưu (sửa tại chỗ): bỏ dấu "xong" của các bước và các kết quả liên quan.
function apLamLai(trangThai, { buoc, xoaKetQua }) {
  for (const b of buoc) delete trangThai.buoc[b];
  for (const k of xoaKetQua) delete trangThai.ketQua[k];
  return trangThai;
}

module.exports = { canLamLai, apLamLai };
