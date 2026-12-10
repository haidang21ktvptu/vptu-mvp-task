-- 0152 (v3.42 — bổ sung 0149, rà soát trước khi đưa lên staging 10/12/2026; CAU-HOI Z-9 điểm 5): BỎ HẠN thì không còn hạn ban đầu.
-- 0149 giữ hạn ban đầu cả khi hạn xử lý bị bỏ (han_xu_ly → trống). Hạn chỉ bị bỏ khi nhiệm vụ được đính chính sang loại không có hạn (định chính
-- được duyệt, bổ sung dữ liệu chuyển đổi, sửa thẳng trong cơ sở dữ liệu) hoặc văn bản của việc "Ký ban hành" mất ngày ban hành — điều chỉnh hạn
-- (dieu_chinh_han, chỉ đạo gia hạn) luôn có ngày mới nên không rơi vào đây. Giữ hạn cũ thì một nhiệm vụ hiện không có hạn (ví dụ đã đính chính
-- thành "Thường xuyên") vẫn bị xét "chậm" theo hạn đã được đính chính bỏ.
-- Nay: lần ghi làm hạn xử lý trống → han_goc, han_bo_sung trống (nhiệm vụ không có hạn ban đầu, không xét đúng hạn, chậm — như trước 0150 với việc
-- không có hạn). Sau đó có hạn lại thì hạn ấy là hạn ban đầu (nhánh "hạn đầu tiên của việc"). Giá trị do hàm bổ sung / SQL quản trị đặt tường minh
-- không đổi (nhánh v_tin). Các nhánh khác nguyên văn 0149.
-- Dữ liệu: việc hiện không có hạn mà 0149 đã dựng han_goc từ lịch sử → bỏ (tắt trigger người dùng như 0149: không ghi vết).
-- Kiểm thử: tests/rls/kl-0149-han-goc.test.mjs (ca 3).

CREATE OR REPLACE FUNCTION "public"."kl_nhiem_vu_han_goc"() RETURNS trigger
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
  NEW."han_bo_sung" := OLD."han_bo_sung";
  IF NEW."han_xu_ly" IS NULL THEN
    IF OLD."han_xu_ly" IS NOT NULL THEN NEW."han_goc" := NULL; END IF;   -- 0152: bỏ hạn → không còn hạn ban đầu
    NEW."han_bo_sung" := NULL;                                            -- không còn "hạn bổ sung"
  ELSIF NEW."han_xu_ly" IS DISTINCT FROM OLD."han_xu_ly" AND OLD."han_bo_sung" IS NULL THEN
    IF OLD."han_goc" IS NULL THEN
      NEW."han_goc" := NEW."han_xu_ly";   -- hạn đầu tiên của việc (giao chưa có hạn, điền sau ở Cập nhật; hoặc có hạn lại sau khi bị bỏ)
    ELSIF OLD."han_goc" = OLD."han_xu_ly" AND ("auth"."uid"() IS NULL OR nullif(current_setting('kl.dinh_chinh_id', true), '') IS NOT NULL
                                             OR NEW."loai_thoi_han_ma" = 'KY_BAN_HANH' OR OLD."tien_do_ma" = 'HOAN_THANH') THEN
      NEW."han_goc" := NEW."han_xu_ly";   -- đính chính, không phải điều chỉnh hạn (việc đã hoàn thành: chỉ tài khoản toàn quyền sửa hạn nhập sai — 0123)
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

ALTER TABLE "public"."nhiem_vu" DISABLE TRIGGER USER;
UPDATE "public"."nhiem_vu" SET "han_goc" = NULL WHERE "han_xu_ly" IS NULL AND "han_goc" IS NOT NULL;
ALTER TABLE "public"."nhiem_vu" ENABLE TRIGGER USER;
