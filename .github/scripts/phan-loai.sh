#!/usr/bin/env bash
# Phân loại thay đổi cho CI/CD (ci.yml và deploy-staging.yml cùng gọi) — MỘT nơi khai báo mẫu "không ảnh hưởng app".
#   khong_anh_huong_app=true  ⇔ đọc được ĐỦ danh sách file, có ít nhất một file, và MỌI file khớp KHONG_ANH_HUONG.
#   Mọi trường hợp khác (PR rỗng, API lỗi, lấy không đủ danh sách, push đầu tiên) → false = chạy đủ.
#   cham_rls=true ⇔ có file khớp CHAM_RLS (supabase/** hoặc tests/rls/**) — hoặc không đọc được danh sách (an toàn: chạy). Chỉ deploy-staging
#   dùng để quyết định chạy job RLS token thật trên staging; KHÔNG đổi nghĩa/cách tính khong_anh_huong_app.
#   cham_function=true ⇔ có file khớp CHAM_FUNCTION (supabase/functions/**) — hoặc không đọc được danh sách. ci.yml dùng để deploy Edge
#   Function của chính PR lên staging trước khi e2e (v3.15); deploy-staging vẫn deploy lại sau merge.
#   cham_migration=true ⇔ có file khớp CHAM_MIGRATION (supabase/migrations/**) — hoặc không đọc được danh sách. ci.yml dùng để áp migration
#   của chính PR lên staging trước khi e2e (v3.17: giao diện của PR cần schema mới; đã áp thì db push không làm gì; deploy-staging áp lại sau merge).
# Sửa chính file này, ci.yml hay deploy-*.yml đều không khớp mẫu → tự chạy đủ. Không có ngoại lệ theo tên nhánh (PR release chỉ tài liệu
# cũng bỏ qua: job kiem-tra của deploy-prod chấp nhận job rỗng cùng tên, v3.6.0/v3.6.1 đã chứng minh).
# Biến vào: GH_TOKEN, REPO, EVENT (pull_request | push), SO_PR (PR), BEFORE + SHA (push). Ghi GITHUB_OUTPUT và GITHUB_STEP_SUMMARY.
set -u
# 9/12/2026: bo-cai/ (bộ cài cho đơn vị khác — docs/BO-CAI.md) là sản phẩm riêng, có workflow riêng bo-cai.yml (lint, unit test, dựng Setup-HTQTNV.exe);
# không nằm trong bản build của web app nên không cần build frontend, RLS, e2e.
KHONG_ANH_HUONG='^docs/|\.md$|^bo-cai/|^\.github/workflows/(backup-dinh-ky|canh-bao|hoc-quy-tac|bo-cai)\.yml$'
CHAM_RLS='^supabase/|^tests/rls/'
CHAM_FUNCTION='^supabase/functions/'
CHAM_MIGRATION='^supabase/migrations/'
# can_rls (25/11/2026, chủ dự án duyệt): job "Áp migration + lint schema" (test RLS cục bộ) chỉ cần khi đổi CSDL, test RLS, script nạp
# dữ liệu hoặc chính CI. PR chỉ sửa giao diện bỏ job đó; e2e vẫn chạy trên Supabase cục bộ. Không đọc được danh sách → true (chạy đủ).
CAN_RLS_MAU='^supabase/|^tests/rls/|^scripts/|^\.github/'
KQ=false; LY_DO=''; FILES=''; RLS=true; HAM=true; MIG=true; CAN_RLS=true

lay_files_pr() {
  local mong_doi
  mong_doi=$(gh api "repos/$REPO/pulls/$SO_PR" --jq '.changed_files' 2>/dev/null) || { LY_DO='không đọc được PR'; return 1; }
  FILES=$(gh api "repos/$REPO/pulls/$SO_PR/files?per_page=100" --paginate --jq '.[].filename' 2>/dev/null) || { LY_DO='không đọc được danh sách file PR'; return 1; }
  local so; so=$(printf '%s\n' "$FILES" | grep -c . || true)
  [ "$so" -gt 0 ] || { LY_DO='PR không có file đổi'; return 1; }
  [ "$so" -eq "$mong_doi" ] || { LY_DO="lấy $so/$mong_doi file (không đủ)"; return 1; }
}
lay_files_push() {
  case "${BEFORE:-}" in ''|0000000000000000000000000000000000000000) LY_DO='không có commit trước để so sánh'; return 1;; esac
  FILES=$(gh api "repos/$REPO/compare/$BEFORE...$SHA?per_page=100" --paginate --jq '.files[].filename' 2>/dev/null) || { LY_DO='không đọc được compare'; return 1; }
  local so; so=$(printf '%s\n' "$FILES" | grep -c . || true)
  [ "$so" -gt 0 ] || { LY_DO='compare không có file đổi'; return 1; }
  [ "$so" -lt 300 ] || { LY_DO='compare chạm trần 300 file (không chắc đủ)'; return 1; } # API compare tối đa 300 file
}

if [ "${EVENT:-}" = pull_request ]; then lay_files_pr; else lay_files_push; fi
if [ -z "$LY_DO" ]; then
  NGOAI=$(printf '%s\n' "$FILES" | grep -v -E "$KHONG_ANH_HUONG" || true)
  if [ -z "$NGOAI" ]; then KQ=true; LY_DO='mọi file đổi đều không ảnh hưởng app'; else LY_DO="có file ảnh hưởng app"; fi
  if printf '%s
' "$FILES" | grep -q -E "$CHAM_RLS"; then RLS=true; else RLS=false; fi
  if printf '%s
' "$FILES" | grep -q -E "$CHAM_FUNCTION"; then HAM=true; else HAM=false; fi
  if printf '%s
' "$FILES" | grep -q -E "$CHAM_MIGRATION"; then MIG=true; else MIG=false; fi
  if printf '%s\n' "$FILES" | grep -q -E "$CAN_RLS_MAU"; then CAN_RLS=true; else CAN_RLS=false; fi
fi
echo "khong_anh_huong_app=$KQ" >> "${GITHUB_OUTPUT:-/dev/null}"
echo "can_rls=$CAN_RLS" >> "${GITHUB_OUTPUT:-/dev/null}"
echo "cham_rls=$RLS" >> "${GITHUB_OUTPUT:-/dev/null}"
echo "cham_function=$HAM" >> "${GITHUB_OUTPUT:-/dev/null}"
echo "cham_migration=$MIG" >> "${GITHUB_OUTPUT:-/dev/null}"
{
  echo "### Phân loại thay đổi: khong_anh_huong_app=**$KQ** — $LY_DO · cham_rls=**$RLS** · cham_function=**$HAM** · cham_migration=**$MIG** · can_rls=**$CAN_RLS**"
  echo '```'; printf '%s\n' "${FILES:-(không đọc được danh sách file)}"; echo '```'
  [ -n "${NGOAI:-}" ] && { echo 'File ảnh hưởng app:'; echo '```'; printf '%s\n' "$NGOAI"; echo '```'; }
} | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"
exit 0
