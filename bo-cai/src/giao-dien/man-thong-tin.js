// Màn 1 — Thông tin đơn vị: bốn ô nhập, gợi ý tên địa chỉ từ tên đơn vị, báo lỗi ngay dưới từng ô.
'use strict';
(() => {
  const BC = window.BC;
  const O = { maKichHoat: ['oMa', 'loiMa'], tenDonVi: ['oTen', 'loiTen'], tenDiaChi: ['oDiaChi', 'loiDiaChi'], thu: ['oThu', 'loiThu'] };
  let daTuSuaDiaChi = false;
  let henGoiY = null;

  function datLoi(loi) {
    let dau = null;
    for (const [truong, [idO, idLoi]] of Object.entries(O)) {
      const cau = (loi && loi[truong]) || '';
      BC.$(idLoi).textContent = cau;
      BC.$(idO).setAttribute('aria-invalid', cau ? 'true' : 'false');
      if (cau && !dau) dau = BC.$(idO);
    }
    if (dau) dau.focus();
  }

  BC.manThongTin = {
    mo(dl) {
      const t = (dl && dl.thongTin) || {};
      BC.$('oTen').value = t.tenDonVi || '';
      BC.$('oDiaChi').value = t.tenDiaChi || '';
      BC.$('oThu').value = t.thu || '';
      BC.$('oMa').value = '';
      BC.$('oMa').placeholder = dl && dl.coMaKichHoat ? 'Đã nhập — để trống nếu không đổi' : '';
      daTuSuaDiaChi = Boolean(t.tenDiaChi);
      datLoi(null);
      (dl && dl.coMaKichHoat ? BC.$('oTen') : BC.$('oMa')).focus();
    },

    // Lưu; trả true khi hợp lệ để sang màn sau.
    async tiep() {
      const k = await BC.goi('luu-thong-tin', {
        maKichHoat: BC.$('oMa').value, tenDonVi: BC.$('oTen').value, tenDiaChi: BC.$('oDiaChi').value, thu: BC.$('oThu').value,
      });
      datLoi(k.loi);
      return k.hopLe;
    },
  };

  document.addEventListener('DOMContentLoaded', () => {
    BC.$('oDiaChi').addEventListener('input', () => { daTuSuaDiaChi = BC.$('oDiaChi').value.trim() !== ''; });
    BC.$('oTen').addEventListener('input', () => {
      if (daTuSuaDiaChi) return;
      clearTimeout(henGoiY);
      henGoiY = setTimeout(async () => {
        try {
          if (daTuSuaDiaChi) return;
          BC.$('oDiaChi').value = await BC.goi('goi-y-ten', BC.$('oTen').value);
          BC.$('loiDiaChi').textContent = '';
          BC.$('oDiaChi').setAttribute('aria-invalid', 'false');
        } catch { /* gợi ý không quan trọng */ }
      }, 250);
    });
    for (const [idO, idLoi] of Object.values(O)) BC.$(idO).addEventListener('input', () => { BC.$(idLoi).textContent = ''; BC.$(idO).setAttribute('aria-invalid', 'false'); });
    BC.$('bieuThongTin').addEventListener('submit', (e) => { e.preventDefault(); BC.$('nutTiep').click(); });
    for (const [idO] of Object.values(O)) BC.$(idO).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); BC.$('nutTiep').click(); } });
  });
})();
