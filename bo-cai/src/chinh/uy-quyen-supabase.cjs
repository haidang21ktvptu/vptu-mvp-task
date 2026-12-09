// Bước Supabase: mở trang đăng ký / trang đồng ý của Supabase trong khung nhúng, bắt địa chỉ chuyển về để lấy mã cấp quyền, nhờ hàm
// bo-cai-uy-quyen đổi thành mã truy cập Management API. Mã truy cập chỉ nằm trong bộ nhớ và trong tệp bí mật đã mã hoá trên máy này.
'use strict';
const { SUPABASE } = require('../chung/cau-hinh.cjs');
const pkce = require('../chung/pkce.cjs');
const { LoiSupabase } = require('../chung/supabase-api.cjs');

const TRANG_XONG = `data:text/html;charset=utf-8,${encodeURIComponent('<!doctype html><meta charset="utf-8"><body style="font:16px system-ui;padding:48px;color:#14243B"><h2>Đã cấp quyền xong</h2><p>Đồng chí xem tiếp hướng dẫn ở khung bên trái.</p>')}`;

// moNgoai(url): mở bằng trình duyệt của máy; congChuyenVe: cổng nội bộ nhận địa chỉ chuyển về (src/chinh/cong-chuyen-ve.cjs).
function taoUyQuyenSupabase({ khung, capPhep, luuTru, nhatKy, bao, moNgoai, congChuyenVe, bayGio = () => Date.now() }) {
  let phien = null;      // { trangThai, maXacMinh, chuyenVe } của lần cấp quyền đang mở
  let goChan = null;
  const baoNenTang = (trangThai, them = {}) => bao('nen-tang', { nenTang: 'supabase', trangThai, ...them });
  const maKichHoat = () => luuTru.docBiMat().maKichHoat;

  async function moDangKy(thu, { ngoai = false } = {}) {
    if (ngoai) { await moNgoai(SUPABASE.dangKy); return; }
    await khung.mo(SUPABASE.dangKy);
    setTimeout(() => { khung.dienThu(thu).catch(() => {}); }, 1200);
  }

  // ngoai = true: mở trang đồng ý bằng trình duyệt của máy; địa chỉ chuyển về được nhận ở cổng nội bộ thay vì bị chặn trong khung nhúng.
  async function moCapQuyen({ ngoai = false } = {}) {
    baoNenTang('dang-mo');
    const ch = await capPhep.cauHinh(maKichHoat());
    const maXacMinh = pkce.taoMaXacMinh();
    const trangThai = pkce.taoTrangThai();
    phien = { trangThai, maXacMinh, chuyenVe: ch.chuyenVe, ngoai };
    goChan?.();
    goChan = null;
    congChuyenVe.dong();
    const url = pkce.diaChiUyQuyen(SUPABASE.uyQuyen, { clientId: ch.clientId, chuyenVe: ch.chuyenVe, trangThai, thuThach: pkce.thuThach(maXacMinh) });
    if (ngoai) {
      await congChuyenVe.mo(ch.chuyenVe, xuLyChuyenVe);
      await moNgoai(url);
    } else {
      goChan = khung.chanChuyenVe(ch.chuyenVe, xuLyChuyenVe);
      await khung.mo(url);
    }
    baoNenTang('cho-dong-y', { ngoai });
  }

  // Trả { ok, thongBao } — khi đi đường trình duyệt của máy, câu này hiện trên trang trả về cho người dùng.
  async function xuLyChuyenVe(url) {
    const p = phien;
    if (!p) return { ok: false, thongBao: 'Lần cấp quyền này đã kết thúc. Đồng chí quay lại cửa sổ bộ cài và bấm "Mở trang cấp quyền" lại.' };
    const kq = pkce.docChuyenVe(url, p.trangThai);
    if (kq.loi) { nhatKy.loi('supabase: chuyển về lỗi', kq.loi); baoNenTang('loi', { thongBao: kq.loi }); return { ok: false, thongBao: kq.loi }; }
    baoNenTang('dang-doi-ma');
    try {
      const m = await capPhep.doiMa({ ma: maKichHoat(), maCapQuyen: kq.ma, maXacMinh: p.maXacMinh, chuyenVe: p.chuyenVe, bayGio: bayGio() });
      nhatKy.giuKin(m.maTruyCap);
      nhatKy.giuKin(m.maLamMoi);
      luuTru.ghiBiMat((d) => { d.supabase = m; });
      luuTru.capNhat((d) => { d.buoc.supabaseCapQuyen = 'xong'; });
      phien = null;
      goChan?.();
      goChan = null;
      nhatKy.tin('supabase: đã được cấp quyền', p.ngoai ? '(qua trình duyệt của máy)' : '(trong khung)');
      if (p.ngoai) setTimeout(() => congChuyenVe.dong(), 1500);   // để trình duyệt kịp nhận trang trả lời rồi mới đóng cổng
      else khung.mo(TRANG_XONG).catch(() => {});
      baoNenTang('da-cap-quyen');
      return { ok: true };
    } catch (e) {
      nhatKy.loi('supabase: đổi mã lỗi', e);
      baoNenTang('loi', { thongBao: e.message });
      return { ok: false, thongBao: e.message };
    }
  }

  // Mã truy cập còn hạn; gần hết hạn thì làm mới qua hàm cấp phép.
  async function layMa() {
    const s = luuTru.docBiMat().supabase;
    if (!s?.maTruyCap) throw new LoiSupabase('Chưa được cấp quyền Supabase. Hãy quay lại bước Tài khoản Supabase và bấm "Mở trang cấp quyền".', { loai: 'quyen' });
    if (s.hetHan - bayGio() > 2 * 60 * 1000) return s.maTruyCap;
    if (!s.maLamMoi) throw new LoiSupabase('Quyền truy cập Supabase đã hết hạn. Hãy quay lại bước Tài khoản Supabase và bấm "Mở trang cấp quyền".', { loai: 'quyen' });
    try {
      const m = await capPhep.lamMoi({ ma: maKichHoat(), maLamMoi: s.maLamMoi, bayGio: bayGio() });
      nhatKy.giuKin(m.maTruyCap);
      nhatKy.giuKin(m.maLamMoi);
      luuTru.ghiBiMat((d) => { d.supabase = m; });
      return m.maTruyCap;
    } catch (e) {
      nhatKy.loi('supabase: làm mới mã lỗi', e);
      throw new LoiSupabase('Quyền truy cập Supabase đã hết hạn. Hãy quay lại bước Tài khoản Supabase và bấm "Mở trang cấp quyền".', { loai: 'quyen', goc: e.message });
    }
  }

  const daCapQuyen = () => Boolean(luuTru.docBiMat().supabase?.maTruyCap);
  function boQuyen() {
    congChuyenVe.dong();
    luuTru.ghiBiMat((d) => { delete d.supabase; });
    luuTru.capNhat((d) => { delete d.buoc.supabaseCapQuyen; });
  }

  return { moDangKy, moCapQuyen, layMa, daCapQuyen, boQuyen, dung: () => congChuyenVe.dong() };
}

module.exports = { taoUyQuyenSupabase };
