// Đồ dùng chung của các bài thử: thư mục tạm, nhật ký giả, bộ mã hoá giả (thay safeStorage của Electron), fetch giả.
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const thuMucTam = (t) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bo-cai-thu-'));
  t.after(() => fs.rmSync(d, { recursive: true, force: true, maxRetries: 20, retryDelay: 150 }));   // Windows: tiến trình con vừa dừng còn giữ thư mục một lúc
  return d;
};

const nhatKyGia = () => {
  const dong = [];
  return { dong, tin: (...p) => dong.push(['tin', ...p]), loi: (...p) => dong.push(['loi', ...p]), giuKin: () => {}, sach: (s) => s, tep: 'nhat-ky.txt' };
};

// "Mã hoá" đảo từng byte: đủ để thấy tệp trên đĩa không còn chữ gốc, và giải lại được.
const maHoaGia = (coThe = true) => ({
  coThe: () => coThe,
  ma: (s) => Buffer.from(s, 'utf8').map((b) => b ^ 0xff),
  giai: (b) => Buffer.from(b).map((x) => x ^ 0xff).toString('utf8'),
});

// Thân yêu cầu dạng chữ JSON → đối tượng; thân dạng khác (nhiều phần, Buffer) để nguyên ở tuyChon.body.
const docThan = (b) => { if (typeof b !== 'string') return undefined; try { return JSON.parse(b); } catch { return b; } };

// fetch giả: mỗi lần gọi lấy một phần tử của ds — { status, body } hoặc hàm (url, tuyChon) trả phần tử đó; Error thì ném.
function fetchGia(ds) {
  const goi = [];
  const fetch = async (url, tuyChon = {}) => {
    goi.push({ url: String(url), ...tuyChon, than: docThan(tuyChon.body) });
    if (!ds.length) throw new Error(`fetch giả hết kịch bản ở lần gọi ${goi.length}: ${url}`);
    let r = ds.shift();
    if (typeof r === 'function') r = r(String(url), tuyChon);
    if (r instanceof Error) throw r;
    const than = r.text !== undefined ? r.text : r.body === undefined ? null : JSON.stringify(r.body);
    return new Response(than, { status: r.status || 200 });
  };
  return { fetch, goi };
}

module.exports = { thuMucTam, nhatKyGia, maHoaGia, fetchGia };
