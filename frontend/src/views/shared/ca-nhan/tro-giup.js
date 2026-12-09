// Trang Trợ giúp: hướng dẫn ngắn theo vai (mở từ bánh răng). Nội dung tĩnh, tiếng Việt; phần chung cho mọi vai ở cuối.
// v3.39: tài khoản chỉ xem (0144) và khách của cổng thông tin (0147) có phần riêng — không còn hiện hướng dẫn của chuyên viên.
// v3.39 (X-7): cổng thông tin trình bày theo khung cổng (thanh menu ngang, nút Kiểu giao diện) — phần của khách viết theo khung đó.
import { TEN_DON_VI } from '../../../lib/don-vi.js';   // v3.40: tên đơn vị theo cấu hình của bản build

const CHUNG = `
  <h3>Dải nhận diện</h3>
  <ul><li><b>Tìm</b> (kính lúp): gõ mã việc (NV-…) hoặc vài từ trong nội dung, Enter để mở danh sách nhiệm vụ đã lọc.</li>
  <li><b>Chuông</b>: số thông báo cần đồng chí xử lý chưa đọc (việc mới giao, chỉ đạo chờ phản hồi, đề nghị chờ duyệt, nhắc hạn); thẻ "Để biết" giữ các tin kết quả, thay đổi đã áp dụng. Tin gom theo từng việc; bấm một dòng để mở đúng việc, hoặc "Đánh dấu đã đọc" cho thẻ đang mở.</li>
  <li><b>Bánh răng</b>: hồ sơ cá nhân (ảnh, điện thoại), đổi mật khẩu, tuỳ chọn thông báo, trợ giúp và Đăng xuất.</li></ul>
  <h3>Mật khẩu</h3>
  <p>Mật khẩu mới phải có tối thiểu 8 ký tự, gồm cả chữ và số, khác mật khẩu tạm. Quên mật khẩu: liên hệ quản trị hệ thống (Phòng Chuyển đổi số – Cơ yếu) để được cấp mật khẩu tạm mới.</p>`;

const THEO_VAI = {
  A0: `<h3>Thường trực Tỉnh ủy</h3>
    <ul><li><b>Trung tâm điều hành</b>: việc quá hạn cần quyết, chỉ đạo đang chờ Văn phòng phản hồi, đề nghị từ chối chờ duyệt.</li>
    <li><b>Giao việc</b>: giao thẳng cho Chánh Văn phòng (ưu tiên Thường trực, có thể Hỏa tốc).</li>
    <li><b>Chỉ đạo đã gửi</b>: theo dõi phản hồi từng chỉ đạo. <b>Bản gọn</b> (bánh răng): ẩn xu hướng và thanh trái để đọc nhanh trên điện thoại.</li></ul>`,
  A1: `<h3>Lãnh đạo Văn phòng</h3>
    <ul><li><b>Điều hành hôm nay</b>: việc quá hạn trong phạm vi phụ trách, chỉ đạo Thường trực chờ mình, đề nghị từ chối chờ duyệt.</li>
    <li><b>Giao việc</b> ba bước: văn bản → nội dung, chủ trì theo dõi, hạn xử lý → xác nhận. Người nhận phải bấm "Đã nhận" (Hỏa tốc: trong 2 giờ làm việc).</li>
    <li><b>Phân công phụ trách</b> (Chánh Văn phòng, bánh răng): Phó Chánh Văn phòng phụ trách phòng nào, hiệu lực theo ngày. <b>Ngưỡng cảnh báo</b>: số ngày "sắp đến hạn", hạn phản hồi mặc định…</li></ul>`,
  A2: `<h3>Trưởng phòng</h3>
    <ul><li><b>Phòng tôi hôm nay</b>: việc của phòng theo khâu, việc quá hạn cần quyết, đề nghị từ chối của chuyên viên chờ duyệt.</li>
    <li><b>Giao việc trong phòng</b>: giao cho chuyên viên phòng mình; theo dõi kết quả nộp, trả lại nếu chưa đạt.</li></ul>`,
  A3: `<h3>Chuyên viên</h3>
    <ul><li><b>Việc của tôi</b>: việc mới cần bấm "Đã nhận", việc sắp đến hạn / quá hạn, chỉ đạo cần phản hồi.</li>
    <li>Mở một việc → cập nhật tiến độ, nộp minh chứng (số hiệu văn bản hoặc tệp), phản hồi chỉ đạo; đề nghị từ chối khi không đúng phạm vi (Trưởng phòng duyệt).</li>
    <li><b>Việc tôi đã giao</b>: việc mình giao hoặc nhập lên hệ thống, do cán bộ, phòng khác chủ trì theo dõi — xem tình hình để đôn đốc.</li></ul>`,
};

const CAC_MAN_XEM = `<li><b>Tổng quan</b>, <b>Toàn bộ nhiệm vụ</b>, <b>Theo văn bản</b>, <b>Báo cáo</b> và các màn xem của <b>Nhiệm vụ quý</b>: toàn bộ nhiệm vụ của ${TEN_DON_VI}.</li>
    <li>Bấm một nhiệm vụ để mở chi tiết: nội dung, hạn xử lý, tình trạng, lịch sử, ý kiến chỉ đạo, minh chứng và tệp đính kèm. Lọc, tìm, xuất Excel, in được như thường.</li>`;
const CHI_XEM = `<h3>Tài khoản chỉ xem</h3>
  <ul>${CAC_MAN_XEM}
    <li>Tài khoản này không giao việc, không cập nhật, không nộp minh chứng, không chỉ đạo.</li></ul>`;
const KHACH = `<h3>Xem không cần đăng nhập</h3>
  <ul>${CAC_MAN_XEM}
    <li>Chế độ này chỉ để xem. Muốn giao việc, cập nhật tiến độ, nộp minh chứng: bấm <b>Đăng nhập</b> ở góc trên bên phải và dùng tài khoản do ${TEN_DON_VI} cấp.</li></ul>
  <h3>Tìm và kiểu giao diện</h3>
  <ul><li><b>Ô tìm</b>: gõ mã việc (NV-…) hoặc vài từ trong nội dung, Enter để mở danh sách nhiệm vụ đã lọc.</li>
  <li><b>Kiểu giao diện</b>: kiểu màu, nền tối, cỡ chữ lớn; máy nào nhớ theo máy đó.</li></ul>`;

// user: hồ sơ người đang xem — khách của cổng thông tin và tài khoản chỉ xem có phần riêng; còn lại theo vai.
export const troGiupHtml = (roleGroup, user = null) => (user?.khach ? KHACH : (user?.chi_xem ? CHI_XEM : THEO_VAI[roleGroup] || '') + CHUNG);
