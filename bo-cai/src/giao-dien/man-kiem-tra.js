// Màn 2 — Kiểm tra máy và mạng: tự chạy khi mở màn; đạt hết mới cho sang bước sau.
'use strict';
(() => {
  const BC = window.BC;
  let dangChay = false;

  BC.manKiemTra = {
    dat: false,

    async mo() {
      if (dangChay) return;
      dangChay = true;
      this.dat = false;
      const ds = BC.$('dsKiemMay');
      ds.replaceChildren();
      BC.datKet(BC.$('ketKiemMay'), 'Đang kiểm tra…');
      BC.capNhatChan();
      try {
        const k = await BC.goi('kiem-tra-may');
        for (const m of k.ds) BC.datDong(ds, { ...m, trangThai: m.dat ? 'dat' : 'khong-dat' });
        this.dat = k.dat;
        BC.datKet(BC.$('ketKiemMay'), k.dat ? 'Máy và mạng đạt yêu cầu. Bấm Tiếp tục.' : 'Còn mục chưa đạt. Xử lý theo hướng dẫn ở mục đó rồi bấm Kiểm tra lại.', k.dat ? 'dat' : 'loi');
      } catch (e) {
        BC.datKet(BC.$('ketKiemMay'), e.message, 'loi');
      } finally {
        dangChay = false;
        BC.capNhatChan();
      }
    },

    // Sự kiện tiến độ từng mục (kênh 'kiem-tra') khi màn này đang mở.
    nhan(muc) { BC.datDong(BC.$('dsKiemMay'), muc); },
    dangChay: () => dangChay,
  };
})();
