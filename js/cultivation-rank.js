/* ============================================================
   v1.124 (V64) — js/cultivation-rank.js
   CẢNH GIỚI TU TIÊN IT + BẢNG DANH HIỆU GẮN CHU KỲ NGÀY/ĐÊM.

   Module ĐỘC LẬP, ADD-ONLY: nạp sau js/xianxia.js và trước js/camera-zoom.js.
   Không sửa một dòng nào của engine — chỉ BỌC addXP/addCoin/drawNameTag và
   THÊM DOM vào #minimap-box. Tên đều gắn cờ CR_/cr_ vì toàn bộ repo dùng
   chung một scope lexical (trùng tên const là SyntaxError cả game chết).

   Ba nguồn dữ liệu mượn từ engine (đọc, không ghi):
     • S.level        — cấp thật của engine (engine.js:32). Bảng RANKS cũ của
                        game.js:595 + S.title (danh hiệu nghề IT) giữ nguyên,
                        KHÔNG liên quan gì tới cảnh giới Tu Tiên ở đây.
     • gameMinutes()  — phút in-game, nguồn của ô đồng hồ "Ngày x · HH:MM".
                     Giờ 06:00–17:59 = ☀️ Nhật Dương (+EXP), còn lại = 🌙 Nguyệt Âm (+Coin).
     • #minimap-box   — thẻ cảnh giới là CON của khung đồng hồ nên Khu 5/6/7
                        (IP_HUD_IDS / HL_HUD / XX_HUD đều display:none khung này)
                        tự kéo theo thẻ ẩn đi, không cần polling cảnh.

   Lưu trữ: localStorage key riêng 'it_cultivation_title' (+ '.show').
   Tuyệt đối không đụng SAVE_KEY — game.js boot ghi lại save bằng saveGame gốc.
   ============================================================ */

/* ---------- 1. BẢNG CẢNH GIỚI ---------- */
/* m = chỉ số ĐẠI cảnh giới (quy định % bonus). rn+st = tên hiển thị, t = danh hiệu IT. */
const CR_MAJORS = [
  { name: 'Luyện Khí', ic: '🌱', bonus: 5, range: 'Lv.1–9' },
  { name: 'Trúc Cơ', ic: '🎋', bonus: 8, range: 'Lv.10–13' },
  { name: 'Kim Đan', ic: '🔱', bonus: 12, range: 'Lv.14–17' },
  { name: 'Nguyên Anh', ic: '🌟', bonus: 16, range: 'Lv.18–21' },
  { name: 'Hóa Thần', ic: '🌀', bonus: 20, range: 'Lv.22–25' },
  { name: 'Độ Kiếp · Đại Thừa', ic: '⚡', range: 'Lv.26–29', bonus: 25 },
  { name: 'Tiên Vực', ic: '🐉', bonus: 30, range: 'Lv.30+' }
];
const CR_RANKS = [
  { lv: 1, m: 0, rn: 'Luyện Khí', st: 'Tầng 1', t: 'Tân Thủ Bấm Dây Mạng', ic: '🔌' },
  { lv: 2, m: 0, rn: 'Luyện Khí', st: 'Tầng 2', t: 'Nhập Môn Gõ Lệnh', ic: '⌨️' },
  { lv: 3, m: 0, rn: 'Luyện Khí', st: 'Tầng 3', t: 'Học Đồ Cài Win', ic: '💿' },
  { lv: 4, m: 0, rn: 'Luyện Khí', st: 'Tầng 4', t: 'Tu Sĩ Nối Cáp', ic: '🧵' },
  { lv: 5, m: 0, rn: 'Luyện Khí', st: 'Tầng 5', t: 'Luyện Khí Sửa Chuột', ic: '🖱️' },
  { lv: 6, m: 0, rn: 'Luyện Khí', st: 'Tầng 6', t: 'Đạo Đồng Cài Driver', ic: '🧩' },
  { lv: 7, m: 0, rn: 'Luyện Khí', st: 'Tầng 7', t: 'Hành Giả Reset Modem', ic: '📡' },
  { lv: 8, m: 0, rn: 'Luyện Khí', st: 'Tầng 8', t: 'Tinh Anh Ghost Máy', ic: '👻' },
  { lv: 9, m: 0, rn: 'Luyện Khí', st: 'Tầng 9', t: 'Luyện Khí Đỉnh Phong IT', ic: '🛠️' },
  { lv: 10, m: 1, rn: 'Trúc Cơ', st: 'Sơ Kỳ', t: 'Thuật Sĩ Ping Mạng', ic: '📶' },
  { lv: 11, m: 1, rn: 'Trúc Cơ', st: 'Trung Kỳ', t: 'Trúc Cơ Định Tuyến', ic: '🗺️' },
  { lv: 12, m: 1, rn: 'Trúc Cơ', st: 'Hậu Kỳ', t: 'Chân Nhân Sửa Máy In', ic: '🖨️' },
  { lv: 13, m: 1, rn: 'Trúc Cơ', st: 'Viên Mãn', t: 'Trúc Cơ Viên Mãn Hệ Thống', ic: '🧿' },
  { lv: 14, m: 2, rn: 'Kim Đan', st: 'Sơ Kỳ', t: 'Đạo Sĩ Cấu Hình VLAN', ic: '🔷' },
  { lv: 15, m: 2, rn: 'Kim Đan', st: 'Trung Kỳ', t: 'Kim Đan Bắt Gói Tin', ic: '📦' },
  { lv: 16, m: 2, rn: 'Kim Đan', st: 'Hậu Kỳ', t: 'Chân Quân Tối Ưu RAM', ic: '🚀' },
  { lv: 17, m: 2, rn: 'Kim Đan', st: 'Viên Mãn', t: 'Kim Đan Viên Mãn Hạ Tầng', ic: '🏗️' },
  { lv: 18, m: 3, rn: 'Nguyên Anh', st: 'Sơ Kỳ', t: 'Chân Quân Tường Lửa', ic: '🔥' },
  { lv: 19, m: 3, rn: 'Nguyên Anh', st: 'Trung Kỳ', t: 'Nguyên Anh Diệt Mã Độc', ic: '🦠' },
  { lv: 20, m: 3, rn: 'Nguyên Anh', st: 'Hậu Kỳ', t: 'Tông Sư Cân Bằng Tải', ic: '⚖️' },
  { lv: 21, m: 3, rn: 'Nguyên Anh', st: 'Viên Mãn', t: 'Nguyên Anh Viên Mãn Bảo Mật', ic: '🛡️' },
  { lv: 22, m: 4, rn: 'Hóa Thần', st: 'Sơ Kỳ', t: 'Tiên Tôn Cứu Server', ic: '🖥️' },
  { lv: 23, m: 4, rn: 'Hóa Thần', st: 'Trung Kỳ', t: 'Hóa Thần Kiến Trúc Cloud', ic: '☁️' },
  { lv: 24, m: 4, rn: 'Hóa Thần', st: 'Hậu Kỳ', t: 'Đại Năng Tự Động Hóa', ic: '⚙️' },
  { lv: 25, m: 4, rn: 'Hóa Thần', st: 'Viên Mãn', t: 'Hóa Thần Viên Mãn Mạng Lưới', ic: '🕸️' },
  { lv: 26, m: 5, rn: 'Độ Kiếp', st: 'Sơ Kỳ', t: 'Độ Kiếp Cáp Quang Biển', ic: '🌊' },
  { lv: 27, m: 5, rn: 'Độ Kiếp', st: 'Viên Mãn', t: 'Chí Tôn Khôi Phục Dữ Liệu', ic: '💾' },
  { lv: 28, m: 5, rn: 'Đại Thừa', st: 'Sơ Kỳ', t: 'Đại Thừa Thuật Toán', ic: '🧮' },
  { lv: 29, m: 5, rn: 'Đại Thừa', st: 'Viên Mãn', t: 'Đại Thừa Viên Mãn Toàn Hệ', ic: '🌌' },
  { lv: 30, m: 6, rn: 'Chân Tiên', st: '', t: 'Chân Tiên Toàn Năng', ic: '🌠' },
  { lv: 35, m: 6, rn: 'Tiên Đế', st: '', t: 'Tiên Đế Kiến Tạo Hệ Thống', ic: '👑' },
  { lv: 40, m: 6, rn: 'Đạo Tổ', st: '', t: 'Đạo Tổ Khai Sáng Mã Nguồn', ic: '☄️' }
];
const CR_TOP = CR_RANKS.length - 1;

/* ---------- 2. TRẠNG THÁI + LƯU TRÌ (key riêng, không đụng save chính) ---------- */
const CR_KEY = 'it_cultivation_title';
const CR_ST = { last: -1, timer: null, ap: 0, booted: false };

function crLv() { return (typeof S !== 'undefined' && S && S.level) ? (S.level | 0) : 1; }
function crRankIdx() {
  const lv = crLv();
  let i = 0;
  for (let k = 0; k < CR_RANKS.length; k++) if (lv >= CR_RANKS[k].lv) i = k;
  return i;
}
function crRank(i) { return CR_RANKS[i === undefined ? crRankIdx() : i]; }
function crRealm(r) { return r.rn + (r.st ? ' ' + r.st : ''); }
function crIndexOfTitle(t) {
  for (let i = 0; i < CR_RANKS.length; i++) if (CR_RANKS[i].t === t) return i;
  return -1;
}
function crTitle() {
  let v = '';
  try { v = localStorage.getItem(CR_KEY) || ''; } catch (e) { return CR_RANKS[crRankIdx()].t; }
  if (v) {
    const i = crIndexOfTitle(v);
    if (i >= 0 && crLv() >= CR_RANKS[i].lv) return v;   /* danh hiệu hợp lệ đang đeo */
  }
  /* Chưa từng chọn ( hoặc chọn Lv cao hơn cấp hiện tại ) → mặc định đeo đúng
     danh hiệu của cảnh giới mình đang tới, để nhân vật có chữ ngay từ đầu. */
  return CR_RANKS[crRankIdx()].t;
}
function crSetTitle(t) { try { localStorage.setItem(CR_KEY, t || ''); } catch (e) {} }
/* Mặc định BẬT chữ danh hiệu trên đầu — tắt thì ghi '0'. */
function crShowOn() { try { return localStorage.getItem(CR_KEY + '.show') !== '0'; } catch (e) { return true; } }
function crShowSet(v) { try { localStorage.setItem(CR_KEY + '.show', v ? '1' : '0'); } catch (e) {} }

/* ---------- 3. LINH KHÍ NGÀY / ĐÊM ---------- */
function crHour() {
  try {
    if (typeof gameMinutes === 'function') return Math.floor(((gameMinutes() % 1440) + 1440) % 1440 / 60);
  } catch (e) {}
  try { return new Date().getHours(); } catch (e) { return 12; }
}
function crIsDay() { const h = crHour(); return h >= 6 && h < 18; }
function crBonusPct() { return CR_MAJORS[crRank().m].bonus; }
/* Ban ngày chỉ tủ EXP, ban đêm chỉ tủ Coin — đúng như yêu cầu, không cộng cả hai. */
function crBonus(kind) {
  const day = crIsDay();
  if (kind === 'xp' && !day) return 0;
  if (kind === 'coin' && day) return 0;
  return crBonusPct();
}
function crSpiritLine() {
  const b = crBonusPct();
  return crIsDay() ? '☀️ Nhật Dương Tu Luyện +' + b + '% EXP' : '🌙 Nguyệt Âm Tụ Bảo +' + b + '% Coin';
}

/* ---------- 4. CSS RIÊNG (thẻ + modal) ---------- */
function crCss() {
  if (document.getElementById('cr-style')) return;
  const s = document.createElement('style');
  s.id = 'cr-style';
  s.textContent = [
    /* --- Thẻ cảnh giới: con của #minimap-box, treo sát dưới ô đồng hồ ---
       left:4px + width:74px = đúng bề ngang khung "❄️ Ngày … · HH:MM" (.mm-weather
       offsetLeft 4, offsetWidth 74) để hai ô liền thành một cột. */
    '#cr-card{position:absolute;top:calc(100% + 2px);left:4px;width:74px;box-sizing:border-box;' +
    'padding:4px 5px 5px;border-radius:12px;cursor:pointer;text-align:center;line-height:1.15;' +
    'background:linear-gradient(165deg,rgba(8,44,38,.90),rgba(10,30,34,.82) 55%,rgba(38,28,12,.80));' +
    'border:1.5px solid rgba(226,190,90,.62);color:#eafff5;' +
    'box-shadow:0 6px 18px rgba(4,26,22,.45),inset 0 1px 0 rgba(255,255,255,.14),0 0 12px rgba(64,220,170,.18);' +
    'backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);z-index:14;' +
    'font-family:inherit;user-select:none;}' +
    '#cr-card:hover{border-color:rgba(255,214,120,.95);box-shadow:0 8px 22px rgba(4,26,22,.5),0 0 16px rgba(94,234,190,.3);}' +
    '.cr-rl{font-size:9px;font-weight:900;color:#7ef0c2;text-shadow:0 1px 2px rgba(0,20,14,.9);letter-spacing:.1px;}' +
    '.cr-tt{font-size:7.5px;font-weight:800;color:#ffe08a;margin-top:1px;text-shadow:0 1px 2px rgba(30,18,0,.9);}' +
    '.cr-sp{font-size:7.5px;font-weight:900;margin-top:2px;border-radius:99px;padding:1px 3px;}' +
    '.cr-sp.day{color:#4a2c04;background:linear-gradient(90deg,rgba(255,214,102,.95),rgba(255,242,180,.85));}' +
    '.cr-sp.night{color:#e6f0ff;background:linear-gradient(90deg,rgba(84,110,220,.92),rgba(140,170,255,.8));}' +
    '.cr-op{font-size:7px;font-weight:800;color:#bfeedd;margin-top:3px;opacity:.9;}' +
    '/* Thu gọn khung (dấu –): thẻ cảnh giới biến mất theo bản đồ, đúng tinh thần "ẩn khi ẩn Minimap". */' +
    '#minimap-box.folded #cr-card{display:none!important;}' +
    /* --- Nút 🗺️ Khu vực nằm ngay dưới khung: đẩy xuống đúng bề cao thẻ (biến do JS đo) --- */
    '#app.cr-on #ap-open-btn{top:var(--cr-ap,220px)!important;}' +

    /* --- Modal bảng cảnh giới --- */
    '#cr-modal{background:linear-gradient(170deg,#07231f,#0a1a24 60%,#1a1508);' +
    'border-color:#e2be5a!important;box-shadow:0 26px 70px rgba(2,20,16,.66),0 0 0 2px rgba(64,220,170,.35);' +
    'color:#eafff5;}' +
    '#cr-modal .m-head{background:linear-gradient(180deg,#128f6d,#0a5a49);border-bottom:2px solid #e2be5a;' +
    'text-shadow:0 1px 2px rgba(0,30,20,.7);font-size:12px;}' +
    '.cr-top{padding:8px 12px 9px;flex-shrink:0;border-bottom:1.5px dashed rgba(226,190,90,.35);' +
    'background:rgba(255,255,255,.04);}' +
    '.cr-top .row1{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}' +
    '.cr-now{font-size:12.5px;font-weight:900;color:#7ef0c2;text-shadow:0 0 10px rgba(64,220,170,.35);}' +
    '.cr-lv{font-size:10px;font-weight:900;color:#0a1a12;background:#ffe08a;border-radius:99px;padding:1px 8px;}' +
    '.cr-sub{font-size:9.5px;font-weight:800;color:#ffe08a;margin-top:3px;}' +
    '.cr-bar{height:9px;background:rgba(2,16,12,.75);border:1px solid rgba(226,190,90,.4);' +
    'border-radius:99px;overflow:hidden;margin-top:5px;}' +
    '.cr-fill{height:100%;background:linear-gradient(90deg,#22c98d,#7ef0c2,#ffe08a);' +
    'box-shadow:0 0 10px rgba(126,240,194,.6);transition:width .25s;}' +
    '.cr-bar-txt{font-size:8.5px;font-weight:800;color:#bfeedd;margin-top:2px;display:flex;justify-content:space-between;}' +
    '.cr-spirit{margin-top:5px;border-radius:10px;padding:4px 8px;font-size:9.5px;font-weight:900;}' +
    '.cr-spirit.day{color:#4a2c04;background:linear-gradient(90deg,#ffd666,#fff2b4);}' +
    '.cr-spirit.night{color:#eaf2ff;background:linear-gradient(90deg,#5470dc,#8caaff);}' +
    '.cr-tgl{margin-top:6px;display:flex;gap:6px;align-items:center;flex-wrap:wrap;}' +
    '.cr-btn{border:1.5px solid rgba(226,190,90,.6);background:rgba(255,224,138,.14);color:#ffe08a;' +
    'border-radius:10px;padding:4px 10px;font-size:9.5px;font-weight:900;cursor:pointer;font-family:inherit;}' +
    '.cr-btn:hover{background:rgba(255,224,138,.28);}' +
    '.cr-btn.on{background:linear-gradient(180deg,#22c98d,#0f8f66);color:#04140f;border-color:#7ef0c2;}' +
    /* html, body mang touch-action:none (css/style.css:326) nên con đường cuộn
       PHẢI tự khai pan-y thì trình duyệt mới cho vuốt ngón ở trong bảng.
       overscroll-behavior:contain để cuộn hết danh sách không kéo theo #app. */
    '.cr-list{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;' +
    'touch-action:pan-y;-webkit-overflow-scrolling:touch;pointer-events:auto;' +
    'padding:6px 10px 12px;scrollbar-width:thin;}' +
    '.cr-grp{font-size:10px;font-weight:900;color:#7ef0c2;margin:8px 0 4px;padding:3px 8px;' +
    'border-left:3px solid #e2be5a;background:rgba(126,240,194,.08);border-radius:0 8px 8px 0;}' +
    '.cr-row{display:flex;align-items:center;gap:7px;padding:4px 7px;border-radius:10px;margin-bottom:3px;' +
    'border:1.5px solid rgba(126,240,194,.18);background:rgba(255,255,255,.035);}' +
    '.cr-row.unl{border-color:rgba(226,190,90,.45);background:linear-gradient(90deg,rgba(34,201,141,.13),rgba(255,224,138,.10));}' +
    '.cr-row.cur{border-color:#7ef0c2;box-shadow:0 0 12px rgba(126,240,194,.45);background:linear-gradient(90deg,rgba(34,201,141,.28),rgba(255,224,138,.16));}' +
    '.cr-row.lk{opacity:.42;}' +
    '.cr-ic{font-size:14px;width:18px;text-align:center;flex-shrink:0;}' +
    '.cr-info{flex:1;min-width:0;}' +
    '.cr-info b{display:block;font-size:10px;font-weight:900;color:#eafff5;}' +
    '.cr-info s{display:block;text-decoration:none;font-size:8.5px;font-weight:800;color:#ffe08a;}' +
    '.cr-row.lk .cr-info b{color:#9fb8b0;}' +
    '.cr-tagr{font-size:8px;font-weight:900;color:#bfeedd;white-space:nowrap;flex-shrink:0;}' +
    '.cr-eq{border:1.5px solid #7ef0c2;background:linear-gradient(180deg,#22c98d,#0f8f66);color:#04140f;' +
    'border-radius:9px;padding:3px 9px;font-size:9px;font-weight:900;cursor:pointer;font-family:inherit;flex-shrink:0;}' +
    '.cr-eq.worn{background:#123a30;color:#7ef0c2;border-color:rgba(126,240,194,.5);}' +
    '.cr-hint{font-size:8.5px;font-weight:800;color:#8fd8bd;margin:2px 2px 6px;}' +
    /* --- Khung ngang nhỏ (iPhone 13 ngang 844×390): --shop-h chỉ ~320px nội vi,
       header chiếm 70% bảng nên nén lại để .cr-list trông thấy nhiều dòng. --- */
    '#cr-modal.cr-compact .cr-top{padding:5px 9px 6px;}' +
    '#cr-modal.cr-compact .cr-now{font-size:11.5px;}' +
    '#cr-modal.cr-compact .cr-sub{margin-top:1px;font-size:9px;}' +
    '#cr-modal.cr-compact .cr-bar{height:7px;margin-top:3px;}' +
    '#cr-modal.cr-compact .cr-spirit{margin-top:3px;padding:2px 7px;font-size:9px;}' +
    '#cr-modal.cr-compact .cr-tgl{margin-top:4px;}' +
    '#cr-modal.cr-compact .cr-hint{display:none;}' +
    '#cr-modal.cr-compact .cr-grp{margin:5px 0 3px;padding:2px 7px;font-size:9.5px;}' +
    '#cr-modal.cr-compact .cr-row{padding:3px 6px;margin-bottom:2px;}'
  ].join('\n');
  document.head.appendChild(s);
}

/* ---------- 5. THẺ DƯỚI Ô ĐỒNG HỒ ---------- */
function crCard() {
  let c = document.getElementById('cr-card');
  if (c) return c;
  const box = document.getElementById('minimap-box');
  if (!box) return null;
  c = document.createElement('div');
  c.id = 'cr-card';
  c.title = 'Mở Bảng Cảnh Giới & Danh Hiệu Tu Tiên IT';
  c.innerHTML =
    '<div class="cr-rl" id="cr-rl"></div>' +
    '<div class="cr-tt" id="cr-tt"></div>' +
    '<div class="cr-sp" id="cr-sp"></div>' +
    '<div class="cr-op">📜 BẤM ĐỂ XEM</div>';
  c.addEventListener('click', crOpen);
  box.appendChild(c);
  return c;
}
function crRenderCard() {
  const c = crCard();
  if (!c || c.style.display === 'none') return;
  const r = crRank(), wear = crTitle() || r.t;
  document.getElementById('cr-rl').innerText = '☯️ ' + crRealm(r);
  document.getElementById('cr-tt').innerText = '🎖️ ' + wear;
  const sp = document.getElementById('cr-sp');
  const day = crIsDay();
  sp.innerText = day
    ? '☀️ +' + crBonusPct() + '% EXP'
    : '🌙 +' + crBonusPct() + '% Coin';
  sp.className = 'cr-sp ' + (day ? 'day' : 'night');
  /* Đẩy nút 🗺️ Khu vực xuống đúng dưới thẻ: đo 1 lần/0.5s, chỉ ghi khi đổi.
     offsetTop của #cr-card tính từ padding box của #minimap-box (lệch 2px viền)
     nên lấy khung làm mốc: đáy khung + bề cao thẻ + 6px hở. */
  const h = c.offsetHeight || 60;
  const box = document.getElementById('minimap-box');
  if (h !== CR_ST.ap && box) {
    CR_ST.ap = h;
    const app = document.getElementById('app');
    if (app) app.style.setProperty('--cr-ap', (box.offsetTop + box.offsetHeight + h + 6) + 'px');
  }
}

/* ---------- 6. MODAL BẢNG CẢNH GIỚI ---------- */
const CR_MODAL_ID = 'cr-modal';
function crModal() {
  let m = document.getElementById(CR_MODAL_ID);
  if (m) return m;
  m = document.createElement('div');
  m.id = CR_MODAL_ID;
  m.className = 'modal';
  /* Cùng khuôn shopBox(): chiều cao lấy từ --shop-h do fitApp() đặt (đơn vị nội
     vi 600px) vì vh thật tràn khung #app đã scale; chỉ .cr-list cuộn.
     z-index:125 — .modal gốc chỉ 40 nên dải 🚨 CẢNH BÁO DDoS (#mgt-alert, 119)
     đè lên tiêu đề và nút ✕; 125 nằm dưới #shop-modal (132) cho khớp bộ. */
  m.style.cssText = 'display:none;flex-direction:column;position:absolute;top:50%;left:50%;' +
    'transform:translate(-50%,-50%);width:92%;max-width:560px;z-index:125;' +
    'max-height:var(--shop-h,520px);overflow:hidden;box-sizing:border-box;';
  m.addEventListener('click', e => {
    const b = e.target && e.target.closest ? e.target.closest('[data-cr]') : null;
    if (!b) return;
    const a = b.getAttribute('data-cr');
    if (a === 'close') crClose();
    else if (a === 'show') { crShowSet(!crShowOn()); crRenderModal(); if (typeof beep === 'function') beep(680, 'triangle', .08, .03); }
    else if (a === 'eq') crEquip(parseInt(b.getAttribute('data-i'), 10));
  });
  /* Không để sự kiện cuộn lọt lên #app / camera-zoom: gắn trên VỎ modal chứ không
     gắn lên .cr-list vì innerHTML dựng lại danh sách mỗi nhịp. stopPropagation
     không chặn mặc định nên cuộn thật vẫn do trình duyệt làm. */
  ['wheel', 'touchstart', 'touchmove', 'pointerdown'].forEach(function (t) {
    m.addEventListener(t, function (e) {
      if (e.target && e.target.closest && e.target.closest('.cr-list')) e.stopPropagation();
    }, { passive: true });
  });
  document.getElementById('app').appendChild(m);
  return m;
}
function crRowHtml(i) {
  const r = CR_RANKS[i], cur = crRankIdx(), unlocked = crLv() >= r.lv, worn = crTitle() === r.t;
  const cls = 'cr-row ' + (i === cur ? 'cur' : unlocked ? 'unl' : 'lk');
  const right = i === cur
    ? '<span class="cr-tagr">📍 CẢNH GIỚI HIỆN TẠI</span>'
    : unlocked
      ? (worn ? '<span class="cr-tagr">✔ ĐANG ĐEO</span>'
        : '<button class="cr-eq" data-cr="eq" data-i="' + i + '">🎖️ Trang bị</button>')
      : '<span class="cr-tagr">🔒 Đạt Lv.' + r.lv + ' mở khóa</span>';
  return '<div class="' + cls + '"><span class="cr-ic">' + r.ic + '</span>' +
    '<span class="cr-info"><b>' + crRealm(r) + '</b><s>' + r.t + '</s></span>' + right + '</div>';
}
function crRenderModal() {
  const m = crModal();
  /* crTick() gọi lại hàm này MỖI 500ms khi bảng đang mở, và m.innerHTML bên dưới
     thay cả node .cr-list → scrollTop về 0. Đọc vị trí cuộn TRƯỚC khi dựng lại:
     người chơi lăn tới đâu đứng nguyên tới đó (Luyện Khí → Đạo Tổ IT). */
  const l0 = m.querySelector('.cr-list');
  const keep = l0 ? l0.scrollTop : -1;
  const i = crRankIdx(), r = CR_RANKS[i], mx = CR_MAJORS[r.m];
  const pct = Math.max(0, Math.min(100, Math.round((S.xp / (S.xpMax || 300)) * 100)));
  const day = crIsDay();
  let list = '';
  for (let g = 0; g < CR_MAJORS.length; g++) {
    const rows = [];
    for (let k = 0; k <= CR_TOP; k++) if (CR_RANKS[k].m === g) rows.push(crRowHtml(k));
    if (!rows.length) continue;
    list += '<div class="cr-grp">' + CR_MAJORS[g].ic + ' ' + CR_MAJORS[g].name +
      ' <span style="opacity:.75;font-weight:800">· ' + CR_MAJORS[g].range +
      ' · +' + CR_MAJORS[g].bonus + '% EXP/Coin</span></div>' + rows.join('');
  }
  m.innerHTML =
    '<div class="m-head"><span>☯️ BẢNG CẢNH GIỚI & DANH HIỆU TU TIÊN IT</span>' +
    '<span class="m-close" data-cr="close">✕</span></div>' +
    '<div class="cr-top">' +
    '<div class="row1"><span class="cr-now">' + mx.ic + ' ' + crRealm(r) + '</span>' +
    '<span class="cr-lv">Lv.' + crLv() + '</span></div>' +
    '<div class="cr-sub">🎖️ ' + (crTitle() || r.t) +
    ' <span style="color:#8fd8bd;font-weight:800">— ' + mx.name + ' +' + mx.bonus + '% linh khí</span></div>' +
    '<div class="cr-bar"><div class="cr-fill" style="width:' + pct + '%"></div></div>' +
    '<div class="cr-bar-txt"><span>⚡ Tiến tu ' + Math.round(S.xp) + ' / ' + (S.xpMax || 300) + ' EXP</span>' +
    '<span>' + pct + '% tới Lv.' + (crLv() + 1) + '</span></div>' +
    '<div class="cr-spirit ' + (day ? 'day' : 'night') + '">' + crSpiritLine() +
    ' <span style="font-weight:800;opacity:.85">(giờ game ' + (day ? '06:00–17:59' : '18:00–05:59') + ')</span></div>' +
    '<div class="cr-tgl"><button class="cr-btn ' + (crShowOn() ? 'on' : '') + '" data-cr="show">' +
    (crShowOn() ? '🏷️ Danh hiệu trên đầu: ĐANG HIỆN' : '🏷️ Danh hiệu trên đầu: ĐANG ẨN') + '</button>' +
    '<span class="cr-hint">Bấm [Trang bị] ở bảng dưới để đổi danh hiệu đeo trên đầu nhân vật.</span></div>' +
    '</div>' +
    '<div class="cr-list">' + list + '</div>';
  /* Khung ngang hẹp → nén header (xem CSS .cr-compact) rồi mới đo cuộn. */
  const app = document.getElementById('app');
  const shopH = app ? (parseFloat(getComputedStyle(app).getPropertyValue('--shop-h')) || 520) : 520;
  m.classList.toggle('cr-compact', shopH < 430);
  /* Cuộn tới dòng hiện tại NGAY LẦN MỞ ĐẦU (keep < 0); các nhịp vẽ lại sau thì
     trả về đúng chỗ cũ, không giật lên đầu bảng. */
  const l = m.querySelector('.cr-list'), cur = m.querySelector('.cr-row.cur');
  if (l) {
    if (keep >= 0) l.scrollTop = keep;
    else if (cur) l.scrollTop = Math.max(0, cur.offsetTop - l.clientHeight * 0.35);
  }
}
function crOpen() {
  crCss();
  const m = crModal();
  m.innerHTML = '';        // xoá dấu vết lần mở trước để nhịp render này tự cuộn về dòng hiện tại
  crRenderModal();
  m.style.display = 'flex';
  if (typeof beep === 'function') beep(760, 'triangle', .1, .035);
}
function crClose() {
  const m = document.getElementById(CR_MODAL_ID);
  if (m) m.style.display = 'none';
  if (typeof releaseFocus === 'function') { try { releaseFocus(); } catch (e) {} }
}
/* Bàn phím: engine.js đã preventDefault ArrowUp/ArrowDown trong KEY_BLOCK nên
   bảng KHÔNG tự nhiên mà cuộn theo phím — phải tự cuộn lấy. Đăng SAU engine nên
   hai handler cùng chạy, của mình chỉ xin lại mặc định và dịch .cr-list. */
window.addEventListener('keydown', function (e) {
  const m = document.getElementById(CR_MODAL_ID);
  if (!m || m.style.display !== 'flex') return;
  const l = m.querySelector('.cr-list');
  if (!l) return;
  const c = e.code;
  const down = c === 'ArrowDown' || c === 'PageDown';
  if (!down && c !== 'ArrowUp' && c !== 'PageUp') return;
  e.preventDefault(); e.stopPropagation();
  l.scrollTop += (down ? 1 : -1) *
    (c === 'ArrowUp' || c === 'ArrowDown' ? 52 : Math.max(80, l.clientHeight - 60));
});
function crEquip(i) {
  const r = CR_RANKS[i];
  if (!r || crLv() < r.lv) return;
  crSetTitle(r.t);
  crRenderModal();
  crRenderCard();
  if (typeof showToast === 'function') showToast('🎖️ Đang đeo: ' + r.t);
  if (typeof chord === 'function') chord([660, 880, 1174]);
}

/* ---------- 7. CHỮ DANH HIỆU TRÊN ĐẦU NHÂN VẬT ---------- */
/* Vẽ trong drawNameTag() — toạ độ đang ở hệ WORLD (bên trong translate(-camX)) nên
   tự bám camera cuộn + zoom, không phải trừ _camX thủ công như nhãn DOM. */
function crTag(x, y) {
  if (!crShowOn()) return;
  const t = crTitle();
  if (!t) return;
  if (typeof openModalEl === 'function' && openModalEl()) return;   /* modal mở là ẩn */
  const g = (typeof ctx !== 'undefined') ? ctx : null;
  if (!g) return;
  const cx = x + 10;
  /* Bong bóng tên gốc chiếm y-46 .. y-26 → viên danh hiệu đặt ngay trên, cách 3px. */
  const bob = Math.sin(Date.now() / 620) * 1.2;
  const by = y - 50 + bob, h = 15;
  g.save();
  g.font = 'bold 9.5px ' + (typeof IZF !== 'undefined' ? IZF : 'sans-serif');
  g.textAlign = 'center';
  const w = g.measureText(t).width + 14;
  g.fillStyle = 'rgba(6,26,22,.80)';
  rr(g, cx - w / 2, by - h, w, h, h / 2); g.fill();
  g.strokeStyle = 'rgba(226,190,90,.92)'; g.lineWidth = 1.3;
  rr(g, cx - w / 2, by - h, w, h, h / 2); g.stroke();
  g.lineWidth = 2.6; g.strokeStyle = 'rgba(3,12,10,.95)';
  g.strokeText(t, cx, by - 4.5);
  g.fillStyle = '#ffe08a';
  g.fillText(t, cx, by - 4.5);
  g.restore();
  g.textAlign = 'left';
}

/* ---------- 8. BỌC HÀM (ADD-ONLY) ---------- */
if (typeof drawNameTag === 'function' && !window.__crTagHook) {
  window.__crTagHook = 1;
  const _crOldTag = drawNameTag;
  drawNameTag = function (x, y, r) {
    _crOldTag.apply(this, arguments);
    if (r === 'p') { try { crTag(x, y); } catch (e) {} }
  };
  /* skins.js/vfx.js/cloud-vfx.js cùng bọc drawChibi nhưng KHÔNG ai bọc
     drawNameTag → cờ above là đủ, theo bài học v61 (hai bên bọc trùng một hàm). */
}

const _crOldAddXP = addXP;
addXP = function (n) {
  const k = 1 + crBonus('xp') / 100;
  const out = _crOldAddXP(typeof n === 'number' && n > 0 && k > 1 ? Math.round(n * k) : n);
  try { crCheckUp(); } catch (e) {}
  return out;
};
const _crOldAddCoin = addCoin;
addCoin = function (n) {
  const k = 1 + crBonus('coin') / 100;
  return _crOldAddCoin(typeof n === 'number' && n > 0 && k > 1 ? Math.round(n * k) : n);
};

/* ---------- 9. BANNER ĐỘT PHÁ ---------- */
function crCheckUp() {
  const now = crRankIdx();
  if (CR_ST.last < 0) { CR_ST.last = now; return; }
  if (now <= CR_ST.last) { CR_ST.last = now; return; }
  const prev = CR_RANKS[CR_ST.last], r = CR_RANKS[now], upMajor = r.m !== prev.m;
  CR_ST.last = now;
  clearTimeout(CR_ST.timer);
  /* Nhường 1 giây cho banner "LEVEL UP" của engine đọc xong đã (cùng #banner). */
  CR_ST.timer = setTimeout(() => {
    /* Chuông ngân + tiếng đột phá dùng đúng bộ Web Audio của engine. */
    try {
      if (typeof chord === 'function') chord([523, 659, 784, 1046]);
      if (typeof beep === 'function') { beep(392, 'sine', .5, .05); setTimeout(() => beep(523, 'sine', .6, .045), 260); }
    } catch (e) {}
    if (typeof showBanner !== 'function') return;
    showBanner(upMajor ? 'ĐỘT PHÁ ĐẠI CẢNH GIỚI' : 'ĐỘT PHÁ CẢNH GIỚI',
      '☯️ ' + crRealm(r) + ' · Lv.' + r.lv,
      '🎖️ Danh hiệu mới: <b>' + r.t + '</b> · Linh khí +' + CR_MAJORS[r.m].bonus + '%' +
      (upMajor ? ' — <b>' + CR_MAJORS[r.m].name + '</b> mở ra rồi đó!' : ''),
      'violet');
    crRenderCard();
  }, 1000);
}

/* ---------- 10. TICK ---------- */
/* Không vẽ lại HUD mỗi frame: 1 nhịp 500ms là đủ cho đồng hồ phút + trạng thái modal.
   setInterval vẫn chạy khi engine pause (modal mở, tab ẩn không tính FPS ở đây). */
function crTick() {
  try {
    crCss();
    const box = document.getElementById('minimap-box');
    const app = document.getElementById('app');
    const on = !!box && box.style.display !== 'none';
    if (app && app.classList.contains('cr-on') !== on) app.classList.toggle('cr-on', on);
    crRenderCard();
    const m = document.getElementById(CR_MODAL_ID);
    if (m && m.style.display === 'flex') crRenderModal();   /* đang mở bảng thì tiến tu chạy theo từng nhịp */
    CR_ST.booted = true;
  } catch (e) {}
}
setInterval(crTick, 500);
CR_ST.last = crRankIdx();

/* Mặt nạ cho DevTools/test: window.CULTIVATION */
window.CULTIVATION = {
  ranks: CR_RANKS, majors: CR_MAJORS,
  rankIdx: crRankIdx, rank: crRank, realm: crRealm,
  title: crTitle, setTitle: crSetTitle, equip: crEquip,
  isDay: crIsDay, hour: crHour, bonus: crBonus, bonusPct: crBonusPct, spirit: crSpiritLine,
  open: crOpen, close: crClose, tick: crTick, showOn: crShowOn, showSet: crShowSet
};
