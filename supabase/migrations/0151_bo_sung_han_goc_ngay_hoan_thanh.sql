-- 0151 (v3.42 — CAU-HOI Z-6, Z-8): ghi HẠN BAN ĐẦU và NGÀY HOÀN THÀNH CỤ THỂ cho dữ liệu chuyển đổi; nhập tệp đánh dấu hạn tự điền.
-- 1. kl_bo_sung_chuyen_doi_lam (bản 0118 nguyên văn + các đoạn ghi "0151"; bo_sung_chuyen_doi gọi hàm này không đổi — vẫn CHỈ tài khoản toàn quyền,
--    xem trước rồi mới ghi, lý do bắt buộc). Mỗi dòng việc nhận thêm:
--      han_goc: 'năm-tháng-ngày' = hạn ban đầu theo tệp gốc; 'KHONG' = bản gốc không có hạn (hạn hiện tại là hạn bổ sung, dấu QUAN_TRI) — ghi cả
--        khi đã có giá trị (đính chính phân loại hạn);
--      ngay_hoan_thanh: ngày hoàn thành cụ thể (ngày văn bản kết quả) cho việc đã hoàn thành chưa ghi ngày hoặc chỉ có ngày do hệ thống bổ sung
--        (0141); ngày người dùng đã ghi thì giữ; việc đang làm thì bỏ qua.
--    Hạn (han_xu_ly) bổ sung cho việc chưa có hạn nay mang dấu QUAN_TRI: không phải hạn ban đầu (CAU-HOI L-4 "chỉ để đủ hồ sơ").
--    Diễn biến: ngày hoàn thành ghi qua trigger lịch sử (cũ → mới); hạn ban đầu ghi trong dòng "Bổ sung dữ liệu chuyển đổi" kèm lý do.
-- 2. Trigger aj_dong_nhap_han_tu_dien: dòng nhập tệp gửi han_tu_dien = true (ô hạn của tệp trống, bản xem trước điền 1 tháng kể từ ngày nhập — L-2)
--    và tạo việc ngay (GIAO / CHO_NGHIEM_THU) → việc mang dấu NHAP_TEP, không có hạn ban đầu. Dòng "Chờ hoàn thiện": người nhập xác nhận hạn ở
--    biểu mẫu Hoàn thiện nên là hạn người nhập đặt (không đánh dấu).
-- Kiểm thử: tests/rls/kl-0149-han-goc.test.mjs.

CREATE OR REPLACE FUNCTION "public"."kl_bo_sung_chuyen_doi_lam"("p" jsonb, "p_ly" text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  x jsonb; v "public"."nhiem_vu"; w "public"."nhiem_vu"; b "public"."van_ban_giao_viec"; v_tk "public"."accounts"; v_me uuid := "auth"."uid"();
  v_ds_viec jsonb := '[]'::jsonb; v_ds_vb jsonb := '[]'::jsonb; v_loi text; v_ma text; v_doi jsonb; v_giu text[]; v_bo text[]; v_ghi_de text[];
  v_s text; v_dv text; v_kq text; v_mc boolean; v_loai text; v_so int; v_n int; k text; v_so_doi int := 0; v_so_loi int := 0; v_han date; v_nht date; v_bh date;
BEGIN
  -- (a) Loại văn bản — trước các việc
  FOR x IN SELECT e FROM jsonb_array_elements(coalesce("p" -> 'van_ban', '[]'::jsonb)) e LOOP
    b := NULL; v_loi := NULL; v_so := 0; v_loai := upper(btrim(coalesce(CASE WHEN jsonb_typeof(x) = 'object' THEN x ->> 'loai' END, '')));
    BEGIN
      IF v_loai NOT IN ('KL_BTV', 'TB_THUONG_TRUC', 'NQ_TW', 'NQ_BCH', 'KL_BCH', 'CONG_VAN', 'KHAC') THEN
        RAISE EXCEPTION 'Loại văn bản "%" không hợp lệ.', x ->> 'loai' USING ERRCODE = '22023';
      END IF;
      SELECT count(*) INTO v_so FROM "public"."van_ban_giao_viec" g WHERE g."so_ket_luan" = btrim(x ->> 'so_ket_luan')
        AND g."ngay_ban_hanh" = (x ->> 'ngay_ban_hanh')::date AND (nullif(x ->> 'so_hoi_nghi', '') IS NULL OR g."so_hoi_nghi" = (x ->> 'so_hoi_nghi')::integer);
      IF v_so <> 1 THEN
        RAISE EXCEPTION '%', CASE WHEN v_so = 0 THEN format('Không có văn bản %s ngày %s trên hệ thống.', x ->> 'so_ket_luan', x ->> 'ngay_ban_hanh')
          ELSE format('Có %s văn bản %s ngày %s — ghi thêm số hội nghị.', v_so, x ->> 'so_ket_luan', x ->> 'ngay_ban_hanh') END USING ERRCODE = '22023';
      END IF;
      SELECT * INTO b FROM "public"."van_ban_giao_viec" g WHERE g."so_ket_luan" = btrim(x ->> 'so_ket_luan')
        AND g."ngay_ban_hanh" = (x ->> 'ngay_ban_hanh')::date AND (nullif(x ->> 'so_hoi_nghi', '') IS NULL OR g."so_hoi_nghi" = (x ->> 'so_hoi_nghi')::integer) FOR UPDATE;
      SELECT count(*) INTO v_so FROM "public"."nhiem_vu" n WHERE n."van_ban_id" = b."id";
      IF b."loai" <> v_loai AND v_loai IN ('KL_BTV', 'TB_THUONG_TRUC') THEN   -- quy tắc việc của kết luận / thông báo (giao_viec, kl_thay_doi_giao, trigger 0116)
        SELECT count(*) INTO v_n FROM "public"."nhiem_vu" n WHERE n."van_ban_id" = b."id"
          AND (n."nganh_ma" = 'KHONG_THUOC' OR (n."theo_1400" AND (n."nganh_ma" IS NULL OR n."linh_vuc_ma" IS NULL)));
        IF v_n > 0 THEN
          RAISE EXCEPTION 'Văn bản có % việc chưa có ngành, lĩnh vực cụ thể — kết luận / thông báo phải có; bổ sung trước khi đổi loại.', v_n USING ERRCODE = '22023';
        END IF;
      END IF;
      IF b."loai" <> v_loai THEN
        UPDATE "public"."van_ban_giao_viec" SET "loai" = v_loai WHERE "id" = b."id";   -- CHECK của bảng: Kết luận BTV phải có số hội nghị
        INSERT INTO "public"."lich_su" ("nhiem_vu_id", "nguoi_sua", "cot", "gia_tri_cu", "gia_tri_moi", "nguon")
        SELECT n."id", v_me, 'bo_sung_chuyen_doi', 'Loại văn bản: ' || "public"."kl_ten_loai_van_ban"(b."loai"),
               format('Loại văn bản: %s — bổ sung dữ liệu chuyển đổi, lý do: %s', "public"."kl_ten_loai_van_ban"(v_loai), "p_ly"), 'excel'
        FROM "public"."nhiem_vu" n WHERE n."van_ban_id" = b."id";
      END IF;
    EXCEPTION WHEN OTHERS THEN v_loi := SQLERRM;
    END;
    v_ds_vb := v_ds_vb || jsonb_build_array(jsonb_build_object('so_ket_luan', x ->> 'so_ket_luan', 'ngay_ban_hanh', x ->> 'ngay_ban_hanh',
      'ket_qua', CASE WHEN v_loi IS NOT NULL THEN 'LOI' WHEN b."loai" <> v_loai THEN 'DOI' ELSE 'GIU' END, 'loi', v_loi,
      'cu', b."loai", 'moi', CASE WHEN v_loi IS NULL THEN v_loai END, 'so_viec', CASE WHEN v_loi IS NULL THEN v_so END));
  END LOOP;
  -- (b) Từng việc
  FOR x IN SELECT e FROM jsonb_array_elements(coalesce("p" -> 'viec', '[]'::jsonb)) e LOOP
    v := NULL; w := NULL; v_loi := NULL; v_doi := '{}'::jsonb; v_giu := '{}'; v_bo := '{}'; v_mc := false; v_kq := NULL;
    v_ma := upper(btrim(coalesce(CASE WHEN jsonb_typeof(x) = 'object' THEN x ->> 'ma' END, '')));
    BEGIN
      IF v_ma = '' THEN RAISE EXCEPTION 'Dòng không có mã nhiệm vụ.' USING ERRCODE = '22023'; END IF;
      SELECT * INTO v FROM "public"."nhiem_vu" n WHERE upper(n."ma") = v_ma FOR UPDATE;
      IF v."id" IS NULL THEN RAISE EXCEPTION 'Không có nhiệm vụ % trên hệ thống.', v_ma USING ERRCODE = '22023'; END IF;
      v_ghi_de := ARRAY(SELECT jsonb_array_elements_text(CASE WHEN jsonb_typeof(x -> 'ghi_de') = 'array' THEN x -> 'ghi_de' ELSE '[]'::jsonb END));
      -- Cơ quan trình (danh mục)
      v_s := nullif(btrim(coalesce(x ->> 'co_quan_trinh', '')), '');
      IF v_s IS NOT NULL THEN
        IF NOT "public"."kl_co_quan_trinh_hop_le"(v_s) THEN
          RAISE EXCEPTION 'Cơ quan trình "%" không có trong danh mục (đơn vị ngoài Văn phòng hoặc Văn phòng Tỉnh ủy).', v_s USING ERRCODE = '22023';
        END IF;
        IF v."co_quan_trinh" IS NULL THEN v_doi := v_doi || jsonb_build_object('co_quan_trinh', v_s);
        ELSIF v."co_quan_trinh" <> v_s THEN v_giu := v_giu || 'co_quan_trinh'::text; END IF;
      END IF;
      -- Ô chữ
      FOREACH k IN ARRAY ARRAY['linh_vuc_chi_tiet', 'van_ban_trien_khai', 'ghi_chu'] LOOP
        v_s := left(nullif(btrim(coalesce(x ->> k, '')), ''), 1000);
        CONTINUE WHEN v_s IS NULL;
        IF nullif(btrim(coalesce(to_jsonb(v) ->> k, '')), '') IS NULL THEN v_doi := v_doi || jsonb_build_object(k, v_s);
        ELSIF btrim(to_jsonb(v) ->> k) <> v_s THEN v_giu := v_giu || k; END IF;
      END LOOP;
      -- Hạn: chỉ khi trống ("Ký ban hành": trigger tính lại theo ngày ban hành — bản xem trước hiện đúng ngày sẽ ghi)
      v_s := nullif(btrim(coalesce(x ->> 'han_xu_ly', '')), '');
      IF v_s IS NOT NULL THEN
        v_han := NULL;
        IF v_s ~ '^\d{4}-\d{2}-\d{2}$' THEN BEGIN v_han := v_s::date; EXCEPTION WHEN OTHERS THEN v_han := NULL; END; END IF;
        IF v_han IS NULL THEN RAISE EXCEPTION 'Hạn "%" không phải ngày hợp lệ (năm-tháng-ngày).', v_s USING ERRCODE = '22023'; END IF;
        IF v."han_xu_ly" IS NULL THEN v_doi := v_doi || jsonb_build_object('han_xu_ly', v_han);
        ELSIF v."han_xu_ly" <> v_han THEN v_giu := v_giu || 'han_xu_ly'::text; END IF;
      END IF;
      -- 0151 — Hạn ban đầu (0149, CAU-HOI Z-6): ngày = hạn ghi ở tệp gốc / lúc giao; chữ KHONG = bản gốc không có hạn (hạn hiện tại là hạn bổ sung).
      -- Khác các ô trên: ghi cả khi ô đã có giá trị — đây là đính chính phân loại hạn của tài khoản toàn quyền, có lý do.
      v_s := upper(nullif(btrim(coalesce(x ->> 'han_goc', '')), ''));
      IF v_s = 'KHONG' THEN
        IF v."han_goc" IS NOT NULL OR (v."han_bo_sung" IS NULL AND (v."han_xu_ly" IS NOT NULL OR v_doi ? 'han_xu_ly')) THEN
          v_doi := v_doi || jsonb_build_object('han_goc', NULL);
        END IF;
      ELSIF v_s IS NOT NULL THEN
        v_han := "public"."kl_chu_thanh_ngay"(v_s);
        IF v_han IS NULL THEN
          RAISE EXCEPTION 'Hạn ban đầu "%" phải là ngày hợp lệ (năm-tháng-ngày) hoặc chữ KHONG.', x ->> 'han_goc' USING ERRCODE = '22023';
        END IF;
        SELECT g."ngay_ban_hanh" INTO v_bh FROM "public"."van_ban_giao_viec" g WHERE g."id" = v."van_ban_id";
        IF v_han < v_bh THEN RAISE EXCEPTION 'Hạn ban đầu không được trước ngày ban hành (%).', to_char(v_bh, 'DD/MM/YYYY') USING ERRCODE = '22023'; END IF;
        IF v."han_goc" IS DISTINCT FROM v_han THEN v_doi := v_doi || jsonb_build_object('han_goc', v_han); END IF;
      END IF;
      -- 0151 — Ngày hoàn thành cụ thể (ngày văn bản kết quả ghi ở tệp gốc): chỉ việc đã hoàn thành chưa ghi ngày hoặc ngày do hệ thống bổ sung (0141);
      -- ngày người dùng đã ghi thì giữ. Trigger của bảng kiểm ngày (từ ngày ban hành tới hôm nay); dấu "ngày bổ sung" được bỏ.
      v_s := nullif(btrim(coalesce(x ->> 'ngay_hoan_thanh', '')), '');
      IF v_s IS NOT NULL THEN
        v_nht := "public"."kl_chu_thanh_ngay"(v_s);
        IF v_nht IS NULL THEN RAISE EXCEPTION 'Ngày hoàn thành "%" không phải ngày hợp lệ (năm-tháng-ngày).', v_s USING ERRCODE = '22023'; END IF;
        IF v."tien_do_ma" <> 'HOAN_THANH' THEN v_bo := v_bo || 'ngay_hoan_thanh'::text;   -- việc đang làm: hoàn thành theo minh chứng của chủ trì
        ELSIF v."ngay_hoan_thanh" IS NULL OR v."ngay_hoan_thanh_bo_sung" IS NOT NULL THEN v_doi := v_doi || jsonb_build_object('ngay_hoan_thanh', v_nht);
        ELSIF v."ngay_hoan_thanh" <> v_nht THEN v_giu := v_giu || 'ngay_hoan_thanh'::text; END IF;
      END IF;
      -- Chủ trì, người theo dõi: chỉ khi ghi_de. Chủ trì là đơn vị (Văn phòng Tỉnh ủy / một phòng — cột "Chủ trì theo dõi" ghi "VPTU"): owner_tai_khoan
      -- để trống + owner_don_vi_ma.
      IF 'owner_tai_khoan' = ANY (v_ghi_de) AND nullif(x ->> 'owner_tai_khoan', '') IS NULL THEN
        v_dv := nullif(btrim(coalesce(x ->> 'owner_don_vi_ma', '')), '');
        IF v_dv IS NULL OR NOT EXISTS (SELECT 1 FROM "public"."dm_don_vi" d WHERE d."ma" = v_dv AND d."trong_van_phong") THEN
          RAISE EXCEPTION 'Chủ trì không là cán bộ thì phải là Văn phòng Tỉnh ủy hoặc một phòng của Văn phòng.' USING ERRCODE = '22023';
        END IF;
        IF v."owner_tai_khoan" IS NOT NULL OR v_dv IS DISTINCT FROM v."owner_don_vi_ma" THEN
          v_doi := v_doi || jsonb_build_object('owner_tai_khoan', NULL, 'owner_don_vi_ma', v_dv);
        END IF;
      ELSIF 'owner_tai_khoan' = ANY (v_ghi_de) THEN
        SELECT * INTO v_tk FROM "public"."accounts" a WHERE a."id" = nullif(x ->> 'owner_tai_khoan', '')::uuid;
        IF v_tk."id" IS NULL OR v_tk."is_system" OR v_tk."role_group" NOT IN ('A1', 'A2', 'A3') THEN
          RAISE EXCEPTION 'Người chủ trì phải là một cán bộ Văn phòng.' USING ERRCODE = '22023';
        END IF;
        v_dv := coalesce((SELECT d."ma" FROM "public"."dm_don_vi" d WHERE d."trong_van_phong" AND d."phong" = v_tk."department" ORDER BY d."thu_tu" LIMIT 1),
                         CASE WHEN v_tk."role_group" = 'A1' THEN 'VAN_PHONG_TINH_UY' END);
        IF v_dv IS NULL THEN RAISE EXCEPTION 'Chưa có đơn vị của phòng % trong danh mục.', v_tk."department" USING ERRCODE = '22023'; END IF;
        IF v_tk."id" IS DISTINCT FROM v."owner_tai_khoan" OR v_dv IS DISTINCT FROM v."owner_don_vi_ma" THEN
          v_doi := v_doi || jsonb_build_object('owner_tai_khoan', v_tk."id", 'owner_don_vi_ma', v_dv);
        END IF;
      END IF;
      IF 'nguoi_theo_doi' = ANY (v_ghi_de) THEN
        SELECT * INTO v_tk FROM "public"."accounts" a WHERE a."id" = nullif(x ->> 'nguoi_theo_doi', '')::uuid;
        IF v_tk."id" IS NULL OR v_tk."is_system" OR v_tk."role_group" NOT IN ('A1', 'A2', 'A3') THEN
          RAISE EXCEPTION 'Người theo dõi phải là một cán bộ Văn phòng.' USING ERRCODE = '22023';
        END IF;
        IF v_tk."id" IS DISTINCT FROM v."nguoi_theo_doi" THEN v_doi := v_doi || jsonb_build_object('nguoi_theo_doi', v_tk."id"); END IF;
      END IF;
      -- Kết quả → minh chứng chữ: việc đã hoàn thành, chưa có minh chứng còn hiệu lực
      v_kq := left(nullif(btrim(coalesce(x ->> 'ket_qua', '')), ''), 2000);
      IF v_kq IS NOT NULL THEN
        IF v."tien_do_ma" <> 'HOAN_THANH' THEN v_bo := v_bo || 'ket_qua'::text;   -- việc đang làm: kết quả do chủ trì nộp minh chứng
        ELSIF EXISTS (SELECT 1 FROM "public"."minh_chung" m WHERE m."nhiem_vu_id" = v."id" AND m."hop_le" IS DISTINCT FROM false) THEN v_giu := v_giu || 'ket_qua'::text;
        ELSE v_mc := true; END IF;
      END IF;
      -- Ghi: tiến độ, ngày hoàn thành, người / giờ cập nhật cuối giữ nguyên; không gửi tin
      IF v_doi <> '{}'::jsonb OR v_mc THEN
        PERFORM set_config('kl.ghi_qua_ham', '1', true); PERFORM set_config('kl.minh_chung_tinh_lai', '1', true);
        PERFORM set_config('kl.han_goc', '1', true);   -- 0151: hai cột hạn ban đầu chỉ hàm này / nhập tệp đặt được (trigger 0149)
        IF v_doi ? 'ngay_hoan_thanh' THEN PERFORM set_config('kl.bo_sung_nht', '1', true); END IF;   -- bỏ dấu "ngày bổ sung" cả khi ngày trùng ngày ước tính
        UPDATE "public"."nhiem_vu" n SET
          "co_quan_trinh" = CASE WHEN v_doi ? 'co_quan_trinh' THEN v_doi ->> 'co_quan_trinh' ELSE n."co_quan_trinh" END,
          "linh_vuc_chi_tiet" = CASE WHEN v_doi ? 'linh_vuc_chi_tiet' THEN v_doi ->> 'linh_vuc_chi_tiet' ELSE n."linh_vuc_chi_tiet" END,
          "van_ban_trien_khai" = CASE WHEN v_doi ? 'van_ban_trien_khai' THEN v_doi ->> 'van_ban_trien_khai' ELSE n."van_ban_trien_khai" END,
          "ghi_chu" = CASE WHEN v_doi ? 'ghi_chu' THEN v_doi ->> 'ghi_chu' ELSE n."ghi_chu" END,
          "han_xu_ly" = CASE WHEN v_doi ? 'han_xu_ly' THEN (v_doi ->> 'han_xu_ly')::date ELSE n."han_xu_ly" END,
          -- 0151: hạn bổ sung cho việc chưa có hạn → dấu QUAN_TRI (không phải hạn ban đầu); hạn ban đầu ghi tường minh; ngày hoàn thành cụ thể
          "han_goc" = CASE WHEN v_doi ? 'han_goc' THEN (v_doi ->> 'han_goc')::date ELSE n."han_goc" END,
          "han_bo_sung" = CASE WHEN v_doi ? 'han_goc' THEN CASE WHEN v_doi ->> 'han_goc' IS NULL AND (n."han_xu_ly" IS NOT NULL OR v_doi ? 'han_xu_ly') THEN 'QUAN_TRI' END
                               WHEN v_doi ? 'han_xu_ly' AND n."han_goc" IS NULL THEN 'QUAN_TRI' ELSE n."han_bo_sung" END,
          "ngay_hoan_thanh" = CASE WHEN v_doi ? 'ngay_hoan_thanh' THEN (v_doi ->> 'ngay_hoan_thanh')::date ELSE n."ngay_hoan_thanh" END,
          "ngay_hoan_thanh_bo_sung" = CASE WHEN v_doi ? 'ngay_hoan_thanh' THEN NULL ELSE n."ngay_hoan_thanh_bo_sung" END,
          "owner_tai_khoan" = CASE WHEN v_doi ? 'owner_tai_khoan' THEN (v_doi ->> 'owner_tai_khoan')::uuid ELSE n."owner_tai_khoan" END,
          "owner_don_vi_ma" = CASE WHEN v_doi ? 'owner_don_vi_ma' THEN v_doi ->> 'owner_don_vi_ma' ELSE n."owner_don_vi_ma" END,
          "nguoi_theo_doi" = CASE WHEN v_doi ? 'nguoi_theo_doi' THEN (v_doi ->> 'nguoi_theo_doi')::uuid ELSE n."nguoi_theo_doi" END
        WHERE n."id" = v."id";
        IF v_mc THEN
          INSERT INTO "public"."minh_chung" ("nhiem_vu_id", "loai", "noi_dung_chu", "nop_boi") VALUES (v."id", 'chu_cu', v_kq, v_me);
          UPDATE "public"."nhiem_vu" SET "thieu_minh_chung" = "thieu_minh_chung" WHERE "id" = v."id";   -- tính lại cờ thiếu minh chứng (như kl_nhap_da_xong)
        END IF;
        PERFORM set_config('kl.minh_chung_tinh_lai', '', true); PERFORM set_config('kl.ghi_qua_ham', '', true);
        PERFORM set_config('kl.han_goc', '', true); PERFORM set_config('kl.bo_sung_nht', '', true);
        SELECT * INTO w FROM "public"."nhiem_vu" WHERE "id" = v."id";
        INSERT INTO "public"."lich_su" ("nhiem_vu_id", "nguoi_sua", "cot", "gia_tri_moi", "nguon")
        VALUES (v."id", v_me, 'bo_sung_chuyen_doi', format('Bổ sung %s — lý do: %s', concat_ws(', ',
          (SELECT string_agg(CASE c WHEN 'co_quan_trinh' THEN 'cơ quan trình' WHEN 'linh_vuc_chi_tiet' THEN 'lĩnh vực chi tiết' WHEN 'van_ban_trien_khai' THEN 'văn bản triển khai'
             WHEN 'ghi_chu' THEN 'ghi chú' WHEN 'han_xu_ly' THEN 'hạn xử lý' WHEN 'owner_tai_khoan' THEN 'người chủ trì' WHEN 'nguoi_theo_doi' THEN 'người theo dõi'
             WHEN 'ngay_hoan_thanh' THEN 'ngày hoàn thành' END, ', ')
           FROM jsonb_object_keys(v_doi) c WHERE c NOT IN ('owner_don_vi_ma', 'han_goc')),
          CASE WHEN v_doi ? 'han_goc' THEN 'hạn ban đầu (' || coalesce(to_char((v_doi ->> 'han_goc')::date, 'DD/MM/YYYY'), 'không có ở bản gốc') || ')' END,
          CASE WHEN v_mc THEN 'kết quả (minh chứng chữ)' END), "p_ly"), 'excel');
      END IF;
    EXCEPTION WHEN OTHERS THEN
      v_loi := SQLERRM; PERFORM set_config('kl.minh_chung_tinh_lai', '', true); PERFORM set_config('kl.ghi_qua_ham', '', true);
      PERFORM set_config('kl.han_goc', '', true); PERFORM set_config('kl.bo_sung_nht', '', true);
    END;
    IF v_loi IS NOT NULL THEN v_so_loi := v_so_loi + 1; ELSIF v_doi <> '{}'::jsonb OR v_mc THEN v_so_doi := v_so_doi + 1; END IF;
    v_ds_viec := v_ds_viec || jsonb_build_array(jsonb_build_object('ma', coalesce(v."ma", nullif(v_ma, '')),
      'ket_qua', CASE WHEN v_loi IS NOT NULL THEN 'LOI' WHEN v_doi <> '{}'::jsonb OR v_mc THEN 'DOI' ELSE 'GIU' END, 'loi', v_loi,
      'da_xong', CASE WHEN v."id" IS NOT NULL THEN v."tien_do_ma" = 'HOAN_THANH' END,
      'cu', CASE WHEN v_loi IS NULL THEN (SELECT coalesce(jsonb_object_agg(c, to_jsonb(v) -> c), '{}'::jsonb) FROM jsonb_object_keys(v_doi) c) END,
      'moi', CASE WHEN v_loi IS NULL THEN (SELECT coalesce(jsonb_object_agg(c, to_jsonb(w) -> c), '{}'::jsonb) FROM jsonb_object_keys(v_doi) c)
                  || CASE WHEN v_mc THEN jsonb_build_object('ket_qua', v_kq) ELSE '{}'::jsonb END END,
      'giu', to_jsonb(v_giu), 'bo_qua', to_jsonb(v_bo)));
  END LOOP;
  RETURN jsonb_build_object('so_viec', jsonb_array_length(coalesce("p" -> 'viec', '[]'::jsonb)), 'so_doi', v_so_doi, 'so_loi', v_so_loi,
    'van_ban', v_ds_vb, 'viec', v_ds_viec);
END;
$$;

CREATE FUNCTION "public"."kl_dong_nhap_han_tu_dien"() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_ghi text := coalesce(current_setting('kl.ghi_qua_ham', true), ''); v_tinh text := coalesce(current_setting('kl.minh_chung_tinh_lai', true), '');
BEGIN
  IF NEW."nhiem_vu_id" IS NULL OR NEW."ket_qua" NOT IN ('GIAO', 'CHO_NGHIEM_THU') OR NEW."du_lieu" ->> 'han_tu_dien' IS DISTINCT FROM 'true' THEN
    RETURN NULL;
  END IF;
  BEGIN
    -- guard a3 + trigger 0149 cho qua đúng câu UPDATE này; chỉ đánh dấu, không đổi người / giờ cập nhật cuối (kl.minh_chung_tinh_lai)
    PERFORM set_config('kl.ghi_qua_ham', '1', true); PERFORM set_config('kl.minh_chung_tinh_lai', '1', true); PERFORM set_config('kl.han_goc', '1', true);
    UPDATE "public"."nhiem_vu" n SET "han_bo_sung" = 'NHAP_TEP', "han_goc" = NULL
    WHERE n."id" = NEW."nhiem_vu_id" AND n."han_xu_ly" IS NOT NULL AND n."loai_thoi_han_ma" IS DISTINCT FROM 'KY_BAN_HANH';
  EXCEPTION WHEN OTHERS THEN NULL;   -- dấu hạn tự điền không được làm hỏng lượt nhập (dòng đã tạo việc xong)
  END;
  PERFORM set_config('kl.han_goc', '', true); PERFORM set_config('kl.minh_chung_tinh_lai', v_tinh, true); PERFORM set_config('kl.ghi_qua_ham', v_ghi, true);
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION "public"."kl_dong_nhap_han_tu_dien"() FROM public, "anon", "authenticated";
CREATE TRIGGER "aj_dong_nhap_han_tu_dien" AFTER INSERT ON "public"."dong_nhap"
  FOR EACH ROW EXECUTE FUNCTION "public"."kl_dong_nhap_han_tu_dien"();
