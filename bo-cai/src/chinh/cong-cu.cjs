// Công cụ đi kèm bộ cài: Node.js và wrangler (công cụ chính hãng của Cloudflare). Trong tệp Setup-HTQTNV.exe chúng nằm gọn trong MỘT tệp nén
// (resources/cong-cu.zip) để tệp cài bung nhanh; lần chạy đầu bộ cài giải nén vào thư mục dữ liệu của mình rồi dùng lại các lần sau.
// Wrangler được chạy trong môi trường riêng: thư mục cấu hình riêng (không đụng tới wrangler người dùng tự cài, nếu có), không gửi số liệu
// sử dụng, không đọc biến môi trường Cloudflare có sẵn trên máy.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const childProcess = require('node:child_process');
const { THOI_GIAN } = require('../chung/cau-hinh.cjs');

const BO_BIEN = ['ELECTRON_RUN_AS_NODE', 'NODE_OPTIONS', 'CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_API_KEY', 'CLOUDFLARE_EMAIL', 'CLOUDFLARE_ACCOUNT_ID',
  'CF_API_TOKEN', 'CF_API_KEY', 'CF_EMAIL', 'CF_ACCOUNT_ID', 'WRANGLER_LOG', 'WRANGLER_LOG_PATH'];

// tuyChon: { thuMucDuLieu, thuMucTaiNguyen, thuMucPhatTrien, phienBan, nhatKy, spawn? }
function taoCongCu({ thuMucDuLieu, thuMucTaiNguyen, thuMucPhatTrien, phienBan, nhatKy, spawn = childProcess.spawn }) {
  const laWindows = process.platform === 'win32';
  const dich = path.join(thuMucDuLieu, `cong-cu-${phienBan}`);
  const danhDau = path.join(dich, 'da-giai-nen.txt');
  const thuMucCauHinh = path.join(thuMucDuLieu, 'wrangler-cau-hinh');
  const thuMucNha = path.join(thuMucDuLieu, 'wrangler-nha');
  const thuMucLamViec = path.join(thuMucDuLieu, 'lam-viec');
  const coWrangler = (goc) => fs.existsSync(path.join(goc, 'node_modules', 'wrangler', 'package.json'));

  function goc() {
    if (fs.existsSync(danhDau) && coWrangler(dich)) return { thuMuc: dich, node: path.join(dich, laWindows ? 'node.exe' : 'node') };
    if (thuMucPhatTrien && coWrangler(thuMucPhatTrien)) return { thuMuc: thuMucPhatTrien, node: process.env.BO_CAI_NODE || 'node' };   // chạy thử từ mã nguồn
    return null;
  }
  const daSan = () => Boolean(goc());

  const chay = (lenh, thamSo, tuyChon = {}) => new Promise((xong) => {
    let ra = '';
    let con;
    try { con = spawn(lenh, thamSo, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], ...tuyChon }); } catch (e) { xong({ ma: -2, ra: String(e?.message || e) }); return; }
    const nhan = (d) => { ra += d.toString('utf8'); };
    con.stdout?.on('data', nhan);
    con.stderr?.on('data', nhan);
    con.on('error', (e) => xong({ ma: -2, ra: ra + String(e?.message || e) }));
    con.on('close', (ma) => xong({ ma, ra }));
  });

  // Giải nén cong-cu.zip (một lần). Windows 10 trở lên có sẵn tar.exe trong System32, đọc được tệp zip.
  async function chuanBi(baoTienDo = () => {}) {
    if (daSan()) return goc();
    const zip = path.join(thuMucTaiNguyen, 'cong-cu.zip');
    if (!fs.existsSync(zip)) throw new Error('Bộ cài thiếu tệp công cụ (cong-cu.zip). Hãy tải lại tệp cài.');
    baoTienDo('Đang chuẩn bị công cụ đi kèm (chỉ làm ở lần chạy đầu)…');
    // Giải nén thẳng vào thư mục đích; tệp đánh dấu ghi SAU CÙNG nên lần giải nén dở dang không bao giờ được coi là xong. Không đổi tên thư mục
    // sau khi giải nén: trình diệt vi-rút đang quét hàng nghìn tệp mới dễ làm lệnh đổi tên hỏng.
    fs.rmSync(dich, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
    fs.mkdirSync(dich, { recursive: true });
    const kq = laWindows
      ? await chay(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe'), ['-xf', zip, '-C', dich])
      : await chay('unzip', ['-q', zip, '-d', dich]);
    if (kq.ma !== 0) { nhatKy.loi('giải nén công cụ lỗi', kq.ma, kq.ra.slice(-600)); throw new Error('Không giải nén được công cụ đi kèm. Hãy kiểm tra dung lượng đĩa rồi chạy lại.'); }
    if (!coWrangler(dich)) throw new Error('Tệp công cụ đi kèm không đủ thành phần. Hãy tải lại tệp cài.');
    fs.writeFileSync(danhDau, new Date().toISOString());
    nhatKy.tin('đã giải nén công cụ vào', dich);
    return goc();
  }

  function moiTruong(them = {}) {
    const env = { ...process.env };
    for (const k of BO_BIEN) delete env[k];
    // Wrangler ưu tiên thư mục cũ ~/.wrangler nếu máy có sẵn: đổi cả thư mục nhà để bộ cài không đọc, không ghi phiên Cloudflare của người dùng.
    return {
      ...env, HOME: thuMucNha, USERPROFILE: thuMucNha, XDG_CONFIG_HOME: thuMucCauHinh, XDG_CACHE_HOME: path.join(thuMucNha, 'dem'),
      XDG_DATA_HOME: path.join(thuMucNha, 'du-lieu'), XDG_STATE_HOME: path.join(thuMucNha, 'trang-thai'),
      WRANGLER_SEND_METRICS: 'false', NO_COLOR: '1', FORCE_COLOR: '0', ...them,
    };
  }

  // Chạy wrangler. Trả { xong: Promise<{ ma, ra, hetGio?, daHuy? }>, daDung: Promise<void>, huy() }. khiCoChu(doanMoi, toanBo) gọi mỗi khi
  // wrangler in thêm. `xong` có kết quả ngay khi hết giờ; `daDung` chỉ xong khi tiến trình con đã thật sự kết thúc (cổng tạm đã được trả lại).
  function chayWrangler(thamSo, { env = {}, toiDaMs = THOI_GIAN.wranglerMs, khiCoChu } = {}) {
    const g = goc();
    if (!g) throw new Error('Công cụ đi kèm chưa sẵn sàng.');
    for (const t of [thuMucCauHinh, thuMucNha, thuMucLamViec]) fs.mkdirSync(t, { recursive: true });
    const goi = path.join(g.thuMuc, 'node_modules', 'wrangler');
    const cli = path.join(goi, 'wrangler-dist', 'cli.js');
    // Gọi thẳng tệp chính của wrangler (đúng như tệp bin của nó làm) để chỉ có MỘT tiến trình — dừng giữa chừng không để sót tiến trình con.
    const doiSo = fs.existsSync(cli) ? ['--no-warnings', '--experimental-vm-modules', cli, ...thamSo] : [path.join(goi, 'bin', 'wrangler.js'), ...thamSo];
    let ra = '';
    let con;
    let daHuy = false;
    let baoDaDung;
    const daDung = new Promise((tra) => { baoDaDung = tra; });
    const xong = new Promise((tra) => {
      try { con = spawn(g.node, doiSo, { cwd: thuMucLamViec, env: moiTruong(env), windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { baoDaDung(); tra({ ma: -2, ra: String(e?.message || e) }); return; }
      const hen = setTimeout(() => { huy(); tra({ ma: -1, ra, hetGio: true }); }, toiDaMs);
      const nhan = (d) => { const s = d.toString('utf8'); ra += s; try { khiCoChu?.(s, ra); } catch (e) { nhatKy.loi('khiCoChu lỗi', e); } };
      con.stdout?.on('data', nhan);
      con.stderr?.on('data', nhan);
      con.on('error', (e) => { clearTimeout(hen); baoDaDung(); tra({ ma: -2, ra: ra + String(e?.message || e) }); });
      con.on('close', (ma) => { clearTimeout(hen); baoDaDung(); tra({ ma: daHuy && ma === null ? -3 : ma, ra, daHuy }); });
    });
    function huy() {
      if (!con || con.exitCode !== null || daHuy) return;
      daHuy = true;
      if (laWindows && con.pid) { try { childProcess.spawn('taskkill', ['/pid', String(con.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' }); } catch { /* thử cách dưới */ } }
      try { con.kill(); } catch { /* đã dừng */ }
    }
    return { xong, daDung, huy };
  }

  const phienBanWrangler = async () => { const k = await chayWrangler(['--version'], { toiDaMs: 60000 }).xong; return k.ma === 0 ? k.ra.trim().split(/\r?\n/).pop() : null; };
  const phienBanNode = async () => { const g = goc(); if (!g) return null; const k = await chay(g.node, ['--version']); return k.ma === 0 ? k.ra.trim() : null; };

  return { chuanBi, daSan, chayWrangler, phienBanWrangler, phienBanNode, thuMucCauHinh, thuMucLamViec, moiTruong };
}

module.exports = { taoCongCu };
