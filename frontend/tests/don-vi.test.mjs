// v3.40 (docs/BO-CAI.md đợt 2): tên đơn vị và danh sách phòng theo cấu hình của bản build — mặc định phải đúng như trước (Văn phòng Tỉnh ủy Cao Bằng).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TEN_DON_VI, TEN_DON_VI_DAY_DU, KHOI_TEN_IN, DIA_DANH, DS_PHONG, MAY_CHU_GIAY_PHEP, docDsPhong, layTu, tenSach, chonMayChuGiayPhep } from '../src/lib/don-vi.js';
import { docCauHinhChay, chuChay, CAU_HINH_CHAY } from '../src/lib/cau-hinh-chay.js';
import { DEPT_NAMES, TEN_PHONG_NGAN } from '../src/lib/constants.js';
import { ngayVanBanVN } from '../src/lib/kl/ngay.js';
import { chinhSachNoiDung } from '../src/lib/csp.js';
import { MAC_DINH_DON_VI } from '../src/lib/don-vi-mac-dinh.js';
import { readFileSync } from 'node:fs';

test('mặc định: đúng tên, phòng và thứ tự của Văn phòng Tỉnh ủy Cao Bằng như trước v3.40', () => {
  assert.equal(TEN_DON_VI, 'Văn phòng Tỉnh ủy');
  assert.equal(TEN_DON_VI_DAY_DU, 'Văn phòng Tỉnh ủy Cao Bằng');
  assert.deepEqual(KHOI_TEN_IN, ['TỈNH ỦY CAO BẰNG', 'VĂN PHÒNG']);
  assert.equal(DIA_DANH, 'Cao Bằng');
  assert.equal(MAY_CHU_GIAY_PHEP, '');
  assert.deepEqual(DEPT_NAMES, {
    LANH_DAO_VAN_PHONG: 'Lãnh đạo Văn phòng', TONG_HOP: 'Phòng Tổng hợp', HC_LT: 'Phòng Hành chính - Lưu trữ', CDS_CY: 'Phòng Chuyển đổi số - Cơ yếu',
    TAI_CHINH_DANG: 'Phòng Tài chính Đảng', QUAN_TRI: 'Phòng Quản trị',
  });
  assert.deepEqual(Object.keys(DEPT_NAMES), ['LANH_DAO_VAN_PHONG', 'TONG_HOP', 'HC_LT', 'CDS_CY', 'TAI_CHINH_DANG', 'QUAN_TRI']);
  assert.deepEqual(TEN_PHONG_NGAN, { LANH_DAO_VAN_PHONG: 'Lãnh đạo VP', TONG_HOP: 'Tổng hợp', HC_LT: 'HC-LT', CDS_CY: 'CĐS-CY', TAI_CHINH_DANG: 'Tài chính Đảng', QUAN_TRI: 'Quản trị' });
  assert.equal(DS_PHONG.length, 5);
  assert.match(ngayVanBanVN(new Date('2026-10-02T03:00:00Z')), /^Cao Bằng, ngày 02 tháng 10 năm 2026$/);
});

test('index.html: mọi chỗ giữ %VITE_DV_…% đều có giá trị mặc định; không còn tên đơn vị viết cứng', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const choGiu = [...new Set([...html.matchAll(/%(VITE_[A-Z_]+)%/g)].map((m) => m[1]))];
  assert.ok(choGiu.length >= 7, choGiu.join(', '));
  for (const k of choGiu) assert.equal(typeof MAC_DINH_DON_VI[k], 'string', `thiếu mặc định cho ${k}`);
  assert.ok(!/Tỉnh ủy|Cao Bằng/.test(html), 'index.html không viết cứng tên đơn vị');
  // Giá trị mặc định đúng từng chữ như bản trước v3.40.
  assert.equal(MAC_DINH_DON_VI.VITE_DV_NHAN_DIEN, 'Tỉnh ủy Cao Bằng · Văn phòng Tỉnh ủy');
  assert.equal(MAC_DINH_DON_VI.VITE_DV_TIEU_DE, 'Tỉnh ủy Cao Bằng');
  assert.equal(MAC_DINH_DON_VI.VITE_DV_CAP_TREN, 'Tỉnh ủy Cao Bằng');
  assert.equal(MAC_DINH_DON_VI.VITE_DV_DONG_DUOI, 'Văn phòng');
  assert.equal(MAC_DINH_DON_VI.VITE_DV_HO_TRO, 'Phòng Chuyển đổi số – Cơ yếu, Văn phòng Tỉnh ủy');
  assert.equal(MAC_DINH_DON_VI.VITE_DV_BIEU_TRUNG, 'Biểu trưng tỉnh Cao Bằng');
});

test('danh sách phòng của đơn vị khác: mã chữ hoa, tên ngắn tự suy khi thiếu; chuỗi hỏng thì dùng mặc định', () => {
  assert.deepEqual(docDsPhong('[["P01","Văn phòng Sở","VP Sở"],["P02","Phòng Quản lý thương mại"]]'),
    [['P01', 'Văn phòng Sở', 'VP Sở'], ['P02', 'Phòng Quản lý thương mại', 'Quản lý thương mại']]);
  assert.equal(docDsPhong('@@DV_PHONG_JSON@@').length, 5);                       // chỗ giữ chưa được thay
  assert.equal(docDsPhong('[]').length, 5);
  assert.deepEqual(docDsPhong('[["p-xấu","Tên"],["P03","  "],["P04","Phòng Tổ chức"]]'), [['P04', 'Phòng Tổ chức', 'Tổ chức']]);
  // Mã lặp giữ dòng đầu; mã LANH_DAO_VAN_PHONG dành riêng cho nhóm lãnh đạo; ký tự có nghĩa trong HTML bị bỏ khỏi tên.
  assert.deepEqual(docDsPhong([['P01', 'Phòng <b>Kinh tế</b> & "Hạ tầng"'], ['P01', 'Trùng mã'], ['LANH_DAO_VAN_PHONG', 'Không nhận'], ['P02', '<>']]),
    [['P01', 'Phòng bKinh tế/b Hạ tầng', 'bKinh tế/b Hạ tầng']]);
  assert.equal(tenSach('  Sở   Công <Thương> & "Du lịch" \\ `x`  '), 'Sở Công Thương Du lịch x');
  assert.equal(tenSach(null), '');
  for (const ten of Object.values(MAC_DINH_DON_VI).slice(0, 9)) assert.equal(tenSach(ten), ten, `mặc định không đổi sau khi làm sạch: ${ten}`);
});

test('chính sách nội dung: bản sản phẩm được gọi thêm máy chủ giấy phép (chỉ https); bản gốc không đổi', () => {
  const goc = chinhSachNoiDung('https://abc.supabase.co');
  assert.match(goc, /connect-src 'self' https:\/\/abc\.supabase\.co wss:\/\/abc\.supabase\.co;/);
  assert.equal(chinhSachNoiDung('https://abc.supabase.co', { ketNoiThem: [''] }), goc);
  const sp = chinhSachNoiDung('https://abc.supabase.co', { ketNoiThem: ['https://goc.supabase.co/functions/v1/bo-cai-uy-quyen', 'http://khong-an-toan.vn/x', 'sai'] });
  assert.match(sp, /connect-src 'self' https:\/\/abc\.supabase\.co wss:\/\/abc\.supabase\.co https:\/\/goc\.supabase\.co;/);
  assert.ok(!sp.includes('khong-an-toan'));
  // Hai máy chủ giấy phép (hệ thống thật, hệ thống thử) — mỗi nguồn ghi một lần.
  const hai = chinhSachNoiDung('https://abc.supabase.co', { ketNoiThem: 'https://that.supabase.co/functions/v1/x, https://thu.supabase.co/functions/v1/x,https://that.supabase.co/khac'.split(',') });
  assert.match(hai, /wss:\/\/abc\.supabase\.co https:\/\/that\.supabase\.co https:\/\/thu\.supabase\.co;/);
});

test('máy chủ giấy phép: tệp cấu hình chỉ chọn được một địa chỉ đã đặt lúc dựng; không tắt được việc kiểm', () => {
  const THAT = 'https://that.supabase.co/functions/v1/bo-cai-uy-quyen'; const THU = 'https://thu.supabase.co/functions/v1/bo-cai-uy-quyen';
  assert.equal(chonMayChuGiayPhep('', THAT), '', 'bản của hệ thống gốc: không có danh sách thì không kiểm, tệp cấu hình không bật được');
  assert.equal(chonMayChuGiayPhep(`${THAT}, ${THU}`, THU), THU);
  assert.equal(chonMayChuGiayPhep(`${THAT},${THU}`, undefined), THAT, 'không ghi: dùng địa chỉ đầu');
  assert.equal(chonMayChuGiayPhep(`${THAT},${THU}`, ''), THAT, 'để trống trong tệp cấu hình không tắt được');
  assert.equal(chonMayChuGiayPhep(`${THAT},${THU}`, 'https://la.example/x'), THAT, 'địa chỉ lạ bị bỏ qua');
});

test('bản sản phẩm: tệp cau-hinh.js (window.__CAU_HINH__) thắng giá trị lúc dựng; bản của hệ thống gốc không đọc cấu hình lúc chạy', () => {
  const cuaSo = { __CAU_HINH__: { VITE_DV_TEN: 'Sở Công Thương', VITE_DV_CAP_TREN: '', VITE_SUPABASE_URL: 'https://donvi.supabase.co', VITE_SUPABASE_ANON_KEY: '',
    VITE_DV_PHONG: [['P01', 'Văn phòng Sở', 'VP Sở']] } };
  assert.deepEqual(docCauHinhChay(cuaSo, false), {}, 'bản gốc: bỏ qua dù trang có biến này');
  assert.deepEqual(CAU_HINH_CHAY, {}, 'chạy bằng Node / bản gốc: rỗng');
  for (const hong of [null, undefined, {}, { __CAU_HINH__: 'chuỗi' }, { __CAU_HINH__: [1] }, { __CAU_HINH__: null }]) assert.deepEqual(docCauHinhChay(hong, true), {});
  const c = docCauHinhChay(cuaSo, true);
  assert.equal(chuChay('VITE_SUPABASE_URL', c), 'https://donvi.supabase.co');
  assert.equal(chuChay('VITE_SUPABASE_ANON_KEY', c), undefined, 'khoá rỗng: dùng giá trị lúc dựng');
  assert.equal(chuChay('KHONG_CO', c), undefined);
  const lay = layTu(c, { VITE_DV_TEN: 'Tên lúc dựng', VITE_DV_DIA_DANH: 'Hà Nội' });
  assert.equal(lay('VITE_DV_TEN'), 'Sở Công Thương');            // tệp cấu hình
  assert.equal(lay('VITE_DV_CAP_TREN'), '', 'chuỗi rỗng là giá trị hợp lệ: không có cơ quan cấp trên');
  assert.equal(lay('VITE_DV_DIA_DANH'), 'Hà Nội');               // biến môi trường lúc dựng
  assert.equal(lay('VITE_DV_TEN_DAY_DU'), 'Văn phòng Tỉnh ủy Cao Bằng');   // mặc định
  assert.deepEqual(docDsPhong(c.VITE_DV_PHONG), [['P01', 'Văn phòng Sở', 'VP Sở']], 'danh sách phòng dạng mảng');
  assert.equal(docDsPhong({ khong: 'phai mang' }).length, 5);
});

