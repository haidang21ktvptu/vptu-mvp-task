// Tiến trình cài đặt: chạy lần lượt các bước, mỗi bước ghi kết quả vào trang-thai.json ngay khi xong — lỗi giữa chừng thì chạy lại là làm tiếp
// từ bước dở, không tạo trùng. Nội dung từng bước nằm ở buoc-nen-tang.cjs (tổ chức, dự án, trang) và buoc-he-thong.cjs (giấy phép, cơ sở dữ liệu,
// hàm, giao diện, bàn giao); tệp này chỉ là bộ chạy và thứ tự.
'use strict';

const THU_TU = Object.freeze(['to-chuc', 'du-an', 'cho-du-an', 'kich-hoat', 'csdl', 'khoi-tao', 'ham', 'trang', 'dang-nhap', 'giao-dien', 'kiem-dia-chi', 'ban-giao']);

// Ghép các bảng bước { ma: { ten, lam } } thành danh sách theo THU_TU; thiếu bước nào thì báo ngay lúc khởi động.
function ghepBuoc(...bang) {
  const tatCa = Object.assign({}, ...bang);
  return THU_TU.map((ma) => {
    if (!tatCa[ma]) throw new Error(`Thiếu bước cài đặt: ${ma}`);
    return { ma, ten: tatCa[ma].ten, lam: tatCa[ma].lam };
  });
}

// taoTienTrinh({ buoc: [{ ma, ten, lam(trangThai, bao) → { ketQua, chiTiet } }], luuTru, nhatKy, bayGio })
function taoTienTrinh({ buoc, luuTru, nhatKy, bayGio = () => Date.now() }) {
  let dangChay = false;
  const BUOC = Object.freeze(buoc.map(({ ma, ten }) => Object.freeze({ ma, ten })));

  // Chạy các bước chưa xong. bao({ ma, ten, trangThai: 'dang-chay' | 'xong' | 'loi', chiTiet, giay }) cho từng bước.
  async function chay(bao = () => {}) {
    if (dangChay) throw new Error('Tiến trình cài đặt đang chạy.');
    dangChay = true;
    try {
      for (const b of buoc) {
        const nhan = { ma: b.ma, ten: b.ten };
        const tt = luuTru.docTrangThai();
        if (tt.buoc[b.ma] === 'xong') { bao({ ...nhan, trangThai: 'xong', chiTiet: 'Đã xong từ lần chạy trước.', boQua: true }); continue; }
        const batDau = bayGio();
        bao({ ...nhan, trangThai: 'dang-chay' });
        nhatKy.tin('bước', b.ma, 'bắt đầu');
        try {
          const kq = await b.lam(tt, (chiTiet) => bao({ ...nhan, trangThai: 'dang-chay', chiTiet }));
          const giay = Math.round((bayGio() - batDau) / 1000);
          luuTru.capNhat((d) => { Object.assign(d.ketQua, kq.ketQua || {}); d.buoc[b.ma] = 'xong'; d.ketQua.thoiGian = { ...(d.ketQua.thoiGian || {}), [b.ma]: giay }; });
          nhatKy.tin('bước', b.ma, 'xong sau', giay, 'giây');
          bao({ ...nhan, trangThai: 'xong', chiTiet: kq.chiTiet, giay });
        } catch (e) {
          nhatKy.loi('bước', b.ma, 'lỗi', e, e?.goc ? `| gốc: ${e.goc}` : '');
          bao({ ...nhan, trangThai: 'loi', chiTiet: e?.message || String(e), loai: e?.loai || 'khac' });
          return { xong: false, buocLoi: b.ma, thongBao: e?.message || String(e), loai: e?.loai || 'khac' };
        }
      }
      return { xong: true, ketQua: luuTru.docTrangThai().ketQua };
    } finally { dangChay = false; }
  }

  return { chay, BUOC, dangChay: () => dangChay };
}

module.exports = { taoTienTrinh, ghepBuoc, THU_TU };
