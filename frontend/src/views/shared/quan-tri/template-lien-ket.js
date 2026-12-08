// Markup thẻ "Liên kết xem" của Quản trị (v3.38, migration 0146 — CAU-HOI X-1): tạo liên kết để người không có tài khoản theo dõi nhiệm vụ, danh sách
// liên kết đã tạo, thu hồi. Chỉ quản trị hệ thống thấy thẻ; quyền thật ở các hàm lien_ket_xem_* của cơ sở dữ liệu.
export const quanTriLienKetTemplate = `
  <div class="bang">
    <div class="bang-dau"><h2>Liên kết xem không cần đăng nhập<span class="chu-phu">ai có liên kết đều xem được danh sách nhiệm vụ, không sửa được</span></h2></div>
    <p class="chu-phu" style="padding:10px 16px 0">Người mở liên kết thấy số liệu tổng hợp, danh sách và nội dung nhiệm vụ, chủ trì theo dõi, hạn xử lý, tình trạng. Không thấy minh chứng, tệp, ý kiến chỉ đạo, ghi chú, vướng mắc. Chỉ gửi cho người cần theo dõi; khi không còn cần thì thu hồi.</p>
    <form class="form-hang" data-submit="taoLienKetXem" novalidate>
      <div class="grow"><label for="lkxTen" class="nhan">Tên gợi nhớ (gửi cho ai, để làm gì)</label><input type="text" id="lkxTen" class="o-nhap nho" maxlength="120" placeholder="Ví dụ: Gửi Thường trực Tỉnh ủy theo dõi"></div>
      <div><label for="lkxPhamVi" class="nhan">Phạm vi</label><select id="lkxPhamVi" class="o-nhap nho"><option value="TAT_CA">Mọi nhiệm vụ</option><option value="KET_LUAN">Chỉ nhiệm vụ theo kết luận, thông báo, nghị quyết</option></select></div>
      <div><label for="lkxHetHan" class="nhan">Hạn dùng (để trống: không hết hạn)</label><input type="date" id="lkxHetHan" class="o-nhap nho"></div>
      <button type="submit" id="lkxTao" class="nut nho chinh">Tạo liên kết</button>
    </form>
    <div id="lkxMoi" class="luong-canh-bao hidden" role="status" style="margin:0 16px 12px"></div>
    <div class="bang-cuon"><table>
      <thead><tr><th>Tên gợi nhớ</th><th>Phạm vi</th><th>Hạn dùng</th><th>Người tạo</th><th class="so">Lượt xem</th><th>Tình trạng</th><th class="phai">Thao tác</th></tr></thead>
      <tbody id="lkxBody"><tr><td colspan="7" class="trong">Đang tải dữ liệu</td></tr></tbody></table></div>
  </div>
`;
