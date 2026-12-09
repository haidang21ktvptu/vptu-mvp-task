'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { apCsdl, chuoiSql, LoiCsdl, TAO_BANG_GHI_NHAN, DOC_DA_AP } = require('../src/chung/csdl.cjs');
const { sqlKhoiTao, docKetQua, tenPhongTheoMa, LICH } = require('../src/chung/khoi-tao.cjs');

const TEP = { '0001_goc.sql': 'CREATE TABLE a (id int);', '0002_them-cot.sql': 'ALTER TABLE a ADD COLUMN b text; -- ghi chú cuối tệp', '0003_ham.sql': "CREATE FUNCTION f() RETURNS text LANGUAGE sql AS $$ SELECT 'x;y' $$" };
const DS = Object.keys(TEP).map((tep) => ({ tep, phienBan: tep.slice(0, 4), ten: tep.slice(5, -4), bam: createHash('sha256').update(TEP[tep]).digest('hex') }));
const docTep = (tep) => Buffer.from(TEP[tep]);

// Cơ sở dữ liệu giả: ghi lại các lời gọi, giữ danh sách phiên bản đã ghi nhận; loiO: gặp chuỗi này thì ném lỗi.
function csdlGia({ daAp = [], loiO = null } = {}) {
  const goi = []; const ghi = new Set(daAp);
  return { goi, ghi, chaySql: async (sql) => {
    goi.push(sql);
    if (sql === DOC_DA_AP) return [...ghi].sort().map((version) => ({ version }));
    if (loiO && sql.includes(loiO.chuoi)) throw loiO.loi;
    const m = sql.match(/VALUES \('(\d{4})', '([\w-]+)'\) ON CONFLICT/);
    if (m) ghi.add(m[1]);
    return [];
  } };
}

test('áp cơ sở dữ liệu: tạo bảng ghi nhận, áp từng tệp theo thứ tự, mỗi tệp kèm dòng ghi nhận phiên bản trong cùng lời gọi', async () => {
  const c = csdlGia(); const tin = [];
  const k = await apCsdl({ chaySql: c.chaySql, ds: DS, docTep, bao: (b) => tin.push(b) });
  assert.deepEqual(k, { tong: 3, moi: 3, daCo: 0 });
  assert.equal(c.goi[0], TAO_BANG_GHI_NHAN);
  assert.equal(c.goi[1], DOC_DA_AP);
  assert.equal(c.goi.length, 5);
  assert.equal(c.goi[2], "CREATE TABLE a (id int);\n;\nINSERT INTO supabase_migrations.schema_migrations (version, name) VALUES ('0001', 'goc') ON CONFLICT (version) DO NOTHING;");
  assert.ok(c.goi[3].startsWith('ALTER TABLE a ADD COLUMN b text; -- ghi chú cuối tệp\n;\nINSERT'), 'ghi chú cuối tệp không nuốt dòng ghi nhận');
  assert.deepEqual(tin.map((t) => [t.thuTu, t.tong, t.tep, Boolean(t.boQua)]), [[1, 3, '0001_goc.sql', false], [2, 3, '0002_them-cot.sql', false], [3, 3, '0003_ham.sql', false]]);
  assert.deepEqual([...c.ghi].sort(), ['0001', '0002', '0003']);
});

test('chạy lại: tệp đã ghi nhận được bỏ qua; lỗi ở một tệp thì dừng, lần sau làm tiếp từ tệp đó', async () => {
  const loi = Object.assign(new Error('Failed to run sql query: ERROR: column "b" already exists'), { goc: 'ERROR: column "b" already exists' });
  const c = csdlGia({ daAp: ['0001'], loiO: { chuoi: 'ADD COLUMN b', loi } });
  await assert.rejects(apCsdl({ chaySql: c.chaySql, ds: DS, docTep }), (e) => e instanceof LoiCsdl && e.tep === '0002_them-cot.sql' && /0002_them-cot\.sql/.test(e.message) && /already exists/.test(e.goc) && e.loai === 'csdl');
  assert.deepEqual([...c.ghi], ['0001'], 'tệp lỗi không được ghi nhận');
  const c2 = csdlGia({ daAp: ['0001', '0002'] }); const tin = [];
  assert.deepEqual(await apCsdl({ chaySql: c2.chaySql, ds: DS, docTep, bao: (b) => tin.push(b) }), { tong: 3, moi: 1, daCo: 2 });
  assert.deepEqual(tin.map((t) => Boolean(t.boQua)), [true, true, false]);
  assert.equal(c2.goi.length, 3, 'chỉ gọi: tạo bảng ghi nhận, đọc đã áp, tệp 0003');
});

test('lỗi mạng kéo dài hoặc lỗi quyền giữ nguyên để người cài xử lý; tệp hỏng thì dừng trước khi gửi', async () => {
  const mang = Object.assign(new Error('Không kết nối được tới Supabase.'), { loai: 'mang' });
  const cho = []; const cm = csdlGia({ loiO: { chuoi: 'CREATE TABLE a', loi: mang } });
  await assert.rejects(apCsdl({ chaySql: cm.chaySql, ds: DS, docTep, cho: async (ms) => { cho.push(ms); } }), (e) => e === mang);
  assert.deepEqual(cho, [5000, 10000], 'thử lại hai lần, chờ lâu dần');
  assert.equal(cm.goi.filter((q) => q.includes('CREATE TABLE a')).length, 3);
  const quyen = Object.assign(new Error('Quyền đã hết hạn.'), { loai: 'quyen' });
  const cq = csdlGia({ loiO: { chuoi: 'CREATE TABLE a', loi: quyen } });
  await assert.rejects(apCsdl({ chaySql: cq.chaySql, ds: DS, docTep, cho: async () => assert.fail('lỗi quyền không thử lại') }), (e) => e === quyen);
  const c = csdlGia();
  await assert.rejects(apCsdl({ chaySql: c.chaySql, ds: DS, docTep: (t) => Buffer.from(TEP[t] + ' ') }), /bị hỏng/);
  assert.equal(c.goi.length, 2);
  await assert.rejects(apCsdl({ chaySql: c.chaySql, ds: [], docTep }), /không có tệp cơ sở dữ liệu/);
});

test('trục trặc tạm thời: thử lại rồi chạy tiếp; lời gọi đã chạy xong mà mất câu trả lời thì không gửi lần hai', async () => {
  const mang = () => Object.assign(new Error('Máy chủ Supabase đang trục trặc.'), { loai: 'mang' });
  // 1. Lỗi một lần ở tệp 0002 (chưa chạy), lần gửi lại thành công.
  let lan = 0; const c = csdlGia();
  const chay1 = async (sql) => { if (sql.includes('ADD COLUMN b') && lan++ === 0) throw mang(); return c.chaySql(sql); };
  assert.deepEqual(await apCsdl({ chaySql: chay1, ds: DS, docTep, cho: async () => {} }), { tong: 3, moi: 3, daCo: 0 });
  assert.deepEqual([...c.ghi].sort(), ['0001', '0002', '0003']);
  assert.equal(c.goi.filter((q) => q.includes('ADD COLUMN b')).length, 1, 'lần lỗi không tới cơ sở dữ liệu; gửi lại một lần');
  // 2. Tệp 0002 ĐÃ chạy xong ở máy chủ nhưng mất câu trả lời: đọc bảng ghi nhận thấy 0002 → không gửi lại (gửi lại sẽ lỗi "đã tồn tại").
  const c2 = csdlGia(); let gui = 0;
  const chay2 = async (sql) => { if (sql.includes('ADD COLUMN b')) { gui += 1; await c2.chaySql(sql); throw mang(); } return c2.chaySql(sql); };
  assert.deepEqual(await apCsdl({ chaySql: chay2, ds: DS, docTep, cho: async () => {} }), { tong: 3, moi: 3, daCo: 0 });
  assert.equal(gui, 1);
  // 3. Đọc lại bảng ghi nhận cũng lỗi: vẫn gửi lại ở vòng sau.
  const c3 = csdlGia(); let l3 = 0;
  const chay3 = async (sql) => { if (l3 === 1 && sql === DOC_DA_AP) { l3 = 2; throw mang(); } if (sql.includes('CREATE TABLE a') && l3 === 0) { l3 = 1; throw mang(); } return c3.chaySql(sql); };
  assert.deepEqual(await apCsdl({ chaySql: chay3, ds: DS, docTep, cho: async () => {} }), { tong: 3, moi: 3, daCo: 0 });
});

test('hằng chuỗi SQL: nhân đôi dấu nháy đơn, từ chối ký tự rỗng', () => {
  assert.equal(chuoiSql("O'Brien"), "'O''Brien'");
  assert.equal(chuoiSql('a\\b'), "'a\\b'");
  assert.equal(chuoiSql(null), "''");
  assert.throws(() => chuoiSql('a\0b'), /không hợp lệ/);
});

const VAO = { tenDonVi: 'Sở Công Thương tỉnh Cao Bằng', phong: [{ ma: 'P01', ten: 'Văn phòng Sở' }, { ma: 'P02', ten: 'Phòng Quản lý thương mại' }],
  quanTri: { id: '123e4567-e89b-42d3-a456-426614174000', hoTen: 'Nguyễn Văn A', matKhauTam: 'Ab3dEf6hJk8m' } };

test('câu lệnh khởi tạo: đổi tên dòng đơn vị, thay phòng, tạo quản trị khi chưa có, đặt bốn lịch hằng ngày, trả một dòng kết quả', () => {
  const sql = sqlKhoiTao(VAO);
  assert.ok(sql.includes("UPDATE public.dm_don_vi SET ten = '1. Sở Công Thương tỉnh Cao Bằng' WHERE ma = 'VAN_PHONG_TINH_UY';"));
  assert.ok(sql.includes("= 'P01=Văn phòng Sở\nP02=Phòng Quản lý thương mại' THEN RETURN; END IF;"), 'danh sách đã đúng thì không đụng tới');
  assert.ok(sql.includes("IF EXISTS (SELECT 1 FROM public.accounts WHERE username <> 'quantri') OR EXISTS (SELECT 1 FROM public.nhiem_vu)\n     OR EXISTS (SELECT 1 FROM public.van_ban_giao_viec) THEN RETURN; END IF;"),
    'hệ thống đang dùng: giữ nguyên danh sách phòng');
  assert.ok(sql.indexOf('THEN RETURN; END IF;\n  DELETE FROM public.dm_don_vi WHERE trong_van_phong AND phong IS NOT NULL;') > 0, 'chỉ xoá sau hai lần kiểm');
  assert.ok(sql.includes("('P01', 'Văn phòng Sở', 14, true, 'P01'),\n  ('P02', 'Phòng Quản lý thương mại', 15, true, 'P02');"));
  assert.ok(sql.includes("UPDATE public.accounts SET must_change_password = true, full_name = 'Nguyễn Văn A' WHERE id = v_id;"), 'đặt lại mật khẩu tạm thì đặt lại cả cờ buộc đổi (trigger 0004 vừa bỏ cờ)');
  assert.ok(sql.indexOf('UPDATE auth.users SET encrypted_password') < sql.indexOf('UPDATE public.accounts SET must_change_password = true'), 'cờ đặt SAU khi đổi mật khẩu');
  assert.ok(sql.includes(`coalesce((SELECT string_agg(ten, chr(10) ORDER BY ma COLLATE "C") FROM public.dm_don_vi WHERE trong_van_phong AND phong IS NOT NULL), '') AS phong_hien_co,`));
  assert.ok(sql.includes("SELECT id INTO v_id FROM public.accounts WHERE username = 'quantri';"));
  assert.ok(sql.includes("IF v_id IS NULL AND NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'quantri@vptu.caobang.local') THEN"));
  assert.ok(sql.includes('ELSIF v_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.accounts WHERE id = v_id AND must_change_password) THEN'), 'chưa đăng nhập lần nào: đặt lại mật khẩu tạm');
  assert.equal(sql.split("extensions.crypt('Ab3dEf6hJk8m', extensions.gen_salt('bf', 10))").length, 3);
  assert.ok(sql.includes("extensions.crypt('Ab3dEf6hJk8m', extensions.gen_salt('bf', 10))"));
  assert.ok(sql.includes("'quantri', 'Nguyễn Văn A', 'A3', 'Quản trị hệ thống', NULL, 'P01', false, true, false, true);"), 'quản trị hệ thống, buộc đổi mật khẩu');
  assert.equal(LICH.length, 4);
  for (const [ten, lenh] of LICH) assert.ok(sql.includes(`PERFORM cron.schedule('${ten}', '30 0 * * *', '${lenh}');`), ten);
  assert.ok(sql.includes('EXCEPTION WHEN OTHERS THEN'), 'không đặt được lịch thì không làm hỏng phần còn lại');
  assert.ok(sql.includes("IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN\n    CREATE EXTENSION pg_cron WITH SCHEMA pg_catalog;\n  END IF;"), 'chỉ tạo phần mở rộng khi chưa có');
  assert.ok(!/GRANT [^;]* SCHEMA cron/i.test(sql), 'không tự cấp quyền trên schema cron (làm hỏng lần tạo phần mở rộng sau)');
  assert.equal(sql.split('$khoi_tao$').length, 7, 'ba khối lệnh, mỗi khối một cặp thẻ');
  assert.ok(sql.includes("PERFORM set_config('htqt.lich_loi', left(SQLERRM, 300), false);"), 'lý do không đặt được lịch được trả về');
  assert.match(sql.trimEnd(), /AS so_lich,\n\s+nullif\(current_setting\('htqt\.lich_loi', true\), ''\) AS lich_loi;$/);
});

test('câu lệnh khởi tạo: từ chối dữ liệu không hợp lệ; tên có dấu nháy được viết an toàn', () => {
  assert.throws(() => sqlKhoiTao({ ...VAO, phong: [] }), /Thiếu tên đơn vị hoặc danh sách phòng/);
  assert.throws(() => sqlKhoiTao({ ...VAO, phong: [{ ma: 'p-xau', ten: 'A' }] }), /Phòng không hợp lệ/);
  assert.throws(() => sqlKhoiTao({ ...VAO, quanTri: { ...VAO.quanTri, id: 'khong-phai-uuid' } }), /tài khoản quản trị/);
  assert.throws(() => sqlKhoiTao({ ...VAO, quanTri: { ...VAO.quanTri, matKhauTam: "x'; DROP TABLE a; --" } }), /tài khoản quản trị/);
  assert.throws(() => sqlKhoiTao({ ...VAO, tenDonVi: 'Tên $khoi_tao$ lạ' }), /không dùng được/);
  assert.throws(() => sqlKhoiTao({ ...VAO, phong: [{ ma: 'P01', ten: 'A' }, { ma: 'P01', ten: 'B' }] }), /Mã phòng bị trùng/);
  // Mã không theo thứ tự nhập: chuỗi so sánh vẫn xếp theo mã (như câu đọc từ cơ sở dữ liệu).
  assert.ok(sqlKhoiTao({ ...VAO, phong: [{ ma: 'P02', ten: 'B' }, { ma: 'P01', ten: 'A' }] }).includes("= 'P01=A\nP02=B' THEN RETURN;"));
  assert.deepEqual(tenPhongTheoMa([{ ma: 'P02', ten: 'B' }, { ma: 'P10', ten: 'K' }, { ma: 'P01', ten: 'A' }]), ['A', 'B', 'K']);
  const sql = sqlKhoiTao({ ...VAO, tenDonVi: "Đơn vị O'Bang" });   // bộ cài không nhận dấu nháy; hàm vẫn viết an toàn nếu có
  assert.ok(sql.includes("SET ten = '1. Đơn vị O''Bang'"));
});

test('đọc kết quả khởi tạo', () => {
  assert.deepEqual(docKetQua([{ so_phong: 2, phong_hien_co: 'Văn phòng Sở\nPhòng X', quan_tri: 1, quan_tri_id: 'abc', cho_doi_mat_khau: true, so_lich: 4 }]),
    { soPhong: 2, phongHienCo: ['Văn phòng Sở', 'Phòng X'], coQuanTri: true, quanTriId: 'abc', choDoiMatKhau: true, soLich: 4, loiLich: null });
  assert.deepEqual(docKetQua([]), { soPhong: 0, phongHienCo: [], coQuanTri: false, quanTriId: null, choDoiMatKhau: false, soLich: 0, loiLich: null });
  const dong = { so_phong: '3', phong_hien_co: 'A\nB\nC', quan_tri: '1', quan_tri_id: 'id', cho_doi_mat_khau: false, so_lich: '0', lich_loi: 'permission denied for schema cron' };
  const mong = { soPhong: 3, phongHienCo: ['A', 'B', 'C'], coQuanTri: true, quanTriId: 'id', choDoiMatKhau: false, soLich: 0, loiLich: 'permission denied for schema cron' };
  assert.deepEqual(docKetQua([{ x: 1 }, dong]), mong);
  assert.deepEqual(docKetQua([[], [{ x: 1 }], [dong]]), mong, 'mảng lồng (mỗi lệnh một mảng dòng): lấy dòng cuối của mảng cuối');
});
