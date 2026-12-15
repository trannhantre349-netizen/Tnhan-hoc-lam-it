/* ============================================================
   v1.124 (V64) — js/cultivation-rank.js
   CẢNH GIỚI TU TIÊN IT + BẢNG DANH HIỆU GẮN CHU KỲ NGÀY/ĐÊM.
   V76: bảng màu đổi đồng loạt sang Ngọc Bích – Vàng Kim cho cả modal lẫn thẻ Minimap,
   thanh cuộn vàng kim 12px, kéo-thả bằng chuột trái và tự canh giữa dòng hiện tại.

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
    /* V76 — TÔNG NGỌC BÍCH – VÀNG KIM: #d4af37 viền kim, #fbbf24 chữ nhấn,
       #14b8a6 ngọc trầm. Bỏ hẳn nền đen xám lệch tông + xanh lá neon chói cũ. */
    '#cr-card{position:absolute;top:calc(100% + 2px);left:4px;width:74px;box-sizing:border-box;' +
    'padding:4px 5px 5px;border-radius:12px;cursor:pointer;text-align:center;line-height:1.15;' +
    'background:linear-gradient(165deg,#071c20 0%,#0a262b 58%,#082024 100%);' +
    'border:1.5px solid rgba(212,175,55,.82);color:#e6f7f2;' +
    'box-shadow:0 6px 18px rgba(1,12,14,.6),inset 0 0 0 1px rgba(251,191,36,.16),0 0 12px rgba(20,184,166,.16);' +
    'backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);z-index:14;' +
    'font-family:inherit;user-select:none;}' +
    '#cr-card:hover{border-color:#fbbf24;box-shadow:0 8px 22px rgba(1,12,14,.66),0 0 16px rgba(251,191,36,.28);}' +
    '.cr-rl{font-size:9px;font-weight:900;color:#7ef0c2;text-shadow:0 1px 2px rgba(0,20,14,.9);letter-spacing:.1px;}' +
    '.cr-tt{font-size:7.5px;font-weight:800;color:#ffe08a;margin-top:1px;text-shadow:0 1px 2px rgba(30,18,0,.9);overflow-wrap:anywhere;}' +
    '.cr-sp{font-size:7.5px;font-weight:900;margin-top:2px;border-radius:99px;padding:1px 3px;}' +
    '.cr-sp.day{color:#4a2c04;background:linear-gradient(90deg,rgba(255,214,102,.95),rgba(255,242,180,.85));}' +
    '.cr-sp.night{color:#e6f0ff;background:linear-gradient(90deg,rgba(84,110,220,.92),rgba(140,170,255,.8));}' +
    '.cr-op{font-size:7px;font-weight:900;color:#9fd8c8;margin-top:3px;border-radius:99px;padding:1px 2px;' +
    'border:1px dashed rgba(212,175,55,.45);background:rgba(20,184,166,.10);}' +
    /* Dải ĐAN ĐIỀN + nút VẬN CÔNG của js/xianxia-shop.js là con CỦA #cr-card nên
       đổi tông ngay tại đây: quy tắc #cr-card + lớp thắng .xs-yc/.xs-qi của bạn ấy
       về đặc tính, khỏi phải sửa qua file khác. */
    '#cr-card .xs-qi{border-top:1px dashed rgba(212,175,55,.3);}' +
    '#cr-card .xs-qi-lb{color:#9fd8c8;}' +
    '#cr-card .xs-qi-bar{background:rgba(3,14,16,.8);border:1px solid rgba(212,175,55,.34);}' +
    '#cr-card .xs-qi-fill{background:linear-gradient(90deg,#0f766e,#14b8a6,#fbbf24);' +
    'box-shadow:0 0 8px rgba(251,191,36,.4);}' +
    '#cr-card .xs-yc{color:#ffe9b0;background:linear-gradient(180deg,rgba(251,191,36,.18),rgba(9,44,46,.6));' +
    'border:1px solid #d4af37;}' +
    '#cr-card .xs-yc.rdy{color:#3b2a06;background:linear-gradient(180deg,#fcd34d,#e0a52a);' +
    'border:1px solid #d4af37;box-shadow:0 0 10px rgba(251,191,36,.4);}' +
    '/* Thu gọn khung (dấu –): thẻ cảnh giới biến mất theo bản đồ, đúng tinh thần "ẩn khi ẩn Minimap". */' +
    '#minimap-box.folded #cr-card{display:none!important;}' +
    /* --- Nút 🗺️ Khu vực nằm ngay dưới khung: đẩy xuống đúng bề cao thẻ (biến do JS đo) --- */
    '#app.cr-on #ap-open-btn{top:var(--cr-ap,220px)!important;}' +

    /* --- Modal bảng cảnh giới — cùng tông Ngọc Bích – Vàng Kim với thẻ ---
       Viền kép: 1,5px vàng kim cổ điển BÊN NGOÀI + 1px vàng mờ BÊN TRONG nhờ
       inset shadow, thay cho viền 2px ngọc chói và nền xanh lá sáng cũ. --- */
    '#cr-modal{background:linear-gradient(180deg,#06181b 0%,#0b2529 100%);' +
    'border:1.5px solid #d4af37!important;box-shadow:inset 0 0 0 1px rgba(251,191,36,.25),0 12px 36px rgba(0,0,0,.75);' +
    'color:#e6f7f2;}' +
    '#cr-modal .m-head{background:linear-gradient(90deg,#092c2e,#0f3d3e,#092c2e);' +
    'border-bottom:1.5px solid rgba(212,175,55,.72);color:#fbbf24;' +
    'text-shadow:0 1px 2px rgba(1,14,16,.75);font-size:12px;}' +
    '#cr-modal .m-close{width:20px;height:20px;padding:0;border-radius:7px;display:flex;' +
    'align-items:center;justify-content:center;border:1.5px solid #d4af37;background:rgba(6,24,27,.5);' +
    'color:#fbbf24;font-size:10px;font-weight:900;}' +
    '#cr-modal .m-close:hover{background:rgba(251,191,36,.2);border-color:#fbbf24;color:#fff6dd;}' +
    '.cr-top{padding:8px 12px 9px;flex-shrink:0;border-bottom:1.5px dashed rgba(212,175,55,.34);' +
    'background:rgba(9,44,46,.42);}' +
    '.cr-top .row1{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}' +
    '.cr-now{font-size:12.5px;font-weight:900;color:#7ef0c2;text-shadow:0 0 10px rgba(20,184,166,.4);}' +
    '.cr-lv{font-size:10px;font-weight:900;color:#0a1a12;background:#ffe08a;border:1px solid #d4af37;border-radius:99px;padding:1px 8px;}' +
    '.cr-sub{font-size:9.5px;font-weight:800;color:#ffe08a;margin-top:3px;}' +
    '.cr-bar{height:9px;background:rgba(3,14,16,.8);border:1px solid rgba(212,175,55,.4);' +
    'border-radius:99px;overflow:hidden;margin-top:5px;}' +
    '.cr-fill{height:100%;background:linear-gradient(90deg,#0f766e,#14b8a6,#fbbf24);' +
    'box-shadow:0 0 10px rgba(251,191,36,.45);transition:width .25s;}' +
    '.cr-bar-txt{font-size:8.5px;font-weight:800;color:#9fd8c8;margin-top:2px;display:flex;justify-content:space-between;}' +
    '.cr-spirit{margin-top:5px;border-radius:10px;padding:4px 8px;font-size:9.5px;font-weight:900;}' +
    '.cr-spirit.day{color:#4a2c04;border:1px solid rgba(212,175,55,.62);background:linear-gradient(90deg,#ffd666,#fff2b4);}' +
    '.cr-spirit.night{color:#eaf2ff;border:1px solid rgba(148,180,255,.4);background:linear-gradient(90deg,#5470dc,#8caaff);}' +
    '.cr-tgl{margin-top:6px;display:flex;gap:6px;align-items:center;flex-wrap:wrap;}' +
    '.cr-btn{border:1.5px solid rgba(212,175,55,.62);background:rgba(20,184,166,.14);color:#ffe08a;' +
    'border-radius:10px;padding:4px 10px;font-size:9.5px;font-weight:900;cursor:pointer;font-family:inherit;}' +
    '.cr-btn:hover{background:rgba(20,184,166,.26);border-color:#fbbf24;}' +
    '.cr-btn.on{background:linear-gradient(180deg,#14b8a6,#0c5f57);color:#04140f;border-color:#fbbf24;}' +
    /* html, body mang touch-action:none (css/style.css:326) nên con đường cuộn
       PHẢI tự khai pan-y thì trình duyệt mới cho vuốt ngón ở trong bảng.
       overscroll-behavior:contain để cuộn hết danh sách không kéo theo #app.
       cursor:grab + user-select:none là của kiểu KÉO-THẢ (crDragBind): kéo không
       được bôi đen dòng chữ. pan-y đã chặn trình duyệt tự kéo #app. */
    '.cr-list{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;' +
    'touch-action:pan-y;-webkit-overflow-scrolling:touch;pointer-events:auto;' +
    /* KHÔNG khai scrollbar-width / scrollbar-color: vừa khai là Chrome chuyển sang
       bộ vẽ chuẩn và BỎ HẾT quy tắc ::-webkit-scrollbar dưới đó (đo thật: bề rộng
       nhảy 12 -> 15px, mất gradient lẫn khe tối quanh thumb). */
    'padding:6px 10px 12px;cursor:grab;user-select:none;-webkit-user-select:none;}' +
    /* Thanh cuộn 12px vàng kim: mặc định ~15px trắng bóng của Chrome vừa khó bấm
       vừa chói trên nền ngọc. border 2px + background-clip:padding-box tạo khe tối
       quanh con trượt (không dùng outline vì outline không bo theo radius). */
    '.cr-list::-webkit-scrollbar{width:12px}' +
    '.cr-list::-webkit-scrollbar-track{background:rgba(6,24,27,.85);border-radius:6px;' +
    'border:1px solid rgba(212,175,55,.16)}' +
    '.cr-list::-webkit-scrollbar-thumb{background:linear-gradient(180deg,#eab308,#ca8a04);border-radius:7px;' +
    'border:2px solid #06181b;background-clip:padding-box;min-height:34px;}' +
    '.cr-list::-webkit-scrollbar-thumb:hover,.cr-list::-webkit-scrollbar-thumb:active' +
    '{background:linear-gradient(180deg,#fbbf24,#d4af37)}' +
    '.cr-list::-webkit-scrollbar-corner{background:transparent}' +
    '#cr-modal.cr-dragging,#cr-modal.cr-dragging .cr-list{cursor:grabbing}' +
    '.cr-grp{font-size:10px;font-weight:900;color:#7ef0c2;margin:8px 0 4px;padding:3px 8px;' +
    'border-left:3px solid #d4af37;background:rgba(20,184,166,.1);border-radius:0 8px 8px 0;}' +
    '.cr-row{display:flex;align-items:center;gap:7px;padding:4px 7px;border-radius:10px;margin-bottom:3px;' +
    'border:1.5px solid rgba(20,184,166,.22);background:rgba(8,28,32,.9);}' +
    '.cr-row.unl{border-color:rgba(20,184,166,.45);background:linear-gradient(90deg,rgba(20,184,166,.14),rgba(251,191,36,.07));}' +
    '.cr-row.cur{border-color:#fbbf24;background:rgba(251,191,36,.12);' +
    'box-shadow:0 0 14px rgba(251,191,36,.22),inset 0 0 0 1px rgba(251,191,36,.18);}' +
    '.cr-row.lk{opacity:.36;}' +
    '.cr-ic{font-size:14px;width:18px;text-align:center;flex-shrink:0;}' +
    '.cr-info{flex:1;min-width:0;}' +
    '.cr-info b{display:block;font-size:10px;font-weight:900;color:#e6f7f2;}' +
    '.cr-info s{display:block;text-decoration:none;font-size:8.5px;font-weight:800;color:#ffe08a;}' +
    '.cr-row.lk .cr-info b{color:#8fb0ab;}' +
    '.cr-row.lk .cr-info s{color:#8aa39e;}' +
    '.cr-tagr{font-size:8px;font-weight:900;color:#fbbf24;white-space:nowrap;flex-shrink:0;}' +
    /* Nút Trang bị: ngọc bích TRẦM + viền vàng kim, không còn khối xanh neon chói. */
    '.cr-eq{border:1.5px solid #d4af37;background:linear-gradient(180deg,rgba(20,184,166,.42),rgba(9,44,46,.92));' +
    'color:#ffeab0;border-radius:9px;padding:3px 9px;font-size:9px;font-weight:900;cursor:pointer;' +
    'font-family:inherit;flex-shrink:0;text-shadow:0 1px 1px rgba(2,20,16,.6);}' +
    '.cr-eq:hover{background:linear-gradient(180deg,rgba(45,212,191,.6),rgba(13,64,66,.95));border-color:#fbbf24;}' +
    '.cr-eq.worn{background:rgba(251,191,36,.14);color:#fbbf24;border-color:#d4af37;cursor:default;' +
    'text-shadow:none;}' +
    '.cr-hint{font-size:8.5px;font-weight:800;color:#8fb8b3;margin:2px 2px 6px;}' +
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
    '#cr-modal.cr-compact .cr-row{padding:3px 6px;margin-bottom:2px;}' +
    /* Màn ngang/dọc trên điện thoại scale #app xuống ~0.66 → ô ✕ 20px nội vi chỉ còn
       ~13px trên màn, dưới ngưỡng bấm thoải mái. Nén bảng thì phóng nút lên. */
    '#cr-modal.cr-compact .m-close{width:26px;height:26px;font-size:12px;}'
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

/* ---------- 6a. KÉO THẢ CUỘN + TỰ CANH DÒNG HIỆN TẠI ----------
   CR_DRAG.on = đang kéo; endT = lúc nhả tay (hàng rào nuốt click); armed = mới
   bấm xuống trong danh sách, chờ vượt ngưỡng 5px. Danh sách bị crRenderModal()
   dựng lại mỗi 500ms nên KHÔNG được giữ node .cr-list: mọi bước phải tra lại từ
   vỏ modal, node cũ đã chết thì ghi scrollTop vào đó là vô hiệu.
   Chỉ bắt chuột trái: ngón tay đã có pan-y của trình duyệt, tự kéo thêm là đôi
   tốc độ khiến danh sách giật. */
const CR_DRAG = { armed: false, on: false, pid: -1, y0: 0, top0: 0, k: 1, endT: -1e9 };
const CR_WARP = { raf: 0 };
function crListLive() {
  const m = document.getElementById(CR_MODAL_ID);
  return (m && m.style.display === 'flex') ? m.querySelector('.cr-list') : null;
}
/* #app mang transform:scale() của fitApp() → clientY là pixel MÀN, còn scrollTop là
   pixel NỘI VI. Chia cho hệ số này (bề rộng đã scale / bề rộng layout) thì kéo
   100px chuột trên màn scale 2x chỉ cuộn 50px, khớp cảm giác "dính tay". */
function crScale(l) {
  try {
    const w = l.getBoundingClientRect().width, o = l.offsetWidth;
    return (o > 0 && w > 0) ? w / o : 1;
  } catch (e) { return 1; }
}
function crDragBind(m) {
  m.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'touch' || e.button !== 0) return;
    const l = e.target && e.target.closest ? e.target.closest('.cr-list') : null;
    if (!l) return;
    /* Bấm trúng rãnh cuộn thì nhường trình duyệt kéo thumb, không can thiệp.
       Bề ngang rãnh quy ra pixel MÀN cũng bằng đúng tỉ lệ scale của #app. */
    const r = l.getBoundingClientRect(), gutter = (r.width / (l.offsetWidth || 1)) * (l.offsetWidth - l.clientWidth);
    if (gutter > 0 && e.clientX > r.right - gutter - 1) return;
    CR_DRAG.armed = true; CR_DRAG.on = false; CR_DRAG.pid = e.pointerId;
    CR_DRAG.y0 = e.clientY; CR_DRAG.top0 = l.scrollTop; CR_DRAG.k = crScale(l);
    cancelAnimationFrame(CR_WARP.raf); CR_WARP.raf = 0;   /* người chơi tự kéo thì thôi tự canh */
  });
  window.addEventListener('pointermove', function (e) {
    if (!CR_DRAG.armed || e.pointerId !== CR_DRAG.pid) return;
    const raw = e.clientY - CR_DRAG.y0;
    if (!CR_DRAG.on) {
      /* Dưới 5px coi như cú bấm vào nút [Trang bị] / ✕, chưa được chiếm chuột. */
      if (Math.abs(raw) < 5) return;
      CR_DRAG.on = true;
      m.classList.add('cr-dragging');
      try { m.setPointerCapture(e.pointerId); } catch (x) {}
    }
    const l = crListLive();
    if (!l) { CR_DRAG.armed = false; return; }
    l.scrollTop = CR_DRAG.top0 - raw / (CR_DRAG.k || 1);
  });
  const off = function (e) {
    if (!CR_DRAG.armed || (e && e.pointerId !== CR_DRAG.pid)) return;
    CR_DRAG.armed = false;
    if (CR_DRAG.on) { CR_DRAG.on = false; CR_DRAG.endT = performance.now(); m.classList.remove('cr-dragging'); }
  };
  window.addEventListener('pointerup', off);
  window.addEventListener('pointercancel', off);
  window.addEventListener('blur', off);
  /* Con lăn: camera-zoom đã chặn bằng czInModal, ở đây chỉ cần huỷ thế kéo dở. */
  m.addEventListener('wheel', function () { cancelAnimationFrame(CR_WARP.raf); CR_WARP.raf = 0; }, { passive: true });
}
/* Cuộn êm (~280ms) đưa dòng cảnh giới hiện tại vào CHÍNH GIỮA khung nhìn.
   offsetTop của .cr-row tính theo offsetParent = #cr-modal (vỏ mang position:absolute,
   bản thân .cr-list không position) nên PHẢI trừ bớt offsetTop của danh sách, nếu
   không con số bị phình thêm đúng chiều cao header + khối tiến tu (~456px). */
function crCenter(l, cur) {
  if (!l || !cur) return;
  const y = cur.offsetTop - l.offsetTop;
  const to = Math.max(0, Math.min(l.scrollHeight - l.clientHeight, y - (l.clientHeight - cur.offsetHeight) / 2));
  const from = l.scrollTop, d = to - from, t0 = performance.now();
  cancelAnimationFrame(CR_WARP.raf);
  if (Math.abs(d) < 6 || typeof requestAnimationFrame !== 'function') { l.scrollTop = to; return; }
  CR_WARP.raf = requestAnimationFrame(function step() {
    const live = crListLive();
    if (!live || CR_DRAG.armed) { CR_WARP.raf = 0; return; }
    const k = Math.min(1, (performance.now() - t0) / 280);
    live.scrollTop = from + d * (k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
    CR_WARP.raf = k < 1 ? requestAnimationFrame(step) : 0;
  });
}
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
    /* Vừa kéo thả xong mà ngón/chuột nhả đúng trên nút [Trang bị] thì KHÔNG được
       equip — click luôn fire sau pointerup nên lấy mốc thời gian làm hàng rào. */
    if (CR_DRAG.on || performance.now() - CR_DRAG.endT < 260) { try { e.preventDefault(); } catch (x) {} return; }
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
  crDragBind(m);
  document.getElementById('app').appendChild(m);
  return m;
}
function crRowHtml(i) {
  const r = CR_RANKS[i], cur = crRankIdx(), unlocked = crLv() >= r.lv, worn = crTitle() === r.t;
  const cls = 'cr-row ' + (i === cur ? 'cur' : unlocked ? 'unl' : 'lk');
  const right = i === cur
    ? '<span class="cr-tagr">📍 CẢNH GIỚI HIỆN TẠI</span>'
    : unlocked
      ? (worn ? '<span class="cr-eq worn">✔ Đang đeo</span>'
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
  /* Cuộn tới dòng hiện tại NGAY LẦN MỞ ĐẦU (keep < 0) — êm và canh GIỮA khung;
     các nhịp vẽ lại sau thì trả về đúng chỗ cũ, không giật lên đầu bảng. */
  const l = m.querySelector('.cr-list'), cur = m.querySelector('.cr-row.cur');
  if (l) {
    if (keep >= 0) l.scrollTop = keep;
    else crCenter(l, cur);
  }
}
function crOpen() {
  crCss();
  const m = crModal();
  CR_DRAG.armed = false; CR_DRAG.on = false; m.classList.remove('cr-dragging');
  m.innerHTML = '';        // xoá dấu vết lần mở trước để nhịp render này tự cuộn về dòng hiện tại
  /* PHẢI hiện bảng TRƯỚC khi dựng nội dung: crCenter cần clientHeight/offsetTop thật,
     mà display:none thì mọi số đo layout = 0 → đích canh giữa tính ra 0, bảng luôn
     mở ở dòng đầu tiên (Luyện Khí Tầng 1) thay vì cảnh giới hiện tại. */
  m.style.display = 'flex';
  crRenderModal();
  if (typeof beep === 'function') beep(760, 'triangle', .1, .035);
}
function crClose() {
  const m = document.getElementById(CR_MODAL_ID);
  if (m) { m.style.display = 'none'; m.classList.remove('cr-dragging'); }
  CR_DRAG.armed = false; CR_DRAG.on = false;
  cancelAnimationFrame(CR_WARP.raf); CR_WARP.raf = 0;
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
  cancelAnimationFrame(CR_WARP.raf); CR_WARP.raf = 0;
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
  open: crOpen, close: crClose, tick: crTick, showOn: crShowOn, showSet: crShowSet,
  /* Kéo thả + tự canh giữa: CR_DRAG.on = đang kéo, crListLive() = node đang sống. */
  drag: CR_DRAG, list: crListLive, center: crCenter
};
