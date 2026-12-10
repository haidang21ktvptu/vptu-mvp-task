-- 0150 (v3.42 — CAU-HOI Z-6, chủ dự án chốt 10/12/2026): XÉT ĐÚNG HẠN, CHẬM THEO HẠN BAN ĐẦU (cột han_goc của 0149).
-- 1. trang_thai_dong (bản 0077 nguyên văn, ba chỗ đổi có ghi "0150"): ket_qua, so_ngay_tre, tien_do_hoan_thanh của việc ĐÃ HOÀN THÀNH tính theo hạn
--    ban đầu và ngày hoàn thành cụ thể. Không xét (KHONG_DANH_GIA): việc không có hạn ban đầu — gồm việc hạn do quản trị hệ thống bổ sung; việc
--    chưa ghi ngày hoàn thành hoặc chỉ có ngày ƯỚC TÍNH (0141 — ngày giao + 30 ngày; chủ dự án 10/12: đúng hạn, chậm phải có ngày hoàn thành cụ
--    thể). Ngày bổ sung theo lịch sử cập nhật (LICH_SU) là ngày việc được ghi hoàn thành trên hệ thống nên vẫn xét.
--    KHÔNG đổi: trạng thái, mức cảnh báo, số ngày quá hạn của việc ĐANG MỞ (theo hạn hiện tại — hạn sau điều chỉnh), nộp / nghiệm thu đúng hạn.
-- 2. v_nhiem_vu (bản 0141 nguyên văn + 2 cột cuối): han_goc, han_bo_sung.
-- Kiểm thử: tests/rls/kl-0149-han-goc.test.mjs; kl-0141 (việc chỉ có ngày ước tính: KHONG_DANH_GIA).

CREATE OR REPLACE FUNCTION "public"."trang_thai_dong"("nv" "public"."nhiem_vu", "ngay" date DEFAULT "public"."kl_hom_nay"())
RETURNS SETOF "public"."trang_thai_kq" LANGUAGE sql STABLE ROWS 1 AS $$
  SELECT
    b.trang_thai,
    CASE WHEN b.trang_thai IN ('QUA_HAN', 'QUA_HAN_NGHIEM_THU') THEN ("trang_thai_dong"."ngay" - "nv"."han_xu_ly")::integer END,
    b.ket_qua,
    CASE WHEN b.ket_qua = 'TRE' THEN ("nv"."ngay_hoan_thanh" - "nv"."han_goc")::integer END,   -- 0150: số ngày chậm so với hạn ban đầu
    CASE WHEN "nv"."tien_do_ma" = 'HOAN_THANH' AND "nv"."ngay_hoan_thanh" IS NOT NULL AND "nv"."dong_luc" IS NOT NULL
         THEN (("nv"."dong_luc" AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - "nv"."ngay_hoan_thanh")::integer END,
    b.dang_dinh_chinh,
    CASE WHEN b.trang_thai = 'QUA_HAN' AND b.dang_dinh_chinh THEN 'DANG_DINH_CHINH' ELSE b.trang_thai END,
    CASE b.trang_thai
      WHEN 'QUA_HAN' THEN CASE WHEN ("trang_thai_dong"."ngay" - "nv"."han_xu_ly") >= b.ddb THEN 'DO_DAC_BIET' ELSE 'DO' END
      WHEN 'QUA_HAN_NGHIEM_THU' THEN CASE WHEN ("trang_thai_dong"."ngay" - "nv"."han_xu_ly") >= b.ddb THEN 'DO_DAC_BIET' ELSE 'DO' END
      WHEN 'CHO_NGHIEM_THU' THEN 'XANH'
      WHEN 'SAP_DEN_HAN' THEN CASE WHEN ("nv"."han_xu_ly" - "trang_thai_dong"."ngay") <= b.vang
                                    AND nullif(btrim(coalesce("nv"."minh_chung", '')), '') IS NULL
                                    AND NOT b.co_hop_le
                                   THEN 'VANG' ELSE 'XANH' END
      WHEN 'DANG_THUC_HIEN' THEN 'XANH'
      ELSE 'KHONG_AP_DUNG' END,
    CASE WHEN "nv"."tien_do_ma" = 'HOAN_THANH' AND "nv"."ngay_hoan_thanh" IS NOT NULL AND NOT "nv"."ngay_nhan_uoc_tinh"
         THEN ("nv"."ngay_hoan_thanh" - "nv"."ngay_nhan_van_ban")::integer END,
    NULL::date,   -- han_nop_hieu_luc: đã bỏ (0077)
    CASE WHEN b.moi_loai IS NULL AND "nv"."tien_do_ma" = 'HOAN_THANH' THEN NULL WHEN b.cho THEN 'CHO_NGHIEM_THU' WHEN b.tra_lai THEN 'BI_TRA_LAI'
         WHEN b.nt_nd IS NOT NULL THEN 'DA_NGHIEM_THU' WHEN b.moi_loai = 'chu_cu' THEN 'CHU_CU' ELSE 'CHUA_NOP' END,
    CASE WHEN "nv"."han_xu_ly" IS NULL THEN 'KHONG_DANH_GIA'   -- nộp đúng hạn = ngày nộp ≤ hạn hoàn thành (0077)
         WHEN b.nt_nd IS NOT NULL THEN CASE WHEN b.nt_loai = 'chu_cu' THEN 'KHONG_DANH_GIA' WHEN b.nt_nd <= "nv"."han_xu_ly" THEN 'DUNG_HAN' ELSE 'TRE' END
         WHEN "nv"."tien_do_ma" = 'HOAN_THANH' THEN 'KHONG_DANH_GIA'
         WHEN b.cho THEN CASE WHEN b.moi_nd <= "nv"."han_xu_ly" THEN 'DUNG_HAN' ELSE 'TRE' END
         ELSE 'CHUA_NOP' END,
    CASE WHEN "nv"."han_xu_ly" IS NULL THEN 'KHONG_DANH_GIA'
         WHEN b.nt_xd IS NOT NULL THEN CASE WHEN b.nt_xd <= "nv"."han_xu_ly" THEN 'DUNG_HAN' ELSE 'TRE' END
         WHEN "nv"."tien_do_ma" = 'HOAN_THANH' THEN 'KHONG_DANH_GIA'
         ELSE 'CHUA' END,
    b.so_tra_lai,
    CASE WHEN b.ket_qua IN ('DUNG_HAN', 'TRE') THEN   -- 0150: theo hạn ban đầu, chỉ việc xét được
      CASE WHEN "nv"."ngay_hoan_thanh" < "nv"."han_goc" THEN 'TRUOC_HAN' WHEN "nv"."ngay_hoan_thanh" = "nv"."han_goc" THEN 'DUNG_HAN' ELSE 'TRE' END END
  FROM (
    SELECT
      CASE
        WHEN "nv"."tien_do_ma" = 'HOAN_THANH' THEN 'HOAN_THANH'
        WHEN "nv"."loai_thoi_han_ma" = 'THUONG_XUYEN' THEN 'THUONG_XUYEN'
        WHEN "nv"."han_xu_ly" IS NULL AND "nv"."loai_thoi_han_ma" = 'CHO_QUYET_DINH' THEN 'CHO_DIEU_KIEN'
        WHEN "nv"."han_xu_ly" IS NULL THEN 'CAN_DIEN_HAN'
        WHEN m.cho AND "nv"."han_xu_ly" < "trang_thai_dong"."ngay" THEN 'QUA_HAN_NGHIEM_THU'
        WHEN m.cho THEN 'CHO_NGHIEM_THU'
        WHEN "nv"."han_xu_ly" < "trang_thai_dong"."ngay" THEN 'QUA_HAN'
        WHEN "nv"."han_xu_ly" <= "trang_thai_dong"."ngay" + greatest(c.nguong, c.vang) THEN 'SAP_DEN_HAN'
        ELSE 'DANG_THUC_HIEN' END AS trang_thai,
      EXISTS (SELECT 1 FROM "public"."dinh_chinh" d WHERE d."nhiem_vu_id" = "nv"."id" AND d."trang_thai" = 'CHO_DUYET') AS dang_dinh_chinh,
      CASE
        WHEN "nv"."tien_do_ma" <> 'HOAN_THANH' THEN NULL
        -- 0150 (CAU-HOI Z-6): xét theo HẠN BAN ĐẦU và ngày hoàn thành cụ thể — việc không có hạn ban đầu (kể cả hạn do quản trị hệ thống bổ
        -- sung) và việc chỉ có ngày hoàn thành ƯỚC TÍNH (0141) không xét đúng hạn, chậm
        WHEN "nv"."ngay_hoan_thanh" IS NULL OR "nv"."ngay_hoan_thanh_bo_sung" IS NOT DISTINCT FROM 'UOC_TINH' OR "nv"."han_goc" IS NULL THEN 'KHONG_DANH_GIA'
        WHEN "nv"."ngay_hoan_thanh" <= "nv"."han_goc" THEN 'DUNG_HAN'
        ELSE 'TRE' END AS ket_qua,
      c.vang, c.ddb,
      m.*
    FROM (
      SELECT
        coalesce((SELECT k."gia_tri"::integer FROM "public"."kl_cau_hinh" k WHERE k."khoa" = 'nguong_sap_den_han_ngay'), 7) AS nguong,
        coalesce((SELECT k."gia_tri"::integer FROM "public"."kl_cau_hinh" k
                  WHERE k."khoa" = CASE WHEN "nv"."do_khan" = 'THUONG' THEN 'nguong_vang_ngay' ELSE 'do_khan_' || "nv"."do_khan" || '_vang' END),
                 CASE WHEN "nv"."do_khan" = 'THUONG' THEN 3 ELSE 5 END) AS vang,
        coalesce((SELECT k."gia_tri"::integer FROM "public"."kl_cau_hinh" k WHERE k."khoa" = 'nguong_do_dac_biet_ngay'), 3) AS ddb
      OFFSET 0
    ) c
    CROSS JOIN LATERAL (   -- MỘT lần quét minh chứng của việc (một tham chiếu ⇒ một lần kiểm RLS dạng tập hợp), input đã sắp theo index
      SELECT a.so_tra_lai, a.co_hop_le,
        (a.m1).loai AS moi_loai, (a.m1).hop_le AS moi_hop_le, (a.m1).xd AS moi_xd, (a.m1).nd AS moi_nd, (a.m1).nop_luc AS moi_luc,
        (a.m2).loai AS nt_loai, (a.m2).xd AS nt_xd, (a.m2).nd AS nt_nd, (a.m2).nop_luc AS nt_luc,
        coalesce((a.m1).loai IN ('so_hieu', 'tep'), false) AND ((a.m1).hop_le IS NULL OR (a.m1).xd > "trang_thai_dong"."ngay") AS cho,
        coalesce((a.m1).hop_le = false AND (a.m1).xd <= "trang_thai_dong"."ngay", false) AS tra_lai
      FROM (
        SELECT (array_agg(ROW(mc."loai", mc."hop_le", mc."nop_luc", (mc."nop_luc" AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, (mc."xac_nhan_luc" AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, NULL::date)::"public"."kl_mc_moc" ORDER BY mc."nop_luc" DESC))[1] AS m1,
               (array_agg(ROW(mc."loai", mc."hop_le", mc."nop_luc", (mc."nop_luc" AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, (mc."xac_nhan_luc" AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, NULL::date)::"public"."kl_mc_moc" ORDER BY mc."nop_luc" DESC)
                  FILTER (WHERE mc."hop_le" AND (mc."xac_nhan_luc" AT TIME ZONE 'Asia/Ho_Chi_Minh')::date <= "trang_thai_dong"."ngay"))[1] AS m2,
               count(*) FILTER (WHERE mc."hop_le" = false AND (mc."xac_nhan_luc" AT TIME ZONE 'Asia/Ho_Chi_Minh')::date <= "trang_thai_dong"."ngay")::integer AS so_tra_lai,
               coalesce(bool_or(mc."loai" IN ('so_hieu', 'chu_cu')
                 AND NOT coalesce(mc."hop_le" = false AND (mc."xac_nhan_luc" AT TIME ZONE 'Asia/Ho_Chi_Minh')::date <= "trang_thai_dong"."ngay", false)), false) AS co_hop_le
        FROM "public"."minh_chung" mc
        WHERE mc."nhiem_vu_id" = "nv"."id" AND (mc."nop_luc" AT TIME ZONE 'Asia/Ho_Chi_Minh')::date <= "trang_thai_dong"."ngay"
      ) a
    ) m
    OFFSET 0
  ) b;
$$;

-- v_nhiem_vu (bản 0141 nguyên văn + 2 cột cuối)
CREATE OR REPLACE VIEW "public"."v_nhiem_vu" WITH (security_invoker = true) AS
 SELECT nv.id, nv.ma, nv.van_ban_id, vb.loai AS van_ban_loai, vb.so_hoi_nghi, vb.so_ket_luan, vb.ngay_ban_hanh, vb.ngay_nhan AS van_ban_ngay_nhan,
    nv.nguoi_theo_doi, td.full_name AS nguoi_theo_doi_ten, td.department AS nguoi_theo_doi_phong,
    nv.owner_don_vi_ma, dv.ten AS owner_don_vi_ten, dv.trong_van_phong AS owner_trong_van_phong, dv.phong AS owner_phong,
    nv.owner_tai_khoan, ow.full_name AS owner_tai_khoan_ten,
    nv.san_pham_loai, sp.ten AS san_pham_ten, nv.san_pham_mo_ta, nv.cap_nhan_san_pham, cn.ten AS cap_nhan_san_pham_ten,
    nv.cap_quyet_dinh, cq.ten AS cap_quyet_dinh_ten, nv.ngay_nhan_van_ban, nv.ngay_nhan_uoc_tinh, nv.nhiem_vu_cha, nv.theo_1400,
    nv.nganh_ma, dn.ten AS nganh_ten, nv.linh_vuc_ma, lv.ten AS linh_vuc_ten, nv.linh_vuc_chi_tiet, nv.noi_dung,
    nv.loai_thoi_han_ma, dl.ten AS loai_thoi_han_ten, nv.han_xu_ly, nv.ly_do_chua_co_han, nv.tien_do_ma, nv.ngay_hoan_thanh,
    nv.minh_chung, nv.van_ban_trien_khai, nv.so_lan_gia_han, nv.nguon, nv.ghi_chu, nv.thieu_minh_chung, nv.dong_luc,
    nv.cap_nhat_luc, nv.cap_nhat_boi, nv.tao_boi, nv.created_at,
    t.trang_thai, t.so_ngay_qua, t.ket_qua, t.so_ngay_tre, t.do_tre_nhap_lieu, t.dang_dinh_chinh, t.nhom_dem, t.muc_canh_bao, t.lead_time_ngay,
    "public"."kl_hom_nay"() - vb.ngay_ban_hanh AS tuoi_ngay,
    ((SELECT count(*) FROM "public"."chi_dao" c WHERE c.nhiem_vu_id = nv.id AND c.trang_thai = 'CHO_PHAN_HOI'))::integer AS so_chi_dao_cho_phan_hoi,
    mcv.so_hop_le AS so_minh_chung_hop_le,
    mcv.moi_nhat AS minh_chung_moi_nhat,
    nv.do_khan, nv.uu_tien, nv.giao_thay_mat_cho, tm.full_name AS giao_thay_mat_cho_ten,
    CASE nv.do_khan WHEN 'HOA_TOC' THEN 1 WHEN 'THUONG_KHAN' THEN 2 WHEN 'KHAN' THEN 3 ELSE 4 END AS thu_tu_do_khan,
    nv.bi_tu_choi,
    -- Cột mới PR-2a (cuối view)
    coalesce(xn.co_nguoi_nhan, false) AS da_xac_nhan_nhan,   -- 0094: không tính "đã nhận" tự động của lãnh đạo chỉ theo dõi
    xn.nguoi AS nguoi_da_nhan,
    CASE WHEN t.muc_canh_bao IN ('DO', 'DO_DAC_BIET') OR (nv.bi_tu_choi AND nv.tien_do_ma <> 'HOAN_THANH') THEN
      CASE WHEN t.trang_thai = 'QUA_HAN_NGHIEM_THU' THEN 'NGHIEM_THU' WHEN t.dang_dinh_chinh THEN 'DANG_TRA_SOAT' WHEN t.muc_canh_bao IN ('DO', 'DO_DAC_BIET') THEN 'DO' ELSE 'TU_CHOI' END
    END AS nhom_ngoai_le,
    CASE WHEN t.muc_canh_bao IN ('DO', 'DO_DAC_BIET') OR (nv.bi_tu_choi AND nv.tien_do_ma <> 'HOAN_THANH') THEN
      CASE WHEN nv.bi_tu_choi THEN 'BI_TU_CHOI'
           WHEN nv.cap_quyet_dinh IS NOT NULL THEN 'CHO_QUYET'
           WHEN t.trang_thai = 'QUA_HAN_NGHIEM_THU' THEN 'CHO_NGHIEM_THU'
           WHEN mcv.co_chua_xac_nhan THEN 'CHO_MINH_CHUNG'
           WHEN nv.theo_1400 AND NOT coalesce(xn.co_nguoi_nhan, false) THEN 'CHUA_NHAN'
           ELSE 'CHUA_SAN_PHAM' END
    END AS khau,
    -- Cột mới PR-2b (cuối view)
    nv.han_nop_minh_chung, nv.ly_do_han_nop_sat, t.han_nop_hieu_luc, t.minh_chung_buoc, t.nop_dung_han, t.nghiem_thu_dung_han, t.so_lan_tra_lai,
    CASE WHEN t.minh_chung_buoc = 'CHO_NGHIEM_THU' THEN mcv.nop_boi_moi END AS nguoi_nop_cho,
    CASE WHEN t.trang_thai = 'QUA_HAN_NGHIEM_THU' THEN ntc.id
         WHEN t.trang_thai IN ('QUA_HAN', 'CHAM_NOP_MINH_CHUNG') THEN coalesce(nv.owner_tai_khoan, nv.nguoi_theo_doi) END AS nguoi_chiu_cham,
    CASE WHEN t.trang_thai = 'QUA_HAN_NGHIEM_THU' THEN ntca.full_name
         WHEN t.trang_thai IN ('QUA_HAN', 'CHAM_NOP_MINH_CHUNG') THEN coalesce(ow.full_name, td.full_name) END AS nguoi_chiu_cham_ten,
    CASE WHEN t.trang_thai = 'QUA_HAN_NGHIEM_THU' THEN ntca.department
         WHEN t.trang_thai IN ('QUA_HAN', 'CHAM_NOP_MINH_CHUNG') THEN coalesce(ow.department, dv.phong, td.department) END AS phong_chiu_cham,
    -- Cột mới PR-3 (cuối view)
    nv.chat_luong, nv.nguon_nhiem_vu_ma, ng.ten AS nguon_nhiem_vu_ten, nv.vuong_mac, nv.don_vi_phoi_hop, t.tien_do_hoan_thanh,
    -- Cột mới 0079 (cuối view)
    nv.giao_thay_mat_nhom,
    -- Cột mới 0087 (cuối view): thông tin nguồn, số thứ tự trong văn bản
    nv.stt_van_ban, nv.muc_quan_trong, nv.co_quan_trinh, cqt.ten AS co_quan_trinh_ten, nv.thuong_truc_chi_dao, ttcd.full_name AS thuong_truc_chi_dao_ten,
    -- Cột mới 0103 (cuối view): việc thuộc phạm vi xử lý của người xem (tập đọc cũ) — khi bật "xem toàn bộ" các dòng khác chỉ để xem; người
    -- nhận đề nghị xử lý vướng mắc
    -- (cấu hình tắt: mọi dòng đọc được đều trong phạm vi — không tính lại tập phạm vi)
    ((SELECT NOT "public"."kl_xem_toan_bo"()) OR (SELECT "public"."kl_xem_tat_ca_vai"()) OR nv.id IN (SELECT "public"."kl_nhiem_vu_thay_duoc"(true))) AS trong_pham_vi,
    nv.vuong_mac_gui_cho,
    -- Cột mới 0141 (cuối view): ngày hoàn thành do hệ thống bổ sung (LICH_SU / UOC_TINH), NULL = ngày do người dùng ghi
    nv.ngay_hoan_thanh_bo_sung,
    -- Cột mới 0150 (cuối view): hạn ban đầu và dấu "hạn hiện tại do quản trị hệ thống / nhập tệp bổ sung" (0149)
    nv.han_goc, nv.han_bo_sung
   FROM "public"."nhiem_vu" nv
     CROSS JOIN LATERAL "public"."trang_thai_dong"(nv.*, "public"."kl_hom_nay"()) t
     JOIN "public"."van_ban_giao_viec" vb ON vb.id = nv.van_ban_id
     LEFT JOIN LATERAL (SELECT array_agg(DISTINCT l.nguoi_sua) AS nguoi,
                               bool_or(NOT "public"."kl_nhan_tu_dong_lanh_dao"(l.gia_tri_moi, l.nguoi_sua, nv.owner_tai_khoan, nv.nguoi_theo_doi)) AS co_nguoi_nhan
                        FROM "public"."lich_su" l WHERE l.nhiem_vu_id = nv.id AND l.cot = 'xac_nhan_nhan_viec') xn ON true
     -- MỘT lần quét minh_chung cho cả 4 cột (bản 0051 có 3 truy vấn con + 1 LATERAL): mỗi tham chiếu bảng dưới RLS dựng lại tập phạm vi
     -- (kl_nhiem_vu_thay_duoc) một lần — đo 30/9 với PCVP ≈ 4,5 ms mỗi lần. Giá trị so_minh_chung_hop_le, minh_chung_moi_nhat, khâu giữ y hệt 0051.
     LEFT JOIN LATERAL (
       SELECT count(*) FILTER (WHERE "public"."minh_chung_la_hop_le"(m.*))::integer AS so_hop_le,
              (array_agg(jsonb_build_object('id', m.id, 'loai', m.loai, 'so_hieu', m.so_hieu, 'ngay_van_ban', m.ngay_van_ban, 'cap_nhan', m.cap_nhan,
                 'cap_nhan_ten', mcap.ten, 'hop_le', m.hop_le, 'nop_luc', m.nop_luc) ORDER BY m.nop_luc DESC))[1] AS moi_nhat,
              (array_agg(m.nop_boi ORDER BY m.nop_luc DESC))[1] AS nop_boi_moi,
              coalesce(bool_or(m.hop_le IS NULL), false) AS co_chua_xac_nhan
       FROM "public"."minh_chung" m LEFT JOIN "public"."dm_cap" mcap ON mcap.ma = m.cap_nhan
       WHERE m.nhiem_vu_id = nv.id) mcv ON true
     -- CASE (đánh giá lười): WHERE trong LATERAL bị kéo lên thành điều kiện nối ⇒ hàm chạy cho MỌI dòng (đo 30/9: CVP 74 → 2 405 ms).
     LEFT JOIN LATERAL (SELECT CASE WHEN t.trang_thai = 'QUA_HAN_NGHIEM_THU' THEN ("public"."nguoi_nghiem_thu_chinh"(nv.*, mcv.nop_boi_moi))[1] END AS id) ntc ON true
     LEFT JOIN "public"."accounts_public" ntca ON ntca.id = ntc.id
     LEFT JOIN "public"."accounts_public" td ON td.id = nv.nguoi_theo_doi
     LEFT JOIN "public"."accounts_public" ow ON ow.id = nv.owner_tai_khoan
     LEFT JOIN "public"."accounts_public" tm ON tm.id = nv.giao_thay_mat_cho
     LEFT JOIN "public"."dm_don_vi" dv ON dv.ma = nv.owner_don_vi_ma
     LEFT JOIN "public"."dm_san_pham" sp ON sp.ma = nv.san_pham_loai
     LEFT JOIN "public"."dm_cap" cn ON cn.ma = nv.cap_nhan_san_pham
     LEFT JOIN "public"."dm_cap" cq ON cq.ma = nv.cap_quyet_dinh
     LEFT JOIN "public"."dm_nganh" dn ON dn.ma = nv.nganh_ma
     LEFT JOIN "public"."dm_linh_vuc" lv ON lv.ma = nv.linh_vuc_ma
     LEFT JOIN "public"."dm_loai_thoi_han" dl ON dl.ma = nv.loai_thoi_han_ma
     LEFT JOIN "public"."dm_nguon_nhiem_vu" ng ON ng.ma = nv.nguon_nhiem_vu_ma
     LEFT JOIN "public"."dm_don_vi" cqt ON cqt.ma = nv.co_quan_trinh
     LEFT JOIN "public"."accounts_public" ttcd ON ttcd.id = nv.thuong_truc_chi_dao;
