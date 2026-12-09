// Áp cơ sở dữ liệu của sản phẩm lên dự án Supabase của đơn vị: chạy lại TOÀN BỘ migration của hệ thống theo đúng thứ tự (cách hệ thống gốc đã được
// dựng), mỗi tệp một lời gọi. Mỗi lời gọi gồm nội dung tệp và dòng ghi nhận phiên bản vào supabase_migrations.schema_migrations — cùng một giao dịch,
// nên tệp nào lỗi thì không để lại gì và chạy lại là làm tiếp từ tệp đó (cũng là bảng mà công cụ Supabase của đơn vị dùng về sau).
// Thuần logic: chaySql(sql) → mảng dòng, docTep(tep) → Buffer được truyền vào — có unit test.
'use strict';
const { createHash } = require('node:crypto');

const TAO_BANG_GHI_NHAN = `CREATE SCHEMA IF NOT EXISTS supabase_migrations;
CREATE TABLE IF NOT EXISTS supabase_migrations.schema_migrations (version text NOT NULL PRIMARY KEY, statements text[], name text);`;
const DOC_DA_AP = 'SELECT version FROM supabase_migrations.schema_migrations ORDER BY version';

// Chuỗi → hằng chuỗi SQL (standard_conforming_strings = on: chỉ cần nhân đôi dấu nháy đơn). Ký tự rỗng (mã 0) không có trong chuỗi SQL hợp lệ.
function chuoiSql(s) {
  const v = String(s ?? '');
  if (v.includes('\0')) throw new Error('Chuỗi chứa ký tự không hợp lệ.');
  return `'${v.replace(/'/g, "''")}'`;
}

class LoiCsdl extends Error {
  constructor(thongBao, { tep = '', goc = '' } = {}) { super(thongBao); this.name = 'LoiCsdl'; this.tep = tep; this.goc = goc; this.loai = 'csdl'; }
}

// apCsdl({ chaySql, ds, docTep, bao, cho, thuLai, choMs }) — ds: bảng kê csdl của san-pham.json [{ tep, phienBan, ten, bam }].
// bao({ thuTu, tong, tep, boQua }) sau mỗi tệp. Trả { tong, moi, daCo }.
// Trục trặc tạm thời (mạng, máy chủ bận — lỗi loai 'mang'): chờ rồi thử lại tối đa thuLai lần. Lời gọi có thể ĐÃ chạy xong mà mất câu trả lời, nên
// trước khi gửi lại luôn đọc bảng ghi nhận: phiên bản đã có thì coi như xong, không gửi lần hai.
async function apCsdl({ chaySql, ds, docTep, bao = () => {}, cho = (ms) => new Promise((r) => setTimeout(r, ms)), thuLai = 2, choMs = 5000 }) {
  if (!Array.isArray(ds) || !ds.length) throw new LoiCsdl('Gói sản phẩm không có tệp cơ sở dữ liệu nào.');
  const docDaAp = async () => new Set(((await chaySql(DOC_DA_AP)) || []).map((d) => String(d.version)));
  await chaySql(TAO_BANG_GHI_NHAN);
  const daAp = await docDaAp();
  let moi = 0;
  for (const [i, m] of ds.entries()) {
    if (daAp.has(m.phienBan)) { bao({ thuTu: i + 1, tong: ds.length, tep: m.tep, boQua: true }); continue; }
    const nd = docTep(m.tep);
    if (m.bam && createHash('sha256').update(nd).digest('hex') !== m.bam) throw new LoiCsdl(`Tệp ${m.tep} trong bộ cài bị hỏng. Hãy tải lại bộ cài.`, { tep: m.tep });
    const sql = `${nd.toString('utf8')}\n;\nINSERT INTO supabase_migrations.schema_migrations (version, name) VALUES (${chuoiSql(m.phienBan)}, ${chuoiSql(m.ten)}) ON CONFLICT (version) DO NOTHING;`;
    for (let lan = 0; ; lan++) {
      try { await chaySql(sql); break; } catch (e) {
        if (e?.loai === 'mang' && lan < thuLai) {
          await cho(choMs * (lan + 1));
          try { if ((await docDaAp()).has(m.phienBan)) break; } catch { /* vẫn chưa gọi được: gửi lại ở vòng sau */ }
          continue;
        }
        if (e?.loai === 'mang' || e?.loai === 'quyen') throw e;   // mạng, quyền: giữ nguyên câu báo để người cài xử lý rồi chạy lại
        throw new LoiCsdl(`Không áp được phần cơ sở dữ liệu ${m.tep}. Bấm chạy lại; nếu vẫn lỗi, gửi báo cáo cho đơn vị cung cấp bộ cài.`, { tep: m.tep, goc: String(e?.goc || e?.message || e) });
      }
    }
    moi += 1;
    bao({ thuTu: i + 1, tong: ds.length, tep: m.tep });
  }
  return { tong: ds.length, moi, daCo: ds.length - moi };
}

module.exports = { apCsdl, chuoiSql, LoiCsdl, TAO_BANG_GHI_NHAN, DOC_DA_AP };
