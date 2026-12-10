-- 0149 (v3.42 — CAU-HOI Z-6, chủ dự án chốt 10/12/2026 09:07 và 09:48; "Hoàn thiện hết cả đề xuất" 11:05): HẠN BAN ĐẦU (hạn thực tế) của nhiệm vụ.
-- Khi xét nhiệm vụ đã hoàn thành đúng hạn hay chậm, hạn là hạn ghi lúc giao việc / ở tệp gốc: không tính hạn sau điều chỉnh (gia hạn) và không tính
-- hạn do quản trị hệ thống bổ sung cho việc không có hạn ở bản gốc (L-2: nhập tệp, ô hạn trống → 1 tháng kể từ ngày nhập; L-4: bổ sung dữ liệu chuyển
-- đổi ngày 21/10/2026). Trước 0149 hệ thống chỉ giữ hạn hiện tại (han_xu_ly) nên đúng hạn / trễ hạn tính theo hạn đã điều chỉnh.
-- 1. nhiem_vu.han_goc — hạn ban đầu (NULL = việc không có hạn ban đầu); nhiem_vu.han_bo_sung — QUAN_TRI | NHAP_TEP: hạn hiện tại do quản trị hệ
--    thống bổ sung / do quy tắc mặc định khi nhập tệp điền, bản gốc không có hạn (khi đó han_goc trống).
-- 2. Trigger by_nhiem_vu_han_goc (chạy sau b_nhiem_vu_truoc_ghi — hạn "Ký ban hành" đã tính): hạn đầu tiên của việc là hạn ban đầu; điều chỉnh hạn
--    (dieu_chinh_han, chỉ đạo gia hạn) không đổi hạn ban đầu; đính chính (định chính được duyệt, hạn "Ký ban hành" tính lại, sửa thẳng trong cơ sở dữ
--    liệu, tài khoản toàn quyền sửa hạn của việc đã hoàn thành) thì hạn ban đầu đổi theo khi việc chưa từng điều chỉnh hạn. Hai cột chỉ hàm bổ sung dữ liệu chuyển đổi / nhập tệp (biến phiên kl.han_goc,
--    migration 0151) và SQL quản trị (không có người gọi) đặt được — người dùng gửi giá trị thì bị bỏ qua.
-- 3. Lịch sử cập nhật không ghi hai cột này (đổi hạn đã ghi ở cột han_xu_ly; hàm bổ sung tự ghi dòng của mình).
-- 4. Dữ liệu cũ: dựng lại từ lịch sử cập nhật — tắt trigger người dùng như 0077 / 0087 / 0128 (không ghi vết, không kiểm lại quy tắc với dữ liệu cũ).
--    (a) hạn lúc tạo việc = giá trị cũ của lần đổi hạn đầu tiên (không tính định chính); chưa từng đổi → hạn hiện tại;
--    (b) lúc tạo chưa có hạn, hạn đầu tiên do "Bổ sung dữ liệu chuyển đổi" đặt (cùng thời điểm có dòng lịch sử bo_sung_chuyen_doi) → QUAN_TRI;
--        hạn đầu tiên do người dùng điền ở Cập nhật → là hạn ban đầu;
--    (c) việc do lô nhập tệp tạo, loại "Có hạn cụ thể", hạn lúc tạo đúng bằng ngày nhập + 1 tháng và dòng gốc của tệp không có ngày đó → NHAP_TEP.
--    Đối chiếu 10/12/2026 với tệp rà soát kết luận Ban Thường vụ chủ dự án đã nhận: quy tắc (b), (c) cho đúng 61 + 2 nhiệm vụ.
-- Kiểm thử: tests/rls/kl-0149-han-goc.test.mjs.

ALTER TABLE "public"."nhiem_vu"
  ADD COLUMN "han_goc" date,
  ADD COLUMN "han_bo_sung" text CHECK ("han_bo_sung" IN ('QUAN_TRI', 'NHAP_TEP')),
  ADD CONSTRAINT "nhiem_vu_han_goc_bo_sung_check" CHECK ("han_bo_sung" IS NULL OR "han_goc" IS NULL);
COMMENT ON COLUMN "public"."nhiem_vu"."han_goc" IS '0149: hạn ban đầu (hạn thực tế — ghi lúc giao việc / ở tệp gốc); căn cứ xét hoàn thành đúng hạn, chậm; NULL = không có hạn ban đầu';
COMMENT ON COLUMN "public"."nhiem_vu"."han_bo_sung" IS '0149: hạn hiện tại không có ở bản gốc — QUAN_TRI (quản trị hệ thống bổ sung) / NHAP_TEP (nhập tệp, ô hạn trống: 1 tháng kể từ ngày nhập)';

-- Chữ → ngày, không hợp lệ thì NULL (dữ liệu lịch sử, tệp bổ sung): một giá trị sai không làm dừng cả lượt.
CREATE FUNCTION "public"."kl_chu_thanh_ngay"("p" text) RETURNS date
LANGUAGE plpgsql STABLE SET search_path = public AS $$
BEGIN
  IF "p" IS NULL OR "p" !~ '^\d{4}-\d{2}-\d{2}$' THEN RETURN NULL; END IF;
  RETURN "p"::date;
EXCEPTION WHEN OTHERS THEN RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION "public"."kl_chu_thanh_ngay"(text) FROM public, "anon", "authenticated";

-- kl_nhiem_vu_lich_su (bản 0023 nguyên văn + hai cột 0149 trong danh sách không ghi)
CREATE OR REPLACE FUNCTION "public"."kl_nhiem_vu_lich_su"() RETURNS trigger
LANGUAGE "plpgsql" SECURITY DEFINER SET "search_path" = "public" AS $$
DECLARE v_dc uuid := nullif(current_setting('kl.dinh_chinh_id', true), '')::uuid; r record;
        bo text[] := ARRAY['cap_nhat_luc', 'cap_nhat_boi', 'dong_luc', 'thieu_minh_chung', 'created_at', 'han_goc', 'han_bo_sung'];
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO "public"."lich_su" ("nhiem_vu_id", "nguoi_sua", "cot", "gia_tri_moi", "nguon")
    VALUES (NEW."id", "auth"."uid"(), '*', NEW."ma", CASE WHEN NEW."nguon" = 'excel' THEN 'excel' ELSE 'app' END);
    RETURN NULL;
  END IF;
  FOR r IN SELECT n.key, o.value AS cu, n.value AS moi
           FROM jsonb_each_text(to_jsonb(NEW) - bo) n
           JOIN jsonb_each_text(to_jsonb(OLD) - bo) o ON o.key = n.key
           WHERE n.value IS DISTINCT FROM o.value LOOP
    INSERT INTO "public"."lich_su" ("nhiem_vu_id", "nguoi_sua", "cot", "gia_tri_cu", "gia_tri_moi", "nguon", "dinh_chinh_id")
    VALUES (NEW."id", "auth"."uid"(), r.key, r.cu, r.moi, CASE WHEN v_dc IS NULL THEN 'app' ELSE 'dinh_chinh' END, v_dc);
  END LOOP;
  RETURN NULL;
END;
$$;

CREATE FUNCTION "public"."kl_nhiem_vu_han_goc"() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_tin boolean := "auth"."uid"() IS NULL OR coalesce(current_setting('kl.han_goc', true), '') = '1';   -- SQL quản trị / hàm bổ sung, nhập tệp
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NOT v_tin THEN NEW."han_goc" := NULL; NEW."han_bo_sung" := NULL; END IF;
    IF NEW."han_bo_sung" IS NOT NULL THEN NEW."han_goc" := NULL;
    ELSIF NEW."han_goc" IS NULL THEN NEW."han_goc" := NEW."han_xu_ly"; END IF;
    RETURN NEW;
  END IF;
  IF v_tin AND (NEW."han_goc" IS DISTINCT FROM OLD."han_goc" OR NEW."han_bo_sung" IS DISTINCT FROM OLD."han_bo_sung") THEN   -- đặt tường minh
    IF NEW."han_bo_sung" IS NOT NULL THEN NEW."han_goc" := NULL; END IF;
    RETURN NEW;
  END IF;
  NEW."han_goc" := OLD."han_goc";
  NEW."han_bo_sung" := CASE WHEN NEW."han_xu_ly" IS NOT NULL THEN OLD."han_bo_sung" END;   -- bỏ hạn thì không còn "hạn bổ sung"
  IF NEW."han_xu_ly" IS NOT NULL AND NEW."han_xu_ly" IS DISTINCT FROM OLD."han_xu_ly" AND OLD."han_bo_sung" IS NULL THEN
    IF OLD."han_goc" IS NULL THEN
      NEW."han_goc" := NEW."han_xu_ly";   -- hạn đầu tiên của việc (giao chưa có hạn, điền sau ở Cập nhật)
    ELSIF OLD."han_goc" = OLD."han_xu_ly" AND ("auth"."uid"() IS NULL OR nullif(current_setting('kl.dinh_chinh_id', true), '') IS NOT NULL
                                             OR NEW."loai_thoi_han_ma" = 'KY_BAN_HANH' OR OLD."tien_do_ma" = 'HOAN_THANH') THEN
      NEW."han_goc" := NEW."han_xu_ly";   -- đính chính, không phải điều chỉnh hạn (việc đã hoàn thành: chỉ tài khoản toàn quyền sửa hạn nhập sai — 0123)
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION "public"."kl_nhiem_vu_han_goc"() FROM public, "anon", "authenticated";
CREATE TRIGGER "by_nhiem_vu_han_goc" BEFORE INSERT OR UPDATE ON "public"."nhiem_vu"
  FOR EACH ROW EXECUTE FUNCTION "public"."kl_nhiem_vu_han_goc"();

-- Dữ liệu cũ (mục 4 ở đầu tệp).
ALTER TABLE "public"."nhiem_vu" DISABLE TRIGGER USER;
WITH doi AS (
  SELECT DISTINCT ON (l."nhiem_vu_id") l."nhiem_vu_id", nullif(btrim(l."gia_tri_cu"), '') AS cu, nullif(btrim(l."gia_tri_moi"), '') AS moi,
         EXISTS (SELECT 1 FROM "public"."lich_su" b
                 WHERE b."nhiem_vu_id" = l."nhiem_vu_id" AND b."cot" = 'bo_sung_chuyen_doi' AND b."luc" = l."luc") AS bo_sung
  FROM "public"."lich_su" l
  WHERE l."cot" = 'han_xu_ly' AND l."nguon" <> 'dinh_chinh'
  ORDER BY l."nhiem_vu_id", l."luc", l."id"
), dau AS (
  SELECT n."id",
         CASE WHEN d."nhiem_vu_id" IS NULL THEN n."han_xu_ly"
              WHEN d.cu IS NOT NULL THEN coalesce("public"."kl_chu_thanh_ngay"(d.cu), n."han_xu_ly")
              WHEN d.bo_sung THEN NULL
              ELSE coalesce("public"."kl_chu_thanh_ngay"(d.moi), n."han_xu_ly") END AS han,
         coalesce(d.cu IS NULL AND d.bo_sung, false) AND n."han_xu_ly" IS NOT NULL AS quan_tri
  FROM "public"."nhiem_vu" n LEFT JOIN doi d ON d."nhiem_vu_id" = n."id"
), nhap AS (
  SELECT DISTINCT a."id"
  FROM dau a JOIN "public"."nhiem_vu" n ON n."id" = a."id" JOIN "public"."dong_nhap" dn ON dn."nhiem_vu_id" = a."id"
  WHERE a.han IS NOT NULL AND NOT a.quan_tri AND dn."ket_qua" IN ('GIAO', 'CHO_NGHIEM_THU')
    AND coalesce(nullif(dn."du_lieu" ->> 'loai_thoi_han_ma', ''), 'CO_HAN_CU_THE') = 'CO_HAN_CU_THE'
    AND dn."du_lieu" ->> 'han_xu_ly' = to_char(a.han, 'YYYY-MM-DD')
    AND a.han IN (((n."created_at" AT TIME ZONE 'Asia/Ho_Chi_Minh')::date + interval '1 month')::date,   -- ngày nhập; hoặc xem trước trước nửa đêm, ghi sau nửa đêm
                  ((n."created_at" AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - 1 + interval '1 month')::date)
    AND NOT EXISTS (SELECT 1 FROM jsonb_each_text(dn."du_lieu_goc") g
                    WHERE g.value LIKE '%' || to_char(a.han, 'DD/MM/YYYY') || '%' OR g.value LIKE '%' || to_char(a.han, 'FMDD/FMMM/YYYY') || '%'
                       OR g.value LIKE '%' || to_char(a.han, 'YYYY-MM-DD') || '%' OR btrim(g.value) = (a.han - date '1899-12-30')::text)
)
UPDATE "public"."nhiem_vu" n
SET "han_goc" = CASE WHEN a.quan_tri OR n."id" IN (SELECT x."id" FROM nhap x) THEN NULL ELSE a.han END,
    "han_bo_sung" = CASE WHEN a.quan_tri THEN 'QUAN_TRI' WHEN n."id" IN (SELECT x."id" FROM nhap x) THEN 'NHAP_TEP' END
FROM dau a
WHERE a."id" = n."id";
ALTER TABLE "public"."nhiem_vu" ENABLE TRIGGER USER;
