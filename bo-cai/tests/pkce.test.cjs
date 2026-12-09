'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const pkce = require('../src/chung/pkce.cjs');

test('thử thách S256 đúng mẫu của RFC 7636 (phụ lục B)', () => {
  assert.equal(pkce.thuThach('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'), 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
});

test('mã xác minh và trạng thái: đúng bộ ký tự, đủ dài, không lặp', () => {
  const m = pkce.taoMaXacMinh();
  assert.match(m, /^[A-Za-z0-9_-]{43,128}$/);
  assert.notEqual(m, pkce.taoMaXacMinh());
  assert.match(pkce.taoTrangThai(), /^[A-Za-z0-9_-]{32}$/);
});

test('địa chỉ trang đồng ý có đủ tham số', () => {
  const u = new URL(pkce.diaChiUyQuyen('https://api.supabase.com/v1/oauth/authorize', { clientId: 'khach-1', chuyenVe: 'http://localhost:54621/uy-quyen-supabase', trangThai: 'tt', thuThach: 'th' }));
  assert.equal(u.origin + u.pathname, 'https://api.supabase.com/v1/oauth/authorize');
  assert.deepEqual(Object.fromEntries(u.searchParams), {
    client_id: 'khach-1', redirect_uri: 'http://localhost:54621/uy-quyen-supabase', response_type: 'code', state: 'tt', code_challenge: 'th', code_challenge_method: 'S256',
  });
});

test('đọc địa chỉ chuyển về', () => {
  const goc = 'http://localhost:54621/uy-quyen-supabase';
  assert.deepEqual(pkce.docChuyenVe(`${goc}?code=ma-1&state=tt`, 'tt'), { ma: 'ma-1' });
  assert.match(pkce.docChuyenVe(`${goc}?code=ma-1&state=khac`, 'tt').loi, /không khớp phiên/);
  assert.match(pkce.docChuyenVe(`${goc}?error=access_denied&state=tt`, 'tt').loi, /từ chối/);
  assert.match(pkce.docChuyenVe(`${goc}?error=server_error&error_description=Loi%20may%20chu&state=tt`, 'tt').loi, /Loi may chu/);
  assert.match(pkce.docChuyenVe(`${goc}?state=tt`, 'tt').loi, /không trả mã/);
  assert.match(pkce.docChuyenVe('không phải địa chỉ', 'tt').loi, /không hợp lệ/);
});
