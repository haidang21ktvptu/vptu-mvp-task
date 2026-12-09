// Các bước cài đặt trên hai nền tảng: tổ chức và dự án Supabase, trang Cloudflare Pages. Mỗi bước: { ten, lam(trangThai, bao) → { ketQua, chiTiet } }.
'use strict';
const { matKhauCsdl } = require('../chung/ten.cjs');

function buocNenTang({ supabase, cloudflare, luuTru, nhatKy }) {
  return {
    'to-chuc': { ten: 'Chuẩn bị tổ chức trên Supabase', async lam(tt) {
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
    } },

    'du-an': { ten: 'Tạo dự án cơ sở dữ liệu', async lam(tt) {
      const ten = tt.thongTin.tenDonVi.slice(0, 60);
      // Sinh và CẤT mật khẩu cơ sở dữ liệu trước khi gọi tạo: nếu bộ cài dừng ngay sau lệnh tạo thì lần chạy lại vẫn còn mật khẩu.
      let matKhau = luuTru.docBiMat().csdlMatKhau;
      if (!matKhau) { matKhau = matKhauCsdl(); luuTru.ghiBiMat((d) => { d.csdlMatKhau = matKhau; }); }
      nhatKy.giuKin(matKhau);
      const daCo = (await supabase.dsDuAn()).find((p) => p.toChuc === tt.ketQua.supabaseToChuc && p.ten === ten && !/REMOVED/i.test(String(p.trangThai)));
      const p = daCo || await supabase.taoDuAn({ ten, toChuc: tt.ketQua.supabaseToChuc, matKhau });
      return { ketQua: { supabaseDuAn: p.ma, supabaseDiaChi: `https://${p.ma}.supabase.co`, supabaseVung: p.vung || null }, chiTiet: daCo ? 'Dùng lại dự án đã tạo ở lần chạy trước.' : `Đã tạo dự án ${p.ma}.` };
    } },

    'cho-du-an': { ten: 'Chờ dự án sẵn sàng', async lam(tt, bao) {
      const p = await supabase.choSanSang(tt.ketQua.supabaseDuAn, { baoTienDo: (trangThai, giay) => bao(`Trạng thái ${trangThai}, đã chờ ${giay} giây.`) });
      return { ketQua: { supabaseVung: p.vung || tt.ketQua.supabaseVung || null }, chiTiet: 'Dự án đã sẵn sàng.' };
    } },

    trang: { ten: 'Tạo trang trên Cloudflare', async lam(tt) {
      const k = await cloudflare.taoDuAn(tt.thongTin.tenDiaChi);
      const khac = k.tenMien !== `${k.ten}.pages.dev`;
      return { ketQua: { pagesTen: k.ten, pagesTenMien: k.tenMien, pagesDiaChi: `https://${k.tenMien}` }, chiTiet: khac ? `Tên đã có nơi khác dùng; Cloudflare cấp địa chỉ ${k.tenMien}.` : `Địa chỉ: ${k.tenMien}.` };
    } },
  };
}

module.exports = { buocNenTang };
