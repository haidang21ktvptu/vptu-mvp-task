// Màn 3 và 4 — Tài khoản Supabase / Cloudflare: cột hướng dẫn bên trái, trang THẬT của nền tảng hiện ở khung bên phải (tiến trình chính đặt
// một khung nhúng đè lên vùng #vungKhung). Người dùng tự bấm nút đăng ký và nút đồng ý; màn hình chỉ mở đúng trang và báo tình trạng.
'use strict';
(() => {
  const BC = window.BC;

  // Mỗi đoạn hướng dẫn là mảng: chuỗi thường, hoặc [chuỗi] để in đậm (tên nút trên trang của nền tảng giữ nguyên tiếng Anh như trên trang).
  const NOI_DUNG = {
    supabase: {
      tieuDe: 'Tài khoản Supabase',
      dan: 'Supabase là nơi đặt cơ sở dữ liệu của đơn vị. Tài khoản đứng tên đơn vị và miễn phí.',
      dangKy: (thu) => ['Ở khung bên phải: kiểm tra thư điện tử ', [thu], ' đã điền sẵn, gõ một mật khẩu mới rồi bấm ', ['Sign up'], '. Sau đó mở hộp thư và bấm đường dẫn xác nhận Supabase gửi.'],
      capQuyen: () => ['Ở khung bên phải: đăng nhập nếu được hỏi, rồi bấm nút ', ['Authorize'], ' để cho phép bộ cài tạo cơ sở dữ liệu trong tài khoản của đơn vị.'],
    },
    cloudflare: {
      tieuDe: 'Tài khoản Cloudflare',
      dan: 'Cloudflare là nơi đặt giao diện và cấp địa chỉ truy cập cho đơn vị. Tài khoản đứng tên đơn vị và miễn phí.',
      dangKy: (thu) => ['Ở khung bên phải: nếu có bảng hỏi về cookie thì bấm ', ['Reject All'], '; kiểm tra thư điện tử ', [thu], ' đã điền sẵn, gõ một mật khẩu mới rồi bấm ', ['Sign up'], '. Sau đó mở hộp thư và bấm đường dẫn xác nhận Cloudflare gửi.'],
      capQuyen: () => ['Ở khung bên phải: đăng nhập nếu được hỏi, rồi bấm nút ', ['Allow'], ' trong vòng 2 phút để cho phép bộ cài đưa giao diện lên tài khoản của đơn vị.'],
    },
  };
  const TINH_TRANG = {
    'chua': ['Chưa cấp quyền.', ''],
    'dang-mo': ['Đang mở trang cấp quyền…', 'cho'],
    'cho-dong-y': ['Đang chờ đồng chí bấm đồng ý ở khung bên phải.', 'cho'],
    'cho-dong-y-ngoai': ['Đang chờ đồng chí bấm đồng ý ở trình duyệt của máy.', 'cho'],
    'dang-doi-ma': ['Đang nhận quyền…', 'cho'],
    'da-cap-quyen': ['Đã được cấp quyền. Bấm Tiếp tục.', 'xong'],
  };

  let nenTang = null;
  let hienKhung = false;      // chỉ hiện khung sau khi bấm một nút mở trang ở bước đang đứng (trang của bước trước không lộ sang bước sau)
  const daCap = { supabase: false, cloudflare: false };

  function datDoan(o, phan) {
    o.replaceChildren(...phan.map((p) => { if (typeof p === 'string') return document.createTextNode(p); const b = document.createElement('b'); b.textContent = p[0]; return b; }));
  }
  function datTinhTrang(ma, thongBao) {
    const [cau, lop] = TINH_TRANG[ma] || [thongBao || 'Có lỗi. Hãy bấm "Mở trang cấp quyền" lại.', 'loi'];
    const o = BC.$('ntTinhTrang');
    o.textContent = cau;
    o.className = `tinh-trang${lop ? ` ${lop}` : ''}`;
  }

  // Báo cho tiến trình chính vị trí vùng khung (toạ độ trong cửa sổ) để đặt khung nhúng; null = ẩn khung.
  function baoVung() {
    if (!nenTang) return;
    if (!hienKhung) { BC.goi('dat-vung-khung', null).catch(() => {}); return; }
    const r = BC.$('vungKhung').getBoundingClientRect();
    BC.goi('dat-vung-khung', { x: r.left + 1, y: r.top + 1, width: r.width - 2, height: r.height - 2 }).catch(() => {});
  }

  // ngoai = true: mở bằng trình duyệt của máy (đường dự phòng khi trang của nền tảng không chạy được trong khung); khung nhúng được ẩn đi.
  async function lam(viec, nut, ngoai = false) {
    nut.disabled = true;
    try {
      hienKhung = !ngoai;
      baoVung();
      BC.$('vungKhungChu').textContent = ngoai ? 'Trang đã mở ở trình duyệt của máy. Đồng chí làm xong ở đó rồi quay lại cửa sổ này; bộ cài tự nhận kết quả.' : 'Đang mở trang…';
      await BC.goi('nen-tang', { nenTang, viec, ngoai });
    } catch (e) {
      datTinhTrang('loi', e.message);
      BC.$('vungKhungChu').textContent = 'Chưa mở được trang. Xem thông báo ở bên trái.';
    } finally { nut.disabled = false; }
  }

  BC.manNenTang = {
    mo(ten, dl) {
      nenTang = ten;
      hienKhung = false;
      daCap[ten] = Boolean(dl && dl.daCapQuyen && dl.daCapQuyen[ten]);
      const nd = NOI_DUNG[ten];
      const thu = (dl && dl.thongTin && dl.thongTin.thu) || '';
      BC.$('ntTieuDe').textContent = nd.tieuDe;
      BC.$('ntDan').textContent = nd.dan;
      datDoan(BC.$('ntDangKy'), nd.dangKy(thu));
      datDoan(BC.$('ntCapQuyen'), nd.capQuyen());
      datTinhTrang(daCap[ten] ? 'da-cap-quyen' : 'chua');
      BC.$('vungKhungChu').textContent = 'Bấm một nút ở bên trái để mở trang của nền tảng tại đây.';
      requestAnimationFrame(baoVung);
    },
    dong() { nenTang = null; hienKhung = false; BC.goi('dat-vung-khung', null).catch(() => {}); },
    daCapQuyen: (ten) => daCap[ten],

    // Sự kiện từ tiến trình chính: { nenTang, trangThai, thongBao } (kênh 'nen-tang') và tình trạng tải trang của khung (kênh 'khung').
    nhanNenTang(d) {
      if (d.trangThai === 'da-cap-quyen') daCap[d.nenTang] = true;
      if (d.nenTang !== nenTang) return;
      datTinhTrang(d.trangThai === 'cho-dong-y' && d.ngoai ? 'cho-dong-y-ngoai' : d.trangThai, d.thongBao);
      BC.capNhatChan();
    },
    nhanKhung(d) {
      if (!nenTang) return;
      if (d.loai === 'loi-tai') BC.$('vungKhungChu').textContent = `Trang không tải được (${d.moTa || d.maLoi}). Kiểm tra mạng rồi bấm "Tải lại khung bên phải".`;
    },
  };

  document.addEventListener('DOMContentLoaded', () => {
    BC.$('ntNutDangKy').addEventListener('click', (e) => lam('dang-ky', e.currentTarget));
    BC.$('ntNutCapQuyen').addEventListener('click', (e) => lam('cap-quyen', e.currentTarget));
    BC.$('ntNgoaiDangKy').addEventListener('click', (e) => lam('dang-ky', e.currentTarget, true));
    BC.$('ntNgoaiCapQuyen').addEventListener('click', (e) => lam('cap-quyen', e.currentTarget, true));
    BC.$('ntTaiLai').addEventListener('click', () => BC.goi('nen-tang', { nenTang, viec: 'tai-lai' }).catch((e) => BC.thongBao(e.message, 'loi')));
    new ResizeObserver(baoVung).observe(BC.$('vungKhung'));
    window.addEventListener('resize', baoVung);
  });
})();
