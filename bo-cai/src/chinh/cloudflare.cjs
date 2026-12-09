// Bước Cloudflare: mọi việc đi qua wrangler (công cụ chính hãng) chạy ngầm trong bộ cài. Trang đăng ký và trang đồng ý của Cloudflare hiện
// trong khung nhúng; khi người dùng bấm "Allow", trang chuyển về cổng tạm của wrangler trên chính máy này (localhost:8976) và wrangler tự
// nhận quyền. Sau đó bộ cài tạo dự án Pages và đưa thư mục giao diện lên.
'use strict';
const { CLOUDFLARE } = require('../chung/cau-hinh.cjs');
const doc = require('../chung/wrangler-doc.cjs');

const CHO_DONG_Y_MS = 3 * 60 * 1000;   // wrangler tự dừng chờ sau khoảng 2 phút; bộ cài cho dư một phút rồi tự dừng tiến trình

class LoiCloudflare extends Error {
  constructor(thongBao, { goc = '', loai = 'khac' } = {}) { super(thongBao); this.name = 'LoiCloudflare'; this.goc = goc; this.loai = loai; }
}

function dienGiai(ra, macDinh) {
  if (doc.canXacNhanThu(ra)) return new LoiCloudflare('Cloudflare yêu cầu xác nhận địa chỉ thư trước. Hãy mở hộp thư, bấm đường dẫn xác nhận của Cloudflare rồi chạy lại.', { goc: duoi(ra), loai: 'thu' });
  if (doc.chuaDangNhap(ra)) return new LoiCloudflare('Chưa được cấp quyền Cloudflare. Hãy quay lại bước Tài khoản Cloudflare và bấm "Mở trang cấp quyền".', { goc: duoi(ra), loai: 'quyen' });
  return new LoiCloudflare(macDinh, { goc: duoi(ra) });
}
const duoi = (ra) => doc.sach(ra).trim().split(/\r?\n/).slice(-8).join(' | ').slice(-700);

function taoCloudflare({ congCu, khung, luuTru, nhatKy, bao, moNgoai }) {
  let dangCapQuyen = null;
  const baoNenTang = (trangThai, them = {}) => bao('nen-tang', { nenTang: 'cloudflare', trangThai, ...them });
  const taiKhoan = () => luuTru.docTrangThai().ketQua.cloudflareTaiKhoan || null;
  const envTaiKhoan = () => (taiKhoan() ? { CLOUDFLARE_ACCOUNT_ID: taiKhoan() } : {});
  const chay = (thamSo, tuyChon = {}) => congCu.chayWrangler(thamSo, { env: envTaiKhoan(), ...tuyChon }).xong;

  // { dangNhap, taiKhoan: [...] } theo `wrangler whoami`.
  async function trangThai() {
    const k = await congCu.chayWrangler(['whoami'], { toiDaMs: 60000 }).xong;
    const ds = doc.timMaTaiKhoan(k.ra);
    return { dangNhap: k.ma === 0 && ds.length > 0 && (doc.whoamiDaDangNhap(k.ra) || !doc.chuaDangNhap(k.ra)), taiKhoan: ds };
  }

  async function moDangKy(thu, { ngoai = false } = {}) {
    if (ngoai) { await moNgoai(CLOUDFLARE.dangKy); return; }
    await khung.mo(CLOUDFLARE.dangKy);
    setTimeout(() => { khung.dienThu(thu).catch(() => {}); }, 1500);
  }

  // Khởi động `wrangler login`, mở trang đồng ý trong khung (hoặc bằng trình duyệt của máy khi ngoai = true — wrangler nhận quyền qua cổng tạm
  // trên máy nên hai đường như nhau). Kết quả báo về màn hình qua sự kiện 'nen-tang'.
  async function moCapQuyen({ ngoai = false } = {}) {
    baoNenTang('dang-mo');
    // Lần cấp quyền trước còn chạy thì dừng và CHỜ nó kết thúc hẳn: wrangler nghe ở một cổng cố định trên máy, hai tiến trình không dùng chung được.
    if (dangCapQuyen) { const cu = dangCapQuyen; dangCapQuyen = null; cu.huy(); await cu.daDung; }
    let daMo = false;
    const tienTrinh = congCu.chayWrangler(['login', '--browser=false'], {
      toiDaMs: CHO_DONG_Y_MS,
      khiCoChu: (_doan, toanBo) => {
        if (daMo) return;
        const url = doc.timDiaChiDangNhap(toanBo);
        if (!url) return;
        daMo = true;
        Promise.resolve().then(() => (ngoai ? moNgoai(url) : khung.mo(url))).then(() => baoNenTang('cho-dong-y', { ngoai })).catch((e) => { nhatKy.loi('cloudflare: không mở được trang đồng ý', e); baoNenTang('loi', { thongBao: 'Không mở được trang cấp quyền của Cloudflare.' }); });
      },
    });
    dangCapQuyen = tienTrinh;
    tienTrinh.xong.then(async (k) => {
      if (dangCapQuyen !== tienTrinh) return;   // đã có lần cấp quyền mới thay thế
      dangCapQuyen = null;
      if (k.daHuy && !k.hetGio) return;
      if (k.ma === 0 && doc.daDangNhap(k.ra)) {
        const tt = await trangThai();
        if (!tt.dangNhap) { baoNenTang('loi', { thongBao: 'Cloudflare đã đồng ý nhưng bộ cài chưa đọc được tài khoản. Hãy bấm "Mở trang cấp quyền" lại.' }); return; }
        luuTru.capNhat((d) => { d.buoc.cloudflareCapQuyen = 'xong'; d.ketQua.cloudflareTaiKhoan = tt.taiKhoan[0]; d.ketQua.cloudflareSoTaiKhoan = tt.taiKhoan.length; });
        nhatKy.tin('cloudflare: đã được cấp quyền, số tài khoản', tt.taiKhoan.length);
        baoNenTang('da-cap-quyen');
        return;
      }
      nhatKy.loi('cloudflare: cấp quyền chưa xong', k.ma, duoi(k.ra));
      if (k.hetGio || doc.hetGioDangNhap(k.ra)) baoNenTang('het-gio', { thongBao: 'Đã hết thời gian chờ đồng ý. Hãy bấm "Mở trang cấp quyền" lại rồi bấm "Allow" trong vòng 2 phút.' });
      else if (!daMo) baoNenTang('loi', { thongBao: 'Công cụ Cloudflare không khởi động được bước cấp quyền. Hãy chạy lại bộ cài.' });
      else baoNenTang('loi', { thongBao: 'Cloudflare chưa cấp quyền. Hãy bấm "Mở trang cấp quyền" lại.' });
    });
  }
  const dungCapQuyen = () => { dangCapQuyen?.huy(); dangCapQuyen = null; };

  async function dsDuAn() {
    const k = await chay(['pages', 'project', 'list'], { toiDaMs: 90000 });
    if (k.ma !== 0) throw dienGiai(k.ra, 'Không đọc được danh sách trang trên Cloudflare. Hãy chạy lại.');
    return doc.dsDuAnPages(k.ra);
  }

  // Tạo dự án Pages (nếu chưa có). Trả { ten, tenMien, daCo } — tenMien là địa chỉ Cloudflare thực cấp (có thể kèm đuôi nếu tên đã có người dùng).
  async function taoDuAn(ten) {
    let ds = await dsDuAn();
    let o = ds.find((d) => d.ten === ten);
    const daCo = Boolean(o);
    if (!o) {
      const k = await chay(['pages', 'project', 'create', ten, '--production-branch', CLOUDFLARE.nhanhChinh], { toiDaMs: 120000 });
      if (k.ma !== 0 && !doc.duAnDaCo(k.ra)) throw dienGiai(k.ra, 'Cloudflare không tạo được trang. Hãy chạy lại; nếu vẫn lỗi thì đổi tên địa chỉ.');
      ds = await dsDuAn();
      o = ds.find((d) => d.ten === ten);
      if (!o) { const tim = doc.diaChiChinh(doc.timDiaChiPages(k.ra)); o = { ten, tenMien: tim ? [tim.replace(/^https:\/\//, '')] : [] }; }
    }
    const tenMien = o.tenMien.find((t) => t.endsWith('.pages.dev')) || o.tenMien[0] || `${ten}.pages.dev`;
    return { ten, tenMien, daCo };
  }

  // Đưa một thư mục tệp tĩnh lên dự án Pages. Trả { diaChiLan } — địa chỉ riêng của lần đưa lên (để kiểm tra ngay, trước khi địa chỉ chính cập nhật).
  async function duaLen(thuMuc, ten) {
    const k = await chay(['pages', 'deploy', thuMuc, '--project-name', ten, '--branch', CLOUDFLARE.nhanhChinh, '--commit-dirty=true'], { toiDaMs: 10 * 60 * 1000 });
    if (k.ma !== 0) throw dienGiai(k.ra, 'Không đưa được giao diện lên Cloudflare. Hãy kiểm tra mạng rồi chạy lại.');
    const ds = doc.timDiaChiPages(k.ra);
    return { diaChiLan: ds[ds.length - 1] || null };
  }

  async function boQuyen() {
    dungCapQuyen();
    await congCu.chayWrangler(['logout'], { toiDaMs: 60000 }).xong;
    luuTru.capNhat((d) => { delete d.buoc.cloudflareCapQuyen; delete d.ketQua.cloudflareTaiKhoan; });
  }

  return { trangThai, moDangKy, moCapQuyen, dungCapQuyen, dsDuAn, taoDuAn, duaLen, boQuyen };
}

module.exports = { taoCloudflare, LoiCloudflare };
