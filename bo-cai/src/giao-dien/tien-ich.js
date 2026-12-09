// Tiện ích dùng chung của màn hình bộ cài. Các tệp màn hình là tập lệnh thường (không dùng mô-đun) và gắn vào một đối tượng chung window.BC.
'use strict';
(() => {
  const BC = (window.BC = window.BC || {});

  BC.$ = (id) => document.getElementById(id);

  // Gọi một việc của tiến trình chính. Trả dữ liệu; lỗi thì ném Error có câu báo tiếng Việt (và e.loai).
  BC.goi = async (ten, doiSo) => {
    if (!window.boCai) throw new Error('Màn hình mất kết nối với bộ cài. Hãy đóng và mở lại bộ cài.');
    const k = await window.boCai.goi(ten, doiSo);
    if (k && k.ok) return k.dl;
    const loi = new Error((k && k.thongBao) || 'Bộ cài gặp lỗi không rõ.');
    loi.loai = (k && k.loai) || 'khac';
    throw loi;
  };

  // Thông báo nổi ở góc dưới, tự ẩn (không dùng hộp thoại bật lên của trình duyệt).
  let henAn = null;
  BC.thongBao = (van, loai) => {
    const o = BC.$('thongBao');
    o.textContent = van;
    o.className = `thong-bao${loai === 'loi' ? ' loi' : ''}`;
    o.hidden = false;
    clearTimeout(henAn);
    henAn = setTimeout(() => { o.hidden = true; }, loai === 'loi' ? 9000 : 4500);
  };

  // Một dòng của danh sách kiểm tra / tiến độ: tạo mới hoặc cập nhật theo mã.
  BC.datDong = (ds, muc) => {
    let li = [...ds.children].find((c) => c.dataset.ma === muc.ma);
    if (!li) {
      li = document.createElement('li');
      li.dataset.ma = muc.ma;
      for (const lop of ['dau-tt', 'ten', 'chi-tiet']) { const s = document.createElement('span'); s.className = lop; li.append(s); }
      li.children[0].setAttribute('aria-hidden', 'true');
      ds.append(li);
    }
    li.dataset.tt = muc.trangThai || 'cho';
    li.dataset.canhBao = muc.canhBao ? '1' : '';
    if (muc.ten) li.children[1].textContent = muc.ten;
    if (muc.chiTiet !== undefined) li.children[2].textContent = muc.giay !== undefined ? `${muc.chiTiet} (${muc.giay} giây)` : (muc.chiTiet || '');
    return li;
  };

  BC.datKet = (o, van, lop) => { o.textContent = van || ''; o.className = `ket${lop ? ` ${lop}` : ''}`; };

  // Trạng thái chung: dữ liệu từ tiến trình chính (trang-thai) và màn đang mở.
  BC.tt = { duLieu: null, man: null };
  BC.taiTrangThai = async () => { BC.tt.duLieu = await BC.goi('trang-thai'); return BC.tt.duLieu; };

  window.addEventListener('error', (e) => { window.__loiKhoiDong = window.__loiKhoiDong || String(e.message || e.error); });
  window.addEventListener('unhandledrejection', (e) => { BC.thongBao(String((e.reason && e.reason.message) || e.reason), 'loi'); });
})();
