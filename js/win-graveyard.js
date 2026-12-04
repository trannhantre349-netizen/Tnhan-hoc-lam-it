/* ============================================================
   js/win-graveyard.js — V67 · KHU 8: NGHĨA TRANG WIN DẠO
   ------------------------------------------------------------
   ADD-ONLY theo đúng khuôn js/hell.js / js/xianxia.js: một Scene thật tên
   'WIN_GRAVEYARD' (engine không phải sửa một dòng). Mọi kết nối với code cũ
   đều là BỌC HÀM (const _old = fn; fn = function(){...}), mọi lời gọi xuyên
   file đều guard `typeof` vì engine.js gọi update() ngay lúc parse.

   Hai nguồn ảnh mới đã tách nền bằng tools/bake-hell.cjs:
     baked/win_graveyard_props.png  920x250, ô 230x250, neo đáy dòng 246,
         nét cao 240: cột 1 Cổng nghĩa trang CRT · cột 2 Bia mộ Windows ·
         cột 3 Ma Đạo Sĩ cầm USB Boot · cột 4 Tế đàn Registry.
     baked/win_graveyard_bg.png     1376x768 kín nét → ghép LẬT GƯƠNG 3 bản
         thành đại lộ nhựa nứt 2500px, y hệt xianxiaBg.

   Địa hình: cổng nằm ở CUỐI PHỐ NGOÀI (world x 2810 — trần đi bộ của STREET
   là 2855 vì engine chỉ kẹp S.p.x hệ MÀN HÌNH, xem engine.js:1463), còn Khu 8
   cuộn ngang bằng đúng window._camX nên camera-zoom.js và widescreen.js chạy
   luôn: vsLogicalW() / czScroller() / showToast() đều bị BỌC lazily ở mục 19.
   ============================================================ */

/* ---------- 1. HÌNH HỌC ---------- */
const WG_MAP_W = 2500;
const WG_VIEW_H = 600;
let WG_VIEW_W = 960;
let WG_CAM_MAX = WG_MAP_W - WG_VIEW_W;
let WG_TW = 1075, WG_PROM_W = 3225;          // bề rộng một bản + bề dài dải nền
const WG_PROM_MIN_W = 3225;                  // 3 bản × 1075

/* Dải đi bộ. Ảnh 1376x768 → 600px (×0.779): mặt đường nhựa nứt nằm giữa hai
   vỉa hè lún, ĐIỂM CHÂN đi được kẹp 435..555 — chừa đáy cho hàng mộ gần để
   nhân vật đứng TRÊN đường chứ không chìm vào bia đá. */
const WG_FEET_TOP = 435, WG_FEET_BOT = 555;
SCENE_WALK.WIN_GRAVEYARD = { minY: WG_FEET_TOP - 30, maxY: WG_FEET_BOT - 30, spawnY: WG_FEET_TOP - 30 + 34 };
const WG_X0 = 26, WG_X1 = WG_MAP_W - 34;
const WG_SPAWN = { x: 210, y: 520 };          // y = ĐIỂM CHÂN lúc vừa bước qua cổng

/* Lưới sheet props (đo bằng tools/bake-hell.cjs 2026-12-04). WG_INK = kích thước
   NÉT thật từng ô: vẽ theo nét chứ không theo cả ô nên `h` là chiều cao THÂN
   đúng nghĩa và đáy nét luôn nằm tại dòng neo 246. */
const WG_CW = 230, WG_CH = 250, WG_FOOT = 246;
const WG_INK = [[217, 240], [185, 240], [208, 240], [163, 240]];
const WG_CELL = { gate: 0, tomb: 1, ghost: 2, altar: 3 };

/* V70 — SHEET NÉT RIÊNG CHO Ải 1 & Ải 2 (baked/win_graveyard_stations_12.png).
   Hai trạm này trước đây phóng lại ô bia mộ nhỏ của wgProps (nét chỉ cao 240px
   trong khi vẽ tới 104px, rồi cộng thêm cluster 3 bia trùng) nên hình vỡ và
   rối. Sheet mới giữ nguyên nét 330px từ ảnh gốc 1376x768 → vẽ 160–170px còn
   ~2x supersample, nét sạch hẳn. WG12_INK đo từ chính ảnh bake (bakeCells in
   bảng "cN nét WxH"), ô 320x340, đáy nét tại dòng 336. */
const WG12_CW = 320, WG12_CH = 340, WG12_FOOT = 336;
const WG12_INK = [[297, 330], [287, 330]];
const WG12_CELL = { xp: 0, keygen: 1 };

/* CỔNG VÀO KHU 8 ở cuối Phố Ngoài. x = THẾ GIỚI (STREET world 2880),
   y = ĐIỂM CHÂN. 2810 cách trần đi bộ 45px và cách Cổng Địa Ngục (2620) 190px
   nên hai vòm không đè nhau; STREET không có mục SCENE_BOXES → không tường ẩn.
   Lõi 46px: đứng trong vòng này thì [E] LUÔN là cổng. */
const WG_GATE = { x: 2810, y: 475, r: 64, h: 165 };
const WG_GATE_CORE = 46;

/* LỐI VỀ đầu đường Khu 8. pk THẤP hơn mép trên dải đi bộ (435) để nhân vật
   bao giờ cũng đi TRƯỚC cổng — bài học Khu 5/Khu 6/Khu 7. */
const WG_PORTAL = { x: 120, y: 528, r: 58, pk: 420, h: 130 };
const WG_PK = 430;

/* Bốn trạm Bí Kíp. x = THẾ GIỚI, y = ĐIỂM CHÂN. Trạm 3–4 cỡ 96–112px cân với
   nhân vật (~56px nền × WG_P_SCALE 1.2). Trạm 1–2 dùng sheet nét riêng V70 nên
   s.h là CHIỀU CAO NÉT thật: 160/170px, chân vẫn đặt trên lề đường tại y 528 và
   đỉnh nét 370/360 nằm DƯỚI bảng hiệu (hvCap ở ~322) → hình không đè chữ. */
const WG_STATIONS = [
  { n: 1, id: 'wg_slmgr', cell: WG_CELL.tomb, st12: WG12_CELL.xp, x: 620, y: 528, h: 160, r: 62, pk: WG_PK,
    mg: 'slmgr', xp: 65, coin: 110, rgb: '56,189,248',
    act: '[E] 🪦 BÍ KÍP 1 · ẤN CHÚ SLMGR', sign: '🪦 BIA MỘ WINDOWS XP' },
  { n: 2, id: 'wg_keygen', cell: WG_CELL.tomb, st12: WG12_CELL.keygen, x: 1150, y: 528, h: 170, r: 68, pk: WG_PK,
    mg: 'keygen', xp: 75, coin: 130, rgb: '148,163,184',
    act: '[E] 👻 BÍ KÍP 2 · TRỤC XUẤT MÃ ĐỘC', sign: '👻 KHU MỘ PHẦN MỀM LẬU' },
  { n: 3, id: 'wg_reg', cell: WG_CELL.altar, x: 1680, y: 528, h: 112, r: 62, pk: WG_PK,
    mg: 'reg', xp: 80, coin: 140, rgb: '45,212,191',
    act: '[E] 📜 BÍ KÍP 3 · GIẢI MÃ REGISTRY', sign: '📜 TẾ ĐÀN CỔ NGỮ REGISTRY' },
  { n: 4, id: 'wg_bsod', cell: WG_CELL.ghost, x: 2220, y: 528, h: 96, r: 62, pk: WG_PK,
    mg: 'bsod', xp: 95, coin: 170, rgb: '2,132,199',
    act: '[E] 🧙 BÍ KÍP 4 · NGHI LỄ BSOD', sign: '🧙 MA ĐẠO SĨ USB BOOT' }
];

/* Mộ trang trí hai vỉa hè: hàng XA chân 428 (trên mép đi bộ → sau lưng người),
   hàng GẦN chân 582 (dưới mép → trước mặt). pk = chính chân nên depth-sort đúng. */
const WG_TOMBS = [
  { x: 300, y: 428, h: 58, flip: 0 }, { x: 760, y: 424, h: 46, flip: 1 },
  { x: 1000, y: 430, h: 62, flip: 0 }, { x: 1420, y: 426, h: 50, flip: 1 },
  { x: 1900, y: 430, h: 60, flip: 0 }, { x: 2100, y: 424, h: 48, flip: 1 },
  { x: 2380, y: 428, h: 56, flip: 0 },
  { x: 480, y: 582, h: 66, flip: 1 }, { x: 1300, y: 588, h: 70, flip: 0 },
  { x: 1980, y: 584, h: 64, flip: 1 }, { x: 2440, y: 580, h: 58, flip: 0 }
];

const WG_KEY = (typeof SAVE_KEY !== 'undefined' ? SAVE_KEY : 'network_city_it_support_rpg_v1') + '.wg';
const WG_FADE = 900;
const WG_TITLE_HOLD = 3, WG_TITLE_FADE = .9;
const WG_EXIT_CD = .4, WG_ENTER_CD = .25, WG_JOY_R = 10;
const WG_P_SCALE = 1.2;                      // nhân vật to 1.2x cho cân với mộ bia
const WG_BUFF_S = 180;                       // 🧙 Nghi Lễ BSOD: +35% EXP 180 giây

/* ---------- 2. TRẠNG THÁI ---------- */
let WG_CUT = null;
const WG_ST = { st: '', kx: 0, ky: 0, t0scene: 0, exitCd: 0, enterCd: 0,
                buff: 0, last: 0, hud: 0, mage: 0 };
const WG_FX = [];                            // ma trơi + tro tàn + quầng glitch

/* Cờ hoàn thành bí kíp là boolean của file save → PHẢI khai STAGE_IDS, nếu không
   applySave() xoá key lạ và mất tiến trình mỗi lần F5. */
if (typeof STAGE_IDS !== 'undefined' && STAGE_IDS)
  for (let i = 0; i < WG_STATIONS.length; i++) STAGE_IDS[WG_STATIONS[i].id] = 1;
if (!S.missionsDone) S.missionsDone = {};
for (let i = 0; i < WG_STATIONS.length; i++)
  if (!(WG_STATIONS[i].id in S.missionsDone)) S.missionsDone[WG_STATIONS[i].id] = false;

/* showBanner chỉ có green/violet/red (css/style.css:1263) → tự khai tông BSOD. */
try {
  const _wgS = document.createElement('style');
  _wgS.textContent =
    '#banner.wg{border-color:#0ea5e9;' +
    'background:linear-gradient(180deg,#071f38,#02101f);' +
    'box-shadow:0 20px 55px rgba(2,10,20,.6),0 0 0 4px rgba(14,165,233,.3)}' +
    '#banner.wg .b-top{color:#38bdf8}' +
    '#banner.wg .b-main{color:#e0f2fe}' +
    '#banner.wg .b-sub{color:#94a3b8}' +
    '#banner.wg .b-sub b{color:#7dd3fc}';
  document.head.appendChild(_wgS);
} catch (e) {}

/* ---------- 3. TIỆN ÍCH ---------- */
function wgWx() { return S.p.x + 10 + (window._camX || 0); }
function wgKx() {
  try { if (typeof VS !== 'undefined' && VS && typeof VS.kx === 'function') return VS.kx() || 1; } catch (e) {}
  return 1;
}
function wgBackW() {
  try { if (typeof VS !== 'undefined' && VS && typeof VS.backW === 'function') return VS.backW() || 960; } catch (e) {}
  return 960;
}
function wgImg(k) { return (typeof IMG !== 'undefined' && IMG && IMG[k]) || null; }
function wgJoyDrag() {
  try {
    const j = window.joy;
    return !!j && j.active && (Math.abs(j.dx) > WG_JOY_R || Math.abs(j.dy) > WG_JOY_R);
  } catch (e) { return false; }
}
function wgScale(fy) {
  const u = Math.max(0, Math.min(1, (fy - WG_FEET_TOP) / (WG_FEET_BOT - WG_FEET_TOP)));
  return .92 + .08 * u;
}
function wgDone() {
  let n = 0;
  for (let i = 0; i < WG_STATIONS.length; i++)
    if (S.missionsDone && S.missionsDone[WG_STATIONS[i].id]) n++;
  return n;
}
/* localStorage RIÊNG cho danh hiệu 🧙: crTitle() của cultivation-rank chỉ nhận
   tên có trong CR_RANKS nên nhét danh hiệu Khu 8 vào đó là nó âm thầmReject. */
function wgMage() {
  try { return localStorage.getItem(WG_KEY + '.mage') === '1' ? 1 : 0; } catch (e) { return 0; }
}
function wgMageSet() { WG_ST.mage = 1; try { localStorage.setItem(WG_KEY + '.mage', '1'); } catch (e) {} }
WG_ST.mage = wgMage();

/* Vẽ NÉT của một ô sheet props: cao `h` pixel, ĐƯỜNG CHÂN tại feetY.
   Tham số g ĐI TRƯỚC để cả canvas modal ải vẽ chung một hàm. */
function wgProp(g, cell, wx, feetY, h, flip, alpha) {
  const im = wgImg('wgProps'), ink = WG_INK[cell];
  if (!im || !im.width || !ink) return false;
  const k = h / ink[1], dw = ink[0] * k, dh = ink[1] * k;
  const sx = cell * WG_CW + Math.round((WG_CW - ink[0]) / 2), sy = WG_FOOT - ink[1];
  g.save();
  if (alpha != null) g.globalAlpha = alpha;
  try { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; } catch (e) {}
  if (flip) { g.translate(wx, 0); g.scale(-1, 1); g.translate(-wx, 0); }
  g.drawImage(im, sx, sy, ink[0], ink[1], wx - dw / 2, feetY - dh, dw, dh);
  g.restore();
  return true;
}

/* V70 — Ải 1 & Ải 2 vẽ từ sheet nét riêng (cw = img.width / 2). Lấy ô NÉT chứ
   không lấy cả ô nên ĐƯỜNG CHÂN luôn khớp dòng 336 khi co về 160–170px, và vì
   nét nguồn cao 330px nên hình còn ~2x supersample — sắc nét, không lem. */
function wgSt12(g, col, wx, feetY, h, alpha) {
  const im = wgImg('wgStations12'), ink = WG12_INK[col];
  if (!im || !im.width || !ink) return false;
  const k = h / ink[1], dw = ink[0] * k, dh = ink[1] * k;
  const sx = col * WG12_CW + Math.round((WG12_CW - ink[0]) / 2), sy = WG12_FOOT - ink[1];
  g.save();
  if (alpha != null) g.globalAlpha = alpha;
  try { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; } catch (e) {}
  g.drawImage(im, sx, sy, ink[0], ink[1], wx - dw / 2, feetY - dh, dw, dh);
  g.restore();
  return true;
}

/* ---------- 4. KHUNG NHÌN + CAMERA ---------- */
function wgSetView(w) {
  const hi = (typeof VS !== 'undefined' && VS && VS.maxW) || 2000;
  const vw = Math.max(960, Math.min(hi, Math.round(w || 960)));
  if (vw === WG_VIEW_W) return;
  WG_VIEW_W = vw;
  WG_CAM_MAX = WG_MAP_W - WG_VIEW_W;
  WG_LAY = null; WG_FOG = null;
  window._camX = Math.max(0, Math.min(WG_CAM_MAX, window._camX || 0));
  if (S && S.scene === 'WIN_GRAVEYARD') S.p.x = Math.max(15, Math.min(vw - 35, S.p.x));
}
function wgSyncView() {
  wgHookLW();
  wgHookScroller();
  wgSetView(wgBackW());
}
/* Edge-scroll y HỆT STREET/Khu 5/6/7: chạy SAU engine.update, position đã chốt. */
function wgCamStep() {
  let cam = window._camX || 0;
  const push = WG_VIEW_W - 340;
  if (S.p.x > push) { const d = Math.min(S.p.x - push, WG_CAM_MAX - cam); cam += d; S.p.x -= d; }
  if (S.p.x < 300) { const d = Math.min(300 - S.p.x, cam); cam -= d; S.p.x += d; }
  window._camX = Math.max(0, Math.min(WG_CAM_MAX, cam));
}

/* ---------- 5. NỀN GHÉP LẬT GƯƠNG (DỰNG MỘT LẦN) ---------- */
function wgPromSize(im) {
  if (im) {
    const W = im.naturalWidth || im.width, H = im.naturalHeight || im.height;
    WG_TW = Math.max(64, Math.round(WG_VIEW_H * W / H));
  } else WG_TW = 1075;
  WG_PROM_W = Math.max(WG_PROM_MIN_W, Math.ceil(WG_MAP_W / WG_TW) * WG_TW);
}
/* thuận – lật – thuận: hai mép trùng khít nên đường ghép biến mất mà không cần
   đọc pixel lúc chạy (Chrome chặn getImageData trên file://). */
function wgPromArt(g, im) {
  const W = im.naturalWidth || im.width, H = im.naturalHeight || im.height;
  for (let k = 0; k * WG_TW < WG_PROM_W; k++) {
    const x = k * WG_TW;
    if (k % 2) {
      g.save(); g.translate(x + WG_TW, 0); g.scale(-1, 1);
      g.drawImage(im, 0, 0, W, H, 0, 0, WG_TW, WG_VIEW_H);
      g.restore();
    } else g.drawImage(im, 0, 0, W, H, x, 0, WG_TW, WG_VIEW_H);
  }
}
/* Thiếu ảnh (404 / chưa kịp nạp) → nghĩa trang vector cùng hình học để hitbox
   và bốn trạm vẫn đứng đúng chỗ. */
function wgPromFallback(g) {
  const sky = g.createLinearGradient(0, 0, 0, 300);
  sky.addColorStop(0, '#02060f'); sky.addColorStop(.6, '#041526'); sky.addColorStop(1, '#0b2f4a');
  g.fillStyle = sky; g.fillRect(0, 0, WG_PROM_W, 330);
  g.fillStyle = 'rgba(56,189,248,.06)';
  for (let x = 90; x < WG_PROM_W; x += 240) {
    g.beginPath(); g.moveTo(x, 330); g.lineTo(x + 40, 120); g.lineTo(x + 52, 120);
    g.lineTo(x + 92, 330); g.closePath(); g.fill();
  }
  const road = g.createLinearGradient(0, 330, 0, WG_VIEW_H);
  road.addColorStop(0, '#2b333d'); road.addColorStop(.5, '#171c23'); road.addColorStop(1, '#0c1015');
  g.fillStyle = road; g.fillRect(0, 330, WG_PROM_W, WG_VIEW_H - 330);
  g.strokeStyle = 'rgba(226,232,240,.16)'; g.lineWidth = 3; g.setLineDash([26, 22]);
  g.beginPath(); g.moveTo(0, 500); g.lineTo(WG_PROM_W, 500); g.stroke();
  g.setLineDash([]);
}
let WG_PROM = null, WG_PROM_KEY = '';
function wgProm() {
  const im = wgImg('wgBg');
  const iw = im ? (im.naturalWidth || im.width || 0) : 0;
  const key = iw > 1 ? iw + 'x' + (im.naturalHeight || im.height) : 'fb';
  if (WG_PROM && WG_PROM_KEY === key) return WG_PROM;
  wgPromSize(iw > 1 ? im : null);
  const c2 = document.createElement('canvas');
  c2.width = WG_PROM_W; c2.height = WG_VIEW_H;
  const g = c2.getContext('2d');
  g.fillStyle = '#04101c'; g.fillRect(0, 0, WG_PROM_W, WG_VIEW_H);
  if (iw > 1) wgPromArt(g, im); else wgPromFallback(g);
  /* Ảnh nghĩa trang vốn đã tối nhưng đèn CRT vàng chói → ép thêm chút xanh
     BSOD trầm để ma trơi và bảng hiệu neon nổi lên, HUD không bị xuống màu. */
  g.fillStyle = 'rgba(3,16,30,.2)'; g.fillRect(0, 0, WG_PROM_W, WG_VIEW_H);
  WG_PROM = c2; WG_PROM_KEY = key;
  WG_LAY = null; WG_FOG = null;
  return WG_PROM;
}

/* ---------- 6. SƯƠNG BSOD + VIGNETTE (CACHE) ---------- */
let WG_LAY = null;
function wgLayers() {
  if (WG_LAY) return WG_LAY;
  const v = document.createElement('canvas');
  v.width = WG_VIEW_W; v.height = WG_VIEW_H;
  const g = v.getContext('2d');
  const q = g.createRadialGradient(WG_VIEW_W / 2, 300, 190, WG_VIEW_W / 2, 300, WG_VIEW_W * .74);
  q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(.62, 'rgba(2,12,22,.2)');
  q.addColorStop(1, 'rgba(1,7,14,.66)');
  g.fillStyle = q; g.fillRect(0, 0, WG_VIEW_W, WG_VIEW_H);
  WG_LAY = v;
  return WG_LAY;
}
/* Dải sương xanh sát mặt đường: ellipse nhoè tint 'lighter' một lần vào canvas
   phụ, mỗi khung chỉ BLIT hai lần với ô lệch dần → không gradient sống. */
let WG_FOG = null;
function wgFogLayer() {
  if (WG_FOG) return WG_FOG;
  const w = WG_VIEW_W, v = document.createElement('canvas');
  v.width = w * 2; v.height = WG_VIEW_H;
  const g = v.getContext('2d');
  try { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; } catch (e) {}
  for (let i = 0; i < 26; i++) {
    const x = (i * 137.5) % (w * 2), y = 470 + (i % 5) * 24;
    const rw = 150 + (i % 4) * 62, rh = 16 + (i % 3) * 7;
    const rg = g.createRadialGradient(x, y, 2, x, y, rw);
    rg.addColorStop(0, 'rgba(56,189,248,.13)');
    rg.addColorStop(.55, 'rgba(37,99,235,.07)');
    rg.addColorStop(1, 'rgba(2,6,23,0)');
    g.save(); g.translate(x, y); g.scale(1, rh / rw); g.translate(-x, -y);
    g.fillStyle = rg;
    g.beginPath(); g.arc(x, y, rw, 0, 6.2832); g.fill();
    g.restore();
  }
  WG_FOG = v;
  return WG_FOG;
}

/* ---------- 7. MA TRƠI + TRO TÀN ---------- */
/* kind: 0=ma trơi bay lên, 1=tro tàn rơi, 2=quầng glitch dưới chân */
function wgSeed(n) {
  for (let i = 0; i < n; i++) {
    WG_FX.push(Math.random() < .62 ? {
      kind: 0, x: WG_X0 + Math.random() * (WG_MAP_W - WG_X0 - 40),
      y: WG_FEET_TOP + Math.random() * 140, vx: (Math.random() - .5) * .3,
      vy: -(0.25 + Math.random() * .5), r: 2.2 + Math.random() * 2.6,
      ph: Math.random() * 6.28, life: 1
    } : {
      kind: 1, x: WG_X0 + Math.random() * (WG_MAP_W - WG_X0 - 40),
      y: -20 - Math.random() * 560, vx: .15 + Math.random() * .35,
      vy: .35 + Math.random() * .5, r: 1.4 + Math.random() * 1.8,
      ph: Math.random() * 6.28, life: 1
    });
  }
}
function wgWisp(x, y) {
  if (WG_FX.length > 320) WG_FX.shift();
  WG_FX.push({ kind: 0, x: x + (Math.random() - .5) * 20, y: y, vx: (Math.random() - .5) * .3,
    vy: -(0.3 + Math.random() * .55), r: 2 + Math.random() * 2.6, ph: Math.random() * 6.28, life: 1 });
}
function wgAsh(x, y) {
  if (WG_FX.length > 320) WG_FX.shift();
  WG_FX.push({ kind: 1, x: x + (Math.random() - .5) * 26, y: y, vx: (Math.random() - .5) * .3,
    vy: .3 + Math.random() * .45, r: 1.2 + Math.random() * 1.6, ph: Math.random() * 6.28, life: 1 });
}
function wgRing(x, y) {
  if (WG_FX.length > 320) WG_FX.shift();
  WG_FX.push({ kind: 2, x: x, y: y, vx: (Math.random() - .5) * .3, vy: -.2 - Math.random() * .25,
    r: 6 + Math.random() * 7, life: 1 });
}
function wgFxStep(dt) {
  const k = Math.min(3, dt * 60);
  for (let i = WG_FX.length - 1; i >= 0; i--) {
    const p = WG_FX[i];
    p.x += p.vx * k; p.y += p.vy * k;
    if (p.kind === 0) {
      p.vx += Math.sin(performance.now() / 900 + p.ph) * .008 * k;
      p.life -= .0022 * k;
      if (p.y < 60 || p.life <= 0) {
        p.y = WG_FEET_TOP + 30 + Math.random() * 110;
        p.x = WG_X0 + Math.random() * (WG_MAP_W - 60);
        p.life = 1;
      }
    } else if (p.kind === 1) {
      p.vx += Math.sin(performance.now() / 1400 + p.ph) * .006 * k;
      p.life -= .0016 * k;
      if (p.y > WG_FEET_BOT + 40) { p.y = -12; p.x = WG_X0 + Math.random() * (WG_MAP_W - 60); p.life = 1; }
    } else { p.life -= .05 * k; if (p.life <= 0) WG_FX.splice(i, 1); }
  }
}
function wgFxDraw(g) {
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < WG_FX.length; i++) {
    const p = WG_FX[i], a = Math.max(0, Math.min(1, p.life));
    if (p.kind === 0) {
      /* ma trơi: quầng halo ảnh cache (hvGlow) chứ không phải đĩa tô đặc — tô đặc
         là thành bong bóng, còn halo mới ra đốm sáng lơ lửng. */
      const w = .55 + .45 * Math.sin(p.ph + performance.now() / 320);
      if (typeof hvGlow === 'function')
        hvGlow(g, p.x, p.y, p.r * 6.2, '96,210,255', a * w * .3);
      g.fillStyle = 'rgba(224,247,255,' + (a * .8 * w).toFixed(3) + ')';
      g.beginPath(); g.arc(p.x, p.y, Math.max(.7, p.r * .5), 0, 6.2832); g.fill();
    } else if (p.kind === 1) {
      g.fillStyle = 'rgba(203,213,225,' + (a * .4).toFixed(3) + ')';
      g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.2832); g.fill();
    } else {
      g.strokeStyle = 'rgba(56,189,248,' + (a * .55).toFixed(3) + ')';
      g.lineWidth = 1.8;
      g.beginPath(); g.ellipse(p.x, p.y, p.r * (2.4 - a * 1.2), p.r * .42, 0, 0, 6.2832);
      g.stroke();
    }
  }
  g.restore();
}

/* ---------- 8. CỔNG Ở PHỐ NGOÀI (ảnh baked cột 1) ---------- */
function wgGateArt(g, x, feetY, t) {
  if (!wgProp(g, WG_CELL.gate, x, feetY, WG_GATE.h, false, 1)) {
    /* thiếu ảnh: vòm CRT vector + nhãn, hitbox vẫn đúng */
    const w = WG_GATE.h * .9, h = WG_GATE.h;
    g.save();
    g.strokeStyle = 'rgba(56,189,248,.85)'; g.lineWidth = 3;
    if (typeof rr === 'function') { rr(g, x - w / 2, feetY - h, w, h, 14); g.stroke(); }
    else g.strokeRect(x - w / 2, feetY - h, w, h);
    g.fillStyle = 'rgba(4,21,38,.75)';
    if (typeof rr === 'function') { rr(g, x - w / 2 + 8, feetY - h + 8, w - 16, h - 16, 10); g.fill(); }
    g.restore();
  }
}
/* Đèn lồng ma trơi hai bên cổng: quay chậm quanh vòm, đổi tông ngọc–lam. */
function wgGateMotes(g, x, feetY, t) {
  const wGate = WG_INK[0][0] * (WG_GATE.h / WG_INK[0][1]);
  for (let i = 0; i < 14; i++) {
    const cyc = ((t * .09 + i / 14) % 1);
    const gx = x + Math.sin(i * 2.1 + t * .55) * (wGate * .52) * (.28 + cyc * .6);
    const gy = feetY - 6 - cyc * (WG_GATE.h * 1.18);
    const a = .72 * Math.sin(Math.PI * cyc);
    g.fillStyle = (i % 3 === 0)
      ? 'rgba(110,231,183,' + a.toFixed(3) + ')'
      : 'rgba(56,189,248,' + a.toFixed(3) + ')';
    g.beginPath(); g.arc(gx, gy, Math.max(.6, 2.6 - cyc * 1.4), 0, 6.2832); g.fill();
  }
}
/* Vòng trận dưới chân cổng + quầng ma trời. Vẽ bằng toạ độ THẾ GIỚI nên chỉ
   gọi bên trong khối translate(-camX) của drawStreet. */
function wgGateStreet(g, t) {
  const x = WG_GATE.x, y = WG_GATE.y + 2;
  const p = .5 + Math.sin(t * 1.7) * .5;
  g.save();
  g.globalCompositeOperation = 'lighter';
  if (typeof hvGlow === 'function') {
    hvGlow(g, x, y - WG_GATE.h * .5, WG_GATE.h * .62, '56,189,248', .13 + .05 * p);
    hvGlow(g, x - WG_GATE.h * .42, y - 6, 46, '110,231,183', .1 + .06 * Math.sin(t * 2.9));
    hvGlow(g, x + WG_GATE.h * .42, y - 6, 46, '110,231,183', .1 + .06 * Math.sin(t * 3.4));
  }
  g.restore();
  wgGateArt(g, x, y, t);
  g.fillStyle = 'rgba(56,189,248,' + (.08 + p * .05).toFixed(3) + ')';
  g.beginPath(); g.ellipse(x, y, 48, 14, 0, 0, 6.2832); g.fill();
  g.strokeStyle = 'rgba(191,235,255,' + (.3 + p * .22).toFixed(3) + ')';
  g.lineWidth = 2; g.setLineDash([8, 8]); g.lineDashOffset = -t * 14;
  g.beginPath(); g.ellipse(x, y, 48, 14, 0, 0, 6.2832); g.stroke();
  g.setLineDash([]); g.lineDashOffset = 0;
  wgGateMotes(g, x, y, t);
}
function wgGateOnScreen() {
  const sx = WG_GATE.x - (window._camX || 0);
  const vw = (typeof vsLogicalW === 'function') ? vsLogicalW() : 960;
  return sx > -WG_GATE.h * 1.4 && sx < vw + WG_GATE.h * 1.4;
}
/* Nhãn cổng vẽ ở lớp phủ MÀN HÌNH: game.js render STREET rồi return sớm nên
   khối vẽ targetAct của engine KHÔNG chạy ở Khu phố, và vẽ trong lớp depth-sort
   thì nhân vật đi trước sẽ che mất chữ. Khuôn y hệt xxGateLabel/hlGatePrompt. */
function wgGateLabel() {
  if (S.scene !== 'STREET' || typeof hvCap !== 'function' || !wgGateOnScreen()) return;
  const g = ctx, t = Date.now() / 1000;
  const feetY = WG_GATE.y + 2;
  const ink = WG_INK[0], k = WG_GATE.h / ink[1];
  const top = feetY - ink[1] * k;
  /* Cổng nằm sát mép phải bản đồ: pill ~230px căn giữa sx sẽ bị cắt nửa ngoài
     khung nhìn, và đỉnh cổng đúng chỗ bảng hiệu NPC. Klarna x vào trong khung
     và nhường 14px trên đỉnh cho bảng tên. */
  const vw = (typeof vsLogicalW === 'function') ? vsLogicalW() : 960;
  const clampX = (txt) => {
    g.font = 'bold 10px ' + (typeof IZF !== 'undefined' ? IZF : 'sans-serif');
    const w = g.measureText(txt).width + 36;
    return Math.max(w / 2 + 6, Math.min(vw - w / 2 - 6, WG_GATE.x - (window._camX || 0)));
  };
  const eTxt = '[E] 🪦 BƯỚC QUA PHỐ NGHĨA TRANG WIN DẠO', nTxt = '🪦 NGHĨA TRANG WIN DẠO';
  const eX = clampX(eTxt), nX = clampX(nTxt);
  const nameY = top - 52, eY = top - 30 + Math.sin(t * 3.4) * 1.6;
  if (targetAct && targetAct.t === 'to_wg')
    hvCap(g, eX, eY, eTxt,
      { h: 18, pad: 20, bg: 'rgba(56,189,248,.95)', fg: '#04121f', rim: 'rgba(8,40,70,.9)', blur: 12 });
  else hvCap(g, nX, nameY, nTxt, { h: 16, pad: 14 });
}

/* ---------- 9. LỐI VỀ ĐẦU ĐƯỜNG (vòm CRT lạnh) ---------- */
/* Bảng hiệu "về phố": 🏙 trong Segoe UI rơi về phông đơn sắc nên bị vẽ thành
   một khối trắng đặc, đọc không ra. Dựng skyline vector thay vào. */
function wgCityGlyph(g, cx, cy, w, h, rgb, t) {
  const B = [[0, .30, .16, 1], [.19, .46, .14, 0], [.36, .74, .17, 1], [.56, .52, .13, 0], [.72, .30, .15, 1]];
  g.save();
  g.translate(cx - w / 2, cy + h / 2);
  g.fillStyle = 'rgba(224,242,254,.93)';
  for (let i = 0; i < B.length; i++) {
    const bx = B[i][0] * w, bw = B[i][2] * w, bh = B[i][1] * h;
    g.fillRect(bx, -bh, bw, bh);
  }
  g.fillStyle = 'rgba(' + rgb + ',.95)';
  for (let i = 0; i < B.length; i++) {
    if (!B[i][3]) continue;
    const bx = B[i][0] * w, bw = B[i][2] * w, bh = B[i][1] * h;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) {
      const lit = .5 + .5 * Math.sin(t * 1.6 + i * 2.1 + r * 1.7 + c);
      if (lit < .45) continue;
      g.fillRect(bx + bw * (.2 + c * .4), -bh + bh * (.16 + r * .26), bw * .2, bh * .13);
    }
  }
  g.restore();
}
function wgArch(g, x, y, t, h, rgb, glyph) {
  const w = h * .82;
  g.save();
  g.globalCompositeOperation = 'lighter';
  if (typeof hvGlow === 'function')
    hvGlow(g, x, y - h * .5, h * .7, rgb, .16 + .05 * Math.sin(t * 2.3));
  g.restore();
  g.save();
  g.fillStyle = 'rgba(4,18,32,.82)';
  if (typeof rr === 'function') { rr(g, x - w / 2, y - h, w, h, 16); g.fill(); }
  else g.fillRect(x - w / 2, y - h, w, h);
  g.strokeStyle = 'rgba(' + rgb + ',.9)'; g.lineWidth = 3;
  if (typeof rr === 'function') { rr(g, x - w / 2, y - h, w, h, 16); g.stroke(); }
  else g.strokeRect(x - w / 2, y - h, w, h);
  g.strokeStyle = 'rgba(' + rgb + ',.42)'; g.lineWidth = 1.4;
  for (let i = 1; i < 5; i++) {
    const ly = y - h + (h / 5) * i;
    g.beginPath(); g.moveTo(x - w / 2 + 6, ly); g.lineTo(x + w / 2 - 6, ly); g.stroke();
  }
  if (glyph === 'city') wgCityGlyph(g, x, y - h * .5, w * .58, h * .44, rgb, t);
  else {
    g.font = '700 ' + Math.round(h * .3) + 'px ' + (typeof IZF !== 'undefined' ? IZF : 'sans-serif');
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(224,242,254,.95)';
    g.fillText(glyph, x, y - h * .5);
  }
  g.restore();
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
}
function wgPortalDraw(g, x, y, t) {
  wgArch(g, x, y + 2, t, WG_PORTAL.h, '56,189,248', 'city');
  g.save();
  g.font = '700 11px ' + (typeof IZF !== 'undefined' ? IZF : 'sans-serif');
  g.textAlign = 'center'; g.fillStyle = 'rgba(224,242,254,.96)';
  g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.75)';
  g.strokeText('🏙 VỀ PHỐ NGOÀI', x, y - WG_PORTAL.h - 12);
  g.fillText('🏙 VỀ PHỐ NGOÀI', x, y - WG_PORTAL.h - 12);
  g.textAlign = 'left';
  g.restore();
}

/* ---------- 10. TRẠM: vẽ + bảng hiệu + mộ trang trí ---------- */
function wgStArt(g, s, t) {
  const feetY = s.y + 2;
  if (s.st12 != null && wgSt12(g, s.st12, s.x, feetY, s.h, 1)) return;
  /* Không có sheet V70 (cache cũ / bake chưa chạy) thì vẽ lại ô bia mộ
     wgProps cột 1 ở ĐÚNG cỡ cũ 104px — co 104px ô nét 240px vẫn còn ~2.3x,
     còn kéo s.h=160 từ nét 240px là vỡ ảnh ngay trước mắt. */
  if (!wgProp(g, s.cell, s.x, feetY, s.st12 != null ? 104 : s.h, false, 1)) {
    g.save();
    g.strokeStyle = 'rgba(' + s.rgb + ',.85)'; g.lineWidth = 3;
    if (typeof rr === 'function') { rr(g, s.x - 40, feetY - s.h, 80, s.h, 12); g.stroke(); }
    else g.strokeRect(s.x - 40, feetY - s.h, 80, s.h);
    g.restore();
  }
}
function wgStSign(g, s, t) {
  if (typeof hvCap !== 'function') return;
  const done = !!S.missionsDone[s.id];
  const top = s.y + 2 - s.h - (26 + Math.round(s.h * .14));
  g.save();
  g.globalCompositeOperation = 'lighter';
  if (typeof hvGlow === 'function')
    hvGlow(g, s.x, top + 13, 54, s.rgb, (done ? .3 : .15) + .05 * Math.sin(t * 2.4 + s.n));
  g.restore();
  hvCap(g, s.x, top, (done ? '✔ ' : '') + s.sign, {
    font: 'bold 12px ', h: 24, r: 8, pad: 16,
    bg: done ? 'rgba(6,32,22,.95)' : 'rgba(4,18,32,.92)',
    rim: done ? 'rgba(74,222,128,.9)' : 'rgba(' + s.rgb + ',.9)',
    lw: 1.8, fg: done ? '#bbf7d0' : '#e0f2fe', blur: 12, olw: 1.3 });
}
function wgStDraw(g, s, t) { wgStArt(g, s, t); wgStSign(g, s, t); }
function wgStList(list, vis, t) {
  for (let i = 0; i < WG_STATIONS.length; i++) {
    const s = WG_STATIONS[i];
    if (!vis(s.x)) continue;
    list.push({ k: s.pk, f: () => wgStDraw(ctx, s, t) });
  }
}
function wgTombList(list, vis, t) {
  for (let i = 0; i < WG_TOMBS.length; i++) {
    const o = WG_TOMBS[i];
    if (!vis(o.x)) continue;
    list.push({ k: o.y, f: () => {
      if (!wgProp(ctx, WG_CELL.tomb, o.x, o.y, o.h, !!o.flip, .96)) {
        ctx.save();
        ctx.fillStyle = 'rgba(120,132,148,.5)';
        if (typeof rr === 'function') { rr(ctx, o.x - o.h * .3, o.y - o.h, o.h * .6, o.h, 8); ctx.fill(); }
        else ctx.fillRect(o.x - o.h * .3, o.y - o.h, o.h * .6, o.h);
        ctx.restore();
      }
      if (Math.random() < .04) wgWisp(o.x, o.y - 4);
    } });
  }
}
function wgNearStation() {
  const wx = wgWx(), wy = S.p.y + 18;
  for (let i = 0; i < WG_STATIONS.length; i++) {
    const s = WG_STATIONS[i];
    if (Math.abs(wx - s.x) < s.r && wy > s.y - 110 && wy < s.y + 92) return s;
  }
  return null;
}

/* ---------- 11. NHÃN [E] ---------- */
function wgPrompt() {
  const wx = wgWx(), wy = S.p.y + 18;
  const near = (o, dy0, dy1) => Math.abs(wx - o.x) < o.r && wy > o.y - dy0 && wy < o.y + dy1;
  const st = wgNearStation();
  if (st) { targetAct = { t: 'wg_st', n: st.n, txt: st.act }; return; }
  if (near(WG_PORTAL, 104, 92)) {
    targetAct = { t: 'wg_street', txt: '[E] 🏙 QUAY LẠI PHỐ NGOÀI' }; return;
  }
  targetAct = null;
}

/* ---------- 12. VÀO / RA — CHUYỂN CẢNH 100% CANVAS ---------- */
function wgFade(cap, then) {
  if (WG_CUT) return;
  WG_CUT = { cap: cap, then: then, t0: performance.now(), fired: false };
}
function wgCutStep(now) {
  if (!WG_CUT) return;
  const p = Math.min(1, (now - WG_CUT.t0) / WG_FADE);
  if (!WG_CUT.fired && p >= .5) { WG_CUT.fired = true; try { WG_CUT.then(); } catch (e) {} }
  if (p >= 1) { WG_CUT = null; return; }
  try { if (typeof resetInput === 'function') resetInput(); } catch (e) {}
}
function wgCutDraw(now) {
  if (!WG_CUT) return;
  const p = Math.min(1, (now - WG_CUT.t0) / WG_FADE);
  const a = .5 - .5 * Math.cos(Math.PI * 2 * p);
  const W = cv.width, H = cv.height;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = 'rgba(2,12,26,' + a.toFixed(3) + ')';
  ctx.fillRect(0, 0, W, H);
  if (WG_CUT.cap && a > .5) {
    ctx.globalAlpha = Math.min(1, (a - .5) / .3);
    ctx.textAlign = 'center';
    ctx.font = '700 22px ' + (typeof IZF !== 'undefined' ? IZF : 'sans-serif');
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,.9)';
    ctx.strokeText(WG_CUT.cap, W / 2, H / 2);
    ctx.fillStyle = '#dbeafe'; ctx.fillText(WG_CUT.cap, W / 2, H / 2);
    ctx.font = '400 13px ' + (typeof IZF !== 'undefined' ? IZF : 'sans-serif');
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('🪦      🪦', W / 2, H / 2 + 30);
    ctx.globalAlpha = 1; ctx.textAlign = 'left';
  }
  ctx.restore();
}

function wgEnter() {
  S.scene = 'WIN_GRAVEYARD';
  window._camX = 0;
  S.p.x = WG_SPAWN.x - 10; S.p.y = WG_SPAWN.y - 30;
  S.p.moving = false;
  WG_ST.st = ''; WG_ST.exitCd = 0; WG_ST.enterCd = WG_ENTER_CD;
  WG_ST.t0scene = performance.now();
  WG_FX.length = 0; wgSeed(52);
  /* bunnies.js tự dựng bầy cho MỌI cảnh; nghĩa trang toàn thỏ non dễ thương là
     lệch bối cảnh. Để mảng RỖNG tồn tại thì bunnyHerd() không sinh lại. */
  try { if (typeof BUN !== 'undefined' && BUN.herd) BUN.herd.WIN_GRAVEYARD = []; } catch (e) {}
  wgSyncView();
  setZone('8. NGHĨA TRANG', 'Nghĩa Trang Win Dạo');
  if (typeof sfxPlay === 'function') sfxPlay('pop');
  if (typeof chord === 'function') chord([196, 294, 440]);
  if (typeof showBanner === 'function')
    showBanner('KHU 8 · NGHĨA TRANG WIN DẠO', '🪦 Bốn Bí Kíp Win Dạo Thất Truyền',
      'Đại lộ nhựa nứt 2500px · ' + wgDone() + '/4 bí kíp đã giải' +
      (WG_ST.mage ? ' · 🧙 Pháp Sư Hồi Sinh Hệ Thống' : ''), 'wg');
  try { if (typeof saveGame === 'function') saveGame(); } catch (e) {}
}
/* RA PHỐ NGOÀI: camera CANH GIỮA cổng, S.p.x là HỆ MÀN HÌNH nên trừ cam.
   Chân người đáp tại WG_GATE.x − 50 (= 2760) — ngay TRƯỚC cổng, cách mép phải
   đi được (2855) đủ xa để không bị kẹt, và exitCd 0.4s chặn cú [E] còn dính
   tay bật ngược lại Khu 8. */
const WG_LAND_X = WG_GATE.x - 50;
function wgStreet() {
  S.scene = 'STREET';
  const vw = wgBackW(), camMax = Math.max(0, 2880 - vw);
  const cam = Math.min(camMax, Math.max(0, WG_GATE.x - Math.round(vw / 2)));
  window._camX = cam;
  S.p.x = WG_LAND_X - 10 - cam;
  S.p.y = WG_GATE.y - 2;
  S.p.moving = false;
  WG_ST.st = ''; WG_FX.length = 0; WG_ST.exitCd = WG_EXIT_CD;
  setZone('5. PHỐ NGOÀI', 'Phố Cài Win Dạo');
  if (typeof sfxPlay === 'function') sfxPlay('pop', .8);
  if (typeof beep === 'function') beep(300);
  try { if (typeof saveGame === 'function') saveGame(); } catch (e) {}
}
function wgLeave() {
  if (WG_CUT || S.scene !== 'WIN_GRAVEYARD') return;
  if (typeof openModalEl === 'function' && openModalEl()) return;
  wgFade('🏙 ĐANG RỜI NGHĨA TRANG WIN DẠO', wgStreet);
}

/* ---------- 13. DỌN HUD + ✕ GÓC TRÊN PHẢI ---------- */
/* KHÁC Khu 6/7: #minimap-box vẫn SHOW (người chơi cần Minimap + 🗺️ + thẻ cảnh
   giới), nên nút ✕ phải tụt xuống DƯỚI đáy khung minimap. */
const WG_HUD = ['quest-panel', 'dock-tr'];
const WG_EXIT_TXT = '✕ Rời Nghĩa Trang';
function wgHud(hide) {
  for (let i = 0; i < WG_HUD.length; i++) {
    const el = document.getElementById(WG_HUD[i]);
    if (!el) continue;
    if (hide) {
      if (el._wgDisp === undefined) el._wgDisp = el.style.display || '';
      if (el.style.display !== 'none') el.style.display = 'none';
    } else if (el._wgDisp !== undefined) {
      el.style.display = el._wgDisp;
      el._wgDisp = undefined;
    }
  }
  WG_ST.hud = hide ? 1 : 0;
}
function wgHudSync() {
  const inWg = S.scene === 'WIN_GRAVEYARD';
  if (inWg || WG_ST.hud) wgHud(inWg);
}
function wgBackingK() {
  const r = cv.getBoundingClientRect();
  const k = (r && r.width) ? cv.width / r.width : 1;
  return Math.max(.35, Math.min(6, k || 1));
}
function wgExitBox() {
  const r = cv.getBoundingClientRect();
  const k = wgBackingK();
  const ky = (r && r.height) ? cv.height / r.height : k;
  const fs = Math.round(13 * k), h = Math.round(32 * k);
  let tw = 150 * k;
  try {
    ctx.save();
    ctx.font = '700 ' + fs + 'px ' + (typeof IZF !== 'undefined' ? IZF : 'sans-serif');
    tw = ctx.measureText(WG_EXIT_TXT).width;
    ctx.restore();
  } catch (e) {}
  const w = Math.round(tw + 30 * k);
  /* Mặc định sát mép trên; có Minimap thì tụt xuống dưới nó; Banner khẩn cấp
     (#emg-hud) đè vùng đó thì tụt thêm — ✕ là đường RA duy nhất bằng chuột. */
  let y = Math.round(10 * k);
  const pl = (cv.width - w - 10 * k) / k, pr = (cv.width - 10 * k) / k;
  const avoid = ['minimap-box', 'emg-hud'];
  for (let i = 0; i < avoid.length; i++) {
    try {
      const el = document.getElementById(avoid[i]);
      const q = el && el.getBoundingClientRect();
      if (!q || !q.width || !q.height) continue;
      if (typeof getComputedStyle === 'function' && getComputedStyle(el).display === 'none') continue;
      const bl = q.left - r.left, br = q.right - r.left, bt = (q.top - r.top) * ky, bb = (q.bottom - r.top) * ky;
      if (br > pl && bl < pr && bb > y && bt < y + h) y = Math.round(bb + 6 * k);
    } catch (e) {}
  }
  return { x: Math.round(cv.width - w - 10 * k), y: y, w: w, h: h, k: k, fs: fs };
}
function wgBtnBox(b, fill, rim) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = .9;
  if (typeof izb === 'function') izb(b.x, b.y, b.w, b.h, b.h * .45, fill);
  else { ctx.fillStyle = fill; ctx.fillRect(b.x, b.y, b.w, b.h); }
  ctx.strokeStyle = rim; ctx.lineWidth = Math.max(1, b.k);
  if (typeof rr === 'function') { rr(ctx, b.x, b.y, b.w, b.h, b.h * .45); ctx.stroke(); }
  else ctx.strokeRect(b.x, b.y, b.w, b.h);
  ctx.restore();
}
function wgExitDraw() {
  if (S.scene !== 'WIN_GRAVEYARD' || WG_CUT) return;
  const b = wgExitBox();
  wgBtnBox(b, 'rgba(4,18,32,.88)', 'rgba(56,189,248,.6)');
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = 'rgba(224,242,254,.97)';
  ctx.font = '700 ' + b.fs + 'px ' + (typeof IZF !== 'undefined' ? IZF : 'sans-serif');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(WG_EXIT_TXT, b.x + b.w / 2, b.y + b.h / 2 + b.h * .02);
  ctx.restore();
}
/* Badge bí kíp 🪦 0/4 (+ 🧙 nếu đã làm nghi lễ) áp sát mép TRÁI nút ✕. */
function wgBadgeDraw(g) {
  if (S.scene !== 'WIN_GRAVEYARD' || WG_CUT) return;
  const b = wgExitBox(), k = b.k;
  const txt = '🪦 ' + wgDone() + '/4' + (WG_ST.mage ? ' · 🧙' : '');
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.font = '700 ' + Math.round(13 * k) + 'px ' + (typeof IZF !== 'undefined' ? IZF : 'sans-serif');
  const w = Math.round(g.measureText(txt).width + 26 * k), h = b.h;
  const x = Math.max(Math.round(4 * k), Math.round(b.x - 8 * k - w)), y = b.y;
  g.globalAlpha = .92;
  wgBtnBox({ x: x, y: y, w: w, h: h, k: k }, 'rgba(4,18,32,.88)', 'rgba(148,163,184,.6)');
  g.globalAlpha = .95;
  g.fillStyle = '#dbeafe';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(txt, x + w / 2, y + h / 2 + h * .02);
  if (WG_ST.buff > 0) {
    g.font = '700 ' + Math.round(11 * k) + 'px ' + (typeof IZF !== 'undefined' ? IZF : 'sans-serif');
    g.fillStyle = '#7dd3fc';
    g.fillText('⚡ +' + Math.ceil(WG_ST.buff) + 's', x + w / 2, y + h + Math.round(11 * k));
  }
  g.restore();
}

/* ---------- 14. FRAME CẢNH ---------- */
function wgScene() {
  const t = Date.now() / 1000;
  const prom = wgProm(), lay = wgLayers(), fog = wgFogLayer();
  const cam = Math.max(0, Math.min(WG_CAM_MAX, Math.round(window._camX || 0)));
  const px = S.p.x + cam;
  const pfy = S.p.y + 30;

  ctx.fillStyle = '#04101c'; ctx.fillRect(0, 0, WG_VIEW_W, WG_VIEW_H);
  ctx.drawImage(prom, cam, 0, WG_VIEW_W, WG_VIEW_H, 0, 0, WG_VIEW_W, WG_VIEW_H);

  /* Sương BSOD lượt 1 (phía SAU nhân vật) — trôi chậm, lặp kín theo 2×view. */
  const fo = (t * 9) % WG_VIEW_W;
  ctx.save();
  ctx.globalAlpha = .8 + .2 * Math.sin(t * .7);
  ctx.drawImage(fog, -fo, 0, WG_VIEW_W, WG_VIEW_H, 0, 0, WG_VIEW_W, WG_VIEW_H);
  ctx.drawImage(fog, WG_VIEW_W - fo, 0, WG_VIEW_W, WG_VIEW_H, 0, 0, WG_VIEW_W, WG_VIEW_H);
  ctx.restore();

  ctx.save(); ctx.translate(-cam, 0);
  const vis = x => x > cam - 300 && x < cam + WG_VIEW_W + 300;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (typeof hvGlow === 'function') {
    hvGlow(ctx, px + 10, pfy - 8, 72, '56,189,248', .08 + .03 * Math.sin(t * 2.1));
    for (let i = 0; i < WG_STATIONS.length; i++) {
      const s = WG_STATIONS[i];
      if (!vis(s.x)) continue;
      const done = !!S.missionsDone[s.id];
      hvGlow(ctx, s.x, s.y - s.h * .6, 100, s.rgb, (done ? .1 : .2) + .07 * Math.sin(t * 2.6 + s.n));
      hvGlow(ctx, s.x, s.y + 4, 70, s.rgb, (done ? .06 : .12) + .05 * Math.sin(t * 1.8 + s.n));
    }
    if (vis(WG_PORTAL.x)) hvGlow(ctx, WG_PORTAL.x, WG_PORTAL.y - 46, 92, '56,189,248', .12 + .04 * Math.sin(t * 2.2));
  }
  ctx.restore();

  const list = [];
  wgTombList(list, vis, t);
  if (vis(WG_PORTAL.x)) list.push({ k: WG_PORTAL.pk, f: () => wgPortalDraw(ctx, WG_PORTAL.x, WG_PORTAL.y, t) });
  wgStList(list, vis, t);
  list.push({ k: pfy, f: () => drawSprite(px, S.p.y, 'p') });
  list.sort((a, b) => a.k - b.k);
  for (let i = 0; i < list.length; i++) { try { list[i].f(); } catch (e) {} }

  wgFxDraw(ctx);
  ctx.restore();                                  /* ===== hết thế giới ===== */

  /* Sương lượt 2 trước mặt người chơi cho có chiều sâu */
  ctx.save();
  ctx.globalAlpha = .32;
  ctx.drawImage(fog, (WG_VIEW_W - fo) % WG_VIEW_W, 0, WG_VIEW_W, WG_VIEW_H, 0, 0, WG_VIEW_W, WG_VIEW_H);
  ctx.restore();

  ctx.globalAlpha = .85; ctx.drawImage(lay, 0, 0); ctx.globalAlpha = 1;

  if (typeof hvCap === 'function') {
    const age = (performance.now() - (WG_ST.t0scene || performance.now())) / 1000;
    const ta = age <= WG_TITLE_HOLD ? 1 : Math.max(0, 1 - (age - WG_TITLE_HOLD) / WG_TITLE_FADE);
    if (ta > .01) {
      const eb = wgExitBox();
      ctx.save(); ctx.globalAlpha = ta;
      hvCap(ctx, WG_VIEW_W / 2, eb.y + eb.h + Math.round(13 * eb.k),
        '🪦 KHU 8 · NGHĨA TRANG WIN DẠO',
        { font: 'bold 13px ', h: 24, r: 12, blur: 16, olw: 4 });
      ctx.restore();
    }
  }
  if (targetAct && typeof hvLabel === 'function') hvLabel(targetAct.txt || '');
  else if (targetAct) {
    ctx.save();
    ctx.font = 'bold 10px monospace';
    ctx.fillStyle = 'rgba(125,211,252,.95)';
    ctx.fillRect(S.p.x + 10 - 60, S.p.y - 36, 120, 20);
    ctx.fillStyle = '#04101c'; ctx.textAlign = 'center';
    ctx.fillText(targetAct.txt || '', S.p.x + 10, S.p.y - 22);
    ctx.restore();
  }
  wgCamBar(ctx, cam);
}
function wgCamBar(g, cam) {
  const w = 168, h = 5, x = Math.round((WG_VIEW_W - w) / 2), y = WG_VIEW_H - 18;
  g.save();
  g.fillStyle = 'rgba(4,16,28,.6)';
  if (typeof rr === 'function') rr(g, x, y, w, h, 2.5); else g.fillRect(x, y, w, h);
  g.fill();
  const p = WG_CAM_MAX > 0 ? Math.max(0, Math.min(1, cam / WG_CAM_MAX)) : 1;
  g.fillStyle = 'rgba(56,189,248,.85)';
  g.fillRect(x, y, Math.max(3, w * p), h);
  g.restore();
}

/* ---------- 15. UPDATE ---------- */
function wgAmbient(dt) {
  const cam = window._camX || 0;
  if (Math.random() < dt * 7) wgWisp(cam + Math.random() * WG_VIEW_W, WG_FEET_BOT - Math.random() * 40);
  if (Math.random() < dt * 6) wgAsh(cam + Math.random() * WG_VIEW_W, -12);
  if (WG_ST.buff > 0) {
    WG_ST.buff = Math.max(0, WG_ST.buff - dt);
    if (Math.random() < dt * 9) {
      const wx = wgWx();
      if (Math.random() < .5) wgRing(wx + (Math.random() - .5) * 26, S.p.y + 30);
      else wgWisp(wx + (Math.random() - .5) * 34, S.p.y + 6);
    }
  }
}
function wgUpdate(dt, now) {
  if (WG_ST.exitCd > 0) WG_ST.exitCd = Math.max(0, WG_ST.exitCd - dt);
  if (WG_ST.enterCd > 0) WG_ST.enterCd = Math.max(0, WG_ST.enterCd - dt);
  if (S.scene !== 'WIN_GRAVEYARD' && WG_ST.st) WG_ST.st = '';
  if (S.scene !== 'WIN_GRAVEYARD' && WG_FX.length) WG_FX.length = 0;
  wgSyncView();
  wgHookToast();
  wgHudSync();
  if (S.scene === 'WIN_GRAVEYARD') { wgFxStep(dt); wgAmbient(dt); }
  if (S.scene === 'STREET' && !WG_CUT && wgGateOnScreen()) {
    const cx = WG_GATE.x, cy = WG_GATE.y + 2;
    if (Math.random() < .5) wgWisp(cx + (Math.random() - .5) * WG_GATE.h * .9, cy - 6 - Math.random() * 10);
    if (Math.random() < .2) wgWisp(cx + (Math.random() - .5) * 26, cy - 40 - Math.random() * 70);
  }
  if (WG_CUT) return;

  if (S.scene === 'WIN_GRAVEYARD') {
    if (WG_ST.st) {
      if (wgJoyDrag() && !(typeof openModalEl === 'function' && openModalEl())) wgRelease();
      if (WG_ST.st) { S.p.x = WG_ST.kx; S.p.y = WG_ST.ky; S.p.moving = false; }
    } else wgCamStep();
    if (WG_ST.st || WG_ST.exitCd > 0 || (typeof openModalEl === 'function' && openModalEl())) { targetAct = null; return; }
    wgPrompt();
    return;
  }
  /* CỔNG KHU 8 ở CUỐI PHỐ NGOÀI — S.p.x hệ MÀN HÌNH nên khoảng cách phải cộng
     window._camX thành hệ THẾ GIỚI. */
  if (S.scene !== 'STREET' || WG_ST.exitCd > 0) return;
  if (typeof anyCtlModalOpen === 'function' && anyCtlModalOpen()) return;
  const dg = Math.hypot(wgWx() - WG_GATE.x, S.p.y + 30 - WG_GATE.y);
  if (dg < WG_GATE_CORE || (!targetAct && dg < WG_GATE.r))
    targetAct = { t: 'to_wg', txt: '[E] 🪦 BƯỚC QUA PHỐ NGHĨA TRANG WIN DẠO' };
}
/* Mổ khoá tư thế — một đường ra duy nhất cho mọi cách bấm (nút giữ cho lượt 2). */
function wgRelease() {
  if (WG_CUT || !WG_ST.st || WG_ST.enterCd > 0) return false;
  if (typeof openModalEl === 'function' && openModalEl()) return false;
  WG_ST.st = ''; WG_ST.exitCd = WG_EXIT_CD;
  return true;
}

/* ---------- 16. GIỮ CHỖ ẢI (điền nội dung ở lượt 2) ---------- */
function wgOpenStation(st) {
  if (!st) st = WG_STATIONS[0];
  if (!st || WG_CUT) return;
  if (typeof wgMgOpen === 'function') { try { wgMgOpen(st); return; } catch (e) {} }
  if (typeof showToast === 'function') showToast('🪦 ' + st.sign + ' — bí kíp đang được khắc thêm.');
}
window.wgOpenStation = wgOpenStation;

/* ---------- 17. MÓC NỐI ---------- */
const _wgOldProp = propCollides;
propCollides = function (sc, nx, ny) {
  if (sc !== 'WIN_GRAVEYARD') return _wgOldProp(sc, nx, ny);
  const wx = nx + 10 + (window._camX || 0), wy = ny + 18;
  return !(wx > WG_X0 && wx < WG_X1 && wy > WG_FEET_TOP - 18 && wy < WG_FEET_BOT + 12);
};

/* hell.js và xianxia.js cũng bọc vsLogicalW/showToast/czScroller theo cùng khuôn
   và canh cờ trên CHÍNH hàm đang treo ở tên đó. Hàm bọc mới PHẢI chép lại cờ
   của hàm nó vừa bọc, nếu không hai bên cứ bọc lại lẫn nhau mỗi frame → tràn
   stack bị try/catch nuốt → tab treo. */
function wgHookLW() {
  try {
    if (typeof vsLogicalW !== 'function' || vsLogicalW.wgHooked) return;
    const old = vsLogicalW;
    vsLogicalW = function () {
      if (typeof S !== 'undefined' && S && S.scene === 'WIN_GRAVEYARD') return wgBackW();
      return old();
    };
    vsLogicalW.wgHooked = 1;
    vsLogicalW.hlHooked = old.hlHooked;
    vsLogicalW.xxHooked = old.xxHooked;
  } catch (e) {}
}
function wgHookScroller() {
  try {
    if (typeof czScroller !== 'function' || czScroller.wgHooked) return;
    const old = czScroller;
    czScroller = function () {
      if (typeof S !== 'undefined' && S && S.scene === 'WIN_GRAVEYARD')
        return { max: Math.max(0, WG_CAM_MAX) };
      return old();
    };
    czScroller.wgHooked = 1;
    czScroller.xxHooked = old.xxHooked;
    czScroller.hlHooked = old.hlHooked;
  } catch (e) {}
}
function wgHookToast() {
  try {
    if (typeof showToast !== 'function' || showToast.wgHooked) return;
    const old = showToast;
    showToast = function (m) {
      if (S.scene === 'WIN_GRAVEYARD' && /Chạy nhanh|Đi bộ/.test(String(m == null ? '' : m))) return;
      return old.apply(this, arguments);
    };
    showToast.wgHooked = 1;
    showToast.hlHooked = old.hlHooked;
    showToast.xxHooked = old.xxHooked;
  } catch (e) {}
}

/* • STREET: xếp chiều sâu CỔNG ↔ NHÂN VẬT theo đáy vòm so với ĐIỂM CHÂN, người
     đứng tới trước thì cổng vẽ sau. Chỉ bắt r==='p'. Wrapper của xianxia nằm
     NGAY DƯỚI nên cổng Sơn Môn vẫn được lớp đó lo.
   • WIN_GRAVEYARD: phóng nhân vật 1.2x quanh ĐIỂM CHÂN (chân ghim đúng mặt
     đường, bóng + bụi chân vfx.js co cùng). */
const _wgOldSpr = drawSprite;
drawSprite = function (x, y, r) {
  if (S.scene === 'STREET') {
    if (r !== 'p' || !wgGateOnScreen()) return _wgOldSpr.apply(this, arguments);
    const near = WG_GATE.y + 2 > y + 30;
    if (!near) { try { wgGateStreet(ctx, Date.now() / 1000); } catch (e) {} }
    _wgOldSpr.apply(this, arguments);
    if (near) { try { wgGateStreet(ctx, Date.now() / 1000); } catch (e) {} }
    return;
  }
  if (S.scene !== 'WIN_GRAVEYARD' || r !== 'p') return _wgOldSpr.apply(this, arguments);
  const cx = x + 10, fy = y + 30;
  ctx.save();
  ctx.translate(cx, fy); ctx.scale(WG_P_SCALE, WG_P_SCALE); ctx.translate(-cx, -fy);
  try { _wgOldSpr(x, y, r); } finally { ctx.restore(); }
};

const _wgOldUpd = update;
update = function () {
  const now = performance.now();
  try { wgCutStep(now); } catch (e) {}
  _wgOldUpd.apply(this, arguments);
  const dt = Math.min(.05, (now - (WG_ST.last || now)) / 1000);
  WG_ST.last = now;
  try { wgUpdate(dt, now); } catch (e) {}
};

const _wgOldRnd = render;
render = function () {
  _wgOldRnd();
  if (S.scene === 'WIN_GRAVEYARD') { try { wgScene(); } catch (e) {} }
  try { wgGateLabel(); } catch (e) {}
  try { wgExitDraw(); } catch (e) {}
  try { wgBadgeDraw(ctx); } catch (e) {}
  try { wgCutDraw(performance.now()); } catch (e) {}
};

const _wgOldAct = doAction;
doAction = function () {
  if (WG_CUT) return;
  if (S.scene === 'WIN_GRAVEYARD') {
    if (typeof WGM !== 'undefined' && WGM) { try { wgMgPulse(); } catch (e) {} return; }
    if (WG_ST.st) { wgRelease(); return; }
    if (!targetAct) return;
    if (targetAct.t === 'wg_st') { wgOpenStation(WG_STATIONS[targetAct.n - 1]); return; }
    if (targetAct.t === 'wg_street') { wgFade('🏙 ĐANG RỜI NGHĨA TRANG WIN DẠO', wgStreet); return; }
    return;
  }
  if (targetAct && targetAct.t === 'to_wg') {
    wgFade('🪦 ĐANG MỞ CỔNG NGHĨA TRANG', wgEnter); return;
  }
  _wgOldAct.apply(this, arguments);
};

/* Chạm: (1) ✕ rời Khu 8, (2) trạm bí kíp. Hit test theo pixel BACKING rồi chia
   kx/ky nên đúng cả khi sx ≠ sy (màn ngang 844×390). */
if (typeof cv !== 'undefined' && cv) cv.addEventListener('pointerdown', function (e) {
  try {
    if (WG_CUT || S.scene !== 'WIN_GRAVEYARD') return;
    const r = cv.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const bx = (e.clientX - r.left) * cv.width / r.width;
    const by = (e.clientY - r.top) * cv.height / r.height;
    const b = wgExitBox();
    if (bx >= b.x && bx <= b.x + b.w && by >= b.y && by <= b.y + b.h) { wgLeave(); return; }
    if (typeof openModalEl === 'function' && openModalEl()) return;
    if (e.button != null && e.button !== 0) return;
    const cam = window._camX || 0;
    const wx = bx / (cv.width / r.width) + cam, wy = by / (cv.height / r.height);
    for (let i = 0; i < WG_STATIONS.length; i++) {
      const s = WG_STATIONS[i];
      if (Math.abs(wx - s.x) < s.h * .62 && wy > s.y - s.h * 1.5 && wy < s.y + 26) {
        wgOpenStation(s); return;
      }
    }
    if (Math.abs(wx - WG_PORTAL.x) < 56 && wy > WG_PORTAL.y - WG_PORTAL.h - 10 && wy < WG_PORTAL.y + 20) {
      if (targetAct) wgLeave();
    }
  } catch (err) {}
});

const WG_STAND_KEYS = /^(Key[WASD]|Arrow(Up|Down|Left|Right)|Space|Escape)$/;
window.addEventListener('keydown', function (e) {
  try {
    if (e.repeat) return;
    if (S.scene !== 'WIN_GRAVEYARD' || WG_CUT) return;
    if (WG_ST.st) {
      if (WG_STAND_KEYS.test(e.code)) wgRelease();
      return;
    }
    if (e.code !== 'Escape') return;
    if (typeof openModalEl === 'function' && openModalEl()) return;
    const dm = document.getElementById('dev-menu');
    if (dm && getComputedStyle(dm).display !== 'none') return;
    wgLeave();
  } catch (err) {}
}, true);

window.addEventListener('resize', function () { try { wgSyncView(); } catch (e) {} });
window.addEventListener('orientationchange', function () { setTimeout(wgSyncView, 220); });
if (window.visualViewport && window.visualViewport.addEventListener)
  window.visualViewport.addEventListener('resize', function () { try { wgSyncView(); } catch (e) {} });

/* ---------- 18. DANH HIỆU 🧙 + BUFF +35% EXP ---------- */
/* win-graveyard.js nạp SAU cultivation-rank/xianxia-shop nên wrapper này là vòng
   NGOÀI CÙNG: addXP() của game.js in float text đúng số đã nhân. */
const _wgOldAddXP = addXP;
addXP = function (n) {
  if (WG_ST.buff > 0 && n > 0) n = Math.round(n * 1.35);
  return _wgOldAddXP(n);
};
function wgBuffGrant(sec) {
  WG_ST.buff = Math.max(WG_ST.buff, sec || WG_BUFF_S);
}

/* Cho test và cho lượt 2 (mục 19–20 dùng lại tên này). */
window.WIN_GRAVEYARD = {
  mapW: () => WG_MAP_W, viewW: () => WG_VIEW_W, camMax: () => WG_CAM_MAX,
  tileW: () => WG_TW, promW: () => WG_PROM_W, feet: [WG_FEET_TOP, WG_FEET_BOT],
  gate: WG_GATE, portal: WG_PORTAL, stations: WG_STATIONS, tombs: WG_TOMBS,
  st: WG_ST, cut: () => WG_CUT, fx: WG_FX,
  enter: wgEnter, street: wgStreet, leave: wgLeave, setView: wgSetView,
  prompt: wgPrompt, release: wgRelease, hudSync: wgHudSync, exitBox: wgExitBox,
  wx: wgWx, done: wgDone, mage: wgMage, openStation: wgOpenStation, prop: wgProp,
  ink: WG_INK, cell: WG_CELL, cw: WG_CW, foot: WG_FOOT,
  buff: () => WG_ST.buff, buffGrant: wgBuffGrant, buffSec: WG_BUFF_S,
  mg: null, mgGames: null, MG_W: 720, mgOpen: null, mgClose: null
};

/* ============================================================
   19. VỎ HỘP ẢI "BÍ KÍP WIN DẠO"
   ------------------------------------------------------------
   Cùng khuôn mg-trends / hell / xianxia: hộp là .modal mở bằng display:flex
   → engine thấy openModalEl() là pause update(); vòng lặp ải chạy nhờ
   mgFrame() của mg-art.js và đo dt TÍCH LUỲ (performance.now) nên tab ẩn
   không nhảy giờ. ESC đi qua closeAll() của engine — ải chỉ việc nhìn hộp
   biến mất rồi buông khoá.

   WGM khai bằng VAR chứ không LET: mục 16 (wgOpenStation) và mục 17
   (doAction) đã nhắc tới tên này. Hàm khai báo kiểu `function` được đưa lên
   đầu scope nên `typeof wgMgOpen === 'function'` đúng ngay từ frame đầu, còn
   `var` thì tồn tại với giá trị undefined → typeof WGM an toàn, không TDZ.
   ============================================================ */
var WGM = null;                     // { st, mod, g, t, last, footDone }
const WG_MG_W = 720, WG_MG_H = 340; // khổ THIẾT KẾ canvas (mgFit co theo dpr)
const WG_MG_FT = 306;               // mép trên dải footer

function wgHit(p, b) { return !!p && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h; }
function wgMgVis() { return typeof mgVis === 'function' && mgVis('wg-mini'); }
function wgMgEl() {
  let m = document.getElementById('wg-mini');
  if (!m) {
    m = document.createElement('div');
    m.id = 'wg-mini'; m.className = 'modal';
    document.getElementById('app').appendChild(m);
  }
  return m;
}
function wgMgLayout(title, sub) {
  const m = wgMgEl();
  /* cssText gán bằng JS property nên chuỗi font có nháy kép vẫn an toàn
     (bài học: nháy kép trong HTML style="..." sẽ cắt luôn thuộc tính). */
  m.style.cssText =
    'display:flex;flex-direction:column;gap:6px;position:absolute;inset:12px 78px;' +
    'transform:none;animation:none;padding:12px 18px 10px;' +
    'background:linear-gradient(160deg,#041526,#020910);border:2px solid #0284c7;' +
    'border-radius:18px;color:#e0f2fe;font:13px "Segoe UI",system-ui,sans-serif;' +
    'z-index:120;box-shadow:0 22px 62px rgba(0,0,0,.85),0 0 0 4px rgba(2,132,199,.16)';
  m.innerHTML =
    '<div id="wg-mini-hd" style="display:flex;justify-content:space-between;align-items:center"></div>' +
    '<div id="wg-mini-hint" style="font-size:12px;color:#7dd3fc;min-height:15px"></div>' +
    '<div style="display:flex;justify-content:center">' +
    '<canvas id="wg-mini-cv" style="width:720px;max-width:100%;display:block;border-radius:12px;background:#02090f;touch-action:none;cursor:pointer"></canvas></div>' +
    '<div id="wg-mini-foot" style="display:flex;justify-content:center;align-items:center;gap:10px;min-height:32px"></div>';
  document.getElementById('wg-mini-hd').innerHTML =
    '<b style="font-size:16px;color:#7dd3fc;text-shadow:0 2px 0 #000,0 0 14px rgba(2,132,199,.5)">' + title + '</b>' +
    '<span style="display:flex;gap:10px;align-items:center;font-size:12px;color:#94a3b8">' + sub +
    '<button onclick="wgMgClose()" style="background:#08243c;color:#e0f2fe;border:1px solid #0ea5e9;border-radius:8px;padding:2px 10px;cursor:pointer">✖</button></span>';
  const cv = document.getElementById('wg-mini-cv');
  const pos = function (ev) { return mgPoint(cv, ev, WG_MG_W, WG_MG_H); };
  cv.addEventListener('pointerdown', function (ev) {
    try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
    if (WGM && WGM.mod.ptr) WGM.mod.ptr(WGM.g, 'down', pos(ev));
  });
  cv.addEventListener('pointermove', function (ev) { if (WGM && WGM.mod.ptr) WGM.mod.ptr(WGM.g, 'move', pos(ev)); });
  cv.addEventListener('pointerup', function (ev) { if (WGM && WGM.mod.ptr) WGM.mod.ptr(WGM.g, 'up', pos(ev)); });
  cv.addEventListener('pointercancel', function () { if (WGM && WGM.mod.ptr) WGM.mod.ptr(WGM.g, 'up', { x: -99, y: -99 }); });
  return m;
}
function wgMgHint(txt) {
  const h = document.getElementById('wg-mini-hint');
  if (h && h.textContent !== txt) h.textContent = txt;
}
function wgMgFoot() {
  const f = document.getElementById('wg-mini-foot');
  if (!f) return;
  const B = 'padding:7px 15px;border:1px solid #0ea5e9;border-radius:11px;background:#08243c;' +
            'color:#cfe9ff;cursor:pointer;font-size:12px;font-weight:700';
  const end = WGM && (WGM.g.over || WGM.g.dead);
  f.innerHTML =
    (end ? '<button onclick="wgMgReplay()" style="' + B + ';background:#0b3550">🔄 NIỆM LẠI</button>' : '') +
    '<button onclick="wgMgClose()" style="' + B + '">✖ THOÁT</button>' +
    (end ? '' : '<span style="font-size:11px;color:#64748b">ESC để thoát</span>');
}

/* ---------- 19b. MỞ / ĐÓNG / THƯỞNG ---------- */
function wgMgStart(st) {
  const mod = WG_MGS[st.mg];
  if (!mod) return false;
  wgMgLayout(st.sign,
    '🪦 Bí kíp ' + st.n + '/4 · đã khắc ' + wgDone() + '/4');
  WGM = { st: st, mod: mod, g: mod.init(), t: 0, last: performance.now(), footDone: false };
  /* Đóng băng người chơi trong lúc chơi: WG_ST.st giữ nguyên vị trí để khi tắt
     hộp ải không bị trôi (wgUpdate đã có nhánh khoá này từ lượt 1). */
  WG_ST.kx = S.p.x; WG_ST.ky = S.p.y; WG_ST.st = 'mg';
  wgMgFoot();
  wgMgHint(mod.hint);
  if (typeof resetInput === 'function') resetInput();
  wgMgEl().style.display = 'flex';
  return true;
}
function wgMgOpen(st) {
  if (!st || WG_CUT) return;
  if (typeof openModalEl === 'function' && openModalEl()) return;
  if (!wgMgStart(st)) return;
  try { if (typeof sfxPlay === 'function') sfxPlay('pop'); } catch (e) {}
}
function wgMgReplay() { if (WGM) wgMgStart(WGM.st); }
function wgMgClose() {
  const m = document.getElementById('wg-mini');
  if (m) m.style.display = 'none';
  WGM = null;
  WG_ST.st = '';
  WG_ST.exitCd = WG_EXIT_CD;          // chặn nốt cú [E] còn dính tay bật lại hộp ải
  try { if (typeof sfxPlay === 'function') sfxPlay('pop'); } catch (e) {}
}
/* Space/[E] khi hộp đang mở → doAction() đổ về đây (xem mục 17). */
function wgMgPulse() {
  if (!WGM) return;
  const g = WGM.g;
  if (g.over || g.dead) { wgMgStart(WGM.st); return; }
  if (WGM.mod.pulse) { try { WGM.mod.pulse(g); } catch (e) {} }
}

/* Thưởng CHỈ lần đầu (đồng khuôn hlMgWin/mgtWin) — chơi lại chỉ để xem lại ải. */
function wgMgWin(st, scoreTxt) {
  const first = !(S.missionsDone && S.missionsDone[st.id]);
  S.missionsDone[st.id] = true;
  if (first) {
    addXP(st.xp); addCoin(st.coin);
    if (st.n === 4) { wgMageSet(); wgBuffGrant(WG_BUFF_S); }
    if (typeof saveGame === 'function') saveGame();
  }
  try { if (typeof sfxPlay === 'function') sfxPlay('coin'); } catch (e) {}
  const sub = first
    ? '+' + st.xp + ' XP · +' + st.coin + ' Coin' +
      (st.n === 4 ? ' · 🧙 Pháp Sư Hồi Sinh Hệ Thống · ⚡ +35% EXP ' + WG_BUFF_S + 's' : '')
    : (scoreTxt || 'Đạt rồi') + ' · (niệm lại không cộng thưởng)';
  if (typeof showBanner === 'function')
    showBanner('✔ BÍ KÍP ' + st.n + ' HOÀN THÀNH', st.sign, sub, 'wg');
  else if (typeof showToast === 'function')
    showToast('✔ ' + st.sign + (first ? ' +' + st.xp + ' XP +' + st.coin + ' Coin' : ' (làm lại)'));
}
function wgMgLose(st) {
  try { if (typeof sfxPlay === 'function') sfxPlay('pop'); } catch (e) {}
  if (typeof showToast === 'function')
    showToast('✖ ' + st.sign + ': Hết giờ! Bấm 🔄 NIỆM LẠI để thử tiếp');
}

/* ---------- 19c. TIỆN ÍCH VẼ CHUNG ---------- */
function wgMgPlate(g, x, y, w, h, rim) {
  g.fillStyle = 'rgba(3,16,29,.92)';
  if (typeof rr === 'function') { rr(g, x, y, w, h, 10); g.fill(); } else g.fillRect(x, y, w, h);
  g.strokeStyle = rim || 'rgba(14,165,233,.55)'; g.lineWidth = 1.4;
  if (typeof rr === 'function') { rr(g, x, y, w, h, 10); g.stroke(); } else g.strokeRect(x, y, w, h);
  g.lineWidth = 1;
}
function wgMgHead(g, st, rgb, right) {
  g.fillStyle = 'rgba(2,14,26,.95)'; g.fillRect(0, 0, WG_MG_W, 30);
  g.fillStyle = 'rgba(' + rgb + ',.9)'; g.fillRect(0, 29, WG_MG_W, 2);
  mgTxt(g, st.sign + ' · Bí kíp ' + st.n + '/4', 12, 20,
    { size: 13, mono: false, color: '#e0f2fe' });
  if (right) mgTxt(g, right, WG_MG_W - 12, 20, { size: 13, align: 'right', color: '#7dd3fc' });
}
function wgMgBar(g, x, y, w, h, p, rgb) {
  g.fillStyle = 'rgba(4,18,32,.9)';
  if (typeof rr === 'function') { rr(g, x, y, w, h, h / 2); g.fill(); } else g.fillRect(x, y, w, h);
  const iw = Math.max(2, (w - 3) * Math.max(0, Math.min(1, p)));
  g.fillStyle = 'rgba(' + rgb + ',.95)';
  if (typeof rr === 'function') { rr(g, x + 1.5, y + 1.5, iw, h - 3, (h - 3) / 2); g.fill(); }
  else g.fillRect(x + 1.5, y + 1.5, iw, h - 3);
}
function wgMgBtn(g, b, txt, tone, hot) {
  g.fillStyle = tone === 'off' ? 'rgba(8,20,32,.55)' : (hot ? 'rgba(14,116,180,.95)' : 'rgba(8,44,72,.95)');
  if (typeof rr === 'function') { rr(g, b.x, b.y, b.w, b.h, 9); g.fill(); } else g.fillRect(b.x, b.y, b.w, b.h);
  g.strokeStyle = tone === 'off' ? 'rgba(71,85,105,.5)'
                  : tone === 'ok' ? 'rgba(74,222,128,.9)'
                  : tone === 'bad' ? 'rgba(248,113,113,.9)'
                  : 'rgba(14,165,233,.8)';
  g.lineWidth = 1.5;
  if (typeof rr === 'function') { rr(g, b.x, b.y, b.w, b.h, 9); g.stroke(); } else g.strokeRect(b.x, b.y, b.w, b.h);
  g.lineWidth = 1;
  mgTxt(g, txt, b.x + 12, b.y + b.h / 2 + 4.5,
    { size: 12, color: tone === 'off' ? '#475569' : '#e0f2fe' });
}
/* Màn hình thắng/thua phủ lên ải — bấm 🔄 NIỆM LẠI ở footer để chơi tiếp. */
function wgMgEnd(g, win, l1, l2) {
  g.fillStyle = win ? 'rgba(2,26,20,.78)' : 'rgba(30,4,10,.78)';
  g.fillRect(0, 0, WG_MG_W, WG_MG_H);
  mgTxt(g, win ? '✔ ' + l1 : '✖ ' + l1, WG_MG_W / 2, 150,
    { size: 26, align: 'center', mono: false, color: win ? '#86efac' : '#fca5a5',
      glow: win ? '#22c55e' : '#ef4444', glowSize: 18 });
  mgTxt(g, l2, WG_MG_W / 2, 182, { size: 13, align: 'center', mono: false, color: '#cbd5e1' });
  mgTxt(g, 'Bấm 🔄 NIỆM LẠI để chơi lại · ✖ THOÁT để về nghĩa trang',
    WG_MG_W / 2, 208, { size: 11, align: 'center', mono: false, color: '#94a3b8' });
}

/* ============================================================
   20. BÍ KÍP 1 · ẤN CHÚ SLMGR (x≈620 — Bia Mộ Windows XP, 30s)
   Bốn chú ngữ trộn lộn trên nắp quan tài; niệm ĐÚNG THỨ TỰ:
   /ipk (cắm chìa) → /skms (gọi server) → /ato (kích hoạt) → /xpr (xem hạn).
   ============================================================ */
const WG_SL = [
  { cmd: 'slmgr /ipk WIN-DAO-XP-2003', out: 'Product key installed OK.' },
  { cmd: 'slmgr /skms kms.nghiadao.windao', out: 'SKMS machine name set OK.' },
  { cmd: 'slmgr /ato', out: 'Windows(R) WIN DAO Edition activated.' },
  { cmd: 'slmgr /xpr', out: 'Volume_KMS: 99999 days left. Eternal.' }
];
const WG_SL_CN = ['① Cắm chìa khoá gốc', '② Gọi server kích hoạt', '③ Kích hoạt Windows', '④ Xem hạn dùng'];
function wgMgSlmgr() {
  const o = [0, 1, 2, 3];
  for (let i = 3; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0, t = o[i]; o[i] = o[j]; o[j] = t; }
  if (o[0] === 0 && o[1] === 1 && o[2] === 2 && o[3] === 3) { const t = o[2]; o[2] = o[3]; o[3] = t; }
  const btns = o.map(function (k, i) { return { k: k, x: 444, y: 56 + i * 60, w: 262, h: 52, hot: false }; });
  return { log: ['Microsoft(R) Windows XP [Version 5.1.2600]',
                 '(C) Nghia Trang Win Dao — chon dung thu tu an chu.', ''],
           step: 0, time: 30, shake: 0, over: false, dead: false, blink: 0, btns: btns };
}
const WG_MG_SLMGR = {
  hint: '🪦 Niệm 4 ấn chú theo đúng trật tự cổ truyền. Bấm sai = lùi 2 giây.',
  init: wgMgSlmgr,
  tick: function (g, dt) {
    if (g.over || g.dead) return;
    g.time -= dt; g.shake = Math.max(0, g.shake - dt * 2.6); g.blink += dt;
    if (g.time <= 0) { g.time = 0; g.dead = true; wgMgLose(WGM.st); }
  },
  ptr: function (g, kind, p) {
    if (kind !== 'down' || g.over || g.dead) return;
    for (let i = 0; i < g.btns.length; i++) {
      const b = g.btns[i];
      if (!wgHit(p, b)) continue;
      if (b.k === g.step) {
        g.log.push('C:\\>' + WG_SL[b.k].cmd);
        g.log.push(WG_SL[b.k].out);
        g.step++;
        try { sfxPlay('pop'); } catch (e) {}
        if (g.step >= 4) {
          g.over = true;
          wgMgWin(WGM.st, 'Niệm đủ 4 chú trong ' + (30 - g.time).toFixed(1) + 's');
        }
      } else {
        g.log.push('C:\\> sai thu tu! chu nay khong phai mo dau. (-2s)');
        g.time = Math.max(0, g.time - 2); g.shake = 1;
        try { sfxPlay('pop', .7); } catch (e) {}
      }
      if (g.log.length > 16) g.log.splice(0, g.log.length - 16);
      return;
    }
  },
  draw: function (g, c) {
    c.fillStyle = '#02090f'; c.fillRect(0, 0, WG_MG_W, WG_MG_H);
    wgMgHead(c, WGM.st, '56,189,248', '⏱ ' + g.time.toFixed(1) + 's');
    wgMgBar(c, 12, 36, WG_MG_W - 24, 8, g.time / 30, g.time < 8 ? '248,113,113' : '56,189,248');
    const jx = g.shake > 0 ? Math.sin(g.shake * 46) * 5 : 0;
    /* cửa CMD */
    c.fillStyle = '#0b0d10';
    if (typeof rr === 'function') { rr(c, 12 + jx, 52, 414, 226, 9); c.fill(); } else c.fillRect(12, 52, 414, 226);
    c.fillStyle = '#1b2430'; c.fillRect(12 + jx, 52, 414, 20);
    mgTxt(c, 'C:\\Windows\\System32\\cmd.exe', 20 + jx, 66, { size: 10, color: '#cbd5e1' });
    for (let i = 0; i < g.log.length; i++) {
      const y = 90 + i * 15;
      if (y > 268) break;
      mgTxt(c, g.log[i], 20 + jx, y,
        { size: 10, color: /^C:\\>/.test(g.log[i]) ? '#e2e8f0' : (/sai/i.test(g.log[i]) ? '#f87171' : '#4ade80') });
    }
    if (g.step < 4 && (g.blink % 1) < .55)
      mgTxt(c, 'C:\\>█', 20 + jx, Math.min(268, 90 + g.log.length * 15), { size: 10, color: '#e2e8f0' });
    /* nắp quan tài = 4 ấn chú */
    mgTxt(c, 'AN CHU TREN NAP MO', 444, 50, { size: 10, mono: false, color: '#64748b' });
    for (let i = 0; i < g.btns.length; i++) {
      const b = g.btns[i], used = b.k < g.step, done = b.k === g.step - 1;
      wgMgBtn(c, b, WG_SL[b.k].cmd, used ? (done ? 'ok' : 'off') : (b.hot ? 'hot' : ''), b.hot);
      mgTxt(c, WG_SL_CN[b.k], b.x + 12, b.y + b.h - 6, { size: 9, mono: false, color: used ? '#4ade80' : '#7dd3fc' });
    }
    for (let i = 0; i < 4; i++) {
      c.fillStyle = i < g.step ? 'rgba(74,222,128,.95)' : 'rgba(51,65,85,.9)';
      c.beginPath(); c.arc(WG_MG_W / 2 - 33 + i * 22, 300, 6, 0, 6.2832); c.fill();
    }
    mgTxt(c, g.step + '/4 chu', WG_MG_W / 2 + 62, 304, { size: 11, mono: false, color: '#94a3b8' });
    if (g.over) wgMgEnd(c, true, 'KÍCH HOẠT THÀNH CÔNG', 'Bia mộ sáng rực đèn BSOD — bí kíp đã khắc.');
    else if (g.dead) wgMgEnd(c, false, 'HẾT GIỜ — MÁY VẪN ACTIVE', 'Chưa niệm đủ 4 chú. Thử lại nào.');
  }
};

/* ============================================================
   21. BÍ KÍP 2 · TRỤC XUẤT MÃ ĐỘC (x≈1150 — Khu Mộ Phần Mềm Lậu, 20s)
   Diệt 8 file lậu bay là là trên nghĩa địa, né 4 file hệ thống.
   ============================================================ */
const WG_EVIL = ['Win7_Loader_2009.exe', 'Active_Full_NoVirus.bat', 'KMS_Activator_x64.exe',
                 'keygen_xyz_crack.zip', 'Office2010_FAKE.exe', 'AutoActivate_Setup.bat'];
const WG_SYS = ['explorer.exe', 'svchost.exe', 'winlogon.exe', 'csrss.exe', 'services.exe', 'lsass.exe'];
/* 5 làn bay cách nhau 44px — chip rộng 132 nên phải theo làn, nếu không hai
   file chồng lên nhau và cú bấm rơi vào file hệ thống nằm trên. */
const WG_KLANE = 5;
function wgMgKeyLaneY(i) { return 84 + i * 44; }
function wgMgKeyFile(g, nm, evil, lane, x) {
  g.f.push({ nm: nm, evil: evil, lane: lane, x: x, by: wgMgKeyLaneY(lane),
             vx: -(62 + Math.random() * 48), ph: Math.random() * 6.28, y: 0, a: 1, w: 0 });
}
/* Chỉ thả file mới vào làn đã trống phần cửa vào; chưa có làn nào thì trả lời
   false để lượt sinh sau thử lại (chứ không nhét dồn một làn). */
function wgMgKeySpawn(g, force) {
  const busy = [];
  for (let i = 0; i < WG_KLANE; i++) busy.push(false);
  for (let i = 0; i < g.f.length; i++) if (g.f[i].x > WG_MG_W - 170) busy[g.f[i].lane] = true;
  const free = [];
  for (let i = 0; i < WG_KLANE; i++) if (!busy[i]) free.push(i);
  if (!free.length) return false;
  const evil = force === true || Math.random() < .58;
  const nm = (evil ? WG_EVIL : WG_SYS)[(Math.random() * 6) | 0];
  wgMgKeyFile(g, nm, evil, free[(Math.random() * free.length) | 0], WG_MG_W + 76);
  return true;
}
function wgMgKeygen() {
  const g = { f: [], time: 20, need: 8, kills: 0, errs: 0, spawn: .2, flash: 0, ok: 0,
              over: false, dead: false };
  for (let i = 0; i < WG_KLANE; i++) {
    const evil = i % 2 === 0;
    wgMgKeyFile(g, (evil ? WG_EVIL : WG_SYS)[(Math.random() * 6) | 0], evil, i, 150 + i * 112);
  }
  return g;
}
const WG_MG_KEYGEN = {
  hint: '👻 Bấm vào file LẬU để xoá. Bấm nhầm file HỆ THỐNG = trừ 1,5 giây.',
  init: wgMgKeygen,
  tick: function (g, dt) {
    if (g.over || g.dead) return;
    g.time -= dt; g.flash = Math.max(0, g.flash - dt * 2.4); g.ok = Math.max(0, g.ok - dt * 2);
    g.spawn -= dt;
    /* Không để hàng rào file hệ thống lấp kín bảng: nếu quá ít mã độc còn bay,
       ép lượt sinh kế tiếp phải là mã độc, người chơi mới đủ 8 ca trong 20s. */
    let nev = 0;
    for (let i = 0; i < g.f.length; i++) if (g.f[i].evil) nev++;
    if (g.spawn <= 0 && g.f.length < 14) { g.spawn = wgMgKeySpawn(g, nev < 4) ? .34 : .12; }
    for (let i = g.f.length - 1; i >= 0; i--) {
      const o = g.f[i];
      o.x += o.vx * dt; o.ph += dt; o.y = o.by + Math.sin(o.ph * 1.9) * 6; o.a -= dt * .05;
      if (o.x < -80 || o.a <= 0) g.f.splice(i, 1);
    }
    if (g.kills >= g.need) { g.over = true; wgMgWin(WGM.st, 'Xoá ' + g.kills + ' mã độc, ' + g.errs + ' lần chạm hệ thống'); }
    else if (g.time <= 0) { g.time = 0; g.dead = true; wgMgLose(WGM.st); }
  },
  ptr: function (g, kind, p) {
    if (g.over || g.dead) return;
    for (let i = 0; i < g.f.length; i++) {
      const o = g.f[i];
      if (kind !== 'down') { o.w = (p.x > o.x - 66 && p.x < o.x + 66 && p.y > o.y - 16 && p.y < o.y + 16) ? 1 : 0; continue; }
      if (p.x > o.x - 66 && p.x < o.x + 66 && p.y > o.y - 18 && p.y < o.y + 18) {
        g.f.splice(i, 1);
        if (o.evil) { g.kills++; g.ok = 1; try { sfxPlay('pop', 1.25); } catch (e) {} }
        else { g.errs++; g.flash = 1; g.time = Math.max(0, g.time - 1.5); try { sfxPlay('pop', .62); } catch (e) {} }
        return;
      }
    }
  },
  draw: function (g, c) {
    c.fillStyle = '#02090f'; c.fillRect(0, 0, WG_MG_W, WG_MG_H);
    if (g.flash > 0) { c.fillStyle = 'rgba(190,18,60,' + (g.flash * .34).toFixed(3) + ')'; c.fillRect(0, 0, WG_MG_W, WG_MG_H); }
    wgMgHead(c, WGM.st, '148,163,184', '⏱ ' + g.time.toFixed(1) + 's');
    wgMgBar(c, 12, 36, WG_MG_W - 24, 8, g.time / 20, g.time < 6 ? '248,113,113' : '94,234,212');
    /* phiến đá mộ làm nền_PLAY */
    /* kẻ đúng 5 làn bay để chip không chồng nhau (làn cao 44, chip cao 32) */
    c.strokeStyle = 'rgba(51,65,85,.45)'; c.lineWidth = 1;
    for (let i = 0; i <= WG_KLANE; i++) {
      const ly = 62 + i * 44;
      c.beginPath(); c.moveTo(0, ly); c.lineTo(WG_MG_W, ly); c.stroke();
    }
    for (let i = g.f.length - 1; i >= 0; i--) {
      const o = g.f[i];
      if (!o.y) o.y = o.by;
      const rgb = o.evil ? '248,113,113' : '96,165,250';
      c.save(); c.globalAlpha = Math.max(0, Math.min(1, o.a));
      if (typeof hvGlow === 'function') hvGlow(c, o.x, o.y, 58, rgb, .16 + .1 * o.w);
      /* biểu tượng tệp: trang giấy gập góc — bản rộng đủ chứa tên dài nhất */
      c.fillStyle = o.evil ? 'rgba(46,10,16,.95)' : 'rgba(8,28,52,.95)';
      if (typeof rr === 'function') { rr(c, o.x - 66, o.y - 16, 132, 32, 7); c.fill(); } else c.fillRect(o.x - 66, o.y - 16, 132, 32);
      c.strokeStyle = 'rgba(' + rgb + ',' + (.55 + .45 * o.w).toFixed(2) + ')'; c.lineWidth = 1.6;
      if (typeof rr === 'function') { rr(c, o.x - 66, o.y - 16, 132, 32, 7); c.stroke(); }
      c.lineWidth = 1;
      c.fillStyle = 'rgba(' + rgb + ',.95)';
      c.beginPath(); c.moveTo(o.x - 66, o.y - 16); c.lineTo(o.x - 54, o.y - 16); c.lineTo(o.x - 66, o.y - 4); c.closePath(); c.fill();
      mgTxt(c, o.nm, o.x + 8, o.y + 4, { size: 10, align: 'center', color: o.evil ? '#fecaca' : '#bfdbfe' });
      mgTxt(c, o.evil ? '☠️' : '🛡️', o.x - 52, o.y + 4, { size: 12, align: 'center', mono: false });
      c.restore();
    }
    mgTxt(c, 'MÃ ĐỘC ĐÃ XOÁ  ' + g.kills + '/' + g.need, 14, WG_MG_H - 16,
      { size: 14, mono: false, color: g.kills >= g.need ? '#4ade80' : '#e0f2fe' });
    mgTxt(c, 'Chạm nhầm hệ thống: ' + g.errs, WG_MG_W - 14, WG_MG_H - 16,
      { size: 11, align: 'right', mono: false, color: '#94a3b8' });
    if (g.ok > 0) {
      c.fillStyle = 'rgba(74,222,128,' + (g.ok * .12).toFixed(3) + ')'; c.fillRect(0, 0, WG_MG_W, WG_MG_H);
    }
    if (g.over) wgMgEnd(c, true, 'Khu mộ sạch bóng keygen', 'Đã trục xuất ' + g.kills + ' phần mềm lậu khỏi nghĩa địa.');
    else if (g.dead) wgMgEnd(c, false, 'CÒN MÃ ĐỘC SỐT', 'Mới xoá ' + g.kills + '/' + g.need + ' — đào lên niệm lại.');
  }
};

/* ============================================================
   22. BÍ KÍP 3 · GIẢI MÃ REGISTRY (x≈1680 — Tế Đàn Cổ Ngữ, 32s)
   regedit mở tại HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion.
   Mỗi giá trị quay vòng qua các dữ liệu; bấm ĐÚNG LÚC ô đang hiện
   dữ liệu cổ ngữ cần tìm để niêm nó lại.
   ============================================================ */
const WG_REG = [
  { k: 'ProductName', t: 'Windows XP Professional',
    o: ['Windows 95 OSR2', 'Windows XP Professional', 'Windows ME Millenium', 'Windows NT 4.0 WS'] },
  { k: 'CurrentVersion', t: '5.2',
    o: ['3.51', '5.2', '6.1', '10.0'] },
  { k: 'InstallDate', t: '0x009F5A20',
    o: ['0xDEADBEEF', '0x009F5A20', '0x1234ABCD', '0x00000001'] },
  { k: 'RegisteredOwner', t: 'NHAN-IT WIN DAO',
    o: ['Administrator', 'default user', 'NHAN-IT WIN DAO', 'HELL-KING'] }
];
function wgMgReg() {
  return { lock: [0, 0, 0, 0], ph: [0, .7, 1.4, 2.1], spd: [.72, .58, .66, .5],
           time: 32, shake: 0, miss: -1, over: false, dead: false };
}
const WG_MG_REG = {
  hint: '📜 Bấm vào dòng khi ô Dữ Liệu khớp với Cổ Ngữ. Sai = lùi 2 giây.',
  init: wgMgReg,
  cur: function (g, i) {
    const n = WG_REG[i].o.length;
    return WG_REG[i].o[Math.floor(g.ph[i] / g.spd[i]) % n];
  },
  tick: function (g, dt) {
    if (g.over || g.dead) return;
    g.time -= dt; g.shake = Math.max(0, g.shake - dt * 2.6);
    g.miss = g.miss < 0 ? -1 : g.miss + dt;
    for (let i = 0; i < 4; i++) if (!g.lock[i]) g.ph[i] += dt;
    if (g.lock[0] && g.lock[1] && g.lock[2] && g.lock[3]) {
      g.over = true;
      wgMgWin(WGM.st, 'Giải mã hết 4 khoá trong ' + (32 - g.time).toFixed(1) + 's');
    } else if (g.time <= 0) { g.time = 0; g.dead = true; wgMgLose(WGM.st); }
  },
  ptr: function (g, kind, p) {
    if (kind !== 'down' || g.over || g.dead) return;
    for (let i = 0; i < 4; i++) {
      const y = 74 + i * 54;
      if (!wgHit(p, { x: 214, y: y, w: 474, h: 46 })) continue;
      if (g.lock[i]) return;
      if (WG_MG_REG.cur(g, i) === WG_REG[i].t) {
        g.lock[i] = 1; try { sfxPlay('pop', 1.3); } catch (e) {}
      } else {
        g.time = Math.max(0, g.time - 2); g.shake = 1; g.miss = 0;
        try { sfxPlay('pop', .6); } catch (e) {}
      }
      return;
    }
  },
  draw: function (g, c) {
    const jx = g.shake > 0 ? Math.sin(g.shake * 46) * 5 : 0;
    c.fillStyle = '#02090f'; c.fillRect(0, 0, WG_MG_W, WG_MG_H);
    wgMgHead(c, WGM.st, '45,212,191', '⏱ ' + g.time.toFixed(1) + 's');
    wgMgBar(c, 12, 36, WG_MG_W - 24, 8, g.time / 32, g.time < 9 ? '248,113,113' : '45,212,191');
    /* cửa sổ regedit: cây trái + bảng phải */
    wgMgPlate(c, 12 + jx, 50, 194, 250, 'rgba(45,212,191,.45)');
    const tree = ['HKEY_LOCAL_MACHINE', ' SOFTWARE', '  Microsoft', '   Windows NT', '    CurrentVersion'];
    for (let i = 0; i < tree.length; i++) {
      const sel = i === 4;
      if (sel) { c.fillStyle = 'rgba(13,148,136,.35)'; c.fillRect(18 + jx, 62 + i * 22, 182, 19); }
      mgTxt(c, tree[i], 24 + jx, 76 + i * 22, { size: 10, color: sel ? '#5eead4' : '#94a3b8' });
    }
    mgTxt(c, 'CO NGU CAN TIM', 214 + jx, 64, { size: 10, mono: false, color: '#64748b' });
    for (let i = 0; i < 4; i++) {
      const y = 74 + i * 54, lk = !!g.lock[i], cur = lk ? WG_REG[i].t : WG_MG_REG.cur(g, i);
      const wrong = !lk && g.miss >= 0 && g.miss < .5;
      c.fillStyle = lk ? 'rgba(6,44,38,.95)' : 'rgba(6,20,34,.95)';
      if (typeof rr === 'function') { rr(c, 214 + jx, y, 474, 46, 9); c.fill(); } else c.fillRect(214, y, 474, 46);
      c.strokeStyle = lk ? 'rgba(74,222,128,.9)' : wrong ? 'rgba(248,113,113,.95)' : 'rgba(45,212,191,.5)';
      c.lineWidth = 1.5;
      if (typeof rr === 'function') { rr(c, 214 + jx, y, 474, 46, 9); c.stroke(); }
      c.lineWidth = 1;
      mgTxt(c, WG_REG[i].k, 228 + jx, y + 20, { size: 12, mono: false, color: '#e0f2fe' });
      mgTxt(c, 'REG_SZ', 228 + jx, y + 36, { size: 9, color: '#64748b' });
      mgTxt(c, 'Cổ ngữ: ' + WG_REG[i].t, 340 + jx, y + 36, { size: 10, mono: false, color: '#2dd4bf' });
      mgTxt(c, cur, 674 + jx, y + 20, { size: 14, align: 'right', color: lk ? '#4ade80' : '#fde047' });
      mgTxt(c, lk ? '✔ NIÊM' : '▼', 674 + jx, y + 38, { size: 10, align: 'right', mono: false, color: lk ? '#4ade80' : '#7dd3fc' });
    }
    const n = g.lock[0] + g.lock[1] + g.lock[2] + g.lock[3];
    mgTxt(c, 'Đã niêm ' + n + '/4 khoá registry', 12 + jx, WG_MG_H - 16, { size: 12, mono: false, color: '#94a3b8' });
    if (g.over) wgMgEnd(c, true, 'TẾ ĐÀN GIẢI MÃ XONG', 'Dấu ấn Windows dạo đã bị xoá khỏi registry.');
    else if (g.dead) wgMgEnd(c, false, 'REGISTRY CÒN PHONG ẤN', 'Mới niêm ' + n + '/4 khoá — thử lại.');
  }
};

/* ============================================================
   23. BÍ KÍP 4 · NGHI LỄ BSOD (x≈2220 — Ma Đạo Sĩ USB Boot, 26s)
   Giai đoạn 1: hội thoại tấu hài (chuột / chạm / Space).
   Giai đoạn 2: màn hình xanh lần lượt bắn 4 stop code, chọn đúng
   chú ngữ sửa: bootrec /fixmbr → /fixboot → chkdsk /f → sfc /scannow.
   ============================================================ */
const WG_BS_TALK = [
  '🧙 Ma Đạo Sĩ: "Lại một kẻ chết vì màn hình xanh. Ngươi gọi ta bằng USB Boot, hay bằng nước mắt?"',
  'You: "Dạ… bằng cả hai, sư phụ. Máy em xanh lè từ chiều thứ Hai, khách đứng nhìn cả buổi."',
  '🧙: "Nghe cho kỹ. Bốn chú ngữ dưới là TỨ TRỤ HỒI THIÊN: MBR trước, BOOT sau, ĐĨA sạch rồi mới tới HỆ THỐNG."',
  '🧙: "Niệm sai một chữ là nó xanh lại. Cầm lấy cây USB hộ mệnh này — bắt đầu nghi lễ!"'
];
const WG_BS_FAULTS = [
  { code: 'STOP 0x0000007B', name: 'INACCESSIBLE_BOOT_DEVICE', ans: 'bootrec /fixmbr',
    cn: 'MBR mù → chỉ đường lại cho ổ khởi động' },
  { code: 'STOP 0xC000000F', name: 'BOOT CONFIG FILE MISSING', ans: 'bootrec /fixboot',
    cn: 'BCD bay → viết lại khu vực khởi động' },
  { code: 'STOP 0x000000ED', name: 'UNMOUNTABLE_BOOT_VOLUME', ans: 'chkdsk /f',
    cn: 'Đĩa lỗi cung → quét và sửa bad sector' },
  { code: 'STOP 0xC0000221', name: 'STATUS_IMAGE_CHECKSUM_MISMATCH', ans: 'sfc /scannow',
    cn: 'Hệ thống sứt → phục hồi tệp tin lõi' }
];
function wgMgBsod() {
  const o = [0, 1, 2, 3];
  for (let i = 3; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0, t = o[i]; o[i] = o[j]; o[j] = t; }
  return {
    phase: 'talk', line: 0, talk: 0, time: 26, step: 0, flick: 0, glitch: 0,
    runes: o.map(function (k, i) { return { k: k, x: 20 + i * 176, y: 264, w: 164, h: 46, hot: false, done: false }; }),
    over: false, dead: false
  };
}
const WG_MG_BSOD = {
  hint: '🧙 Bấm (hoặc Space) để nghe thầy dạy, rồi chọn đúng chú ngữ cứu từng stop code.',
  init: wgMgBsod,
  next: function (g) {
    if (g.phase !== 'talk' || g.over || g.dead) return;
    g.line++;
    try { sfxPlay('pop', 1 + Math.random() * .15); } catch (e) {}
    if (g.line >= WG_BS_TALK.length) { g.phase = 'run'; WGM.last = performance.now(); }
  },
  pulse: function (g) { WG_MG_BSOD.next(g); },
  tick: function (g, dt) {
    if (g.over || g.dead) return;
    g.talk += dt; g.flick = Math.max(0, g.flick - dt * 3); g.glitch = Math.max(0, g.glitch - dt * 2.2);
    if (g.phase !== 'run') return;
    g.time -= dt;
    if (g.time <= 0) { g.time = 0; g.dead = true; wgMgLose(WGM.st); }
  },
  ptr: function (g, kind, p) {
    if (g.over || g.dead) return;
    if (g.phase === 'talk') { if (kind === 'down') WG_MG_BSOD.next(g); return; }
    for (let i = 0; i < g.runes.length; i++) {
      const b = g.runes[i];
      b.hot = (p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h) ? 1 : 0;
      if (kind !== 'down' || !b.hot) continue;
      const f = WG_BS_FAULTS[g.step];
      if (!f) return;
      if (WG_BS[b.k] === f.ans) {
        b.done = true; g.step++; g.flick = 1;
        try { sfxPlay('pop', 1.3); } catch (e) {}
        if (g.step >= 4) {
          g.over = true;
          wgMgWin(WGM.st, 'Hồi sinh trong ' + (26 - g.time).toFixed(1) + 's');
        }
      } else {
        g.time = Math.max(0, g.time - 2.5); g.glitch = 1;
        try { sfxPlay('pop', .55); } catch (e) {}
      }
      return;
    }
  },
  draw: function (g, c) {
    if (g.phase === 'talk') { wgMgBsodTalk(g, c); }
    else { wgMgBsodRun(g, c); }
    if (g.over) wgMgEnd(c, true, 'MÀN HÌNH XANH ĐÃ THUẦN HOÁ',
      '🧙 Pháp Sư Hồi Sinh Hệ Thống · ⚡ +35% EXP ' + WG_BUFF_S + ' giây');
    else if (g.dead) wgMgEnd(c, false, 'NGHI LỄ DỞ — MÁY XANH LẠI',
      'Cứu được ' + g.step + '/4 stop code. Khấn lại đi.');
  }
};
/* Rune thứ i trên bảng hiển thị mang chỉ số nào trong WG_BS_FAULTS[].ans. */
function wgMgBsodRun(g, c) {
  c.fillStyle = '#0a63b0'; c.fillRect(0, 0, WG_MG_W, 240);
  if (g.glitch > 0) {
    for (let i = 0; i < 7; i++) {
      c.fillStyle = 'rgba(' + (Math.random() < .5 ? '255,255,255' : '2,132,199') + ',' +
        (g.glitch * .16).toFixed(3) + ')';
      c.fillRect(0, Math.random() * 240, WG_MG_W, 2 + Math.random() * 10);
    }
  }
  const f = WG_BS_FAULTS[Math.min(3, g.step)];
  mgTxt(c, ':((', 26, 62, { size: 40, color: '#e0f2fe' });
  mgTxt(c, 'Máy tính của ngươi gặp sự cố và cần được hồi sinh.', 26, 104,
    { size: 15, mono: false, color: '#f0f9ff' });
  mgTxt(c, 'Đang thu thập lỗi. Nghi lễ ' + Math.round(25 + g.step * 25) + '% hoàn tất.', 26, 128,
    { size: 12, mono: false, color: '#bae6fd' });
  wgMgBar(c, 26, 140, 380, 10, g.step / 4, '224,242,254');
  mgTxt(c, f.code, 26, 182, { size: 16, color: '#fef08a' });
  mgTxt(c, f.name, 26, 202, { size: 12, color: '#e0f2fe' });
  mgTxt(c, f.cn, 26, 222, { size: 12, mono: false, color: '#bae6fd' });
  mgTxt(c, '⏱ ' + g.time.toFixed(1) + 's', WG_MG_W - 26, 60, { size: 18, align: 'right', color: '#e0f2fe' });
  c.fillStyle = 'rgba(2,12,26,.94)'; c.fillRect(0, 240, WG_MG_W, WG_MG_H - 240);
  wgMgHeadBarLite(c, 'Nghi lễ hồi sinh — chọn đúng chú ngữ (' + g.step + '/4)');
  for (let i = 0; i < g.runes.length; i++) {
    const b = g.runes[i];
    wgMgBtn(c, b, WG_BS[b.k], b.done ? 'ok' : (b.hot ? 'hot' : ''));
    mgTxt(c, 'tru ' + (i + 1), b.x + b.w - 10, b.y + b.h - 8,
      { size: 9, align: 'right', mono: false, color: '#64748b' });
  }
  if (g.flick > 0) { c.fillStyle = 'rgba(255,255,255,' + (g.flick * .3).toFixed(3) + ')'; c.fillRect(0, 0, WG_MG_W, 240); }
}
function wgMgHeadBarLite(g, txt) {
  g.fillStyle = 'rgba(2,14,26,.95)'; g.fillRect(0, 238, WG_MG_W, 22);
  mgTxt(g, txt, 12, 252, { size: 10, mono: false, color: '#7dd3fc' });
}
function wgMgBsodTalk(g, c) {
  c.fillStyle = '#02090f'; c.fillRect(0, 0, WG_MG_W, WG_MG_H);
  wgMgHead(c, WGM.st, '2,132,199', 'Hoi thoai · ' + (g.line + 1) + '/' + WG_BS_TALK.length);
  /* MA ĐẠO SĨ vẽ bằng vector: áo choàng chuông + mũ chóp có vành + râu + USB */
  const mx = 150, my = 208, br = Math.sin(g.talk * 1.7) * 3;
  if (typeof hvGlow === 'function') hvGlow(c, mx, my - 40, 150, '56,189,248', .16 + .06 * Math.sin(g.talk * 2));
  const grd = c.createLinearGradient(0, my - 60, 0, my + 74);
  grd.addColorStop(0, '#12406b'); grd.addColorStop(1, '#04101d');
  c.fillStyle = grd;
  c.beginPath();
  c.moveTo(mx - 26, my - 46 + br);
  c.quadraticCurveTo(mx - 66, my + 26, mx - 74, my + 72);
  c.lineTo(mx + 74, my + 72);
  c.quadraticCurveTo(mx + 66, my + 26, mx + 26, my - 46 + br);
  c.closePath(); c.fill();
  c.strokeStyle = 'rgba(14,165,233,.75)'; c.lineWidth = 2; c.stroke(); c.lineWidth = 1;
  /* chóp mũ */
  c.fillStyle = '#0b2a45';
  c.beginPath();
  c.moveTo(mx - 32, my - 44 + br);
  c.quadraticCurveTo(mx - 28, my - 92 + br, mx - 2, my - 120 + br);
  c.quadraticCurveTo(mx + 22, my - 96 + br, mx + 32, my - 44 + br);
  c.closePath(); c.fill();
  c.strokeStyle = 'rgba(45,212,191,.8)'; c.lineWidth = 2; c.stroke(); c.lineWidth = 1;
  /* hốc mặt tối trong mũ + đôi mắt xanh */
  c.fillStyle = '#02090f';
  c.beginPath(); c.ellipse(mx, my - 56 + br, 16, 18, 0, 0, 6.2832); c.fill();
  c.fillStyle = '#a5f3fc';
  c.beginPath(); c.arc(mx - 6, my - 58 + br, 3.2, 0, 6.2832); c.arc(mx + 6, my - 58 + br, 3.2, 0, 6.2832); c.fill();
  c.fillStyle = '#f8fafc';
  c.beginPath(); c.arc(mx - 6, my - 59 + br, 1.4, 0, 6.2832); c.arc(mx + 6, my - 59 + br, 1.4, 0, 6.2832); c.fill();
  /* vành mũ nằm đè mép dưới hốc mặt */
  c.fillStyle = '#0e7490';
  c.beginPath(); c.ellipse(mx, my - 42 + br, 33, 9, 0, 0, 6.2832); c.fill();
  c.strokeStyle = 'rgba(125,211,252,.55)'; c.stroke();
  /* râu tiên nhân đổ xuống ngực */
  c.fillStyle = 'rgba(226,232,240,.92)';
  c.beginPath(); c.moveTo(mx - 12, my - 38 + br);
  c.quadraticCurveTo(mx, my + 14 + br, mx + 12, my - 38 + br);
  c.closePath(); c.fill();
  /* cây USB hộ mệnh */
  c.save(); c.translate(mx + 70, my - 6 + br * .5); c.rotate(-.35);
  c.fillStyle = '#94a3b8'; c.fillRect(-7, -40, 14, 44);
  c.fillStyle = '#fde047'; c.fillRect(-5, -46, 10, 8);
  c.restore();
  if (typeof hvGlow === 'function') hvGlow(c, mx + 70, my - 46 + br * .5, 46, '253,224,71', .3);
  /* khung hội thoại */
  wgMgPlate(c, 254, 62, 452, 196, 'rgba(2,132,199,.6)');
  const txt = WG_BS_TALK[Math.min(g.line, WG_BS_TALK.length - 1)];
  const lines = wgWrap(txt, 42);
  for (let i = 0; i < lines.length; i++)
    mgTxt(c, lines[i], 270, 92 + i * 22, { size: 14, mono: false, color: '#e0f2fe' });
  mgTxt(c, '▶ Bấm / Space để tiếp  (' + (g.line + 1) + '/' + WG_BS_TALK.length + ')',
    270, 244, { size: 12, mono: false, color: (g.talk % 1) < .6 ? '#7dd3fc' : '#334155' });
}
function wgWrap(s, per) {
  const out = []; let ln = '';
  const arr = String(s).split(' ');
  for (let i = 0; i < arr.length; i++) {
    if ((ln + ' ' + arr[i]).trim().length > per) { out.push(ln.trim()); ln = arr[i]; }
    else ln = (ln ? ln + ' ' : '') + arr[i];
  }
  if (ln.trim()) out.push(ln.trim());
  return out.slice(0, 8);
}
/* Bảng tra nhanh: rune i mang chú ngữ nào — giữ ở đây để WG_MG_BSOD.ptr đọc được. */
const WG_BS = ['bootrec /fixmbr', 'bootrec /fixboot', 'chkdsk /f', 'sfc /scannow'];

/* ============================================================
   24. VÒNG LẶP + MÓC NỐI HỘP ẢI
   ============================================================ */
const WG_MGS = { slmgr: WG_MG_SLMGR, keygen: WG_MG_KEYGEN, reg: WG_MG_REG, bsod: WG_MG_BSOD };

function wgMgTick() {
  if (!WGM) return;
  const now = performance.now();
  const dt = Math.min(.05, (now - (WGM.last || now)) / 1000);
  WGM.last = now;
  /* ESC (closeAll) hoặc người chơi bị đổi cảnh → buông hộp, buông khoá tư thế. */
  if (!wgMgVis() || S.scene !== 'WIN_GRAVEYARD') {
    const m = document.getElementById('wg-mini');
    if (m) m.style.display = 'none';
    WGM = null; WG_ST.st = ''; WG_ST.exitCd = WG_EXIT_CD;
    return;
  }
  if (!WGM.g.over && !WGM.g.dead) WGM.mod.tick(WGM.g, dt);
  const cv = document.getElementById('wg-mini-cv');
  if (!cv) return;
  const g = mgFit(cv, WG_MG_W, WG_MG_H);
  WGM.mod.draw(WGM.g, g, now / 1000);
  if ((WGM.g.over || WGM.g.dead) && !WGM.footDone) { WGM.footDone = true; wgMgFoot(); }
}

/* Danh hiệu 🧙 chỉ hiện khi đã có — viên pill nằm TRÊN viên cảnh giới của
   cultivation-rank (y-50) nên không đè tên nhân vật (y-46). */
function wgMageTag(x, y) {
  if (!WG_ST.mage || S.scene !== 'WIN_GRAVEYARD' || WGM) return;
  if (typeof openModalEl === 'function' && openModalEl()) return;
  const g = ctx;
  if (typeof drawNameTag !== 'function' || !g) return;
  const t = '🧙 Pháp Sư Hồi Sinh Hệ Thống';
  const bob = Math.sin(Date.now() / 640) * 1.3, by = y - 68 + bob, h = 15, cx = x + 10;
  g.save();
  g.font = 'bold 9.5px ' + (typeof IZF !== 'undefined' ? IZF : 'sans-serif');
  g.textAlign = 'center';
  const w = g.measureText(t).width + 14;
  g.fillStyle = 'rgba(3,20,34,.82)';
  rr(g, cx - w / 2, by - h, w, h, h / 2); g.fill();
  g.strokeStyle = 'rgba(56,189,248,.9)'; g.lineWidth = 1.3;
  rr(g, cx - w / 2, by - h, w, h, h / 2); g.stroke();
  g.lineWidth = 2.6; g.strokeStyle = 'rgba(2,10,20,.95)';
  g.strokeText(t, cx, by - 4.5);
  g.fillStyle = '#7dd3fc';
  g.fillText(t, cx, by - 4.5);
  g.restore();
  g.textAlign = 'left';
}

try { if (typeof BUN_MINI_MODALS !== 'undefined') BUN_MINI_MODALS.push('wg-mini'); } catch (e) {}

const _wgOldMgFrame = mgFrame;
mgFrame = function () { try { wgMgTick(); } catch (e) {} return _wgOldMgFrame.apply(this, arguments); };

/* drawNameTag chưa nơi nào bọc ngoài cultivation-rank → cờ toàn cục là đủ. */
if (typeof drawNameTag === 'function' && !window.__wgTagHook) {
  window.__wgTagHook = 1;
  const _wgOldTag = drawNameTag;
  drawNameTag = function (x, y, r) {
    _wgOldTag.apply(this, arguments);
    if (r === 'p') { try { wgMageTag(x, y); } catch (e) {} }
  };
}

/* Phím trong hộp ải: ESC do engine.closeAll() lo; Enter/Space thay nút tiếp lời. */
window.addEventListener('keydown', function (e) {
  try {
    if (!WGM) return;
    const t = e.target;
    if (t && /INPUT|TEXTAREA|BUTTON/.test(t.tagName || '')) return;
    if (e.code === 'Enter') { wgMgPulse(); e.preventDefault(); return; }
    if (e.code === 'Escape') { WGM = null; WG_ST.st = ''; }   // hộp đã bị closeAll() ẩn
  } catch (err) {}
}, true);

window.WIN_GRAVEYARD.mg = function () { return WGM; };
window.WIN_GRAVEYARD.mgGames = WG_MGS;
window.WIN_GRAVEYARD.mgOpen = wgMgOpen;
window.WIN_GRAVEYARD.mgClose = wgMgClose;
window.WIN_GRAVEYARD.mgPulse = wgMgPulse;
window.WIN_GRAVEYARD.MG_W = WG_MG_W;
window.WIN_GRAVEYARD.MG_H = WG_MG_H;
window.WIN_GRAVEYARD.talk = WG_BS_TALK;
window.WIN_GRAVEYARD.faults = WG_BS_FAULTS;
