// Phần "máy" của lượt cài thử (thu-cai.mjs): đọc địa chỉ và khoá của Supabase cục bộ, chạy lệnh SQL qua cổng pg-meta (cùng kiểu thực thi với
// Management API database/query mà bộ cài dùng trên dự án thật), phục vụ thư mục giao diện như Cloudflare Pages, mở trình duyệt.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

// Địa chỉ và khoá của Supabase cục bộ. Bản CLI mới in khoá kiểu mới (PUBLISHABLE_KEY / SECRET_KEY), bản cũ in ANON_KEY / SERVICE_ROLE_KEY — nhận cả hai.
export function docSupabase(duAn) {
  const r = spawnSync('supabase', ['status', '-o', 'json', '--workdir', duAn], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`supabase status lỗi: ${r.stderr || r.stdout}`);
  const s = JSON.parse(r.stdout.slice(r.stdout.indexOf('{'), r.stdout.lastIndexOf('}') + 1));
  if (!s.API_URL) throw new Error('supabase status không trả API_URL.');
  return { url: s.API_URL, congKhai: [s.ANON_KEY, s.PUBLISHABLE_KEY].filter(Boolean), dichVu: [s.SERVICE_ROLE_KEY, s.SECRET_KEY].filter(Boolean) };
}

// Địa chỉ pg-meta gọi thẳng vào thùng chứa (khi cổng chung của Supabase cục bộ không mở đường /pg/).
function pgMetaTrucTiep() {
  const ten = spawnSync('docker', ['ps', '--filter', 'name=supabase_pg_meta_', '--format', '{{.Names}}'], { encoding: 'utf8' }).stdout?.trim().split('\n').filter(Boolean)[0];
  if (!ten) return null;
  const ip = spawnSync('docker', ['inspect', '-f', '{{range .NetworkSettings.Networks}}{{.IPAddress}} {{end}}', ten], { encoding: 'utf8' }).stdout?.trim().split(/\s+/)[0];
  return ip ? `http://${ip}:8080/query` : null;
}

// → chaySql(sql): chạy một câu lệnh (nhiều lệnh, một giao dịch) bằng vai postgres như trên dự án thật; trả mảng dòng của lệnh cuối có dòng.
export async function taoChaySql(sb) {
  const ungVien = sb.dichVu.map((k) => ({ url: `${sb.url}/pg/query`, dau: { apikey: k, Authorization: `Bearer ${k}` } }));
  const thang = pgMetaTrucTiep();
  if (thang) ungVien.push({ url: thang, dau: {} });
  const goi = async (u, sql) => {
    const tl = await fetch(u.url, { method: 'POST', headers: { ...u.dau, 'Content-Type': 'application/json' }, body: JSON.stringify({ query: sql }) });
    const chu = await tl.text();
    let dl = null;
    try { dl = chu ? JSON.parse(chu) : []; } catch { /* không phải JSON */ }
    return { ok: tl.ok, ma: tl.status, dl, chu };
  };
  let chon = null;
  const daThu = [];
  for (const u of ungVien) {
    try {
      const k = await goi(u, 'SELECT 1 AS mot');
      if (k.ok && Array.isArray(k.dl) && k.dl[0]?.mot === 1) { chon = u; break; }
      daThu.push(`${u.url}: mã ${k.ma} ${k.chu.slice(0, 160)}`);
    } catch (e) { daThu.push(`${u.url}: ${e.message}`); }
  }
  if (!chon) throw new Error(`Không tìm được cổng chạy lệnh của Supabase cục bộ:\n  ${daThu.join('\n  ')}`);
  const vai = await goi(chon, 'SET ROLE postgres; SELECT current_user AS vai, session_user AS phien');
  console.log(`  cổng chạy lệnh: ${chon.url} (${JSON.stringify(vai.dl?.[0] || vai.chu.slice(0, 120))})`);
  return async (sql) => {
    const k = await goi(chon, `SET ROLE postgres;\n${sql}`);
    if (!k.ok) throw Object.assign(new Error(`Cổng chạy lệnh trả mã ${k.ma}`), { goc: String(k.dl?.message || k.dl?.error || k.chu).slice(0, 1200) });
    return Array.isArray(k.dl) ? k.dl : [];
  };
}

// Phục vụ thư mục tĩnh như Cloudflare Pages: "/X" → X.html nếu có; thư mục → index.html của nó; đường dẫn lạ → index.html gốc (không có 404.html).
const KIEU = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.pdf': 'application/pdf' };
export function phucVu(thuMuc, cong) {
  const goc = path.resolve(thuMuc);
  const may = http.createServer((yc, tl) => {
    const duong = decodeURIComponent(new URL(yc.url, 'http://x').pathname);
    const tep = [duong, `${duong}.html`, path.join(duong, 'index.html'), '/index.html'].map((d) => path.join(goc, d))
      .find((t) => t.startsWith(goc) && fs.existsSync(t) && fs.statSync(t).isFile());
    if (!tep) { tl.writeHead(404); tl.end(); return; }
    tl.writeHead(200, { 'Content-Type': KIEU[path.extname(tep)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(tep).pipe(tl);
  });
  return new Promise((xong, loi) => { may.once('error', loi); may.listen(cong, '127.0.0.1', () => xong(may)); });
}

// Mở trình duyệt: Chrome của máy (có sẵn trên máy dựng của GitHub); không có thì Chromium của Playwright.
export async function moTrinhDuyet(chromium) {
  try { return await chromium.launch({ channel: 'chrome' }); } catch (e) {
    console.log(`  không mở được Chrome của máy (${String(e.message).split('\n')[0]}); dùng Chromium của Playwright.`);
    return chromium.launch();
  }
}

// Ngữ cảnh trình duyệt mới (kho lưu trống). giayPhep: câu trả lời của máy chủ giấy phép cho ngữ cảnh này — trả tại chỗ, không gọi ra ngoài.
// Trả { nc, trang, hoi } — hoi: các thân yêu cầu trang đã gửi cho máy chủ giấy phép.
export async function moNguCanh(trinhDuyet, giayPhep, loiTrang) {
  const nc = await trinhDuyet.newContext({ viewport: { width: 1280, height: 800 }, locale: 'vi-VN' });
  const hoi = [];
  await nc.route('**/functions/v1/bo-cai-uy-quyen', async (r) => {
    const dau = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
    if (r.request().method() === 'OPTIONS') { await r.fulfill({ status: 204, headers: dau }); return; }
    hoi.push(JSON.parse(r.request().postData() || '{}'));
    await r.fulfill({ status: 200, contentType: 'application/json', headers: dau, body: JSON.stringify({ ok: true, ...giayPhep }) });
  });
  const trang = await nc.newPage();
  trang.on('pageerror', (e) => loiTrang.push(`lỗi trang: ${e.message}`));
  trang.on('console', (m) => { if (m.type() === 'error') loiTrang.push(m.text()); });
  return { nc, trang, hoi };
}

// Ảnh chụp: bản đủ (tệp lưu của lượt chạy) và bản nhỏ in ra nhật ký.
export async function chup(trang, thuMuc, ten) {
  await trang.screenshot({ path: path.join(thuMuc, `${ten}.png`) });
  await trang.screenshot({ path: path.join(thuMuc, `nho-${ten}.jpg`), type: 'jpeg', quality: 45, scale: 'css' });
}
