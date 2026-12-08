// Trang Xem (v3.38, migration 0146 — CAU-HOI X-1): theo dõi nhiệm vụ KHÔNG cần đăng nhập bằng liên kết có mã riêng "…/Xem#k=<mã>".
// Phần THUẦN (không DOM, không mạng; unit test frontend/tests/xem.test.mjs): đọc mã từ phần sau dấu # của địa chỉ (phần này trình duyệt không gửi
// lên máy chủ trang), xếp nhiệm vụ theo LOẠI VĂN BẢN rồi theo từng văn bản, đếm số, lọc, tìm. Dữ liệu là kết quả hàm xem_cong_khai (0146).
import { DUONG_XEM, tachDuong } from './tuyen.js';

export { DUONG_XEM };

// Đường dẫn là trang Xem? "…/Xem" — không phân biệt chữ hoa / thường; "Xem.html", "Xem/" cũng nhận; "…/Xem/<gì đó>" thì không.
export function laDuongXem(pathname, base) {
  const t = tachDuong(pathname, base);
  return Boolean(t) && String(t.duong).toLowerCase() === DUONG_XEM.toLowerCase() && !t.the;
}

// "#k=<mã>" hoặc "#<mã>" → mã (32–128 ký tự chữ, số); không đúng dạng → ''.
export function docMa(hash) {
  const s = String(hash || '').replace(/^#/, '');
  const m = /^(?:k=)?([A-Za-z0-9]{32,128})$/.exec(s);
  return m ? m[1] : '';
}
// goc: location.origin; base: "/vptu-mvp-task/" (BASE_URL) → đường liên kết đầy đủ để gửi đi.
export const taoLienKet = (goc, base, ma) => `${goc}${base}${DUONG_XEM}#k=${ma}`;

// Loại văn bản: tên (như lib/kl/nhap/chuan-hoa.js LOAI_VB) và thứ tự hiển thị — kết luận, thông báo, nghị quyết trước; công văn, văn bản khác sau.
export const LOAI = [
  ['KL_BTV', 'Kết luận Hội nghị Ban Thường vụ'], ['TB_THUONG_TRUC', 'Thông báo của Thường trực Tỉnh ủy'],
  ['KL_BCH', 'Kết luận Ban Chấp hành Đảng bộ tỉnh'], ['NQ_BCH', 'Nghị quyết Ban Chấp hành Đảng bộ tỉnh'], ['NQ_TW', 'Nghị quyết Trung ương'],
  ['CONG_VAN', 'Công văn'], ['KHAC', 'Văn bản khác'],
];
export const tenLoai = (ma) => (LOAI.find(([k]) => k === ma) || [null, 'Văn bản khác'])[1];
const thuTuLoai = (ma) => { const i = LOAI.findIndex(([k]) => k === ma); return i < 0 ? LOAI.length : i; };
const loaiCua = (r) => (LOAI.some(([k]) => k === r?.loai) ? r.loai : 'KHAC');   // loại trống / loại chưa có tên ở đây → "Văn bản khác"
// Khoá của một văn bản trong danh sách: số ký hiệu + ngày ban hành (hàm 0146 không trả mã định danh nội bộ).
export const khoaVb = (r) => `${r?.so_ky_hieu || ''}|${r?.ngay_ban_hanh || ''}`;

// Tình trạng gọn cho người xem (trang_thai của v_nhiem_vu — hàm trang_thai_dong): nhom = xong | trong (đang thực hiện trong hạn) | qua (quá hạn
// chưa hoàn thành); nhan = chữ trên dòng; sap = sắp đến hạn (nhãn vàng).
const NHAN_TRONG = { SAP_DEN_HAN: 'Sắp đến hạn', THUONG_XUYEN: 'Thường xuyên', CHO_DIEU_KIEN: 'Chờ điều kiện', CHO_NGHIEM_THU: 'Đã nộp kết quả, chờ xác nhận' };
export function tinhTrang(r) {
  const t = r?.trang_thai || '';
  if (t === 'HOAN_THANH') return { nhom: 'xong', nhan: 'Đã hoàn thành' };
  if (t === 'QUA_HAN' || t === 'QUA_HAN_NGHIEM_THU') {
    const n = Number(r.so_ngay_qua) || 0;
    return { nhom: 'qua', nhan: n > 0 ? `Quá hạn ${n} ngày` : 'Quá hạn' };
  }
  return { nhom: 'trong', nhan: NHAN_TRONG[t] || 'Đang thực hiện', sap: t === 'SAP_DEN_HAN' };
}

export function demSo(ds) {
  const d = { tong: ds.length, xong: 0, trong: 0, qua: 0 };
  ds.forEach((r) => { d[tinhTrang(r).nhom] += 1; });
  return { ...d, tyLe: d.tong ? d.xong / d.tong : 0 };
}

const boDau = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
// loc: { tim, loai (mã loại | null = tất cả), vanBan (khoaVb | ''), tinhTrang ('' | xong | trong | qua) }
export function locDs(ds, loc = {}) {
  const tu = boDau(loc.tim).trim();
  return ds.filter((r) => (loc.loai == null || loaiCua(r) === loc.loai)
    && (!loc.vanBan || khoaVb(r) === loc.vanBan)
    && (!loc.tinhTrang || tinhTrang(r).nhom === loc.tinhTrang)
    && (!tu || boDau(`${r.ma} ${r.noi_dung} ${r.so_ky_hieu || ''} ${r.chu_tri || ''} ${r.don_vi || ''} ${r.co_quan_trinh || ''}`).includes(tu)));
}

// Số theo từng loại văn bản (bảng "Chia theo loại văn bản"), theo thứ tự LOAI; chỉ loại có nhiệm vụ.
export function theoLoai(ds) {
  const m = new Map();
  ds.forEach((r) => { const k = loaiCua(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); });
  return [...m.entries()].sort((a, b) => thuTuLoai(a[0]) - thuTuLoai(b[0])).map(([loai, viec]) => ({
    loai, ten: tenLoai(loai), soVanBan: new Set(viec.map(khoaVb)).size, ...demSo(viec),
  }));
}

const xepVb = (a, b) => (a.ngay < b.ngay ? 1 : a.ngay > b.ngay ? -1 : a.soKyHieu.localeCompare(b.soKyHieu, 'vi', { numeric: true }));
// Danh sách văn bản (để lọc): [{ khoa, soKyHieu, ngay }] mới ban hành trước; loai = null → mọi loại.
export function dsVanBan(ds, loai = null) {
  const m = new Map();
  ds.forEach((r) => {
    if (r.so_ky_hieu && (loai == null || loaiCua(r) === loai)) m.set(khoaVb(r), { khoa: khoaVb(r), soKyHieu: r.so_ky_hieu, ngay: r.ngay_ban_hanh || '' });
  });
  return [...m.values()].sort(xepVb);
}

// Nhóm để vẽ danh sách: loại văn bản → từng văn bản (mới ban hành trước) → nhiệm vụ (giữ thứ tự máy chủ trả về trong từng văn bản).
export function nhomVanBan(ds) {
  const loai = new Map();
  ds.forEach((r) => {
    const k = loaiCua(r);
    if (!loai.has(k)) loai.set(k, new Map());
    const vb = loai.get(k); const kv = khoaVb(r);
    if (!vb.has(kv)) vb.set(kv, { khoa: kv, soKyHieu: r.so_ky_hieu || '', ngay: r.ngay_ban_hanh || '', hoiNghi: r.hoi_nghi ?? null, viec: [] });
    vb.get(kv).viec.push(r);
  });
  return [...loai.entries()].sort((a, b) => thuTuLoai(a[0]) - thuTuLoai(b[0])).map(([k, vb]) => ({
    loai: k, ten: tenLoai(k), vanBan: [...vb.values()].sort(xepVb).map((v) => ({ ...v, ...demSo(v.viec) })),
  }));
}

export const ngayVN = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; };
export const phanTram = (x) => `${(Math.round(x * 1000) / 10).toLocaleString('vi-VN')}%`;
