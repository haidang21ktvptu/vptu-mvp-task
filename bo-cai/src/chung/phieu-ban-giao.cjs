// Phiếu bàn giao hệ thống cho đơn vị (bộ cài ghi vào thư mục bàn giao sau khi cài xong): địa chỉ, tài khoản quản trị và mật khẩu tạm, nơi đặt cơ sở
// dữ liệu và giao diện, việc cần làm tiếp, giới hạn của gói miễn phí. Thuần logic (sinh HTML để in) — có unit test.
'use strict';
const { thoatHtml } = require('./giao-dien.cjs');

const ngayVN = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; };

// vao: { tenDonVi, diaChi, quanTri: { tenDangNhap, hoTen, matKhauTam|null }, thu, supabaseDuAn, supabaseVung, pagesTen, phienBan, giayPhepHetHan, soLich, soPhong, lucCai }
function htmlPhieu(vao) {
  const v = vao || {};
  const e = thoatHtml;
  const mk = v.quanTri?.matKhauTam
    ? `<code>${e(v.quanTri.matKhauTam)}</code> <span class="phu">Mật khẩu tạm: hệ thống buộc đổi ngay lần đăng nhập đầu; đổi xong thì mật khẩu này hết tác dụng.</span>`
    : '<span class="phu">Người quản trị đã đổi mật khẩu. Quên mật khẩu thì liên hệ đơn vị cung cấp bộ cài để được hướng dẫn đặt lại.</span>';
  const han = v.giayPhepHetHan ? `đến hết ngày ${e(ngayVN(v.giayPhepHetHan))}` : 'không thời hạn';
  const lich = v.soLich > 0 ? 'Đã đặt lịch chạy hằng ngày lúc 07:30 (cảnh báo, bản tin sáng, nhắc nhiệm vụ quý, chụp số liệu).'
    : '<b>Chưa đặt được lịch chạy hằng ngày</b> (cảnh báo tự động chưa chạy). Báo cho đơn vị cung cấp bộ cài để được hướng dẫn.';
  return `<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><title>Phiếu bàn giao Hệ thống quản trị nhiệm vụ: ${e(v.tenDonVi)}</title>
<style>
  body { font: 15px/1.55 'Segoe UI', Arial, sans-serif; color: #14243B; max-width: 820px; margin: 28px auto; padding: 0 24px; }
  h1 { font-size: 22px; margin: 0 0 4px; } h2 { font-size: 16px; margin: 22px 0 6px; border-bottom: 1px solid #D8E1EC; padding-bottom: 4px; }
  table { border-collapse: collapse; width: 100%; } td { padding: 6px 8px; border: 1px solid #D8E1EC; vertical-align: top; } td:first-child { width: 34%; color: #4F607A; }
  code { font: 15px Consolas, monospace; background: #F4F7FB; border: 1px dashed #B8C6D8; border-radius: 4px; padding: 1px 6px; }
  .phu { color: #4F607A; font-size: 13px; } li { margin: 3px 0; } @media print { body { margin: 0; } a { color: inherit; text-decoration: none; } }
</style></head><body>
<h1>Phiếu bàn giao Hệ thống quản trị nhiệm vụ</h1>
<p class="phu">Đơn vị: ${e(v.tenDonVi)}. Ngày cài: ${e(ngayVN(v.lucCai))}. Phiên bản: ${e(v.phienBan)}. Phiếu có mật khẩu tạm, đề nghị giữ kín cho tới khi người quản trị đã đổi mật khẩu.</p>

<h2>1. Địa chỉ và tài khoản quản trị</h2>
<table>
<tr><td>Địa chỉ truy cập</td><td><a href="${e(v.diaChi)}">${e(v.diaChi)}</a></td></tr>
<tr><td>Tên đăng nhập quản trị</td><td><code>${e(v.quanTri?.tenDangNhap)}</code> (${e(v.quanTri?.hoTen)})</td></tr>
<tr><td>Mật khẩu</td><td>${mk}</td></tr>
<tr><td>Giấy phép sử dụng</td><td>${han}</td></tr>
</table>

<h2>2. Việc cần làm tiếp</h2>
<ol>
<li>Mở địa chỉ truy cập, đăng nhập bằng tài khoản quản trị, đổi mật khẩu.</li>
<li>Vào <b>Quản trị › Tài khoản và cờ</b>, bấm <b>Tạo tài khoản</b> cho lãnh đạo và cán bộ của ${e(String(v.soPhong || ''))} phòng, ban. Mỗi người nhận một mật khẩu tạm và phải đổi ở lần đăng nhập đầu.</li>
<li>Vào <b>Quản trị › Phân công phụ trách</b> để ghi lãnh đạo nào phụ trách phòng nào.</li>
<li>Cất phiếu này và thư mục bàn giao ở nơi an toàn; ghi lại thư điện tử và mật khẩu của hai tài khoản nêu ở mục 3.</li>
</ol>

<h2>3. Hệ thống đặt ở đâu</h2>
<table>
<tr><td>Cơ sở dữ liệu, đăng nhập</td><td>Supabase, dự án <code>${e(v.supabaseDuAn)}</code>${v.supabaseVung ? ` (vùng ${e(v.supabaseVung)})` : ''}. Quản lý tại https://supabase.com/dashboard bằng thư ${e(v.thu)}.</td></tr>
<tr><td>Giao diện</td><td>Cloudflare Pages, trang <code>${e(v.pagesTen)}</code>. Quản lý tại https://dash.cloudflare.com bằng thư ${e(v.thu)}.</td></tr>
<tr><td>Lịch chạy hằng ngày</td><td>${lich}</td></tr>
</table>
<p class="phu">Hai tài khoản trên đứng tên đơn vị. Mật khẩu của hai tài khoản do người cài đặt lúc đăng ký; bộ cài không biết và không lưu. Cần kết nối thẳng vào cơ sở dữ liệu thì đặt lại mật khẩu cơ sở dữ liệu ở trang Supabase (Project Settings › Database).</p>

<h2>4. Trong thư mục bàn giao này</h2>
<ul>
<li><b>giao-dien</b>: bản giao diện đang chạy. Muốn đổi tên đơn vị, tên phòng thì sửa tệp <code>cau-hinh.js</code> trong thư mục này rồi đưa lại cả thư mục lên trang Cloudflare Pages (Upload assets). Không đổi mã phòng (P01, P02…) khi đã có cán bộ thuộc phòng đó.</li>
<li><b>ma-nguon.zip</b>: toàn bộ mã nguồn của hệ thống (giao diện, cơ sở dữ liệu, hàm, tài liệu) để đơn vị tự tuỳ chỉnh về sau.</li>
</ul>

<h2>5. Cần biết</h2>
<ul>
<li>Gói miễn phí của Supabase tạm dừng dự án khi không ai dùng trong 7 ngày: mở trang Supabase, bấm "Restore project" là chạy lại; dữ liệu còn nguyên.</li>
<li>Gói miễn phí không tự sao lưu. Đơn vị nên xuất dữ liệu định kỳ (trang Supabase › Database › Backups, hoặc nâng gói).</li>
<li>Hệ thống kiểm giấy phép mỗi lần mở. Khi giấy phép bị khoá hoặc hết hạn, hệ thống dừng ở trang thông báo; dữ liệu của đơn vị không mất.</li>
<li>Trợ lý AI chưa bật. Muốn dùng: đặt khoá của nhà cung cấp AI ở trang Supabase (Edge Functions › Secrets) rồi bật ở Quản trị › Cấu hình AI.</li>
</ul>
</body></html>
`;
}

module.exports = { htmlPhieu, ngayVN };
