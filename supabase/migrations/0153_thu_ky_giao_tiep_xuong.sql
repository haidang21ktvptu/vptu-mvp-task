-- 0153 (v3.43, chủ dự án yêu cầu 16/12/2026 — CAU-HOI nhóm AA, SPEC GV-31, QT-12): thư ký Thường trực giao tiếp xuống từ MỌI nhiệm vụ chưa hoàn
-- thành, kể cả khi không phải cán bộ chủ trì theo dõi của nhiệm vụ đó (thêm vào quyền của cờ accounts.thu_ky_thuong_truc — CLAUDE.md quy tắc 7,
-- ngoại lệ thứ tư). Người nhận việc con vẫn theo quy tắc giao việc của chính vai người giao (chuyên viên: chuyên viên phòng bất kỳ hoặc lãnh đạo —
-- ghi như nhập thay chính lãnh đạo đó, 0143; Trưởng phòng: chuyên viên phòng mình hoặc chính mình; Phó Chánh Văn phòng: phạm vi phụ trách).
-- Đồng thời đưa quy tắc "ai được giao tiếp xuống" vào cơ sở dữ liệu (CLAUDE.md quy tắc 2): trước bản này giao_viec nhận nhiem_vu_cha bất kỳ, quy tắc
-- "chỉ chủ trì theo dõi" chỉ nằm ở nút "Giao tiếp xuống" của giao diện (views/shared/kl/chi-tiet.js).
-- (1) kl_duoc_giao_tiep_xuong(nhiem_vu): chủ trì theo dõi của việc đó (owner_tai_khoan hoặc nguoi_theo_doi — người đại diện 0128), thư ký Thường trực
--     (kl_la_thu_ky_tt), tài khoản toàn quyền (me_toan_quyen — như mọi quyền khác của thư ký ở 0123, 0124).
-- (2) giao_viec = bản 0143 nguyên văn, chỉ đổi ba chỗ: biến v_ten_nhan; đoạn đọc việc cha thành chốt quyền (42501) + việc cha đã hoàn thành (22023);
--     sau khi giao, nếu người giao không phải chủ trì theo dõi của việc cha: lich_su 'giao_tiep_xuong' ở việc cha và tin báo chủ trì việc cha.
-- Không đổi: phạm vi người nhận, mọi nhánh khác của giao_viec, giao_viec_nhieu (gọi giao_viec từng dòng), nhập Excel (không có việc cha), trigger
-- hạn việc con không sau hạn việc cha (0023). Test RLS: kl-0153; kl-0087 (ca 4) sửa theo chốt mới.

-- ---- 1 ----
CREATE FUNCTION "public"."kl_duoc_giao_tiep_xuong"("p_cha" "public"."nhiem_vu") RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce("auth"."uid"() IS NOT NULL AND ("p_cha")."id" IS NOT NULL
    AND (("p_cha")."owner_tai_khoan" = "auth"."uid"() OR ("p_cha")."nguoi_theo_doi" = "auth"."uid"()
         OR "public"."kl_la_thu_ky_tt"() OR "public"."me_toan_quyen"()), false);
$$;
REVOKE ALL ON FUNCTION "public"."kl_duoc_giao_tiep_xuong"("public"."nhiem_vu") FROM public, "anon", "authenticated";   -- chỉ dùng trong giao_viec (SECURITY DEFINER)

-- ---- 2 ----
CREATE OR REPLACE FUNCTION "public"."giao_viec"("p" jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_me "public"."accounts"; v_vb "public"."van_ban_giao_viec"; v_dv "public"."dm_don_vi"; v_owner "public"."accounts"; v_tm "public"."accounts";
        v_theo_doi "public"."accounts"; v_1400 boolean := coalesce(("p" ->> 'theo_1400')::boolean, true); v_a0 boolean; v_do_khan text;
        v_phong_owner text; v_loai_han text := coalesce("p" ->> 'loai_thoi_han_ma', 'CO_HAN_CU_THE'); v_cap text; v_id uuid; v_ma text;
        v_nhan uuid; v_nguoi uuid[] := ARRAY[]::uuid[]; v_tin text; v_han date := nullif("p" ->> 'han_xu_ly', '')::date; v_han_nop date;
        v_qtkl boolean := "public"."me_quan_tri_kl"();   -- cờ cũ (0041) — 0095: không còn cấp, mọi tài khoản = false; giữ cho đường thay mặt / nhập Excel
        v_lo_nhap boolean := coalesce(current_setting('kl.nhap_excel', true), '') = '1';   -- 0073: gọi từ nhap_excel_dong (0074)
        v_nhap boolean; v_dong "public"."dong_nhap"; v_lo "public"."lo_nhap";
        v_nhom text := nullif("p" ->> 'thay_mat_nhom', ''); v_nhu_a0 boolean;   -- 0079: thay mặt nhóm; Thường trực (A0 hoặc thay mặt Thường trực)
        v_a3_thang boolean := false; v_tu_nhan boolean := "public"."kl_tu_nhan_viec"();   -- 0085: chuyên viên giao thẳng; cấu hình "coi như đã nhận khi giao"
        v_muc text := upper(nullif(btrim("p" ->> 'muc_quan_trong'), '')); v_cqt text := nullif(btrim("p" ->> 'co_quan_trinh'), '');   -- 0087: thông tin nguồn
        v_ttcd uuid := nullif("p" ->> 'thuong_truc_chi_dao', '')::uuid; v_cha "public"."nhiem_vu";
        v_ten_nhan text;   -- 0153: tên chủ trì theo dõi của việc con (dòng Diễn biến, tin báo ở việc cha)
BEGIN
  v_me := "public"."kl_toi_hieu_dung"();   -- 0100: tài khoản toàn quyền như Chánh Văn phòng
  IF nullif("p" ->> 'dong_nhap_id', '') IS NOT NULL THEN   -- 0073: hoàn thiện một dòng ở vùng chờ của lô nhập Excel (biểu mẫu Giao việc điền sẵn)
    SELECT * INTO v_dong FROM "public"."dong_nhap" WHERE "id" = ("p" ->> 'dong_nhap_id')::uuid FOR UPDATE;
    IF v_dong."id" IS NULL OR v_dong."ket_qua" <> 'CHO_HOAN_THIEN' THEN
      RAISE EXCEPTION 'Dòng chờ hoàn thiện không còn (đã hoàn thiện, đã bỏ hoặc lô đã hoàn tác).' USING ERRCODE = '22023';
    END IF;
    IF NOT "public"."kl_lo_cua_toi"(v_dong."lo_id") THEN   -- 0095: nhập Excel là quyền chung — chỉ hoàn thiện dòng của lô mình
      RAISE EXCEPTION 'Dòng chờ này thuộc lô nhập của người khác.' USING ERRCODE = '42501';
    END IF;
  END IF;
  v_nhap := v_lo_nhap OR v_dong."id" IS NOT NULL;
  -- 0095 (Đợt F): nhập Excel là quyền chung (kl_nguoi_nhap — mọi tài khoản trừ Thường trực). Chuyên viên nhập giao như người nhập liệu (không xét
  -- phạm vi giao của lãnh đạo — kiểm theo lãnh đạo được thay mặt, hoặc giao thẳng cho chuyên viên); lãnh đạo nhập vẫn theo phạm vi của mình.
  IF v_nhap THEN PERFORM "public"."kl_nhap_kiem_quyen"(); v_qtkl := v_qtkl OR v_me."role_group" = 'A3'; END IF;
  v_a0 := v_me."role_group" = 'A0';
  IF v_nhom IS NOT NULL AND v_nhom NOT IN ('LANH_DAO_VP', 'THUONG_TRUC') THEN RAISE EXCEPTION 'Nhóm thay mặt không hợp lệ.' USING ERRCODE = '22023'; END IF;
  IF v_nhom IS NOT NULL AND v_me."role_group" <> 'A3' THEN RAISE EXCEPTION 'Lãnh đạo giao việc trực tiếp, không ghi thay mặt.' USING ERRCODE = '22023'; END IF;
  v_nhu_a0 := v_a0 OR v_nhom = 'THUONG_TRUC';   -- quy tắc người nhận / ưu tiên / tin như Thường trực giao
  IF v_me."id" IS NULL OR v_me."is_system" OR coalesce(v_me."bi_khoa", false) THEN   -- 0085: mọi vai (kể cả chuyên viên) giao được; 0095: thay mặt của mọi chuyên viên
    RAISE EXCEPTION 'Tài khoản không được giao việc.' USING ERRCODE = '42501';
  END IF;
  -- 0095 (Đợt F): mọi chuyên viên nhập việc thay mặt lãnh đạo / Thường trực được (quyền chung, lưu vết người nhập ở tao_boi + lich_su).
  IF (v_nhom IS NOT NULL OR nullif("p" ->> 'thay_mat_cho', '') IS NOT NULL) AND v_me."role_group" = 'A3' THEN v_qtkl := true; END IF;
  IF (v_nhom IS NOT NULL OR nullif("p" ->> 'thay_mat_cho', '') IS NOT NULL) AND NOT v_qtkl THEN
    RAISE EXCEPTION 'Lãnh đạo giao việc trực tiếp, không ghi thay mặt.' USING ERRCODE = '22023';
  END IF;
  v_do_khan := coalesce(nullif("p" ->> 'do_khan', ''), CASE WHEN v_nhu_a0 THEN 'KHAN' ELSE 'THUONG' END);
  IF v_do_khan NOT IN ('THUONG', 'KHAN', 'THUONG_KHAN', 'HOA_TOC') THEN RAISE EXCEPTION 'Độ khẩn không hợp lệ.' USING ERRCODE = '22023'; END IF;
  IF ("p" ? 'uu_tien') AND NOT v_a0 THEN RAISE EXCEPTION 'Chỉ Thường trực Tỉnh ủy mới đặt ưu tiên Thường trực.' USING ERRCODE = '42501'; END IF;
  IF v_muc IS NOT NULL AND v_muc NOT IN ('A', 'B', 'C') THEN RAISE EXCEPTION 'Mức quan trọng chỉ nhận A, B hoặc C.' USING ERRCODE = '22023'; END IF;
  -- 0087: giao tiếp xuống kế thừa ba ô nguồn của việc cha (chỉ việc người giao thấy được) khi không ghi — bỏ giá trị cũ không còn hợp lệ (đơn vị đổi
  -- thành trong Văn phòng, tài khoản không còn là Thường trực); Thường trực giao → Thường trực chỉ đạo mặc định là chính người giao.
  -- 0153 (v3.43): giao tiếp xuống chỉ từ việc MÌNH CHỦ TRÌ THEO DÕI (cán bộ chủ trì; việc giao cho phòng / Văn phòng: Trưởng phòng / Chánh Văn phòng —
  -- người đại diện 0128), hoặc thư ký Thường trực, tài khoản toàn quyền từ mọi việc; việc cha phải chưa hoàn thành. Trước bản này hàm nhận việc cha
  -- bất kỳ (kể cả việc người gọi không thấy — chỉ không kế thừa); việc "chỉ chủ trì mới giao tiếp xuống" mới nằm ở nút của giao diện.
  IF nullif("p" ->> 'nhiem_vu_cha', '') IS NOT NULL THEN
    SELECT * INTO v_cha FROM "public"."nhiem_vu" WHERE "id" = ("p" ->> 'nhiem_vu_cha')::uuid;
    IF NOT "public"."kl_duoc_giao_tiep_xuong"(v_cha) THEN   -- cùng một câu cho việc không có và việc không được phép (không lộ việc ngoài phạm vi)
      RAISE EXCEPTION 'Chỉ cán bộ chủ trì theo dõi của nhiệm vụ cấp trên, thư ký Thường trực hoặc tài khoản quản trị mới giao tiếp xuống từ nhiệm vụ đó.' USING ERRCODE = '42501';
    END IF;
    IF v_cha."tien_do_ma" = 'HOAN_THANH' THEN
      RAISE EXCEPTION 'Nhiệm vụ % đã hoàn thành, không giao tiếp xuống.', v_cha."ma" USING ERRCODE = '22023';
    END IF;
  END IF;
  v_muc := coalesce(v_muc, v_cha."muc_quan_trong");
  v_cqt := coalesce(v_cqt, (SELECT d."ma" FROM "public"."dm_don_vi" d WHERE d."ma" = v_cha."co_quan_trinh" AND NOT d."trong_van_phong"));
  v_ttcd := coalesce(v_ttcd, (SELECT a."id" FROM "public"."accounts" a WHERE a."id" = v_cha."thuong_truc_chi_dao" AND a."role_group" = 'A0' AND NOT a."is_system"),
    CASE WHEN v_a0 THEN v_me."id" END);
  IF nullif("p" ->> 'van_ban_id', '') IS NOT NULL THEN
    SELECT * INTO v_vb FROM "public"."van_ban_giao_viec" WHERE "id" = ("p" ->> 'van_ban_id')::uuid;
    IF v_vb."id" IS NULL THEN RAISE EXCEPTION 'Không tìm thấy văn bản giao việc.' USING ERRCODE = '22023'; END IF;
  ELSIF "p" ? 'van_ban' THEN
    -- 0095: văn bản đã có (cùng khoá duy nhất — người nhập có thể không thấy văn bản của phòng khác) → dùng lại, không báo lỗi trùng của Postgres.
    SELECT * INTO v_vb FROM "public"."van_ban_giao_viec" v WHERE btrim(v."so_ket_luan") = btrim("p" #>> '{van_ban,so_ket_luan}') AND CASE
      WHEN nullif("p" #>> '{van_ban,so_hoi_nghi}', '') IS NOT NULL THEN v."so_hoi_nghi" = ("p" #>> '{van_ban,so_hoi_nghi}')::integer
      ELSE v."so_hoi_nghi" IS NULL AND v."loai" = coalesce("p" #>> '{van_ban,loai}', 'KHAC') AND v."ngay_ban_hanh" = ("p" #>> '{van_ban,ngay_ban_hanh}')::date END;
    IF v_vb."id" IS NOT NULL AND (v_vb."loai" <> coalesce("p" #>> '{van_ban,loai}', 'KHAC') OR v_vb."ngay_ban_hanh" <> ("p" #>> '{van_ban,ngay_ban_hanh}')::date) THEN
      RAISE EXCEPTION 'Văn bản % đã có trên hệ thống với loại / ngày ban hành khác (ban hành %) — chọn đúng văn bản.', btrim("p" #>> '{van_ban,so_ket_luan}'),
        to_char(v_vb."ngay_ban_hanh", 'DD/MM/YYYY') USING ERRCODE = '22023';
    END IF;
  END IF;
  IF v_vb."id" IS NOT NULL THEN NULL;
  ELSIF "p" ? 'van_ban' THEN
    INSERT INTO "public"."van_ban_giao_viec" ("loai", "so_hoi_nghi", "so_ket_luan", "ngay_ban_hanh", "ngay_nhan", "co_quan_ban_hanh", "tao_boi",
                                              "so_nhiem_vu_du_kien", "da_ra_soat_toan_van", "ra_soat_boi", "ra_soat_luc")
    VALUES (coalesce("p" #>> '{van_ban,loai}', 'KHAC'), ("p" #>> '{van_ban,so_hoi_nghi}')::integer, btrim("p" #>> '{van_ban,so_ket_luan}'),
            ("p" #>> '{van_ban,ngay_ban_hanh}')::date, ("p" #>> '{van_ban,ngay_nhan}')::date, nullif(btrim("p" #>> '{van_ban,co_quan_ban_hanh}'), ''), v_me."id",
            nullif("p" #>> '{van_ban,so_nhiem_vu_du_kien}', '')::integer, coalesce(("p" #>> '{van_ban,da_ra_soat_toan_van}')::boolean, false),
            CASE WHEN ("p" #>> '{van_ban,da_ra_soat_toan_van}')::boolean THEN v_me."id" END, CASE WHEN ("p" #>> '{van_ban,da_ra_soat_toan_van}')::boolean THEN now() END)
    RETURNING * INTO v_vb;
  ELSIF v_a0 THEN   -- Thường trực giao trực tiếp, không kèm văn bản: một văn bản loại KHAC ghi mốc giao.
    INSERT INTO "public"."van_ban_giao_viec" ("loai", "so_ket_luan", "ngay_ban_hanh", "ngay_nhan", "co_quan_ban_hanh", "tao_boi")
    VALUES ('KHAC', 'Thường trực giao ' || to_char(clock_timestamp() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'DD/MM/YYYY HH24:MI:SS.MS'), "public"."kl_hom_nay"(), "public"."kl_hom_nay"(), 'Thường trực Tỉnh ủy', v_me."id")
    RETURNING * INTO v_vb;
  ELSE
    RAISE EXCEPTION 'Nhiệm vụ phải gắn với một văn bản giao việc.' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_dv FROM "public"."dm_don_vi" WHERE "ma" = "p" ->> 'owner_don_vi_ma';
  IF v_1400 AND v_dv."ma" IS NULL THEN
    RAISE EXCEPTION 'Nhiệm vụ phải có một Owner chịu trách nhiệm (đơn vị, phòng hoặc cán bộ) — nguyên tắc 1 Owner.' USING ERRCODE = '22023';
  END IF;
  IF nullif("p" ->> 'owner_tai_khoan', '') IS NOT NULL THEN
    SELECT * INTO v_owner FROM "public"."accounts" WHERE "id" = ("p" ->> 'owner_tai_khoan')::uuid;
    IF v_owner."id" IS NULL OR v_owner."is_system" THEN RAISE EXCEPTION 'Tài khoản Owner không hợp lệ.' USING ERRCODE = '22023'; END IF;
  END IF;
  v_phong_owner := coalesce(v_owner."department", v_dv."phong");
  IF v_nhu_a0 THEN   -- Người nhận việc Thường trực giao (A0 hoặc thay mặt Thường trực): lãnh đạo Văn phòng (theo dõi = chính họ) hoặc Trưởng phòng của phòng được giao.
    IF v_owner."id" IS NOT NULL AND v_owner."role_group" = 'A1' THEN v_theo_doi := v_owner;
    ELSIF v_owner."id" IS NULL AND v_dv."trong_van_phong" AND v_dv."phong" IS NOT NULL THEN
      SELECT * INTO v_theo_doi FROM "public"."accounts" WHERE "role_group" = 'A2' AND "department" = v_dv."phong" AND NOT "is_system" ORDER BY "username" LIMIT 1;
      IF v_theo_doi."id" IS NULL THEN RAISE EXCEPTION 'Phòng % chưa có Trưởng phòng để nhận việc Thường trực giao.', v_dv."ten" USING ERRCODE = '22023'; END IF;
    ELSE RAISE EXCEPTION 'Thường trực Tỉnh ủy giao việc cho lãnh đạo Văn phòng hoặc một phòng của Văn phòng.' USING ERRCODE = '42501'; END IF;
  ELSE
    SELECT * INTO v_theo_doi FROM "public"."accounts" WHERE "id" = coalesce(nullif("p" ->> 'nguoi_theo_doi', '')::uuid, v_me."id");
    IF v_theo_doi."id" IS NULL OR v_theo_doi."is_system" THEN RAISE EXCEPTION 'Người theo dõi phải là một cán bộ Văn phòng.' USING ERRCODE = '22023'; END IF;
  END IF;
  -- Giao thay mặt (0095: mọi chuyên viên): ghi lãnh đạo A1/A2 được thay mặt (hoặc nhóm), Owner trong phạm vi của lãnh đạo đó.
  IF v_me."role_group" = 'A3' AND v_nhom IS NOT NULL THEN   -- 0079: thay mặt cả nhóm — người đại diện ghi vào giao_thay_mat_cho; phạm vi: Lãnh đạo VP = Chánh VP (mọi phòng), Thường trực = nhánh v_nhu_a0 ở trên
    SELECT * INTO v_tm FROM "public"."accounts" WHERE "id" = "public"."kl_dai_dien_nhom_thay_mat"(v_nhom);
    IF v_tm."id" IS NULL THEN RAISE EXCEPTION 'Chưa có tài khoản lãnh đạo để đại diện nhóm %.', "public"."kl_ten_nhom_thay_mat"(v_nhom) USING ERRCODE = '22023'; END IF;
  ELSIF v_me."role_group" = 'A3' AND nullif("p" ->> 'thay_mat_cho', '') IS NOT NULL THEN   -- thay mặt một lãnh đạo (nhập Excel: cột Lãnh đạo giao)
    SELECT * INTO v_tm FROM "public"."accounts" WHERE "id" = nullif("p" ->> 'thay_mat_cho', '')::uuid;
    IF v_tm."id" IS NULL OR v_tm."is_system" OR v_tm."role_group" NOT IN ('A1', 'A2') THEN
      RAISE EXCEPTION 'Giao thay mặt phải chọn một lãnh đạo Văn phòng hoặc Trưởng phòng.' USING ERRCODE = '22023';
    ELSIF v_tm."role_group" = 'A2' AND NOT (CASE WHEN v_nhap THEN v_tm."department" IS NOT DISTINCT FROM v_phong_owner AND v_phong_owner IS NOT NULL
        ELSE "public"."kl_duoc_giao_cho_phong"(v_me."id", v_phong_owner, nullif("p" ->> 'nganh_ma', ''), nullif("p" ->> 'linh_vuc_ma', ''), v_tm."id") END) THEN
      RAISE EXCEPTION 'Trưởng phòng được thay mặt chỉ giao cho Owner thuộc phòng mình.' USING ERRCODE = '22023';
    ELSIF v_tm."role_group" = 'A1' AND NOT (CASE WHEN v_nhap THEN v_tm."is_chief" OR v_phong_owner IS NULL
          OR "public"."kl_pham_vi_pcvp_cua"(v_tm."id", v_phong_owner, nullif("p" ->> 'nganh_ma', ''), nullif("p" ->> 'linh_vuc_ma', ''))
        ELSE "public"."kl_duoc_giao_cho_phong"(v_me."id", v_phong_owner, nullif("p" ->> 'nganh_ma', ''), nullif("p" ->> 'linh_vuc_ma', ''), v_tm."id") END) THEN
      RAISE EXCEPTION 'Phó Chánh Văn phòng được thay mặt phải phụ trách phòng của Owner.' USING ERRCODE = '22023';
    END IF;
    -- 0095: người theo dõi khi thay mặt = người nhập, lãnh đạo được thay mặt, hoặc cán bộ trong phạm vi của lãnh đạo đó (như lãnh đạo tự giao — GV-3).
    IF v_theo_doi."id" IS DISTINCT FROM v_me."id" AND v_theo_doi."id" IS DISTINCT FROM v_tm."id" AND NOT coalesce(v_tm."is_chief", false)
       AND NOT "public"."kl_duoc_giao_cho_phong"(v_me."id", v_theo_doi."department", nullif("p" ->> 'nganh_ma', ''), nullif("p" ->> 'linh_vuc_ma', ''), v_tm."id") THEN
      RAISE EXCEPTION 'Người theo dõi phải là đồng chí, lãnh đạo được thay mặt hoặc cán bộ trong phạm vi của lãnh đạo đó.' USING ERRCODE = '22023';
    END IF;
  ELSIF v_me."role_group" = 'A3' THEN   -- chuyên viên không ghi Thay mặt
    IF NOT v_lo_nhap AND v_owner."id" IS NOT NULL AND v_owner."role_group" IN ('A1', 'A2') THEN
      -- 0143 (v3.37, CAU-HOI W-1): chủ trì là lãnh đạo (Chánh VP, Phó Chánh VP, Trưởng phòng — phòng bất kỳ) → ghi như NHẬP THAY CHÍNH LÃNH ĐẠO ĐÓ:
      -- người giao = lãnh đạo nhận việc (giao_thay_mat_cho — lãnh đạo tự chủ trì việc của mình, 0078), chuyên viên là người nhập (tao_boi, "Nhập bởi").
      -- Không xét phạm vi: lãnh đạo nào cũng tự nhận việc được. Mọi quyền sau giao theo việc nhập thay mặt (0091, 0095): chuyên viên xem việc, sửa
      -- thông tin giao, nộp minh chứng thay; không chỉ đạo, đôn đốc, gia hạn, đánh giá. Lô nhập Excel giữ quy tắc cũ (nhánh dưới).
      v_tm := v_owner; v_theo_doi := v_owner; v_qtkl := true;
    ELSIF v_owner."id" IS NULL OR v_owner."role_group" <> 'A3' THEN
      IF v_lo_nhap THEN   -- lô nhập Excel: dòng không ghi Lãnh đạo giao thì chủ trì phải là chuyên viên (câu cũ, không đổi)
        RAISE EXCEPTION 'Chuyên viên giao việc cho một chuyên viên (phòng bất kỳ) hoặc cho chính mình; việc giao cho phòng hoặc lãnh đạo do lãnh đạo giao.' USING ERRCODE = '42501';
      END IF;
      RAISE EXCEPTION 'Chuyên viên không ghi Thay mặt thì chủ trì theo dõi phải là một cán bộ Văn phòng (chuyên viên, Trưởng phòng, lãnh đạo Văn phòng); việc giao cho phòng thì ghi ô Thay mặt.' USING ERRCODE = '42501';
    ELSE   -- 0085 (Đợt E): giao thẳng cho chuyên viên (phòng bất kỳ) hoặc chính mình; 0095: cả dòng Excel không ghi Lãnh đạo giao
      v_a3_thang := true; v_theo_doi := v_me;
    END IF;
  ELSIF nullif("p" ->> 'thay_mat_cho', '') IS NOT NULL THEN
    RAISE EXCEPTION 'Lãnh đạo giao việc trực tiếp, không ghi thay mặt.' USING ERRCODE = '22023';
  END IF;
  IF v_dv."ma" IS NOT NULL AND NOT v_dv."trong_van_phong" THEN   -- 0079 (v3.18): mọi vai, kể cả quản trị KL và lô nhập Excel
    RAISE EXCEPTION 'Người chịu trách nhiệm phải là phòng hoặc cán bộ Văn phòng; việc giao cho đơn vị ngoài (sở, ban, ngành, huyện) thì ghi tên đơn vị thực hiện trong nội dung.' USING ERRCODE = '42501';
  END IF;
  IF NOT v_qtkl AND NOT v_a0 AND NOT v_a3_thang THEN   -- GV-3 (0025); 0085: chuyên viên giao thẳng đã kiểm ở trên
    IF v_me."role_group" = 'A2' THEN
      -- 0078: Trưởng phòng giao được cho chính mình (Owner = tài khoản của mình, cấp nhận = cấp trên); còn lại chuyên viên phòng mình như cũ.
      IF v_owner."id" IS DISTINCT FROM v_me."id" AND (v_owner."id" IS NULL OR v_owner."role_group" <> 'A3' OR NOT "public"."kl_duoc_giao_cho_phong"(v_me."id", v_owner."department", nullif("p" ->> 'nganh_ma', ''), nullif("p" ->> 'linh_vuc_ma', ''))) THEN
        RAISE EXCEPTION 'Trưởng phòng chỉ giao việc cho chuyên viên phòng mình hoặc cho chính mình.' USING ERRCODE = '42501';
      END IF;
      IF v_theo_doi."id" <> v_me."id" AND NOT "public"."kl_duoc_giao_cho_phong"(v_me."id", v_theo_doi."department", nullif("p" ->> 'nganh_ma', ''), nullif("p" ->> 'linh_vuc_ma', '')) THEN
        RAISE EXCEPTION 'Người theo dõi phải thuộc phòng của đồng chí.' USING ERRCODE = '42501';
      END IF;
    ELSIF NOT v_me."is_chief" THEN
      -- 0078: Phó Chánh Văn phòng giao được cho chính mình; còn lại theo phạm vi phụ trách như cũ.
      IF v_owner."id" IS DISTINCT FROM v_me."id" AND NOT "public"."kl_duoc_giao_cho_phong"(v_me."id", v_phong_owner, nullif("p" ->> 'nganh_ma', ''), nullif("p" ->> 'linh_vuc_ma', '')) THEN
        RAISE EXCEPTION 'Phó Chánh Văn phòng chỉ giao việc cho phòng, cán bộ được phân công phụ trách, hoặc cho chính mình.' USING ERRCODE = '42501';
      END IF;
      IF v_theo_doi."id" <> v_me."id" AND NOT "public"."kl_duoc_giao_cho_phong"(v_me."id", v_theo_doi."department", nullif("p" ->> 'nganh_ma', ''), nullif("p" ->> 'linh_vuc_ma', '')) THEN
        RAISE EXCEPTION 'Người theo dõi phải thuộc phòng đồng chí phụ trách.' USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;
  IF v_1400 THEN   -- 1-1-1 (0025)
    IF nullif("p" ->> 'san_pham_loai', '') IS NULL THEN
      RAISE EXCEPTION 'Nhiệm vụ phải định nghĩa sản phẩm đầu ra (tờ trình, báo cáo, dự thảo…) — nguyên tắc 1 Product.' USING ERRCODE = '22023';
    END IF;
    IF NOT coalesce((SELECT "cho_phep_tao_moi" FROM "public"."dm_loai_thoi_han" WHERE "ma" = v_loai_han), false) THEN
      RAISE EXCEPTION 'Việc mới phải có thời hạn: chọn "Có hạn cụ thể" hoặc "Ký ban hành".' USING ERRCODE = '22023';
    END IF;
    IF v_loai_han = 'CO_HAN_CU_THE' AND v_han IS NULL THEN
      RAISE EXCEPTION 'Nhiệm vụ phải có hạn hoàn thành cụ thể — nguyên tắc 1 Deadline.' USING ERRCODE = '22023';
    END IF;
    IF v_vb."loai" IN ('KL_BTV', 'TB_THUONG_TRUC') AND (nullif("p" ->> 'nganh_ma', '') IS NULL OR nullif("p" ->> 'linh_vuc_ma', '') IS NULL) THEN
      RAISE EXCEPTION 'Việc từ kết luận/thông báo phải chọn ngành và lĩnh vực (để phân công lãnh đạo phụ trách).' USING ERRCODE = '22023';
    END IF;
    v_cap := coalesce(nullif("p" ->> 'cap_nhan_san_pham', ''), "public"."kl_cap_nhan_mac_dinh"(v_owner, v_dv)); -- 0045: một quy tắc dùng chung với giao lại
  END IF;
  IF v_nhu_a0 THEN PERFORM set_config('kl.thuong_truc', '1', true); END IF;
  INSERT INTO "public"."nhiem_vu" ("van_ban_id", "nguoi_theo_doi", "owner_don_vi_ma", "owner_tai_khoan", "san_pham_loai", "san_pham_mo_ta",
    "cap_nhan_san_pham", "cap_quyet_dinh", "ngay_nhan_van_ban", "ngay_nhan_uoc_tinh", "noi_dung", "loai_thoi_han_ma", "han_xu_ly",
    "ly_do_chua_co_han", "nganh_ma", "linh_vuc_ma", "linh_vuc_chi_tiet", "van_ban_trien_khai", "ghi_chu", "nhiem_vu_cha", "theo_1400", "tao_boi",
    "do_khan", "giao_thay_mat_cho", "uu_tien", "han_nop_minh_chung", "ly_do_han_nop_sat", "nguon_nhiem_vu_ma", "don_vi_phoi_hop", "vuong_mac", "giao_thay_mat_nhom",
    "muc_quan_trong", "co_quan_trinh", "thuong_truc_chi_dao")
  VALUES (v_vb."id", v_theo_doi."id", v_dv."ma", v_owner."id", nullif("p" ->> 'san_pham_loai', ''), nullif(btrim("p" ->> 'san_pham_mo_ta'), ''),
    v_cap, nullif("p" ->> 'cap_quyet_dinh', ''),
    CASE WHEN v_1400 THEN coalesce(nullif("p" ->> 'ngay_nhan_van_ban', '')::date, v_vb."ngay_nhan", "public"."kl_hom_nay"()) ELSE nullif("p" ->> 'ngay_nhan_van_ban', '')::date END,
    false, btrim("p" ->> 'noi_dung'), v_loai_han, v_han, nullif(btrim("p" ->> 'ly_do_chua_co_han'), ''),
    nullif("p" ->> 'nganh_ma', ''), nullif("p" ->> 'linh_vuc_ma', ''), nullif(btrim("p" ->> 'linh_vuc_chi_tiet'), ''), nullif(btrim("p" ->> 'van_ban_trien_khai'), ''),
    nullif(btrim("p" ->> 'ghi_chu'), ''), nullif("p" ->> 'nhiem_vu_cha', '')::uuid, v_1400, v_me."id", v_do_khan, v_tm."id", CASE WHEN v_nhu_a0 THEN 'THUONG_TRUC' END,
    nullif("p" ->> 'han_nop_minh_chung', '')::date, nullif(btrim("p" ->> 'ly_do_han_nop_sat'), ''),
    nullif("p" ->> 'nguon_nhiem_vu_ma', ''), nullif(btrim("p" ->> 'don_vi_phoi_hop'), ''),
    CASE WHEN v_nhap THEN left(nullif(btrim("p" ->> 'vuong_mac'), ''), 500) END, v_nhom,   -- 0073: vướng mắc ghi cùng lúc tạo (không phát tin zc_ từng dòng); 0079: nhóm thay mặt
    v_muc, v_cqt, v_ttcd)   -- 0087: thông tin nguồn (trigger bf_ kiểm đơn vị ngoài Văn phòng / tài khoản Thường trực; stt_van_ban tự tăng)
  RETURNING "id", "ma", "han_xu_ly", "han_nop_minh_chung" INTO v_id, v_ma, v_han, v_han_nop;
  PERFORM set_config('kl.thuong_truc', '', true);
  IF v_dong."id" IS NOT NULL THEN   -- 0073: dòng chờ → đã hoàn thiện, gắn việc vừa tạo (giữ dữ liệu gốc của tệp cho ngăn chi tiết)
    UPDATE "public"."dong_nhap" SET "ket_qua" = 'DA_HOAN_THIEN', "nhiem_vu_id" = v_id, "xu_ly_boi" = v_me."id", "xu_ly_luc" = now() WHERE "id" = v_dong."id";
    SELECT * INTO v_lo FROM "public"."lo_nhap" WHERE "id" = v_dong."lo_id";
    INSERT INTO "public"."lich_su" ("nhiem_vu_id", "nguoi_sua", "cot", "gia_tri_moi", "nguon")
    VALUES (v_id, v_me."id", 'nhap_excel', format('Hoàn thiện dòng %s của lô nhập Excel %s (tệp %s)', v_dong."so_dong", v_lo."ma", v_lo."ten_tep"), 'app');
  END IF;
  -- Vết và tin hệ thống (lô nhập Excel: không gửi tin từng việc — nhap_excel_lo_xong gửi MỘT tin tổng hợp cho mỗi người, 0074).
  IF v_a3_thang THEN
    INSERT INTO "public"."lich_su" ("nhiem_vu_id", "nguoi_sua", "cot", "gia_tri_moi", "nguon") VALUES (v_id, v_me."id", 'giao_viec', format('Chuyên viên %s giao, người theo dõi là người giao', v_me."full_name"), 'app');
  END IF;
  v_nhan := coalesce(v_owner."id", v_theo_doi."id");
  IF v_tm."id" IS NOT NULL THEN
    -- 0095: lưu vết chỉ ghi tài khoản thực hiện (không ghi "thay mặt …" vào diễn biến — quyết định chủ dự án 9/10/2026).
    INSERT INTO "public"."lich_su" ("nhiem_vu_id", "nguoi_sua", "cot", "gia_tri_moi", "nguon") VALUES (v_id, v_me."id", 'giao_viec', format('Nhập bởi %s', v_me."full_name"), 'app');
    v_nguoi := v_nguoi || CASE WHEN v_nhom IS NOT NULL THEN "public"."kl_nhom_thay_mat_thanh_vien"(v_nhom, v_id) ELSE ARRAY[v_tm."id"] END;   -- 0083: nhóm trong phạm vi việc được báo
  END IF;
  IF v_a0 THEN
    INSERT INTO "public"."lich_su" ("nhiem_vu_id", "nguoi_sua", "cot", "gia_tri_moi", "nguon") VALUES (v_id, v_me."id", 'giao_viec', format('Thường trực Tỉnh ủy giao, độ khẩn %s, người nhận %s', "public"."ten_do_khan"(v_do_khan), v_theo_doi."full_name"), 'app');
  END IF;
  -- 0085: chuyên viên giao thẳng, hoặc cấu hình coi như đã nhận (không còn mục "việc mới chờ nhận"): Owner và người theo dõi luôn có tin giao.
  IF v_a0 OR v_tm."id" IS NOT NULL OR v_do_khan <> 'THUONG' OR v_a3_thang OR v_tu_nhan THEN v_nguoi := v_nguoi || v_nhan || v_theo_doi."id"; END IF;
  IF v_do_khan IN ('THUONG_KHAN', 'HOA_TOC') THEN v_nguoi := v_nguoi || "public"."lanh_dao_truc_tiep"(v_nhan); END IF;
  IF v_nhu_a0 OR v_do_khan = 'HOA_TOC' THEN v_nguoi := v_nguoi || (SELECT "id" FROM "public"."accounts" WHERE "is_chief" AND "role_group" = 'A1' AND NOT "is_system" ORDER BY "username" LIMIT 1); END IF;
  v_tin := format('%s · %s: %s (hạn %s%s)', CASE WHEN v_nhu_a0 THEN 'Thường trực giao việc' ELSE 'Giao việc' END   -- 0098: không ghi "thay mặt …" trong tin
    || CASE WHEN v_do_khan <> 'THUONG' THEN ' · ' || "public"."ten_do_khan"(v_do_khan) ELSE '' END, v_ma, left(btrim("p" ->> 'noi_dung'), 120), coalesce(to_char(v_han, 'DD/MM/YYYY'), 'ký ban hành'),
    coalesce(', hạn nộp minh chứng ' || to_char(v_han_nop, 'DD/MM/YYYY'), ''));
  INSERT INTO "public"."direct_messages" ("sender_id", "receiver_id", "content", "is_read", "loai", "nhiem_vu_id")
  SELECT DISTINCT v_me."id", u, v_tin, false, 'he_thong', v_id FROM unnest(v_nguoi) u JOIN "public"."accounts" a ON a."id" = u
  WHERE u <> v_me."id" AND NOT a."is_system" AND a."role_group" <> 'A0' AND NOT v_lo_nhap;
  -- 0153: người giao tiếp xuống KHÔNG phải chủ trì theo dõi của việc cha (thư ký Thường trực, tài khoản toàn quyền) → một dòng ở Diễn biến của việc cha
  -- và tin báo cán bộ chủ trì theo dõi việc cha (trừ khi chính người đó nhận việc con — đã có tin giao việc ở trên).
  IF v_cha."id" IS NOT NULL AND v_cha."owner_tai_khoan" IS DISTINCT FROM v_me."id" AND v_cha."nguoi_theo_doi" IS DISTINCT FROM v_me."id" THEN
    v_ten_nhan := coalesce(v_owner."full_name", regexp_replace(v_dv."ten", '^\d+\.\s*', ''), v_theo_doi."full_name");
    INSERT INTO "public"."lich_su" ("nhiem_vu_id", "nguoi_sua", "cot", "gia_tri_moi", "nguon")
    VALUES (v_cha."id", v_me."id", 'giao_tiep_xuong', format('%s cho %s — %s giao', v_ma, v_ten_nhan,
            CASE WHEN "public"."kl_la_thu_ky_tt"() THEN 'thư ký Thường trực' ELSE 'tài khoản quản trị' END), 'app');
    INSERT INTO "public"."direct_messages" ("sender_id", "receiver_id", "content", "is_read", "loai", "nhiem_vu_id")
    SELECT DISTINCT v_me."id", a."id", format('Giao tiếp xuống · %s: %s đã giao %s cho %s — %s', v_cha."ma", v_me."full_name", v_ma, v_ten_nhan, left(btrim("p" ->> 'noi_dung'), 120)),
           false, 'he_thong', v_cha."id"
    FROM "public"."accounts" a
    WHERE a."id" IN (v_cha."owner_tai_khoan", v_cha."nguoi_theo_doi") AND a."id" <> v_me."id" AND a."id" IS DISTINCT FROM v_nhan AND a."id" IS DISTINCT FROM v_theo_doi."id"
      AND NOT a."is_system" AND a."role_group" <> 'A0' AND NOT coalesce(a."bi_khoa", false);
  END IF;
  RETURN jsonb_build_object('id', v_id, 'ma', v_ma, 'van_ban_id', v_vb."id");
END;
$function$;
