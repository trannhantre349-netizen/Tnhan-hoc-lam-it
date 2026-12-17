/* ============================================================
   v1.125 (V65) — js/xianxia-shop.js
   TÀNG BẢO CÁC TU TIÊN: cửa hàng vật phẩm Tu Tiên + thanh Đan Điền
   + cơ chế Ngự Kiếm Phi Hành.

   Module ĐỘC LẬP, ADD-ONLY: nạp sau js/cultivation-rank.js và trước
   js/camera-zoom.js. Không sửa một dòng engine nào — chỉ BỌC
   renderShop/shopTab/switchShopTab/addXP/cafeSpd/update/updateBuffBar/
   crCheckUp/drawChibi/XX_MG_JIE.tick và THÊM DOM (tab thứ 3 trong
   #shop-modal, dải Đan Điền trong #cr-card, nút ⚔️ trong #app).
   Toàn bộ tên gắn cờ XS_/xs_: repo dùng chung một scope lexical nên
   trùng tên const/let ở top-level là SyntaxError giết cả game.

   Năm món bán ra cắt từ assets/img/baked/xianxia_shop_items.png
   (1 hàng x 5 cột, cw = img.width / 5 — xem tools/bake-hell.cjs V65):
     c0 Linh Thạch · c1 Bồi Nguyên Đan · c2 Đan Điền · c3 Bí Kíp Đột Phá
     · c4 Thanh Vân Phi Kiếm (dùng lại chính ô này làm kiếm dưới chân).

   Lưu trữ: Khoá phụ it_xianxia_shop_v1. KHÔNG đụng SAVE_KEY của game.js
   vì saveData() ghi lại save bằng whitelist, mọi khoá Extra bị xoá sạch
   ngay khung hình đầu (bài học V64, xem js/cultivation-rank.js §2).
   ============================================================ */

/* ---------- 1. SỐ LIỆU KHÓA ---------- */
const XS_KEY = 'it_xianxia_shop_v1';
const XS_THACH = 150, XS_THACH5 = 680, XS_THACH_QI = 60, XS_THACH_XP = 120;
const XS_DAN = 350, XS_DAN_XP = 350;
const XS_DD_PRICE = [600, 1200, 2200, 3600, 5500];       // mua cấp 1..5
const XS_MAXQI = [100, 180, 270, 380, 500, 650];         // theo cấp Đan Điền
const XS_QI_BASE = 2;          // Linh Lực tụ được mỗi giây ở Đan Điền cấp 0
const XS_QI_LV = .25;          // +25% tốc độ tụ linh MỖI cấp
const XS_BOOST_ONCE = 900, XS_BOOST_SEC = 300;           // 5 phút
const XS_PERM_PRICE = [1500, 3200, 6000];
const XS_PERM_PCT = [40, 60, 80];
const XS_BREAK_COIN = [300, 500, 750, 1000, 1400, 1900, 2600];  // theo đại cảnh giới m 0..6
const XS_SWORD_PRICE = 2500, XS_FLY_SPD = 1.45, XS_LIFT = 12;
/* Bản đồ ngoài trời được bay — đúng 7 khu người chơi đi lại được. */
const XS_FLY_MAP = { WORLD: 1, STREET: 1, LUNAR_BASE: 1, HEAVEN: 1, INPEACE: 1, HELL: 1, XIANXIA: 1 };
const XS_IC = ['💎', '💊', '🔮', '📜', '⚔️'];

/* ---------- 2. TRẠNG THÁI + LƯU TRÌ ---------- */
const XS_DEF = { thach: 0, dan: 0, dd: 0, tier: 0, boostUntil: 0, sword: 0, fly: 0, qi: 0 };
let XS = null;
const XS_ST = { last: 0, saveAt: 0, dom: 0, ap: -1, booted: false, sig: '' };
const XS_FX = { aura: 0, pillar: 0, shield: 0 };

function xsMaxQi() { return XS_MAXQI[(XS && XS.dd) | 0] || XS_MAXQI[0]; }
function xsLoad() {
  let o = null;
  try { o = JSON.parse(localStorage.getItem(XS_KEY) || 'null'); } catch (e) { o = null; }
  XS = {};
  for (const k in XS_DEF) {
    const v = o ? o[k] : null;
    XS[k] = (typeof v === 'number' && isFinite(v)) ? v : XS_DEF[k];
  }
  XS.dd = Math.max(0, Math.min(XS_DD_PRICE.length, XS.dd | 0));
  XS.tier = Math.max(0, Math.min(XS_PERM_PRICE.length, XS.tier | 0));
  XS.thach = Math.max(0, XS.thach | 0);
  XS.dan = Math.max(0, XS.dan | 0);
  if (XS.qi > xsMaxQi()) XS.qi = xsMaxQi();
  if (XS.qi < 0) XS.qi = 0;
}
function xsSave() { try { localStorage.setItem(XS_KEY, JSON.stringify(XS)); } catch (e) {} }

/* ---------- 3. SUY TRẠNG THÁI ---------- */
function xsIsDay() { try { if (typeof crIsDay === 'function') return crIsDay(); } catch (e) {} return true; }
function xsPermPct() { return XS.tier > 0 ? XS_PERM_PCT[XS.tier - 1] : 0; }
function xsTimedOn() { return XS.boostUntil > Date.now(); }
function xsPct() { return Math.max(xsPermPct(), xsTimedOn() ? XS_PERM_PCT[0] : 0); }
function xsSecLeft() { return Math.max(0, Math.ceil((XS.boostUntil - Date.now()) / 1000)); }
function xsQiRate() {
  let k = 1 + XS_QI_LV * XS.dd;
  if (!xsIsDay()) k *= 2;                    // 🌙 Nguyệt Âm tụ nhanh gấp đôi
  if (S.scene === 'XIANXIA') k *= 2;         // Khu 7 Tông Môn dày đặc linh khí
  return XS_QI_BASE * k;
}
function xsFlyOn() { return !!(XS.sword && XS.fly && XS_FLY_MAP[S.scene]); }
function xsLift(t) { return XS_LIFT + Math.sin(t * 3.1) * 3; }   // 12px nhấp nhô theo sin

/* ---------- 4. CSS RIÊNG ---------- */
function xsCss() {
  if (document.getElementById('xs-style')) return;
  const s = document.createElement('style');
  s.id = 'xs-style';
  s.textContent = [
    /* --- tab thứ 3: ngọc bích + vàng kim, cùng họ .sp-tab nên chiều cao
           và lề khớp đúng hai tab IT của skins.js --- */
    '#shop-modal .sp-tab.xs-tab{color:#0f6a4d;background:linear-gradient(180deg,#e7fff5,#b7f3d8);border-color:#10b981;}',
    '#shop-modal .sp-tab.xs-tab:hover{color:#04241a;background:linear-gradient(180deg,#f2fff8,#d5fae6);}',
    '#shop-modal .sp-tab.xs-tab.act{color:#04241a;border-color:#f59e0b;' +
    'background:linear-gradient(180deg,#4ade80,#10b981);box-shadow:0 0 12px rgba(16,185,129,.55);}',
    /* --- cuộn: html, body mang touch-action:none (css/style.css:326) nên vùng
           danh sách phải tự khai pan-y thì vuốt ngón mới ăn. skins.js đã cho
           .sp-list các thuộc tính này; khai lại kèm .xs-list để Tàng Bảo Các
           không phụ thuộc vào CSS gốc của tab IT. --- */
    '#shop-modal .sp-list.xs-list{min-height:0;overflow-y:auto;overscroll-behavior:contain;' +
    'touch-action:pan-y;-webkit-overflow-scrolling:touch;pointer-events:auto;}',
    /* --- đầu panel --- */
    '.xs-head{display:flex;align-items:center;gap:8px;padding:5px 9px;border-radius:12px;' +
    'background:linear-gradient(100deg,rgba(16,185,129,.22),rgba(245,158,11,.16));' +
    'border:1.5px solid rgba(52,211,153,.45);flex-shrink:0;}',
    '.xs-head b{font-size:12px;font-weight:900;color:#7ef0c2;letter-spacing:.3px;display:block;}',
    '.xs-head small{font-size:9px;font-weight:800;color:#ffe08a;display:block;margin-top:1px;}',
    '.xs-head .xs-hq{margin-left:auto;font-size:9.5px;font-weight:900;color:#04140f;' +
    'background:linear-gradient(90deg,#7ef0c2,#ffe08a);border-radius:99px;padding:3px 9px;white-space:nowrap;}',
    /* --- dòng vật phẩm: dùng lại bố cục .sp-item gốc (flex hàng, trái icon,'
       giữa info, phải nút) nên không đụng CSS cửa hàng IT --- */
    '.xs-item{display:flex;align-items:center;gap:9px;padding:6px 9px;border-radius:12px;' +
    'background:linear-gradient(180deg,#0d2420,#0a1a1c);border:1.5px solid rgba(52,211,153,.3);}',
    '.xs-item.hi{border-color:rgba(245,158,11,.6);background:linear-gradient(180deg,#1a1608,#0d1a16);}',
    '.xs-icv{width:44px;height:44px;flex-shrink:0;border-radius:11px;' +
    'background:radial-gradient(circle at 50% 42%,rgba(126,240,194,.18),rgba(5,22,19,.9) 72%);' +
    'border:1px solid rgba(226,190,90,.4);}',
    '.xs-info{flex:1;min-width:0;}',
    '.xs-info b{display:block;font-size:12px;font-weight:900;color:#eafff5;}',
    '.xs-qty{font-style:normal;font-size:10.5px;font-weight:800;color:#fde047;margin-left:5px;}',
    '.xs-eff{display:block;font-size:10px;font-weight:800;color:#7ef0c2;margin-top:2px;}',
    '.xs-info small{display:block;font-size:9.5px;line-height:1.45;color:#9db8ad;margin-top:3px;}',
    '.xs-acts{display:flex;flex-direction:column;gap:4px;align-items:stretch;flex-shrink:0;}',
    '.xs-row2{display:flex;gap:4px;}',
    '.xs-b{cursor:pointer;font-family:inherit;font-size:10px;font-weight:900;border-radius:9px;' +
    'padding:5px 9px;white-space:nowrap;color:#241300;border:1px solid #fbbf24;' +
    'background:linear-gradient(180deg,#f59e0b,#d97706);}',
    '.xs-b:hover{background:linear-gradient(180deg,#fbbf24,#f59e0b);}',
    '.xs-b.poor{background:#1b2436;border-color:#334155;color:#64748b;}',
    '.xs-b.use{color:#04140f;border-color:#34d399;background:linear-gradient(180deg,#22c98d,#0f8f66);}',
    '.xs-b.use:hover{background:linear-gradient(180deg,#4ade80,#22c98d);}',
    '.xs-b.off{color:#7c93aa;background:#132030;border-color:#2c4055;}',
    '.xs-tag{font-size:9.5px;font-weight:900;color:#86efac;border:1px solid rgba(34,197,94,.45);' +
    'background:rgba(34,197,94,.12);border-radius:9px;padding:4px 8px;white-space:nowrap;text-align:center;}',
    '.xs-note{font-size:9.5px;line-height:1.5;color:#8fd8bd;padding:2px 4px 4px;}',
    /* --- iPhone 13 ngang 844×390: --shop-h ~320px nên nén về icon 32px, bỏ mô tả dài --- */
    '#shop-modal.xs-compact .xs-icv{width:32px;height:32px;}',
    '#shop-modal.xs-compact .xs-info small{display:none;}',
    '#shop-modal.xs-compact .xs-info b{font-size:11px;}',
    '#shop-modal.xs-compact .xs-eff{font-size:9px;margin-top:1px;}',
    '#shop-modal.xs-compact .xs-b{font-size:9px;padding:4px 7px;}',
    '#shop-modal.xs-compact .xs-item{padding:4px 7px;gap:7px;}',
    '#shop-modal.xs-compact .xs-head{padding:3px 7px;}',
    /* --- dải Đan Điền trong thẻ cảnh giới (con của #minimap-box → tự ẩn theo
           Minimap và khi thu gọn khung, đúng như thẻ V64) --- */
    '.xs-qi{margin-top:3px;padding-top:3px;border-top:1px dashed rgba(226,190,90,.35);}',
    '.xs-qi-lb{display:flex;justify-content:space-between;font-size:7px;font-weight:900;color:#8fd8bd;}',
    '.xs-qi-bar{height:6px;margin-top:1px;border-radius:99px;overflow:hidden;' +
    'background:rgba(2,16,12,.75);border:1px solid rgba(226,190,90,.35);}',
    '.xs-qi-fill{height:100%;width:0%;background:linear-gradient(90deg,#22c98d,#7ef0c2,#ffe08a);' +
    'box-shadow:0 0 8px rgba(126,240,194,.6);}',
    '.xs-yc{display:block;width:100%;margin-top:2px;padding:2px 0;border-radius:7px;cursor:pointer;' +
    'font-family:inherit;font-size:7.5px;font-weight:900;color:#c9f7e2;' +
    'background:rgba(34,201,141,.16);border:1px solid rgba(126,240,194,.45);}',
    '.xs-yc.rdy{color:#241300;background:linear-gradient(180deg,#f59e0b,#d97706);border-color:#fbbf24;' +
    'animation:xsPulse 1.15s ease-in-out infinite;}',
    '@keyframes xsPulse{0%,100%{filter:brightness(1)}50%{filter:brightness(1.32)}}',
    /* --- nút ⚔️ Ngự Kiếm: ngay dưới dock phải, trái Minimap, không che #cz-bar --- */
    '#xs-fly{position:absolute;top:60px;right:126px;z-index:97;display:none;align-items:center;gap:4px;' +
    'padding:5px 10px;border-radius:11px;cursor:pointer;font-family:inherit;font-size:10px;font-weight:900;' +
    'letter-spacing:.2px;color:#04241a;background:linear-gradient(180deg,rgba(215,250,230,.94),rgba(110,231,183,.9));' +
    'border:1.5px solid rgba(255,224,138,.9);box-shadow:0 6px 16px rgba(2,40,30,.4);' +
    'backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);touch-action:manipulation;}',
    '#xs-fly.on{color:#241300;background:linear-gradient(180deg,#ffe08a,#f59e0b);' +
    'box-shadow:0 0 16px rgba(245,158,11,.6);}',
    /* --- chip Đột Phá trên dải buff HUD --- */
    '.buff-chip.xs-boost{color:#04140f;background:linear-gradient(108deg,#ffe08a,#f59e0b);' +
    'border-color:#fbbf24;animation:xsPulse 1.4s ease-in-out infinite;}',
    /* --- cls 'gold' cho showBanner(): engine chỉ định nghĩa green/violet/red
           (style.css:1263) nên phải tự khai báo, không banner Đột Phá thành vàng nhạt --- */
    '#banner.gold{border-color:#f59e0b;background:linear-gradient(180deg,#fffdf4,#fff4d6);' +
    'box-shadow:0 20px 55px rgba(23,90,158,.4),0 0 0 4px rgba(245,158,11,.32)}',
    '#banner.gold .b-top{color:#b45309}',
    '#banner.gold .b-sub b{color:#c2410c}'
  ].join('\n');
  document.head.appendChild(s);
}

/* ---------- 5. VẼ ICON TỪ SHEET ---------- */
function xsSheet() {
  const im = (typeof IMG !== 'undefined') ? IMG.xianxiaShop : null;
  return (im && im.width && im.height) ? im : null;
}
/* Vẽ một cột của sheet lên canvas ô vuông (2x cho nét sắc trên màn Retina).
   Ảnh ra của bake-hell là 560x108 = 5 ô 112x108, nét cao 96 neo đáy dòng 104
   nên cắt nguyên ô rồi co theo CHIỀU CAO là các món tự cao bằng nhau. */
function xsIconTo(cv, col) {
  const g = cv.getContext('2d');
  g.clearRect(0, 0, cv.width, cv.height);
  const im = xsSheet();
  if (!im) {
    g.font = Math.round(cv.width * .5) + 'px "Segoe UI Emoji", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(XS_IC[col] || '☯️', cv.width / 2, cv.height / 2);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    return;
  }
  const cw = im.width / 5, ch = im.height;
  const s = cv.height / ch, dw = cw * s, dx = (cv.width - dw) / 2;
  try { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; } catch (e) {}
  g.drawImage(im, col * cw, 0, cw, ch, dx, 0, dw, cv.height);
}
function xsIc(col) {
  return '<canvas class="xs-icv" data-xsic="' + col + '" width="88" height="88"></canvas>';
}
function xsPaintIcons(root) {
  if (!root) return;
  Array.prototype.forEach.call(root.querySelectorAll('.xs-icv'), cv => xsIconTo(cv, +cv.getAttribute('data-xsic') | 0));
}

/* ---------- 6. PANEL TÀNG BẢO CÁC ---------- */
function xsB(fn, price, label) {
  const poor = S.coin < price;
  return '<button class="xs-b' + (poor ? ' poor' : '') + '" onclick="' + fn + '">' +
    label + ' · ' + COIN_IC + ' ' + price.toLocaleString() + '</button>';
}
function xsRowThach() {
  const has = XS.thach > 0;
  return '<div class="xs-item' + (has ? ' hi' : '') + '">' + xsIc(0) +
    '<div class="xs-info"><b>💎 LINH THẠCH<i class="xs-qty">×' + XS.thach + '</i></b>' +
    '<span class="xs-eff">+60 Linh Lực Đan Điền · hoặc ép thẳng +120 Tu Vi</span>' +
    '<small>Đá kết linh khí ngàn năm trong mạch Server Tông Môn. Bấm [DÙNG] để nạp vào Đan Điền, ' +
    'hoặc ép tan thành Tu Vi ngay lập tức. Đặc biệt: khi 💀 Tâm Ma đánh trúng trong ải ' +
    '⚡ ĐỘ KIẾP SERVER (Khu 7), một viên tự vỡ để giữ lại 1 mệnh — không tốn mạng, không thua kiếp.</small></div>' +
    '<div class="xs-acts">' + xsB('xsBuyThach(1)', XS_THACH, 'MUA 1') +
    xsB('xsBuyThach(5)', XS_THACH5, 'GÓI 5') +
    '<div class="xs-row2"><button class="xs-b use' + (has ? '' : ' off') + '" onclick="xsUseThach(\'qi\')">DÙNG +60 KHÍ</button>' +
    '<button class="xs-b use' + (has ? '' : ' off') + '" onclick="xsUseThach(\'xp\')">+120 TU VI</button></div>' +
    '</div></div>';
}
function xsRowDan() {
  const has = XS.dan > 0;
  return '<div class="xs-item' + (has ? ' hi' : '') + '">' + xsIc(1) +
    '<div class="xs-info"><b>💊 BỒI NGUYÊN ĐAN<i class="xs-qty">×' + XS.dan + '</i></b>' +
    '<span class="xs-eff">+' + XS_DAN_XP + ' Tu Vi ngay · hào quang vàng + âm thanh thăng cấp</span>' +
    '<small>Viên đan chín ba lần lửa trong Lò Luyện Đan Khu 7. Tu Vi nhận được chịu đủ hệ số: ' +
    'Bùng Nổ Đột Phá (+' + xsPct() + '%) và Nhật Dương (' + (xsIsDay() ? 'đang BẬT' : 'đang TẮT') + '). ' +
    'Linh Đan là vật phẩm tiêu hao — uống hết phải luyện lại.</small></div>' +
    '<div class="xs-acts">' + xsB('xsBuyDan()', XS_DAN, 'MUA 1') +
    '<button class="xs-b use' + (has ? '' : ' off') + '" onclick="xsUseDan()">🔥 UỐNG ĐAN</button>' +
    '</div></div>';
}
function xsRowDD() {
  const lv = XS.dd, mx = xsMaxQi(), max = lv >= XS_DD_PRICE.length;
  const nxt = max ? mx : XS_MAXQI[lv + 1];
  return '<div class="xs-item' + (max ? ' hi' : '') + '">' + xsIc(2) +
    '<div class="xs-info"><b>🔮 BỔ SUNG ĐAN ĐIỀN<i class="xs-qty">Cấp ' + lv + '/' + XS_DD_PRICE.length + '</i></b>' +
    '<span class="xs-eff">Sức chứa ' + mx + ' → ' + nxt + ' Linh Lực · tụ linh +' + Math.round(XS_QI_LV * lv * 100) + '% → +' +
    Math.round(XS_QI_LV * (max ? lv : lv + 1) * 100) + '%</span>' +
    '<small>Đan Điền là bể chứa Linh Lực: hiện ' + Math.floor(XS.qi) + '/' + mx + ' (' +
    Math.round(XS.qi / mx * 100) + '%), đang tụ ' + xsQiRate().toFixed(2) + '/s. ' +
    'Mỗi cấp mở to thêm bể và +25% tốc độ tụ; 🌙 ban đêm và ☯️ Khu 7 Tông Môn mỗi nơi NHÂN ĐÔI. ' +
    'Đủ 50% bể là bấm được ⚡ VẬN CÔNG dưới thẻ cảnh giới để đổi sạch Linh Lực lấy Tu Vi + Coin thưởng.</small></div>' +
    '<div class="xs-acts">' + (max
      ? '<span class="xs-tag">✔ ĐAN ĐIỀN CẤP 5 — TỐI ĐA</span>'
      : xsB('xsBuyDD()', XS_DD_PRICE[lv], 'NÂNG CẤP ' + (lv + 1))) +
    '<span class="xs-tag" id="xs-qitag">⚡ ' + Math.round(XS.qi / mx * 100) + '% bể</span>' +
    '</div></div>';
}
function xsRowBoost() {
  const t = XS.tier, pct = xsPct(), next = t < XS_PERM_PRICE.length ? t + 1 : 0;
  return '<div class="xs-item' + (pct ? ' hi' : '') + '">' + xsIc(3) +
    '<div class="xs-info"><b>📜 KÍCH HOẠT TU VI ĐỘT PHÁ' +
    (pct ? '<i class="xs-qty">+' + pct + '%</i>' : '') + '</b>' +
    '<span class="xs-eff">Bùng Nổ Tu Vi: +' + XS_PERM_PCT.join('/') + '% TOÀN BỘ Tu Vi nhận được</span>' +
    '<small>Nhân mọi Tu Vi (addXP) từ nhiệm vụ, ải minigame, luyện đan và vận công. ' +
    'Kích hoạt nhanh 900 Coin chạy 5 phút (+40%); bí kíp vĩnh viễn 3 tầng 1.500 / 3.200 / 6.000 ' +
    '(+40 / +60 / +80%). Khi đột phá sang cảnh giới mới còn được thưởng THÊM +50% Coin đột phá ' +
    'và cột sáng linh khí bùng nổ quanh người.' +
    (xsTimedOn() ? ' Đang kích hoạt: còn ' + Math.ceil(xsSecLeft() / 60) + ' phút.' : '') + '</small></div>' +
    '<div class="xs-acts">' +
    '<span class="xs-tag">' + (t ? '✔ BÍ KÍP VĨNH VIỄN TẦNG ' + t + ' (+' + xsPermPct() + '%)'
      : (xsTimedOn() ? '⏳ ĐANG BÙNG NỔ +' + XS_PERM_PCT[0] + '%' : 'CHƯA KÍCH HOẠT')) + '</span>' +
    xsB('xsBoostOnce()', XS_BOOST_ONCE, 'BÙNG NỔ 5′') +
    (next ? xsB('xsBuyPerm(' + next + ')', XS_PERM_PRICE[t], 'VĨNH VIỄN TẦNG ' + next + ' (+' + XS_PERM_PCT[t] + '%)')
      : '<span class="xs-tag">✔ TẦNG 3 — TỐI ĐA</span>') +
    '</div></div>';
}
function xsRowSword() {
  const own = !!XS.sword;
  return '<div class="xs-item' + (own && XS.fly ? ' hi' : '') + '">' + xsIc(4) +
    '<div class="xs-info"><b>⚔️ THANH VÂN PHI KIẾM' +
    (own ? '<i class="xs-qty">' + (XS.fly ? 'ĐANG BAY' : 'ĐÃ MỞ') + '</i>' : '') + '</b>' +
    '<span class="xs-eff">Ngự Kiếm Phi Hành: lơ lửng 12px + vệt kiếm khí · tốc độ ×' + XS_FLY_SPD + '</span>' +
    '<small>Mở vĩnh viễn một lần. Nhân vật đứng trên phi kiếm, kiếm phát sáng xanh ngọc–vàng kim ' +
    'bên dưới, vệt kiếm khí và dải linh khí bay ngược phía sau, nhấp nhô theo sin. Bay được ở MỌI ' +
    'bản đồ ngoài trời: Khu 1, Phố Ngoài, Căn cứ Mặt Trăng, Thiên Đàng, Thánh Đường, Địa Ngục, Tông ' +
    'Môn. Tốc chạy nhân ' + XS_FLY_SPD + ' nên mưa, tuyết dày hay vũng nước không còn kéo chậm lại.</small></div>' +
    '<div class="xs-acts">' + (own
      ? '<button class="xs-b' + (XS.fly ? ' use' : '') + '" onclick="xsFlyToggle()">' +
        (XS.fly ? '⚔️ NGỰ KIẾM: ĐANG BAY' : '⚔️ NGỰ KIẾM: ĐANG TẮT') + '</button>' +
        '<span class="xs-tag">✔ ĐÃ MỞ VĨNH VIỄN</span>'
      : xsB('xsBuySword()', XS_SWORD_PRICE, 'MỞ KIẾM')) +
    '</div></div>';
}
function xsPanel() {
  return '<div class="xs-head"><span style="font-size:18px">☯️</span>' +
    '<div><b>TÀNG BẢO CÁC (TU TIÊN)</b><small>PHÁP BẢO · TRẢ BẰNG COIN · LINH KHÍ TỰ TỤ THEO NGÀY/ĐÊM</small></div>' +
    '<span class="xs-hq">🔮 ' + Math.floor(XS.qi) + '/' + xsMaxQi() + ' Linh Lực · +' + xsQiRate().toFixed(1) + '/s</span></div>' +
    xsRowThach() + xsRowDan() + xsRowDD() + xsRowBoost() + xsRowSword() +
    '<div class="xs-note">💡 Mọi vật phẩm Tu Tiên cất trong kho riêng (it_xianxia_shop_v1) — ' +
    'Coin vẫn lấy từ ví IT, nên phá ải và làm việc phụ là mua được. Đổi tab 🔧/👕 bất cứ lúc nào.</div>';
}
function xsFoot() {
  const own = [];
  if (XS.thach) own.push('💎×' + XS.thach);
  if (XS.dan) own.push('💊×' + XS.dan);
  if (XS.dd) own.push('🔮Cấp ' + XS.dd);
  if (XS.tier) own.push('📜Tầng ' + XS.tier);
  if (XS.sword) own.push('⚔️' + (XS.fly ? 'đang bay' : 'đã mở'));
  return own.length
    ? '🎒 Tàng Bảo Các: <b>' + own.join(' · ') + '</b> — Đan Điền ' + Math.floor(XS.qi) + '/' + xsMaxQi() +
      ' Linh Lực, Tu Vi +' + xsPct() + '%.'
    : '💡 Tàng Bảo Các còn trống — 150 Coin là có viên Linh Thạch đầu tiên, 2.500 Coin mở Phi Kiếm bay khắp thành phố.';
}

/* ---------- 7. HÀNH ĐỘNG MUA / DÙNG ---------- */
function xsPoor(price) {
  showToast('Thiếu ' + (price - S.coin).toLocaleString() + ' Coin — phá ải, làm việc phụ rồi quay lại Tàng Bảo Các nhé!');
  beep(190, 'square', .18, .05);
}
function xsPay(price) {
  if (S.coin < price) { xsPoor(price); return false; }
  S.coin -= price;
  syncHUD();
  return true;
}
function xsRefresh() { if (shopOpen()) renderShop(); }

function xsBuyThach(n) {
  const price = n >= 5 ? XS_THACH5 : XS_THACH * n;
  if (!xsPay(price)) return;
  XS.thach += n;
  xsSave();
  chord([520, 660, 780]);
  showToast('💎 Đã mua ' + n + ' Linh Thạch — ' + price.toLocaleString() + ' Coin (' + XS.thach + ' viên trong kho).');
  xsRefresh();
}
function xsUseThach(mode) {
  if (!XS.thach) { showToast('💎 Hết Linh Thạch — 150 Coin/viên hoặc gói 5 viên 680 Coin ở Tàng Bảo Các.'); beep(200, 'square', .15, .04); return; }
  XS.thach--;
  if (mode === 'xp') {
    addXP(XS_THACH_XP);
    XS_FX.pillar = Date.now() + 1100;
    chord([659, 880, 1174]);
    showToast('💎 Ép tan Linh Thạch — +' + XS_THACH_XP + ' Tu Vi (còn +' + xsPct() + '% Đột Phá).');
  } else {
    const mx = xsMaxQi();
    XS.qi = Math.min(mx, XS.qi + XS_THACH_QI);
    XS_FX.aura = Date.now() + 900;
    beep(760, 'triangle', .12, .04);
    showToast('💎 Nạp Đan Điền +' + XS_THACH_QI + ' Linh Lực — ' + Math.floor(XS.qi) + '/' + mx + '.');
  }
  xsSave();
  syncHUD();
  xsRefresh();
}
function xsBuyDan() {
  if (!xsPay(XS_DAN)) return;
  XS.dan++;
  xsSave();
  chord([520, 660, 780]);
  showToast('💊 Đã mua Bồi Nguyên Đan — ' + XS.dan + ' viên trong hồ lô.');
  xsRefresh();
}
function xsUseDan() {
  if (!XS.dan) { showToast('💊 Hồ lô trống — Bồi Nguyên Đan 350 Coin ở Tàng Bảo Các.'); beep(200, 'square', .15, .04); return; }
  XS.dan--;
  XS_FX.aura = Date.now() + 2600;
  addXP(XS_DAN_XP);                       // đi qua wrapper Đột Phá + Nhật Dương
  xsSave();
  /* "âm thanh thăng cấp": cầu vồng đi lên + chuông ngân của engine */
  chord([523, 659, 784, 1046]);
  setTimeout(() => { try { beep(1318, 'sine', .5, .04); } catch (e) {} }, 220);
  showToast('💊 Bồi Nguyên Đan tan trong Đan Điền — +' + XS_DAN_XP + ' Tu Vi × Đột Phá +' + xsPct() + '%.');
  syncHUD();
  xsRefresh();
}
function xsBuyDD() {
  if (XS.dd >= XS_DD_PRICE.length) { showToast('🔮 Đan Điền đã đạt cấp 5 — bể tối đa ' + XS_MAXQI[XS_MAXQI.length - 1] + ' Linh Lực.'); return; }
  const price = XS_DD_PRICE[XS.dd];
  if (!xsPay(price)) return;
  XS.dd++;
  XS.qi = Math.min(xsMaxQi(), XS.qi);
  xsSave();
  XS_FX.pillar = Date.now() + 1300;
  chord([494, 622, 740, 988]);
  showBanner('ĐAN ĐIỀN NÂNG CẤP', '🔮 Đan Điền Cấp ' + XS.dd,
    'Sức chứa <b>' + xsMaxQi() + '</b> Linh Lực · tụ linh +' + Math.round(XS_QI_LV * XS.dd * 100) + '%', 'green');
  xsRefresh();
}
function xsBoostOnce() {
  if (!xsPay(XS_BOOST_ONCE)) return;
  XS.boostUntil = Math.max(XS.boostUntil, Date.now() + XS_BOOST_SEC * 1000);
  xsSave();
  XS_FX.aura = Date.now() + 2200;
  chord([587, 740, 880, 1175]);
  showBanner('BÙNG NỔ TU VI', '📜 Đột Phá kích hoạt 5 phút',
    'Mọi Tu Vi nhận được <b>+' + XS_PERM_PCT[0] + '%</b> — cày ải ngay cho đáng!', 'gold');
  xsRefresh();
}
function xsBuyPerm(tier) {
  if (tier !== XS.tier + 1 || tier > XS_PERM_PRICE.length) {
    showToast('📜 Phải mua bí kíp theo thứ tự tầng — đang ở tầng ' + XS.tier + '.');
    beep(200, 'square', .15, .04);
    return;
  }
  const price = XS_PERM_PRICE[tier - 1];
  if (!xsPay(price)) return;
  XS.tier = tier;
  xsSave();
  XS_FX.pillar = Date.now() + 1600;
  chord([659, 831, 988, 1319]);
  showBanner('BÍ KÍP VĨNH VIỄN', '📜 Tu Vi Đột Phá Tầng ' + tier,
    'Toàn bộ Tu Vi <b>+' + XS_PERM_PCT[tier - 1] + '%</b> vĩnh viễn · đột phá còn +' +
    '50% Coin thưởng', 'gold');
  xsRefresh();
}
function xsBuySword() {
  if (!xsPay(XS_SWORD_PRICE)) return;
  XS.sword = 1;
  XS.fly = 1;
  xsSave();
  XS_FX.pillar = Date.now() + 1800;
  chord([784, 988, 1175, 1568]);
  showBanner('NGỰ KIẾM PHI HÀNH', '⚔️ Thanh Vân Phi Kiếm đã mở',
    'Tốc độ <b>×' + XS_FLY_SPD + '</b> · bay trên mọi bản đồ ngoài trời · nút ⚔️ trên HUD để bật/tắt', 'gold');
  xsFlyBtnSync();
  xsRefresh();
}
function xsFlyToggle() { xsFlySet(!XS.fly); }
function xsFlySet(on) {
  if (!XS.sword) { showToast('⚔️ Chưa có Phi Kiếm — mở Thanh Vân Phi Kiếm 2.500 Coin ở Tàng Bảo Các.'); beep(200, 'square', .15, .04); return; }
  XS.fly = on ? 1 : 0;
  xsSave();
  if (on) { beep(880, 'triangle', .12, .04); setTimeout(() => { try { beep(1175, 'triangle', .14, .035); } catch (e) {} }, 110); }
  else beep(420, 'triangle', .12, .03);
  xsFlyBtnSync();
  xsRefresh();
  if (typeof updateBuffBar === 'function') { try { updateBuffBar(); } catch (e) {} }
}

/* ---------- 8. VẬN CÔNG ---------- */
function xsYunGong() {
  const mx = xsMaxQi();
  if (XS.qi < mx * .5) {
    showToast('🔮 Đan Điền mới ' + Math.round(XS.qi / mx * 100) + '% — cần đủ 50% (' + Math.ceil(mx * .5) + ' Linh Lực) mới Vận Công được.');
    beep(200, 'square', .16, .04);
    return;
  }
  const q = Math.floor(XS.qi);
  XS.qi = 0;
  xsSave();
  const xp = Math.round(q * 1.2), coin = Math.round(q * .35);
  XS_FX.pillar = Date.now() + 1500;
  addXP(xp);
  addCoin(coin);
  syncHUD();
  chord([440, 587, 740, 880]);
  showBanner('⚡ VẬN CÔNG', '🔮 ' + q + ' Linh Lực → +' + xp + ' Tu Vi',
    'Đan Điền trống · thưởng thêm <b>' + coin + ' Coin</b>' + (xsPct() ? ' · Đột Phá +' + xsPct() + '%' : ''), 'green');
  xsRefresh();
}

/* ---------- 9. TAB TRONG CỬA HÀNG ---------- */
let xsTabOn = false;
let xsFresh = 0;   // vừa bấm vào tab: mở bảng ở ĐẦU danh sách, không giữ cuộn của tab IT
function xsShopTab(on) {
  xsTabOn = !!on;
  /* Tứ Linh và Tàng Bảo Các cùng vẽ lên .sp-list của #shop-modal: mở tab này
     phải đóng tab kia, nếu không bảng dưới (🐾) đè danh sách nhưng dòng gợi ý
     vàng "Tàng Bảo Các còn trống…" của tab trên vẫn nằm chết ở .sp-foot. */
  if (xsTabOn && typeof TLP !== 'undefined' && TLP) TLP.tabOn = false;
  if (xsTabOn) xsFresh = 1;
  renderShop();
  beep(640, 'triangle', .06, .03);
}
/* 844×390: --shop-h ~320px -> nén (xem CSS .xs-compact). Tách riêng vì xoay màn
   hình / đổi cửa sổ không kéo theo renderShop(), chỉ có xsTick() để ý.
   V80: cổng compact ĐÃ bật trên màn ngang mobile (320 và 384 đều < 430) nhưng trước
   đây nó chỉ gắn class cho tab ☯️ rồi gỡ ra ở mọi tab khác -> Phụ Kiện IT / Tủ Đồ /
   Tứ Linh vẫn vẽ hàng cỡ desktop nên chỉ nhô 1 dòng. spCompactSync() là nhãn CHUNG
   cho cả #shop-modal, xs-compact chỉ còn là nhãn riêng của panel Tu Tiên. */
function spCompactSync(m) {
  if (!m) m = document.getElementById('shop-modal');
  if (!m) return false;
  const app = document.getElementById('app');
  const on = (app ? (parseFloat(getComputedStyle(app).getPropertyValue('--shop-h')) || 560) : 560) < 430;
  m.classList.toggle('sp-compact', on);
  return on;
}
function xsTabOff() { xsTabOn = false; }   // tab khác mở ra: im lặng nhường chỗ
function xsCompactSync(m) {
  if (!m) m = document.getElementById('shop-modal');
  if (!m || !xsTabOn) return;
  m.classList.toggle('xs-compact', spCompactSync(m));
}
/* innerHTML cả danh sách = node .sp-list bị thay → scrollTop về 0, người chơi
   đang lăn tới món nào bị bật lên đầu (nghe như "bảng không cuộn"). Đọc vị trí
   cuộn trước, dựng nội dung, trả lại vị trí cũ. */
function xsSetList(list, keep) {
  const k = (typeof keep === 'number' && keep >= 0) ? keep : list.scrollTop;
  list.innerHTML = xsPanel();
  xsPaintIcons(list);
  list.scrollTop = k;
}
/* Gắn trên VỎ #shop-modal chứ không gắn lên .sp-list: danh sách bị innerHTML
   dựng lại bất cứ khi nào chữ ký đổi nên listener gắn thẳng sẽ mất theo node. */
function xsWire(m) {
  if (!m || m.dataset.xsw === '1') return;
  m.dataset.xsw = '1';
  ['wheel', 'touchstart', 'touchmove', 'pointerdown'].forEach(function (t) {
    m.addEventListener(t, function (e) {
      if (xsTabOn && e.target && e.target.closest && e.target.closest('.sp-list')) e.stopPropagation();
    }, { passive: true });
  });
}
/* Phím: engine.js giữ ArrowUp/ArrowDown trong KEY_BLOCK và preventDefault nên
   danh sách không tự cuộn — đăng listener SAU engine để tự dịch .sp-list. */
window.addEventListener('keydown', function (e) {
  if (!xsTabOn) return;
  const m = document.getElementById('shop-modal');
  if (!m || m.style.display !== 'flex') return;
  const l = m.querySelector('.sp-list');
  if (!l) return;
  const c = e.code;
  const down = c === 'ArrowDown' || c === 'PageDown';
  if (!down && c !== 'ArrowUp' && c !== 'PageUp') return;
  e.preventDefault(); e.stopPropagation();
  l.scrollTop += (down ? 1 : -1) *
    (c === 'ArrowUp' || c === 'ArrowDown' ? 52 : Math.max(80, l.clientHeight - 60));
});
const _xsOldRenderShop = renderShop;
renderShop = function () {
  /* renderShop của engine (skins.js) cũng innerHTML lại .sp-list → scrollTop về
     0 NGAY bên trong cú gọi dưới, trước khi phần Tu Tiên kịp đọc. Phải ghi lại
     vị trí cuộn từ TRƯỚC khi nhường máy cho engine. */
  let keep = -1;
  try { const p = document.querySelector('#shop-modal .sp-list'); if (p) keep = p.scrollTop; } catch (e) {}
  if (xsFresh) { xsFresh = 0; keep = 0; }
  _xsOldRenderShop.apply(this, arguments);
  let m = null;
  try { m = shopBox(); } catch (e) { return; }
  if (!m) return;
  xsWire(m);
  const tabs = m.querySelector('.sp-tabs');
  const list = m.querySelector('.sp-list') || m.querySelector('.wd-list');
  if (!tabs || !list) return;
  /* skins.js dựng lại tabs.innerHTML MỖI lần render -> tab của mình phải được
     chèn lại sau đó (nên bọc sau, không sửa skins.js). */
  let mine = document.getElementById('xs-tab');
  if (!mine) {
    mine = document.createElement('button');
    mine.id = 'xs-tab';
    mine.className = 'sp-tab xs-tab';
    mine.textContent = '☯️ Tàng Bảo Các (Tu Tiên)';
    mine.addEventListener('click', () => xsShopTab(!xsTabOn));
    const hint = tabs.querySelector('.sp-tab-hint');
    tabs.insertBefore(mine, hint || null);
  } else if (mine.parentNode !== tabs) {
    const hint = tabs.querySelector('.sp-tab-hint');
    tabs.insertBefore(mine, hint || null);
  }
  if (xsTabOn) {
    Array.prototype.forEach.call(tabs.querySelectorAll('.sp-tab'),
      b => b.classList.toggle('act', b === mine));
    m.classList.remove('wd-mode');
    list.className = 'sp-list xs-list';
    xsSetList(list, keep);
    XS_ST.sig = xsSig();          // tick 250ms chỉ vẽ lại khi chữ ký đổi
    const foot = m.querySelector('.sp-foot');
    if (foot) foot.innerHTML = xsFoot();
    xsCompactSync(m);
  } else {
    mine.classList.remove('act');
    m.classList.remove('xs-compact');
    spCompactSync(m);            // tab IT/Tứ Linh vẫn cần nhãn nén chung
  }
};
/* Hai hàm đổi tab của IT phải tắt tab Tu Tiên, nếu không panel cũ ở lại. */
const _xsOldShopTab = shopTab;
shopTab = function (t) { xsTabOn = false; return _xsOldShopTab.apply(this, arguments); };
const _xsOldSwitch = switchShopTab;
switchShopTab = function (t) { xsTabOn = false; return _xsOldSwitch.apply(this, arguments); };

/* ---------- 10. NÚT ⚔️ TRÊN HUD ---------- */
function xsFlyBtn() {
  let b = document.getElementById('xs-fly');
  if (b) return b;
  const app = document.getElementById('app');
  if (!app) return null;
  b = document.createElement('button');
  b.id = 'xs-fly';
  b.type = 'button';
  /* preventDefault: #app có handler pointer chung của game (kéo camera zoom)
     — nút HUD nào cũng phải chặn, theo đúng cách camera-zoom.js làm. */
  b.addEventListener('pointerdown', e => e.stopPropagation());
  b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); xsFlyToggle(); });
  app.appendChild(b);
  return b;
}
function xsFlyBtnSync() {
  const b = xsFlyBtn();
  if (!b) return;
  b.style.display = XS.sword ? 'flex' : 'none';
  b.classList.toggle('on', !!XS.fly);
  b.textContent = XS.fly ? '⚔️ NGỰ KIẾM' : '⚔️ ĐẬU KIẾM';
  b.title = XS.fly ? 'Ngự Kiếm Phi Hành đang BẬT — tốc ×1.45, bay mọi bản đồ ngoài trời'
    : 'Bấm để ngự kiếm bay lên (×1.45 tốc độ)';
}

/* ---------- 11. DẢI ĐAN ĐIỀN TRONG THẺ CẢNH GIỚI ---------- */
/* #cr-card (V64) là con của #minimap-box: thẻ cao bao nhiêu thì nút 🗺️ bị đẩy
   xuống bấy nhiêu (--cr-ap do cultivation-rank.js đo offsetHeight), nên dải
   Đan Điền nằm TRONG thẻ là tự động được tính chiều cao, tự ẩn theo Minimap
   và theo #minimap-box.folded — không phải giành quyền ghi --cr-ap. */
function xsQiStrip() {
  const card = (typeof crCard === 'function') ? crCard() : document.getElementById('cr-card');
  if (!card) return null;
  let s = card.querySelector('.xs-qi');
  if (s) return s;
  s = document.createElement('div');
  s.className = 'xs-qi';
  s.innerHTML = '<div class="xs-qi-lb"><span>🔮 ĐAN ĐIỀN</span><b id="xs-qi-pc">0%</b></div>' +
    '<div class="xs-qi-bar"><div class="xs-qi-fill" id="xs-qi-fill"></div></div>' +
    '<button type="button" class="xs-yc" id="xs-yc" onclick="xsYunGong()">⚡ VẬN CÔNG</button>';
  /* #cr-card có click -> mở bảng cảnh giới; dải này phải chặn để bấm Vận Công
     không vô tình mở modal. */
  s.addEventListener('click', e => e.stopPropagation());
  card.appendChild(s);
  return s;
}
function xsQiRender() {
  const s = xsQiStrip();
  if (!s || s.style.display === 'none') return;
  const mx = xsMaxQi(), pc = Math.max(0, Math.min(100, Math.round(XS.qi / mx * 100)));
  const f = document.getElementById('xs-qi-fill'), t = document.getElementById('xs-qi-pc'), b = document.getElementById('xs-yc');
  if (f) f.style.width = pc + '%';
  if (t) t.innerText = pc + '%';
  if (b) {
    const rdy = XS.qi >= mx * .5;
    b.classList.toggle('rdy', rdy);
    b.innerText = rdy ? '⚡ VẬN CÔNG' : '⚡ ' + pc + '%/50%';
    b.title = rdy ? 'Đổi toàn bộ ' + Math.floor(XS.qi) + ' Linh Lực lấy Tu Vi + Coin thưởng'
      : 'Cần đủ 50% bể (' + Math.ceil(mx * .5) + ' Linh Lực)';
  }
}

/* ---------- 12. FX TRÊN CANVAS (hệ WORLD: bám camera + zoom miễn phí) ---------- */
const XS_SPR = {};
function xsGlow(key) {
  if (XS_SPR[key]) return XS_SPR[key];
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const stops = key === 'gold'
    ? [[0, 'rgba(255,255,255,.95)'], [.32, 'rgba(255,224,138,.6)'], [.66, 'rgba(245,158,11,.24)'], [1, 'rgba(245,158,11,0)']]
    : [[0, 'rgba(255,255,255,.95)'], [.34, 'rgba(126,240,194,.55)'], [.7, 'rgba(56,189,248,.22)'], [1, 'rgba(56,189,248,0)']];
  const rad = g.createRadialGradient(64, 64, 2, 64, 64, 62);
  stops.forEach(s => rad.addColorStop(s[0], s[1]));
  g.fillStyle = rad;
  g.fillRect(0, 0, 128, 128);
  XS_SPR[key] = c;
  return c;
}
/* Vệt kiếm khí + dải linh khí bay ngược phía sau, và quầng sáng đỡ thân kiếm. */
function xsFlyTrail(cx, by, dir, t, moving) {
  const g = (typeof ctx !== 'undefined') ? ctx : null;
  if (!g) return;
  const back = dir > 0 ? -1 : 1;      // dir>0 là quay mặt sang phải -> đuôi trái
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.drawImage(xsGlow('jade'), cx - 46, by - 16, 92, 34);
  for (let i = 0; i < 4; i++) {
    const p = ((t * (moving ? 1.5 : .7)) + i * .25) % 1;
    const len = 26 + i * 9, a = (moving ? .5 : .26) * (1 - p);
    const yy = by - 8 + i * 4 + Math.sin(t * 3 + i * 1.7) * 2.2;
    g.strokeStyle = i % 2 ? 'rgba(255,224,138,' + a.toFixed(3) + ')' : 'rgba(126,240,194,' + a.toFixed(3) + ')';
    g.lineWidth = 3.2 - i * .6;
    g.beginPath();
    g.moveTo(cx + back * (12 + p * len), yy);
    g.quadraticCurveTo(cx + back * (12 + p * len + len * .45), yy + Math.sin(t * 4 + i) * 3.4,
                       cx + back * (12 + p * len + len), yy + Math.sin(t * 2.2 + i) * 2);
    g.stroke();
  }
  g.restore();
}
/* Thanh kiếm: ô 5 của sheet, xoay cho lưỡi nằm ngang theo hướng bay. */
function xsFlySword(cx, by, dir, t) {
  const im = xsSheet(), g = (typeof ctx !== 'undefined') ? ctx : null;
  if (!im || !g) return;
  const cw = im.width / 5, ch = im.height, W = 58, H = W * ch / cw;
  g.save();
  g.translate(cx, by + 3);
  if (dir > 0) g.rotate(.72); else { g.scale(-1, 1); g.rotate(.72); }
  try { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; } catch (e) {}
  g.globalAlpha = .95 + Math.sin(t * 5) * .05;
  g.drawImage(im, 4 * cw, 0, cw, ch, -W / 2, -H / 2, W, H);
  g.restore();
}
/* Hào quang vàng của Bồi Nguyên Đan + cột sáng bùng nổ khi đột phá / vận công. */
function xsPillarFx(cx, fy, until, t, gold) {
  const g = (typeof ctx !== 'undefined') ? ctx : null;
  const left = until - Date.now();
  if (!g || left <= 0) return;
  const k = 1 - left / 1600;                 // 0 -> 1 suốt vòng đời
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = Math.max(0, Math.min(1, left / 700));
  g.drawImage(xsGlow(gold ? 'gold' : 'jade'), cx - 22, fy - 150 - k * 26, 44, 178 + k * 30);
  for (let i = 0; i < 2; i++) {
    const r = 14 + ((k * 1.6 + i * .5) % 1) * 44;
    g.strokeStyle = i ? 'rgba(255,224,138,.55)' : 'rgba(126,240,194,.6)';
    g.lineWidth = 2.4;
    g.beginPath();
    g.ellipse(cx, fy - 4 - i * 10, r, r * .3, 0, 0, Math.PI * 2);
    g.stroke();
  }
  for (let i = 0; i < 7; i++) {
    const a = t * 2.2 + i * .9, rr = 10 + ((k * 2 + i * .14) % 1) * 34;
    g.fillStyle = 'rgba(255,242,180,' + (.22 + .3 * Math.abs(Math.sin(a))).toFixed(3) + ')';
    g.beginPath();
    g.arc(cx + Math.cos(a) * rr * .8, fy - 12 - ((k * 120 + i * 22) % 120), 2.1, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}
function xsAuraFx(cx, cy, t) {
  const g = (typeof ctx !== 'undefined') ? ctx : null;
  const left = XS_FX.aura - Date.now();
  if (!g || left <= 0) return;
  const k = left / 2600;
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = Math.min(1, k * 1.6) * .8;
  g.drawImage(xsGlow('gold'), cx - 44, cy - 46, 88, 92);
  g.strokeStyle = 'rgba(255,224,138,' + (.25 + .45 * k).toFixed(3) + ')';
  g.lineWidth = 2;
  g.beginPath();
  g.ellipse(cx, cy + 26, 22 + Math.sin(t * 6) * 3, 7, 0, 0, Math.PI * 2);
  g.stroke();
  for (let i = 0; i < 6; i++) {
    const a = t * 3 + i * 1.047, rr = 20 + Math.sin(t * 2 + i) * 5;
    g.fillStyle = 'rgba(255,242,180,' + (.3 + .35 * Math.abs(Math.sin(a * 2))).toFixed(3) + ')';
    g.beginPath();
    g.arc(cx + Math.cos(a) * rr, cy - 4 + Math.sin(a) * rr * .55 - ((t * 26 + i * 12) % 34), 2, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

/* ---------- 13. BỌC HÀM (ADD-ONLY, MỘT LẦN LÚC PARSE) ---------- */
/* Cột sáng bùng nổ: có Đột Phá thì ngả vàng kim, không thì ngọc bích.
   Khai báo TRƯỚC wrapper vì drawChibi có thể được gọi ngay lúc parse. */
let XS_PILLAR_GOLD = false;

/* 13a) drawChibi('p'): nâng người 12px + kiếm + vệt linh khí.
        Nắm drawChibi chứ không nắm drawSprite vì mọi bản đồ (kể cả wrapper của
        weather-noel.js gọi drawChibi trực tiếp cho đồ cầm tay) đều đi qua đây,
        và toạ độ đang ở hệ WORLD nên bám camera cuộn + zoom miễn phí. */
const _xsOldChibi = drawChibi;
drawChibi = function (x, y, r) {
  if (r !== 'p' || !XS) return _xsOldChibi.apply(this, arguments);
  const fly = xsFlyOn();
  const t = Date.now() / 1000;
  const cx = x + 10, fy = y + 30;
  const dir = (typeof S !== 'undefined' && S.p && S.p.dir > 0) ? 1 : -1;
  const moving = !!(typeof S !== 'undefined' && S.p && S.p.moving);
  const lift = fly ? xsLift(t) : 0;
  const by = fy - lift;
  if (fly) xsFlyTrail(cx, by, dir, t, moving);
  _xsOldChibi(x, y - lift, r);
  if (fly) xsFlySword(cx, by, dir, t);
  if (XS_FX.pillar > Date.now()) xsPillarFx(cx, fy, XS_FX.pillar, t, XS_PILLAR_GOLD);
  xsAuraFx(cx, by - 22, t);
};

/* 13a2) vfxShadow(): bóng + Neo bụi của vfx.js vẽ theo đúng y mà drawChibi nhận,
         tức ĐÃ bị nâng 12px → bóng dính gót chân, mất chiều sâu bay. Kéo cả hai
         về mặt đất. VFX.anchor gán ở vfx.js:154 NGAY TRƯỚC lời gọi này nên sửa
         được tại chỗ, không phải đụng vfx.js. */
const _xsOldShadow = vfxShadow;
vfxShadow = function (x, y) {
  if (!xsFlyOn()) return _xsOldShadow.apply(this, arguments);
  const lift = xsLift(Date.now() / 1000);
  try { VFX.anchor.y = y + lift + 30; } catch (e) {}
  return _xsOldShadow.call(this, x, y + lift);
};

/* 13b) cafeSpd(): engine.js:1456 đọc hàm này mỗi frame qua guard typeof.
     xianxia.js đã bọc (Linh Quả +30% ở Khu 7) — mình bọc tiếp sau, parse-time
     nên không ai bọc lại ai (cờ __xsHook chỉ để an toàn khi test). */
if (!window.__xsCafeHook) {
  window.__xsCafeHook = 1;
  const _xsOldCafe = cafeSpd;
  cafeSpd = function () {
    const v = _xsOldCafe.apply(this, arguments);
    return xsFlyOn() ? v * XS_FLY_SPD : v;
  };
}

/* 13c) addXP(): Bùng Nổ Tu Vi nhân mọi Tu Vi dương (nhiệm vụ, ải, luyện đan,
     vận công, Linh Đan, Linh Thạch). skins.js và cultivation-rank.js đã bọc
     trước nên mình nằm ngoài cùng -> nhân trên cả hai hệ số đó. */
const _xsOldAddXP = addXP;
addXP = function (n) {
  const p = xsPct();
  return _xsOldAddXP(typeof n === 'number' && n > 0 && p > 0 ? Math.round(n * (1 + p / 100)) : n);
};

/* 13d) crCheckUp(): đột phá cảnh giới -> +50% Coin thưởng (chỉ khi Đột Phá)
     và cột sáng bùng nổ quanh người. crCheckUp tự đẩy CR_ST.last nên phải đọc
     mốc TRƯỚC khi gọi bản gốc. */
if (typeof crCheckUp === 'function') {
  const _xsOldCheckUp = crCheckUp;
  crCheckUp = function () {
    const i = crRankIdx(), prev = CR_ST.last;
    _xsOldCheckUp.apply(this, arguments);
    try {
      if (prev >= 0 && i > prev) {
        const r = CR_RANKS[i], upMajor = CR_RANKS[prev] ? CR_RANKS[prev].m !== r.m : true;
        XS_PILLAR_GOLD = xsPct() > 0;
        XS_FX.pillar = Date.now() + (upMajor ? 2200 : 1500);
        const bonus = Math.round((XS_BREAK_COIN[r.m] || 300) * (xsPct() > 0 ? 1.5 : 1));
        /* Nhường banner ĐỘT PHÁ của V64 (trễ 1s) đọc xong đã, rồi mới thưởng. */
        setTimeout(() => {
          try {
            addCoin(bonus);
            syncHUD();
            showToast('🎁 Coin thưởng đột phá ' + (xsPct() > 0 ? '(Đột Phá +50%) ' : '') + '+' + bonus.toLocaleString() + ' Coin!');
            chord([659, 988, 1319]);
          } catch (e) {}
        }, 2100);
      }
    } catch (e) {}
  };
}

/* 13e) update(): tụ Linh Lực theo THỜI GIAN CHƠI (engine pause khi mở modal là
     Đan Điền dừng tụ — không có chuyện để ngửa tab ăn Linh Lực miễn phí). */
const _xsOldUpd = update;
update = function () {
  const now = performance.now();
  const dt = Math.min(.05, (now - XS_ST.last) / 1000);
  XS_ST.last = now;
  _xsOldUpd.apply(this, arguments);
  try {
    const mx = xsMaxQi();
    if (XS.qi < mx) XS.qi = Math.min(mx, XS.qi + xsQiRate() * dt);
    if (now - XS_ST.saveAt > 5000) { XS_ST.saveAt = now; xsSave(); }
  } catch (e) {}
};

/* 13f) updateBuffBar(): chip 📜 phát sáng khi Đột Phá còn hiệu lực.
     Bản gốc rebuild innerHTML cả dải mỗi lần buffSig đổi -> phải gắn lại SAU
     khi gọi nó (đúng khuôn skins.js:181 và inpeace.js:2046). */
const _xsOldBuff = updateBuffBar;
updateBuffBar = function () {
  _xsOldBuff.apply(this, arguments);
  const bar = document.getElementById('buff-bar');
  if (!bar) return;
  let chip = bar.querySelector('.xs-boost');
  const p = xsPct();
  if (!p) { if (chip) chip.remove(); return; }
  if (!chip) {
    chip = document.createElement('span');
    chip.className = 'buff-chip xs-boost';
    bar.appendChild(chip);
  }
  chip.setAttribute('data-tip', '📜 Bùng Nổ Tu Vi +' + p + '% toàn bộ Tu Vi' +
    (xsPermPct() >= p ? ' (bí kíp tầng ' + XS.tier + ')' : ' · còn ' + Math.ceil(xsSecLeft() / 60) + '′'));
  chip.textContent = '📜';
  bar.classList.remove('hidden');
};

/* 13g) XX_MG_JIE.tick(): ải ⚡ ĐỘ KIẾP SERVER — một viên Linh Thạch tự vỡ để
     giữ lại đúng mạng vừa mất. `g.life--` (xianxia.js:1773) là nơi DUY NHẤT
     trừ mạng, và điều kiện thua chỉ được xét ở đầu tick KẾ TIẾP, nên khôi phục
     ngay sau khi bản gốc chạy là chặn được thua. */
if (typeof XX_MG_JIE !== 'undefined' && XX_MG_JIE && XX_MG_JIE.tick && !XX_MG_JIE.__xsHook) {
  XX_MG_JIE.__xsHook = 1;
  const _xsOldJieTick = XX_MG_JIE.tick;
  XX_MG_JIE.tick = function (g, dt) {
    const life = g.life;
    _xsOldJieTick.call(this, g, dt);
    try {
      if (g.life < life && XS.thach > 0) {
        g.life = life;
        XS.thach--;
        xsSave();
        XS_FX.aura = Date.now() + 1400;
        if (typeof showToast === 'function') showToast('💎 Linh Thạch vỡ tan — lôi kiếp không lấy được mệnh! Còn ' + XS.thach + ' viên.');
        try { chord([880, 1175, 1568]); } catch (e) {}
      }
    } catch (e) {}
  };
}

/* ---------- 14. TICK DOM (250ms: dải Đan Điền + nút ⚔️ + footer) ---------- */
/* Panel CHỈ vẽ lại khi có thứ thật sự đổi (tiền trong ví, số món, cấp, tab ngày/
   đêm, phút Đột Phá). Trước đây mỗi 250ms innerHTML cả danh sách — DOM bị thay
   giữa chừng nên click/mouseup rơi cái, và:hover mất. Phần Linh Lực chạy từng
   giây thì ghi trực tiếp vào 2 ô cần hiển thị. */
function xsSig() {
  return [S.coin, XS.thach, XS.dan, XS.dd, XS.tier, XS.sword, XS.fly,
    Math.ceil(xsSecLeft() / 60), xsIsDay() ? 1 : 0].join('|');
}
function xsLive() {
  const mx = xsMaxQi(), pc = Math.round(XS.qi / mx * 100);
  const hq = document.querySelector('#shop-modal .xs-hq');
  if (hq) hq.innerText = '🔮 ' + Math.floor(XS.qi) + '/' + mx + ' Linh Lực · +' + xsQiRate().toFixed(1) + '/s';
  const tg = document.getElementById('xs-qitag');
  if (tg) tg.innerText = '⚡ ' + pc + '% bể';
  const foot = document.querySelector('#shop-modal .sp-foot');
  if (foot && xsTabOn) foot.innerHTML = xsFoot();
}
function xsTick() {
  try {
    xsCss();
    xsFlyBtnSync();
    xsQiRender();
    /* Bật Đột Phá là chip phải sáng ngay, đừng đợi một lần lên cấp kế tiếp.
       updateBuffBar tự early-return khi chữ ký buff không đổi nên gọi dày vô hại. */
    if (typeof updateBuffBar === 'function') { try { updateBuffBar(); } catch (e) {} }
    const m = document.getElementById('shop-modal');
    if (m && m.style.display === 'flex') {
      spCompactSync(m);          // nhãn nén chung, chạy cả khi đang ở tab khác
      if (xsTabOn) xsCompactSync(m);
    }
    if (xsTabOn && m && m.style.display === 'flex') {
      const sg = xsSig();
      const list = m.querySelector('.sp-list');
      if (list && sg !== XS_ST.sig) {
        XS_ST.sig = sg;
        xsSetList(list);
      } else if (list) {
        xsLive();
      }
    }
    XS_ST.booted = true;
  } catch (e) {}
}
setInterval(xsTick, 250);

/* ---------- 15. KHỞI ĐỘNG ---------- */
xsCss();
xsLoad();
XS_ST.last = performance.now();
try { xsFlyBtnSync(); } catch (e) {}
try { if (typeof updateBuffBar === 'function') updateBuffBar(); } catch (e) {}

/* Mặt nạ cho DevTools/test: window.XIANXIA_SHOP */
window.XIANXIA_SHOP = {
  st: () => XS, def: XS_DEF, key: XS_KEY,
  load: xsLoad, save: xsSave,
  maxQi: xsMaxQi, qiRate: xsQiRate, pct: xsPct, permPct: xsPermPct, timedOn: xsTimedOn,
  secLeft: xsSecLeft, isDay: xsIsDay, fly: xsFlyOn, lift: xsLift, flySpd: () => XS_FLY_SPD,
  buyThach: xsBuyThach, useThach: xsUseThach, buyDan: xsBuyDan, useDan: xsUseDan,
  buyDD: xsBuyDD, boostOnce: xsBoostOnce, buyPerm: xsBuyPerm, buySword: xsBuySword,
  flySet: xsFlySet, yunGong: xsYunGong,
  tabSet: xsShopTab, tabOff: xsTabOff, compactSync: spCompactSync,
  panel: xsPanel, foot: xsFoot, paintIcons: xsPaintIcons,
  iconTo: xsIconTo, sheet: xsSheet, fx: XS_FX, tick: xsTick,
  prices: { thach: XS_THACH, thach5: XS_THACH5, dan: XS_DAN, dd: XS_DD_PRICE,
    boost: XS_BOOST_ONCE, perm: XS_PERM_PRICE, sword: XS_SWORD_PRICE },
  maxqi: XS_MAXQI, pctTable: XS_PERM_PCT, flyMaps: XS_FLY_MAP
};
