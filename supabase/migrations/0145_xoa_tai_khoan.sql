-- 0145 (v3.38, chủ dự án yêu cầu 8/12/2026 — CAU-HOI X-3, SPEC TK-XOA): XOÁ TÀI KHOẢN (Quản trị → Tài khoản; Edge Function quan-tri-tai-khoan
-- hành động "xoa"). Hai kiểu, hệ thống tự chọn theo dữ liệu đã phát sinh:
--   (a) XOÁ HẲN — tài khoản chưa có dòng dữ liệu nào tham chiếu (chưa giao / nhận việc, chưa có lịch sử): xoá dòng accounts (nhật ký đăng nhập và
--       các bảng ON DELETE CASCADE đi theo); Edge Function xoá tiếp người dùng đăng nhập (auth.users — khoá ngoại 0011 RESTRICT nên phải xoá
--       accounts trước).
--   (b) GỠ KHỎI DANH SÁCH — tài khoản đã có dữ liệu: GIỮ dòng accounts để lịch sử nhiệm vụ còn tên người làm; đặt da_xoa_luc, khoá (bi_khoa), thu
--       cờ thư ký Thường trực / quản trị nhiệm vụ / Chánh Văn phòng, bỏ người quản lý, đổi tên đăng nhập thành "<tên cũ>.xoa.<8 ký tự id>" (tên cũ
--       dùng lại được cho người khác); Edge Function chặn đăng nhập (ban) và đổi email đăng nhập theo tên mới. Giao diện không hiện tài khoản đã
--       xoá trong danh sách cán bộ, ô chọn người (accounts_public.da_xoa); tên vẫn hiện ở lịch sử, kèm "(đã xoá)".
-- Không xoá: chính người thao tác; tài khoản hệ thống; tài khoản đang giữ quản trị hệ thống / toàn quyền (thu quyền trước); tài khoản còn nhiệm vụ
-- CHƯA HOÀN THÀNH đang chủ trì theo dõi (chuyển việc chủ trì trước — admin_chuyen_theo_doi, 0092); tài khoản còn theo dõi (chủ trì / phối hợp) nhiệm
-- vụ quý của quý ĐANG THỰC HIỆN (phân công lại trước — Quản lý danh mục quý); lãnh đạo còn phân công phụ trách phòng đang hiệu lực (kết thúc phân
-- công trước). Lý do bắt buộc; ghi nhat_ky_he_thong (hanh_dong = 'xoa_tai_khoan').
-- 1. accounts.da_xoa_luc (+ grant cột); accounts_public thêm da_xoa (cuối view).
-- 2. qt_tai_khoan_tham_chieu(p_id): đếm dòng tham chiếu qua MỌI khoá ngoại một cột tới accounts(id) không phải ON DELETE CASCADE và MỌI cột mảng
--    uuid[] của schema public (người nhận chỉ đạo / cảnh báo, phối hợp theo dõi nhiệm vụ quý — mảng không có khoá ngoại); tự dò trong pg_constraint,
--    pg_attribute nên bảng thêm sau này tự được tính. Kèm số việc chưa hoàn thành đang chủ trì và số nhiệm vụ quý đang theo dõi ở quý đang thực
--    hiện. Quản trị hệ thống hoặc service_role.
-- 3. qt_xoa_tai_khoan(p_id, p_nguoi, p_ly_do): CHỈ service_role (Edge Function đã kiểm quyền quản trị hệ thống của người gọi bằng JWT của họ).
-- Test RLS: tk-0145.

-- ---- 1 ----
ALTER TABLE "public"."accounts" ADD COLUMN "da_xoa_luc" timestamp with time zone;
COMMENT ON COLUMN "public"."accounts"."da_xoa_luc" IS '0145: khác NULL = tài khoản đã xoá (gỡ khỏi danh sách, không đăng nhập được); dòng giữ lại để lịch sử nhiệm vụ còn tên';
ALTER TABLE "public"."accounts" ADD CONSTRAINT "accounts_da_xoa_check" CHECK ("da_xoa_luc" IS NULL OR coalesce("bi_khoa", false));
GRANT SELECT ("da_xoa_luc") ON "public"."accounts" TO "authenticated";

CREATE OR REPLACE VIEW "public"."accounts_public" WITH ("security_invoker" = true) AS
SELECT "id", "username", "full_name", "role_group", "position_title", "created_at", "manager_id", "department", "must_change_password",
       "is_chief", "is_system",
       ("quan_tri_kl" AND ("quan_tri_kl_het_han" IS NULL OR "quan_tri_kl_het_han" >= "public"."kl_hom_nay"())) AS "quan_tri_kl",
       "quan_tri_he_thong", "dien_thoai", "anh_url", "tuy_chon", "quan_tri_kl_het_han", "bi_khoa", "thu_ky_thuong_truc", "toan_quyen",
       "chi_xem",                               -- 0144
       ("da_xoa_luc" IS NOT NULL) AS "da_xoa"   -- 0145 (cuối view)
FROM "public"."accounts";

-- ---- 2 ----
CREATE FUNCTION "public"."qt_tai_khoan_tham_chieu"("p_id" uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE r record; v_n bigint; v_tong bigint := 0; v_ct jsonb := '{}'::jsonb; v_chu_tri bigint; v_quy bigint;
BEGIN
  IF "auth"."uid"() IS NOT NULL AND NOT "public"."me_quan_tri_he_thong"() THEN
    RAISE EXCEPTION 'Chỉ người có quyền quản trị hệ thống xem được dữ liệu tham chiếu của tài khoản.' USING ERRCODE = '42501';
  END IF;
  SELECT count(*) INTO v_chu_tri FROM "public"."nhiem_vu" n
  WHERE coalesce(n."owner_tai_khoan", n."nguoi_theo_doi") = "p_id" AND n."tien_do_ma" <> 'HOAN_THANH';
  SELECT count(*) INTO v_quy FROM "public"."nvq_nhiem_vu" q JOIN "public"."nvq_ky" k ON k."id" = q."ky_id"
  WHERE k."trang_thai" = 'THUC_HIEN' AND q."dieu_chinh" <> 'RUT' AND (q."chu_tri_theo_doi" = "p_id" OR q."phoi_hop_theo_doi" @> ARRAY["p_id"]);
  FOR r IN
    SELECT c."conrelid"::regclass::text AS bang, a."attname"::text AS cot
    FROM pg_constraint c JOIN pg_attribute a ON a."attrelid" = c."conrelid" AND a."attnum" = c."conkey"[1]
    WHERE c."contype" = 'f' AND c."confrelid" = 'public.accounts'::regclass AND cardinality(c."conkey") = 1 AND c."confdeltype" <> 'c'
    ORDER BY 1, 2
  LOOP
    EXECUTE format('SELECT count(*) FROM %s WHERE %I = $1', r.bang, r.cot) INTO v_n USING "p_id";
    IF v_n > 0 THEN
      v_tong := v_tong + v_n;
      v_ct := v_ct || jsonb_build_object(r.bang || '.' || r.cot, v_n);
    END IF;
  END LOOP;
  FOR r IN   -- cột mảng uuid[] (không có khoá ngoại): tài khoản nằm trong mảng cũng là dữ liệu đã phát sinh
    SELECT c."oid"::regclass::text AS bang, a."attname"::text AS cot
    FROM pg_attribute a JOIN pg_class c ON c."oid" = a."attrelid" JOIN pg_namespace n ON n."oid" = c."relnamespace"
    WHERE n."nspname" = 'public' AND c."relkind" IN ('r', 'p') AND a."atttypid" = 'uuid[]'::regtype AND a."attnum" > 0 AND NOT a."attisdropped"
    ORDER BY 1, 2
  LOOP
    EXECUTE format('SELECT count(*) FROM %s WHERE %I @> ARRAY[$1]', r.bang, r.cot) INTO v_n USING "p_id";
    IF v_n > 0 THEN
      v_tong := v_tong + v_n;
      v_ct := v_ct || jsonb_build_object(r.bang || '.' || r.cot, v_n);
    END IF;
  END LOOP;
  RETURN jsonb_build_object('co_du_lieu', v_tong > 0, 'so_tham_chieu', v_tong, 'viec_dang_chu_tri', v_chu_tri, 'viec_quy_dang_theo_doi', v_quy,
                            'chi_tiet', v_ct);
END;
$$;
REVOKE ALL ON FUNCTION "public"."qt_tai_khoan_tham_chieu"(uuid) FROM public, "anon";
GRANT EXECUTE ON FUNCTION "public"."qt_tai_khoan_tham_chieu"(uuid) TO "authenticated", "service_role";

-- ---- 3 ----
CREATE FUNCTION "public"."qt_xoa_tai_khoan"("p_id" uuid, "p_nguoi" uuid, "p_ly_do" text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v "public"."accounts"; v_tc jsonb; v_pt bigint; v_ten_moi text;
  v_ly_do text := nullif(btrim(coalesce("p_ly_do", '')), '');
BEGIN
  IF "auth"."uid"() IS NOT NULL THEN
    RAISE EXCEPTION 'Chỉ dịch vụ quản trị tài khoản gọi được hàm này.' USING ERRCODE = '42501';
  END IF;
  IF "p_nguoi" IS NULL OR NOT EXISTS (SELECT 1 FROM "public"."accounts" a WHERE a."id" = "p_nguoi" AND coalesce(a."quan_tri_he_thong", false)
                                      AND NOT coalesce(a."bi_khoa", false)) THEN
    RAISE EXCEPTION 'Người thao tác không có quyền quản trị hệ thống.' USING ERRCODE = '42501';
  END IF;
  IF v_ly_do IS NULL THEN
    RAISE EXCEPTION 'Phải ghi lý do xoá tài khoản.' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v FROM "public"."accounts" WHERE "id" = "p_id" FOR UPDATE;
  IF v."id" IS NULL THEN
    RAISE EXCEPTION 'Không tìm thấy tài khoản.' USING ERRCODE = '22023';
  END IF;
  IF v."da_xoa_luc" IS NOT NULL THEN
    RAISE EXCEPTION 'Tài khoản này đã xoá từ trước.' USING ERRCODE = '22023';
  END IF;
  IF "p_id" = "p_nguoi" THEN
    RAISE EXCEPTION 'Không tự xoá tài khoản của mình.' USING ERRCODE = '42501';
  END IF;
  IF v."is_system" THEN
    RAISE EXCEPTION 'Không xoá tài khoản hệ thống.' USING ERRCODE = '42501';
  END IF;
  IF coalesce(v."quan_tri_he_thong", false) OR coalesce(v."toan_quyen", false) THEN
    RAISE EXCEPTION 'Tài khoản đang giữ quyền quản trị hệ thống hoặc toàn quyền; thu quyền trước khi xoá.' USING ERRCODE = '42501';
  END IF;
  v_tc := "public"."qt_tai_khoan_tham_chieu"("p_id");
  IF (v_tc ->> 'viec_dang_chu_tri')::bigint > 0 THEN
    RAISE EXCEPTION 'Tài khoản còn % nhiệm vụ chưa hoàn thành đang chủ trì theo dõi; chuyển việc chủ trì cho cán bộ khác trước khi xoá.',
      v_tc ->> 'viec_dang_chu_tri' USING ERRCODE = '22023';
  END IF;
  IF (v_tc ->> 'viec_quy_dang_theo_doi')::bigint > 0 THEN
    RAISE EXCEPTION 'Tài khoản còn theo dõi % nhiệm vụ quý của quý đang thực hiện; phân công lại ở Quản lý danh mục quý trước khi xoá.',
      v_tc ->> 'viec_quy_dang_theo_doi' USING ERRCODE = '22023';
  END IF;
  SELECT count(*) INTO v_pt FROM "public"."phu_trach_phong" p
  WHERE p."lanh_dao_id" = "p_id" AND (p."den_ngay" IS NULL OR p."den_ngay" >= "public"."kl_hom_nay"());
  IF v_pt > 0 THEN
    RAISE EXCEPTION 'Tài khoản còn % phân công phụ trách phòng đang hiệu lực; kết thúc phân công trước khi xoá.', v_pt USING ERRCODE = '22023';
  END IF;

  IF NOT (v_tc ->> 'co_du_lieu')::boolean THEN   -- (a) xoá hẳn
    DELETE FROM "public"."accounts" WHERE "id" = "p_id";
    INSERT INTO "public"."nhat_ky_he_thong" ("nguoi", "hanh_dong", "doi_tuong", "chi_tiet")
    VALUES ("p_nguoi", 'xoa_tai_khoan', v."username", jsonb_build_object('kieu', 'xoa_han', 'full_name', v."full_name", 'ly_do', v_ly_do));
    RETURN jsonb_build_object('kieu', 'xoa_han', 'username', v."username", 'full_name', v."full_name");
  END IF;

  -- (b) gỡ khỏi danh sách, giữ dòng cho lịch sử
  v_ten_moi := left(v."username", 40) || '.xoa.' || left(replace("p_id"::text, '-', ''), 8);
  UPDATE "public"."accounts"
  SET "da_xoa_luc" = now(), "bi_khoa" = true, "username" = v_ten_moi, "thu_ky_thuong_truc" = false, "quan_tri_kl" = false, "is_chief" = false,
      "manager_id" = NULL
  WHERE "id" = "p_id";
  INSERT INTO "public"."nhat_ky_he_thong" ("nguoi", "hanh_dong", "doi_tuong", "chi_tiet")
  VALUES ("p_nguoi", 'xoa_tai_khoan', v."username", jsonb_build_object('kieu', 'go_khoi_danh_sach', 'full_name', v."full_name", 'username_moi', v_ten_moi,
          'so_tham_chieu', v_tc -> 'so_tham_chieu', 'ly_do', v_ly_do));
  RETURN jsonb_build_object('kieu', 'go_khoi_danh_sach', 'username', v."username", 'username_moi', v_ten_moi, 'full_name', v."full_name");
END;
$$;
REVOKE ALL ON FUNCTION "public"."qt_xoa_tai_khoan"(uuid, uuid, text) FROM public, "anon", "authenticated";
GRANT EXECUTE ON FUNCTION "public"."qt_xoa_tai_khoan"(uuid, uuid, text) TO "service_role";
