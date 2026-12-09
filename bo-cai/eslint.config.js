// ESLint cho bộ cài: cùng bộ quy tắc recommended như gốc repo. Tiến trình chính và mã dùng chung là CommonJS chạy bằng Node (Electron);
// màn hình là tập lệnh thường chạy trong cửa sổ trình duyệt của Electron.
'use strict';
const js = require('@eslint/js');
const globals = require('globals');

module.exports = [
  js.configs.recommended,
  { ignores: ['node_modules/**', 'ket-xuat/**', 'ket-xuat-tam/**', 'cong-cu/**'] },
  {
    files: ['src/chinh/**/*.cjs', 'src/chung/**/*.cjs', 'src/giao-dien/preload.cjs', 'tests/**/*.cjs', 'eslint.config.js'],
    languageOptions: { ecmaVersion: 2024, sourceType: 'commonjs', globals: { ...globals.node } },
  },
  {
    files: ['san-pham/**/*.mjs'],   // dựng gói sản phẩm và cài thử — chạy bằng Node trên máy dựng
    languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: { ...globals.node } },
  },
  {
    files: ['src/giao-dien/**/*.js'],
    languageOptions: { ecmaVersion: 2024, sourceType: 'script', globals: { ...globals.browser } },
  },
];
