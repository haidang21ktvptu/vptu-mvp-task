-- 0147 (v3.39, chủ dự án yêu cầu 8/12/2026 18:51, duyệt 19:00 phương án "Xem hết, mở được cả tệp" — CAU-HOI X-5, SPEC CTT): CỔNG THÔNG TIN — người
-- KHÔNG đăng nhập mở địa chỉ trang là xem được ngay, giao diện như web hiện tại ở chế độ chỉ xem (không giao việc, cập nhật, sửa; không Quản trị).
-- Thay mô hình liên kết xem có mã (0146, CAU-HOI X-1, X-4).
-- Cách làm: khách dùng MỘT tài khoản chỉ xem dành riêng, tên đăng nhập "khach-cong-thong-tin" (cờ chi_xem — 0144: đọc toàn bộ nhiệm vụ, cơ sở dữ liệu
-- chặn mọi lệnh ghi; tên có gạch nối nên không tạo được ở Quản trị › Tài khoản). Edge Function công khai "cong-thong-tin" cấp mã truy cập ngắn hạn
-- của tài khoản đó cho trình duyệt; không có mật khẩu nào nằm trong mã nguồn. anon KHÔNG được cấp thêm quyền trên bảng, view nào.
-- Mở cổng = tạo / mở khoá tài khoản khách (Quản trị › Cổng thông tin — Edge Function quan-tri-tai-khoan, hành động mo_cong); đóng cổng = khoá tài
-- khoản đó (dong_cong): mã đã cấp không đọc được nhiệm vụ, tệp, danh bạ nữa (các quyền đọc đó đòi tài khoản không bị khoá).
-- Vì khách là người ngoài, tài khoản khách bị siết thêm so với tài khoản chỉ xem thường:
-- 1. Gỡ các đối tượng của 0146: hàm xem_cong_khai (hàm duy nhất từng cấp cho anon), lien_ket_xem_tao / _thu_hoi / _ds, bảng lien_ket_xem.
-- 2. cong_thong_tin_mo() — anon và authenticated, chỉ trả true / false: trang dùng để quyết định xin mã của khách hay hiện màn đăng nhập.
--    me_la_khach(): người gọi là tài khoản khách.
-- 3. Chốt ghi: trigger "aa_chan_ghi_khach" trên accounts và nhat_ky_dang_nhap — hai bảng 0144 để ngỏ cho tài khoản chỉ xem (hồ sơ, tuỳ chọn, nhật
--    ký đăng nhập của chính mình) thì khách cũng không ghi được.
-- 4. Danh bạ: khách KHÔNG đọc được tên đăng nhập, số điện thoại, ảnh hồ sơ của cán bộ. Ba cột này thôi cấp quyền đọc thẳng trên bảng accounts cho
--    authenticated; accounts_public lấy qua hàm tk_cot_rieng (khách nhận NULL, tài khoản khác nhận như cũ). Policy RESTRICTIVE: cổng đóng thì tài
--    khoản khách chỉ còn đọc được dòng của chính nó. accounts_mot_truong_phong (trigger, có sắp theo tên đăng nhập) chuyển sang SECURITY DEFINER.
-- 5. Tệp: khách chỉ đọc kho minh-chung và nvq-tep (theo policy sẵn có), không đọc kho ảnh hồ sơ.
-- 6. Trợ lý AI: ai_toi() coi tài khoản chỉ xem (gồm khách) là không hoạt động — không dùng được lượt trợ lý AI.
-- Test RLS: cong-0147.

-- ---- 1. Gỡ liên kết xem có mã (0146) ----
DROP FUNCTION IF EXISTS "public"."xem_cong_khai"(text);
DROP FUNCTION IF EXISTS "public"."lien_ket_xem_tao"(text, text, date);
DROP FUNCTION IF EXISTS "public"."lien_ket_xem_thu_hoi"(uuid, text);
DROP FUNCTION IF EXISTS "public"."lien_ket_xem_ds"();
DROP TABLE IF EXISTS "public"."lien_ket_xem";

-- ---- 2. Cổng đang mở? Người gọi là khách? ----
CREATE FUNCTION "public"."cong_thong_tin_mo"() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM "public"."accounts" a
                 WHERE a."username" = 'khach-cong-thong-tin' AND a."chi_xem" AND NOT coalesce(a."bi_khoa", false) AND a."da_xoa_luc" IS NULL AND NOT a."is_system");
$$;
REVOKE ALL ON FUNCTION "public"."cong_thong_tin_mo"() FROM public;
GRANT EXECUTE ON FUNCTION "public"."cong_thong_tin_mo"() TO "anon", "authenticated", "service_role";

CREATE FUNCTION "public"."me_la_khach"() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM "public"."accounts" a WHERE a."id" = "auth"."uid"() AND a."username" = 'khach-cong-thong-tin' AND a."chi_xem");
$$;
REVOKE ALL ON FUNCTION "public"."me_la_khach"() FROM public, "anon";
GRANT EXECUTE ON FUNCTION "public"."me_la_khach"() TO "authenticated", "service_role";

-- ---- 3. Chốt ghi của khách trên hai bảng 0144 để ngỏ ----
CREATE FUNCTION "public"."kl_chan_ghi_khach"() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF "auth"."uid"() IS NOT NULL AND "public"."me_la_khach"() THEN
    RAISE EXCEPTION 'Khách của cổng thông tin không thay đổi được dữ liệu.' USING ERRCODE = '42501';
  END IF;
  RETURN NULL;   -- trigger BEFORE mỗi câu lệnh: giá trị trả về không dùng
END;
$$;
REVOKE ALL ON FUNCTION "public"."kl_chan_ghi_khach"() FROM public, "anon", "authenticated";
CREATE TRIGGER "aa_chan_ghi_khach" BEFORE INSERT OR UPDATE OR DELETE ON "public"."accounts"
  FOR EACH STATEMENT EXECUTE FUNCTION "public"."kl_chan_ghi_khach"();
CREATE TRIGGER "aa_chan_ghi_khach" BEFORE INSERT OR UPDATE OR DELETE ON "public"."nhat_ky_dang_nhap"
  FOR EACH STATEMENT EXECUTE FUNCTION "public"."kl_chan_ghi_khach"();

-- ---- 4. Danh bạ: tên đăng nhập, số điện thoại, ảnh hồ sơ không tới khách ----
-- Một cột riêng của một tài khoản; khách nhận NULL. Tài khoản khác nhận đúng giá trị như khi đọc thẳng cột trước đây.
CREATE FUNCTION "public"."tk_cot_rieng"("p_id" uuid, "p_cot" text) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE "p_cot" WHEN 'username' THEN a."username" WHEN 'dien_thoai' THEN a."dien_thoai" WHEN 'anh_url' THEN a."anh_url" END
  FROM "public"."accounts" a WHERE a."id" = "p_id" AND NOT "public"."me_la_khach"();
$$;
REVOKE ALL ON FUNCTION "public"."tk_cot_rieng"(uuid, text) FROM public, "anon";
GRANT EXECUTE ON FUNCTION "public"."tk_cot_rieng"(uuid, text) TO "authenticated", "service_role";

-- (bản 0145, chỉ đổi ba cột username, dien_thoai, anh_url sang tk_cot_rieng — tên, thứ tự, kiểu cột giữ nguyên)
CREATE OR REPLACE VIEW "public"."accounts_public" WITH ("security_invoker" = true) AS
SELECT "id", "public"."tk_cot_rieng"("id", 'username') AS "username", "full_name", "role_group", "position_title", "created_at", "manager_id",
       "department", "must_change_password", "is_chief", "is_system",
       ("quan_tri_kl" AND ("quan_tri_kl_het_han" IS NULL OR "quan_tri_kl_het_han" >= "public"."kl_hom_nay"())) AS "quan_tri_kl",
       "quan_tri_he_thong", "public"."tk_cot_rieng"("id", 'dien_thoai') AS "dien_thoai", "public"."tk_cot_rieng"("id", 'anh_url') AS "anh_url",
       "tuy_chon", "quan_tri_kl_het_han", "bi_khoa", "thu_ky_thuong_truc", "toan_quyen",
       "chi_xem",                               -- 0144
       ("da_xoa_luc" IS NOT NULL) AS "da_xoa"   -- 0145 (cuối view)
FROM "public"."accounts";

REVOKE SELECT ("username", "dien_thoai", "anh_url") ON "public"."accounts" FROM "authenticated";

-- Cổng đóng (tài khoản khách bị khoá): mã của khách còn hạn chỉ đọc được dòng của chính tài khoản khách.
CREATE POLICY "accounts_khach_khi_cong_mo" ON "public"."accounts" AS RESTRICTIVE FOR SELECT TO "authenticated"
  USING (NOT (SELECT "public"."me_la_khach"()) OR (SELECT "public"."cong_thong_tin_mo"()) OR "id" = (SELECT "auth"."uid"()));

-- (bản 0076 nguyên văn, thêm SECURITY DEFINER: hàm sắp theo tên đăng nhập — cột authenticated không còn đọc thẳng)
CREATE OR REPLACE FUNCTION "public"."accounts_mot_truong_phong"() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_ten text; v_ten_phong text;
BEGIN
  IF NEW."role_group" = 'A2' AND NEW."department" IS NOT NULL AND NOT coalesce(NEW."bi_khoa", false) AND NOT coalesce(NEW."is_system", false) THEN
    SELECT "full_name" INTO v_ten FROM "public"."accounts"
    WHERE "role_group" = 'A2' AND "department" = NEW."department" AND "id" <> NEW."id" AND NOT "is_system" AND NOT coalesce("bi_khoa", false)
    ORDER BY "username" LIMIT 1;
    IF v_ten IS NOT NULL THEN
      SELECT "ten" INTO v_ten_phong FROM "public"."dm_don_vi" WHERE "trong_van_phong" AND "phong" = NEW."department" ORDER BY "thu_tu" LIMIT 1;
      RAISE EXCEPTION '% đã có Trưởng phòng (A2) đang hoạt động: %. Mỗi phòng một Trưởng phòng — đổi vai hoặc khoá tài khoản đó trước.',
        coalesce(v_ten_phong, NEW."department"), v_ten USING ERRCODE = '22023';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- ---- 5. Tệp: khách chỉ đọc kho tệp của nhiệm vụ ----
CREATE POLICY "khach_chi_doc_tep_nhiem_vu" ON "storage"."objects" AS RESTRICTIVE FOR SELECT TO "authenticated"
  USING (NOT (SELECT "public"."me_la_khach"()) OR "bucket_id" IN ('minh-chung', 'nvq-tep'));

-- ---- 6. Trợ lý AI: tài khoản chỉ xem (gồm khách) không dùng được ----
-- (bản 0112, thêm điều kiện không phải tài khoản chỉ xem)
CREATE OR REPLACE FUNCTION "public"."ai_toi"() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object('id', a."id", 'vai', a."role_group",
                            'hoat_dong', NOT a."is_system" AND NOT coalesce(a."bi_khoa", false) AND NOT a."chi_xem",
                            'quyen_muc_tieu', "public"."kl_quyen_muc_tieu"())
  FROM "public"."accounts" a WHERE a."id" = "auth"."uid"();
$$;
