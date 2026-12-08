// Markup thẻ "Cổng thông tin" của Quản trị (v3.39, migration 0147 — CAU-HOI X-5): trạng thái cổng, nút Mở cổng / Đóng cổng, địa chỉ để gửi cho người cần
// xem. Chỉ quản trị hệ thống thấy thẻ; quyền thật ở Edge Function quan-tri-tai-khoan (mo_cong, dong_cong). Hệ quả của việc mở, đóng ghi ở hộp xác nhận.
export const quanTriCongTemplate = `
  <div class="bang">
    <div class="bang-dau"><h2>Cổng thông tin<span class="chu-phu">xem nhiệm vụ không cần đăng nhập</span></h2>
      <div class="bo-loc"><span id="congTrangThai" class="trang-thai tt-cho">Đang đóng</span>
        <button type="button" id="congMo" class="nut nho chinh hidden" data-action="moCongThongTin">Mở cổng</button>
        <button type="button" id="congDong" class="nut nho hidden" data-action="dongCongThongTin">Đóng cổng</button></div></div>
    <p class="chu-phu" style="padding:10px 16px 0">Khi cổng mở, ai biết địa chỉ dưới đây đều xem được nhiệm vụ mà không cần đăng nhập. Khách không giao việc, không cập nhật, không sửa được gì và không vào được Quản trị. Cán bộ có tài khoản bấm Đăng nhập ở góc trên để làm việc như thường.</p>
    <p class="mk-tam" style="padding:0 16px 16px"><input type="text" id="congDiaChi" class="o-nhap nho grow" readonly aria-label="Địa chỉ cổng thông tin">
      <button type="button" class="nut nho" data-action="saoChepDiaChiCong">Sao chép địa chỉ</button></p>
  </div>
`;
