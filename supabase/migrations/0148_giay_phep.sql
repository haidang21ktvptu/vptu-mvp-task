-- 0148 (v3.40, chủ dự án duyệt kế hoạch 9/12/2026 — docs/BO-CAI.md đợt 1, SPEC mục 12 GP-1…GP-7): GIẤY PHÉP của bộ cài bàn giao cho đơn vị khác.
-- Hệ thống gốc (hệ thống này) cấp mã kích hoạt cho từng đơn vị, theo dõi hạn dùng, khoá / mở bất cứ lúc nào, gia hạn, cho cài lại.
--   - Bộ cài của đơn vị gọi Edge Function công khai bo-cai-uy-quyen: kiểm mã trước khi cài, kích hoạt (gắn mã với MỘT lần cài — "mã cài đặt"),
--     hệ thống đã cài hỏi lại định kỳ bằng mã cài đặt (không gửi mã kích hoạt). Hàm đó gọi ba hàm gp_may_chu_* bằng quyền service_role.
--   - Quản trị hệ thống cấp / khoá / mở / gia hạn / đặt lại ở Quản trị › Giấy phép qua các hàm gp_* (lý do bắt buộc, ghi nhật ký hệ thống).
--   - Bảng chỉ quản trị hệ thống đọc; không ai ghi thẳng. Hệ thống đã cài ở đơn vị KHÔNG dùng bảng này (bảng rỗng, không ảnh hưởng).
-- Giấy phép có hiệu lực ⇔ không bị khoá và (không có hạn hoặc hạn ≥ hôm nay) — hàm gp_ly_do trả lý do khi KHÔNG hiệu lực.

-- ---- 1. Bảng ----
CREATE TABLE "public"."giay_phep" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "ma" text NOT NULL UNIQUE,                         -- mã kích hoạt trao cho đơn vị (HTQT-XXXXX-XXXXX-XXXXX-XXXXX)
  "ten_don_vi" text NOT NULL CHECK (char_length(btrim("ten_don_vi")) BETWEEN 3 AND 120),
  "ghi_chu" text NOT NULL DEFAULT '' CHECK (char_length("ghi_chu") <= 500),
  "het_han" date,                                    -- NULL = không thời hạn
  "bi_khoa" boolean NOT NULL DEFAULT false,
  "ly_do_khoa" text,
  "ma_cai_dat" uuid UNIQUE,                          -- gắn với một lần cài; NULL = chưa kích hoạt
  "kich_hoat_luc" timestamptz,
  "thong_tin_cai" jsonb NOT NULL DEFAULT '{}'::jsonb, -- tên đơn vị nhập khi cài, địa chỉ truy cập, phiên bản bộ cài
  "kiem_cuoi_luc" timestamptz,                       -- lần gần nhất hệ thống đã cài hỏi lại
  "so_lan_kiem" integer NOT NULL DEFAULT 0,
  "tao_boi" uuid REFERENCES "public"."accounts"("id") ON DELETE SET NULL,
  "tao_luc" timestamptz NOT NULL DEFAULT now(),
  "sua_luc" timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE "public"."giay_phep" IS '0148: giấy phép của bộ cài bàn giao cho đơn vị khác — chỉ quản trị hệ thống đọc, ghi qua hàm gp_*';
ALTER TABLE "public"."giay_phep" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "public"."giay_phep" FROM "anon", "authenticated";
GRANT SELECT ON TABLE "public"."giay_phep" TO "authenticated";
CREATE POLICY "giay_phep_select_quan_tri" ON "public"."giay_phep" FOR SELECT TO "authenticated" USING ((SELECT "public"."me_quan_tri_he_thong"()));
SELECT "public"."kl_gan_chan_ghi_chi_xem"('public.giay_phep'::regclass);

-- ---- 2. Hàm dùng chung ----
-- Kiểm người gọi là quản trị hệ thống, lấy và khoá dòng giấy phép; lý do bắt buộc.
CREATE FUNCTION "public"."gp_lay_de_sua"("p_id" uuid, "p_ly_do" text) RETURNS "public"."giay_phep"
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE g "public"."giay_phep";
BEGIN
  IF NOT "public"."me_quan_tri_he_thong"() THEN RAISE EXCEPTION 'Chỉ quản trị hệ thống quản lý giấy phép.' USING ERRCODE = '42501'; END IF;
  IF char_length(btrim(coalesce("p_ly_do", ''))) < 3 THEN RAISE EXCEPTION 'Phải ghi lý do (ít nhất 3 ký tự).' USING ERRCODE = '22023'; END IF;
  SELECT * INTO g FROM "public"."giay_phep" WHERE "id" = "p_id" FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không tìm thấy giấy phép.' USING ERRCODE = 'P0002'; END IF;
  RETURN g;
END $$;
REVOKE ALL ON FUNCTION "public"."gp_lay_de_sua"(uuid, text) FROM public, "anon", "authenticated";

-- ---- 3. Quản trị hệ thống: cấp, khoá, mở, gia hạn, đặt lại kích hoạt ----
CREATE FUNCTION "public"."gp_cap"("p_ten_don_vi" text, "p_het_han" date DEFAULT NULL, "p_ghi_chu" text DEFAULT '') RETURNS "public"."giay_phep"
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE g "public"."giay_phep"; v_ten text := btrim(coalesce("p_ten_don_vi", '')); v_hex text;
BEGIN
  IF NOT "public"."me_quan_tri_he_thong"() THEN RAISE EXCEPTION 'Chỉ quản trị hệ thống cấp giấy phép.' USING ERRCODE = '42501'; END IF;
  IF char_length(v_ten) < 3 OR char_length(v_ten) > 120 THEN RAISE EXCEPTION 'Tên đơn vị dài từ 3 đến 120 ký tự.' USING ERRCODE = '22023'; END IF;
  IF "p_het_han" IS NOT NULL AND "p_het_han" < "public"."kl_hom_nay"() THEN RAISE EXCEPTION 'Hạn dùng không được trước hôm nay.' USING ERRCODE = '22023'; END IF;
  v_hex := upper(replace(gen_random_uuid()::text, '-', ''));
  v_hex := substr(v_hex, 1, 12) || substr(v_hex, 18, 8);   -- 20 ký tự ngẫu nhiên (80 bit): bỏ hai vị trí cố định của UUID bản 4 (ký tự 13 và 17)
  INSERT INTO "public"."giay_phep" ("ma", "ten_don_vi", "het_han", "ghi_chu", "tao_boi")
  VALUES ('HTQT-' || substr(v_hex, 1, 5) || '-' || substr(v_hex, 6, 5) || '-' || substr(v_hex, 11, 5) || '-' || substr(v_hex, 16, 5),
          v_ten, "p_het_han", left(btrim(coalesce("p_ghi_chu", '')), 500), "auth"."uid"())
  RETURNING * INTO g;
  PERFORM "public"."nhat_ky_ghi"('giay_phep_cap', v_ten, jsonb_build_object('giay_phep_id', g."id", 'het_han', coalesce(g."het_han"::text, 'không thời hạn')));
  RETURN g;
END $$;

CREATE FUNCTION "public"."gp_khoa"("p_id" uuid, "p_ly_do" text) RETURNS "public"."giay_phep"
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE g "public"."giay_phep";
BEGIN
  g := "public"."gp_lay_de_sua"("p_id", "p_ly_do");
  UPDATE "public"."giay_phep" SET "bi_khoa" = true, "ly_do_khoa" = btrim("p_ly_do"), "sua_luc" = now() WHERE "id" = "p_id" RETURNING * INTO g;
  PERFORM "public"."nhat_ky_ghi"('giay_phep_khoa', g."ten_don_vi", jsonb_build_object('giay_phep_id', g."id", 'ly_do', btrim("p_ly_do")));
  RETURN g;
END $$;

CREATE FUNCTION "public"."gp_mo"("p_id" uuid, "p_ly_do" text) RETURNS "public"."giay_phep"
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE g "public"."giay_phep";
BEGIN
  g := "public"."gp_lay_de_sua"("p_id", "p_ly_do");
  UPDATE "public"."giay_phep" SET "bi_khoa" = false, "ly_do_khoa" = NULL, "sua_luc" = now() WHERE "id" = "p_id" RETURNING * INTO g;
  PERFORM "public"."nhat_ky_ghi"('giay_phep_mo', g."ten_don_vi", jsonb_build_object('giay_phep_id', g."id", 'ly_do', btrim("p_ly_do")));
  RETURN g;
END $$;

-- Hạn mới: một ngày không trước hôm nay, hoặc NULL = không thời hạn.
CREATE FUNCTION "public"."gp_gia_han"("p_id" uuid, "p_het_han" date, "p_ly_do" text) RETURNS "public"."giay_phep"
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE g "public"."giay_phep"; v_cu date;
BEGIN
  g := "public"."gp_lay_de_sua"("p_id", "p_ly_do");
  v_cu := g."het_han";
  IF "p_het_han" IS NOT NULL AND "p_het_han" < "public"."kl_hom_nay"() THEN RAISE EXCEPTION 'Hạn dùng mới không được trước hôm nay.' USING ERRCODE = '22023'; END IF;
  UPDATE "public"."giay_phep" SET "het_han" = "p_het_han", "sua_luc" = now() WHERE "id" = "p_id" RETURNING * INTO g;
  PERFORM "public"."nhat_ky_ghi"('giay_phep_gia_han', g."ten_don_vi",
                                 jsonb_build_object('giay_phep_id', g."id", 'het_han_cu', coalesce(v_cu::text, 'không thời hạn'),
                                                    'het_han_moi', coalesce("p_het_han"::text, 'không thời hạn'), 'ly_do', btrim("p_ly_do")));
  RETURN g;
END $$;

-- Gỡ gắn với lần cài cũ để đơn vị cài lại bằng chính mã này (hệ thống đã cài trước đó sẽ không còn được coi là có giấy phép).
CREATE FUNCTION "public"."gp_dat_lai"("p_id" uuid, "p_ly_do" text) RETURNS "public"."giay_phep"
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE g "public"."giay_phep";
BEGIN
  g := "public"."gp_lay_de_sua"("p_id", "p_ly_do");
  UPDATE "public"."giay_phep" SET "ma_cai_dat" = NULL, "kich_hoat_luc" = NULL, "kiem_cuoi_luc" = NULL, "so_lan_kiem" = 0, "sua_luc" = now()
  WHERE "id" = "p_id" RETURNING * INTO g;
  PERFORM "public"."nhat_ky_ghi"('giay_phep_dat_lai', g."ten_don_vi", jsonb_build_object('giay_phep_id', g."id", 'ly_do', btrim("p_ly_do")));
  RETURN g;
END $$;

REVOKE ALL ON FUNCTION "public"."gp_cap"(text, date, text) FROM public, "anon";
REVOKE ALL ON FUNCTION "public"."gp_khoa"(uuid, text) FROM public, "anon";
REVOKE ALL ON FUNCTION "public"."gp_mo"(uuid, text) FROM public, "anon";
REVOKE ALL ON FUNCTION "public"."gp_gia_han"(uuid, date, text) FROM public, "anon";
REVOKE ALL ON FUNCTION "public"."gp_dat_lai"(uuid, text) FROM public, "anon";
GRANT EXECUTE ON FUNCTION "public"."gp_cap"(text, date, text) TO "authenticated";
GRANT EXECUTE ON FUNCTION "public"."gp_khoa"(uuid, text) TO "authenticated";
GRANT EXECUTE ON FUNCTION "public"."gp_mo"(uuid, text) TO "authenticated";
GRANT EXECUTE ON FUNCTION "public"."gp_gia_han"(uuid, date, text) TO "authenticated";
GRANT EXECUTE ON FUNCTION "public"."gp_dat_lai"(uuid, text) TO "authenticated";

-- ---- 4. Hàm cho Edge Function bo-cai-uy-quyen (chỉ service_role gọi) ----
-- Lý do không hiệu lực: 'khong-thay' | 'khoa' | 'het-han'.
CREATE FUNCTION "public"."gp_ly_do"("g" "public"."giay_phep") RETURNS text
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT CASE WHEN (g)."id" IS NULL THEN 'khong-thay' WHEN (g)."bi_khoa" THEN 'khoa'
              WHEN (g)."het_han" IS NOT NULL AND (g)."het_han" < "public"."kl_hom_nay"() THEN 'het-han' END;
$$;
REVOKE ALL ON FUNCTION "public"."gp_ly_do"("public"."giay_phep") FROM public, "anon", "authenticated";

-- Bộ cài kiểm mã trước khi cài (chưa gắn gì).
CREATE FUNCTION "public"."gp_may_chu_kiem_ma"("p_ma" text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE g "public"."giay_phep"; v_ly_do text;
BEGIN
  SELECT * INTO g FROM "public"."giay_phep" WHERE "ma" = btrim(coalesce("p_ma", ''));
  v_ly_do := "public"."gp_ly_do"(g);
  IF v_ly_do IS NOT NULL THEN RETURN jsonb_build_object('hop_le', false, 'ly_do', v_ly_do); END IF;
  RETURN jsonb_build_object('hop_le', true, 'ten_don_vi', g."ten_don_vi", 'het_han', g."het_han", 'da_kich_hoat', g."ma_cai_dat" IS NOT NULL);
END $$;

-- Kích hoạt: gắn mã với một lần cài. Gọi lại với đúng mã cài đặt đã cấp (bộ cài chạy lại, hoặc báo địa chỉ sau khi cài xong) thì được
-- và thông tin cài được bổ sung; mã đã gắn với lần cài khác thì từ chối ('da-kich-hoat') cho tới khi quản trị bấm Đặt lại.
CREATE FUNCTION "public"."gp_may_chu_kich_hoat"("p_ma" text, "p_ma_cai_dat" uuid DEFAULT NULL, "p_thong_tin" jsonb DEFAULT '{}'::jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE g "public"."giay_phep"; v_ly_do text; v_moi boolean := false; v_tt jsonb := coalesce("p_thong_tin", '{}'::jsonb);
BEGIN
  SELECT * INTO g FROM "public"."giay_phep" WHERE "ma" = btrim(coalesce("p_ma", '')) FOR UPDATE;
  v_ly_do := "public"."gp_ly_do"(g);
  IF v_ly_do IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'ly_do', v_ly_do); END IF;
  IF jsonb_typeof(v_tt) <> 'object' OR pg_column_size(v_tt) > 4000 THEN v_tt := '{}'::jsonb; END IF;
  IF g."ma_cai_dat" IS NULL THEN
    v_moi := true;
    UPDATE "public"."giay_phep" SET "ma_cai_dat" = gen_random_uuid(), "kich_hoat_luc" = now(), "thong_tin_cai" = v_tt, "sua_luc" = now()
    WHERE "id" = g."id" RETURNING * INTO g;
  ELSIF "p_ma_cai_dat" IS NOT NULL AND g."ma_cai_dat" = "p_ma_cai_dat" THEN
    UPDATE "public"."giay_phep" SET "thong_tin_cai" = "thong_tin_cai" || v_tt, "sua_luc" = now() WHERE "id" = g."id" RETURNING * INTO g;
  ELSE
    RETURN jsonb_build_object('ok', false, 'ly_do', 'da-kich-hoat');
  END IF;
  IF v_moi THEN
    INSERT INTO "public"."nhat_ky_he_thong" ("nguoi", "hanh_dong", "doi_tuong", "chi_tiet")
    VALUES (NULL, 'giay_phep_kich_hoat', g."ten_don_vi", v_tt || jsonb_build_object('giay_phep_id', g."id"));   -- người = NULL: do bộ cài của đơn vị gọi
  END IF;
  RETURN jsonb_build_object('ok', true, 'ma_cai_dat', g."ma_cai_dat", 'ten_don_vi', g."ten_don_vi", 'het_han', g."het_han");
END $$;

-- Hệ thống đã cài hỏi lại định kỳ bằng mã cài đặt.
CREATE FUNCTION "public"."gp_may_chu_kiem_tra"("p_ma_cai_dat" uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE g "public"."giay_phep"; v_ly_do text;
BEGIN
  IF "p_ma_cai_dat" IS NOT NULL THEN
    UPDATE "public"."giay_phep" SET "kiem_cuoi_luc" = now(), "so_lan_kiem" = "so_lan_kiem" + 1 WHERE "ma_cai_dat" = "p_ma_cai_dat" RETURNING * INTO g;
  END IF;
  v_ly_do := "public"."gp_ly_do"(g);
  IF v_ly_do IS NOT NULL THEN RETURN jsonb_build_object('hieu_luc', false, 'ly_do', v_ly_do); END IF;
  RETURN jsonb_build_object('hieu_luc', true, 'het_han', g."het_han", 'ten_don_vi', g."ten_don_vi");
END $$;

REVOKE ALL ON FUNCTION "public"."gp_may_chu_kiem_ma"(text) FROM public, "anon", "authenticated";
REVOKE ALL ON FUNCTION "public"."gp_may_chu_kich_hoat"(text, uuid, jsonb) FROM public, "anon", "authenticated";
REVOKE ALL ON FUNCTION "public"."gp_may_chu_kiem_tra"(uuid) FROM public, "anon", "authenticated";
GRANT EXECUTE ON FUNCTION "public"."gp_may_chu_kiem_ma"(text) TO "service_role";
GRANT EXECUTE ON FUNCTION "public"."gp_may_chu_kich_hoat"(text, uuid, jsonb) TO "service_role";
GRANT EXECUTE ON FUNCTION "public"."gp_may_chu_kiem_tra"(uuid) TO "service_role";
