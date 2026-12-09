// Dựng GÓI SẢN PHẨM cho bộ cài (docs/BO-CAI.md mục 12): giao diện dựng sẵn có chỗ giữ, toàn bộ migration, mã ba Edge Function, mã nguồn nén.
//   node bo-cai/san-pham/dung.mjs            (cần đã `npm ci` trong frontend/)
// Kết quả: bo-cai/ket-xuat-tam/san-pham/ { san-pham.json, giao-dien/, csdl/, ham/, ma-nguon.zip } — electron-builder chép nguyên thư mục vào tệp cài.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { DU_AN, KHOA_CONG_KHAI, TRUONG_HTML, choGiu, MAY_CHU_GIAY_PHEP, HAM } = require('../src/chung/cho-giu.cjs');

const DAY = dirname(fileURLToPath(import.meta.url));        // bo-cai/san-pham
const GOC = join(DAY, '..', '..');                           // gốc kho mã
const RA = join(DAY, '..', 'ket-xuat-tam', 'san-pham');
const chay = (lenh, doiSo, tuyChon = {}) => {
  const r = spawnSync(lenh, doiSo, { stdio: 'inherit', shell: process.platform === 'win32', ...tuyChon });
  if (r.status !== 0) throw new Error(`Lệnh "${lenh} ${doiSo.join(' ')}" thất bại (mã ${r.status}).`);
};
const bam = (duLieu) => createHash('sha256').update(duLieu).digest('hex');
const tepTrong = (thuMuc, goc = thuMuc) => readdirSync(thuMuc, { withFileTypes: true }).flatMap((m) => (m.isDirectory() ? tepTrong(join(thuMuc, m.name), goc)
  : [join(thuMuc, m.name).slice(goc.length + 1).replaceAll('\\', '/')]));

// Phiên bản = số ở mục cuối của CHANGELOG ("## 119. v3.40.0 — …"); commit lấy từ git (không có thì để trống).
function phienBan() {
  const ds = [...readFileSync(join(GOC, 'CHANGELOG.md'), 'utf8').matchAll(/^## \d+\. (v\d+\.\d+\.\d+)/gm)];
  if (!ds.length) throw new Error('Không đọc được số phiên bản từ CHANGELOG.md.');
  const r = spawnSync('git', ['-C', GOC, 'rev-parse', 'HEAD'], { encoding: 'utf8' });
  return { phienBan: ds.at(-1)[1], commit: r.status === 0 ? r.stdout.trim() : '' };
}

function dungGiaoDien() {
  const env = { ...process.env, BAN_SAN_PHAM: '1', BASE_PATH: '/', VITE_SUPABASE_URL: `https://${DU_AN}.supabase.co`, VITE_SUPABASE_ANON_KEY: KHOA_CONG_KHAI,
    VITE_GIAY_PHEP_MAY_CHU: MAY_CHU_GIAY_PHEP.join(','), VITE_GIAY_PHEP_MA_CAI_DAT: '' };
  for (const k of TRUONG_HTML) env[k] = choGiu(k);
  delete env.VITE_DV_PHONG;   // danh sách phòng chỉ lấy từ cau-hinh.js; thiếu thì là mặc định
  chay('npx', ['vite', 'build'], { cwd: join(GOC, 'frontend'), env });
}

function chepGiaoDien({ phienBan: pb, commit }, lucDung) {
  const dich = join(RA, 'giao-dien');
  cpSync(join(GOC, 'frontend', 'dist'), dich, { recursive: true });
  // Ảnh riêng của tỉnh Cao Bằng → ảnh trung tính của sản phẩm (đơn vị thay biểu trưng của mình lúc cài hoặc về sau).
  for (const t of ['logo-cao-bang.png', 'ban-gioc-thanh-dau.jpg', 'co-dang.svg', 'co-to-quoc.svg', 'README.md']) rmSync(join(dich, 'brand', t), { force: true });
  cpSync(join(DAY, 'tai-nguyen', 'brand'), join(dich, 'brand'), { recursive: true });
  writeFileSync(join(dich, 'phien-ban.json'), JSON.stringify({ phien_ban: pb, commit, build_luc: lucDung }) + '\n');
  // Cloudflare Pages: tiêu đề an toàn cho mọi trang; tệp cấu hình không lưu đệm lâu (đơn vị sửa là có hiệu lực ngay).
  writeFileSync(join(dich, '_headers'), ['/*', '  X-Frame-Options: DENY', '  X-Content-Type-Options: nosniff', '  Referrer-Policy: same-origin', '',
    '/cau-hinh.js', '  Cache-Control: no-cache', '', '/assets/*', '  Cache-Control: public, max-age=31536000, immutable', ''].join('\n'));
  // Kiểm: trang có thẻ nạp cau-hinh.js và đủ chỗ giữ; gói mã không còn tên riêng của hệ thống gốc ở trang HTML.
  const html = readFileSync(join(dich, 'index.html'), 'utf8');
  if (!html.includes('<script src="/cau-hinh.js"></script>')) throw new Error('index.html của bản sản phẩm thiếu thẻ nạp cau-hinh.js (BAN_SAN_PHAM=1 chưa có hiệu lực?).');
  if (!html.includes('<html lang="vi" class="ban-san-pham">')) throw new Error('index.html của bản sản phẩm thiếu lớp ban-san-pham ở thẻ html.');
  for (const k of TRUONG_HTML.filter((t) => t !== 'VITE_DV_DIA_DANH')) if (!html.includes(choGiu(k))) throw new Error(`index.html của bản sản phẩm thiếu chỗ giữ ${choGiu(k)}.`);
  if (!html.includes(`https://${DU_AN}.supabase.co`)) throw new Error('Chính sách nội dung của bản sản phẩm thiếu địa chỉ máy chủ dữ liệu giữ chỗ.');
  if (/Tỉnh ủy|Cao Bằng/.test(html)) throw new Error('index.html của bản sản phẩm còn tên riêng của hệ thống gốc.');
  return tepTrong(dich);
}

function chepCsdl() {
  const nguon = join(GOC, 'supabase', 'migrations');
  const ds = readdirSync(nguon).filter((t) => /^\d{4}_[\w-]+\.sql$/.test(t)).sort();
  if (!ds.length) throw new Error('Không thấy migration nào.');
  mkdirSync(join(RA, 'csdl'), { recursive: true });
  const bang = ds.map((tep) => {
    const nd = readFileSync(join(nguon, tep));
    writeFileSync(join(RA, 'csdl', tep), nd);
    const [, so, ten] = tep.match(/^(\d{4})_([\w-]+)\.sql$/);
    return { tep, phienBan: so, ten, kichThuoc: nd.length, bam: bam(nd) };
  });
  ds.forEach((t, i) => { if (Number(t.slice(0, 4)) !== i + 1) throw new Error(`Migration không liền số ở ${t} (bộ cài áp theo thứ tự, không được thiếu).`); });
  return bang;
}

function chepHam() {
  for (const ten of HAM) {
    const nguon = join(GOC, 'supabase', 'functions', ten);
    if (!existsSync(join(nguon, 'index.ts'))) throw new Error(`Thiếu Edge Function ${ten}.`);
    cpSync(nguon, join(RA, 'ham', ten), { recursive: true });
  }
  return HAM.map((ten) => ({ ten, tep: tepTrong(join(RA, 'ham', ten)).sort() }));
}

// Mã nguồn bàn giao: toàn bộ hệ thống (giao diện, cơ sở dữ liệu, hàm, tài liệu, kiểm thử) — không gồm bộ cài và hàm cấp phép của hệ thống gốc.
function nenMaNguon() {
  const tep = join(RA, 'ma-nguon.zip');
  const r = spawnSync('git', ['-C', GOC, 'archive', '--format=zip', '-o', tep, 'HEAD', '--', 'frontend', 'supabase', 'docs', 'scripts', 'tests', 'package.json',
    'package-lock.json', 'eslint.config.js', 'README.md', 'CHANGELOG.md', 'CLAUDE.md', '.gitignore', ':(exclude)supabase/functions/bo-cai-uy-quyen',
    ':(exclude)docs/anh-man-hinh', ':(exclude)docs/ui-ux'], { stdio: 'inherit' });   // bỏ ảnh chụp và bản vẽ thử (nặng, không cần để dựng lại)
  if (r.status !== 0) throw new Error('Không nén được mã nguồn (git archive).');
  return statSync(tep).size;
}

const lucDung = new Date().toISOString();
const pb = phienBan();
rmSync(RA, { recursive: true, force: true });
mkdirSync(RA, { recursive: true });
if (!process.argv.includes('--bo-qua-dung-giao-dien')) dungGiaoDien();
const giaoDien = chepGiaoDien(pb, lucDung);
const csdl = chepCsdl();
const ham = chepHam();
const maNguon = nenMaNguon();
const banKe = { ten: 'HTQTNV', ...pb, lucDung, choGiu: { duAn: DU_AN, khoaCongKhai: KHOA_CONG_KHAI, truongHtml: TRUONG_HTML }, mayChuGiayPhep: MAY_CHU_GIAY_PHEP,
  giaoDien: { soTep: giaoDien.length, tepHtml: giaoDien.filter((t) => t.endsWith('.html')).length }, csdl, ham, maNguon: { tep: 'ma-nguon.zip', kichThuoc: maNguon } };
writeFileSync(join(RA, 'san-pham.json'), JSON.stringify(banKe, null, 1) + '\n');
console.log(`Gói sản phẩm ${pb.phienBan} (${pb.commit.slice(0, 7)}): ${giaoDien.length} tệp giao diện, ${csdl.length} migration, ${ham.length} hàm, mã nguồn ${(maNguon / 1e6).toFixed(1)} MB → ${RA}`);
