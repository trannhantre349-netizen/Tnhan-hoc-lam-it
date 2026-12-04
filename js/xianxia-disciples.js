/* ============================================================
   js/xianxia-disciples.js — V66/V68 ĐỒNG MÔN PHI HÀNH BAY THƯỜNG TRỰC

   Đàn thực thể tự chủ theo đúng kiến trúc js/bunnies.js: một mảng entity,
   một vòng update bọc vào update() dùng CHUNG, và các điểm nối vẽ bọc vào
   hàm ĐÃ CÓ của cảnh (drawSprite/render) — KHÔNG sửa xianxia.js, heaven.js,
   game.js hay weather-noel.js.

   V68: đàn bay CỐ ĐỊNH ở Khu 1 / Phố Ngoài / Khu 4 ở MỌI thời tiết (Nắng, Mưa,
   Matrix, Tuyết, Linh Khí) — 3-4 con hẳn trên mái nhà, dải y 75..210 nên không
   bao giờ vướng lối đi bộ. Chỉ Khu 7 và lúc bật ☯️ Linh Khí mới lên 6-8 con với
   cả tầng cao lẫn tầng thấp dọc đại lộ. Vào phòng nội thất (S.scene không nằm
   trong XD_BANDS) là đàn biến mất ngay khung kế tiếp.

   Vì sao bọc drawSprite('p') mà không bọc xxScene/hvScene:
   danh sách depth-sort bên trong xxScene (xianxia.js:958) và hvScene là biến
   CỤC BỘ, không nhét vào được; còn drawSprite('p') là chỗ DUY NHẤT mọi cảnh
   gọi ngay tại điểm chân nhân vật, nên vẽ "sau những con thấp hơn chân người
   chơi / trước những con cao hơn" ở đó là xếp lớp đúng mà không đụng code cũ
   (bunnies.js:499 đã làm y vậy). Dải CAO (75..210) không bao giờ chạm người
   chơi nên vẽ luôn ở lớp trời, sau toàn cảnh, trước HUD.

   Ảnh: assets/img/baked/xianxia_disciples_fly.png — 1 hàng x 4 cột, ô 150x140,
   nét cao 128 neo đáy dòng 134 (bakeCells trong tools/bake-hell.cjs).
   Chiều rộng cắt lấy theo ảnh THẬT (cw = img.width / 4), không cứng số 150.
   Nạp SAU xianxia-shop.js (mượn mặt nạ window.XIANXIA_SHOP để biết Đan Điền
   đã mở chưa) và TRƯỚC camera-zoom.js / widescreen.js để hai wrapper đó vẫn
   là lớp ngoài cùng của render().
   ============================================================ */

/* ---------- 1. SỐ LIỆU KHÓA ---------- */
const XD_CW = 150, XD_CH = 140, XD_INK = 128, XD_FOOT = 134;   // phải khớp bake-hell.cjs
const XD_COLS = 4;
const XD_H = [54, 62];            // chiều cao NÉT khi vẽ (px màn hình)
const XD_POOL = 100;              // trần hạt vệt kiếm khí — pool CỐ ĐỊNH, không cấp phát mỗi khung
const XD_NEAR = 130;              // bán kính Luận Đạo / buông câu thoại
const XD_CD = 25;                 // giây mỗi đồng môn phải nghỉ sau một lần luận đạo
const XD_XP = 25, XD_COIN = 40;   // quà cố định của một vòng luận đạo
const XD_BUFF_SPD = 1.15, XD_BUFF_SEC = 20;
const XD_TAP_MS = 130;            // chuột + touch cùng nổ một cú
const XD_SAY_SEC = 5.0, XD_SAY_CD = 9;   // bong bóng tồn tại / khoá nói cả đàn

/* Dải bay từng khu. hi = trượt trên nóc/thác nước, lo = lượn quanh sân,
   ground = đường chân để bóng đổ bán độ cao (không phải chỗ người chơi đứng).
   deck: 3-4 đồng môn bay THƯỜNG TRỰC hẳn trên mái nhà (y 75..210) nên không bao
   giờ vướng lối đi bộ; chỉ khi bật ☯️ Linh Khí mới thả thêm tầng thấp. */
const XD_BANDS = {
  XIANXIA: { x0: 150, x1: 2350, hi: [120, 240], lo: [340, 490], ground: 524, n: [6, 8],
             orbits: [[720, 402, 250, 34], [1520, 418, 300, 30], [2120, 430, 210, 36]] },
  WORLD:   { x0: 70, x1: 890, hi: [75, 210], lo: [252, 336], ground: 540, n: [3, 4], deck: true,
             orbits: [[480, 300, 250, 26], [760, 286, 150, 22]] },
  STREET:  { x0: 140, x1: 2740, hi: [75, 210], lo: [244, 330], ground: 552, n: [3, 4], deck: true,
             orbits: [[760, 296, 330, 26], [1980, 300, 360, 24]] },
  HEAVEN:  { x0: 80, x1: 880, hi: [75, 210], lo: [240, 322], ground: 566, n: [3, 4], deck: true,
             orbits: [[300, 292, 200, 24], [690, 288, 190, 22]] }
};

/* Danh hiệu: mỗi pháp bảo một họ tên, ba biến thể để 6-8 con không trùng tên. */
const XD_NAMES = [
  ['Thanh Vân Sư Huynh', 'Kiếm Cốt Chân Nhân', 'Ngự Phong Kiếm Đế'],
  ['Bạch Hạc Sư Tỷ', 'Hạc Minh Tiên Tử', 'Linh Hạc Đạo Cô'],
  ['Huyền Hồ Đạo Hữu', 'Ô Yên Chân Quân', 'Tử Hồ Tiên Ông'],
  ['Linh Vân Sư Muội', 'Tường Vân Tiểu Đồng', 'Bích Vân Tiên Đồng']
];
const XD_TINT = ['94,234,212', '165,243,252', '253,224,71', '251,191,36'];

/* Thoại Tu Tiên-IT: 5 câu yêu cầu giữ nguyên văn, thêm vài câu cùng giọng. */
const XD_LINES = [
  'Sư đệ! Server Production vừa độ kiếp thành công!',
  'Ngự kiếm bắt gói tin nhanh hơn cáp quang!',
  'Hôm nay đạo hữu đã backup database chưa?',
  'Đừng dùng rm -rf khi tâm ma đang trỗi dậy!',
  'Linh khí ở Data Center dồi dào quá!',
  'Ta merge 128 nhánh mà tâm vẫn tĩnh như nước.',
  'Firewall tông môn vững lắm, yêu tinh không lọt đâu.',
  'Ai reset phòng máy mà quên báo? Tâm ma nổi lên rồi kìa!',
  'CI xanh hết rồi, ba ngày an lạc không độ kiếp.',
  'Linh thạch đọc nhanh hơn SSD, chép bằng tia chớp.',
  'Kỷ luật tu tiên: commit mỗi ngày, đừng nợ kiếp.',
  'Muội phi hành tới tầng 7 rồi, sóng Linh Khí vẫn đầy.'
];
const XD_GIFT = [
  'Đồng tâm hiệp lực — bay nhanh hơn nữa đi sư đệ!',
  'Tiếp kiếm khí này, tông môn phù hộ cho ngươi!',
  'Luận đạo xong rồi, mau đi độ kiếp đi kìa!',
  'Giữ tâm thanh tịnh, bug tự nhiên tan.'
];

/* ---------- 2. TRẠNG THÁI ---------- */
const XD = { list: [], pool: [], pi: 0, t: 0, last: 0, buffUntil: 0, tapT: 0,
             sayCd: 0, scene: '', wx: '', drawn: false, hit: null };

for (let i = 0; i < XD_POOL; i++) XD.pool.push({ a: 0, x: 0, y: 0, vx: 0, vy: 0, l: 0, m: 1, r: 2, lo: 0, c: '94,234,212' });

const xdRnd = (a, b) => a + Math.random() * (b - a);
const xdInt = (a, b) => Math.floor(xdRnd(a, b + 1));
const xdPick = arr => arr[Math.floor(Math.random() * arr.length)];
const xdClamp = (v, a, b) => v < a ? a : v > b ? b : v;

/* ---------- 3. TOẠ ĐỘ: hai map cuộn + hai map tĩnh ---------- */
/* _camX là cơ chế chung của STREET (game.js:3664) và XIANXIA (xianxia.js:938),
   còn camera-zoom.js ghi thêm phần kéo tràn vào đó — đọc trực tiếp là theo sát
   cả zoom lẫn pan, không phải tự tính lại. */
function xdCam() {
  if (S.scene === 'STREET') return Math.max(0, window._camX || 0);
  if (S.scene === 'XIANXIA') return Math.max(0, Math.min(XX_CAM_MAX, Math.round(window._camX || 0)));
  return 0;
}
function xdViewW() {
  if (S.scene === 'XIANXIA') return XX_VIEW_W;
  return typeof vsLogicalW === 'function' ? vsLogicalW() : 960;
}
/* Điểm CHÂN người chơi ở KHÔNG GIAN THẾ GIỚI (đúng khuôn bunPlayer() của bunnies). */
function xdPlayer() { return { x: S.p.x + 10 + xdCam(), y: S.p.y + 30 }; }

/* Khu nào được hiện đàn. Ba khu trời mở (Khu 1, Phố Ngoài, Khu 4) bay THƯỜNG
   TRỰC không kể Nắng/Mưa/Matrix/Tuyết/☯️Linh Khí — V68 bỏ hẳn khoá thời tiết.
   Ngoài 4 khu bản đồ thì KHÔNG bao giờ (nhà trong, cửa hàng, phòng NOC, Khu 5/6,
   ải, bản đồ dịch chuyển...) vì S.scene không nằm trong XD_BANDS → đàn bị xoá
   ngay ở khung kế tiếp nên không cần fade. */
function xdWanted() { return !!XD_BANDS[S.scene]; }
function xdQiWx() { try { return S.weather === 'xianxia'; } catch (e) { return false; } }

/* ---------- 4. DỰNG ĐÀN ---------- */
/* 12 tên phát từ một bao xáo trộn: gọi đúng pháp bảo trước, hết tên trong họ
   mới mượn tên khác, nên 6-8 con không bao giờ trùng nhau trên màn hình. */
function xdBag() {
  const bag = [];
  for (const g of XD_NAMES) for (const n of g) bag.push(n);
  for (let i = bag.length - 1; i > 0; i--) { const j = xdInt(0, i), t = bag[i]; bag[i] = bag[j]; bag[j] = t; }
  return bag;
}
function xdName(bag, kind) {
  const g = XD_NAMES[kind];
  for (let i = 0; i < bag.length; i++) if (g.indexOf(bag[i]) >= 0) return bag.splice(i, 1)[0];
  return bag.length ? bag.shift() : xdPick(g);
}
function xdKindBag() {
  const bag = [];
  for (let i = 0; i < XD_COLS; i++) bag.push(i);
  for (let i = bag.length - 1; i > 0; i--) { const j = xdInt(0, i), t = bag[i]; bag[i] = bag[j]; bag[j] = t; }
  return bag;
}
function xdMake(band, hi, b, bag, kbag) {
  /* 4 pháp bảo quay vòng theo bao xáo trộn: 4 con đầu luôn là Kiếm Tu / Linh Hạc
     / Hồ Lô / Tiên Vân khác nhau, từ con thứ 5 (Khu 7) mới lặp lại. */
  if (!kbag.length) kbag.push.apply(kbag, xdKindBag());
  const kind = kbag.shift();
  const d = {
    kind, name: xdName(bag, kind), band: hi ? 'hi' : 'lo', h: xdRnd(XD_H[0], XD_H[1]),
    x: xdRnd(b.x0, b.x1), y: xdRnd(hi ? b.hi[0] : b.lo[0], hi ? b.hi[1] : b.lo[1]),
    dir: Math.random() < .5 ? -1 : 1, spd: xdRnd(26, 46),
    ph: xdRnd(0, 6.283), freq: xdRnd(1.1, 1.9),
    lean: 0, vx: 0, px: 0, feet: 0, salute: 0, cd: 0, say: '', sayT: 0, tr: 0,
    orbit: false, cx: 0, cy: 0, rx: 0, ry: 0, ang: 0, w: 0
  };
  /* Dải thấp ở Khu 7 lượn VÒNG quanh sân bạch ngọc; các khu khác và dải cao
     trượt dài theo trục x cho có cảm giác ngang qua cả con phố/dải núi. */
  if (!hi && band === 'XIANXIA' && Math.random() < .6) {
    const o = xdPick(b.orbits);
    d.orbit = true; d.cx = o[0]; d.cy = o[1]; d.rx = o[2]; d.ry = o[3];
    d.ang = xdRnd(0, 6.283); d.w = (Math.random() < .5 ? -1 : 1) * xdRnd(.22, .40);
    d.x = d.cx + Math.cos(d.ang) * d.rx; d.y = d.cy + Math.sin(d.ang) * d.ry;
  } else if (!hi && Math.random() < .35) {
    const o = xdPick(b.orbits);
    d.orbit = true; d.cx = o[0]; d.cy = o[1] * .82; d.rx = o[2] * .7; d.ry = o[3] * .6;
    d.ang = xdRnd(0, 6.283); d.w = (Math.random() < .5 ? -1 : 1) * xdRnd(.18, .34);
    d.x = d.cx + Math.cos(d.ang) * d.rx; d.y = d.cy + Math.sin(d.ang) * d.ry;
  }
  d.px = d.x;
  return d;
}
function xdSpawn() {
  const b = XD_BANDS[S.scene];
  XD.list = [];
  if (!b) return;
  const qi = xdQiWx();
  /* Khu đông người (Khu 7 hoặc cả bản đồ đang bật ☯️ Linh Khí): 6-8 con rải cả
     hai tầng. Ba khu mở còn lại: đúng 3-4 con và chỉ tầng cao (deck). */
  const n = (qi || S.scene === 'XIANXIA') ? xdInt(6, 8) : xdInt(b.n[0], b.n[1]);
  const twoTier = !b.deck || qi;
  const bag = xdBag(), kbag = xdKindBag();
  for (let i = 0; i < n; i++) XD.list.push(xdMake(S.scene, !twoTier || i % 2 === 0, b, bag, kbag));
  for (const p of XD.pool) p.a = 0;
  XD.scene = S.scene; XD.wx = S.weather || '';
}
function xdHerd() {
  if (!xdWanted()) { if (XD.list.length) { XD.list = []; XD.scene = ''; } return null; }
  if (XD.scene !== S.scene || XD.wx !== (S.weather || '')) xdSpawn();
  return XD.list;
}

/* ---------- 5. HẠT: POOL CỐ ĐỊNH 100, ghi đè vòng tròn ---------- */
function xdPuff(x, y, vx, vy, lo, c) {
  const p = XD.pool[XD.pi];
  XD.pi = (XD.pi + 1) % XD_POOL;
  p.a = 1; p.x = x; p.y = y; p.vx = vx; p.vy = vy;
  p.m = xdRnd(.5, .85); p.l = p.m; p.r = xdRnd(1.6, 3.4); p.lo = lo; p.c = c;
}
function xdPuffStep(dt) {
  for (const p of XD.pool) {
    if (!p.a) continue;
    p.l -= dt;
    if (p.l <= 0) { p.a = 0; continue; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 5 * dt;
  }
}
function xdPuffDraw(lo) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of XD.pool) {
    if (!p.a || (p.lo ? 1 : 0) !== (lo ? 1 : 0)) continue;
    const u = p.l / p.m;
    ctx.fillStyle = 'rgba(' + p.c + ',' + (u * .5).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (.4 + u * .9), 0, 6.2832); ctx.fill();
  }
  ctx.restore();
}

/* ---------- 6. BƯỚC CHẠY ---------- */
function xdStep() {
  const now = performance.now();
  /* dt ÂM (nguồn thời gian bị reset/đông cứng khi tab nền) sẽ kéo đàn NGƯỢC
     về biên và làm hạt sống lại, nên khoá về [0, 0.05] chứ không min một chiều. */
  const dt = xdClamp((now - (XD.last || now)) / 1000, 0, .05);
  XD.last = now;
  XD.t += dt;
  if (XD.sayCd > 0) XD.sayCd -= dt;
  const herd = xdHerd();
  if (!herd || !IMG.xianxiaDisciples) return;
  const b = XD_BANDS[S.scene], pl = xdPlayer();

  for (const d of herd) {
    if (d.cd > 0) d.cd = Math.max(0, d.cd - dt);
    if (d.sayT > 0) d.sayT = Math.max(0, d.sayT - dt);
    if (d.salute > 0) d.salute = Math.max(0, d.salute - dt);
    const slow = d.salute > 0 ? .22 : 1;
    if (d.orbit) {
      d.ang += d.w * dt * slow;
      const nx = d.cx + Math.cos(d.ang) * d.rx;
      d.y = d.cy + Math.sin(d.ang) * d.ry;
      d.dir = nx >= d.x ? 1 : -1;
      d.x = nx;
    } else {
      d.x += d.dir * d.spd * slow * dt;
      if (d.x < b.x0) { d.x = b.x0; d.dir = 1; }
      else if (d.x > b.x1) { d.x = b.x1; d.dir = -1; }
    }
    d.vx = dt > 0 ? (d.x - d.px) / dt : 0;
    d.px = d.x;
    /* Nghiêng người = vận tốc thật (kể cả khi quay vòng), không phải dir,
       nên lúc chạm biên đổi hướng thân tự nghiêng về phía mới rất tự nhiên. */
    const tgt = xdClamp(d.vx / 260, -.17, .17) + Math.sin(XD.t * d.freq + d.ph) * .025;
    d.lean += (tgt - d.lean) * Math.min(1, dt * 5);
    d.feet = d.y + Math.sin(XD.t * d.freq + d.ph) * 8;

    /* nhả vệt kiếm khí / hạt linh khí phía sau pháp bảo */
    d.tr -= dt;
    if (d.tr <= 0 && Math.abs(d.x - xdCam() - xdViewW() / 2) < xdViewW() * .8) {
      d.tr = .08;
      xdPuff(d.x - d.dir * d.h * .46, d.feet - d.h * .16,
        -d.dir * xdRnd(6, 20) + d.vx * .25, xdRnd(-7, 5), d.band === 'lo', XD_TINT[d.kind]);
    }
  }
  xdPuffStep(dt);

  /* [E]: chỉ nhận khi KHÔNG có mục tiêu nào khác (trạm, cổng, tiệm...) —
     targetAct là biến lexical của engine.js:971, ghi được từ script khác. */
  if (!targetAct && !xdCut()) {
    let best = null, bd = XD_NEAR;
    for (const d of herd) {
      const dist = Math.hypot(d.x - pl.x, d.feet - pl.y);
      if (dist < bd) { bd = dist; best = d; }
    }
    XD.hit = best;
    if (best) targetAct = { t: 'xd', txt: '[E] ⚔️ LUẬN ĐẠO · ' + best.name };
  } else XD.hit = null;

  /* thoại gần: 110px, tính cả khi người chơi ngự kiếm bay lướt qua */
  if (XD.sayCd <= 0) {
    for (const d of herd) {
      if (d.sayT > 0) continue;
      if (Math.hypot(d.x - pl.x, d.feet - pl.y) > XD_NEAR) continue;
      d.say = xdPick(XD_LINES); d.sayT = XD_SAY_SEC;
      XD.sayCd = XD_SAY_CD;
      break;
    }
  }
}
function xdCut() { return typeof XX_CUT !== 'undefined' && XX_CUT; }

/* ---------- 7. VẼ ---------- */
function xdShadow(d) {
  const gy = XD_BANDS[S.scene].ground;
  const k = xdClamp(1 - (gy - d.feet) / 420, .3, 1);
  ctx.save();
  ctx.fillStyle = 'rgba(12,32,38,' + (0.16 * k).toFixed(3) + ')';
  ctx.beginPath();
  ctx.ellipse(d.x, gy, d.h * .42 * k, d.h * .13 * k, 0, 0, 6.2832);
  ctx.fill();
  ctx.restore();
}
/* Cắt ô theo CHÍNH kích thước ảnh nạp, không tin hằng số: sheet đổi khổ (bake
   lại, WebP → PNG) là runtime tự theo, không lệch ô. */
function xdCell() {
  const img = IMG.xianxiaDisciples;
  const sw = img && img.width ? Math.round(img.width / XD_COLS) : XD_CW;
  return { sw, sh: img && img.height ? img.height : XD_CH };
}
function xdSprite(d) {
  const img = IMG.xianxiaDisciples;
  const c = xdCell();
  const k = d.h / XD_INK, cw = c.sw * k, ch = c.sh * k;
  const cy = d.feet - d.h / 2;
  let rot = d.lean, lift = 0;
  if (d.salute > 0) {
    const u = 1 - d.salute / 1.15;
    rot = -d.dir * 6.2832 * u;
    lift = Math.sin(u * 3.1416) * 12;
  }
  ctx.save();
  ctx.translate(d.x, cy - lift);
  ctx.rotate(rot);
  if (d.dir > 0) ctx.scale(-1, 1);          // nét gốc quay TRÁI, giống sheet người
  ctx.drawImage(img, d.kind * c.sw, 0, c.sw, c.sh, -cw / 2, -d.h / 2 - (XD_FOOT - XD_INK) * k, cw, ch);
  ctx.restore();
}
function xdTag(d) {
  if (typeof hvCap !== 'function') return;
  ctx.save();
  hvCap(ctx, d.x, d.feet + 4, d.name, {
    font: '700 9.5px ', h: 15, r: 7, pad: 11, blur: 8, olw: 2.6,
    bg: 'rgba(6,30,26,.86)', rim: 'rgba(110,231,183,.55)', fg: '#dff7ec'
  });
  ctx.restore();
}
function xdPrompt(d) {
  if (typeof hvCap !== 'function') return;
  const txt = d.cd > 0 ? '⏳ ' + Math.ceil(d.cd) + 's' : '[E] ⚔️ Luận Đạo';
  ctx.save();
  hvCap(ctx, d.x, d.feet - d.h - 22, txt, {
    font: 'bold 9.5px ', h: 15, r: 7, pad: 11, blur: 8, olw: 2.6,
    bg: d.cd > 0 ? 'rgba(30,26,10,.86)' : 'rgba(250,204,21,.92)',
    rim: d.cd > 0 ? 'rgba(253,224,71,.5)' : 'rgba(120,72,4,.9)',
    fg: d.cd > 0 ? '#fde68a' : '#0f172a'
  });
  ctx.restore();
}
function xdBubble(d) {
  if (!d.say || d.sayT <= 0) return;
  ctx.save();
  ctx.font = '700 10.5px ' + (typeof IZF !== 'undefined' ? IZF : 'sans-serif');
  const L = (typeof sayLines === 'function' ? sayLines(d.say, 150) : [d.say]).slice(0, 2);
  let tw = 0; for (const s of L) tw = Math.max(tw, ctx.measureText(s).width);
  const w = tw + 16, hh = 8 + L.length * 12;
  const cam = xdCam(), vw = xdViewW();
  const bx = xdClamp(d.x - w / 2, cam + 6, cam + vw - 6 - w);
  const by = Math.max(2, d.feet - d.h - 40 - hh);
  ctx.globalAlpha = Math.min(1, d.sayT * 2.5);
  if (typeof izb === 'function') izb(bx, by, w, hh, 8, '#fffdf4');
  ctx.fillStyle = '#1e293b'; ctx.textAlign = 'center';
  for (let i = 0; i < L.length; i++) ctx.fillText(L[i], bx + w / 2, by + 14 + i * 12);
  ctx.textAlign = 'left';
  ctx.restore();
}
/* Một lượt vẽ N con: bóng -> hạt -> thân -> tên. `lo` chọn đúng nhóm hạt của
   dải đó (pool ghi cờ lo lúc nhả) để vệt kiếm khí dải thấp không bay lên tận
   trời của dải cao. */
function xdPass(list, lo) {
  if (!list.length) return;
  for (const d of list) xdShadow(d);
  xdPuffDraw(lo);
  for (const d of list) xdSprite(d);
  for (const d of list) xdTag(d);
}
/* Nhãn [E] + bong bóng thoại để MUỐN SAU CÙNG của toàn cảnh: đặt trong lượt
   xếp lớp thì bị nhân vật hoặc nóc nhà đè mất, mà thiếu nó thì người chơi
   không biết mình đang đứng cạnh ai. Riêng Khu 1 thì engine.js đã in sẵn nhãn
   [E] ngay trên đầu người chơi (nó vẽ cuối render, không bị cảnh nào che), nên
   bỏ quả vàng của mình ở đó kẻo hai nhãn một chuyện; chỉ giữ viên ⏳ hồi cooldown. */
function xdLabelPass() {
  for (const d of XD.list) {
    if (d === XD.hit && (d.cd > 0 || S.scene !== 'WORLD')) xdPrompt(d);
    xdBubble(d);
  }
}

/* Dải THẤP: chen vào đúng giữa lúc vẽ nhân vật để con nào cao hơn chân người
   chơi thì nằm SAU (bị người chơi đè), con thấp hơn nằm TRƯỚC. */
const _xdOldSprite = drawSprite;
drawSprite = function (x, y, r) {
  if (r !== 'p' || xdCut() || !IMG.xianxiaDisciples) return _xdOldSprite.apply(this, arguments);
  const herd = XD.list;
  if (!herd.length || XD.scene !== S.scene) return _xdOldSprite.apply(this, arguments);
  const pfy = y + 30, lo = [];
  for (const d of herd) if (d.band === 'lo') lo.push(d);
  if (!lo.length) return _xdOldSprite.apply(this, arguments);
  const back = lo.filter(d => d.feet <= pfy), front = lo.filter(d => d.feet > pfy);
  const cam = xdCam();
  XD.drawn = true;
  ctx.save(); ctx.translate(-cam, 0); xdPass(back, true); ctx.restore();
  _xdOldSprite.apply(this, arguments);
  ctx.save(); ctx.translate(-cam, 0); xdPass(front, true); ctx.restore();
};

/* Dải CAO + phần dự phòng: vẽ sau toàn cảnh, vẫn trong thế giới, dưới HUD/modal
   (HUD là DOM nên canvas không bao giờ đè được; modal vẽ bằng DOM+z-index). */
const _xdOldRender = render;
render = function () {
  XD.drawn = false;
  _xdOldRender.apply(this, arguments);
  if (xdCut() || !IMG.xianxiaDisciples || XD.scene !== S.scene) return;
  try {
    const cam = xdCam();
    ctx.save(); ctx.translate(-cam, 0);
    if (!XD.drawn) xdPass(XD.list.filter(d => d.band === 'lo'), true);
    xdPass(XD.list.filter(d => d.band === 'hi'), false);
    xdLabelPass();
    ctx.restore();
  } catch (e) {}
};

/* ---------- 8. LUẬN ĐẠO: thưởng + buff ---------- */
function xdBuffOn() { return performance.now() < XD.buffUntil; }
function xdSay(d, txt) { d.say = txt; d.sayT = XD_SAY_SEC; }
function xdQi() {
  try { return (window.XIANXIA_SHOP && XIANXIA_SHOP.st()) || null; } catch (e) { return null; }
}
function xdTalk(d) {
  if (!d) return;
  if (d.cd > 0) { xdSay(d, 'Sư huynh vừa luận đạo xong… còn ' + Math.ceil(d.cd) + ' giây nữa.'); return; }
  d.cd = XD_CD; d.salute = 1.15;
  /* Quà CỐ ĐỊNH theo yêu cầu: +25 Tu Vi, +40 Coin. Linh Lực Đan Điền là phần
     THƯỞNG THÊM khi đã mở đan điền, không thay thế coin. */
  if (typeof addXP === 'function') addXP(XD_XP);
  if (typeof addCoin === 'function') addCoin(XD_COIN);
  let gift = '+' + XD_XP + ' Tu Vi · +' + XD_COIN + ' Coin';
  const st = xdQi();
  if (st && st.dd > 0) {
    const mx = typeof XIANXIA_SHOP.maxQi === 'function' ? XIANXIA_SHOP.maxQi() : 100;
    st.qi = Math.min(mx, (st.qi || 0) + 20);
    if (typeof XIANXIA_SHOP.save === 'function') XIANXIA_SHOP.save();
    gift += ' · +20 Linh Lực Đan Điền';
  }
  XD.buffUntil = performance.now() + XD_BUFF_SEC * 1000;
  xdSay(d, xdPick(XD_GIFT));
  if (typeof showToast === 'function') showToast('⚔️ ' + d.name + ' luận đạo: ' + gift);
  if (typeof showBanner === 'function')
    showBanner('☯️ ĐỒNG MÔN HỘ PHÁP', '+15% bay & chạy trong 20 giây', 'Đồng môn cùng tông môn phù hộ', 'violet');
  try { if (typeof chord === 'function') chord([659, 880, 1319]); else if (typeof beep === 'function') beep(880); } catch (e) {}
  try { if (typeof updateBuffBar === 'function') updateBuffBar(); } catch (e) {}
}

/* Bấm/chạm trực tiếp lên đồng môn đang bay — cùng phép đổi toạ độ của
   bunnies.js:420 (rect đã gồm scale của fitApp LẪN transform zoom của #cv). */
function xdTap(ev) {
  try {
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    if (!IMG.xianxiaDisciples || !XD.list.length || XD.scene !== S.scene || xdCut()) return;
    if (typeof anyCtlModalOpen === 'function' && anyCtlModalOpen()) return;
    if (typeof openModalEl === 'function' && openModalEl()) return;
    const now = performance.now();
    if (now - XD.tapT < XD_TAP_MS) return;
    const r = cv.getBoundingClientRect();
    if (r.width < 60 || r.height < 40) return;
    const p = (ev.touches && ev.touches[0]) || ev;
    const lw = xdViewW();
    const sx = (p.clientX - r.left) * lw / r.width, sy = (p.clientY - r.top) * 600 / r.height;
    XD.tapT = now;
    const wx = sx + xdCam();
    const cell = xdCell();
    let hit = null;
    for (const d of XD.list) {
      const cw = d.h * cell.sw / XD_INK;
      if (Math.abs(wx - d.x) > cw * .42) continue;
      if (sy < d.feet - d.h - 6 || sy > d.feet + 6) continue;
      if (!hit || d.feet > hit.feet) hit = d;
    }
    if (hit) xdTalk(hit);
  } catch (e) {}
}
if (typeof cv !== 'undefined' && cv) cv.addEventListener('pointerdown', xdTap);

/* [E]: wrapper ngoài cùng nên thắng mọi nhánh nuốt của xianxia.js:1198. */
const _xdOldAct = doAction;
doAction = function () {
  if (targetAct && targetAct.t === 'xd') { xdTalk(XD.hit); return; }
  return _xdOldAct.apply(this, arguments);
};

/* +15% buff: nhân tiếp vào chuỗi cafeSpd (xianxia.js ×1.3, xianxia-shop.js ×1.45). */
if (typeof cafeSpd === 'function') {
  const _xdOldCafe = cafeSpd;
  cafeSpd = function () { return _xdOldCafe.apply(this, arguments) * (xdBuffOn() ? XD_BUFF_SPD : 1); };
}

/* Chip ☯️ trên dải buff — gắn SAU bản gốc vì bản gốc rebuild innerHTML khi buffSig đổi. */
if (typeof updateBuffBar === 'function') {
  const _xdOldBuff = updateBuffBar;
  updateBuffBar = function () {
    _xdOldBuff.apply(this, arguments);
    const bar = document.getElementById('buff-bar');
    if (!bar) return;
    let chip = bar.querySelector('.xd-boost');
    const left = Math.ceil((XD.buffUntil - performance.now()) / 1000);
    if (left <= 0) { if (chip) chip.remove(); return; }
    if (!chip) { chip = document.createElement('span'); chip.className = 'buff-chip xd-boost'; bar.appendChild(chip); }
    chip.setAttribute('data-tip', '☯️ Đồng Môn Hộ Pháp +15% bay/chạy · còn ' + left + 's');
    chip.textContent = '☯️';
    bar.classList.remove('hidden');
  };
}

/* ---------- 9. ĐIỂM NỐI ---------- */
const _xdOldUpd = update;
update = function () { _xdOldUpd.apply(this, arguments); try { xdStep(); } catch (e) {} };

/* Mặt nạ cho DevTools/test: window.XD_DISCIPLES */
window.XD_DISCIPLES = {
  st: XD, list: () => XD.list, pool: XD.pool, bands: XD_BANDS, names: XD_NAMES, lines: XD_LINES,
  wanted: xdWanted, spawn: xdSpawn, step: xdStep, talk: xdTalk, cam: xdCam, viewW: xdViewW,
  player: xdPlayer, buffOn: xdBuffOn, buffSec: () => Math.max(0, (XD.buffUntil - performance.now()) / 1000),
  near: XD_NEAR, cd: XD_CD, poolMax: XD_POOL, geo: { cw: XD_CW, ch: XD_CH, ink: XD_INK, foot: XD_FOOT, h: XD_H }
};
