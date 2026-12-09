// Màn 5 — Cài đặt: kiểm tra lần cuối (quyền, hạn mức, tên trang), đạt mới cho bấm Bắt đầu; sau đó hiện tiến độ từng bước. Lỗi giữa chừng
// thì bấm Chạy lại, bộ cài làm tiếp từ bước dở. Màn kết quả hiện địa chỉ truy cập, tài khoản quản trị và mật khẩu tạm, thư mục bàn giao.
'use strict';
(() => {
  const BC = window.BC;
  let giaiDoan = 'kiem';        // 'kiem' | 'san-sang' | 'dang-cai' | 'loi' | 'xong'
  let dangKiem = false;
  const datGiaiDoan = (g) => { giaiDoan = g; document.querySelector('[data-man="cai-dat"]').dataset.giaiDoan = g; };

  function veBuoc(dl) {
    const ds = BC.$('dsBuocCai');
    ds.replaceChildren();
    for (const b of (dl && dl.dsBuoc) || []) BC.datDong(ds, { ma: b.ma, ten: b.ten, trangThai: dl.buoc[b.ma] === 'xong' ? 'xong' : 'cho', chiTiet: dl.buoc[b.ma] === 'xong' ? 'Đã xong từ lần chạy trước.' : '' });
  }

  async function kiem() {
    if (dangKiem) return;
    dangKiem = true;
    datGiaiDoan('kiem');
    const ds = BC.$('dsKiemCai');
    ds.replaceChildren();
    BC.datKet(BC.$('ketCaiDat'), 'Đang kiểm tra…');
    BC.capNhatChan();
    try {
      const k = await BC.goi('kiem-tra-truoc-cai');
      for (const m of k.ds) BC.datDong(ds, { ...m, trangThai: m.dat ? 'dat' : 'khong-dat' });
      datGiaiDoan(k.dat ? 'san-sang' : 'kiem');
      BC.datKet(BC.$('ketCaiDat'), k.dat ? 'Mọi điều kiện đã đủ. Bấm Bắt đầu cài đặt.' : 'Còn mục chưa đạt. Xử lý theo hướng dẫn ở mục đó rồi bấm Kiểm tra lại.', k.dat ? 'dat' : 'loi');
    } catch (e) {
      BC.datKet(BC.$('ketCaiDat'), e.message, 'loi');
    } finally { dangKiem = false; BC.capNhatChan(); }
  }

  async function cai() {
    datGiaiDoan('dang-cai');
    BC.datKet(BC.$('ketCaiDat'), 'Đang cài đặt, khoảng 5 đến 10 phút. Đồng chí không cần thao tác gì, xin đừng đóng cửa sổ.');
    BC.capNhatChan();
    try {
      const k = await BC.goi('cai-dat');
      if (k.xong) { datGiaiDoan('xong'); await BC.taiTrangThai(); BC.moMan('ket-qua'); return; }
      datGiaiDoan('loi');
      // Lỗi "đang dùng" (danh sách phòng khác với hệ thống đã có cán bộ) phải sửa ở bước 1, không phải bấm Chạy lại.
      const nguyenCau = /chạy lại/i.test(k.thongBao) || k.loai === 'dang-dung';
      BC.datKet(BC.$('ketCaiDat'), nguyenCau ? k.thongBao : `${k.thongBao} Bấm Chạy lại để làm tiếp từ bước này.`, 'loi');
    } catch (e) {
      datGiaiDoan('loi');
      BC.datKet(BC.$('ketCaiDat'), e.message, 'loi');
    } finally { BC.capNhatChan(); }
  }

  BC.manCaiDat = {
    mo(dl) { veBuoc(dl); return kiem(); },
    nhanKiem(muc) { if (giaiDoan === 'kiem') BC.datDong(BC.$('dsKiemCai'), muc); },
    nhanTienDo(b) { const li = BC.datDong(BC.$('dsBuocCai'), b); if (!b.boQua) li.scrollIntoView({ block: 'nearest' }); },
    giaiDoan: () => giaiDoan,
    dangBan: () => dangKiem || giaiDoan === 'dang-cai',
    nhanNut: () => ({ kiem: 'Kiểm tra lại', 'san-sang': 'Bắt đầu cài đặt', 'dang-cai': 'Đang cài đặt…', loi: 'Chạy lại', xong: 'Xem kết quả' }[giaiDoan]),
    tiep() {
      if (giaiDoan === 'kiem') return kiem();
      if (giaiDoan === 'san-sang' || giaiDoan === 'loi') return cai();
      if (giaiDoan === 'xong') BC.moMan('ket-qua');
      return undefined;
    },
  };

  let ketQua = null;
  const ngayVN = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; };
  function dongKetQua(ten, giaTri, { lop = '', phu = '' } = {}) {
    const dt = document.createElement('dt'); dt.textContent = ten;
    const dd = document.createElement('dd'); dd.textContent = giaTri; if (lop) dd.className = lop;
    if (phu) { const s = document.createElement('small'); s.textContent = phu; dd.append(s); }
    return [dt, dd];
  }

  BC.manKetQua = {
    async mo(dl) {
      const kq = (dl && dl.ketQua) || {};
      const tong = Object.values(kq.thoiGian || {}).reduce((a, b) => a + b, 0);
      try { ketQua = await BC.goi('ket-qua'); } catch (e) { ketQua = null; BC.thongBao(e.message, 'loi'); }
      const k = ketQua || {};
      const dong = [
        dongKetQua('Địa chỉ truy cập', k.diaChi || '(chưa có)'),
        dongKetQua('Tên đăng nhập quản trị', k.tenDangNhap || '', { lop: 'ma', phu: k.hoTen || '' }),
        k.matKhauTam ? dongKetQua('Mật khẩu tạm', k.matKhauTam, { lop: 'ma', phu: 'Hệ thống buộc đổi mật khẩu ở lần đăng nhập đầu; đổi xong thì mật khẩu tạm này hết tác dụng.' })
          : dongKetQua('Mật khẩu', 'Người quản trị đã đổi mật khẩu.', { phu: 'Bộ cài không còn giữ mật khẩu tạm.' }),
        dongKetQua('Giấy phép sử dụng', k.hetHan ? `Đến hết ngày ${ngayVN(k.hetHan)}` : 'Không thời hạn'),
        dongKetQua('Thư mục bàn giao', k.thuMucBanGiao || '(chưa ghi được)', { phu: 'Có phiếu bàn giao để in, bản giao diện và toàn bộ mã nguồn.' }),
        dongKetQua('Thời gian bộ cài chạy', `${Math.floor(tong / 60)} phút ${tong % 60} giây`),
      ];
      if (k.soLich === 0) dong.push(dongKetQua('Lưu ý', 'Chưa đặt được lịch chạy hằng ngày (cảnh báo tự động).', { phu: 'Hệ thống vẫn dùng được. Báo cho đơn vị cung cấp bộ cài để được hướng dẫn.' }));
      BC.$('dsKetQua').replaceChildren(...dong.flat());
      BC.$('kqMoTrang').disabled = !k.diaChi;
      BC.$('kqChepMatKhau').hidden = !k.matKhauTam;
      BC.$('kqBanGiao').disabled = !k.thuMucBanGiao;
      BC.datKet(BC.$('ketKetQua'), '');
    },
  };

  document.addEventListener('DOMContentLoaded', () => {
    BC.$('kqMoTrang').addEventListener('click', () => BC.goi('mo-ngoai', BC.tt.duLieu.ketQua.pagesDiaChi).catch((e) => BC.thongBao(e.message, 'loi')));
    BC.$('kqBanGiao').addEventListener('click', () => BC.goi('mo-ban-giao').catch((e) => BC.thongBao(e.message, 'loi')));
    BC.$('kqSua').addEventListener('click', () => BC.moMan('thong-tin'));
    BC.$('kqChepMatKhau').addEventListener('click', async () => {
      try { if (ketQua && ketQua.matKhauTam) { await BC.goi('chep-kin', ketQua.matKhauTam); BC.datKet(BC.$('ketKetQua'), 'Đã sao chép mật khẩu tạm.', 'dat'); } } catch (e) { BC.thongBao(e.message, 'loi'); }
    });
    BC.$('kqChep').addEventListener('click', async () => {
      try { await BC.goi('chep', await BC.goi('bao-cao')); BC.datKet(BC.$('ketKetQua'), 'Đã sao chép báo cáo. Đồng chí dán vào nơi cần gửi.', 'dat'); } catch (e) { BC.thongBao(e.message, 'loi'); }
    });
  });
})();
