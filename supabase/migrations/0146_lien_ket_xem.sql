-- 0146 (v3.38, chủ dự án duyệt 8/12/2026 — CAU-HOI X-1, SPEC XEM-1…): LIÊN KẾT XEM — theo dõi nhiệm vụ không cần đăng nhập.
-- Quản trị hệ thống tạo liên kết có MÃ RIÊNG (…/Xem#k=<mã>); ai có liên kết thì mở trang Xem (số liệu tổng hợp, danh sách, chi tiết nhiệm vụ),
-- không cần tài khoản. Mục "Liên kết xem" của quy tắc 7 (CLAUDE.md), phương án chủ dự án chọn: "xem rút gọn".
-- Vì sao cần mã: địa chỉ trang và khoá anon là công khai (GitHub Pages, kho mã công khai) — mở quyền đọc cho anon thì bất kỳ ai trên Internet cũng
-- đọc được toàn bộ nhiệm vụ và không thu hồi được. Ở đây anon KHÔNG được cấp quyền trên bảng / view nào; chỉ gọi được MỘT hàm xem_cong_khai(mã),
-- hàm tự kiểm mã rồi trả đúng các cột dưới đây.
-- 1. Bảng lien_ket_xem: tên gợi nhớ, băm SHA-256 của mã (KHÔNG lưu mã gốc — mã chỉ hiện một lần lúc tạo), phạm vi, hạn dùng, người tạo, thu hồi,
--    lượt xem. RLS bật, không policy, không cấp quyền bảng: chỉ đọc / ghi qua hàm.
-- 2. Quản trị hệ thống: lien_ket_xem_tao(tên, phạm vi, hạn dùng) → { id, ma }; lien_ket_xem_thu_hoi(id, lý do); lien_ket_xem_ds(). Ghi
--    nhat_ky_he_thong (tao_lien_ket_xem / thu_hoi_lien_ket_xem).
-- 3. xem_cong_khai(p_ma) — anon và authenticated: mã sai / đã thu hồi / hết hạn → { hop_le: false } (không nói rõ lý do). Mã đúng → danh sách
--    nhiệm vụ GỐC (không việc con) với: mã, nội dung, loại và số ký hiệu văn bản, ngày ban hành, hội nghị, cơ quan trình, chủ trì theo dõi, đơn vị
--    chủ trì, lĩnh vực, hạn xử lý, trạng thái, số ngày quá hạn, ngày hoàn thành (bỏ ngày ước tính 0141), số lần gia hạn.
--    KHÔNG trả: ghi chú, vướng mắc, văn bản triển khai, minh chứng và tệp, chỉ đạo, lịch sử, người giao / người nhập, số điện thoại, id nội bộ.
--    Phạm vi 'TAT_CA' = mọi nhiệm vụ; 'KET_LUAN' = chỉ nhiệm vụ theo kết luận, thông báo, nghị quyết (KL_BTV, TB_THUONG_TRUC, KL_BCH, NQ_BCH, NQ_TW).
--    Mỗi lần mở cộng một lượt xem (các lần trong 10 phút tính một) — để quản trị thấy liên kết có đang được dùng.
-- Test RLS: xem-0146.

-- ---- 1 ----
CREATE TABLE "public"."lien_ket_xem" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "ten" text NOT NULL CONSTRAINT "lien_ket_xem_ten_check" CHECK (char_length(btrim("ten")) BETWEEN 1 AND 120),
  "ma_bam" bytea NOT NULL CONSTRAINT "lien_ket_xem_ma_bam_key" UNIQUE,
  "pham_vi" text NOT NULL DEFAULT 'TAT_CA' CONSTRAINT "lien_ket_xem_pham_vi_check" CHECK ("pham_vi" IN ('TAT_CA', 'KET_LUAN')),
  "het_han" date,
  "tao_boi" uuid NOT NULL REFERENCES "public"."accounts"("id"),
  "tao_luc" timestamp with time zone NOT NULL DEFAULT now(),
  "thu_hoi_luc" timestamp with time zone,
  "thu_hoi_boi" uuid REFERENCES "public"."accounts"("id"),
  "ly_do_thu_hoi" text,
  "xem_gan_nhat" timestamp with time zone,
  "so_luot_xem" integer NOT NULL DEFAULT 0
);
COMMENT ON TABLE "public"."lien_ket_xem" IS
  '0146: liên kết xem nhiệm vụ không cần đăng nhập (mã riêng, lưu băm SHA-256); chỉ đọc / ghi qua lien_ket_xem_* và xem_cong_khai';
ALTER TABLE "public"."lien_ket_xem" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "public"."lien_ket_xem" FROM "anon", "authenticated";
SELECT "public"."kl_gan_chan_ghi_chi_xem"('public.lien_ket_xem');   -- 0144: mọi bảng public gắn chốt ghi của tài khoản chỉ xem

-- ---- 2. Quản trị hệ thống ----
CREATE FUNCTION "public"."lien_ket_xem_tao"("p_ten" text, "p_pham_vi" text, "p_het_han" date) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_ten text := nullif(btrim(coalesce("p_ten", '')), '');
  v_pham_vi text := coalesce(nullif(btrim(coalesce("p_pham_vi", '')), ''), 'TAT_CA');
  v_ma text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');   -- 64 ký tự hex (244 bit ngẫu nhiên)
  v_id uuid;
BEGIN
  IF NOT "public"."me_quan_tri_he_thong"() THEN
    RAISE EXCEPTION 'Chỉ người có quyền quản trị hệ thống tạo được liên kết xem.' USING ERRCODE = '42501';
  END IF;
  IF v_ten IS NULL OR char_length(v_ten) > 120 THEN
    RAISE EXCEPTION 'Phải ghi tên gợi nhớ của liên kết (gửi cho ai, để làm gì), không quá 120 ký tự.' USING ERRCODE = '22023';
  END IF;
  IF v_pham_vi NOT IN ('TAT_CA', 'KET_LUAN') THEN
    RAISE EXCEPTION 'Phạm vi không hợp lệ.' USING ERRCODE = '22023';
  END IF;
  IF "p_het_han" IS NOT NULL AND "p_het_han" < "public"."kl_hom_nay"() THEN
    RAISE EXCEPTION 'Hạn dùng không được trước hôm nay.' USING ERRCODE = '22023';
  END IF;
  INSERT INTO "public"."lien_ket_xem" ("ten", "ma_bam", "pham_vi", "het_han", "tao_boi")
  VALUES (v_ten, sha256(convert_to(v_ma, 'UTF8')), v_pham_vi, "p_het_han", "auth"."uid"()) RETURNING "id" INTO v_id;
  INSERT INTO "public"."nhat_ky_he_thong" ("nguoi", "hanh_dong", "doi_tuong", "chi_tiet")
  VALUES ("auth"."uid"(), 'tao_lien_ket_xem', v_ten, jsonb_build_object('id', v_id, 'pham_vi', v_pham_vi, 'het_han', "p_het_han"));
  RETURN jsonb_build_object('id', v_id, 'ma', v_ma);
END;
$$;

CREATE FUNCTION "public"."lien_ket_xem_thu_hoi"("p_id" uuid, "p_ly_do" text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v "public"."lien_ket_xem"; v_ly_do text := nullif(btrim(coalesce("p_ly_do", '')), '');
BEGIN
  IF NOT "public"."me_quan_tri_he_thong"() THEN
    RAISE EXCEPTION 'Chỉ người có quyền quản trị hệ thống thu hồi được liên kết xem.' USING ERRCODE = '42501';
  END IF;
  IF v_ly_do IS NULL THEN
    RAISE EXCEPTION 'Phải ghi lý do thu hồi liên kết.' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v FROM "public"."lien_ket_xem" WHERE "id" = "p_id" FOR UPDATE;
  IF v."id" IS NULL THEN
    RAISE EXCEPTION 'Không tìm thấy liên kết.' USING ERRCODE = '22023';
  END IF;
  IF v."thu_hoi_luc" IS NOT NULL THEN
    RAISE EXCEPTION 'Liên kết này đã thu hồi từ trước.' USING ERRCODE = '22023';
  END IF;
  UPDATE "public"."lien_ket_xem" SET "thu_hoi_luc" = now(), "thu_hoi_boi" = "auth"."uid"(), "ly_do_thu_hoi" = v_ly_do WHERE "id" = "p_id";
  INSERT INTO "public"."nhat_ky_he_thong" ("nguoi", "hanh_dong", "doi_tuong", "chi_tiet")
  VALUES ("auth"."uid"(), 'thu_hoi_lien_ket_xem', v."ten", jsonb_build_object('id', "p_id", 'ly_do', v_ly_do));
END;
$$;

CREATE FUNCTION "public"."lien_ket_xem_ds"() RETURNS TABLE ("id" uuid, "ten" text, "pham_vi" text, "het_han" date, "tao_boi_ten" text,
  "tao_luc" timestamp with time zone, "thu_hoi_luc" timestamp with time zone, "ly_do_thu_hoi" text, "xem_gan_nhat" timestamp with time zone,
  "so_luot_xem" integer, "con_hieu_luc" boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT "public"."me_quan_tri_he_thong"() THEN
    RAISE EXCEPTION 'Chỉ người có quyền quản trị hệ thống xem được danh sách liên kết xem.' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT l."id", l."ten", l."pham_vi", l."het_han", a."full_name", l."tao_luc", l."thu_hoi_luc", l."ly_do_thu_hoi", l."xem_gan_nhat", l."so_luot_xem",
         (l."thu_hoi_luc" IS NULL AND (l."het_han" IS NULL OR l."het_han" >= "public"."kl_hom_nay"()))
  FROM "public"."lien_ket_xem" l LEFT JOIN "public"."accounts" a ON a."id" = l."tao_boi"
  ORDER BY l."tao_luc" DESC;
END;
$$;

REVOKE ALL ON FUNCTION "public"."lien_ket_xem_tao"(text, text, date), "public"."lien_ket_xem_thu_hoi"(uuid, text), "public"."lien_ket_xem_ds"()
  FROM public, "anon";
GRANT EXECUTE ON FUNCTION "public"."lien_ket_xem_tao"(text, text, date), "public"."lien_ket_xem_thu_hoi"(uuid, text), "public"."lien_ket_xem_ds"()
  TO "authenticated";

-- ---- 3. Trang Xem: hàm duy nhất anon gọi được ----
CREATE FUNCTION "public"."xem_cong_khai"("p_ma" text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v "public"."lien_ket_xem"; v_ds jsonb;
BEGIN
  IF "p_ma" IS NULL OR char_length("p_ma") NOT BETWEEN 32 AND 128 THEN
    RETURN jsonb_build_object('hop_le', false);
  END IF;
  SELECT * INTO v FROM "public"."lien_ket_xem" l
  WHERE l."ma_bam" = sha256(convert_to("p_ma", 'UTF8')) AND l."thu_hoi_luc" IS NULL
    AND (l."het_han" IS NULL OR l."het_han" >= "public"."kl_hom_nay"());
  IF v."id" IS NULL THEN
    RETURN jsonb_build_object('hop_le', false);
  END IF;
  -- Tài khoản chỉ xem (0144) đang đăng nhập trên cùng trình duyệt: không ghi lượt xem (chốt ghi của tài khoản chỉ xem chặn mọi lệnh ghi).
  IF NOT "public"."me_chi_xem"() THEN
    UPDATE "public"."lien_ket_xem" SET "so_luot_xem" = "so_luot_xem" + 1, "xem_gan_nhat" = now()
    WHERE "id" = v."id" AND ("xem_gan_nhat" IS NULL OR "xem_gan_nhat" < now() - interval '10 minutes');
  END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object(
      'ma', x."ma", 'noi_dung', x."noi_dung", 'loai', x."van_ban_loai", 'so_ky_hieu', x."so_ket_luan", 'ngay_ban_hanh', x."ngay_ban_hanh",
      'hoi_nghi', x."so_hoi_nghi", 'co_quan_trinh', x."co_quan_trinh_ten",
      'chu_tri', coalesce(x."owner_tai_khoan_ten", x."nguoi_theo_doi_ten"), 'don_vi', x."owner_don_vi_ten", 'linh_vuc', x."linh_vuc_ten",
      'han', x."han_xu_ly", 'trang_thai', x."trang_thai", 'so_ngay_qua', x."so_ngay_qua",
      'ngay_hoan_thanh', CASE WHEN x."ngay_hoan_thanh_bo_sung" IS NULL THEN x."ngay_hoan_thanh" END,
      'so_lan_gia_han', x."so_lan_gia_han")
    ORDER BY x."ngay_ban_hanh" DESC NULLS LAST, x."so_ket_luan", x."stt_van_ban" NULLS LAST, x."ma"), '[]'::jsonb)
  INTO v_ds
  FROM "public"."v_nhiem_vu" x
  WHERE x."nhiem_vu_cha" IS NULL
    AND (v."pham_vi" = 'TAT_CA' OR x."van_ban_loai" IN ('KL_BTV', 'TB_THUONG_TRUC', 'KL_BCH', 'NQ_BCH', 'NQ_TW'));
  RETURN jsonb_build_object('hop_le', true, 'ten', v."ten", 'pham_vi', v."pham_vi", 'het_han', v."het_han", 'luc', now(),
                            'hom_nay', "public"."kl_hom_nay"(), 'nhiem_vu', v_ds);
END;
$$;
REVOKE ALL ON FUNCTION "public"."xem_cong_khai"(text) FROM public;
GRANT EXECUTE ON FUNCTION "public"."xem_cong_khai"(text) TO "anon", "authenticated";
