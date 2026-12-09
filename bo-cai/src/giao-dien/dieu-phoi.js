// Điều phối các màn của bộ cài: thanh bước, nút Tiếp tục / Quay lại, nhận sự kiện tiến độ từ tiến trình chính và chuyển cho đúng màn.
'use strict';
(() => {
  const BC = window.BC;
  const THU_TU = ['thong-tin', 'kiem-tra', 'supabase', 'cloudflare', 'cai-dat'];
  const laNenTang = (ma) => ma === 'supabase' || ma === 'cloudflare';

  function veThanhBuoc(ma) {
    const vt = ma === 'ket-qua' ? THU_TU.length : THU_TU.indexOf(ma);
    for (const li of BC.$('thanhBuoc').children) {
      const i = THU_TU.indexOf(li.dataset.buoc);
      li.classList.toggle('dang', i === vt);
      li.classList.toggle('xong', i < vt);
      if (i === vt) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    }
  }

  // Nhãn và trạng thái hai nút ở chân theo màn đang mở.
  BC.capNhatChan = () => {
    const ma = BC.tt.man;
    const tiep = BC.$('nutTiep');
    const lui = BC.$('nutLui');
    let nhan = 'Tiếp tục';
    let khoa = false;
    if (ma === 'kiem-tra') { khoa = BC.manKiemTra.dangChay(); nhan = khoa ? 'Đang kiểm tra…' : BC.manKiemTra.dat ? 'Tiếp tục' : 'Kiểm tra lại'; }
    if (laNenTang(ma)) khoa = !BC.manNenTang.daCapQuyen(ma);
    if (ma === 'cai-dat') { nhan = BC.manCaiDat.nhanNut(); khoa = BC.manCaiDat.dangBan(); }
    if (ma === 'ket-qua') nhan = 'Đóng bộ cài';
    tiep.textContent = nhan;
    tiep.disabled = khoa;
    lui.hidden = ma === 'thong-tin' || ma === 'ket-qua';
    lui.disabled = ma === 'cai-dat' && BC.manCaiDat.dangBan();
  };

  BC.moMan = (ma) => {
    const truoc = BC.tt.man;
    if (laNenTang(truoc) && !laNenTang(ma)) BC.manNenTang.dong();
    BC.tt.man = ma;
    const manHien = laNenTang(ma) ? 'nen-tang' : ma;
    for (const s of document.querySelectorAll('.man')) s.hidden = s.dataset.man !== manHien;
    veThanhBuoc(ma);
    const dl = BC.tt.duLieu;
    if (ma === 'thong-tin') BC.manThongTin.mo(dl);
    if (ma === 'kiem-tra') BC.manKiemTra.mo();
    if (laNenTang(ma)) BC.manNenTang.mo(ma, dl);
    if (ma === 'cai-dat') BC.manCaiDat.mo(dl);
    if (ma === 'ket-qua') BC.manKetQua.mo(dl);
    BC.capNhatChan();
  };

  async function tiep() {
    const ma = BC.tt.man;
    const nut = BC.$('nutTiep');
    nut.disabled = true;
    try {
      if (ma === 'thong-tin') { if (!(await BC.manThongTin.tiep())) return; await BC.taiTrangThai(); BC.moMan('kiem-tra'); return; }
      if (ma === 'kiem-tra') { if (!BC.manKiemTra.dat) { await BC.manKiemTra.mo(); return; } await BC.taiTrangThai(); BC.moMan('supabase'); return; }
      if (ma === 'supabase') { await BC.taiTrangThai(); BC.moMan('cloudflare'); return; }
      if (ma === 'cloudflare') { await BC.taiTrangThai(); BC.moMan('cai-dat'); return; }
      if (ma === 'cai-dat') { await BC.manCaiDat.tiep(); return; }
      if (ma === 'ket-qua') window.close();
    } catch (e) {
      BC.thongBao(e.message, 'loi');
    } finally { BC.capNhatChan(); }
  }

  async function lui() {
    const i = THU_TU.indexOf(BC.tt.man);
    if (i <= 0) return;
    try { await BC.taiTrangThai(); } catch { /* vẫn quay lại bằng dữ liệu cũ */ }
    BC.moMan(THU_TU[i - 1]);
  }

  function nhanSuKien({ kenh, dl }) {
    if (kenh === 'kiem-tra') { if (BC.tt.man === 'kiem-tra') BC.manKiemTra.nhan(dl); else if (BC.tt.man === 'cai-dat') BC.manCaiDat.nhanKiem(dl); }
    if (kenh === 'tien-do') BC.manCaiDat.nhanTienDo(dl);
    if (kenh === 'nen-tang') BC.manNenTang.nhanNenTang(dl);
    if (kenh === 'khung') BC.manNenTang.nhanKhung(dl);
  }

  document.addEventListener('DOMContentLoaded', async () => {
    BC.$('nutTiep').addEventListener('click', tiep);
    BC.$('nutLui').addEventListener('click', lui);
    BC.$('nutNhatKy').addEventListener('click', () => BC.goi('mo-nhat-ky').catch((e) => BC.thongBao(e.message, 'loi')));
    BC.$('nutXoa').addEventListener('click', async () => {
      try { if (await BC.goi('xoa-du-lieu')) { await BC.taiTrangThai(); BC.moMan('thong-tin'); BC.thongBao('Đã xoá dữ liệu của bộ cài trên máy này.'); } } catch (e) { BC.thongBao(e.message, 'loi'); }
    });
    if (window.boCai) window.boCai.nghe(nhanSuKien);
    try {
      const dl = await BC.taiTrangThai();
      BC.$('dauBan').textContent = `Bộ cài ${dl.phienBan}${dl.phienBanSanPham ? ` · hệ thống ${dl.phienBanSanPham}` : ''}`;
      // Đã cài xong từ lần trước: mở thẳng màn kết quả (địa chỉ, mật khẩu tạm, thư mục bàn giao); muốn sửa thì bấm "Sửa thông tin đơn vị" ở màn đó.
      const daXong = dl.dsBuoc.length > 0 && dl.dsBuoc.every((b) => dl.buoc[b.ma] === 'xong');
      BC.moMan(daXong ? 'ket-qua' : 'thong-tin');
    } catch (e) {
      window.__loiKhoiDong = e.message;
      BC.thongBao(e.message, 'loi');
    }
  });
})();
