'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { cheGiau, cheGiaTri } = require('../src/chung/che-giau.cjs');

// Các chuỗi mẫu được GHÉP lúc chạy: viết liền trong mã thì công cụ quét rò rỉ khoá của CI (gitleaks) coi là khoá thật.
const noi = (...phan) => phan.join('');
const MA_PAT = noi('sbp_', '0123456789abcdef', '0123456789');
const JWT = [noi('eyJhbGciOi', 'JIUzI1NiJ9'), noi('eyJzdWIiOi', 'IxMjM0NTY3ODkwIn0'), noi('abcdefgh', 'ijkLMNOP')].join('.');
const KHOA_MOI = noi('sb_', 'secret_', 'abcdefgh', '12345678');
const TRUY_CAP = noi('tk-abcdef', '-123456');
const LAM_MOI = noi('lm-abcdef', '-654321');

test('che mã truy cập, khoá và mã cấp quyền', () => {
  const mau = [
    [`mã ${MA_PAT} hết`, MA_PAT.slice(4)],
    [`khoá ${JWT} hết`, JWT.split('.')[1]],
    [KHOA_MOI, KHOA_MOI.slice(-16)],
    [JSON.stringify({ access_token: TRUY_CAP, refresh_token: LAM_MOI }), 'abcdef'],
    ['http://localhost:54621/uy-quyen-supabase?code=ma-cap-quyen-123&state=tt', 'ma-cap-quyen-123'],
    ['Authorization: Bearer abcdefghijklmnop.qrstuv', 'abcdefghijklmnop'],
    ['Authorization: Basic QWxhZGRpbjpvcGVuIHNlc2FtZQ==', 'QWxhZGRpbjpvcGVuIHNlc2FtZQ'],
    ['db_pass=MatKhauRatDai123 & tiếp', 'MatKhauRatDai123'],
  ];
  for (const [van, biMat] of mau) {
    const kq = cheGiau(van);
    assert.ok(!kq.includes(biMat), `còn lộ "${biMat}" trong: ${kq}`);
    assert.ok(kq.includes('***'), kq);
  }
});

test('giữ nguyên câu thường', () => {
  const cau = 'bước du-an xong sau 12 giây; địa chỉ https://xa-hoa-an.pages.dev (mã 200)';
  assert.equal(cheGiau(cau), cau);
  assert.equal(cheGiau(null), '');
});

test('che thêm giá trị đang giữ trong bộ nhớ', () => {
  assert.equal(cheGiaTri('mật khẩu là Abcdef234567 đó, Abcdef234567', ['Abcdef234567']), 'mật khẩu là *** đó, ***');
  assert.equal(cheGiaTri('ngắn abc', ['abc', '', null]), 'ngắn abc');   // giá trị dưới 6 ký tự không che để khỏi che nhầm chữ thường
});
