/* ============================================================
   js/cloud-vfx.js — V54: MÂY ĐA TẦNG, TIA NẮNG THIÊN GIỚI & ĐẠP MÂY
   ------------------------------------------------------------
   File ADD-ONLY: chỉ bọc update() / render() / drawChibi() và bốn hàm vẽ đã
   có (hvScene, hvStationGlow, hvSky, drawStreetSky, vfxDrawDust) — không sửa
   một dòng nào của heaven.js / game.js / vfx.js. Nạp TRƯỚC js/widescreen.js
   nên wrapper render() giãn kx của widescreen vẫn là lớp ngoài cùng, còn lớp
   của module này đứng TRONG nó (toạ độ vẽ cứ là 960×600 logic).

   VÌ SAO PHẢI BỌC hvStationGlow CHỨ KHÔNG VẼ SAU render():
   hvScene() vẽ ảnh nền Khu 4 TOÀN KHUNG rồi mới tới hào quang 3 trạm, rồi mới
   tới depth list có nhân vật. Vẽ sau render() = mây che mất nhân vật; vẽ trước
   hvScene() = ảnh nền đè mây mất. hvStationGlow là hàm ĐẦU TIÊN được gọi sau
   lệnh drawImage(bg) → bắn lớp mây xa + sương + tia nắng ở đó là đúng tầng
   "sau nền, trước mọi nhân vật". Vì hvStationGlow chạy 3 lần mỗi khung nên có
   chốt CV.fired (đặt lại ở đầu hvScene) để mỗi khung chỉ vẽ một lần. Nền vector
   dự phòng (ảnh 404) không gọi hvStationGlow mà gọi hvSky trước tiên → móc vào
   SAU hvSky, cùng một hàm bắn, vẫn đúng tầng.

   VÌ SAO TIA NẮNG & BÔNG MÂY PHẢI LÀ SPRITE CACHE:
   mỗi khung hình mà createRadialGradient/createLinearGradient + tô 40-60 hạt
   là iPhone 13 rớt khỏi 60fps ngay (bài học Khu 4: hào quang phải là sprite).
   Ở đây mọi thứ có gradient chỉ được dựng MỘT LẦN vào canvas ngoài (CV.cache),
   các khung sau chỉ drawImage — kể cả 4 luồng God Rays quay theo sin(t).

   LƯU Ý ẢNH NGUỒN: assets/img/cloud_wisps.png là WebP đổi tên, browser không
   đọc được, nên tools/bake-hell.cjs đã tẩy nền trắng bằng flood-fill 4 biên +
   feather 2px + blur 2px rồi đóng thành sheet PNG 704×384 lưới 2×2, ô 352×192
   CĂN GIỮA (mây không có "chân" như nhân vật). Runtime cắt đúng cw=width/2,
   ch=height/2. Thiếu ảnh thì mọi lớp mây sprite im lặng biến mất, tia nắng +
   đạp mây (vector cache) vẫn chạy, game không lỗi.
   ============================================================ */

const CV = {
  t: 0, last: 0, fired: false,
  puff: [], wave: [], foot: null, prev: null, acc: 0,
  cache: {}, rim: null
};
const CV_STEP_PX = 15;        // quảng đường một "bước đạp mây" của nhân vật
const CV_BUN_STEP = 24;       // thỏ sải ngắn hơn nên ngưỡng thưa hơn
const CV_BUN_NEAR = 300;      // chỉ thỏ gần người chơi mới đạp mây
const CV_PUFF_MAX = 46;       // trần hạt để không bao giờ phình ngoài kiểm soát
const CV_PARALLAX = .35;      // hệ số cuộn mây trời của Phố Ngoài theo _camX
const CV_MAP_STREET = 2880;   // chiều dài đại lộ Khu 2 (bóng mây cuộn theo)

/* ---------- 0. ĐỒ CHƠI TINH TOÁN ---------- */
function cvRnd(seed) {
  let s = (seed >>> 0) || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
const cvMod = (v, m) => ((v % m) + m) % m;
function cvVW() {
  try { if (typeof vsLogicalW === 'function') return vsLogicalW() || 960; } catch (e) {}
  return 960;
}
function cvKX() {
  try { if (typeof vsKx === 'function') return vsKx(); } catch (e) {}
  return 1;
}
function cvOff(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return c;
}
function cvSmooth() {
  try { ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; } catch (e) {}
}

/* ---------- 1. SHEET MÂY 2×2 ---------- */
function cvSheet() {
  const im = (typeof IMG !== 'undefined') ? IMG.cloudWisps : null;
  return im && im.width ? im : null;
}
/* i = hàng*2 + cột → 0 trên-trái, 1 trên-phải, 2 dưới-trái, 3 dưới-phải */
function cvCell(i) {
  const im = cvSheet(); if (!im) return null;
  const cw = im.width / 2, ch = im.height / 2;
  return { sx: (i & 1) * cw, sy: ((i >> 1) & 1) * ch, w: cw, h: ch, ar: ch / cw };
}
/* Một bông mây: (x,y) là TÂM ô, w là bề ngang, squash ép chiều dọc (sương/dải). */
function cvCloud(i, x, y, w, a, squash) {
  const im = cvSheet(), c = cvCell(i);
  if (!im || !c || a <= .004 || w <= 4) return;
  const h = w * c.ar * (squash || 1);
  ctx.globalAlpha = Math.min(1, a);
  ctx.drawImage(im, c.sx, c.sy, c.w, c.h, x - w / 2, y - h / 2, w, h);
}
/* Bóng mây = chính ô mây tô màu đen xanh (source-in) — cache theo ô. */
function cvShadeSprite(i, rgb) {
  const key = 't' + i + rgb;
  if (CV.cache[key]) return CV.cache[key];
  const im = cvSheet(), c = cvCell(i);
  if (!im || !c) return null;
  const cvv = cvOff(c.w, c.h), g = cvv.getContext('2d');
  g.drawImage(im, c.sx, c.sy, c.w, c.h, 0, 0, c.w, c.h);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = rgb; g.fillRect(0, 0, c.w, c.h);
  CV.cache[key] = cvv; return cvv;
}

/* ---------- 2. SPRITE DỰNG SẴN (mỗi thứ đúng MỘT LẦN) ---------- */
/* Bông mây đạp chân: lõi trắng → viền xanh ngọc, tan dần ra mép. */
function cvPuffImg() {
  if (CV.cache.puff) return CV.cache.puff;
  const S = 96, c = cvOff(S, S), g = c.getContext('2d');
  const rg = g.createRadialGradient(S / 2, S / 2, 2, S / 2, S / 2, S / 2);
  rg.addColorStop(0, 'rgba(255,255,255,.98)');
  rg.addColorStop(.42, 'rgba(246,252,255,.82)');
  rg.addColorStop(.74, 'rgba(214,238,252,.4)');
  rg.addColorStop(1, 'rgba(186,230,253,0)');
  g.fillStyle = rg; g.beginPath(); g.arc(S / 2, S / 2, S / 2, 0, 6.2832); g.fill();
  g.strokeStyle = 'rgba(125,211,252,.5)'; g.lineWidth = 3;
  g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 5, 0, 6.2832); g.stroke();
  CV.cache.puff = c; return c;
}
/* Vòng sóng mây: hai nét lồng nhau (trắng dày + ngọc mảnh) để có "viền sáng". */
function cvWaveImg() {
  if (CV.cache.wave) return CV.cache.wave;
  const S = 160, c = cvOff(S, S), g = c.getContext('2d');
  g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 9;
  g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 12, 0, 6.2832); g.stroke();
  g.strokeStyle = 'rgba(125,211,252,.8)'; g.lineWidth = 3;
  g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 12, 0, 6.2832); g.stroke();
  CV.cache.wave = c; return c;
}
/* Luồng sáng: thang rộng dần xuống dưới + mờ dần, vẽ 3 lớp lồng nhau để mép
   mềm mà không cần filter blur (blur runtime trên canvas rất nặng).
   Đỉnh sáng đặt ở 22% chiều cao chứ KHÔNG ở y=0: luồng sáng bắt đầu từ y=-46
   (ngoài màn hình), nếu brightest ngay đầu thì phần nằm trong khung nhìn chỉ còn
   cái đuôi mờ và tia gần như vô hình (đo được +0.4 độ sáng/frame). */
function cvRayImg() {
  if (CV.cache.ray) return CV.cache.ray;
  const W = 300, H = 700, c = cvOff(W, H), g = c.getContext('2d');
  const lg = g.createLinearGradient(0, 0, 0, H);
  lg.addColorStop(0, 'rgba(253,224,71,.5)');
  lg.addColorStop(.22, 'rgba(255,244,190,.95)');
  lg.addColorStop(.55, 'rgba(214,240,253,.5)');
  lg.addColorStop(.82, 'rgba(186,230,253,.2)');
  lg.addColorStop(1, 'rgba(186,230,253,0)');
  g.fillStyle = lg;
  [[.1, .5], [.26, .3], [.44, .18]].forEach(o => {
    const w0 = W * o[0] * .5, w1 = W * o[0] * 2.1;
    g.globalAlpha = o[1];
    g.beginPath();
    g.moveTo(W / 2 - w0, 0); g.lineTo(W / 2 + w0, 0);
    g.lineTo(W / 2 + w1, H); g.lineTo(W / 2 - w1, H);
    g.closePath(); g.fill();
  });
  CV.cache.ray = c; return c;
}
/* ụ tuyết mềm cho js/weather-noel.js: nửa trên ellipse, lõi trắng → viền băng. */
function cvPileImg() {
  if (CV.cache.pile) return CV.cache.pile;
  const W = 128, H = 64, c = cvOff(W, H), g = c.getContext('2d');
  g.save();
  g.beginPath(); g.ellipse(W / 2, H, W / 2, H, 0, Math.PI, Math.PI * 2); g.clip();
  const rg = g.createRadialGradient(W / 2, H, 4, W / 2, H, W / 2);
  rg.addColorStop(0, 'rgba(255,255,255,.96)');
  rg.addColorStop(.5, 'rgba(247,252,255,.72)');
  rg.addColorStop(.82, 'rgba(176,214,244,.3)');
  rg.addColorStop(1, 'rgba(176,214,244,0)');
  g.fillStyle = rg; g.fillRect(0, 0, W, H);
  g.restore();
  /* bán kính đo từ ĐỈNH trong clip → hàng đáy sát chân dome vẫn ~.96 alpha, tức
     là một đường trắng đặc cắt ngang. destination-in nhân ngược alpha về 0 ở mép
     dưới để ụ tuyết tan dần vào mặt đường thay vì có gờ. */
  g.globalCompositeOperation = 'destination-in';
  const vg = g.createLinearGradient(0, 0, 0, H);
  vg.addColorStop(0, 'rgba(0,0,0,.8)');
  vg.addColorStop(.42, 'rgba(0,0,0,1)');
  vg.addColorStop(.82, 'rgba(0,0,0,.5)');
  vg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over';
  CV.cache.pile = c; return c;
}
/* Vẽ ụ tuyết MỀM neo ĐÁY tại (x,y): thay cho ellipse trắng cứng của V50. */
function CVsoftPile(x, y, rx, ry, a) {
  const im = cvPileImg();
  if (!im || a <= .004) return false;
  ctx.globalAlpha = Math.min(1, a);
  ctx.drawImage(im, x - rx, y - ry * 2, rx * 2, ry * 2);
  ctx.globalAlpha = 1;
  return true;
}

/* ---------- 3. BẢNG TOẠ ĐỘ MÂY (seed cố định → reload không "nhảy" mây) ---------- */
/* TẦNG XA (Khu 4): 3 cụm giữa trời sao + 2 cụm áp sát gờ đảo mây.
   a ≈ .55 theo yêu cầu, tốc độ 8-14 px/s. */
const CV_FAR = (() => {
  const r = cvRnd(20261201), out = [];
  for (let i = 0; i < 3; i++)
    out.push({ c: i, x0: r() * 1400, y: 46 + r() * 150, w: 230 + r() * 150,
      spd: 8 + r() * 6, a: .5 + r() * .06, ph: r() * 6.28, rim: 0, squash: 1 });
  for (let i = 0; i < 2; i++)
    out.push({ c: 3 - i, x0: r() * 1400, y: 0, w: 260 + r() * 120,
      spd: 9 + r() * 5, a: .46 + r() * .08, ph: r() * 6.28, rim: 22 + i * 26, squash: .72 });
  return out;
})();
/* TẦNG SƯƠNG: dải mỏng lơ lửng quanh mặt sàn, neo chân 3 bệ đá + bãi đáp. */
const CV_MIST = [
  { pc: 0, dy: 10, w: 300, spd: .55, a: .3, ph: 0 },
  { pc: 1, dy: 8, w: 340, spd: .42, a: .26, ph: 2.1 },
  { pc: 2, dy: 12, w: 300, spd: .62, a: .28, ph: 4.2 },
  { land: 1, dy: 14, w: 360, spd: .36, a: .22, ph: 1.3 },
  { pc: 1, dy: 62, w: 430, spd: .3, a: .17, ph: 3.4 }
];
/* TẦNG TIỀN CẢNH: 2 cụm lớn mờ lướt sát mép trên/dưới, chu kỳ dài để "thỉnh thoảng". */
const CV_NEAR = [
  { c: 1, x0: 400, y: 54, w: 720, spd: 34, a: .2, ph: .6, span: 3400, squash: .5 },
  { c: 2, x0: 2400, y: 566, w: 800, spd: 29, a: .22, ph: 3.1, span: 3800, squash: .44 }
];
/* TIA NẮNG: 4 luồng xiên từ góc trên-trái xuống mặt mây. */
const CV_RAY = [
  { x: 40, y: -46, rot: .3, w: 190, h: 660, a: .1 },
  { x: 176, y: -52, rot: .34, w: 150, h: 640, a: .07 },
  { x: 300, y: -40, rot: .27, w: 230, h: 700, a: .12 },
  { x: 470, y: -48, rot: .32, w: 160, h: 620, a: .08 }
];
/* MÂY TRỜI KHU 2: vẽ trong drawStreetSky (màn hình) NHƯNG cuộn theo _camX×0.35.
   Mái nhà ở y≈98, biển hiệu phụ ở y 26..53 → dải mây đặt 74..122 để không nhoà
   lên chữ, và nhà/đèn vẽ SAU nên mây tự chui xuống dưới mái đúng phối cảnh. */
const CV_SKY = [
  { c: 0, x0: 140, y: 96, w: 300, spd: 9, a: .5, squash: .58 },
  { c: 1, x0: 760, y: 78, w: 236, spd: 6.5, a: .42, squash: .6 },
  { c: 3, x0: 1320, y: 112, w: 268, spd: 11, a: .46, squash: .52 },
  { c: 2, x0: 1980, y: 86, w: 210, spd: 7.5, a: .36, squash: .56 }
];
/* BÓNG MÂY dưới đất (Khu 1 + Khu 2, chỉ khi trời Nắng). */
const CV_SHADE = [
  { c: 0, x0: 180, y: 470, w: 430, spd: 11, a: .07 },
  { c: 1, x0: 1180, y: 372, w: 520, spd: 8, a: .06 },
  { c: 3, x0: 2260, y: 536, w: 470, spd: 13.5, a: .07 }
];

/* Gờ đảo mây Khu 4: lần theo các đỉnh ĐẦU của HV_POLY_BG (đo từ ảnh nền, x tăng
   dần 0→960) rồi nội suy — nhờ mây xa "bám gờ" mà không cần chép lại toạ độ. */
function cvRimY(x) {
  if (!CV.rim) {
    const P = (typeof HV_POLY_BG !== 'undefined') ? HV_POLY_BG : null, out = [];
    if (P) for (let i = 0; i < P.length; i++) {
      if (out.length && P[i][0] < out[out.length - 1][0]) break;
      out.push(P[i]);
    }
    CV.rim = out.length > 2 ? out : [[0, 372], [500, 254], [960, 290]];
  }
  const R = CV.rim;
  if (x <= R[0][0]) return R[0][1];
  for (let i = 1; i < R.length; i++) if (R[i][0] >= x) {
    const a = R[i - 1], b = R[i];
    return a[1] + (b[1] - a[1]) * ((x - a[0]) / Math.max(1, b[0] - a[0]));
  }
  return R[R.length - 1][1];
}

/* ---------- 4. ĐẠP MÂY ---------- */
/* Một bước chân = 4 bông mây nở RỘNG dần + mờ dần (ngược bụi đất của vfx.js
   vốn co lại) và một vòng sóng elip lan ra ngay dưới gót. */
function cvPuffSpawn(x, y, k, dx, dy) {
  const d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
  for (let i = 0; i < 4; i++) {
    if (CV.puff.length >= CV_PUFF_MAX) CV.puff.shift();
    const s = (i === 0 ? 1 : .62 + Math.random() * .5) * k;
    CV.puff.push({
      x: x - ux * 4 + (Math.random() - .5) * 10 * k,
      y: y - 3 + (Math.random() - .5) * 5 * k,
      vx: -ux * (12 + Math.random() * 18) + (Math.random() - .5) * 14,
      vy: -uy * 6 - (9 + Math.random() * 13),
      r0: (6 + Math.random() * 4) * s, r1: (17 + Math.random() * 13) * s,
      t: 0, life: .5 + Math.random() * .4, a: .46 + Math.random() * .22,
      r: 8, an: 0
    });
  }
  if (CV.wave.length >= 7) CV.wave.shift();
  CV.wave.push({ x: x - ux * 3, y: y + 2, r0: 11 * k, r1: 56 * k, t: 0, life: .78, a: .46 * k });
}

function cvPuffStep(dt) {
  for (let i = CV.puff.length - 1; i >= 0; i--) {
    const p = CV.puff[i];
    p.t += dt;
    if (p.t >= p.life) { CV.puff.splice(i, 1); continue; }
    const k = p.t / p.life;
    p.vx *= 1 - Math.min(1, dt * 2.4);
    p.vy *= 1 - Math.min(1, dt * 1.5);
    p.x += p.vx * dt;
    p.y += p.vy * dt - dt * 7 * (1 - k);          // càng tan càng nhẹ, bay lên
    p.r = p.r0 + (p.r1 - p.r0) * (1 - (1 - k) * (1 - k));
    p.an = p.a * Math.pow(1 - k, 1.5);
  }
  for (let i = CV.wave.length - 1; i >= 0; i--) {
    const w = CV.wave[i];
    w.t += dt;
    if (w.t >= w.life) CV.wave.splice(i, 1);
  }
}

function cvPuffDraw() {
  if (!CV.puff.length && !CV.wave.length) return;
  const im = cvPuffImg(), wm = cvWaveImg();
  if (!im || !wm) return;
  cvSmooth();
  for (let i = 0; i < CV.wave.length; i++) {
    const w = CV.wave[i], k = w.t / w.life;
    const r = w.r0 + (w.r1 - w.r0) * (1 - (1 - k) * (1 - k));
    ctx.globalAlpha = Math.max(0, w.a * Math.pow(1 - k, 1.7));
    ctx.drawImage(wm, w.x - r, w.y - r * .3, r * 2, r * .6);
  }
  for (let i = 0; i < CV.puff.length; i++) {
    const p = CV.puff[i];
    if (p.an <= .004) continue;
    ctx.globalAlpha = p.an;
    ctx.drawImage(im, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
  }
  ctx.globalAlpha = 1;
}

/* ---------- 5. CÁC LỚP VẼ ---------- */
/* Tầng xa + sương quanh bệ + tia nắng + đạp mây: MỘT lần mỗi khung, bắn từ
   hook hvStationGlow (nền ảnh) hoặc hvSky (nền vector) — xem khối đầu file. */
function cvBackPass() {
  if (CV.fired) return;
  CV.fired = true;
  const t = CV.t, VW = cvVW();
  ctx.save();
  cvSmooth();
  if (cvSheet()) {
    for (let i = 0; i < CV_FAR.length; i++) {
      const f = CV_FAR[i], span = VW + f.w + 120;
      const x = cvMod(f.x0 + t * f.spd, span) - f.w / 2 - 60;
      const y = f.rim ? cvRimY(x) + f.rim + Math.sin(t * .22 + f.ph) * 5
        : f.y + Math.sin(t * .25 + f.ph) * 7;
      cvCloud(f.c, x, y, f.w, f.a, f.squash);
    }
    const pcs = (typeof HV_PCS !== 'undefined') ? HV_PCS : null;
    const land = (typeof HV_LAND !== 'undefined') ? HV_LAND : null;
    for (let i = 0; i < CV_MIST.length; i++) {
      const m = CV_MIST[i];
      let ax = 480, ay = 470;
      if (m.pc != null && pcs && pcs[m.pc]) { ax = pcs[m.pc].x; ay = pcs[m.pc].y; }
      else if (m.land && land) { ax = land.x; ay = land.y; }
      const x = ax + Math.sin(t * m.spd + m.ph) * 46;
      cvCloud(3 - (i & 1), x, ay + m.dy + Math.sin(t * .5 + m.ph) * 3, m.w, m.a, .3);
    }
  }
  cvRayDraw(t);
  cvPuffDraw();
  ctx.restore();
}

/* 4 luồng sáng vàng–ngọc xiên từ góc trên-trái xuống mặt mây, đung đưa theo
   sin(t). Alpha 0.06→0.12 và cộng 'lighter' trên sprite đã mờ dần → không bao
   giờ loá, nhân vật vẽ sau nên không bị tia sáng phủ lên mặt. */
function cvRayDraw(t) {
  const im = cvRayImg();
  if (!im) return;
  ctx.save();
  try { ctx.globalCompositeOperation = 'lighter'; } catch (e) {}
  for (let i = 0; i < CV_RAY.length; i++) {
    const R = CV_RAY[i];
    const sway = Math.sin(t * .3 + i * 1.1) * .045;
    const a = R.a * (.7 + .3 * Math.sin(t * .45 + i * 2.3)) * cvDim();
    if (a <= .004) continue;
    ctx.save();
    ctx.translate(R.x, R.y);
    ctx.rotate(R.rot + sway);
    ctx.globalAlpha = a;
    ctx.drawImage(im, -R.w / 2, 0, R.w, R.h);
    ctx.restore();
  }
  ctx.restore();
}

/* V62: nền Khu 4 quá chói nên nhân vật bị chìm. Ở HEAVEN, tia nắng và mây tiền
   cảnh chỉ còn 50% alpha — hai lớp này phủ LÊN TRÊN nhân vật nên giảm chúng là
   đủ, không đụng tới ảnh nền (heaven.js tự hạ lớp lam riêng). */
function cvDim() { return S.scene === 'HEAVEN' ? .5 : 1; }

/* Tầng tiền cảnh: vẽ SAU cùng của hvScene (đã gồm nhân vật + biển khu) nên mới
   thực sự là mây lướt trước ống kính. span dài gấp 3-4 khung nhìn để mỗi cụm
   chỉ đi qua màn hình một lần trong cả phút. */
function cvNearPass() {
  if (!cvSheet()) return;
  const t = CV.t, VW = cvVW(), d = cvDim();
  ctx.save();
  cvSmooth();
  for (let i = 0; i < CV_NEAR.length; i++) {
    const n = CV_NEAR[i];
    const x = cvMod(n.x0 + t * n.spd, n.span + VW) - n.w * .6;
    const y = n.y + Math.sin(t * .3 + n.ph) * 10;
    cvCloud(n.c, x, y, n.w, n.a * d, n.squash);
  }
  ctx.restore();
}

/* Mây trời Khu 2: hook vào drawStreetSky (đang ở toạ độ MÀN HÌNH, vẽ sau nền
   nhưng trước mái nhà) → mây tự chui xuống dưới mái, đúng phối cảnh.
   Parallax 0.35 theo _camX của chính frame đang vẽ (camera-zoom đã áp LOOK). */
function cvSkyPass(t) {
  if (!cvSheet()) return;
  const VW = cvVW(), cam = window._camX || 0;
  ctx.save();
  cvSmooth();
  for (let i = 0; i < CV_SKY.length; i++) {
    const s = CV_SKY[i], span = VW + s.w + 240;
    const x = cvMod(s.x0 + t * s.spd - cam * CV_PARALLAX, span) - s.w / 2 - 120;
    const y = s.y + Math.sin(t * .2 + i) * 4;
    cvCloud(s.c, x, y, s.w, s.a, s.squash);
  }
  ctx.restore();
}

/* Bóng mây lướt trên sân gạch Khu 1 và mặt nhựa Khu 2 — CHỈ khi trời Nắng.
   Vẽ sau toàn bộ cảnh (giống lớp ám màu của V50): bóng mây che cả nhân vật
   đứng dưới nó mới đúng, và alpha .07 thì không làm tối hình. */
function cvGroundPass() {
  if (!cvSheet()) return;
  if (S.scene !== 'WORLD' && S.scene !== 'STREET') return;
  if (S.weather !== 'sun') return;
  const t = CV.t, VW = cvVW();
  const street = S.scene === 'STREET';
  const cam = street ? (window._camX || 0) : 0;
  const span = (street ? CV_MAP_STREET : VW) + 640;
  ctx.save();
  ctx.setTransform(cvKX(), 0, 0, 1, 0, 0);
  cvSmooth();
  ctx.translate(-cam, 0);
  for (let i = 0; i < CV_SHADE.length; i++) {
    const s = CV_SHADE[i];
    const im = cvShadeSprite(s.c, 'rgb(15,35,65)');
    if (!im) continue;
    /* world x = cam + vị trí cuộn tương đối trong khung nhìn đang xét */
    const x = cam + cvMod(s.x0 + t * s.spd - cam, span) - 320;
    const y = s.y + Math.sin(t * .17 + i * 2) * 8;
    ctx.globalAlpha = s.a;
    ctx.drawImage(im, x - s.w / 2, y - s.w * .17, s.w, s.w * .34);
  }
  ctx.restore();
}

/* ---------- 6. NHỊP ---------- */
/* Thỏ đạp mây: đọc thẳng bầy của bunnies.js (BUN.herd.HEAVEN — không gọi
   bunnyHerd() để tránh vô tình SINH thêm bầy ngay trong khung vẽ), chỉ thỏ
   đang hop và ở gần người chơi mới bắn bọt. */
function cvBunStep() {
  let herd = null;
  try { if (typeof BUN !== 'undefined' && BUN.herd) herd = BUN.herd.HEAVEN; } catch (e) {}
  if (!herd) return;
  for (let i = 0; i < herd.length; i++) {
    const b = herd[i];
    if (b.lod > 1) continue;
    const p = b.__cv || (b.__cv = { x: b.fx, y: b.fy, acc: 0 });
    const dx = b.fx - p.x, dy = b.fy - p.y, d = Math.hypot(dx, dy);
    if (b.state === 'hop' && d > .3 && d < 40 &&
      Math.hypot(b.fx - S.p.x, b.fy - S.p.y) < CV_BUN_NEAR) {
      p.acc += d;
      while (p.acc >= CV_BUN_STEP) { p.acc -= CV_BUN_STEP; cvPuffSpawn(b.fx, b.fy, .55, dx, dy); }
    } else p.acc = 0;
    p.x = b.fx; p.y = b.fy;
  }
}

function cvUpd(dt) {
  CV.t += dt;
  cvPuffStep(dt);
  if (S.scene !== 'HEAVEN') { CV.prev = null; CV.acc = 0; return; }
  /* Gót chân lấy từ drawChibi (đúng điểm giữa thân mà engine dùng vẽ bóng) —
     khung nào chưa kịp gọi thì tự tính y hệt engine.js:1549. */
  const f = CV.foot || { x: S.p.x + 10, y: S.p.y + 30 };
  const P = CV.prev;
  CV.prev = { x: f.x, y: f.y };
  if (P && S.p.moving) {
    const dx = f.x - P.x, dy = f.y - P.y, d = Math.hypot(dx, dy);
    if (d > .4 && d < 60) {
      CV.acc += d;
      while (CV.acc >= CV_STEP_PX) { CV.acc -= CV_STEP_PX; cvPuffSpawn(f.x, f.y, 1, dx, dy); }
    } else CV.acc = 0;
  } else CV.acc = 0;
  cvBunStep();
}

/* ---------- 7. HOOK (ADD-ONLY, bọc hàm đã có) ---------- */
const _cvOldUpd = update;
update = function () {
  _cvOldUpd.apply(this, arguments);
  try {
    const now = Date.now();
    const dt = CV.last ? Math.min(.1, Math.max(0, (now - CV.last) / 1000)) : 1 / 60;
    CV.last = now;
    cvUpd(dt);
  } catch (e) {}
};

const _cvOldRender = render;
render = function () {
  _cvOldRender.apply(this, arguments);
  try { cvGroundPass(); } catch (e) {}
};

if (typeof drawChibi === 'function') {
  const _cvOldChibi = drawChibi;
  drawChibi = function (x, y, r) {
    if (r === 'p' && S.scene === 'HEAVEN') CV.foot = { x: x + 10, y: y + 30 };
    _cvOldChibi.apply(this, arguments);
  };
}

if (typeof hvScene === 'function') {
  const _cvOldHvScene = hvScene;
  hvScene = function () {
    CV.fired = false;                       // mở chốt cho lớp xa của khung này
    _cvOldHvScene.apply(this, arguments);
    try { cvNearPass(); } catch (e) {}      // lớp tiền cảnh vẽ sau cùng
  };
}
if (typeof hvStationGlow === 'function') {
  const _cvOldGlow = hvStationGlow;
  hvStationGlow = function () { try { cvBackPass(); } catch (e) {} _cvOldGlow.apply(this, arguments); };
}
if (typeof hvSky === 'function') {
  const _cvOldSky = hvSky;
  hvSky = function () { _cvOldSky.apply(this, arguments); try { cvBackPass(); } catch (e) {} };
}
if (typeof drawStreetSky === 'function') {
  const _cvOldStreetSky = drawStreetSky;
  drawStreetSky = function (t, soft) {
    _cvOldStreetSky.apply(this, arguments);
    try { cvSkyPass(t); } catch (e) {}
  };
}
/* Bụi xám của vfx.js nhường chỗ cho bọt mây: trên Khu 4 không còn hạt xám nào. */
if (typeof vfxDrawDust === 'function') {
  const _cvOldDust = vfxDrawDust;
  vfxDrawDust = function () {
    if (S.scene === 'HEAVEN') return;
    _cvOldDust.apply(this, arguments);
  };
}

/* Mỏ neo cho test: trạng thái + từng lớp gọi độc lập được. */
window.CV = {
  state: CV, far: CV_FAR, mist: CV_MIST, near: CV_NEAR, ray: CV_RAY,
  sky: CV_SKY, shade: CV_SHADE,
  back: cvBackPass, front: cvNearPass, skyPass: cvSkyPass, ground: cvGroundPass,
  rays: cvRayDraw, puffs: cvPuffDraw, spawn: cvPuffSpawn, step: cvUpd,
  cell: cvCell, sheet: cvSheet, rimY: cvRimY, pile: CVsoftPile
};

