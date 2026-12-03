// Đợt E v3.18 (0085): chuyên viên giao thẳng — ô Chịu trách nhiệm của biểu mẫu Giao việc theo vai / thay mặt (them-owner.js; giao_viec ở DB là chốt).
// Dữ liệu hư cấu. Chạy `npm test` trong frontend/ (node:test).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canBoOwner, ownerOptionsHtml, laGiaoThang, theoDoiTheoChuTri, lanhDaoTuChuTri } from '../src/views/shared/kl/them-owner.js';

const CVP = { id: 'cvp', full_name: 'Hoàng Văn Bình', role_group: 'A1', is_chief: true, department: 'LANH_DAO_VAN_PHONG' };
const TP = { id: 'tp', full_name: 'Đàm Văn Khánh', role_group: 'A2', department: 'TONG_HOP' };
const PCVP = { id: 'pcvp', full_name: 'Lê Thị An', role_group: 'A1', is_chief: false, department: 'LANH_DAO_VAN_PHONG', position_title: 'Phó Chánh Văn phòng' };
const CV = { id: 'cv', full_name: 'Trần Thu Hà', role_group: 'A3', department: 'TONG_HOP' };
const CV2 = { id: 'cv2', full_name: 'Nông Văn Long', role_group: 'A3', department: 'QUAN_TRI' };
const TT = { id: 'tt', full_name: 'Nguyễn Văn Thường', role_group: 'A0' };
const HT = { id: 'ht', full_name: 'Hệ thống', role_group: 'A3', is_system: true };
const DS = [CVP, TP, CV, CV2, TT, HT];
const DM = { donVi: [{ ma: 'VAN_PHONG_TINH_UY', ten: 'Văn phòng Tỉnh ủy', trong_van_phong: true, phong: null }, { ma: 'TONG_HOP', ten: '1. Phòng Tổng hợp', trong_van_phong: true, phong: 'TONG_HOP' }] };
const ids = (ds) => ds.map((a) => a.id).sort();

test('v3.37 (0143): chuyên viên không thay mặt — chuyên viên (mọi phòng, kể cả chính mình) và lãnh đạo (Chánh VP, Phó Chánh VP, Trưởng phòng); không phòng, không Thường trực, không tài khoản hệ thống', () => {
  assert.ok(laGiaoThang(CV) && laGiaoThang({ ...CV, quan_tri_kl: true }, '') && !laGiaoThang({ ...CV, quan_tri_kl: true }, 'cvp') && !laGiaoThang(TP));
  const ds = [...DS, PCVP];
  assert.deepEqual(ids(canBoOwner(ds, CV)), ['cv', 'cv2', 'cvp', 'pcvp', 'tp']);
  const html = ownerOptionsHtml(DM, ds, CV);
  assert.match(html, /Chọn chuyên viên hoặc lãnh đạo chủ trì theo dõi \(hoặc chính tôi\)/);
  assert.deepEqual([...html.matchAll(/<optgroup label="([^"]+)">/g)].map((m) => m[1]), ['Chuyên viên', 'Lãnh đạo'], 'hai nhóm, không có nhóm phòng');
  assert.ok(html.indexOf('tk:cv"') < html.indexOf('tk:cv2"'), 'chính tôi xếp đầu'); assert.match(html, /Trần Thu Hà \(chính tôi\)/);
  const nhomLd = html.slice(html.indexOf('<optgroup label="Lãnh đạo">'));
  assert.doesNotMatch(html.slice(0, html.indexOf('<optgroup label="Lãnh đạo">')), /tk:tp|tk:cvp|tk:pcvp/, 'lãnh đạo không lẫn trong nhóm Chuyên viên');
  assert.ok(nhomLd.indexOf('tk:cvp"') < nhomLd.indexOf('tk:pcvp"') && nhomLd.indexOf('tk:pcvp"') < nhomLd.indexOf('tk:tp"'), 'Chánh VP, Phó Chánh VP, rồi Trưởng phòng');
  assert.match(nhomLd, /Lê Thị An — Phó Chánh Văn phòng</); assert.match(nhomLd, /Hoàng Văn Bình — Lãnh đạo Văn phòng</, 'chưa có chức danh: ghi nhóm lãnh đạo');
  assert.match(nhomLd, /Đàm Văn Khánh — Trưởng phòng · Phòng Tổng hợp</, 'Trưởng phòng kèm phòng');
  assert.doesNotMatch(html, /dv:TONG_HOP|dv:VAN_PHONG_TINH_UY|tk:tt|tk:ht/);
});

test('v3.37 (0143): lanhDaoTuChuTri — chỉ khi chuyên viên không thay mặt và chủ trì là lãnh đạo', () => {
  const ds = [...DS, PCVP];
  assert.equal(lanhDaoTuChuTri(CV, '', 'pcvp', ds)?.id, 'pcvp'); assert.equal(lanhDaoTuChuTri(CV, '', 'tp', ds)?.id, 'tp');
  assert.equal(lanhDaoTuChuTri(CV, '', 'cv2', ds), null, 'chủ trì là chuyên viên: giao thẳng');
  assert.equal(lanhDaoTuChuTri(CV, 'cvp', 'tp', ds), null, 'có ghi thay mặt');
  assert.equal(lanhDaoTuChuTri(TP, '', 'tp', ds), null, 'người giao là lãnh đạo'); assert.equal(lanhDaoTuChuTri(CV, '', null, ds), null);
});

test('người quản trị KL: không thay mặt → như chuyên viên; chọn thay mặt → đủ cán bộ, Văn phòng và các phòng như trước', () => {
  const qtkl = { ...CV, quan_tri_kl: true };
  assert.deepEqual(ids(canBoOwner(DS, qtkl, false, '')), ['cv', 'cv2', 'cvp', 'tp']);   // v3.37: như mọi chuyên viên — cả lãnh đạo
  assert.deepEqual(ids(canBoOwner(DS, qtkl, false, 'nhom:LANH_DAO_VP')), ['cv', 'cv2', 'cvp', 'tp']);
  assert.match(ownerOptionsHtml(DM, DS, qtkl, false, 'cvp'), /dv:TONG_HOP.*dv:VAN_PHONG_TINH_UY|dv:VAN_PHONG_TINH_UY.*dv:TONG_HOP/);
  assert.deepEqual(ids(canBoOwner(DS, qtkl, true, 'nhom:THUONG_TRUC')), ['cvp'], 'thay mặt Thường trực: chỉ lãnh đạo Văn phòng');
});

test('v3.21.1: chuyên viên KHÔNG có cờ quản trị KL (mọi tài khoản từ 0096) chọn thay mặt → đủ cán bộ, Văn phòng và các phòng (trước đây rỗng)', () => {
  for (const tm of ['tp', 'cvp', 'nhom:LANH_DAO_VP']) {
    assert.deepEqual(ids(canBoOwner(DS, CV, false, tm)), ['cv', 'cv2', 'cvp', 'tp'], `thay mặt ${tm}`);
    const html = ownerOptionsHtml(DM, DS, CV, false, tm);
    assert.match(html, /Chọn phòng hoặc cán bộ chủ trì theo dõi/); assert.match(html, /tk:cv2"/); assert.match(html, /dv:TONG_HOP"/);
  }
  assert.deepEqual(ids(canBoOwner(DS, CV, true, 'nhom:THUONG_TRUC')), ['cvp'], 'thay mặt Thường trực: chỉ lãnh đạo Văn phòng');
});

test('lãnh đạo không đổi: Trưởng phòng = chuyên viên phòng mình + chính mình; Chánh VP = mọi cán bộ', () => {
  assert.deepEqual(ids(canBoOwner(DS, TP)), ['cv', 'tp']);
  assert.deepEqual(ids(canBoOwner(DS, CVP)), ['cv', 'cv2', 'cvp', 'tp']);
});

test('v3.31 (0128): người đại diện gửi kèm khi giao cho phòng — Trưởng phòng không khoá; "Văn phòng Tỉnh ủy" → Chánh VP chỉ khi người giao là Chánh VP / toàn quyền; cán bộ / đơn vị ngoài: không gửi', () => {
  const tpKhoa = { id: 'tp0', username: 'a_tp_cu', role_group: 'A2', department: 'TONG_HOP', bi_khoa: true };
  const ds = [{ ...CVP, username: 'cvp' }, { ...TP, username: 'tp' }, tpKhoa, CV, CV2, TT, HT];
  const dm = { donVi: [...DM.donVi, { ma: 'QUAN_TRI', trong_van_phong: true, phong: 'QUAN_TRI' }, { ma: 'SO_TAI_CHINH', trong_van_phong: false, phong: null }] };
  const PCVP = { id: 'pcvp', role_group: 'A1', is_chief: false };
  assert.equal(theoDoiTheoChuTri('dv:TONG_HOP', dm, ds, PCVP), 'tp', 'bỏ tài khoản khoá dù tên đăng nhập xếp trước');
  assert.equal(theoDoiTheoChuTri('dv:TONG_HOP', dm, ds, CV), 'tp', 'chuyên viên thay mặt giao cho phòng: Trưởng phòng');
  assert.equal(theoDoiTheoChuTri('dv:VAN_PHONG_TINH_UY', dm, ds, CVP), 'cvp');
  assert.equal(theoDoiTheoChuTri('dv:VAN_PHONG_TINH_UY', dm, ds, { id: 'qt', role_group: 'A1', is_chief: true, toan_quyen: true }), 'cvp', 'toàn quyền (hồ sơ hiệu dụng)');
  assert.equal(theoDoiTheoChuTri('dv:VAN_PHONG_TINH_UY', dm, ds, PCVP), null, 'Phó Chánh VP: không gửi Chánh VP (giao_viec chặn ngoài phạm vi)');
  assert.equal(theoDoiTheoChuTri('dv:VAN_PHONG_TINH_UY', dm, ds, CV), null, 'chuyên viên thay mặt: không gửi (Chánh VP nhận tin qua thay mặt)');
  assert.equal(theoDoiTheoChuTri('dv:QUAN_TRI', dm, ds, CVP), null, 'phòng chưa có Trưởng phòng: không gửi (người giao)');
  assert.equal(theoDoiTheoChuTri('dv:SO_TAI_CHINH', dm, ds, CVP), null);
  assert.equal(theoDoiTheoChuTri('tk:cv', dm, ds, CVP), null); assert.equal(theoDoiTheoChuTri('', dm, ds, CVP), null); assert.equal(theoDoiTheoChuTri(null, dm, ds), null);
});
