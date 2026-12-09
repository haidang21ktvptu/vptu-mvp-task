// Các bước cài HỆ THỐNG lên dự án của đơn vị (docs/BO-CAI.md mục 12): kích hoạt giấy phép, cơ sở dữ liệu, tên đơn vị và tài khoản quản trị, các hàm,
// cách đăng nhập, giao diện, kiểm tra, thư mục bàn giao. Mỗi bước: { ten, lam(trangThai, bao) → { ketQua, chiTiet } }; chạy lại bước nào cũng an toàn.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { apCsdl } = require('../chung/csdl.cjs');
const { sqlKhoiTao, docKetQua, tenPhongTheoMa } = require('../chung/khoi-tao.cjs');
const { hoanThien } = require('../chung/giao-dien.cjs');
const { cauHinhDonVi, TEN_DANG_NHAP_QUAN_TRI } = require('../chung/don-vi.cjs');
const { htmlPhieu, ngayVN } = require('../chung/phieu-ban-giao.cjs');
const { matKhauTam } = require('../chung/ten.cjs');
const { HAM } = require('../chung/cho-giu.cjs');
const { THOI_GIAN } = require('../chung/cau-hinh.cjs');

// Đọc đối tượng cấu hình từ nội dung tệp cau-hinh.js đang phục vụ ("window.__CAU_HINH__ = { … };").
function docCauHinhDaDua(chu) {
  const dau = chu.indexOf('{', chu.indexOf('window.__CAU_HINH__'));
  const cuoi = chu.lastIndexOf('}');
  if (chu.indexOf('window.__CAU_HINH__') < 0 || dau < 0 || cuoi <= dau) return null;
  try { return JSON.parse(chu.slice(dau, cuoi + 1)); } catch { return null; }
}

// pv: { supabase, cloudflare, capPhep, sanPham, luuTru, nhatKy, thuMucLamViec, thuMucTaiLieu, tepBieuTrung(), fetch, phienBanBoCai, cho?, bayGio? }
function buocHeThong({ supabase, cloudflare, capPhep, sanPham, luuTru, nhatKy, thuMucLamViec, thuMucTaiLieu, tepBieuTrung = () => null, fetch: goi, phienBanBoCai = '',
  cho = (ms) => new Promise((r) => setTimeout(r, ms)), bayGio = () => Date.now() }) {
  const duAn = (tt) => tt.ketQua.supabaseDuAn;
  const thuMucGiaoDien = path.join(thuMucLamViec, 'giao-dien');
  // Thông tin báo cho nơi cấp mã khi kích hoạt: tên đơn vị, phiên bản, (sau khi cài xong) địa chỉ truy cập. Không gửi dữ liệu nào khác.
  const thongTinCai = (tt, them = {}) => ({ ten_don_vi: tt.thongTin.tenDonVi, phien_ban: `${sanPham.banKe().phienBan}; bộ cài ${phienBanBoCai}`.slice(0, 40), ...them });
  const kichHoat = (tt, them) => capPhep.kichHoat({ ma: luuTru.docBiMat().maKichHoat, maCaiDat: tt.ketQua.maCaiDat || null, thongTin: thongTinCai(tt, them) });

  return {
    'kich-hoat': { ten: 'Kích hoạt giấy phép', async lam(tt) {
      const k = await kichHoat(tt);
      return { ketQua: { maCaiDat: k.maCaiDat, giayPhepHetHan: k.hetHan, mayChuGiayPhep: capPhep.diaChi() }, chiTiet: k.hetHan ? `Giấy phép dùng đến hết ngày ${ngayVN(k.hetHan)}.` : 'Giấy phép không thời hạn.' };
    } },

    csdl: { ten: 'Cài cơ sở dữ liệu', async lam(tt, bao) {
      const k = await apCsdl({ chaySql: (sql) => supabase.chaySql(duAn(tt), sql), ds: sanPham.banKe().csdl, docTep: sanPham.docCsdl, bao: (b) => bao(`Đã xong ${b.thuTu}/${b.tong} phần.`) });
      return { ketQua: { csdlSoPhan: k.tong }, chiTiet: k.daCo ? `Đủ ${k.tong} phần (${k.daCo} phần đã có từ lần chạy trước).` : `Đã cài ${k.tong} phần.` };
    } },

    'khoi-tao': { ten: 'Đặt tên đơn vị, phòng và tài khoản quản trị', async lam(tt) {
      // Mã và mật khẩu tạm của tài khoản quản trị được cất TRƯỚC khi gửi lệnh: bộ cài dừng giữa chừng thì lần chạy lại dùng đúng giá trị cũ.
      let id = tt.ketQua.quanTriId;
      if (!id) { id = randomUUID(); luuTru.capNhat((d) => { d.ketQua.quanTriId = id; }); }
      let mk = luuTru.docBiMat().quanTriMatKhauTam;
      if (!mk) { mk = matKhauTam(); luuTru.ghiBiMat((d) => { d.quanTriMatKhauTam = mk; }); }
      nhatKy.giuKin(mk);
      const { tenDonVi, phong, quanTri } = tt.thongTin;
      const k = docKetQua(await supabase.chaySql(duAn(tt), sqlKhoiTao({ tenDonVi, phong, quanTri: { id, hoTen: quanTri, matKhauTam: mk } })));
      if (!k.coQuanTri) throw new Error('Cơ sở dữ liệu chưa nhận tài khoản quản trị. Bấm chạy lại.');
      // Danh sách phòng trong cơ sở dữ liệu khác danh sách vừa nhập: hệ thống đang dùng nên câu lệnh đã giữ nguyên (khoi-tao.cjs).
      if (k.phongHienCo.join('\n') !== tenPhongTheoMa(phong).join('\n')) {
        throw Object.assign(new Error(`Hệ thống của đơn vị đã có cán bộ hoặc nhiệm vụ nên bộ cài không đổi danh sách phòng (đổi sẽ làm lệch phòng của cán bộ). Hãy quay lại bước 1 và nhập các phòng đúng như đang có: ${k.phongHienCo.join('; ') || '(chưa có phòng nào)'}.`), { loai: 'dang-dung' });
      }
      if (!k.soLich) nhatKy.loi('chưa đặt được lịch chạy hằng ngày (pg_cron)', k.loiLich || '');
      return { ketQua: { quanTriId: k.quanTriId, quanTriChoDoi: k.choDoiMatKhau, soLich: k.soLich, soPhong: k.soPhong },
        chiTiet: `${k.soPhong} phòng, tài khoản quản trị "${TEN_DANG_NHAP_QUAN_TRI}"${k.soLich ? ', lịch chạy hằng ngày.' : '. Chưa đặt được lịch chạy hằng ngày (ghi ở phiếu bàn giao).'}` };
    } },

    ham: { ten: 'Cài các chức năng chạy ở máy chủ', async lam(tt, bao) {
      for (const [i, ten] of HAM.entries()) {
        bao(`Đang cài chức năng ${i + 1}/${HAM.length}.`);
        await supabase.trienKhaiHam(duAn(tt), { ten, tep: sanPham.tepHam(ten) });
      }
      return { ketQua: { hamDaCai: HAM.length }, chiTiet: `Đã cài ${HAM.length} chức năng.` };
    } },

    'dang-nhap': { ten: 'Đặt cách đăng nhập', async lam(tt) {
      const k = await supabase.datCauHinhDangNhap(duAn(tt), { diaChi: tt.ketQua.pagesDiaChi });
      if (!k.matKhau) nhatKy.loi('chưa đặt được chính sách mật khẩu ở Supabase', k.goc);
      return { ketQua: { chinhSachMatKhau: k.matKhau }, chiTiet: 'Chỉ quản trị hệ thống tạo được tài khoản; không ai tự đăng ký được.' };
    } },

    'giao-dien': { ten: 'Đưa giao diện lên', async lam(tt, bao) {
      const khoaCongKhai = await supabase.khoaCongKhai(duAn(tt));
      const k = hoanThien({ nguon: sanPham.thuMucGiaoDien, dich: thuMucGiaoDien, cauHinh: cauHinhDonVi(tt.thongTin), supabaseUrl: tt.ketQua.supabaseDiaChi, khoaCongKhai,
        mayChuGiayPhep: tt.ketQua.mayChuGiayPhep, maCaiDat: tt.ketQua.maCaiDat, bieuTrung: tepBieuTrung() });
      bao(`Đang đưa ${k.soTep} tệp lên Cloudflare.`);
      const d = await cloudflare.duaLen(thuMucGiaoDien, tt.ketQua.pagesTen);
      return { ketQua: { pagesDiaChiLan: d.diaChiLan, giaoDienSoTep: k.soTep }, chiTiet: `Đã đưa ${k.soTep} tệp lên.` };
    } },

    'kiem-dia-chi': { ten: 'Kiểm tra hệ thống đã chạy', async lam(tt, bao) {
      const batDau = bayGio();
      let loiCuoi = '';
      for (;;) {
        for (const url of [tt.ketQua.pagesDiaChi, tt.ketQua.pagesDiaChiLan].filter(Boolean)) {
          try {
            const tl = await goi(`${url}/cau-hinh.js`, { method: 'GET', cache: 'no-store', signal: AbortSignal.timeout(THOI_GIAN.mangMs) });
            const ch = tl.ok ? docCauHinhDaDua(await tl.text()) : null;
            if (ch && ch.VITE_SUPABASE_URL === tt.ketQua.supabaseDiaChi && ch.VITE_GIAY_PHEP_MA_CAI_DAT === tt.ketQua.maCaiDat) {
              // Giao diện đã lên đúng bản. Hỏi máy chủ dữ liệu bằng chính khoá công khai trong tệp cấu hình (hàm công khai có từ migration 0147).
              const csdl = await goi(`${tt.ketQua.supabaseDiaChi}/rest/v1/rpc/cong_thong_tin_mo`, { method: 'POST', headers: { apikey: ch.VITE_SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
                body: '{}', signal: AbortSignal.timeout(THOI_GIAN.mangMs) });
              if (!csdl.ok) throw Object.assign(new Error(`Giao diện đã lên nhưng máy chủ dữ liệu chưa trả lời đúng (mã ${csdl.status}). Chờ một phút rồi bấm chạy lại.`), { dung: true });
              return { ketQua: { pagesDaKiem: url }, chiTiet: `Mở được ${url}; máy chủ dữ liệu trả lời.` };
            }
            loiCuoi = tl.ok ? 'tệp cấu hình chưa phải bản mới' : `mã ${tl.status}`;
          } catch (e) {
            if (e?.dung) throw e;
            loiCuoi = String(e?.message || e);
          }
        }
        const giay = Math.round((bayGio() - batDau) / 1000);
        if (bayGio() - batDau > THOI_GIAN.choTrangMs) throw new Error(`Giao diện đã đưa lên nhưng chưa mở được sau ${giay} giây (${loiCuoi}). Bấm chạy lại để kiểm tra tiếp.`);
        bao(`Địa chỉ mới đang được Cloudflare kích hoạt, đã chờ ${giay} giây.`);
        await cho(6000);
      }
    } },

    'ban-giao': { ten: 'Ghi thư mục bàn giao', async lam(tt) {
      // Báo địa chỉ cho nơi cấp mã (để biết mã đang dùng ở đâu). Không báo được thì vẫn bàn giao; lần chạy lại sẽ báo tiếp.
      let daBao = true;
      try { await kichHoat(tt, { dia_chi: tt.ketQua.pagesDiaChi }); } catch (e) { daBao = false; nhatKy.loi('chưa báo được địa chỉ cho hệ thống cấp phép', e); }
      const thuMuc = path.join(thuMucTaiLieu, `Ban giao HTQTNV - ${tt.thongTin.tenDiaChi}`);
      fs.mkdirSync(thuMuc, { recursive: true });
      fs.copyFileSync(sanPham.tepMaNguon, path.join(thuMuc, 'ma-nguon.zip'));
      fs.rmSync(path.join(thuMuc, 'giao-dien'), { recursive: true, force: true });
      fs.cpSync(thuMucGiaoDien, path.join(thuMuc, 'giao-dien'), { recursive: true });
      const mk = tt.ketQua.quanTriChoDoi ? luuTru.docBiMat().quanTriMatKhauTam || null : null;
      fs.writeFileSync(path.join(thuMuc, 'Phieu-ban-giao.html'), htmlPhieu({ tenDonVi: tt.thongTin.tenDonVi, diaChi: tt.ketQua.pagesDiaChi,
        quanTri: { tenDangNhap: TEN_DANG_NHAP_QUAN_TRI, hoTen: tt.thongTin.quanTri, matKhauTam: mk }, thu: tt.thongTin.thu, supabaseDuAn: duAn(tt), supabaseVung: tt.ketQua.supabaseVung,
        pagesTen: tt.ketQua.pagesTen, phienBan: sanPham.banKe().phienBan, giayPhepHetHan: tt.ketQua.giayPhepHetHan, soLich: tt.ketQua.soLich, soPhong: tt.ketQua.soPhong,
        lucCai: new Date(bayGio() + 7 * 3600 * 1000).toISOString() }));   // cộng 7 giờ: phần ngày của chuỗi là ngày theo giờ Việt Nam
      return { ketQua: { thuMucBanGiao: thuMuc, daBaoDiaChi: daBao }, chiTiet: `Đã ghi phiếu bàn giao, bản giao diện và mã nguồn vào ${thuMuc}.` };
    } },
  };
}

module.exports = { buocHeThong, docCauHinhDaDua };
