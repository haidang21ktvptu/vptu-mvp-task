// Màn 5 — Cài đặt: kiểm tra lần cuối (quyền, hạn mức, tên trang), đạt mới cho bấm Bắt đầu; sau đó hiện tiến độ từng bước. Lỗi giữa chừng
// thì bấm Chạy lại, bộ cài làm tiếp từ bước dở. Màn kết quả hiện địa chỉ truy cập và cho sao chép báo cáo.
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
    BC.datKet(BC.$('ketCaiDat'), 'Đang cài đặt. Đồng chí không cần thao tác gì, xin đừng đóng cửa sổ.');
    BC.capNhatChan();
    try {
      const k = await BC.goi('cai-dat');
      if (k.xong) { datGiaiDoan('xong'); await BC.taiTrangThai(); BC.moMan('ket-qua'); return; }
      datGiaiDoan('loi');
      BC.datKet(BC.$('ketCaiDat'), /chạy lại/i.test(k.thongBao) ? k.thongBao : `${k.thongBao} Bấm Chạy lại để làm tiếp từ bước này.`, 'loi');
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

  BC.manKetQua = {
    mo(dl) {
      const kq = (dl && dl.ketQua) || {};
      const tong = Object.values(kq.thoiGian || {}).reduce((a, b) => a + b, 0);
      const dong = [
        ['Địa chỉ truy cập', kq.pagesDiaChi || '(chưa có)'],
        ['Dự án cơ sở dữ liệu', kq.supabaseDuAn ? `${kq.supabaseDuAn}${kq.supabaseVung ? ` (vùng ${kq.supabaseVung})` : ''}` : '(chưa có)'],
        ['Thời gian bộ cài chạy', `${tong} giây`],
      ];
      BC.$('dsKetQua').replaceChildren(...dong.flatMap(([ten, giaTri]) => { const dt = document.createElement('dt'); dt.textContent = ten; const dd = document.createElement('dd'); dd.textContent = giaTri; return [dt, dd]; }));
      BC.$('kqMoTrang').disabled = !kq.pagesDiaChi;
      BC.datKet(BC.$('ketKetQua'), '');
    },
  };

  document.addEventListener('DOMContentLoaded', () => {
    BC.$('kqMoTrang').addEventListener('click', () => BC.goi('mo-ngoai', BC.tt.duLieu.ketQua.pagesDiaChi).catch((e) => BC.thongBao(e.message, 'loi')));
    BC.$('kqChep').addEventListener('click', async () => {
      try { await BC.goi('chep', await BC.goi('bao-cao')); BC.datKet(BC.$('ketKetQua'), 'Đã sao chép báo cáo. Đồng chí dán vào nơi cần gửi.', 'dat'); } catch (e) { BC.thongBao(e.message, 'loi'); }
    });
  });
})();
