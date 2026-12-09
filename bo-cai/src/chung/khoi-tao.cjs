// Câu lệnh KHỞI TẠO dữ liệu của một đơn vị sau khi đã áp toàn bộ migration (docs/BO-CAI.md mục 12):
//   1. dòng "đơn vị này" của danh mục đơn vị mang tên đơn vị; năm phòng mặc định của hệ thống gốc được thay bằng danh sách phòng của đơn vị — CHỈ khi
//      hệ thống chưa dùng (chưa có cán bộ, nhiệm vụ, văn bản): mã phòng đặt theo thứ tự dòng (P01, P02…), đổi danh sách trên hệ thống đang dùng sẽ làm
//      lệch phòng của cán bộ, nên khi đó giữ nguyên và trả danh sách đang có (phong_hien_co) để bộ cài báo cho người cài;
//   2. tài khoản quản trị hệ thống đầu tiên (mật khẩu tạm, buộc đổi khi đăng nhập lần đầu) — chỉ tạo khi chưa có;
//   3. lịch chạy hằng ngày 07:30 giờ Việt Nam bằng pg_cron (hệ thống gốc dùng GitHub Actions): cảnh báo, bản tin sáng, nhắc nhiệm vụ quý, chụp số liệu.
// Chạy lại nhiều lần cho cùng kết quả. Thuần logic — có unit test; tệp này chỉ SINH câu lệnh, không gọi mạng.
'use strict';
const { chuoiSql } = require('./csdl.cjs');
const { TEN_DANG_NHAP_QUAN_TRI, DUOI_THU_DANG_NHAP } = require('./don-vi.cjs');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MA_PHONG = /^[A-Z][A-Z0-9_]{0,39}$/;
const THE = '$khoi_tao$';   // thẻ bao khối lệnh; giá trị đưa vào không được chứa thẻ này
const LICH = Object.freeze([
  ['htqt-canh-bao', 'SELECT public.canh_bao_quet()'],
  ['htqt-ban-tin-sang', 'SELECT public.tin_tom_tat_sang()'],
  ['htqt-nhac-nhiem-vu-quy', 'SELECT public.nvq_nhac_quet()'],
  ['htqt-chup-so-lieu', 'SELECT public.kl_chup_so_lieu()'],
]);
const GIO_CHAY = '30 0 * * *';   // 00:30 giờ quốc tế = 07:30 giờ Việt Nam
// Câu đọc danh sách phòng đang có, ghép theo thứ tự mã (đối chiếu kiểu "C": không phụ thuộc cách xếp chữ của cơ sở dữ liệu).
const DOC_PHONG = (bieuThuc) => `SELECT string_agg(${bieuThuc}, chr(10) ORDER BY ma COLLATE "C") FROM public.dm_don_vi WHERE trong_van_phong AND phong IS NOT NULL`;

// vao: { tenDonVi, phong: [{ ma, ten }], quanTri: { id, hoTen, matKhauTam } }
function sqlKhoiTao(vao) {
  const { tenDonVi, phong, quanTri } = vao || {};
  if (!tenDonVi || !Array.isArray(phong) || !phong.length) throw new Error('Thiếu tên đơn vị hoặc danh sách phòng.');
  if (!UUID.test(String(quanTri?.id || '')) || !quanTri?.hoTen || !/^[A-Za-z0-9]{8,64}$/.test(String(quanTri?.matKhauTam || ''))) throw new Error('Thông tin tài khoản quản trị không hợp lệ.');
  for (const p of phong) if (!MA_PHONG.test(p.ma) || !p.ten) throw new Error(`Phòng không hợp lệ: ${p.ma}`);
  const moi = [tenDonVi, quanTri.hoTen, ...phong.map((p) => p.ten)];
  if (moi.some((s) => String(s).includes(THE))) throw new Error('Tên chứa chuỗi không dùng được.');
  const c = chuoiSql;
  const theoMa = [...phong].sort((x, y) => (x.ma < y.ma ? -1 : x.ma > y.ma ? 1 : 0));
  if (theoMa.some((p, i) => i > 0 && p.ma === theoMa[i - 1].ma)) throw new Error('Mã phòng bị trùng.');
  const dsMoi = theoMa.map((p) => `${p.ma}=${p.ten}`).join('\n');   // cùng dạng với chuỗi đọc từ cơ sở dữ liệu (xếp theo mã)
  const dongPhong = phong.map((p, i) => `(${c(p.ma)}, ${c(p.ten)}, ${14 + i}, true, ${c(p.ma)})`).join(',\n  ');
  const thu = `${TEN_DANG_NHAP_QUAN_TRI}${DUOI_THU_DANG_NHAP}`;
  const lich = LICH.map(([ten, lenh]) => `  PERFORM cron.schedule(${c(ten)}, ${c(GIO_CHAY)}, ${c(lenh)});`).join('\n');
  return `-- 1. Tên đơn vị và danh sách phòng (đang dùng thì giữ nguyên danh sách phòng — xem đầu tệp khoi-tao.cjs)
UPDATE public.dm_don_vi SET ten = ${c(`1. ${tenDonVi}`)} WHERE ma = 'VAN_PHONG_TINH_UY';
DO ${THE}
BEGIN
  IF coalesce((${DOC_PHONG('ma || \'=\' || ten')}), '') = ${c(dsMoi)} THEN RETURN; END IF;
  IF EXISTS (SELECT 1 FROM public.accounts WHERE username <> ${c(TEN_DANG_NHAP_QUAN_TRI)}) OR EXISTS (SELECT 1 FROM public.nhiem_vu)
     OR EXISTS (SELECT 1 FROM public.van_ban_giao_viec) THEN RETURN; END IF;
  DELETE FROM public.dm_don_vi WHERE trong_van_phong AND phong IS NOT NULL;
  INSERT INTO public.dm_don_vi (ma, ten, thu_tu, trong_van_phong, phong) VALUES
  ${dongPhong};
END ${THE};

-- 2. Tài khoản quản trị hệ thống đầu tiên. Đã có và đã đổi mật khẩu thì giữ nguyên; đã có nhưng chưa đăng nhập lần nào thì đặt lại đúng mật khẩu tạm
--    mà bộ cài đang hiển thị (lần chạy trước có thể chưa kịp lưu mật khẩu tạm).
DO ${THE}
DECLARE v_id uuid;
BEGIN
  SELECT id INTO v_id FROM public.accounts WHERE username = ${c(TEN_DANG_NHAP_QUAN_TRI)};
  IF v_id IS NULL AND NOT EXISTS (SELECT 1 FROM auth.users WHERE email = ${c(thu)}) THEN
    INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change, email_change_token_new, email_change_token_current, phone_change, phone_change_token, reauthentication_token,
      is_sso_user, is_anonymous)
    VALUES ('00000000-0000-0000-0000-000000000000', ${c(quanTri.id)}, 'authenticated', 'authenticated', ${c(thu)},
      extensions.crypt(${c(quanTri.matKhauTam)}, extensions.gen_salt('bf', 10)), now(), '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('username', ${c(TEN_DANG_NHAP_QUAN_TRI)}), now(), now(), '', '', '', '', '', '', '', '', false, false);
    INSERT INTO auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    VALUES (gen_random_uuid(), ${c(quanTri.id)}, ${c(quanTri.id)}, jsonb_build_object('sub', ${c(quanTri.id)}, 'email', ${c(thu)}, 'email_verified', true), 'email', now(), now(), now());
    INSERT INTO public.accounts (id, username, full_name, role_group, position_title, manager_id, department, is_chief, must_change_password, is_system, quan_tri_he_thong)
    VALUES (${c(quanTri.id)}, ${c(TEN_DANG_NHAP_QUAN_TRI)}, ${c(quanTri.hoTen)}, 'A3', 'Quản trị hệ thống', NULL, ${c(phong[0].ma)}, false, true, false, true);
  ELSIF v_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.accounts WHERE id = v_id AND must_change_password) THEN
    UPDATE auth.users SET encrypted_password = extensions.crypt(${c(quanTri.matKhauTam)}, extensions.gen_salt('bf', 10)), updated_at = now() WHERE id = v_id;
    -- Trigger on_auth_user_password_changed (migration 0004) bỏ cờ buộc đổi mật khẩu mỗi khi mật khẩu đổi: đặt lại cờ, vì đây vẫn là mật khẩu tạm.
    UPDATE public.accounts SET must_change_password = true, full_name = ${c(quanTri.hoTen)} WHERE id = v_id;
  END IF;
END ${THE};

-- 3. Lịch chạy hằng ngày (không đặt được thì hệ thống vẫn dùng được, chỉ thiếu cảnh báo tự động)
DO ${THE}
BEGIN
  PERFORM set_config('htqt.lich', '0', false);
  PERFORM set_config('htqt.lich_loi', '', false);
  -- Chỉ tạo khi chưa có, và KHÔNG tự cấp thêm quyền trên schema cron: lúc tạo phần mở rộng, Supabase đã cấp đủ cho vai postgres; quyền postgres tự cấp
  -- cho chính mình làm lần "CREATE EXTENSION IF NOT EXISTS pg_cron" sau đó lỗi "dependent privileges exist" (lượt cài thử 9/12/2026 phát hiện).
  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    CREATE EXTENSION pg_cron WITH SCHEMA pg_catalog;
  END IF;
${lich}
  PERFORM set_config('htqt.lich', ${c(String(LICH.length))}, false);
EXCEPTION WHEN OTHERS THEN
  PERFORM set_config('htqt.lich', '0', false);
  PERFORM set_config('htqt.lich_loi', left(SQLERRM, 300), false);   -- trả về ở cột lich_loi để bộ cài ghi nhật ký
END ${THE};

SELECT (SELECT count(*) FROM public.dm_don_vi WHERE trong_van_phong AND phong IS NOT NULL)::int AS so_phong,
       coalesce((${DOC_PHONG('ten')}), '') AS phong_hien_co,
       (SELECT count(*) FROM public.accounts WHERE username = ${c(TEN_DANG_NHAP_QUAN_TRI)} AND quan_tri_he_thong)::int AS quan_tri,
       (SELECT id::text FROM public.accounts WHERE username = ${c(TEN_DANG_NHAP_QUAN_TRI)}) AS quan_tri_id,
       coalesce((SELECT must_change_password FROM public.accounts WHERE username = ${c(TEN_DANG_NHAP_QUAN_TRI)}), false) AS cho_doi_mat_khau,
       coalesce(current_setting('htqt.lich', true), '0')::int AS so_lich,
       nullif(current_setting('htqt.lich_loi', true), '') AS lich_loi;`;
}

// Đọc dòng kết quả cuối của sqlKhoiTao → { soPhong, phongHienCo, coQuanTri, quanTriId, choDoiMatKhau, soLich, loiLich }. phongHienCo: tên các phòng đang có
// trong cơ sở dữ liệu, theo thứ tự mã. choDoiMatKhau = true: người quản trị chưa đổi mật khẩu, mật khẩu tạm bộ cài đang giữ còn dùng được.
// Nhận cả dạng mảng lồng (mỗi lệnh một mảng dòng): lấy dòng cuối của mảng cuối.
function docKetQua(dong) {
  const cuoi = (x) => (Array.isArray(x) ? cuoi(x.at(-1)) : x);
  const d = cuoi(dong) || {};
  return { soPhong: Number(d.so_phong) || 0, phongHienCo: String(d.phong_hien_co || '').split('\n').filter(Boolean), coQuanTri: Number(d.quan_tri) === 1, quanTriId: d.quan_tri_id || null,
    choDoiMatKhau: d.cho_doi_mat_khau === true, soLich: Number(d.so_lich) || 0, loiLich: d.lich_loi || null };
}

// Tên phòng theo thứ tự mã — để so với phongHienCo của docKetQua.
const tenPhongTheoMa = (phong) => [...phong].sort((x, y) => (x.ma < y.ma ? -1 : x.ma > y.ma ? 1 : 0)).map((p) => p.ten);

module.exports = { sqlKhoiTao, docKetQua, tenPhongTheoMa, LICH, GIO_CHAY };
