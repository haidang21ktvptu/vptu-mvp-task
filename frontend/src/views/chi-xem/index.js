// View của tài khoản CHỈ XEM (v3.38, migration 0144 — CAU-HOI X-2; lib/chi-xem.js): trang đầu là Tổng quan toàn Văn phòng; menu gồm Tổng quan, Toàn bộ
// nhiệm vụ, Theo văn bản, Báo cáo và các màn xem của Nhiệm vụ quý (views/shell/menu.js). Không có Việc của tôi, Giao việc: không đăng ký các hành động
// của màn điều hành.
import { registerView } from '../registry.js';
import { moManDau } from '../shell/duong-dan.js';
import { openTongQuan } from '../shared/tong-quan/index.js';
import { VAI_CHI_XEM } from './khoa.js';

export function registerChiXemView() {
  registerView(VAI_CHI_XEM, {
    init() { moManDau(openTongQuan); },   // mở chức năng theo đường dẫn (nếu thuộc menu), không thì Tổng quan
    reload() { openTongQuan(); },
  });
}
