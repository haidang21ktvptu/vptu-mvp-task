// v3.38 (migration 0146 — CAU-HOI X-1): trang Xem không cần đăng nhập — phần thuần của lib/xem.js: đọc mã từ địa chỉ, nhận đường dẫn "…/Xem", gom theo
// loại văn bản rồi từng văn bản, đếm, lọc, tìm.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { docMa, taoLienKet, laDuongXem, tinhTrang, demSo, locDs, theoLoai, dsVanBan, nhomVanBan, khoaVb, tenLoai, ngayVN, phanTram } from '../src/lib/xem.js';

const MA = 'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90';   // 64 ký tự hex như lien_ket_xem_tao sinh
const v = (ma, loai, so, ngay, tt, them = {}) => ({ ma, noi_dung: `Nội dung ${ma}`, loai, so_ky_hieu: so, ngay_ban_hanh: ngay, trang_thai: tt, ...them });
const DS = [
  v('NV-1', 'KL_BTV', '497-KL/TU', '2026-05-20', 'HOAN_THANH', { chu_tri: 'Nông Văn A', noi_dung: 'Xây dựng đề án phát triển du lịch' }),
  v('NV-2', 'KL_BTV', '497-KL/TU', '2026-05-20', 'QUA_HAN', { so_ngay_qua: 4, don_vi: 'Phòng Tổng hợp' }),
  v('NV-3', 'KL_BTV', '512-KL/TU', '2026-06-11', 'DANG_THUC_HIEN'),
  v('NV-4', 'TB_THUONG_TRUC', '88-TB/TU', '2026-06-01', 'SAP_DEN_HAN'),
  v('NV-5', 'TB_THUONG_TRUC', '88-TB/TU', '2026-06-01', 'QUA_HAN_NGHIEM_THU', { so_ngay_qua: 1 }),
  v('NV-6', 'CONG_VAN', null, '2026-03-02', 'THUONG_XUYEN'),
  v('NV-7', 'LOAI_LA', '5-CV/X', '2026-01-05', 'CAN_DIEN_HAN'),
];

test('Mã trên địa chỉ: "#k=<mã>" hoặc "#<mã>"; sai dạng → rỗng; đường liên kết gửi đi', () => {
  assert.equal(docMa(`#k=${MA}`), MA);
  assert.equal(docMa(`#${MA}`), MA);
  assert.equal(docMa(`k=${MA}`), MA);
  assert.equal(docMa(''), '');
  assert.equal(docMa('#k=ngan'), '', 'dưới 32 ký tự');
  assert.equal(docMa(`#k=${MA}&x=1`), '', 'ký tự ngoài chữ, số');
  assert.equal(docMa(`#k=${'a'.repeat(129)}`), '', 'trên 128 ký tự');
  assert.equal(docMa(undefined), '');
  assert.equal(taoLienKet('https://x.github.io', '/vptu-mvp-task/', MA), `https://x.github.io/vptu-mvp-task/Xem#k=${MA}`);
  assert.equal(docMa(new URL(taoLienKet('https://x.github.io', '/vptu-mvp-task/staging/', MA)).hash), MA, 'đọc lại đúng mã từ đường liên kết');
});

test('Đường dẫn trang Xem: không phân biệt chữ hoa / thường, nhận ".html" và gạch chéo cuối; đường dẫn khác thì không', () => {
  const B = '/vptu-mvp-task/'; const S = '/vptu-mvp-task/staging/';
  assert.ok(laDuongXem('/vptu-mvp-task/Xem', B));
  assert.ok(laDuongXem('/vptu-mvp-task/xem', B));
  assert.ok(laDuongXem('/vptu-mvp-task/Xem.html', B));
  assert.ok(laDuongXem('/vptu-mvp-task/Xem/', B));
  assert.ok(laDuongXem('/vptu-mvp-task/staging/Xem', S));
  assert.ok(!laDuongXem('/vptu-mvp-task/Xem/NV-1', B));
  assert.ok(!laDuongXem('/vptu-mvp-task/Tong-quan', B));
  assert.ok(!laDuongXem('/vptu-mvp-task/', B));
  assert.ok(!laDuongXem('/khac/Xem', B));
});

test('Tình trạng gọn: hoàn thành / đang thực hiện trong hạn / quá hạn; nhãn dòng', () => {
  assert.deepEqual(tinhTrang(DS[0]), { nhom: 'xong', nhan: 'Đã hoàn thành' });
  assert.deepEqual(tinhTrang(DS[1]), { nhom: 'qua', nhan: 'Quá hạn 4 ngày' });
  assert.deepEqual(tinhTrang(DS[4]), { nhom: 'qua', nhan: 'Quá hạn 1 ngày' }, 'quá hạn ở bước xác nhận minh chứng vẫn là quá hạn');
  assert.deepEqual(tinhTrang({ trang_thai: 'QUA_HAN' }), { nhom: 'qua', nhan: 'Quá hạn' });
  assert.deepEqual(tinhTrang(DS[3]), { nhom: 'trong', nhan: 'Sắp đến hạn', sap: true });
  assert.equal(tinhTrang(DS[2]).nhan, 'Đang thực hiện');
  assert.equal(tinhTrang(DS[5]).nhan, 'Thường xuyên');
  assert.equal(tinhTrang(DS[6]).nhom, 'trong', 'chưa có hạn: đang thực hiện');
  assert.equal(tinhTrang({ trang_thai: 'CHO_NGHIEM_THU' }).nhan, 'Đã nộp kết quả, chờ xác nhận');
  assert.equal(tinhTrang(null).nhom, 'trong');
});

test('Đếm số: tổng = hoàn thành + trong hạn + quá hạn; tỷ lệ hoàn thành', () => {
  const d = demSo(DS);
  assert.deepEqual([d.tong, d.xong, d.trong, d.qua], [7, 1, 4, 2]);
  assert.equal(d.xong + d.trong + d.qua, d.tong);
  assert.equal(phanTram(d.tyLe), '14,3%');
  assert.deepEqual(demSo([]), { tong: 0, xong: 0, trong: 0, qua: 0, tyLe: 0 });
  assert.equal(phanTram(1), '100%');
});

test('Chia theo loại văn bản: thứ tự kết luận, thông báo… công văn, văn bản khác; loại lạ / trống gom vào "Văn bản khác"', () => {
  const l = theoLoai(DS);
  assert.deepEqual(l.map((x) => x.loai), ['KL_BTV', 'TB_THUONG_TRUC', 'CONG_VAN', 'KHAC']);
  assert.deepEqual(l.map((x) => x.ten), ['Kết luận Hội nghị Ban Thường vụ', 'Thông báo của Thường trực Tỉnh ủy', 'Công văn', 'Văn bản khác']);
  assert.deepEqual(l.map((x) => [x.soVanBan, x.tong, x.xong, x.trong, x.qua]), [[2, 3, 1, 1, 1], [1, 2, 0, 1, 1], [1, 1, 0, 1, 0], [1, 1, 0, 1, 0]]);
  assert.equal(l.reduce((a, x) => a + x.tong, 0), DS.length, 'không dòng nào rơi');
  assert.equal(theoLoai([{ ma: 'NV-9', loai: null, trang_thai: 'HOAN_THANH' }])[0].loai, 'KHAC');
  assert.equal(tenLoai('NQ_TW'), 'Nghị quyết Trung ương');
});

test('Danh sách: loại văn bản → từng văn bản (mới ban hành trước) → nhiệm vụ giữ thứ tự; hai văn bản cùng số khác ngày không gộp', () => {
  const n = nhomVanBan(DS);
  assert.deepEqual(n.map((x) => x.loai), ['KL_BTV', 'TB_THUONG_TRUC', 'CONG_VAN', 'KHAC']);
  assert.deepEqual(n[0].vanBan.map((x) => x.soKyHieu), ['512-KL/TU', '497-KL/TU'], 'mới ban hành trước');
  assert.deepEqual(n[0].vanBan[1].viec.map((r) => r.ma), ['NV-1', 'NV-2']);
  assert.deepEqual([n[0].vanBan[1].tong, n[0].vanBan[1].xong, n[0].vanBan[1].qua], [2, 1, 1]);
  assert.equal(n[2].vanBan[0].soKyHieu, '', 'văn bản không có số ký hiệu vẫn thành một nhóm');
  const trung = nhomVanBan([v('NV-a', 'KL_BTV', '1-KL/TU', '2025-01-01', 'HOAN_THANH'), v('NV-b', 'KL_BTV', '1-KL/TU', '2026-01-01', 'HOAN_THANH')]);
  assert.equal(trung[0].vanBan.length, 2);
  assert.notEqual(khoaVb(DS[0]), khoaVb(DS[2]));
  assert.deepEqual(dsVanBan(DS).map((x) => x.soKyHieu), ['512-KL/TU', '88-TB/TU', '497-KL/TU', '5-CV/X'], 'ô lọc văn bản: mới trước, bỏ văn bản không số');
  assert.deepEqual(dsVanBan(DS, 'TB_THUONG_TRUC').map((x) => x.soKyHieu), ['88-TB/TU']);
});

test('Lọc và tìm: theo loại, văn bản, tình trạng; tìm không dấu trên mã, nội dung, số ký hiệu, chủ trì, đơn vị', () => {
  assert.equal(locDs(DS, {}).length, 7);
  assert.deepEqual(locDs(DS, { loai: 'KL_BTV' }).map((r) => r.ma), ['NV-1', 'NV-2', 'NV-3']);
  assert.deepEqual(locDs(DS, { loai: 'KHAC' }).map((r) => r.ma), ['NV-7'], 'loại chưa có tên gom vào Văn bản khác');
  assert.deepEqual(locDs(DS, { vanBan: khoaVb(DS[3]) }).map((r) => r.ma), ['NV-4', 'NV-5']);
  assert.deepEqual(locDs(DS, { tinhTrang: 'qua' }).map((r) => r.ma), ['NV-2', 'NV-5']);
  assert.deepEqual(locDs(DS, { tinhTrang: 'xong', loai: 'KL_BTV' }).map((r) => r.ma), ['NV-1']);
  assert.deepEqual(locDs(DS, { tim: 'du lich' }).map((r) => r.ma), ['NV-1'], 'không dấu');
  assert.deepEqual(locDs(DS, { tim: 'ĐỀ ÁN' }).map((r) => r.ma), ['NV-1'], 'chữ hoa, chữ đ');
  assert.deepEqual(locDs(DS, { tim: 'nong van a' }).map((r) => r.ma), ['NV-1'], 'chủ trì');
  assert.deepEqual(locDs(DS, { tim: 'tổng hợp' }).map((r) => r.ma), ['NV-2'], 'đơn vị');
  assert.deepEqual(locDs(DS, { tim: '88-tb' }).map((r) => r.ma), ['NV-4', 'NV-5'], 'số ký hiệu');
  assert.deepEqual(locDs(DS, { tim: 'nv-6' }).map((r) => r.ma), ['NV-6'], 'mã nhiệm vụ');
  assert.equal(locDs(DS, { tim: 'không có chuỗi này' }).length, 0);
});

test('Ngày kiểu Việt Nam', () => {
  assert.equal(ngayVN('2026-12-08'), '08/12/2026');
  assert.equal(ngayVN('2026-12-08T10:00:00+07:00'), '08/12/2026');
  assert.equal(ngayVN(null), '');
});
