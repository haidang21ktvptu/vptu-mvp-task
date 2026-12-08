-- 0144 (v3.38, chủ dự án duyệt 8/12/2026 — CAU-HOI X-2, SPEC TK-CX): tài khoản CHỈ XEM (cờ accounts.chi_xem, chọn khi tạo tài khoản).
-- Tài khoản chỉ xem ĐỌC toàn bộ nhiệm vụ (cùng lịch sử, chỉ đạo, minh chứng, cảnh báo, đính chính, văn bản — như cấu hình xem toàn bộ 0103, không
-- phụ thuộc cấu hình) và KHÔNG ghi được gì. Ngoại lệ thứ năm của quy tắc 7 (CLAUDE.md).
-- 1. Cột chi_xem + ràng buộc: chỉ vai A3, không kèm quản trị hệ thống / toàn quyền / thư ký Thường trực / quản trị nhiệm vụ / Chánh Văn phòng /
--    tài khoản hệ thống (muốn cấp các quyền đó phải tạo tài khoản khác). accounts_public thêm cột chi_xem (cuối view).
-- 2. me_chi_xem(); kl_xem_toan_bo() (bản 0124) thêm nhánh tài khoản chỉ xem ⇒ mọi policy SELECT đọc qua kl_xem_tat_ca() mở cho tài khoản chỉ xem
--    đang hoạt động; v_nhiem_vu.trong_pham_vi = false ở mọi việc (không việc nào thuộc phạm vi xử lý) ⇒ giao diện coi mọi việc là chỉ xem.
--    kl_tham_chieu_pham_vi (chuẩn đối chiếu của test kl-pq-tuong-duong-pham-vi, bản 0124): tài khoản chỉ xem → mọi dòng như thư ký.
-- 3. CHỐT GHI Ở CƠ SỞ DỮ LIỆU: trigger "aa_chan_ghi_chi_xem" (BEFORE INSERT / UPDATE / DELETE, mỗi câu lệnh) trên MỌI bảng của schema public —
--    người gọi (auth.uid()) là tài khoản chỉ xem thì từ chối (42501), kể cả khi lệnh ghi nằm trong hàm SECURITY DEFINER (giao_viec, nop_minh_chung,
--    gửi tin, phân hệ Nhiệm vụ quý…). Hai bảng không gắn: accounts (đặt mật khẩu lần đầu, hồ sơ, tuỳ chọn của CHÍNH người gọi — xoa_co_doi_mat_khau,
--    cap_nhat_ho_so, dat_tuy_chon chỉ sửa dòng của auth.uid(); bảng không cấp UPDATE trực tiếp cho vai A3) và nhat_ky_dang_nhap (ghi_nhan_dang_nhap).
--    Cron, Edge Function dùng service_role, hook đăng nhập không có auth.uid() ⇒ không bị ảnh hưởng.
--    Bảng thêm SAU migration này phải tự gắn trigger: kl_bang_thieu_chan_ghi() liệt kê bảng thiếu, test RLS tk-0144 bắt buộc rỗng.
-- 4. Tệp: ba policy RESTRICTIVE trên storage.objects — tài khoản chỉ xem không tải lên, không sửa, không xoá tệp ở mọi kho (đọc theo policy sẵn có).
-- 5. Tài khoản chỉ xem KHÔNG NHẬN NHIỆM VỤ: trigger "zz_khong_giao_chi_xem" trên nhiem_vu (chủ trì, người theo dõi, người được thay mặt) và
--    nvq_nhiem_vu (chủ trì, phối hợp theo dõi) — từ chối (22023) khi ghi tên một tài khoản chỉ xem, với mọi người gọi kể cả service_role. Tên "zz_"
--    để chạy SAU các trigger BEFORE khác của bảng (0128 ghi người theo dõi theo chủ trì) — kiểm giá trị cuối cùng.
-- Test RLS: tk-0144.

-- ---- 1. Cột, ràng buộc, view danh bạ ----
ALTER TABLE "public"."accounts" ADD COLUMN "chi_xem" boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN "public"."accounts"."chi_xem" IS '0144: tài khoản chỉ xem — đọc toàn bộ nhiệm vụ, không ghi được gì (trigger aa_chan_ghi_chi_xem trên mọi bảng public)';
ALTER TABLE "public"."accounts" ADD CONSTRAINT "accounts_chi_xem_check" CHECK (
  NOT "chi_xem" OR ("role_group" = 'A3' AND NOT coalesce("quan_tri_he_thong", false) AND NOT coalesce("toan_quyen", false)
                    AND NOT coalesce("thu_ky_thuong_truc", false) AND NOT coalesce("quan_tri_kl", false) AND NOT coalesce("is_chief", false)
                    AND NOT coalesce("is_system", false)));
GRANT SELECT ("chi_xem") ON "public"."accounts" TO "authenticated";   -- accounts_public là security_invoker: cột mới phải có grant cột (0041)

CREATE OR REPLACE VIEW "public"."accounts_public" WITH ("security_invoker" = true) AS
SELECT "id", "username", "full_name", "role_group", "position_title", "created_at", "manager_id", "department", "must_change_password",
       "is_chief", "is_system",
       ("quan_tri_kl" AND ("quan_tri_kl_het_han" IS NULL OR "quan_tri_kl_het_han" >= "public"."kl_hom_nay"())) AS "quan_tri_kl",
       "quan_tri_he_thong", "dien_thoai", "anh_url", "tuy_chon", "quan_tri_kl_het_han", "bi_khoa", "thu_ky_thuong_truc", "toan_quyen",
       "chi_xem"   -- 0144 (cuối view)
FROM "public"."accounts";

-- ---- 2. Đọc toàn bộ ----
CREATE FUNCTION "public"."me_chi_xem"() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce((SELECT "chi_xem" FROM "public"."accounts" WHERE "id" = "auth"."uid"()), false);
$$;
REVOKE ALL ON FUNCTION "public"."me_chi_xem"() FROM public, "anon";
GRANT EXECUTE ON FUNCTION "public"."me_chi_xem"() TO "authenticated";

-- (bản 0124 + tài khoản chỉ xem; kl_xem_tat_ca — 0103 — vẫn đòi tài khoản đang hoạt động, không phải tài khoản hệ thống)
CREATE OR REPLACE FUNCTION "public"."kl_xem_toan_bo"() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce((SELECT "gia_tri" = '2' FROM "public"."kl_cau_hinh" WHERE "khoa" = 'xem_toan_bo'), false) OR "public"."kl_la_thu_ky_tt"()
         OR "public"."me_chi_xem"();
$$;

-- (bản 0124 nguyên văn, chỉ đổi v_tk: thêm tài khoản chỉ xem — đọc mọi dòng của các bảng đọc theo kl_xem_tat_ca)
CREATE OR REPLACE FUNCTION "public"."kl_tham_chieu_pham_vi"("p_nguoi" uuid) RETURNS TABLE ("bang" text, "ids" text[])
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_tk boolean;
BEGIN
  IF "p_nguoi" IS NULL THEN RAISE EXCEPTION 'Thiếu tài khoản cần đối chiếu.' USING ERRCODE = '22023'; END IF;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', "p_nguoi", 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', "p_nguoi"::text, true);
  IF "auth"."uid"() IS DISTINCT FROM "p_nguoi" THEN RAISE EXCEPTION 'Không đặt được người cần đối chiếu (auth.uid() khác p_nguoi).' USING ERRCODE = '42501'; END IF;
  v_tk := "public"."kl_la_thu_ky_tt"() OR "public"."me_chi_xem"();   -- 0124: thư ký Thường trực đọc mọi nhiệm vụ; 0144: tài khoản chỉ xem
  RETURN QUERY
  WITH nv AS (
    SELECT n.* FROM "public"."nhiem_vu" n
    WHERE v_tk OR "public"."kl_pham_vi"(n."nguoi_theo_doi", n."nganh_ma", n."linh_vuc_ma", n."owner_tai_khoan", n."owner_don_vi_ma")
       OR n."tao_boi" = "auth"."uid"()   -- 0096: như kl_nhiem_vu_thay_duoc — người nhập xem lại việc mình nhập
       OR ("public"."me_thu_ky_tt"() AND ("public"."thu_ky_tt_thay"(n."id") OR "public"."kl_viec_a0_giao_cvp"(n)))
  ), goc AS (SELECT n."id" FROM "public"."nhiem_vu" n WHERE v_tk OR "public"."kl_thay_nhiem_vu"(n."id")),
  tk AS (SELECT n."id" FROM "public"."nhiem_vu" n WHERE v_tk OR ("public"."me_thu_ky_tt"() AND ("public"."thu_ky_tt_thay"(n."id") OR "public"."kl_viec_a0_giao_cvp"(n))))
  SELECT x.b, array_agg(x.i ORDER BY x.i) FROM (
  SELECT 'nhiem_vu', nv."id"::text FROM nv
  UNION ALL SELECT 'v_nhiem_vu', nv."id"::text FROM nv
  UNION ALL SELECT 'v_ngoai_le', nv."id"::text FROM nv CROSS JOIN LATERAL "public"."trang_thai"(nv, "public"."kl_hom_nay"()) t
    WHERE t."muc_canh_bao" IN ('DO', 'DO_DAC_BIET') OR (nv."bi_tu_choi" AND nv."tien_do_ma" <> 'HOAN_THANH')
  UNION ALL SELECT 'van_ban_giao_viec', v."id"::text FROM "public"."van_ban_giao_viec" v
    WHERE "public"."me_quan_tri_kl"() OR EXISTS (SELECT 1 FROM nv WHERE nv."van_ban_id" = v."id")
  UNION ALL SELECT 'lich_su', l."id"::text FROM "public"."lich_su" l WHERE l."nhiem_vu_id" IN (SELECT "id" FROM goc UNION SELECT "id" FROM tk)
  UNION ALL SELECT 'chi_dao', c."id"::text FROM "public"."chi_dao" c WHERE c."nhiem_vu_id" IN (SELECT "id" FROM goc UNION SELECT "id" FROM tk)
  UNION ALL SELECT 'minh_chung', m."id"::text FROM "public"."minh_chung" m WHERE m."nhiem_vu_id" IN (SELECT "id" FROM goc UNION SELECT "id" FROM tk)
  UNION ALL SELECT 'canh_bao', c."id"::text FROM "public"."canh_bao" c WHERE c."nhiem_vu_id" IN (SELECT "id" FROM goc)
  UNION ALL SELECT 'dinh_chinh', d."id"::text FROM "public"."dinh_chinh" d WHERE d."nhiem_vu_id" IN (SELECT "id" FROM goc)
  UNION ALL SELECT 'tu_choi', t."id"::text FROM "public"."tu_choi" t WHERE "public"."tu_choi_thay"(t."nguoi_de_nghi", t."cap_duyet")
    OR "public"."kl_duoc_duyet_thay"(t."nhiem_vu_id", t."cap_duyet")   -- 0083: thành viên nhóm được thay mặt trong phạm vi việc
  ) x(b, i) GROUP BY x.b;
END;
$$;

-- ---- 3. Chốt ghi: trigger trên mọi bảng public ----
CREATE FUNCTION "public"."kl_chan_ghi_chi_xem"() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF "auth"."uid"() IS NOT NULL AND "public"."me_chi_xem"() THEN
    RAISE EXCEPTION 'Tài khoản chỉ xem không thay đổi được dữ liệu.' USING ERRCODE = '42501';
  END IF;
  RETURN NULL;   -- trigger BEFORE mỗi câu lệnh: giá trị trả về không dùng
END;
$$;
REVOKE ALL ON FUNCTION "public"."kl_chan_ghi_chi_xem"() FROM public, "anon", "authenticated";

-- Gắn cho một bảng (dùng lại ở migration thêm bảng sau này): bỏ qua nếu đã gắn.
CREATE FUNCTION "public"."kl_gan_chan_ghi_chi_xem"("p_bang" regclass) RETURNS void
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE "tgrelid" = "p_bang" AND "tgname" = 'aa_chan_ghi_chi_xem') THEN
    EXECUTE format('CREATE TRIGGER "aa_chan_ghi_chi_xem" BEFORE INSERT OR UPDATE OR DELETE ON %s FOR EACH STATEMENT EXECUTE FUNCTION "public"."kl_chan_ghi_chi_xem"()', "p_bang");
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION "public"."kl_gan_chan_ghi_chi_xem"(regclass) FROM public, "anon", "authenticated";

-- Bảng public chưa gắn trigger (trừ hai bảng ngoại lệ) — test RLS tk-0144 bắt buộc rỗng; chỉ service_role gọi.
CREATE FUNCTION "public"."kl_bang_thieu_chan_ghi"() RETURNS text[]
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(array_agg(c."relname"::text ORDER BY c."relname"), '{}')
  FROM pg_class c JOIN pg_namespace n ON n."oid" = c."relnamespace"
  WHERE n."nspname" = 'public' AND c."relkind" IN ('r', 'p') AND c."relname" NOT IN ('accounts', 'nhat_ky_dang_nhap')
    AND NOT EXISTS (SELECT 1 FROM pg_trigger t WHERE t."tgrelid" = c."oid" AND t."tgname" = 'aa_chan_ghi_chi_xem' AND NOT t."tgisinternal");
$$;
REVOKE ALL ON FUNCTION "public"."kl_bang_thieu_chan_ghi"() FROM public, "anon", "authenticated";
GRANT EXECUTE ON FUNCTION "public"."kl_bang_thieu_chan_ghi"() TO "service_role";

DO $$
DECLARE t regclass;
BEGIN
  FOR t IN SELECT c."oid"::regclass FROM pg_class c JOIN pg_namespace n ON n."oid" = c."relnamespace"
           WHERE n."nspname" = 'public' AND c."relkind" IN ('r', 'p') AND c."relname" NOT IN ('accounts', 'nhat_ky_dang_nhap')
  LOOP
    PERFORM "public"."kl_gan_chan_ghi_chi_xem"(t);
  END LOOP;
END $$;

-- ---- 4. Tệp: tài khoản chỉ xem không tải lên, không sửa, không xoá (mọi kho) ----
CREATE POLICY "chi_xem_khong_tai_len" ON "storage"."objects" AS RESTRICTIVE FOR INSERT TO "authenticated"
  WITH CHECK (NOT (SELECT "public"."me_chi_xem"()));
CREATE POLICY "chi_xem_khong_sua_tep" ON "storage"."objects" AS RESTRICTIVE FOR UPDATE TO "authenticated"
  USING (NOT (SELECT "public"."me_chi_xem"()));
CREATE POLICY "chi_xem_khong_xoa_tep" ON "storage"."objects" AS RESTRICTIVE FOR DELETE TO "authenticated"
  USING (NOT (SELECT "public"."me_chi_xem"()));

-- ---- 5. Tài khoản chỉ xem không nhận nhiệm vụ ----
CREATE FUNCTION "public"."kl_khong_giao_chi_xem"() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM "public"."accounts" a WHERE a."chi_xem"
             AND a."id" IN (NEW."owner_tai_khoan", NEW."nguoi_theo_doi", NEW."giao_thay_mat_cho")) THEN
    RAISE EXCEPTION 'Tài khoản chỉ xem không nhận nhiệm vụ, không đứng tên giao việc. Chọn cán bộ khác.' USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION "public"."kl_khong_giao_chi_xem"() FROM public, "anon", "authenticated";
CREATE TRIGGER "zz_khong_giao_chi_xem" BEFORE INSERT OR UPDATE OF "owner_tai_khoan", "nguoi_theo_doi", "giao_thay_mat_cho" ON "public"."nhiem_vu"
  FOR EACH ROW EXECUTE FUNCTION "public"."kl_khong_giao_chi_xem"();

CREATE FUNCTION "public"."nvq_khong_giao_chi_xem"() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM "public"."accounts" a WHERE a."chi_xem"
             AND (a."id" = NEW."chu_tri_theo_doi" OR a."id" = ANY (NEW."phoi_hop_theo_doi"))) THEN
    RAISE EXCEPTION 'Tài khoản chỉ xem không theo dõi nhiệm vụ quý. Chọn cán bộ khác.' USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION "public"."nvq_khong_giao_chi_xem"() FROM public, "anon", "authenticated";
CREATE TRIGGER "zz_khong_giao_chi_xem" BEFORE INSERT OR UPDATE OF "chu_tri_theo_doi", "phoi_hop_theo_doi" ON "public"."nvq_nhiem_vu"
  FOR EACH ROW EXECUTE FUNCTION "public"."nvq_khong_giao_chi_xem"();
