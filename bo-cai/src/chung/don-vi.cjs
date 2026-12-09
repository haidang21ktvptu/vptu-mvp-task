// Thông tin người cài nhập → cấu hình tên đơn vị, danh sách phòng của bản cài (các khoá VITE_DV_* mà giao diện đọc — frontend/src/lib/don-vi.js).
// Thuần logic, có unit test.
'use strict';

const TEN_DANG_NHAP_QUAN_TRI = 'quantri';
const DUOI_THU_DANG_NHAP = '@vptu.caobang.local';   // đuôi tên đăng nhập của hệ thống (người dùng không nhìn thấy; giữ nguyên để không đổi mã hệ thống)

function cauHinhDonVi(thongTin) {
  const t = thongTin || {};
  const ten = t.tenNgan || t.tenDonVi;
  return {
    VITE_DV_TEN: ten,                                                   // tên dùng trong câu ("Dành cho cán bộ …")
    VITE_DV_TEN_DAY_DU: t.tenDonVi,                                     // chân trang, bản in, phiếu bàn giao tài khoản
    VITE_DV_TIEU_DE: ten,                                               // tiêu đề thẻ trình duyệt
    VITE_DV_NHAN_DIEN: t.capTren ? `${t.capTren} · ${ten}` : t.tenDonVi,   // dòng nhận diện ở màn đăng nhập
    VITE_DV_CAP_TREN: t.capTren || '',                                  // dòng trên của khối tên ở dải đầu trang
    VITE_DV_DONG_DUOI: ten,                                             // dòng dưới của khối tên
    VITE_DV_HO_TRO: `Quản trị hệ thống của ${ten}`,
    VITE_DV_BIEU_TRUNG: `Biểu trưng ${ten}`,
    VITE_DV_DIA_DANH: t.diaDanh,
    VITE_DV_PHONG: (t.phong || []).map((p) => [p.ma, p.ten, p.ngan]),
  };
}

module.exports = { cauHinhDonVi, TEN_DANG_NHAP_QUAN_TRI, DUOI_THU_DANG_NHAP };
