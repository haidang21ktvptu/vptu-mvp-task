// Tên đơn vị, danh sách phòng MẶC ĐỊNH của bản build (v3.40 — docs/BO-CAI.md đợt 2): Văn phòng Tỉnh ủy Cao Bằng. Bản sản phẩm cho đơn vị khác đặt các
// biến môi trường VITE_DV_* lúc dựng (bộ cài thay chỗ giữ trong bản dựng sẵn bằng thông tin người cài nhập). Tệp này không dùng import.meta để
// vite.config.js và unit test (Node) cùng đọc được.
export const PHONG_MAC_DINH = [
  ['TONG_HOP', 'Phòng Tổng hợp', 'Tổng hợp'],
  ['HC_LT', 'Phòng Hành chính - Lưu trữ', 'HC-LT'],
  ['CDS_CY', 'Phòng Chuyển đổi số - Cơ yếu', 'CĐS-CY'],
  ['TAI_CHINH_DANG', 'Phòng Tài chính Đảng', 'Tài chính Đảng'],
  ['QUAN_TRI', 'Phòng Quản trị', 'Quản trị'],
];

export const MAC_DINH_DON_VI = {
  VITE_DV_TEN: 'Văn phòng Tỉnh ủy',                       // tên đơn vị dùng trong câu
  VITE_DV_TEN_DAY_DU: 'Văn phòng Tỉnh ủy Cao Bằng',       // tên đầy đủ (chân trang, bản in, phiếu bàn giao)
  VITE_DV_TIEU_DE: 'Tỉnh ủy Cao Bằng',                    // phần sau của tiêu đề thẻ trình duyệt
  VITE_DV_NHAN_DIEN: 'Tỉnh ủy Cao Bằng · Văn phòng Tỉnh ủy',   // dòng nhận diện ở màn đăng nhập và băng cổng thông tin
  VITE_DV_CAP_TREN: 'Tỉnh ủy Cao Bằng',                   // dòng trên của khối tên cơ quan ở dải đầu trang (có thể để trống)
  VITE_DV_DONG_DUOI: 'Văn phòng',                         // dòng dưới của khối tên cơ quan
  VITE_DV_HO_TRO: 'Phòng Chuyển đổi số – Cơ yếu, Văn phòng Tỉnh ủy',   // nơi hỗ trợ kỹ thuật (màn đăng nhập, chân cổng thông tin)
  VITE_DV_BIEU_TRUNG: 'Biểu trưng tỉnh Cao Bằng',         // chữ thay thế của ảnh biểu trưng
  VITE_DV_DIA_DANH: 'Cao Bằng',                           // địa danh ở dòng ngày tháng của văn bản
  VITE_DV_PHONG: JSON.stringify(PHONG_MAC_DINH),          // [[mã, tên, tên ngắn], …]
  VITE_GIAY_PHEP_MAY_CHU: '',                             // địa chỉ hàm giấy phép của hệ thống gốc (nhiều địa chỉ cách nhau dấu phẩy); trống = không kiểm (chính hệ thống gốc)
  VITE_GIAY_PHEP_MA_CAI_DAT: '',                          // mã cài đặt do hệ thống gốc cấp khi kích hoạt
};
