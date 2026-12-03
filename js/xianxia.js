/* ============================================================
   js/xianxia.js — V61 · KHU 7: TÔNG MÔN TU TIÊN IT
   ------------------------------------------------------------
   ADD-ONLY theo đúng khuôn js/hell.js: một Scene thật tên 'XIANXIA'
   (engine không phải sửa một dòng nào). Mọi kết nối với code cũ đều là BỌC HÀM
   (const _old = fn; fn = function(){...}) và mọi lời gọi xuyên file đều guard
   `typeof` vì engine.js gọi update() ngay lúc parse.

   Bốn nguồn ảnh mới đã tách nền bằng tools/bake-hell.cjs:
     baked/xianxia_players.png  750x356, ô 150x178 — LƯỚI TRÙNG SHEET NGƯỜI
                                (hàng 0 Kiếm Tu Nam, hàng 1 Tiên Nữ, cột 4 là
                                tư thế NGỰ PHI KIẾM) nên skins.js chỉ việc đổi
                                ảnh + đổi hàng.
     baked/xianxia_npcs.png     1200x290, ô 300x290, neo đáy dòng 286, nét cao
                                270: cột 1 Chưởng Môn · cột 2 Tiểu Linh Hồ ·
                                cột 3 Lò Luyện Đan · cột 4 Trận Pháp Ngự Kiếm.
     baked/xianxia_bg.png       1344x756 nền tông môn, ghép LẬT GƯƠNG 3 bản.
     baked/npc_xianxia_items.png 448x104 — 4 pháp bảo cầm tay (dùng cho cả
                                chế độ thời tiết ☯️ ở js/weather-noel.js).

   Địa hình: đại lộ mây 2500px, camera cuộn _camX chung cơ chế với STREET/Khu 5
   → vì thế kéo camera tự do (camera-zoom.js) và màn ngang (widescreen.js) chạy
   luôn: vsLogicalW() và czScroller() đều bị BỌC lazily ở mục 15 chứ không sửa.
   ============================================================ */

/* ---------- 1. HÌNH HỌC ---------- */
const XX_MAP_W = 2500;
const XX_VIEW_H = 600;
let XX_VIEW_W = 960;
let XX_CAM_MAX = XX_MAP_W - XX_VIEW_W;
let XX_TW = 1067, XX_PROM_W = 3201;          // bề rộng một bản + bề dài dải nền
const XX_PROM_MIN_W = 3201;                  // 3 bản × 1067

/* Dải đi bộ. Ảnh 756px → 600px (×0.794): sân bạch ngọc nằm giữa dãy lan can
   xa (y≈325..362 sau scale) và hàng lan can gần (y≈442..476), nên ĐIỂM CHÂN đi
   được kẹp 470..548 — chừa 52px đáy cho trụ lan can để nhân vật đứng TRÊN sân
   chứ không chìm vào rào. */
const XX_FEET_TOP = 470, XX_FEET_BOT = 548;
SCENE_WALK.XIANXIA = { minY: XX_FEET_TOP - 30, maxY: XX_FEET_BOT - 30, spawnY: XX_FEET_TOP - 30 + 34 };
const XX_X0 = 26, XX_X1 = XX_MAP_W - 34;
const XX_SPAWN = { x: 150, y: 520 };          // y = ĐIỂM CHÂN lúc mới phi thăng tới

/* Lưới sheet NPC (đo bằng tools/bake-hell.cjs 2026-12-02). XX_NINK = kích thước
   NÉT thật của từng ô do log bake in ra: vẽ theo nét chứ không theo cả ô nên
   `h` là chiều cao THÂN đúng nghĩa và đáy nét luôn nằm tại dòng neo 286. */
const XX_NW = 300, XX_NC = 290, XX_NFOOT = 286;
const XX_NINK = [[177, 270], [290, 270], [204, 270], [206, 270]];
const XX_CELL = { master: 0, fox: 1, dan: 2, jie: 3 };

/* Lõi cổng ở Khu 1: đứng trong vòng này thì [E] LUÔN là cổng phi thăng, kể cả
   khi một NPC/lang thang từng chiếm targetAct. */
const XX_GATE_CORE = 40;

/* Các trạm trong Khu 7 — x là THẾ GIỚI, y là ĐIỂM CHÂN.
   pk = khoá vẽ, đặt THẤP hơn mép trên dải đi bộ (470) để nhân vật bao giờ cũng
   đi TRƯỚC trạm (bài học Khu 5/Khu 6). */
const XX_PORTAL = { x: 130, y: 528, r: 56, pk: 442 };
const XX_MASTER = { x: 2220, y: 524, r: 66, pk: 444, h: 132 };
const XX_FOX = { lo: 1000, hi: 1320, x: 1150, y: 536, dir: 1, spd: 1.15, flee: 0, loot: 3, ph: 0 };
const XX_PK = 446;
const XX_STATIONS = [
  { n: 1, id: 'xx_dan', cell: XX_CELL.dan, x: 680, y: 528, h: 116, r: 66, pk: XX_PK,
    mg: 'dan', xp: 60, coin: 90, rgb: '245,158,11',
    act: '[E] ⚗️ LUYỆN ĐAN THUẬT TOÁN', sign: '⚗️ LÒ LUYỆN ĐAN THUẬT TOÁN' },
  { n: 2, id: 'xx_jie', cell: XX_CELL.jie, x: 1650, y: 528, h: 116, r: 66, pk: XX_PK,
    mg: 'jie', xp: 90, coin: 140, rgb: '56,189,248',
    act: '[E] ⚡ ĐỘ KIẾP SERVER', sign: '⚡ TRẬN PHÁP ĐỘ KIẾP' }
];
XX_STATIONS.forEach(s => { if (!s.act) s.ca = false; });

/* V63: cổng rời KHU 1 sang PHỐ NGOÀI. x = THẾ GIỚI (STREET cuộn ngang, world
   2880px), y = ĐIỂM CHÂN. Dải cỏ 458..600 là nơi duy nhất đi bộ tới được
   (SCENE_WALK.STREET.maxY 545 → chân tối đa 575). 1670 là hành lang trống giữa
   bụi tròn @1560 (chân 590) và cột điện @1780 (chân 592): hai vật đó RỘNG hơn
   cổng nên đứng ngoài nét cổng, không bị cổng đè lên. Trụ đèn @1700 chân 470 và
   thông @1600 chân 530 nằm SAU cổng nên cổng che chúng là đúng phối cảnh.
   Cách Cổng Địa Ngục (2620) 950px và cách lối về WORLD ở đầu phố ~1600px. */
const XX_GATE = { x: 1670, y: 535, r: 60, h: 150 };
/* Nét thật của baked/xianxia_gate.png (đo bằng tools/bake-hell.cjs V62) — ảnh
   1024x1024, lề trong suốt 4 phía. Neo theo NÉT nên chân cổng rơi đúng mặt sân
   dù ảnh chừa lề, y hệt HV_GATE_INK của Cổng Thiên Đàng. */
const XX_GATE_INK = { w: 782, h: 858, x: 122, y: 90 };

/* Cảnh giới — thăng bằng mỗi lần vượt ải Độ Kiếp. KHÔNG nằm trong S: applySave()
   xoá mọi key lạ của file save nên tiến trình Tu Tiên có chỗ riêng. */
const XX_REALMS = ['Luyện Khí', 'Trúc Cơ', 'Kim Đan', 'Nguyên Anh', 'Hóa Thần IT'];
const XX_KEY = (typeof SAVE_KEY !== 'undefined' ? SAVE_KEY : 'network_city_it_support_rpg_v1') + '.xx';

const XX_FADE = 900;
const XX_TITLE_HOLD = 3, XX_TITLE_FADE = .9;
const XX_EXIT_CD = .4, XX_ENTER_CD = .25, XX_JOY_R = 10;
const XX_BOW_MS = 2200;                      // Chưởng Môn ban phán trong 2.2s
const XX_P_SCALE = 1.25;                     // Kiếm Tu vẽ to 1.25x như Khu 6
const XX_BLESS_S = 90;                       // 🍑 Linh Quả: ngự kiếm nhanh hơn 90s

/* Lời của Chưởng Môn — dân IT đọc là cười, không cần dịch. */
const XX_WISDOM = [
  'Muốn bay nhanh thì trước hết đừng force push lên main.',
  'Con DNS kia vốn không chậm. Ngươi gọi nó tới 8 lần mỗi request mà.',
  'Kẻ trong giang hồ gọi là "spaghetti code", còn bổn toạ gọi là duyên.',
  'Lửa test cháy trên máy ngươi tức là nghiệp chưa tan. Hãy chạy lại trên CI.',
  'Ngươi commit lúc 2 giờ sáng. Ba tháng sau chính ngươi phải đọc lại nó.',
  'Muốn tu tới Hóa Thần, trước tiên hãy xoá node_modules rồi cài lại một lần.',
  'Chín tầng thiên lôi cũng không bằng một dòng "TODO: sửa sau" của ngươi.',
  'Vạn pháp đều vô thường, trừ log của Kubernetes.',
  'Bí kíp này truyền cho ngươi: đọc thông báo lỗi TRƯỚC khi Google.',
  'Cấu hình production mà sửa bằng tay thì sớm muộn cũng tẩu hoả nhập ma.'
];

/* ---------- 2. TRẠNG THÁI ---------- */
let XX_CUT = null;
const XX_ST = { st: '', kx: 0, ky: 0, t0: 0, t0scene: 0, exitCd: 0, enterCd: 0,
                aura: 0, last: 0, hud: 0, bless: 0, blessDone: 0 };
const XX_FX = [];                            // cánh đào + linh khí + tàn dư bay

if (typeof STAGE_IDS !== 'undefined' && STAGE_IDS)
  for (let i = 0; i < XX_STATIONS.length; i++) STAGE_IDS[XX_STATIONS[i].id] = 1;
if (!S.missionsDone) S.missionsDone = {};
for (let i = 0; i < XX_STATIONS.length; i++)
  if (!(XX_STATIONS[i].id in S.missionsDone)) S.missionsDone[XX_STATIONS[i].id] = false;

/* ---------- 3. TIỆN ÍCH ---------- */
function xxWx() { return S.p.x + 10 + (window._camX || 0); }
function xxKx() {
  try { if (typeof VS !== 'undefined' && VS && typeof VS.kx === 'function') return VS.kx() || 1; } catch (e) {}
  return 1;
}
function xxBackW() {
  try { if (typeof VS !== 'undefined' && VS && typeof VS.backW === 'function') return VS.backW() || 960; } catch (e) {}
  return 960;
}
function xxImg(k) { return (typeof IMG !== 'undefined' && IMG && IMG[k]) || null; }
function xxJoyDrag() {
  try {
    const j = window.joy;
    return !!j && j.active && (Math.abs(j.dx) > XX_JOY_R || Math.abs(j.dy) > XX_JOY_R);
  } catch (e) { return false; }
}
/* Phối cảnh nhẹ: càng sát mép dưới càng to, như Khu 5/Khu 6. */
function xxScale(fy) {
  const u = Math.max(0, Math.min(1, (fy - XX_FEET_TOP) / (XX_FEET_BOT - XX_FEET_TOP)));
  return .92 + .08 * u;
}

/* Vẽ NÉT của một ô sheet NPC: cao `h` pixel màn hình, ĐƯỜNG CHÂN tại feetY. */
function xxNpc(cell, wx, feetY, h, flip, alpha) {
  const im = xxImg('xianxiaNpcs');
  const ink = XX_NINK[cell];
  if (!im || !im.width || !ink) return false;
  const k = h / ink[1], dw = ink[0] * k, dh = ink[1] * k;
  const sx = cell * XX_NW + Math.round((XX_NW - ink[0]) / 2), sy = XX_NFOOT - ink[1];
  ctx.save();
  if (alpha != null) ctx.globalAlpha = alpha;
  try { ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; } catch (e) {}
  if (flip) { ctx.translate(wx, 0); ctx.scale(-1, 1); ctx.translate(-wx, 0); }
  ctx.drawImage(im, sx, sy, ink[0], ink[1], wx - dw / 2, feetY - dh, dw, dh);
  ctx.restore();
  return true;
}

/* ---------- 4. KHUNG NHÌN + CAMERA ---------- */
/* Widescreen gọi gián tiếp qua xxSyncView() mỗi frame (không sửa file nào). */
function xxSetView(w) {
  const hi = (typeof VS !== 'undefined' && VS && VS.maxW) || 2000;
  const vw = Math.max(960, Math.min(hi, Math.round(w || 960)));
  if (vw === XX_VIEW_W) return;
  XX_VIEW_W = vw;
  XX_CAM_MAX = XX_MAP_W - XX_VIEW_W;
  XX_LAY = null;
  window._camX = Math.max(0, Math.min(XX_CAM_MAX, window._camX || 0));
  if (S && S.scene === 'XIANXIA') S.p.x = Math.max(15, Math.min(vw - 35, S.p.x));
}
function xxSyncView() {
  xxHookLW();
  xxHookScroller();
  xxSetView(xxBackW());
}
/* Edge-scroll y HỆT STREET/Khu 5/Khu 6: chạy SAU engine.update, position đã chốt. */
function xxCamStep() {
  let cam = window._camX || 0;
  const push = XX_VIEW_W - 340;
  if (S.p.x > push) { const d = Math.min(S.p.x - push, XX_CAM_MAX - cam); cam += d; S.p.x -= d; }
  if (S.p.x < 300) { const d = Math.min(300 - S.p.x, cam); cam -= d; S.p.x += d; }
  window._camX = Math.max(0, Math.min(XX_CAM_MAX, cam));
}

/* ---------- 5. NỀN GHÉP LẬT GƯƠNG (DỰNG MỘT LẦN) ---------- */
/* Bề rộng một bản theo TỈ LỆ ẢNH THẬT, cao đúng 600 khung hình. */
function xxPromSize(im) {
  if (im) {
    const W = im.naturalWidth || im.width, H = im.naturalHeight || im.height;
    XX_TW = Math.max(64, Math.round(XX_VIEW_H * W / H));
  } else XX_TW = 1067;
  XX_PROM_W = Math.max(XX_PROM_MIN_W, Math.ceil(XX_MAP_W / XX_TW) * XX_TW);
}
/* thuận – lật – thuận: hai mép phải trùng khít nên đường ghép biến mất mà không
   cần đọc pixel lúc chạy (Chrome chặn getImageData trên file://). */
function xxPromArt(g, im) {
  const W = im.naturalWidth || im.width, H = im.naturalHeight || im.height;
  for (let k = 0; k * XX_TW < XX_PROM_W; k++) {
    const x = k * XX_TW;
    if (k % 2) {
      g.save(); g.translate(x + XX_TW, 0); g.scale(-1, 1);
      g.drawImage(im, 0, 0, W, H, 0, 0, XX_TW, XX_VIEW_H);
      g.restore();
    } else g.drawImage(im, 0, 0, W, H, x, 0, XX_TW, XX_VIEW_H);
  }
}
/* Không ảnh (404 / chưa kịp nạp) → mây non xanh vector cùng hình học để hitbox
   và các trạm vẫn đứng đúng chỗ. */
function xxPromFallback(g) {
  const sky = g.createLinearGradient(0, 0, 0, 300);
  sky.addColorStop(0, '#081a22'); sky.addColorStop(.55, '#154449'); sky.addColorStop(1, '#3f8f7c');
  g.fillStyle = sky; g.fillRect(0, 0, XX_PROM_W, 300);
  g.fillStyle = 'rgba(236,255,244,.14)';
  for (let x = 60; x < XX_PROM_W; x += 260) {
    g.beginPath(); g.ellipse(x, 250 - (x % 3) * 22, 150, 34, 0, 0, 6.2832); g.fill();
  }
  const yard = g.createLinearGradient(0, 330, 0, XX_VIEW_H);
  yard.addColorStop(0, '#e8f3ec'); yard.addColorStop(.5, '#cfe3d8'); yard.addColorStop(1, '#9fbfae');
  g.fillStyle = yard; g.fillRect(0, 330, XX_PROM_W, XX_VIEW_H - 330);
  g.strokeStyle = 'rgba(16,185,129,.35)'; g.lineWidth = 3;
  for (let x = 140; x < XX_PROM_W; x += 420) {
    g.beginPath(); g.moveTo(x, 330); g.lineTo(x - 30, XX_VIEW_H); g.stroke();
  }
}
let XX_PROM = null, XX_PROM_KEY = '';
function xxProm() {
  const im = xxImg('xianxiaBg');
  const iw = im ? (im.naturalWidth || im.width || 0) : 0;
  const key = iw > 1 ? iw + 'x' + (im.naturalHeight || im.height) : 'fb';
  if (XX_PROM && XX_PROM_KEY === key) return XX_PROM;
  xxPromSize(iw > 1 ? im : null);
  const cv2 = document.createElement('canvas');
  cv2.width = XX_PROM_W; cv2.height = XX_VIEW_H;
  const g = cv2.getContext('2d');
  g.fillStyle = '#0a1a1f'; g.fillRect(0, 0, XX_PROM_W, XX_VIEW_H);
  if (iw > 1) xxPromArt(g, im); else xxPromFallback(g);
  /* Ngà ngọc rất sáng, dễ "bloat" nét nhân vật → hạ nhẹ 8% và ám chút ngọc
     xanh cho cả tông môn cùng một màu. */
  g.fillStyle = 'rgba(4,26,22,.14)'; g.fillRect(0, 0, XX_PROM_W, XX_VIEW_H);
  XX_PROM = cv2; XX_PROM_KEY = key;
  XX_LAY = null;
  return XX_PROM;
}

/* ---------- 6. VIGNETTE CACHE ---------- */
let XX_LAY = null;
function xxLayers() {
  if (XX_LAY) return XX_LAY;
  const v = document.createElement('canvas');
  v.width = XX_VIEW_W; v.height = XX_VIEW_H;
  const g = v.getContext('2d');
  const q = g.createRadialGradient(XX_VIEW_W / 2, 300, 190, XX_VIEW_W / 2, 300, XX_VIEW_W * .74);
  q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(.62, 'rgba(6,30,26,.16)');
  q.addColorStop(1, 'rgba(4,22,30,.6)');
  g.fillStyle = q; g.fillRect(0, 0, XX_VIEW_W, XX_VIEW_H);
  XX_LAY = v;
  return XX_LAY;
}

/* ---------- 7. CÁNH ĐÀO + LINH KHÍ ---------- */
/* kind: 0=cánh đào rơi, 1=đốm linh khí đi lên, 2=tia lôi kiếp, 3=sóng dưới chân */
function xxSeed(n) {
  for (let i = 0; i < n; i++) {
    XX_FX.push({
      kind: 0, x: XX_X0 + Math.random() * (XX_MAP_W - XX_X0 - XX_X1),
      y: -20 - Math.random() * 620, vx: .25 + Math.random() * .5,
      vy: .55 + Math.random() * .75, r: 2.6 + Math.random() * 2.8,
      ph: Math.random() * 6.28, rot: Math.random() * 6.28, life: 1
    });
  }
}
function xxPetal(x, y) {
  if (XX_FX.length > 360) XX_FX.shift();
  XX_FX.push({ kind: 0, x: x, y: y, vx: .3 + Math.random() * .6, vy: .6 + Math.random() * .8,
    r: 2.4 + Math.random() * 2.6, ph: Math.random() * 6.28, rot: Math.random() * 6.28, life: 1 });
}
function xxQi(x, y) {
  if (XX_FX.length > 360) XX_FX.shift();
  XX_FX.push({ kind: 1, x: x + (Math.random() - .5) * 26, y: y, vx: (Math.random() - .5) * .35,
    vy: -(0.7 + Math.random() * 1.2), r: 1.4 + Math.random() * 2.2, life: 1 });
}
function xxTrail(x, y) {
  if (XX_FX.length > 360) XX_FX.shift();
  XX_FX.push({ kind: 3, x: x, y: y, vx: (Math.random() - .5) * .4, vy: -.25 - Math.random() * .3,
    r: 6 + Math.random() * 7, life: 1 });
}
function xxFxStep(dt) {
  const k = Math.min(3, dt * 60);
  for (let i = XX_FX.length - 1; i >= 0; i--) {
    const p = XX_FX[i];
    p.x += p.vx * k; p.y += p.vy * k;
    if (p.kind === 0) {
      p.vx += Math.sin(performance.now() / 700 + p.ph) * .012 * k;
      p.rot += .03 * k;
      p.life -= .0016 * k;
      if (p.y > XX_FEET_BOT + 26) { p.y = -14; p.x = XX_X0 + Math.random() * (XX_MAP_W - 60); p.life = 1; }
    } else if (p.kind === 1) { p.vy -= .004 * k; p.life -= .014 * k; }
    else if (p.kind === 2) { p.life -= .05 * k; }
    else { p.r += .55 * k; p.life -= .05 * k; }
    if (p.life <= 0) XX_FX.splice(i, 1);
  }
}
function xxFxDraw(g) {
  g.save();
  for (let i = 0; i < XX_FX.length; i++) {
    const p = XX_FX[i], a = Math.max(0, Math.min(1, p.life));
    if (p.kind === 0) {
      g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
      g.fillStyle = 'rgba(255,183,208,' + (.32 + .5 * a).toFixed(3) + ')';
      g.beginPath(); g.ellipse(0, 0, p.r, p.r * .58, 0, 0, 6.2832); g.fill();
      g.fillStyle = 'rgba(255,236,244,' + (.2 * a).toFixed(3) + ')';
      g.beginPath(); g.ellipse(-p.r * .25, -p.r * .18, p.r * .42, p.r * .26, 0, 0, 6.2832); g.fill();
      g.restore();
    } else if (p.kind === 3) {
      g.globalCompositeOperation = 'lighter';
      g.strokeStyle = 'rgba(94,234,212,' + (.3 * a).toFixed(3) + ')';
      g.lineWidth = 1.6;
      g.beginPath(); g.ellipse(p.x, p.y, p.r, p.r * .34, 0, 0, 6.2832); g.stroke();
      g.globalCompositeOperation = 'source-over';
    } else {
      g.globalCompositeOperation = 'lighter';
      /* V62: đốm linh khí sinh ngay trên mặt sân rồi cộng sáng 'lighter' thành
         dải trắng loá che mất chân nhân vật — dưới y 410 (trọn dải đi bộ) chỉ
         còn 55% độ chói, trên cao vẫn giữ nguyên vì nền trời tối. */
      const dq = (p.kind === 1 && p.y > 410) ? .55 : 1;
      g.fillStyle = p.kind === 1 ? 'rgba(110,245,205,' + (.62 * a * dq).toFixed(3) + ')'
                                 : 'rgba(255,226,120,' + (.7 * a).toFixed(3) + ')';
      g.beginPath(); g.arc(p.x, p.y, p.r * (.5 + a * .8), 0, 6.2832); g.fill();
      g.globalCompositeOperation = 'source-over';
    }
  }
  g.restore();
}
/* Sét vẽ cho ải Độ Kiếp (kind 2): một vạch gấp khúc vàng viền xanh ngọc. */
function xxBolt(x0, y0, x1, y1, seed) {
  const pts = [];
  const n = 7;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const j = (i === 0 || i === n) ? 0 : (Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453 % 1) * 26 - 13;
    pts.push([x0 + (x1 - x0) * u + j, y0 + (y1 - y0) * u]);
  }
  return pts;
}

/* ---------- 8. TRẬN PHÁP (vẽ vector, dùng cho cả cổng WORLD lẫn trạm) ---------- */
const XX_TRI = ['☰', '☱', '☲', '☳', '☴', '☵', '☶', '☷'];
/* Vòng bagua quay chậm: ellipseBecause phối cảnh + 8 quẻ vẽ đều theo góc. */
function xxRing(g, cx, cy, rw, rh, t, rgb, a) {
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.strokeStyle = 'rgba(' + rgb + ',' + (.45 * a).toFixed(3) + ')';
  g.lineWidth = 2.2;
  g.beginPath(); g.ellipse(cx, cy, rw, rh, 0, 0, 6.2832); g.stroke();
  g.strokeStyle = 'rgba(' + rgb + ',' + (.26 * a).toFixed(3) + ')';
  g.lineWidth = 1.2;
  g.beginPath(); g.ellipse(cx, cy, rw * .74, rh * .74, 0, 0, 6.2832); g.stroke();
  g.font = '700 ' + Math.max(9, Math.round(rw * .16)) + 'px ' + (typeof IZF !== 'undefined' ? IZF : 'sans-serif');
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < 8; i++) {
    const an = t * .5 + i * 0.7854;
    const px = cx + Math.cos(an) * rw * .87, py = cy + Math.sin(an) * rh * .87;
    g.fillStyle = 'rgba(255,244,200,' + (.5 + .4 * Math.sin(an * 2 + t * 2)) * a + ')';
    g.fillText(XX_TRI[i], px, py);
  }
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.restore();
}
function xxPillar(g, x, feetY, h, w, rgb, a) {
  const q = g.createLinearGradient(x - w, 0, x + w, 0);
  q.addColorStop(0, 'rgba(6,46,38,.92)'); q.addColorStop(.45, 'rgba(26,120,98,.95)');
  q.addColorStop(1, 'rgba(6,40,34,.92)');
  g.fillStyle = q;
  if (typeof rr === 'function') { rr(g, x - w, feetY - h, w * 2, h, w * .5); g.fill(); }
  else g.fillRect(x - w, feetY - h, w * 2, h);
  g.strokeStyle = 'rgba(' + rgb + ',' + (.55 * a).toFixed(3) + ')'; g.lineWidth = 1.6;
  if (typeof rr === 'function') { rr(g, x - w, feetY - h, w * 2, h, w * .5); g.stroke(); }
  g.fillStyle = 'rgba(245,158,11,' + (.75 * a).toFixed(3) + ')';
  g.beginPath(); g.ellipse(x, feetY - h - w * .5, w * 1.15, w * .48, 0, 0, 6.2832); g.fill();
}
/* CỔNG PHI THĂNG: hai trụ ngọc + vòng bagua + vòm sáng ngà. Dùng cho cả cổng ở
   Khu 1 lẫn điểm nhấn đầu đại lộ Khu 7, chỉ khác cỡ. */
function xxGateArt(g, x, feetY, t, hgt, label) {
  const h = hgt || 150, rw = h * .42, rh = h * .17;
  const a = .8 + .2 * Math.sin(t * 1.6);
  g.save();
  if (typeof hvGlow === 'function') {
    hvGlow(g, x, feetY - h * .58, h * .78, '45,212,191', .17 + .05 * Math.sin(t * 1.9));
    hvGlow(g, x, feetY - h * .2, h * .5, '245,158,11', .12 + .05 * Math.sin(t * 2.7));
  }
  /* màn sáng trong vòm */
  const q = g.createLinearGradient(0, feetY - h, 0, feetY);
  q.addColorStop(0, 'rgba(214,255,244,.22)'); q.addColorStop(.55, 'rgba(126,231,205,.42)');
  q.addColorStop(1, 'rgba(255,244,214,.7)');
  g.fillStyle = q;
  g.beginPath();
  g.moveTo(x - rw * .82, feetY); g.lineTo(x - rw * .82, feetY - h * .6);
  g.quadraticCurveTo(x, feetY - h * 1.16, x + rw * .82, feetY - h * .6);
  g.lineTo(x + rw * .82, feetY); g.closePath(); g.fill();
  xxPillar(g, x - rw, feetY, h * .78, h * .055, '110,231,183', a);
  xxPillar(g, x + rw, feetY, h * .78, h * .055, '110,231,183', a);
  xxRing(g, x, feetY - h * .84, rw * .96, rh, t, '167,243,208', a);
  /* bóng chân cổng để không trông như dán nổi */
  g.fillStyle = 'rgba(4,30,26,.3)';
  g.beginPath(); g.ellipse(x, feetY + 3, rw * .96, 8, 0, 0, 6.2832); g.fill();
  if (label) {
    g.font = '700 11px ' + (typeof IZF !== 'undefined' ? IZF : 'sans-serif');
    g.textAlign = 'center';
    g.lineWidth = 3.4; g.strokeStyle = 'rgba(0,0,0,.82)';
    g.strokeText(label, x, feetY - h * 1.06 - 12);
    g.fillStyle = 'rgba(236,255,244,.96)';
    g.fillText(label, x, feetY - h * 1.06 - 12);
    g.textAlign = 'left';
  }
  g.restore();
  /* chỉ nhả hạt linh khí khi thực sự đứng ở Khu 7 — cổng WORLD vẽ mỗi khung mà
     bơm hạt thì XX_FX đầy toàn hạt vô ích (bên Khu 1 không có xxScene tiêu thụ). */
  if (S.scene !== 'XIANXIA') return;
  if (Math.random() < .3) xxQi(x + (Math.random() - .5) * rw * 1.5, feetY - 4);
  if (Math.random() < .12) xxPetal(x + (Math.random() - .5) * rw * 2, feetY - h * .8);
}
/* Cổng VỀ: vòm ngọc lạnh + chữ 🏙 — đối lập với vàng kim của cả khu. */
function xxPortalDraw(g, x, y, t) {
  xxGateArt(g, x, y + 2, t, 104, '');
  g.save();
  g.font = '700 11px ' + (typeof IZF !== 'undefined' ? IZF : 'sans-serif');
  g.textAlign = 'center'; g.fillStyle = 'rgba(226,255,246,.96)';
  g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.75)';
  g.strokeText('🏙 VỀ THÀNH PHỐ', x, y - 118);
  g.fillText('🏙 VỀ THÀNH PHỐ', x, y - 118);
  g.textAlign = 'left';
  g.restore();
}

/* ---------- 8b. SƠN MÔN Ở PHỐ NGOÀI (ảnh baked V62) ---------- */
/* Vẽ theo NÉT chứ không theo cả khung: k = cao-nét-muốn-có / cao-nét-thật, suy
   ra ô vẽ của CẢ ẢNH nên bậc thang rơi đúng mặt sân dù ảnh chừa lề trong.
   ẢNH GỐC 1024² co xuống ~179² mỗi lần vẽ tốn ~3ms/frame (imageSmoothingQuality
   'high' resample 1 triệu điểm ảnh, mà drawSprite('p') còn bị weather-noel gọi
   HAI lần mỗi khung) → bake một lần vào canvas phụ rồi blit nguyên số nguyên. */
let XX_GATE_CV = null, XX_GATE_K = 0;
function xxGateSprite(g, x, feetY) {
  const im = IMG.xianxiaGate;
  if (!im || !im.width) return false;
  const k = XX_GATE.h / XX_GATE_INK.h;
  if (!XX_GATE_CV || XX_GATE_K !== k) {
    const cw = Math.max(1, Math.ceil(im.width * k)), ch = Math.max(1, Math.ceil(im.height * k));
    const c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const cg = c.getContext('2d');
    try { cg.imageSmoothingEnabled = true; cg.imageSmoothingQuality = 'high'; } catch (e) {}
    cg.drawImage(im, 0, 0, cw, ch);
    XX_GATE_CV = c; XX_GATE_K = k;
  }
  const left = Math.round(x - (XX_GATE_INK.x + XX_GATE_INK.w / 2) * k);
  const top = Math.round(feetY - (XX_GATE_INK.y + XX_GATE_INK.h) * k);
  g.drawImage(XX_GATE_CV, left, top);
  return true;
}
/* Hạt linh khí vàng–ngọc bay quanh cổng: xen kẽ hai tông, trôi lên chậm và
   dao động theo sin, tan dần trước khi tới nóc. */
function xxGateMotes(g, x, feetY, t) {
  const wGate = XX_GATE_INK.w * (XX_GATE.h / XX_GATE_INK.h);
  for (let i = 0; i < 12; i++) {
    const cyc = ((t * 0.1 + i / 12) % 1);
    const gx = x + Math.sin(i * 1.9 + t * 0.62) * (wGate * 0.5) * (0.3 + cyc * 0.55);
    const gy = feetY - 6 - cyc * (XX_GATE.h * 1.15);
    const a = 0.7 * Math.sin(Math.PI * cyc);
    g.fillStyle = (i % 3 === 0)
      ? 'rgba(245,158,11,' + a.toFixed(3) + ')'
      : 'rgba(110,231,183,' + a.toFixed(3) + ')';
    g.beginPath(); g.arc(gx, gy, Math.max(0.6, 2.6 - cyc * 1.4), 0, 6.2832); g.fill();
  }
}
/* Cổng STREET: ảnh Sơn Môn + vòng trận dưới chân. Vẽ bằng toạ độ THẾ GIỚI nên
   chỉ gọi được bên trong khối translate(-camX) của drawStreet. Hai NHÃN chuyển
   ra xxGateLabel (lớp phủ màn hình) để nhân vật đi trước không che chữ.
   Rơi về trụ ngọc vector khi ảnh chưa nạp xong (mất file / cache cũ) để [E]
   luôn tới được. */
function xxGateStreet(g, t) {
  const x = XX_GATE.x, y = XX_GATE.y + 2;
  if (!xxGateSprite(g, x, y)) { xxGateArt(g, x, y, t, XX_GATE.h, ''); return; }
  const p = .5 + Math.sin(t * 2.1) * .5;
  g.fillStyle = 'rgba(45,212,191,' + (.09 + p * .06).toFixed(3) + ')';
  g.beginPath(); g.ellipse(x, y, 50, 15, 0, 0, 6.2832); g.fill();
  g.strokeStyle = 'rgba(214,255,244,' + (.34 + p * .24).toFixed(3) + ')';
  g.lineWidth = 2; g.setLineDash([9, 7]); g.lineDashOffset = -t * 16;
  g.beginPath(); g.ellipse(x, y, 50, 15, 0, 0, 6.2832); g.stroke();
  g.setLineDash([]); g.lineDashOffset = 0;
  xxGateMotes(g, x, y, t);
}
/* Cổng có đáng vẽ frame này không — cắt theo mép khung nhìn thật của phố. */
function xxGateOnScreen() {
  const sx = XX_GATE.x - (window._camX || 0);
  const vw = (typeof vsLogicalW === 'function') ? vsLogicalW() : 960;
  return sx > -XX_GATE.h && sx < vw + XX_GATE.h;
}
/* Hai nhãn cổng vẽ ở lớp phủ MÀN HÌNH (sau drawStreet đã nhả translate) vì
   game.js render STREET rồi return sớm (game.js:3653) — khối vẽ nhãn targetAct
   của engine KHÔNG chạy ở Khu phố, và vẽ trong lớp depth-sort thì nhân vật đi
   trước sẽ che mất chữ. Khuôn y hệt hlGatePrompt bên js/hell.js. */
function xxGateLabel() {
  if (S.scene !== 'STREET' || typeof hvCap !== 'function' || !xxGateOnScreen()) return;
  const g = ctx, t = Date.now() / 1000;
  const sx = XX_GATE.x - (window._camX || 0);
  const fy = XX_GATE.y + 2;
  /* đỉnh NÉT mực (không phải đỉnh khung ảnh): đúng công thức neo của xxGateSprite. */
  const k = XX_GATE.h / XX_GATE_INK.h;
  const top = fy - (XX_GATE_INK.y + XX_GATE_INK.h) * k;
  const nameY = top - 44, eY = top - 24 + Math.sin(t * 3.4) * 1.6;
  if (targetAct && targetAct.t === 'to_xianxia')
    hvCap(g, sx, eY, '[E] ☯️ PHI THĂNG TÔNG MÔN TU TIÊN',
      { h: 18, pad: 20, bg: 'rgba(250,204,21,.95)', fg: '#3b2f10', rim: 'rgba(120,80,0,.9)', blur: 10 });
  else hvCap(g, sx, nameY, '☯️ CỔNG TU TIÊN', { h: 16, pad: 14 });
}

/* ---------- 9. TRẠM: vẽ + bảng hiệu ---------- */
function xxStArt(g, s, t) {
  const feetY = s.y + 2;
  if (!xxNpc(s.cell, s.x, feetY, s.h, false, 1)) {   // thiếu ảnh: trụ mây + nhãn, hitbox vẫn đúng
    g.save();
    g.strokeStyle = 'rgba(' + s.rgb + ',.85)'; g.lineWidth = 3;
    if (typeof rr === 'function') { rr(g, s.x - 40, feetY - s.h, 80, s.h, 12); g.stroke(); }
    else g.strokeRect(s.x - 40, feetY - s.h, 80, s.h);
    g.restore();
    xxRing(g, s.x, feetY - s.h * .55, 46, 15, t, s.rgb, 1);
  }
}
function xxStSign(g, s, t) {
  if (typeof hvCap !== 'function') return;
  const done = s.ca !== false && !!S.missionsDone[s.id];
  const top = s.y + 2 - s.h - (26 + Math.round(s.h * .12));
  g.save();
  g.globalCompositeOperation = 'lighter';
  if (typeof hvGlow === 'function')
    hvGlow(g, s.x, top + 13, 54, s.rgb, (done ? .3 : .16) + .05 * Math.sin(t * 2.4 + s.n));
  g.restore();
  hvCap(g, s.x, top, (done ? '✔ ' : '') + s.sign, {
    font: 'bold 12px ', h: 24, r: 8, pad: 16,
    bg: done ? 'rgba(6,38,26,.95)' : 'rgba(6,26,24,.92)',
    rim: done ? 'rgba(74,222,128,.9)' : 'rgba(' + s.rgb + ',.9)',
    lw: 1.8, fg: done ? '#bbf7d0' : '#e8fff6', blur: 12, olw: 1.3 });
}
function xxStDraw(g, s, t) { xxStArt(g, s, t); xxStSign(g, s, t); }
function xxStList(list, vis, t) {
  for (let i = 0; i < XX_STATIONS.length; i++) {
    const s = XX_STATIONS[i];
    if (!vis(s.x)) continue;
    list.push({ k: s.pk, f: () => xxStDraw(ctx, s, t) });
  }
}
function xxNearStation() {
  const wx = xxWx(), wy = S.p.y + 18;
  for (let i = 0; i < XX_STATIONS.length; i++) {
    const s = XX_STATIONS[i];
    if (Math.abs(wx - s.x) < s.r && wy > s.y - 110 && wy < s.y + 92) return s;
  }
  return null;
}

/* ---------- 10. CẢNH GIỚI (localStorage riêng) ---------- */
function xxRealmIdx() {
  try {
    const v = parseInt(localStorage.getItem(XX_KEY), 10);
    return (v >= 0 && v < XX_REALMS.length) ? v : 0;
  } catch (e) { return 0; }
}
function xxRealm() { return XX_REALMS[xxRealmIdx()]; }
function xxRealmUp() {
  const i = xxRealmIdx();
  if (i >= XX_REALMS.length - 1) return null;
  try { localStorage.setItem(XX_KEY, String(i + 1)); } catch (e) {}
  return XX_REALMS[i + 1];
}
/* Ân tứ của Chưởng Môn chỉ tính MỘT lần cho mỗi cảnh giới. Nếu để cờ trong
   XX_ST thì mở bản đồ về Khu 1 rồi quay lại mất 4 giây là cày +35 EXP vô hạn. */
function xxBlessTaken() {
  try { return parseInt(localStorage.getItem(XX_KEY + '.b'), 10) || 0; } catch (e) { return 0; }
}
function xxBlessGrant() {
  try { localStorage.setItem(XX_KEY + '.b', String(xxRealmIdx() + 1)); } catch (e) {}
}

/* ---------- 11. TICK ---------- */
function xxFoxTick(dt) {
  const k = Math.min(3, dt * 60), f = XX_FOX;
  f.ph += dt;
  if (f.flee > 0) {
    f.flee = Math.max(0, f.flee - dt);
    f.x += f.dir * 3.6 * k;
    if (f.x < XX_X0 + 40) { f.x = XX_X0 + 40; f.dir = 1; }
    if (f.x > XX_X1 - 40) { f.x = XX_X1 - 40; f.dir = -1; }
    if (Math.random() < dt * 16) xxPetal(f.x, f.y - 20 - Math.random() * 30);
    if (f.flee === 0) f.spd = 1.15;
    return;
  }
  f.x += f.dir * f.spd * k;
  if (f.x <= f.lo) { f.x = f.lo; f.dir = 1; }
  if (f.x >= f.hi) { f.x = f.hi; f.dir = -1; }
}
function xxQiTick(dt) {
  const cam = window._camX || 0;
  /* linh khí tụ khắp đại lộ: mặt sân luôn có đốm bay lên. V62 giảm mật độ
     16→8/giây vì sân đã hạ chói nên cần thưa hạt hơn cho nền không bị hạt. */
  if (Math.random() < dt * 8)
    xxQi(cam + Math.random() * XX_VIEW_W, XX_FEET_BOT + 4 - Math.random() * 30);
  /* hoa đào rơi trước mắt người chơi dày hơn nền */
  if (Math.random() < dt * 9) xxPetal(cam + Math.random() * XX_VIEW_W, -12);
}
function xxAuraTick(dt) {
  if (XX_ST.bless > 0) XX_ST.bless = Math.max(0, XX_ST.bless - dt);
  if (XX_ST.aura > 0) {
    XX_ST.aura = Math.max(0, XX_ST.aura - dt / 14);
    if (Math.random() < dt * 10) {
      const wx = xxWx();
      if (Math.random() < .5) xxQi(wx + (Math.random() - .5) * 26, S.p.y + 30);
      else xxPetal(wx + (Math.random() - .5) * 34, S.p.y + 4);
    }
  }
}
/* Tư thế ngự kiếm/bái kiến tự kết thúc sau XX_BOW_MS — không cần bấm thêm. */
function xxBowTick(now) {
  if (XX_ST.st !== 'bow') return;
  if (now - XX_ST.t0 >= XX_BOW_MS) xxBowEnd();
}

/* ---------- 12. TƯƠNG TÁC ---------- */
/* Click/ chạm vào Tiểu Linh Hồ: nó giật mình nhảy đi, rơi lại linh đan. */
function xxStartle() {
  const f = XX_FOX;
  if (f.flee > 0) return;
  f.flee = 1.4;
  f.dir = (xxWx() > f.x) ? -1 : 1;
  for (let i = 0; i < 34; i++) xxPetal(f.x + (Math.random() - .5) * 46, f.y - 10 - Math.random() * 44);
  if (f.loot > 0) {
    f.loot--;
    const coin = 10 + ((Math.random() * 22) | 0), xp = 6 + ((Math.random() * 16) | 0);
    if (typeof addCoin === 'function') addCoin(coin);
    if (typeof addXP === 'function') addXP(xp);
    if (typeof sfxPlay === 'function') sfxPlay('coin', 1.4);
    if (typeof showBanner === 'function')
      showBanner('KHU 7 · TÔNG MÔN TU TIÊN', '🦊 Tiểu Linh Hồ tặng linh đan',
        '+' + coin + ' Coin · +' + xp + ' EXP — nó chạy nhanh hơn lúc nó đứng', 'green');
  } else if (typeof sfxPlay === 'function') sfxPlay('pop', .5);
}
function xxAudience() {
  XX_ST.st = 'bow'; XX_ST.t0 = performance.now();
  XX_ST.kx = S.p.x; XX_ST.ky = S.p.y; XX_ST.enterCd = XX_ENTER_CD;
  S.p.moving = false;
  if (typeof sfxPlay === 'function') sfxPlay('pop', .6);
  if (typeof chord === 'function') chord([196, 294, 392]);
}
function xxBowEnd() {
  if (XX_ST.st !== 'bow') return false;
  XX_ST.st = '';
  XX_ST.exitCd = XX_EXIT_CD;
  const line = XX_WISDOM[Math.floor(Math.random() * XX_WISDOM.length)];
  const first = xxBlessTaken() <= xxRealmIdx();
  XX_ST.aura = 1;
  if (first) {
    XX_ST.blessDone = 1; xxBlessGrant();
    XX_ST.bless = XX_BLESS_S;
    try { if (typeof addXP === 'function') addXP(35); } catch (e) {}
    try { if (typeof saveGame === 'function') saveGame(); } catch (e) {}
    if (typeof showBanner === 'function')
      showBanner('CHƯỞNG MÔN TIÊN ÔNG', '“' + line + '”',
        '🧙 Ân tứ: +35 EXP · 🍑 Linh Quả Ngự Kiếm — chạy nhanh hơn ' + XX_BLESS_S + ' giây', 'green');
  } else if (typeof showBanner === 'function') {
    showBanner('CHƯỞNG MÔN TIÊN ÔNG', '“' + line + '”',
      '🍑 Linh Quả đã ban — tốc độ ngự kiếm vẫn đang +' + Math.round(XX_ST.bless) + 's', 'green');
  }
  if (typeof syncHUD === 'function') { try { syncHUD(); } catch (e) {} }
  return true;
}

function xxPrompt() {
  const wx = xxWx(), wy = S.p.y + 18;
  const near = (o, dy0, dy1) => Math.abs(wx - o.x) < o.r && wy > o.y - dy0 && wy < o.y + dy1;
  const st = xxNearStation();
  if (st) { targetAct = { t: 'xx_st', n: st.n, txt: st.act }; return; }
  if (near(XX_MASTER, 112, 100)) {
    targetAct = { t: 'xx_master', txt: '[E] 🧙 BÁI KIẾN CHƯỞNG MÔN' }; return;
  }
  if (near(XX_PORTAL, 104, 92)) {
    targetAct = { t: 'xx_world', txt: '[E] 🏙 HẠ SƠN VỀ THÀNH PHỐ' }; return;
  }
  targetAct = null;
}

/* ---------- 13. VÀO / RA + CHUYỂN CẢNH 100% CANVAS ---------- */
/* Không một thẻ DOM nào: modal làm engine bỏ khung update và CSS .modal-open
   giấu mất nút cảm ứng đúng lúc người chơi cần nó (bài học Khu 5). */
function xxFade(cap, then) {
  if (XX_CUT) return;
  XX_CUT = { cap: cap, then: then, t0: performance.now(), fired: false };
}
function xxCutStep(now) {
  if (!XX_CUT) return;
  const p = Math.min(1, (now - XX_CUT.t0) / XX_FADE);
  if (!XX_CUT.fired && p >= .5) { XX_CUT.fired = true; try { XX_CUT.then(); } catch (e) {} }
  if (p >= 1) { XX_CUT = null; return; }
  try { if (typeof resetInput === 'function') resetInput(); } catch (e) {}
}
function xxCutDraw(now) {
  if (!XX_CUT) return;
  const p = Math.min(1, (now - XX_CUT.t0) / XX_FADE);
  const a = .5 - .5 * Math.cos(Math.PI * 2 * p);
  const W = cv.width, H = cv.height;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = 'rgba(3,20,18,' + a.toFixed(3) + ')';
  ctx.fillRect(0, 0, W, H);
  if (XX_CUT.cap && a > .5) {
    ctx.globalAlpha = Math.min(1, (a - .5) / .3);
    ctx.textAlign = 'center';
    ctx.font = 'italic 400 22px ' + (typeof IP_SERIF !== 'undefined' ? IP_SERIF : 'serif');
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,.9)';
    ctx.strokeText(XX_CUT.cap, W / 2, H / 2);
    ctx.fillStyle = '#d8fff0'; ctx.fillText(XX_CUT.cap, W / 2, H / 2);
    ctx.font = '400 13px ' + (typeof IP_SERIF !== 'undefined' ? IP_SERIF : 'serif');
    ctx.fillStyle = '#2dd4bf';
    ctx.fillText('☯      ☯', W / 2, H / 2 + 30);
    ctx.globalAlpha = 1; ctx.textAlign = 'left';
  }
  ctx.restore();
}

/* ---------- 13b. DỌN MÀN HÌNH TRONG KHU 7 ---------- */
const XX_HUD = ['quest-panel', 'dock-tr', 'minimap-box'];
function xxHud(hide) {
  for (let i = 0; i < XX_HUD.length; i++) {
    const el = document.getElementById(XX_HUD[i]);
    if (!el) continue;
    if (hide) {
      if (el._xxDisp === undefined) el._xxDisp = el.style.display || '';
      if (el.style.display !== 'none') el.style.display = 'none';
    } else if (el._xxDisp !== undefined) {
      el.style.display = el._xxDisp;
      el._xxDisp = undefined;
    }
  }
  XX_ST.hud = hide ? 1 : 0;
}
/* Đồng bộ THEO CẢNH mỗi frame — vào bằng cổng, F5 trong khu, hay ra bằng
   ✕/ESC/bản đồ đều tự ẩn tự hiện, không cần sửa file nào khác. */
function xxHudSync() {
  const inXx = S.scene === 'XIANXIA';
  if (inXx || XX_ST.hud) xxHud(inXx);
}
/* hell.js cũng bọc showToast/vsLogicalW theo cùng khuôn và canh cờ trên CHÍNH
   hàm đang treo ở tên đó. Nếu hàm mới chỉ mang cờ của mình thì lần gọi sau của
   hell thấy "chưa Hooked" rồi bọc lại, hai bên cứ thế lồng nhau đến tràn
   stack (RangeError, triệu chứng là tab treo vì try/catch nuốt nó mỗi frame).
   Vì vậy hàm bọc phải copies cờ của hàm nó vừa bọc vào. */
function xxHookToast() {
  try {
    if (typeof showToast !== 'function' || showToast.xxHooked) return;
    const old = showToast;
    showToast = function (m) {
      if (S.scene === 'XIANXIA' && /Chạy nhanh|Đi bộ/.test(String(m == null ? '' : m))) return;
      return old.apply(this, arguments);
    };
    showToast.xxHooked = 1; showToast.hlHooked = old.hlHooked;
  } catch (e) {}
}

function xxEnter() {
  S.scene = 'XIANXIA';
  window._camX = 0;
  S.p.x = XX_SPAWN.x - 10; S.p.y = XX_SPAWN.y - 30;
  S.p.moving = false;
  XX_ST.st = ''; XX_ST.aura = 0; XX_ST.exitCd = 0; XX_ST.enterCd = XX_ENTER_CD;
  XX_ST.t0scene = performance.now();
  XX_ST.blessDone = 0;
  XX_FX.length = 0; xxSeed(46);
  XX_FOX.flee = 0; XX_FOX.loot = 3; XX_FOX.x = 1150; XX_FOX.dir = 1;
  /* bunnies.js tự dựng bầy cho MỌI cảnh (chỉ Khu 6 bị chặn cứng trong
     spawnBunnies) và bunBand() khép đại lộ ở x=934 — thỏ thường vừa lệch bối
     cảnh tiên hiệp vừa bò kẹt nửa trái bản đồ 2500px. Cho bầy Khu 7 tồn tại
     nhưng RỖNG thì bunnyHerd() thấy mảng có sẵn nên không sinh lại. */
  try { if (typeof BUN !== 'undefined' && BUN.herd) BUN.herd.XIANXIA = []; } catch (e) {}
  xxSyncView();
  setZone('7. TÔNG MÔN', 'Tông Môn Tu Tiên IT');
  if (typeof sfxPlay === 'function') { sfxPlay('pop'); sfxPlay('coin', 1.4); }
  if (typeof chord === 'function') chord([262, 392, 523]);
  if (typeof showBanner === 'function')
    showBanner('KHU 7 · TÔNG MÔN TU TIÊN', '☯️ Hóa Thân ' + (playerGender === 'female' ? 'Tiên Nữ' : 'Kiếm Tu'),
      'Đại lộ mây 2500px · Luyện Đan · Độ Kiếp thăng cảnh giới (' + xxRealm() + ') · Bái kiến Chưởng Môn', 'green');
  try { if (typeof saveGame === 'function') saveGame(); } catch (e) {}
}
/* HẠ SƠN Xuống PHỐ NGOÀI (V63 — cổng không còn ở Khu 1). Sao y hệt hlStreet():
   world 2880, khung nhìn vsLogicalW() → camera CANH GIỮA cổng, S.p.x là HỆ MÀN
   HÌNH nên phải trừ cam. Chân người đáp tại XX_GATE.y + 30 (ngay TRƯỚC bậc cổng
   28px) — trong tầm [E] nhưng ngoài lõi 40px, và exitCd 0.4s chặn cú bấm [E]
   còn dính tay từ Khu 7 nhảy ngược lại cổng. */
function xxStreet() {
  S.scene = 'STREET';
  const vw = xxBackW(), camMax = Math.max(0, 2880 - vw);
  const cam = Math.min(camMax, Math.max(0, XX_GATE.x - Math.round(vw / 2)));
  window._camX = cam;
  S.p.x = XX_GATE.x + 34 - 10 - cam;
  S.p.y = XX_GATE.y - 2;
  S.p.moving = false;
  XX_ST.st = ''; XX_ST.aura = 0; XX_FX.length = 0; XX_ST.exitCd = XX_EXIT_CD;
  setZone('5. PHỐ NGOÀI', 'Phố Cài Win Dạo');
  if (typeof sfxPlay === 'function') sfxPlay('pop', .8);
  if (typeof beep === 'function') beep(320);
  try { if (typeof saveGame === 'function') saveGame(); } catch (e) {}
}
function xxLeave() {
  if (XX_CUT || S.scene !== 'XIANXIA') return;
  if (typeof openModalEl === 'function' && openModalEl()) return;
  xxFade('🏙 ĐANG HẠ SƠN VỀ PHỐ NGOÀI', xxStreet);
}

/* MỔ KHOÁ TƯ THẾ — một đường ra duy nhất cho mọi cách bấm. */
function xxRelease() {
  if (XX_CUT || !XX_ST.st || XX_ST.enterCd > 0) return false;
  if (typeof openModalEl === 'function' && openModalEl()) return false;
  if (XX_ST.st === 'bow') return xxBowEnd();
  XX_ST.st = ''; XX_ST.exitCd = XX_EXIT_CD;
  return true;
}

/* ---------- 14. ✕ RỜI KHU 7 + 🗺️ (chỉ vẽ canvas) ---------- */
/* Nút ngồi GÓC TRÊN PHẢI, ngay dưới khung Minimap: #minimap-box đã bị xxHud ẩn
   nên chỗ đó là vùng trống thật — không minimap/🗺️/sách nào đè lên. */
const XX_EXIT_TXT = '✕ Rời Tông Môn';
function xxExitBox() {
  const r = cv.getBoundingClientRect();
  const k = Math.max(.35, Math.min(6, (r && r.width) ? cv.width / r.width : 1));
  const fs = Math.round(13 * k), h = Math.round(32 * k);
  let tw = 112 * k;
  try {
    ctx.save();
    ctx.font = '700 ' + fs + 'px ' + (typeof IZF !== 'undefined' ? IZF : 'sans-serif');
    tw = ctx.measureText(XX_EXIT_TXT).width;
    ctx.restore();
  } catch (e) {}
  const w = Math.round(tw + 30 * k);
  let y = Math.round(10 * k);
  /* Banner khẩn cấp (#emg-hud) nằm ngay dải trên lệch phải — tụt nút xuống còn
     hơn đè lên nhau, đè là mất luôn đường RA Khu 7. */
  try {
    const e = document.getElementById('emg-hud');
    const q = e && e.getBoundingClientRect();
    if (q && q.width && q.height && getComputedStyle(e).display !== 'none') {
      const bl = q.left - r.left, br = q.right - r.left, bt = q.top - r.top, bb = q.bottom - r.top;
      const pl = (cv.width - w - 10 * k) / k, pr = (cv.width - 10 * k) / k;
      if (br > pl && bl < pr && bb > 10 && bt < 10 + h / k) y = Math.round((bb + 6) * k);
    }
  } catch (err) {}
  return { x: Math.round(cv.width - w - 10 * k), y: y, w: w, h: h, k: k, fs: fs };
}
function xxBtnBox(g, fill, rim) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = .88;
  if (typeof izb === 'function') izb(g.x, g.y, g.w, g.h, g.h * .45, fill);
  else { ctx.fillStyle = fill; ctx.fillRect(g.x, g.y, g.w, g.h); }
  ctx.strokeStyle = rim; ctx.lineWidth = Math.max(1, g.k);
  if (typeof rr === 'function') { rr(ctx, g.x, g.y, g.w, g.h, g.h * .45); ctx.stroke(); }
  else ctx.strokeRect(g.x, g.y, g.w, g.h);
  ctx.restore();
}
function xxExitDraw() {
  if (S.scene !== 'XIANXIA' || XX_CUT) return;
  const b = xxExitBox();
  xxBtnBox(b, 'rgba(4,26,22,.86)', 'rgba(45,212,191,.62)');
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = 'rgba(230,255,246,.97)';
  ctx.font = '700 ' + b.fs + 'px ' + (typeof IZF !== 'undefined' ? IZF : 'sans-serif');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(XX_EXIT_TXT, b.x + b.w / 2, b.y + b.h / 2 + b.h * .02);
  ctx.restore();
}
function xxMapBox() {
  const b = xxExitBox();
  return { x: b.x - b.h - 8 * b.k, y: b.y, w: b.h, h: b.h, k: b.k, fs: Math.round(b.h * .46) };
}
function xxMapDraw() {
  if (S.scene !== 'XIANXIA' || XX_CUT) return;
  const b = xxMapBox();
  xxBtnBox(b, 'rgba(4,26,22,.86)', 'rgba(45,212,191,.62)');
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = .95;
  ctx.fillStyle = 'rgba(230,255,246,.97)';
  ctx.font = '700 ' + b.fs + 'px ' + (typeof IZF !== 'undefined' ? IZF : 'sans-serif');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('🗺️', b.x + b.w / 2, b.y + b.h / 2 + b.h * .02);
  ctx.restore();
}

/* ---------- 15. BADGE CẢNH GIỚI + THANH CUỘN ---------- */
/* Badge "☯️ Cảnh giới: Kim Đan" áp sát mép TRÁI nút 🗺️, vẽ bằng đúng hệ pixel
   backing + hệ số k → tự đổi cỡ theo mọi khung, không thẻ HUD nào che được.
   Đây là chỗ HUD hiển thị cảnh giới yêu cầu. */
function xxRealmBadge(g) {
  const txt = '☯️ ' + xxRealm();
  const mb = xxMapBox(), k = mb.k;
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.font = '700 ' + Math.round(13 * k) + 'px ' + (typeof IZF !== 'undefined' ? IZF : 'sans-serif');
  const w = Math.round(g.measureText(txt).width + 26 * k), h = mb.h;
  const x = Math.max(Math.round(4 * k), Math.round(mb.x - 8 * k - w)), y = mb.y;
  g.globalAlpha = .92;
  xxBtnBox({ x: x, y: y, w: w, h: h, k: k }, 'rgba(4,26,22,.86)', 'rgba(245,158,11,.7)');
  g.globalAlpha = .92;
  g.fillStyle = '#fde9c8';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(txt, x + w / 2, y + h / 2 + h * .02);
  if (XX_ST.bless > 0) {
    g.font = '700 ' + Math.round(11 * k) + 'px ' + (typeof IZF !== 'undefined' ? IZF : 'sans-serif');
    g.fillStyle = '#6ee7b7';
    g.fillText('🍑 +' + Math.ceil(XX_ST.bless) + 's', x + w / 2, y + h + Math.round(11 * k));
  }
  g.restore();
}
function xxCamBar(g, cam) {
  const w = 168, h = 5, x = Math.round((XX_VIEW_W - w) / 2), y = XX_VIEW_H - 18;
  g.save();
  g.fillStyle = 'rgba(6,24,22,.55)';
  if (typeof rr === 'function') rr(g, x, y, w, h, 2.5); else g.fillRect(x, y, w, h);
  g.fill();
  const p = XX_CAM_MAX > 0 ? Math.max(0, Math.min(1, cam / XX_CAM_MAX)) : 1;
  g.fillStyle = 'rgba(45,212,191,.85)';
  g.fillRect(x, y, Math.max(3, w * p), h);
  g.restore();
}

/* ---------- 16. FRAME CẢNH ---------- */
function xxScene() {
  const t = Date.now() / 1000;
  const prom = xxProm(), lay = xxLayers();
  const cam = Math.max(0, Math.min(XX_CAM_MAX, Math.round(window._camX || 0)));
  const px = S.p.x + cam;                          // nhân vật ở KHÔNG GIAN THẾ GIỚI
  const pfy = S.p.y + 30;                          // ĐIỂM CHÂN

  ctx.fillStyle = '#08161a'; ctx.fillRect(0, 0, XX_VIEW_W, XX_VIEW_H);
  /* Nền đã dựng 3201px → chỉ MỘT drawImage theo ô nguồn. */
  ctx.drawImage(prom, cam, 0, XX_VIEW_W, XX_VIEW_H, 0, 0, XX_VIEW_W, XX_VIEW_H);
  /* V62: sân bạch ngọc trong ảnh nền trắng loá nên Kiếm Tu/Tiên Nữ bị chìm.
     Lớp lọc ngọc bích trầm phủ RIÊNG NỀN (vẽ trước hào quang + trạm + nhân
     vật) nên chữ nổi, bảng hiệu và HUD không bị xuống màu theo. */
  ctx.fillStyle = 'rgba(8,28,32,.22)';
  ctx.fillRect(0, 0, XX_VIEW_W, XX_VIEW_H);

  ctx.save(); ctx.translate(-cam, 0);
  const vis = x => x > cam - 300 && x < cam + XX_VIEW_W + 300;

  /* ===== lớp phát sáng: hào quang ngọc + kim ===== */
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (typeof hvGlow === 'function') {
    /* linh khí dưới chân Kiếm Tu: khu này lúc nào cũng "mộc" */
    hvGlow(ctx, px + 10, pfy - 8, 76, '94,234,212', .1 + .03 * Math.sin(t * 2.2));
    if (vis(XX_STATIONS[0].x)) {
      hvGlow(ctx, XX_STATIONS[0].x, XX_STATIONS[0].y - 70, 100, '245,158,11', .24 + .07 * Math.sin(t * 2.7));
      hvGlow(ctx, XX_STATIONS[0].x, XX_STATIONS[0].y + 4, 74, '255,196,86', .14 + .05 * Math.sin(t * 1.9));
    }
    if (vis(XX_STATIONS[1].x)) {
      hvGlow(ctx, XX_STATIONS[1].x, XX_STATIONS[1].y - 76, 112, '56,189,248', .22 + .08 * Math.sin(t * 3.4));
      hvGlow(ctx, XX_STATIONS[1].x, XX_STATIONS[1].y + 4, 80, '125,211,252', .13 + .05 * Math.sin(t * 2.2));
    }
    if (vis(XX_MASTER.x)) {
      hvGlow(ctx, XX_MASTER.x, XX_MASTER.y - 74, 150, '245,158,11', .15 + .04 * Math.sin(t * 1.1));
      hvGlow(ctx, XX_MASTER.x, XX_MASTER.y + 4, 92, '110,231,183', .11 + .04 * Math.sin(t * 2.4));
    }
    if (vis(XX_PORTAL.x)) hvGlow(ctx, XX_PORTAL.x, XX_PORTAL.y - 44, 90, '150,240,225', .12 + .04 * Math.sin(t * 2.2));
    if (vis(XX_FOX.x)) hvGlow(ctx, XX_FOX.x, XX_FOX.y - 26, 70, '255,183,208', .16 + .06 * Math.sin(t * 3.1));
    if (XX_ST.aura > .02) {
      hvGlow(ctx, px + 10, pfy - 34, 96, '110,231,183', .1 + .5 * XX_ST.aura);
      hvGlow(ctx, px + 10, pfy - 66, 62, '255,226,120', .06 + .3 * XX_ST.aura);
    }
  }
  ctx.restore();

  /* ===== depth sort theo ĐIỂM CHÂN ===== */
  const list = [];
  if (vis(XX_PORTAL.x)) list.push({ k: XX_PORTAL.pk, f: () => xxPortalDraw(ctx, XX_PORTAL.x, XX_PORTAL.y, t) });
  xxStList(list, vis, t);
  if (vis(XX_FOX.x)) list.push({ k: XX_FOX.y, f: () => {
    const fy = XX_FOX.y + Math.round(Math.abs(Math.sin(XX_FOX.ph * 6)) * (XX_FOX.flee > 0 ? 6 : 3));
    if (!xxNpc(XX_CELL.fox, XX_FOX.x, fy, 92, XX_FOX.dir < 0, 1))
      xxGateArt(ctx, XX_FOX.x, fy, t, 70, '');
    if (XX_FOX.flee > 0) {
      ctx.save();
      ctx.font = '700 12px ' + (typeof IZF !== 'undefined' ? IZF : 'sans-serif');
      ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,240,246,.95)';
      ctx.fillText('💨', XX_FOX.x, fy - 96);
      ctx.restore();
    } else if (typeof hvCap === 'function') {
      hvCap(ctx, XX_FOX.x, fy - 96 - 16, '🦊 Tiểu Linh Hồ Tuần Sơn — chạm để xin đan',
        { font: 'italic 700 11px ', h: 20, r: 10, pad: 12, bg: 'rgba(10,34,30,.9)',
          rim: 'rgba(255,183,208,.8)', lw: 1.4, fg: '#ffe1ec', blur: 10, olw: 1.2 });
    }
  } });
  if (vis(XX_MASTER.x)) list.push({ k: XX_MASTER.pk, f: () => {
    const MH = XX_MASTER.h;
    /* bệ mây dưới chân Chưởng Môn */
    ctx.save();
    ctx.fillStyle = 'rgba(236,255,246,.5)';
    ctx.beginPath(); ctx.ellipse(XX_MASTER.x, XX_MASTER.y + 6, 74, 15, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = 'rgba(160,220,200,.35)';
    ctx.beginPath(); ctx.ellipse(XX_MASTER.x - 40, XX_MASTER.y + 12, 40, 11, 0, 0, 6.2832); ctx.fill();
    ctx.beginPath(); ctx.ellipse(XX_MASTER.x + 44, XX_MASTER.y + 12, 44, 12, 0, 0, 6.2832); ctx.fill();
    ctx.restore();
    if (!xxNpc(XX_CELL.master, XX_MASTER.x, XX_MASTER.y + 2, MH, false, 1))
      xxGateArt(ctx, XX_MASTER.x, XX_MASTER.y, t, 90, '');
    if (typeof hvCap === 'function')
      hvCap(ctx, XX_MASTER.x, XX_MASTER.y + 2 - MH - 30, '🧙 Chưởng Môn Tiên Ông',
        { font: 'bold 13px ', h: 26, r: 9, pad: 20, bg: 'rgba(6,32,26,.95)',
          rim: 'rgba(245,158,11,.9)', lw: 1.8, fg: '#fde9c8', blur: 14, olw: 1.3 });
  } });
  /* Sóng linh khí dưới chân khi chạy + nhân vật */
  list.push({ k: pfy, f: () => drawSprite(px, S.p.y, 'p') });
  list.sort((a, b) => a.k - b.k);
  for (let i = 0; i < list.length; i++) { try { list[i].f(); } catch (e) {} }

  /* Cánh đào rơi ở LỚP TRÊN cùng (một nửa gần máy quay) cho có chiều sâu */
  xxFxDraw(ctx);
  if (XX_ST.aura > .02) {
    const k = xxScale(pfy) * XX_P_SCALE, a = XX_ST.aura;
    ctx.save();
    ctx.strokeStyle = 'rgba(110,231,183,' + (.2 + .5 * a).toFixed(3) + ')';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(px + 10, pfy + 2, 30 * k, 9 * k, 0, 0, 6.2832); ctx.stroke();
    ctx.strokeStyle = 'rgba(245,158,11,' + (.14 + .4 * a).toFixed(3) + ')';
    ctx.beginPath(); ctx.ellipse(px + 10, pfy + 2, 40 * k, 12 * k, 0, 0, 6.2832); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();                                  /* ===== hết thế giới ===== */

  ctx.globalAlpha = .8; ctx.drawImage(lay, 0, 0); ctx.globalAlpha = 1;

  /* Tiêu đề khu: 3 giây đầu rồi mờ dần 0.9s, hết là KHÔNG vẽ nữa. */
  if (typeof hvCap === 'function') {
    const age = (performance.now() - (XX_ST.t0scene || performance.now())) / 1000;
    const ta = age <= XX_TITLE_HOLD ? 1 : Math.max(0, 1 - (age - XX_TITLE_HOLD) / XX_TITLE_FADE);
    if (ta > .01) {
      const hb = xxMapBox();
      ctx.save(); ctx.globalAlpha = ta;
      hvCap(ctx, XX_VIEW_W / 2, hb.y + hb.h + Math.round(13 * hb.k),
        '☯️ KHU 7 · TÔNG MÔN TU TIÊN IT',
        { font: 'bold 13px ', h: 24, r: 12, blur: 16, olw: 4 });
      ctx.restore();
    }
  }
  if (targetAct && typeof hvLabel === 'function') hvLabel(targetAct.txt || '');
  else if (targetAct) {
    ctx.save();
    ctx.font = 'bold 10px monospace';
    ctx.fillStyle = 'rgba(250,204,21,.95)';
    ctx.fillRect(S.p.x + 10 - 60, S.p.y - 36, 120, 20);
    ctx.fillStyle = '#0f172a'; ctx.textAlign = 'center';
    ctx.fillText(targetAct.txt || '', S.p.x + 10, S.p.y - 22);
    ctx.restore();
  }
  xxCamBar(ctx, cam);
  xxRealmBadge(ctx);
}

/* ---------- 17. UPDATE ---------- */
function xxUpdate(dt, now) {
  if (XX_ST.exitCd > 0) XX_ST.exitCd = Math.max(0, XX_ST.exitCd - dt);
  if (XX_ST.enterCd > 0) XX_ST.enterCd = Math.max(0, XX_ST.enterCd - dt);
  if (S.scene !== 'XIANXIA' && XX_ST.st) { XX_ST.st = ''; XX_ST.aura = 0; }
  /* Hạt mang toạ độ THẾ GIỚI của Khu 7 → sang cảnh khác là phải xoá sạch. */
  if (S.scene !== 'XIANXIA' && XX_FX.length) XX_FX.length = 0;
  xxSyncView();
  xxHookToast();
  xxHudSync();
  xxBgmStep();
  if (S.scene === 'XIANXIA') {
    xxFoxTick(dt); xxQiTick(dt); xxAuraTick(dt); xxBowTick(now);
    xxFxStep(dt);
    const cam = window._camX || 0;
    /* đi thì để lại sóng linh khí dưới chân, đứng thì thi thoảng một đốm */
    if (S.p.moving) {
      if (Math.random() < .5) xxTrail(cam + S.p.x + 10 + (Math.random() - .5) * 14, S.p.y + 29);
      if (Math.random() < .3) xxPetal(cam + S.p.x + (Math.random() - .5) * 26, S.p.y - 6);
    } else if (Math.random() < .07) xxQi(cam + S.p.x + 10, S.p.y + 28);
  }
  if (XX_CUT) return;

  if (S.scene === 'XIANXIA') {
    if (XX_ST.st) {
      if (xxJoyDrag() && !(typeof openModalEl === 'function' && openModalEl())) xxRelease();
      if (XX_ST.st) { S.p.x = XX_ST.kx; S.p.y = XX_ST.ky; S.p.moving = false; }
    } else xxCamStep();
    /* 0.4s vừa đứng dậy: đừng gợi ý trạm, kẻo cú bấm thoát rơi lại vào tư thế. */
    if (XX_ST.st || XX_ST.exitCd > 0 || (typeof openModalEl === 'function' && openModalEl())) { targetAct = null; return; }
    xxPrompt();
    return;
  }
  /* CỔNG PHI THĂNG ở PHỐ NGOÀI — S.p.x là hệ MÀN HÌNH (edge-scroll trừ dần vào
     nó) nên khoảng cách tới cổng PHẢI cộng window._camX lại thành hệ THẾ GIỚI.
     exitCd: 0.4s vừa hạ sơn xuống thì chưa gợi ý cổng, kẻo cú [E] rời Khu 7 còn
     dính tay bật ngược lại vào cửa. */
  if (S.scene !== 'STREET' || XX_ST.exitCd > 0) return;
  if (typeof anyCtlModalOpen === 'function' && anyCtlModalOpen()) return;
  const dg = Math.hypot(xxWx() - XX_GATE.x, S.p.y + 30 - XX_GATE.y);
  if (dg < XX_GATE_CORE || (!targetAct && dg < XX_GATE.r))
    targetAct = { t: 'to_xianxia', txt: '[E] ☯️ PHI THĂNG TÔNG MÔN TU TIÊN' };
}

/* ============================================================
   18. MÓC NỐI (chỉ BỌC HÀM — không sửa engine/game/widescreen/camera-zoom)
   ============================================================ */
/* Tường của tông môn = hai đầu khúc đường + dải sân bạch ngọc. nx/ny engine đưa
   vào là ĐIỂM NEO hệ MÀN HÌNH nên phải cộng _camX. Biên va chạm RỘNG HƠN
   SCENE_WALK một chút: trùng biên là hàng kẹp bị tính "ngoài" → kẹt đứng. */
const _xxOldProp = propCollides;
propCollides = function (sc, nx, ny) {
  if (sc !== 'XIANXIA') return _xxOldProp(sc, nx, ny);
  const wx = nx + 10 + (window._camX || 0), wy = ny + 18;
  return !(wx > XX_X0 && wx < XX_X1 && wy > XX_FEET_TOP - 18 && wy < XX_FEET_BOT + 12);
};

/* Widescreen (js/widescreen.js) chỉ mở khung nhìn rộng cho vài cảnh quen. Thay
   vì sửa file đó, bọc vsLogicalW(): ở XIANXIA trả đúng bề rộng backing, mọi
   cảnh khác trả y hệt cũ. Bọc LAZILY vì widescreen.js nạp SAU file này. */
function xxHookLW() {
  try {
    if (typeof vsLogicalW !== 'function' || vsLogicalW.xxHooked) return;
    const old = vsLogicalW;
    vsLogicalW = function () {
      if (typeof S !== 'undefined' && S && S.scene === 'XIANXIA') return xxBackW();
      return old();
    };
    vsLogicalW.xxHooked = 1; vsLogicalW.hlHooked = old.hlHooked;
  } catch (e) {}
}
/* camera-zoom.js giữ danh sách map cuộn-hardcode (STREET/INPEACE/HELL). Cũng
   cùng bài bọc lazily: khai cho nó biết Khu 7 cuộn tới XX_CAM_MAX để phím kéo
   tự do + zoom nhìn xa chạy y hệt đại lộ Âm Phủ, không phải sửa file đó. */
function xxHookScroller() {
  try {
    if (typeof czScroller !== 'function' || czScroller.xxHooked) return;
    const old = czScroller;
    czScroller = function () {
      if (typeof S !== 'undefined' && S && S.scene === 'XIANXIA')
        return { max: Math.max(0, XX_CAM_MAX) };
      return old();
    };
    czScroller.xxHooked = 1;
  } catch (e) {}
}

/* Hai việc MỘT wrapper:
   • STREET → vẽ Cổng Sơn Môn QUANH nhân vật theo chiều sâu: so Đáy vòm cổng với
     ĐIỂM CHÂN của người (y+30) rồi mới vẽ người, ai gần mép dưới hơn kẻ sau.
     Chỉ bắt r==='p' — drawStreet gọi drawSprite ~12 lần/frame cho nhà, xe, bụi
     mà cổng chỉ cần đúng một chỗ neo. Nằm trong translate(-camX) nên toạ độ cổng
     dùng hệ THẾ GIỚI, không trừ cam.
   • XIANXIA→ Kiếm Tu vẽ to 1.25x (cân với trạm 116px và Chưởng Môn 132px). Co
     quanh ĐIỂM CHÂN (x+10, y+30) nên bóng tiếp xúc + bụi chân vfx.js co cùng. */
const _xxOldSpr = drawSprite;
drawSprite = function (x, y, r) {
  if (S.scene === 'STREET') {
    if (r !== 'p' || !xxGateOnScreen()) return _xxOldSpr.apply(this, arguments);
    const near = XX_GATE.y + 2 > y + 30;            // cổng gần người xem hơn
    if (!near) { try { xxGateStreet(ctx, Date.now() / 1000); } catch (e) {} }
    _xxOldSpr.apply(this, arguments);
    if (near) { try { xxGateStreet(ctx, Date.now() / 1000); } catch (e) {} }
    return;
  }
  if (S.scene !== 'XIANXIA' || r !== 'p') return _xxOldSpr.apply(this, arguments);
  const cx = x + 10, fy = y + 30;
  ctx.save();
  ctx.translate(cx, fy); ctx.scale(XX_P_SCALE, XX_P_SCALE); ctx.translate(-cx, -fy);
  try { _xxOldSpr(x, y, r); } finally { ctx.restore(); }
};

const _xxOldUpd = update;
update = function () {
  const now = performance.now();
  try { xxCutStep(now); } catch (e) {}
  _xxOldUpd.apply(this, arguments);
  const dt = Math.min(.05, (now - (XX_ST.last || now)) / 1000);
  XX_ST.last = now;
  try { xxUpdate(dt, now); } catch (e) {}
};

const _xxOldRnd = render;
render = function () {
  _xxOldRnd();
  if (S.scene === 'XIANXIA') { try { xxScene(); } catch (e) {} }
  try { xxGateLabel(); } catch (e) {}
  try { xxExitDraw(); } catch (e) {}
  try { xxMapDraw(); } catch (e) {}
  try { xxCutDraw(performance.now()); } catch (e) {}
};

const _xxOldAct = doAction;
doAction = function () {
  if (XX_CUT) return;
  if (S.scene === 'XIANXIA') {
    /* Đang mở hộp ải thì [E]/nút Tương tác là nút hành động CỦA HỘP. */
    if (XXM) { xxMgPulse(); return; }
    if (XX_ST.st) { xxRelease(); return; }
    if (!targetAct) return;
    if (targetAct.t === 'xx_master') { xxAudience(); return; }
    if (targetAct.t === 'xx_st') { xxOpenStation(XX_STATIONS[targetAct.n - 1]); return; }
    if (targetAct.t === 'xx_world') { xxFade('🏙 ĐANG HẠ SƠN VỀ PHỐ NGOÀI', xxStreet); return; }
    return;
  }
  if (targetAct && targetAct.t === 'to_xianxia') {
    xxFade('☯️ ĐANG MỞ CỔNG PHI THĂNG', xxEnter); return;
  }
  _xxOldAct.apply(this, arguments);
};

/* Chạm: (1) ✕ rời Khu 7, (2) 🗺️ bản đồ, (3) Tiểu Linh Hồ — mọi hit test dùng
   pixel BACKING rồi tự chia kx nên đúng cả khi sx ≠ sy (màn ngang 844×390). */
if (typeof cv !== 'undefined' && cv) cv.addEventListener('pointerdown', function (e) {
  try {
    if (XX_CUT || S.scene !== 'XIANXIA') return;
    const r = cv.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const bx = (e.clientX - r.left) * cv.width / r.width;
    const by = (e.clientY - r.top) * cv.height / r.height;
    const b = xxExitBox();
    if (bx >= b.x && bx <= b.x + b.w && by >= b.y && by <= b.y + b.h) { xxLeave(); return; }
    if (typeof openModalEl === 'function' && openModalEl()) return;
    if (e.button != null && e.button !== 0) return;
    const mb = xxMapBox(), pad = 6 * mb.k;
    if (bx >= mb.x - pad && bx <= mb.x + mb.w && by >= mb.y - pad && by <= mb.y + mb.h + pad) {
      if (XX_ST.st) xxRelease();
      if (typeof openWorldMap === 'function') openWorldMap();
      return;
    }
    const k = xxKx(), cam = window._camX || 0;
    const wx = bx / k + cam, wy = by / k;
    if (Math.abs(wx - XX_FOX.x) < 44 && wy > XX_FOX.y - 104 && wy < XX_FOX.y + 14) xxStartle();
  } catch (err) {}
});

/* Phím: Esc rời Khu 7; WASD/mũi tên/Space/Esc mở khoá tư thế ngay frame đó. */
const XX_STAND_KEYS = /^(Key[WASD]|Arrow(Up|Down|Left|Right)|Space|Escape)$/;
window.addEventListener('keydown', function (e) {
  try {
    if (e.repeat) return;
    if (S.scene !== 'XIANXIA' || XX_CUT) return;
    if (XX_ST.st) {
      if (XX_STAND_KEYS.test(e.code)) xxRelease();
      return;
    }
    if (e.code !== 'Escape') return;
    if (typeof openModalEl === 'function' && openModalEl()) return;
    const dm = document.getElementById('dev-menu');
    if (dm && getComputedStyle(dm).display !== 'none') return;
    xxLeave();
  } catch (err) {}
}, true);

window.addEventListener('resize', function () { try { xxSyncView(); } catch (e) {} });
window.addEventListener('orientationchange', function () { setTimeout(xxSyncView, 220); });
if (window.visualViewport && window.visualViewport.addEventListener)
  window.visualViewport.addEventListener('resize', function () { try { xxSyncView(); } catch (e) {} });

/* 🍑 Linh Quả Ngự Kiếm: buff của Chưởng Môn cộng 30% tốc độ đúng trong Khu 7.
   engine.js đọc cafeSpd() mỗi frame qua guard typeof nên bọc lại là ăn ngay. */
const _xxOldCafe = cafeSpd;
cafeSpd = function () {
  const v = _xxOldCafe.apply(this, arguments);
  if (S.scene === 'XIANXIA' && XX_ST.bless > 0) return v * 1.3;
  return v;
};

/* Cho các lớp sau và cho test. */
window.XIANXIA = {
  mapW: () => XX_MAP_W, viewW: () => XX_VIEW_W, camMax: () => XX_CAM_MAX,
  tileW: () => XX_TW, promW: () => XX_PROM_W, feet: [XX_FEET_TOP, XX_FEET_BOT],
  gate: XX_GATE, portal: XX_PORTAL, master: XX_MASTER, fox: XX_FOX,
  stations: XX_STATIONS, st: XX_ST, cut: () => XX_CUT, fx: XX_FX,
  enter: xxEnter, street: xxStreet, setView: xxSetView, prompt: xxPrompt,
  release: xxRelease, startle: xxStartle, audience: xxAudience, bowEnd: xxBowEnd,
  wx: xxWx, hudSync: xxHudSync, exitBox: xxExitBox, mapBox: xxMapBox,
  realm: xxRealm, realms: XX_REALMS, realmIdx: xxRealmIdx, realmUp: xxRealmUp,
  openStation: xxOpenStation, mg: () => XXM, mgGames: null, MG_W: 720, mgOpen: null,
  bgm: null, bgmLevel: null, bgmUrl: null
};

/* ============================================================
   19. NHẠC NỀN TIÊN HIỆP (assets/sfx/xianxia_bgm.mp3)
   ------------------------------------------------------------
   Khu 7 borrow nguyên khuôn hell.js §17:
   * Dùng lại AudioContext CHUNG của engine → nút 🔊 tắt được cả nhạc tu tiên.
   * fetch + decodeAudioData THỬ ĐÚNG MỘT LẦN mỗi phiên; thiếu file chỉ
     console.warn một dòng, game chạy bình thường.
   * loop vô tận, fade-in 0.75s, duck còn 16% khi mở hộp, DỪNG HẲN khi rời cảnh
     vì xxBgmStep canh THEO S.scene (bốn lối ra: cổng [E], ✕, ESC, bản đồ).
   * Nhạc thành phố im hẳn: bọc sfxBgmDuck. js/weather-noel.js (nạp SAU, đứng
     ngoài cùng) nhường quyền chọn nhạc cho Khu 7 nên tại một thời điểm luôn chỉ
     có ĐÚNG MỘT nguồn phát.
   ============================================================ */
const XX_BGM_URL = 'assets/sfx/xianxia_bgm.mp3';
const XX_VOL = .5;
const XX_VOL_DUCK = .16;
const XX_AUDIO = { tried: false, buf: null, src: null, gain: null, want: -1, on: false };

function xxCtx() {
  try { if (typeof sfxCtx === 'function') return sfxCtx(); } catch (e) {}
  try { if (typeof getAC === 'function') return getAC(); } catch (e) {}
  return null;
}
function xxBgmLoad() {
  if (XX_AUDIO.tried) return;
  XX_AUDIO.tried = true;
  if (!window.fetch) return;
  const a = xxCtx();
  if (!a) { console.warn('[xianxia] trình duyệt không có Web Audio — Khu 7 im lặng.'); return; }
  try {
    fetch(XX_BGM_URL).then(r => {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.arrayBuffer();
    }).then(b => a.decodeAudioData(b)).then(buf => {
      XX_AUDIO.buf = buf;
      if (S.scene === 'XIANXIA') xxBgmStart();
    }).catch(e => {
      console.warn('[xianxia] bỏ qua nhạc Tông Môn: ' + ((e && e.message) || e));
    });
  } catch (e) {
    console.warn('[xianxia] bỏ qua nhạc Tông Môn: ' + ((e && e.message) || e));
  }
}
function xxBgmStart() {
  const a = xxCtx();
  if (!a || !XX_AUDIO.buf || XX_AUDIO.src) return;
  try {
    const g = a.createGain(); g.gain.value = 0; g.connect(a.destination);
    const s = a.createBufferSource();
    s.buffer = XX_AUDIO.buf; s.loop = true; s.connect(g);
    s.start(a.currentTime);
    XX_AUDIO.src = s; XX_AUDIO.gain = g; XX_AUDIO.want = -1;
    g.gain.setTargetAtTime(xxBgmLevel(), a.currentTime, .75);
    XX_AUDIO.want = xxBgmLevel();
  } catch (e) { XX_AUDIO.src = null; XX_AUDIO.gain = null; }
}
/* Fade-out rồi mới stop(): cắt src ngay là đứt tiếng giữa chừng. */
function xxBgmStop() {
  const a = xxCtx(), s = XX_AUDIO.src, g = XX_AUDIO.gain;
  XX_AUDIO.src = null; XX_AUDIO.gain = null; XX_AUDIO.want = -1;
  if (!s) return;
  try {
    if (g && a) {
      g.gain.cancelScheduledValues(a.currentTime);
      g.gain.setValueAtTime(g.gain.value, a.currentTime);
      g.gain.setTargetAtTime(0, a.currentTime, .18);
    }
    setTimeout(() => { try { s.stop(); } catch (e) {} try { s.disconnect(); if (g) g.disconnect(); } catch (e) {} }, 700);
  } catch (e) { try { s.stop(); } catch (e2) {} }
}
function xxBgmLevel() {
  if (typeof sfxMuted === 'function' && sfxMuted()) return 0;
  if ((typeof openModalEl === 'function' && openModalEl()) || XX_ST.st === 'bow') return XX_VOL_DUCK;
  return XX_VOL;
}
function xxBgmSync() {
  const a = xxCtx();
  if (!a || !XX_AUDIO.gain || !XX_AUDIO.src) return;
  const want = xxBgmLevel();
  if (want === XX_AUDIO.want) return;
  XX_AUDIO.want = want;
  try { XX_AUDIO.gain.gain.setTargetAtTime(want, a.currentTime, want === XX_VOL ? .75 : .18); } catch (e) {}
}
function xxBgmStep() {
  try {
    const inXx = S.scene === 'XIANXIA';
    if (inXx !== XX_AUDIO.on) {
      XX_AUDIO.on = inXx;
      if (inXx) { xxBgmLoad(); xxBgmStart(); } else xxBgmStop();
    }
    if (inXx) xxBgmSync();
  } catch (e) {}
}
/* Nhạc thành phố IM HẲN trong Khu 7. SFX.duck là memo của sfx.js — ép về 0 thì
   lúc rời đi hàm gốc tính lại thấy khác nên tự mở nhạc phố lên. */
const _xxOldDuck = sfxBgmDuck;
sfxBgmDuck = function () {
  if (S.scene !== 'XIANXIA') { _xxOldDuck.apply(this, arguments); return; }
  try {
    if (typeof SFX !== 'undefined' && SFX.on && SFX.gain && SFX.duck !== 0) {
      SFX.duck = 0;
      SFX.gain.gain.setTargetAtTime(0, SFX.ctx.currentTime, SFX_BGM.tc);
    }
  } catch (e) {}
};
window.XIANXIA.bgm = XX_AUDIO;
window.XIANXIA.bgmLevel = xxBgmLevel;
window.XIANXIA.bgmUrl = XX_BGM_URL;

/* ============================================================
   20. HỘP MINIGAME TU TIÊN (#xx-mini) — khuôn y hệt hell.js §19
   ------------------------------------------------------------
   * Engine TẮT update() khi có modal mở, mà MGX.t nhảy theo đồng hồ thật → ải
     chạy bằng dt CỘNG DỒN tự đo trong wrapper mgFrame, clamp 0.05s.
   * Chuột, chạm và phím đi chung một cửa: ptr / key / pulse.
   * g.dead do chính ải gán; vòng tick chỉ phiên dịch nó thành thưởng.
   ============================================================ */
const XX_MG_W = 720, XX_MG_H = 340;
let XXM = null;                        // { st, mod, g, done, stars, last }

function xxMgVis() { return typeof mgVis === 'function' && mgVis('xx-mini'); }
function xxMgEl() {
  let m = document.getElementById('xx-mini');
  if (!m) {
    m = document.createElement('div');
    m.id = 'xx-mini'; m.className = 'modal';
    document.getElementById('app').appendChild(m);
  }
  return m;
}
/* cssText là chuỗi JS đơn, phẩy font có ngoặc kép vẫn an toàn (không phải
   thuộc tính HTML nên không bị cắt như bài học style="..."). */
function xxMgLayout() {
  const m = xxMgEl();
  m.style.cssText = 'display:flex;flex-direction:column;gap:8px;position:absolute;inset:14px 76px;' +
    'transform:none;animation:none;padding:14px 20px 12px;' +
    'background:linear-gradient(160deg,#052e28,#02141a);border:2px solid #2dd4bf;border-radius:18px;' +
    'color:#e8fff6;font:13px "Segoe UI",system-ui,sans-serif;z-index:120;box-shadow:0 20px 60px #000c';
  m.innerHTML =
    '<div id="xx-mini-hd" style="display:flex;justify-content:space-between;align-items:center"></div>' +
    '<div id="xx-mini-hint" style="font-size:12px;color:#99f6e4;min-height:16px"></div>' +
    '<div style="display:flex;justify-content:center;flex:1;align-items:center">' +
      '<canvas id="xx-mini-cv" style="width:760px;max-width:100%;display:block;border-radius:12px;background:#04201c;touch-action:none;cursor:crosshair"></canvas>' +
    '</div>' +
    '<div id="xx-mini-foot" style="display:flex;justify-content:center;align-items:center;gap:10px;min-height:38px"></div>';
  const c = document.getElementById('xx-mini-cv');
  const pos = ev => mgPoint(c, ev, XX_MG_W, XX_MG_H);
  c.addEventListener('pointerdown', ev => {
    try { c.setPointerCapture(ev.pointerId); } catch (e) {}
    xxMgPtr('down', pos(ev));
  });
  c.addEventListener('pointermove', ev => xxMgPtr('move', pos(ev)));
  c.addEventListener('pointerup', ev => xxMgPtr('up', pos(ev)));
  c.addEventListener('pointercancel', () => xxMgPtr('up', { x: -99, y: -99 }));
  return m;
}

/* ----- nét vẽ chung ----- */
function xxMgTxt(g, s, x, y, size, color, align, weight) {
  g.font = (weight || 700) + ' ' + (size || 12) + 'px ' + IZF;
  g.textAlign = align || 'left';
  g.fillStyle = color || '#e8fff6';
  g.fillText(s, x, y);
  g.textAlign = 'left';
}
function xxMgEmoji(g, s, x, y, size) {
  g.font = (size || 24) + 'px ' + IZF;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(s, x, y);
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
}
function xxMgBox(g, x, y, w, h, r, fill, stroke, lw) {
  if (typeof rr === 'function') rr(g, x, y, w, h, r); else { g.beginPath(); g.rect(x, y, w, h); }
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1.5; g.stroke(); }
}
function xxMgBar(g, x, y, w, h, p, col) {
  xxMgBox(g, x, y, w, h, h / 2, 'rgba(0,0,0,.5)', 'rgba(255,255,255,.12)', 1);
  p = Math.max(0, Math.min(1, p));
  if (p > .002) xxMgBox(g, x, y, Math.max(h, w * p), h, h / 2, col);
}
function xxWrapTxt(g, txt, maxW) {
  const words = String(txt).split(' '), out = [];
  let cur = '';
  for (let i = 0; i < words.length; i++) {
    const next = cur ? cur + ' ' + words[i] : words[i];
    if (g.measureText(next).width > maxW && cur) { out.push(cur); cur = words[i]; }
    else cur = next;
  }
  if (cur) out.push(cur);
  return out;
}

/* ----- khung hộp ----- */
function xxMgHeader() {
  const hd = document.getElementById('xx-mini-hd');
  if (!hd || !XXM) return;
  const st = XXM.st;
  hd.innerHTML =
    '<div style="font-weight:800;font-size:14px;color:#6ee7b7">' + st.sign + '</div>' +
    '<div style="display:flex;align-items:center;gap:14px">' +
      '<span id="xx-mini-live" style="font-weight:800;font-size:12px;color:#e8fff6"></span>' +
      '<span style="font-weight:800;font-size:12px;color:#fbbf24">+' + st.xp + ' XP · +' + st.coin + ' Coin</span>' +
    '</div>';
}
function xxMgHint() {
  const el = document.getElementById('xx-mini-hint');
  if (!el || !XXM) return;
  el.textContent = XXM.mod.hint ? XXM.mod.hint(XXM.g) : '';
}
function xxMgFoot() {
  const f = document.getElementById('xx-mini-foot');
  if (!f || !XXM) return;
  const mod = XXM.mod, live = !XXM.g.dead;
  const A = 'padding:10px 26px;border:0;border-radius:12px;color:#04241d;font-weight:800;' +
            'cursor:pointer;font-size:14px;box-shadow:0 3px 0 #0008;background:linear-gradient(160deg,#6ee7b7,#0d9488)';
  const B = 'padding:8px 16px;border:1px solid #14584d;border-radius:12px;background:#06231f;color:#c8fff0;cursor:pointer;font-size:12px';
  f.innerHTML =
    (mod.btn && live ? '<button onclick="xxMgPulse()" style="' + A + '">' + mod.btn + '</button>' : '') +
    '<button onclick="xxMgReplay()" style="' + B + '">🔄 CHẠY LẠI</button>' +
    '<button onclick="xxMgClose()" style="' + B + '">✖ THOÁT</button>';
}

/* ----- vòng đời ----- */
function xxMgOpen(st) {
  if (XXM || !st || !st.mg) return;
  const mod = XX_MG[st.mg];
  if (!mod) return;
  xxMgLayout();
  const g = {};
  mod.init(g, st);
  g.dead = false; g.win = false; g.up = 0;
  XXM = { st: st, mod: mod, g: g, done: false, stars: 0, last: performance.now() };
  xxMgHeader(); xxMgFoot(); xxMgHint();
  try { beep(520, 'triangle', .07, .03); } catch (e) {}
}
function xxMgClose() {
  if (!XXM) return;
  const m = document.getElementById('xx-mini');
  if (m) m.style.display = 'none';
  XXM = null;
  XX_ST.exitCd = XX_EXIT_CD;              // nhả E bấm lại không mở trùng ải
}
function xxMgReplay() {
  if (!XXM) return;
  const g = {};
  XXM.mod.init(g, XXM.st);
  g.dead = false; g.win = false; g.up = 0;
  XXM.g = g; XXM.done = false; XXM.stars = 0; XXM.last = performance.now();
  xxMgFoot(); xxMgHint();
}
function xxMgPulse() {
  if (!XXM || XXM.g.dead) return;
  if (XXM.mod.pulse) XXM.mod.pulse(XXM.g);
}
function xxMgPtr(kind, p) {
  if (!XXM || XXM.g.dead) return;
  if (XXM.mod.ptr) XXM.mod.ptr(XXM.g, kind, p);
}

/* Thưởng chỉ tính LẦN ĐẦU cho mỗi trạm — làm lại ải vẫn vui nhưng không cày XP.
   Riêng ĐỘ KIẾP: vượt kiếp lần nào cũng thăng cảnh giới lần đó (có trần). */
function xxMgWin() {
  const st = XXM.st, g = XXM.g;
  XXM.done = true;
  XXM.stars = g.stars = (XXM.mod.stars ? XXM.mod.stars(g) : 3);
  const first = !(S.missionsDone && S.missionsDone[st.id]);
  if (first) {
    S.missionsDone[st.id] = true;
    try { addXP(st.xp); } catch (e) {}
    try { addCoin(st.coin); } catch (e) {}
    try { if (typeof updateQuestHUD === 'function') updateQuestHUD(); } catch (e) {}
    try { if (typeof saveGame === 'function') saveGame(); } catch (e) {}
  }
  if (st.mg === 'jie') {
    const up = xxRealmUp();
    if (up) {
      XX_ST.aura = 1;
      for (let i = 0; i < 60; i++) {
        xxQi(xxWx() + (Math.random() - .5) * 40, S.p.y + 28 - Math.random() * 40);
        xxPetal(xxWx() + (Math.random() - .5) * 90, S.p.y + 10 - Math.random() * 60);
      }
      if (typeof showBanner === 'function')
        showBanner('⚡ ĐỘ KIẾP THÀNH CÔNG', '☯️ Thăng cảnh giới: ' + up,
          'Lôi kiếp tan biến — linh khí dồn dưới chân Kiếm Tu', 'green');
    }
  }
  try { beep(880, 'triangle', .12, .05); } catch (e) {}
  xxMgFoot(); xxMgHint();
}
function xxMgLose() {
  XXM.done = true; XXM.stars = 0;
  try { beep(150, 'sawtooth', .22, .04); } catch (e) {}
  xxMgFoot(); xxMgHint();
}
function xxMgResult(g, ctx) {
  const w = 430, h = 108, x = (XX_MG_W - w) / 2, y = (XX_MG_H - h) / 2;
  ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(0, 0, XX_MG_W, XX_MG_H);
  xxMgBox(ctx, x, y, w, h, 16, g.win ? 'rgba(6,46,34,.96)' : 'rgba(44,12,14,.96)',
    g.win ? 'rgba(74,222,128,.9)' : 'rgba(248,113,113,.9)', 2);
  const stars = g.win ? (XXM.stars || 3) : 0;
  let s = '';
  for (let i = 0; i < 3; i++) s += i < stars ? '⭐' : '✩';
  xxMgTxt(ctx, s, XX_MG_W / 2, y + 30, 26, '#fde68a', 'center');
  xxMgTxt(ctx, g.win ? (XXM.st.sign + ' — XONG!') : 'Hỏng rồi — bấm 🔄 CHẠY LẠI',
    XX_MG_W / 2, y + 62, 15, g.win ? '#bbf7d0' : '#fecaca', 'center');
  xxMgTxt(ctx, g.win ? 'Bấm ✖ THOÁT để quay lại đại lộ mây' : '',
    XX_MG_W / 2, y + 86, 12, 'rgba(232,255,246,.75)', 'center');
}

function xxOpenStation(st) {
  if (!st || !st.act || XX_CUT) return;
  xxMgOpen(st);
}

/* ============================================================
   21. HAI ẢI TU TIÊN
   ============================================================ */
/* ----- ải 1: Luyện Đan Thuật Toán — ghép 5 câu lệnh đúng thứ tự ----- */
const XX_D_ROUNDS = [
  { t: 'Đan "Bắt Tay TCP"', seq: ['Client gửi SYN', 'Server trả SYN+ACK', 'Client gửi ACK', 'Client gửi GET /', 'Server trả 200 OK'] },
  { t: 'Đan "Khởi Động Server"', seq: ['Bật nguồn, POST', 'Nạp bootloader', 'Kernel khởi động', 'Dịch vụ tự chạy', 'Mở cổng firewall'] },
  { t: 'Đan "Gói Tin Qua Router"', seq: ['Nhận frame cổng vào', 'Kiểm tra CRC', 'Tra bảng routing', 'TTL trừ đi 1', 'Gửi next-hop'] },
  { t: 'Đan "Deploy An Toàn"', seq: ['git pull bản mới', 'npm ci', 'Chạy unit test', 'Build production', 'Deploy lúc sáng sớm'] }
];
const XX_D_JUNK = ['Tắt router chờ trời cho lại', 'Xoá firewall cho đỡ chặn',
  'Cắm nhầm cáp HDMI vào switch', 'sudo rm -rf cho gọn', 'Kêu "clear case" rồi đóng ticket',
  'Ping 127.0.0.1 tới khi thuộc'];
const XX_D_SL = { x: 44, y: 52, w: 120, h: 42, gap: 8 };
const XX_D_TL = { x: 32, y: 164, w: 155, h: 56, gx: 12, gy: 14 };
function xxDanLayout(i) {
  const c = i % 4, r = (i / 4) | 0;
  return { x: XX_D_TL.x + c * (XX_D_TL.w + XX_D_TL.gx), y: XX_D_TL.y + r * (XX_D_TL.h + XX_D_TL.gy) };
}
function xxDanDeal(g) {
  const need = XX_D_ROUNDS[g.round === 0 ? g.r1 : g.r2].seq, junk = XX_D_JUNK.slice();
  const bank = [];
  for (let i = 0; i < need.length; i++) bank.push({ txt: need[i], ok: true });
  for (let i = 0; i < 3; i++) {
    const j = (Math.random() * junk.length) | 0;
    bank.push({ txt: junk.splice(j, 1)[0], ok: false });
  }
  for (let i = bank.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0, tmp = bank[i]; bank[i] = bank[j]; bank[j] = tmp;
  }
  g.bank = bank; g.i = 0;
}
const XX_MG_DAN = {
  btn: '',
  hint(g) {
    if (g.dead) return g.win ? 'Luyện xong hai lò đan — bấm ✖ THOÁT để nhận thưởng.'
                             : 'Lò nguội trước khi đan thành. Bấm 🔄 CHẠY LẠI.';
    return 'Bấm 5 câu lệnh theo ĐÚNG thứ tự phép luyện. Chọn nhầm đan khí tán, mất 2.5 giây. Hoàn đủ 2 lò trong 34 giây.';
  },
  init(g) {
    g.t = 34; g.round = 0; g.bad = 0; g.wrong = 0; g.right = 0;
    const idx = [0, 1, 2, 3];
    for (let i = idx.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0, tmp = idx[i]; idx[i] = idx[j]; idx[j] = tmp;
    }
    g.r1 = idx[0]; g.r2 = idx[1];
    xxDanDeal(g);
  },
  tileAt(p) {
    for (let i = 0; i < 8; i++) {
      const q = xxDanLayout(i);
      if (p.x >= q.x && p.x <= q.x + XX_D_TL.w && p.y >= q.y && p.y <= q.y + XX_D_TL.h) return i;
    }
    return -1;
  },
  ptr(g, kind, p) {
    if (kind !== 'down') return;
    const i = XX_MG_DAN.tileAt(p);
    if (i < 0) return;
    const b = g.bank[i];
    if (!b || b.used) return;
    const seq = XX_D_ROUNDS[g.round === 0 ? g.r1 : g.r2].seq;
    if (b.ok && b.txt === seq[g.i]) {
      b.used = true; g.i++; g.right++; g.up = .35;
      try { beep(720 + g.i * 60, 'triangle', .06, .03); } catch (e) {}
      if (g.i >= seq.length) {
        if (g.round === 0) { g.round = 1; xxDanDeal(g); }
        else { g.dead = true; g.win = true; }
      }
    } else {
      g.t = Math.max(0, g.t - 2.5); g.wrong++; g.bad = .7;
      try { beep(150, 'sawtooth', .18, .04); } catch (e) {}
      if (g.t <= 0) { g.dead = true; g.win = false; }
    }
  },
  tick(g, dt) {
    g.t -= dt; if (g.bad > 0) g.bad -= dt; if (g.up > 0) g.up -= dt;
    if (g.t <= 0) { g.t = 0; g.dead = true; g.win = false; }
    if (Math.random() < dt * 8) g.up = Math.max(g.up, .12);
  },
  live(g) {
    const seq = XX_D_ROUNDS[g.round === 0 ? g.r1 : g.r2].seq;
    return 'lò ' + (g.round + 1) + '/2 · ' + g.i + '/' + seq.length + '  ·  ' + g.t.toFixed(1) + 's';
  },
  stars(g) { return g.t >= 15 ? 3 : g.t >= 7 ? 2 : 1; },
  draw(g, ctx) {
    const rd = XX_D_ROUNDS[g.round === 0 ? g.r1 : g.r2];
    xxMgTxt(ctx, 'Luyện đan: ' + rd.t, 20, 26, 14, '#6ee7b7');
    xxMgBar(ctx, 480, 14, 220, 9, g.t / 34, g.t < 9 ? '#f87171' : '#fbbf24');
    for (let i = 0; i < 5; i++) {
      const x = XX_D_SL.x + i * (XX_D_SL.w + XX_D_SL.gap), got = i < g.i;
      xxMgBox(ctx, x, XX_D_SL.y, XX_D_SL.w, XX_D_SL.h, 10,
        got ? 'rgba(6,58,44,.95)' : 'rgba(255,255,255,.05)',
        got ? 'rgba(74,222,128,.85)' : 'rgba(255,255,255,.12)', got ? 2 : 1);
      if (got) {
        ctx.font = '700 10px ' + IZF; ctx.fillStyle = '#bbf7d0'; ctx.textAlign = 'center';
        const ln = xxWrapTxt(ctx, rd.seq[i], XX_D_SL.w - 10);
        for (let q = 0; q < ln.length; q++) ctx.fillText(ln[q], x + XX_D_SL.w / 2, XX_D_SL.y + 18 + q * 12);
        ctx.textAlign = 'left';
      } else xxMgTxt(ctx, String(i + 1), x + XX_D_SL.w / 2, XX_D_SL.y + 27, 15, 'rgba(200,255,240,.28)', 'center');
    }
    /* lò đan giữa hai hàng lệnh */
    xxMgEmoji(ctx, '⚗️', XX_MG_W / 2, 132, 26);
    ctx.globalAlpha = .5 + .5 * Math.max(0, g.up * 2.4);
    xxMgTxt(ctx, g.round === 0 ? 'Lò 1' : 'Lò 2', XX_MG_W / 2 - 46, 136, 11, '#fbbf24');
    ctx.globalAlpha = 1;
    for (let i = 0; i < 8; i++) {
      const b = g.bank[i]; if (!b) continue;
      const q = xxDanLayout(i), cx = q.x + XX_D_TL.w / 2;
      if (b.used) {
        xxMgBox(ctx, q.x, q.y, XX_D_TL.w, XX_D_TL.h, 12, 'rgba(4,40,32,.6)', 'rgba(74,222,128,.35)', 1);
        xxMgTxt(ctx, '✔ đã phối', cx, q.y + 33, 11, 'rgba(134,239,172,.55)', 'center');
        continue;
      }
      xxMgBox(ctx, q.x, q.y, XX_D_TL.w, XX_D_TL.h, 12, 'rgba(8,44,52,.92)', 'rgba(45,212,191,.55)', 1.8);
      ctx.font = '700 11px ' + IZF; ctx.fillStyle = '#d9fff4'; ctx.textAlign = 'center';
      const ln = xxWrapTxt(ctx, b.txt, XX_D_TL.w - 14);
      for (let k = 0; k < ln.length; k++) ctx.fillText(ln[k], cx, q.y + (ln.length > 1 ? 23 : 32) + k * 13);
      ctx.textAlign = 'left';
    }
    if (g.bad > 0) { ctx.globalAlpha = Math.min(.3, g.bad); ctx.fillStyle = '#ef4444'; ctx.fillRect(0, 0, XX_MG_W, XX_MG_H); ctx.globalAlpha = 1; }
    xxMgTxt(ctx, 'Bấm đúng thứ tự 5 câu lệnh của lò đan', XX_MG_W / 2, XX_MG_H - 10, 11, 'rgba(232,255,246,.5)', 'center');
  }
};

/* ----- ải 2: Độ Kiếp Server — khiên hứng lôi kiếp ----- */
const XX_J_BW = 124, XX_J_TOP = 258, XX_J_BOT = 298;
const XX_MG_JIE = {
  btn: '',
  hint(g) {
    if (g.dead) return g.win ? 'Chín tầng lôi kiếp đã qua — bấm ✖ THOÁT để thăng cảnh giới.'
                             : 'Kiếp chưa vượt nổi. Bấm 🔄 CHẠY LẠI.';
    return 'Kéo (hoặc chạm) khiên đỡ 10 đạo ⚡ lôi kiếp vàng-xanh. Né 💀 Tâm Ma — chạm mất 1 mạng. Phím A/D cũng được.';
  },
  init(g) {
    g.t = 22; g.get = 0; g.need = 10; g.life = 3; g.gap = .52; g.spawn = .4;
    g.bx = XX_MG_W / 2; g.tx = g.bx; g.items = []; g.bad = 0; g.good = 0; g.flash = 0;
  },
  ptr(g, kind, p) { if (kind === 'down' || kind === 'move') g.tx = p.x; },
  key(g, code) {
    if (code === 'KeyA' || code === 'ArrowLeft') g.left = true;
    if (code === 'KeyD' || code === 'ArrowRight') g.right = true;
  },
  keyUp(g, code) {
    if (code === 'KeyA' || code === 'ArrowLeft') g.left = false;
    if (code === 'KeyD' || code === 'ArrowRight') g.right = false;
  },
  tick(g, dt) {
    g.t -= dt; if (g.bad > 0) g.bad -= dt; if (g.good > 0) g.good -= dt;
    if (g.flash > 0) g.flash -= dt;
    if (g.get >= g.need) { g.dead = true; g.win = true; return; }
    if (g.life <= 0 || g.t <= 0) { g.t = Math.max(0, g.t); g.dead = true; g.win = false; return; }
    g.spawn -= dt;
    if (g.spawn <= 0) {
      g.spawn = g.gap;
      g.items.push({ x: 40 + Math.random() * (XX_MG_W - 80), y: -24, v: 190 + Math.random() * 95,
                     evil: Math.random() < .32, hit: false, seed: Math.random() * 99 });
    }
    let d = 0;
    if (g.left) d -= 1;
    if (g.right) d += 1;
    if (d) g.tx += d * 480 * dt;
    g.tx = Math.max(XX_J_BW / 2, Math.min(XX_MG_W - XX_J_BW / 2, g.tx));
    g.bx += (g.tx - g.bx) * Math.min(1, dt * 13);
    for (let i = g.items.length - 1; i >= 0; i--) {
      const it = g.items[i];
      it.y += it.v * dt;
      if (!it.hit && it.y >= XX_J_TOP && it.y <= XX_J_BOT && Math.abs(it.x - g.bx) < XX_J_BW / 2 - 6) {
        it.hit = true;
        g.flash = .35;
        if (it.evil) { g.life--; g.bad = .5; try { beep(150, 'sawtooth', .2, .04); } catch (e) {} }
        else { g.get++; g.good = .3; try { beep(940, 'triangle', .06, .03); } catch (e) {} }
      }
      if (it.y > XX_J_BOT + 26 || it.hit) g.items.splice(i, 1);
    }
  },
  live(g) { return '⚡ ' + g.get + '/' + g.need + '  ·  mệnh ' + g.life + '  ·  ' + g.t.toFixed(0) + 's'; },
  stars(g) { return g.t >= 9 ? 3 : g.t >= 4 ? 2 : 1; },
  draw(g, ctx) {
    xxMgTxt(ctx, 'TRẬN PHÁP ĐỘ KIẾP — đỡ lôi kiếp cho server lõi', 20, 26, 14, '#6ee7b7');
    xxMgBar(ctx, 20, 34, 300, 9, g.t / 22, g.t < 6 ? '#f87171' : '#38bdf8');
    for (let i = 0; i < g.life; i++) xxMgEmoji(ctx, '🏮', XX_MG_W - 26 - i * 26, 30, 20);
    /* mây kiếp đen kịt trên đỉnh + tia sét nền chớp theo nhịp */
    const q = ctx.createLinearGradient(0, 44, 0, 120);
    q.addColorStop(0, 'rgba(12,26,44,.9)'); q.addColorStop(1, 'rgba(12,26,44,0)');
    ctx.fillStyle = q; ctx.fillRect(0, 44, XX_MG_W, 80);
    ctx.strokeStyle = 'rgba(56,189,248,' + (.12 + .5 * Math.max(0, g.flash)).toFixed(3) + ')';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 7; i++) {
      const pts = xxBolt(60 + i * 100, 50, 90 + i * 100, 130, i * 3.7 + g.up);
      ctx.beginPath();
      for (let k = 0; k < pts.length; k++) { if (k) ctx.lineTo(pts[k][0], pts[k][1]); else ctx.moveTo(pts[k][0], pts[k][1]); }
      ctx.stroke();
    }
    for (const it of g.items) {
      if (it.evil) { xxMgEmoji(ctx, '💀', it.x, it.y, 30); continue; }
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if (typeof hvGlow === 'function') hvGlow(ctx, it.x, it.y - 4, 34, '250,204,21', .4);
      ctx.restore();
      const pts = xxBolt(it.x, it.y - 46, it.x + 6, it.y, it.seed);
      ctx.strokeStyle = 'rgba(253,224,71,.95)'; ctx.lineWidth = 3.2;
      ctx.beginPath();
      for (let k = 0; k < pts.length; k++) { if (k) ctx.lineTo(pts[k][0], pts[k][1]); else ctx.moveTo(pts[k][0], pts[k][1]); }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(125,211,252,.7)'; ctx.lineWidth = 1.2; ctx.stroke();
    }
    /* tấm khiên trần vân — hình phải khớp đúng dải vô hình XX_J_TOP..BOT */
    const bx = g.bx;
    xxMgBox(ctx, bx - XX_J_BW / 2, XX_J_TOP, XX_J_BW, XX_J_BOT - XX_J_TOP + 10, 10,
      g.bad > 0 ? 'rgba(150,32,40,.85)' : 'rgba(6,64,58,.9)',
      g.bad > 0 ? '#fca5a5' : (g.good > 0 ? '#6ee7b7' : 'rgba(45,212,191,.85)'), 2.5);
    xxRingOn(ctx, bx, XX_J_TOP + 12, 46, 12, g.up);
    xxMgEmoji(ctx, '☯️', bx, XX_J_TOP + 30, 22);
    if (g.flash > 0) { ctx.globalAlpha = Math.min(.2, g.flash * .6); ctx.fillStyle = '#fde68a'; ctx.fillRect(0, 0, XX_MG_W, XX_MG_H); ctx.globalAlpha = 1; }
    xxMgTxt(ctx, 'Đỡ lôi kiếp ở dải khiên này — né Tâm Ma 💀', XX_MG_W / 2, XX_MG_H - 10, 11, 'rgba(232,255,246,.5)', 'center');
  }
};
/* Vòng bagua mini vẽ ngay trên mặt khiên (dùng riêng cho ải, không đụng XX_FX) */
function xxRingOn(g, cx, cy, rw, rh, t) {
  g.save();
  g.strokeStyle = 'rgba(45,212,191,.55)'; g.lineWidth = 1.4;
  g.beginPath(); g.ellipse(cx, cy, rw, rh, 0, 0, 6.2832); g.stroke();
  g.font = '700 9px ' + IZF; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(167,243,208,.8)';
  for (let i = 0; i < 8; i++) {
    const an = t * .8 + i * 0.7854;
    g.fillText(XX_TRI[i], cx + Math.cos(an) * rw * .9, cy + Math.sin(an) * rh * .9);
  }
  g.restore();
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
}

const XX_MG = { dan: XX_MG_DAN, jie: XX_MG_JIE };

/* ----- một nhịp mỗi khung hình ----- */
function xxMgTick() {
  if (!XXM) return;
  /* ESC → closeAll() chỉ ẩn .modal, không biết gì về XXM → thấy hộp biến mất
     là buông tiến trình, nếu không doAction vẫn tưởng ải đang mở. */
  if (!xxMgVis()) { XXM = null; return; }
  const now = performance.now();
  let dt = (now - XXM.last) / 1000;
  XXM.last = now;
  if (!(dt > 0)) dt = 0;
  if (dt > .05) dt = .05;
  const g = XXM.g, mod = XXM.mod;
  if (!g.dead) { g.up += dt; mod.tick(g, dt); }
  if (g.dead && !XXM.done) { if (g.win) xxMgWin(); else xxMgLose(); }
  const c = document.getElementById('xx-mini-cv');
  if (!c || !c.getContext) return;
  const ctx = mgFit(c, XX_MG_W, XX_MG_H);
  mod.draw(g, ctx);
  if (g.dead) xxMgResult(g, ctx);
  const live = document.getElementById('xx-mini-live');
  if (live) {
    const s = mod.live ? mod.live(g) : '';
    if (live.textContent !== s) live.textContent = s;
  }
}

/* ============================================================
   22. MÓC NỐI HỘP ẢI
   ============================================================ */
try { if (typeof BUN_MINI_MODALS !== 'undefined') BUN_MINI_MODALS.push('xx-mini'); } catch (e) {}

const _xxOldMgFrame = mgFrame;
mgFrame = function () {
  try { xxMgTick(); } catch (e) {}
  return _xxOldMgFrame.apply(this, arguments);
};

window.addEventListener('keydown', function (e) {
  if (!XXM) return;
  const t = e.target;
  if (t && /INPUT|TEXTAREA|BUTTON/.test(t.tagName || '')) return;
  if (e.code === 'Escape') { XXM = null; return; }   // closeAll() lo phần ẩn hộp
  if (XXM.g.dead) return;
  const mod = XXM.mod;
  if (mod.key) { try { mod.key(XXM.g, e.code); } catch (err) {} }
});
window.addEventListener('keyup', function (e) {
  if (!XXM || !XXM.mod.keyUp) return;
  try { XXM.mod.keyUp(XXM.g, e.code); } catch (err) {}
});

window.XIANXIA.mgGames = XX_MG;
window.XIANXIA.mgOpen = xxMgOpen;
window.XIANXIA.mgClose = xxMgClose;

