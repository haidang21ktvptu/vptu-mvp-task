// Chạy wrangler GIẢ (một tệp cli.js in lại tham số và môi trường) bằng Node thật, để thử đúng đường khởi chạy, giới hạn thời gian và việc dừng.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { taoCongCu } = require('../src/chinh/cong-cu.cjs');
const { thuMucTam, nhatKyGia } = require('./tro-giup.cjs');

const CLI_GIA = `
const viec = process.argv[2];
if (viec === '--version') { console.log(' ⛅️ wrangler giả'); console.log('9.9.9'); }
else if (viec === 'moi-truong') console.log(JSON.stringify({ thamSo: process.argv.slice(2), cwd: process.cwd(), nha: require('node:os').homedir(), env: Object.fromEntries(['XDG_CONFIG_HOME', 'CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID', 'WRANGLER_SEND_METRICS', 'NODE_OPTIONS'].map((k) => [k, process.env[k] ?? null])) }));
else if (viec === 'cho') { console.log('Visit this link to authenticate: https://dash.cloudflare.com/oauth2/auth?a=1'); setInterval(() => {}, 1000); }
else if (viec === 'loi') { console.error('✘ [ERROR] hỏng'); process.exit(7); }
`;

function dung(t) {
  const duLieu = thuMucTam(t);
  const phatTrien = thuMucTam(t);
  const goi = path.join(phatTrien, 'node_modules', 'wrangler');
  fs.mkdirSync(path.join(goi, 'wrangler-dist'), { recursive: true });
  fs.writeFileSync(path.join(goi, 'package.json'), '{"name":"wrangler","version":"9.9.9"}');
  fs.writeFileSync(path.join(goi, 'wrangler-dist', 'cli.js'), CLI_GIA);
  const cu = { node: process.env.BO_CAI_NODE, khoa: process.env.CLOUDFLARE_API_TOKEN, lua: process.env.NODE_OPTIONS };
  process.env.BO_CAI_NODE = process.execPath;
  process.env.CLOUDFLARE_API_TOKEN = 'khoa-co-san-tren-may';
  t.after(() => { for (const [k, v] of [['BO_CAI_NODE', cu.node], ['CLOUDFLARE_API_TOKEN', cu.khoa], ['NODE_OPTIONS', cu.lua]]) { if (v === undefined) delete process.env[k]; else process.env[k] = v; } });
  return { duLieu, congCu: taoCongCu({ thuMucDuLieu: duLieu, thuMucTaiNguyen: duLieu, thuMucPhatTrien: phatTrien, phienBan: '0.0.0', nhatKy: nhatKyGia() }) };
}

test('phiên bản Node và wrangler đọc được', async (t) => {
  const { congCu } = dung(t);
  assert.equal(congCu.daSan(), true);
  assert.equal(await congCu.phienBanNode(), process.version);
  assert.equal(await congCu.phienBanWrangler(), '9.9.9');
});

test('wrangler chạy trong môi trường riêng: thư mục cấu hình và thư mục nhà của bộ cài, không đọc khoá Cloudflare có sẵn trên máy', async (t) => {
  const { congCu, duLieu } = dung(t);
  const k = await congCu.chayWrangler(['moi-truong', 'pages', 'project', 'list'], { env: { CLOUDFLARE_ACCOUNT_ID: 'a'.repeat(32) } }).xong;
  assert.equal(k.ma, 0, k.ra);
  const d = JSON.parse(k.ra);
  assert.deepEqual(d.thamSo, ['moi-truong', 'pages', 'project', 'list']);
  const that = fs.realpathSync.native;                                     // Windows: tên rút gọn 8.3 và chữ hoa / thường của ổ đĩa
  assert.equal(that(d.cwd), that(congCu.thuMucLamViec));
  assert.ok(that(d.nha).startsWith(that(duLieu)), d.nha);
  assert.deepEqual(d.env, { XDG_CONFIG_HOME: congCu.thuMucCauHinh, CLOUDFLARE_API_TOKEN: null, CLOUDFLARE_ACCOUNT_ID: 'a'.repeat(32), WRANGLER_SEND_METRICS: 'false', NODE_OPTIONS: null });
});

test('mã thoát khác 0 và chữ in ra lỗi đều được trả về', async (t) => {
  const { congCu } = dung(t);
  const k = await congCu.chayWrangler(['loi']).xong;
  assert.equal(k.ma, 7);
  assert.match(k.ra, /hỏng/);
});

test('dừng giữa chừng và hết thời gian: tiến trình con kết thúc, có cờ báo', async (t) => {
  const { congCu } = dung(t);
  let url = null;
  const a = congCu.chayWrangler(['cho'], { khiCoChu: (_d, toanBo) => { url = toanBo.match(/https:\S+/)?.[0] || url; } });
  for (let i = 0; i < 100 && !url; i++) await new Promise((r) => setTimeout(r, 50));
  assert.equal(url, 'https://dash.cloudflare.com/oauth2/auth?a=1');
  a.huy();
  const ka = await a.xong;
  assert.equal(ka.daHuy, true);
  assert.notEqual(ka.ma, 0);
  const b = congCu.chayWrangler(['cho'], { toiDaMs: 300 });
  const kb = await b.xong;
  assert.equal(kb.hetGio, true);
  assert.equal(kb.ma, -1);
  await b.daDung;                                                           // tiến trình con đã thoát hẳn (cổng, thư mục được trả lại)
  await a.daDung;
});

test('chưa có công cụ: báo chưa sẵn sàng; thiếu tệp nén thì báo tải lại tệp cài', async (t) => {
  const duLieu = thuMucTam(t);
  const congCu = taoCongCu({ thuMucDuLieu: duLieu, thuMucTaiNguyen: duLieu, thuMucPhatTrien: null, phienBan: '0.0.0', nhatKy: nhatKyGia() });
  assert.equal(congCu.daSan(), false);
  assert.throws(() => congCu.chayWrangler(['--version']), /chưa sẵn sàng/);
  await assert.rejects(congCu.chuanBi(), /thiếu tệp công cụ/);
});
