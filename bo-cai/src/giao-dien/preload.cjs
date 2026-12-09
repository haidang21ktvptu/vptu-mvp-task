// Cầu nối giữa màn hình của bộ cài và tiến trình chính. Màn hình không có quyền Node.js (sandbox, contextIsolation); mọi việc đi qua hai hàm:
//   boCai.goi(ten, doiSo) — gọi một việc có trong danh sách cho phép của tiến trình chính (src/chinh/ipc.cjs);
//   boCai.nghe(ham)       — nhận sự kiện tiến độ { kenh, dl }; trả hàm để thôi nghe.
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('boCai', {
  goi: (ten, doiSo) => ipcRenderer.invoke('bo-cai:goi', ten, doiSo),
  nghe: (ham) => {
    const nhan = (_suKien, duLieu) => ham(duLieu);
    ipcRenderer.on('bo-cai:su-kien', nhan);
    return () => ipcRenderer.removeListener('bo-cai:su-kien', nhan);
  },
});
