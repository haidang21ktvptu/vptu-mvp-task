// Tiến trình cài đặt (đợt 0 — bản thử): tạo tổ chức và một dự án Supabase TRỐNG, tạo trang Cloudflare và đưa một TRANG THỬ lên, rồi tự mở
// địa chỉ để kiểm tra. Chưa áp cơ sở dữ liệu, chưa đưa giao diện thật (đợt 2–3). Mỗi bước ghi kết quả vào trang-thai.json ngay khi xong:
// lỗi giữa chừng thì chạy lại là làm tiếp từ bước dở, không tạo trùng.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { matKhauCsdl } = require('../chung/ten.cjs');
const { THOI_GIAN } = require('../chung/cau-hinh.cjs');

const DAU_TRANG_THU = 'bo-cai-ban-thu';   // chuỗi nhận diện trong trang thử, dùng khi tự kiểm tra địa chỉ
const BUOC = Object.freeze([
  { ma: 'to-chuc', ten: 'Chuẩn bị tổ chức trên Supabase' },
  { ma: 'du-an', ten: 'Tạo dự án cơ sở dữ liệu' },
  { ma: 'cho-du-an', ten: 'Chờ dự án sẵn sàng' },
  { ma: 'trang', ten: 'Tạo trang trên Cloudflare' },
  { ma: 'dua-len', ten: 'Đưa trang thử lên' },
  { ma: 'kiem-dia-chi', ten: 'Kiểm tra địa chỉ truy cập' },
]);

const thoat = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// phuThuoc: { supabase, cloudflare, luuTru, nhatKy, thuMucTaiNguyen, thuMucLamViec, fetch, cho?, bayGio? }
function taoTienTrinh({ supabase, cloudflare, luuTru, nhatKy, thuMucTaiNguyen, thuMucLamViec, fetch: goi, cho = (ms) => new Promise((r) => setTimeout(r, ms)), bayGio = () => Date.now() }) {
  let dangChay = false;

  const viec = {
    async 'to-chuc'(tt) {
      const ds = await supabase.dsToChuc();
      let o = ds.find((x) => x.ma === tt.ketQua.supabaseToChuc) || ds[0];
      if (!o) {
        // Theo tài liệu của Supabase, quyền cấp cho ứng dụng không gồm việc tạo tổ chức; vẫn thử, không được thì chỉ cách làm cho người cài.
        try { o = await supabase.taoToChuc(tt.thongTin.tenDonVi.slice(0, 60)); } catch (e) {
          nhatKy.loi('không tạo được tổ chức Supabase', e);
          const loi = new Error('Tài khoản Supabase này chưa có tổ chức và bộ cài không tạo thay được. Ở bước Tài khoản Supabase, hãy tạo một tổ chức gói Free trên trang của Supabase rồi bấm "Mở trang cấp quyền" lại.', { cause: e });
          loi.loai = 'to-chuc';
          throw loi;
        }
      }
      return { ketQua: { supabaseToChuc: o.ma }, chiTiet: `Tổ chức: ${o.ten}.` };
    },

    async 'du-an'(tt) {
      const ten = tt.thongTin.tenDonVi.slice(0, 60);
      // Sinh và CẤT mật khẩu cơ sở dữ liệu trước khi gọi tạo: nếu bộ cài dừng ngay sau lệnh tạo thì lần chạy lại vẫn còn mật khẩu.
      let matKhau = luuTru.docBiMat().csdlMatKhau;
      if (!matKhau) { matKhau = matKhauCsdl(); luuTru.ghiBiMat((d) => { d.csdlMatKhau = matKhau; }); }
      nhatKy.giuKin(matKhau);
      const daCo = (await supabase.dsDuAn()).find((p) => p.toChuc === tt.ketQua.supabaseToChuc && p.ten === ten && !/REMOVED/i.test(String(p.trangThai)));
      const p = daCo || await supabase.taoDuAn({ ten, toChuc: tt.ketQua.supabaseToChuc, matKhau });
      return { ketQua: { supabaseDuAn: p.ma, supabaseDiaChi: `https://${p.ma}.supabase.co`, supabaseVung: p.vung || null }, chiTiet: daCo ? 'Dùng lại dự án đã tạo ở lần chạy trước.' : `Đã tạo dự án ${p.ma}.` };
    },

    async 'cho-du-an'(tt, bao) {
      const p = await supabase.choSanSang(tt.ketQua.supabaseDuAn, { baoTienDo: (trangThai, giay) => bao(`Trạng thái ${trangThai}, đã chờ ${giay} giây.`) });
      return { ketQua: { supabaseVung: p.vung || tt.ketQua.supabaseVung || null }, chiTiet: 'Dự án đã sẵn sàng.' };
    },

    async trang(tt) {
      const k = await cloudflare.taoDuAn(tt.thongTin.tenDiaChi);
      const khac = k.tenMien !== `${k.ten}.pages.dev`;
      return { ketQua: { pagesTen: k.ten, pagesTenMien: k.tenMien, pagesDiaChi: `https://${k.tenMien}` }, chiTiet: khac ? `Tên đã có nơi khác dùng; Cloudflare cấp địa chỉ ${k.tenMien}.` : `Địa chỉ: ${k.tenMien}.` };
    },

    async 'dua-len'(tt) {
      const nguon = path.join(thuMucTaiNguyen, 'trang-thu', 'index.html');
      const dich = path.join(thuMucLamViec, 'trang-thu');
      fs.rmSync(dich, { recursive: true, force: true });
      fs.mkdirSync(dich, { recursive: true });
      const html = fs.readFileSync(nguon, 'utf8')
        .replaceAll('{{TEN_DON_VI}}', thoat(tt.thongTin.tenDonVi))
        .replaceAll('{{THOI_DIEM}}', thoat(new Date(bayGio()).toLocaleString('vi-VN')))
        .replaceAll('{{DU_AN}}', thoat(tt.ketQua.supabaseDuAn || ''));
      fs.writeFileSync(path.join(dich, 'index.html'), html);
      const k = await cloudflare.duaLen(dich, tt.ketQua.pagesTen);
      return { ketQua: { pagesDiaChiLan: k.diaChiLan }, chiTiet: 'Đã đưa trang thử lên.' };
    },

    async 'kiem-dia-chi'(tt, bao) {
      const batDau = bayGio();
      let loiCuoi = '';
      for (;;) {
        for (const url of [tt.ketQua.pagesDiaChi, tt.ketQua.pagesDiaChiLan].filter(Boolean)) {
          try {
            const tl = await goi(url, { method: 'GET', signal: AbortSignal.timeout(THOI_GIAN.mangMs) });
            if (tl.ok && (await tl.text()).includes(DAU_TRANG_THU)) return { ketQua: { pagesDaKiem: url }, chiTiet: `Mở được ${url}.` };
            loiCuoi = `mã ${tl.status}`;
          } catch (e) { loiCuoi = String(e?.message || e); }
        }
        const giay = Math.round((bayGio() - batDau) / 1000);
        if (bayGio() - batDau > THOI_GIAN.choTrangMs) throw new Error(`Trang đã đưa lên nhưng chưa mở được sau ${giay} giây (${loiCuoi}). Bấm chạy lại để kiểm tra tiếp.`);
        bao(`Địa chỉ mới đang được Cloudflare kích hoạt, đã chờ ${giay} giây.`);
        await cho(6000);
      }
    },
  };

  // Chạy các bước chưa xong. bao({ ma, ten, trangThai: 'dang-chay' | 'xong' | 'loi', chiTiet, giay }) cho từng bước.
  async function chay(bao = () => {}) {
    if (dangChay) throw new Error('Tiến trình cài đặt đang chạy.');
    dangChay = true;
    try {
      for (const b of BUOC) {
        let tt = luuTru.docTrangThai();
        if (tt.buoc[b.ma] === 'xong') { bao({ ...b, trangThai: 'xong', chiTiet: 'Đã xong từ lần chạy trước.', boQua: true }); continue; }
        const batDau = bayGio();
        bao({ ...b, trangThai: 'dang-chay' });
        nhatKy.tin('bước', b.ma, 'bắt đầu');
        try {
          const kq = await viec[b.ma](tt, (chiTiet) => bao({ ...b, trangThai: 'dang-chay', chiTiet }));
          const giay = Math.round((bayGio() - batDau) / 1000);
          tt = luuTru.capNhat((d) => { Object.assign(d.ketQua, kq.ketQua || {}); d.buoc[b.ma] = 'xong'; d.ketQua.thoiGian = { ...(d.ketQua.thoiGian || {}), [b.ma]: giay }; });
          nhatKy.tin('bước', b.ma, 'xong sau', giay, 'giây');
          bao({ ...b, trangThai: 'xong', chiTiet: kq.chiTiet, giay });
        } catch (e) {
          nhatKy.loi('bước', b.ma, 'lỗi', e);
          bao({ ...b, trangThai: 'loi', chiTiet: e?.message || String(e), loai: e?.loai || 'khac' });
          return { xong: false, buocLoi: b.ma, thongBao: e?.message || String(e), loai: e?.loai || 'khac' };
        }
      }
      return { xong: true, ketQua: luuTru.docTrangThai().ketQua };
    } finally { dangChay = false; }
  }

  return { chay, BUOC, dangChay: () => dangChay };
}

module.exports = { taoTienTrinh, BUOC, DAU_TRANG_THU };
