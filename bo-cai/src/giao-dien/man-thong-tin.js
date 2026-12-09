// Màn 1 — Thông tin đơn vị: mã kích hoạt, tên đơn vị, các phòng, người quản trị, biểu trưng, địa chỉ truy cập, thư điện tử. Gợi ý tên địa chỉ từ tên
// gọi ngắn (hoặc tên đơn vị), báo lỗi ngay dưới từng ô.
'use strict';
(() => {
  const BC = window.BC;
  const O = { maKichHoat: ['oMa', 'loiMa'], tenDonVi: ['oTen', 'loiTen'], tenNgan: ['oTenNgan', 'loiTenNgan'], capTren: ['oCapTren', 'loiCapTren'], diaDanh: ['oDiaDanh', 'loiDiaDanh'],
    quanTri: ['oQuanTri', 'loiQuanTri'], phong: ['oPhong', 'loiPhong'], tenDiaChi: ['oDiaChi', 'loiDiaChi'], thu: ['oThu', 'loiThu'] };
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
    if (dau) { dau.focus(); dau.scrollIntoView({ block: 'center' }); }
  }

  function veBieuTrung(co, ten) {
    BC.$('chuBieuTrung').textContent = co ? `Đã chọn${ten ? `: ${ten}` : ''}.` : 'Chưa chọn: hệ thống dùng biểu trưng chung.';
    BC.$('nutBoBieuTrung').hidden = !co;
  }

  function goiYDiaChi() {
    if (daTuSuaDiaChi) return;
    clearTimeout(henGoiY);
    henGoiY = setTimeout(async () => {
      try {
        if (daTuSuaDiaChi) return;
        BC.$('oDiaChi').value = await BC.goi('goi-y-ten', BC.$('oTenNgan').value.trim() || BC.$('oTen').value);
        BC.$('loiDiaChi').textContent = '';
        BC.$('oDiaChi').setAttribute('aria-invalid', 'false');
      } catch { /* gợi ý không quan trọng */ }
    }, 250);
  }

  BC.manThongTin = {
    mo(dl) {
      const t = (dl && dl.thongTin) || {};
      for (const [truong, [idO]] of Object.entries(O)) if (truong !== 'maKichHoat') BC.$(idO).value = t[truong] || '';
      if (t.tenNgan && t.tenNgan === t.tenDonVi) BC.$('oTenNgan').value = '';   // tên ngắn bỏ trống lúc nhập: không điền lại tên đầy đủ vào ô
      BC.$('oMa').value = '';
      BC.$('oMa').placeholder = dl && dl.coMaKichHoat ? 'Đã nhập — để trống nếu không đổi' : '';
      veBieuTrung(Boolean(dl && dl.coBieuTrung));
      daTuSuaDiaChi = Boolean(t.tenDiaChi);
      datLoi(null);
      (dl && dl.coMaKichHoat ? BC.$('oTen') : BC.$('oMa')).focus();
    },

    // Lưu; trả true khi hợp lệ để sang màn sau.
    async tiep() {
      const k = await BC.goi('luu-thong-tin', Object.fromEntries(Object.entries(O).map(([truong, [idO]]) => [truong, BC.$(idO).value])));
      datLoi(k.loi);
      return k.hopLe;
    },
  };

  document.addEventListener('DOMContentLoaded', () => {
    BC.$('oDiaChi').addEventListener('input', () => { daTuSuaDiaChi = BC.$('oDiaChi').value.trim() !== ''; });
    BC.$('oTen').addEventListener('input', goiYDiaChi);
    BC.$('oTenNgan').addEventListener('input', goiYDiaChi);
    BC.$('nutBieuTrung').addEventListener('click', async () => {
      try { const k = await BC.goi('chon-bieu-trung'); if (k.daChon) veBieuTrung(true, k.ten); } catch (e) { BC.thongBao(e.message, 'loi'); }
    });
    BC.$('nutBoBieuTrung').addEventListener('click', async () => {
      try { await BC.goi('bo-bieu-trung'); veBieuTrung(false); } catch (e) { BC.thongBao(e.message, 'loi'); }
    });
    for (const [idO, idLoi] of Object.values(O)) BC.$(idO).addEventListener('input', () => { BC.$(idLoi).textContent = ''; BC.$(idO).setAttribute('aria-invalid', 'false'); });
    BC.$('bieuThongTin').addEventListener('submit', (e) => { e.preventDefault(); BC.$('nutTiep').click(); });
    // Enter ở ô một dòng = Tiếp tục; trong ô danh sách phòng Enter là xuống dòng.
    for (const [idO] of Object.values(O)) if (idO !== 'oPhong') BC.$(idO).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); BC.$('nutTiep').click(); } });
  });
})();
