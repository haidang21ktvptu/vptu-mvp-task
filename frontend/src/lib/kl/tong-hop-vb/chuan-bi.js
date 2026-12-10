// Tổng hợp nhiệm vụ theo loại văn bản (v3.41 — chủ dự án yêu cầu 10/12/2026, CAU-HOI nhóm Y): CHUẨN BỊ SỐ LIỆU. Thuần (không DOM, không mạng) — unit test
// frontend/tests/tong-hop-vb.test.mjs. Đầu vào: dòng v_nhiem_vu của một loại văn bản (RLS đã giới hạn theo người xem), minh chứng của các việc đã hoàn
// thành và diễn biến điều chỉnh hạn của các việc chưa hoàn thành. Đầu ra: nhiệm vụ xếp theo nhóm văn bản → văn bản → số mục, kèm tình trạng (xong | han:
// chưa hoàn thành, còn trong hạn | cham: chậm tiến độ — đã quá hạn), kết quả hoặc tiến độ (nguyên văn theo hệ thống), số lần gia hạn và hạn ban đầu.
// v3.42 (0149–0150, CAU-HOI Z-6): việc ĐÃ HOÀN THÀNH xét đúng hạn, chậm theo HẠN BAN ĐẦU (han_goc — không tính hạn sau gia hạn, hạn do quản trị hệ thống
// bổ sung) và ngày hoàn thành cụ thể (không tính ngày ước tính) — cùng quy tắc với cột ket_qua của v_nhiem_vu: kq = dung | cham | khong_han | khong_ngay.
// Lựa chọn chamTheoHanGoc (đề xuất b): việc chưa hoàn thành đã gia hạn mà đã qua hạn ban đầu tính là chậm tiến độ (mặc định: để riêng nhóm B — Z-3).
import { boSoThuTu } from '../nhan.js';
import { soNgay } from '../ngay.js';

export const CHUA_GHI = '(Chưa ghi cơ quan trình)';
export const dmy = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '');
const soMa = (ma) => Number(String(ma || '').replace(/\D/g, '')) || 0;
const theoChuoi = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// Giữ nguyên nội dung; chỉ bỏ ký tự điều khiển, tab, khoảng trắng thừa cuối dòng và dòng trống liên tiếp.
export function sach(s) {
  // eslint-disable-next-line no-control-regex
  const t = String(s ?? '').replace(/\r\n?/g, '\n').replace(/\t/g, ' ').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '');
  return t.split('\n').map((l) => l.trimEnd()).join('\n').replace(/\n{2,}/g, '\n').trim();
}
export const coQuan = (s) => boSoThuTu(s).trim() || CHUA_GHI;

// Phần đầu của nội dung (trang Chưa hoàn thành): cả nội dung nếu ngắn; nếu dài thì lấy phần nêu vấn đề, trước phần kết luận chi tiết. → [chữ, đã cắt?]
export function trichDau(nd, toiDa = 450) {
  const s = sach(nd);
  if (s.length <= toiDa) return [s, false];
  let dau = s.split('\n')[0];
  const moc = [/\s\(1\)\s/, /\sBan Thường vụ Tỉnh u[ỷy] (?:đã thảo luận|ghi nhận|thống nhất|cơ bản)/, /\s\d+\.\d+\.\s/].map((rx) => dau.search(rx)).filter((i) => i > 60);
  if (moc.length) dau = dau.slice(0, Math.min(...moc));
  if (dau.length > toiDa) {
    const cat = dau.slice(0, toiDa); const vt = Math.max(cat.lastIndexOf('; '), cat.lastIndexOf('. '));
    dau = vt > 150 ? cat.slice(0, vt) : cat.slice(0, cat.lastIndexOf(' '));
  }
  return [`${dau.replace(/[ ,;:.]+$/, '')} […]`, true];
}

// Số mục ghi ở đầu nội dung ("3.2. Báo cáo số…" → [3, 2]); không có thì null.
const RX_MUC = /^(\d{1,2}(?:\.\d{1,2}){0,2})[.,)]?\s/;
export const soMuc = (nd) => { const m = RX_MUC.exec(nd || ''); return m ? m[1].split('.').map(Number) : null; };
const soSanhBo = (a, b) => { for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] - b[i]; return a.length - b.length; };
// Thứ tự nhiệm vụ trong một văn bản: theo số mục ở đầu nội dung; văn bản có từ 3 số mục trùng nhau (nhiều phần đánh số riêng) thì giữ thứ tự trên hệ thống.
export function xepTrongVanBan(d) {
  const khoa = d.map((r) => soMuc(r.noi_dung)).filter(Boolean).map((k) => k.join('.'));
  const trung = new Set(khoa.filter((k, i) => khoa.indexOf(k) !== i)).size;
  const theoStt = (a, b) => a.stt - b.stt || soMa(a.ma) - soMa(b.ma);
  if (trung >= 3) return [...d].sort(theoStt);
  return [...d].sort((a, b) => soSanhBo(soMuc(a.noi_dung) || [a.stt], soMuc(b.noi_dung) || [b.stt]) || theoStt(a, b));
}

const RX_GIA_HAN = /^(\d\d\/\d\d\/\d{4}) → (\d\d\/\d\d\/\d{4}) \(gia hạn lần (\d+)\) — lý do: ([\s\S]*)$/;   // dòng diễn biến dieu_chinh_han (0123)
const RX_KQ_1 = /^Kết quả đã báo cáo \((?:[^)]*, )?(\d\d\/\d\d\/\d{4})\): (.*)$/;                            // ghi chú của việc chuyển từ bảng theo dõi cũ
const RX_KQ_2 = /^Kết quả đã báo cáo trên bảng theo dõi: (.*)$/;
const RX_CAP_NHAT = /cập nhật gần nhất (\d{4})-(\d\d)-(\d\d)/;
const ngayVN = (luc) => new Date(Date.parse(luc) + 7 * 3_600_000).toISOString().slice(0, 10);
const dieuChinhHan = (ds) => [...(ds || [])].filter((d) => d.loai === 'dieu_chinh_han').sort((a, b) => theoChuoi(a.luc, b.luc));

// Tiến độ của việc chưa hoàn thành (nguyên văn): kết quả đã báo cáo, văn bản triển khai, các lần điều chỉnh hạn kèm lý do, vướng mắc.
export function tienDo(x, dienBien) {
  const phan = []; const gc = x.ghi_chu || ''; const moc = RX_CAP_NHAT.exec(gc);
  for (const dong of gc.split('\n')) {
    const m1 = RX_KQ_1.exec(dong); const m2 = RX_KQ_2.exec(dong);
    if (m1) phan.push(`Kết quả đã báo cáo đến ${m1[1]}: ${m1[2].trim()}`);
    else if (m2) phan.push(`Kết quả đã báo cáo${moc ? ` đến ${moc[3]}/${moc[2]}/${moc[1]}` : ''}: ${m2[1].trim()}`);
  }
  const vb = sach(x.van_ban_trien_khai).replace(/\n/g, ' ');
  if (vb && !phan.some((p) => p.includes(vb))) phan.push(`Văn bản triển khai: ${vb}`);
  for (const d of dieuChinhHan(dienBien)) {
    const m = RX_GIA_HAN.exec(d.noi_dung || ''); const luc = dmy(ngayVN(d.luc));
    phan.push(m ? `Gia hạn lần ${m[3]} (ngày ${luc}), từ ${m[1]} đến ${m[2]}; lý do: ${m[4].trim()}` : `Điều chỉnh hạn (ngày ${luc}): ${(d.noi_dung || '').trim()}`);
  }
  const vm = sach(x.vuong_mac).replace(/\n/g, ' ');
  if (vm) phan.push(`Vướng mắc: ${vm}`);
  return phan.length ? phan.join('\n') : 'Chưa có cập nhật tiến độ trên hệ thống.';
}
// Hạn trước lần gia hạn thứ nhất ('YYYY-MM-DD'), đọc từ diễn biến điều chỉnh hạn; không xác định được thì null.
export function hanBanDau(dienBien) {
  const ms = dieuChinhHan(dienBien).map((d) => RX_GIA_HAN.exec(d.noi_dung || '')).filter(Boolean);
  const dau = ms.find((m) => m[3] === '1') || ms[0];
  return dau ? `${dau[1].slice(6)}-${dau[1].slice(3, 5)}-${dau[1].slice(0, 2)}` : null;
}

// Kết quả của việc đã hoàn thành theo minh chứng ghi số hiệu văn bản (nguyên văn); văn bản ghi độ mật chỉ ghi số hiệu, ngày — không chép trích yếu, mô tả.
const RX_MAT = /\((?:tuyệt |tối )?mật\)|văn bản mật|tài liệu mật/i;
export function ketQuaThat(mcs) {
  const dong = []; const da = new Set();
  for (const m of [...mcs].sort((a, b) => theoChuoi(a.nop_luc || '', b.nop_luc || ''))) {
    const so = sach(m.so_hieu); const ty = sach(m.trich_yeu).replace(/\n/g, ' '); const mt = sach(m.mo_ta_ket_qua).replace(/\n/g, ' ');
    const ngayVb = dmy(String(m.ngay_van_ban || '').slice(0, 10)); const mat = RX_MAT.test([so, ty, mt].join(' '));
    let t = so;
    if (ngayVb && !so.includes(ngayVb) && !/ngày\s+\d/i.test(so)) t += `, ngày ${ngayVb}`;
    if (mat && !RX_MAT.test(so)) t += ' (văn bản mật)';
    if (ty && !mat) t += `: ${ty}`;
    if (mt && !mat) t += (/[.!?]$/.test(t) ? ' ' : '. ') + mt;
    const khoa = so.replace(/[^\p{L}\p{N}_]+/gu, '').toLowerCase();
    if (t && !da.has(khoa)) { da.add(khoa); dong.push(t); }
  }
  return dong.join('\n');
}
function ketQua(mcs) {
  const hopLe = mcs.filter((m) => m.hop_le !== false);
  const soHieu = hopLe.filter((m) => m.loai === 'so_hieu');
  if (soHieu.length) return ketQuaThat(soHieu);
  // Minh chứng dạng chữ của việc chuyển từ bảng theo dõi cũ; phần hệ thống tự điền "[Tự điền] Đã hoàn thành theo kết luận: …" chỉ giữ câu đầu.
  const chu = hopLe.filter((m) => m.loai === 'chu_cu' && m.noi_dung_chu).sort((a, b) => theoChuoi(a.nop_luc || '', b.nop_luc || '')).pop()?.noi_dung_chu;
  if (!chu) return '';
  const td = /^\[Tự điền\]\s*([^:]+)/.exec(chu);
  return td ? `${td[1].trim()}.` : sach(chu);
}

// Nhóm văn bản trong một loại. Kết luận Hội nghị Ban Thường vụ có hai thể loại, nhận theo ký hiệu: …-KL/… (Kết luận) và …-TB/… (Thông báo kết luận);
// văn bản không ghi đúng ký hiệu vào nhóm "Văn bản khác" — vẫn tính trong tổng số (số liệu khớp bộ lọc trên màn hình) và nêu ở ghi chú để rà soát.
const NHOM_KL_BTV = [{ ma: 'KL', rx: /-KL\/([^\s/]+)$/i, trang: 'Kết luận', ten: 'Kết luận' }, { ma: 'TB', rx: /-TB\/([^\s/]+)$/i, trang: 'Thông báo kết luận', ten: 'Thông báo kết luận' }];
export const nhomCuaLoai = (loai, tenLoai) => (loai === 'KL_BTV' ? [...NHOM_KL_BTV, { ma: 'KHAC', trang: 'Văn bản khác', ten: 'Văn bản khác', khac: true }]
  : [{ ma: 'TAT', trang: 'Danh sách nhiệm vụ', ten: tenLoai }]);
const CHAM = ['QUA_HAN', 'QUA_HAN_NGHIEM_THU', 'DANG_DINH_CHINH'];
const KHONG_TINH_HAN = ['THUONG_XUYEN', 'CHO_DIEU_KIEN', 'CAN_DIEN_HAN'];
// Hạn ban đầu của một dòng v_nhiem_vu (cơ sở dữ liệu chưa có cột han_goc thì coi hạn hiện tại là hạn ban đầu).
export const hanGocCua = (x) => (x.han_goc !== undefined ? x.han_goc : x.han_xu_ly) || null;
// Tình trạng của một dòng: 'xong' | 'han' | 'cham'; chamGoc = chậm vì đã qua hạn ban đầu dù đã được gia hạn (chỉ khi bật lựa chọn chamTheoHanGoc).
export function tinhTrangDong(x, { homNay = '', chamTheoHanGoc = false } = {}) {
  if (x.trang_thai === 'HOAN_THANH') return { tt: 'xong', chamGoc: false };
  const nhom = x.nhom_dem || x.trang_thai;
  if (CHAM.includes(nhom)) return { tt: 'cham', chamGoc: false };
  const goc = hanGocCua(x);
  const chamGoc = Boolean(chamTheoHanGoc && homNay && goc && x.han_xu_ly && x.han_xu_ly > goc && goc < homNay && !KHONG_TINH_HAN.includes(nhom));
  return { tt: chamGoc ? 'cham' : 'han', chamGoc };
}

// rows: dòng v_nhiem_vu đã lọc theo loại văn bản và khoảng ngày ban hành; minhChung, dienBien: mọi dòng của các việc đó. → { nhom, ds }.
// nhom: [{ ma, trang, ten, kyHieu, khac?, vanBan: [{ khoa, so_kl, ngay_bh, hoi_nghi, viec }], viec }] — chỉ nhóm có việc; ds: mọi việc theo thứ tự trình bày.
export function chuanBi({ rows, minhChung = [], dienBien = [], loai, tenLoai, homNay = '', chamTheoHanGoc = false }) {
  const theoViec = (ds) => { const m = new Map(); ds.forEach((d) => { if (!m.has(d.nhiem_vu_id)) m.set(d.nhiem_vu_id, []); m.get(d.nhiem_vu_id).push(d); }); return m; };
  const mc = theoViec(minhChung); const db = theoViec(dienBien); const dsNhom = nhomCuaLoai(loai, tenLoai);
  const viec = rows.map((x) => {
    const xong = x.trang_thai === 'HOAN_THANH'; const so = String(x.so_ket_luan || '').trim();
    const g = dsNhom.find((n) => !n.rx || n.rx.test(so));
    const [trich, daCat] = trichDau(x.noi_dung); const giaHan = x.so_lan_gia_han || 0; const hanGoc = hanGocCua(x);
    const { tt, chamGoc } = tinhTrangDong(x, { homNay, chamTheoHanGoc });
    const ngayHt = xong && x.ngay_hoan_thanh && x.ngay_hoan_thanh_bo_sung !== 'UOC_TINH' ? x.ngay_hoan_thanh : null;   // ngày hoàn thành cụ thể
    const kq = !xong ? null : !hanGoc ? 'khong_han' : !ngayHt ? 'khong_ngay' : ngayHt <= hanGoc ? 'dung' : 'cham';
    const hanDau = xong || x.han_bo_sung ? null : hanGoc && x.han_xu_ly && hanGoc !== x.han_xu_ly ? hanGoc : giaHan ? hanBanDau(db.get(x.id)) : null;
    return { id: x.id, ma: x.ma, nhom: g.ma, vb: x.van_ban_id, so_kl: so, ngay_bh: x.ngay_ban_hanh || '', hoi_nghi: x.so_hoi_nghi ?? null, stt: x.stt_van_ban || 0,
      noi_dung: sach(x.noi_dung), trich, da_cat: daCat, co_quan: coQuan(x.co_quan_trinh_ten), can_bo: x.owner_tai_khoan_ten || x.nguoi_theo_doi_ten || boSoThuTu(x.owner_don_vi_ten) || '',
      han: x.han_xu_ly || null, tt, cham_goc: chamGoc, nhom_dem: x.nhom_dem || x.trang_thai, han_goc: hanGoc, han_bs: x.han_bo_sung || null,
      ngay_ht: ngayHt, kq, so_ngay_cham: kq === 'cham' ? soNgay(hanGoc, ngayHt) : null, so_ngay_qua: chamGoc ? soNgay(hanGoc, homNay) : x.so_ngay_qua ?? null,
      ket_qua: xong ? ketQua(mc.get(x.id) || []) : tienDo(x, db.get(x.id)), gia_han: giaHan, han_dau: hanDau };
  });
  const nhom = dsNhom.map((g) => {
    const cua = viec.filter((r) => r.nhom === g.ma); const theoVb = new Map();
    cua.forEach((r) => { if (!theoVb.has(r.vb)) theoVb.set(r.vb, { khoa: r.vb, so_kl: r.so_kl, ngay_bh: r.ngay_bh, hoi_nghi: r.hoi_nghi, viec: [] }); theoVb.get(r.vb).viec.push(r); });
    const vanBan = [...theoVb.values()].sort((a, b) => theoChuoi(a.ngay_bh, b.ngay_bh) || a.so_kl.localeCompare(b.so_kl, 'vi', { numeric: true }) || theoChuoi(String(a.khoa), String(b.khoa)));
    vanBan.forEach((v) => { v.viec = xepTrongVanBan(v.viec); });
    const duoi = g.rx ? vanBan.map((v) => g.rx.exec(v.so_kl)?.[1]).filter(Boolean) : [];
    const hayGap = duoi.sort((a, b) => duoi.filter((x) => x === b).length - duoi.filter((x) => x === a).length)[0];
    return { ma: g.ma, trang: g.trang, ten: g.ten, khac: Boolean(g.khac), kyHieu: hayGap ? `…-${g.ma}/${hayGap.toUpperCase()}` : '', vanBan, viec: vanBan.flatMap((v) => v.viec) };
  }).filter((g) => g.viec.length);
  return { nhom, ds: nhom.flatMap((g) => g.viec) };
}

// Đếm theo tình trạng: { tong, xong, chua, cham, han }.
export function dem(ds) {
  const xong = ds.filter((r) => r.tt === 'xong').length; const cham = ds.filter((r) => r.tt === 'cham').length;
  return { tong: ds.length, xong, chua: ds.length - xong, cham, han: ds.length - xong - cham };
}
// Ba nhóm việc chưa hoàn thành theo mức chậm (mỗi nhóm: hạn sớm trước, cùng hạn thì theo thứ tự trình bày): A chậm tiến độ | B đã gia hạn | C còn trong hạn.
// theoHanGoc (lựa chọn khi xuất): nhóm A gồm cả việc đã gia hạn mà đã qua hạn ban đầu — tên nhóm ghi rõ cách tính.
export function nhomChuaXong(ds, theoHanGoc = false) {
  const thuTu = new Map(ds.map((r, i) => [r.ma, i]));
  const xep = (d) => [...d].sort((a, b) => theoChuoi(a.han || '9999', b.han || '9999') || thuTu.get(a.ma) - thuTu.get(b.ma));
  return [{ ky: 'A', ten: theoHanGoc ? 'NHIỆM VỤ CHẬM TIẾN ĐỘ (ĐÃ QUÁ HẠN; NHIỆM VỤ ĐÃ GIA HẠN TÍNH THEO HẠN BAN ĐẦU)' : 'NHIỆM VỤ CHẬM TIẾN ĐỘ (ĐÃ QUÁ HẠN XỬ LÝ)',
    viec: xep(ds.filter((r) => r.tt === 'cham')) },
  { ky: 'B', ten: theoHanGoc ? 'NHIỆM VỤ ĐÃ ĐƯỢC GIA HẠN, CHƯA QUA HẠN BAN ĐẦU' : 'NHIỆM VỤ ĐÃ ĐƯỢC GIA HẠN, HIỆN CÒN TRONG HẠN', viec: xep(ds.filter((r) => r.tt === 'han' && r.gia_han)) },
  { ky: 'C', ten: 'NHIỆM VỤ CÒN TRONG HẠN, CHƯA GIA HẠN', viec: xep(ds.filter((r) => r.tt === 'han' && !r.gia_han)) }];
}
// Việc đã hoàn thành theo kết quả xét hạn ban đầu: { dung, cham, khongHan, khongNgay, xet (= dung + cham) }.
export function demXong(ds) {
  const n = (kq) => ds.filter((r) => r.kq === kq).length;
  return { dung: n('dung'), cham: n('cham'), khongHan: n('khong_han'), khongNgay: n('khong_ngay'), xet: n('dung') + n('cham') };
}
// Bốn nhóm việc đã hoàn thành: A chậm so với hạn ban đầu (chậm nhiều trước) | B đúng hạn | C không có hạn ban đầu | D chưa có ngày hoàn thành cụ thể.
export function nhomDaXong(ds) {
  const thuTu = new Map(ds.map((r, i) => [r.ma, i])); const theoTt = (a, b) => thuTu.get(a.ma) - thuTu.get(b.ma);
  const cua = (kq, xep = theoTt) => ds.filter((r) => r.kq === kq).sort(xep);
  return [{ ky: 'A', ten: 'HOÀN THÀNH CHẬM SO VỚI HẠN BAN ĐẦU', viec: cua('cham', (a, b) => b.so_ngay_cham - a.so_ngay_cham || theoTt(a, b)) },
    { ky: 'B', ten: 'HOÀN THÀNH ĐÚNG HẠN', viec: cua('dung') },
    { ky: 'C', ten: 'KHÔNG CÓ HẠN BAN ĐẦU (KHÔNG XÉT ĐÚNG HẠN, CHẬM)', viec: cua('khong_han') },
    { ky: 'D', ten: 'CHƯA CÓ NGÀY HOÀN THÀNH CỤ THỂ (KHÔNG XÉT ĐÚNG HẠN, CHẬM)', viec: cua('khong_ngay') }];
}
