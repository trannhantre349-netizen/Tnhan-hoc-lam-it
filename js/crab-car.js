/* ============================================================
   js/crab-car.js — V76 🦀 XE CUA CÔNG NGHỆ (phương tiện lái được)

   ADD-ONLY: không sửa engine.js/game.js. Bọc drawSprite (engine.js:1540 — mọi
   cảnh ngoài trời vẽ người qua nó) nên toạ độ nhận vào ĐÚNG HỆ của cảnh:
   STREET đã cộng camX sẵn ở game.js:3473, cấm cộng thêm. Bọc update y hệt
   skins.js:243 để đọc hướng (game chỉ lưu S.p.dir trái/phải).
   Ảnh: baked/crab_car.png 1536x512 = 3 ô 512 (node tools/bake-trans.cjs
   --crab) — ô 0 mặt trước, ô 1 mặt sau, ô 2 trở ngang phải + lật -1 khi trái.
   Tiền tố CRAB_/crab: game.js đã ăn mất CC_/cc cho hộp Tạo Nhân Vật (ccSafe,
   ccRender, CC_CSS…). Khóa it_crab_car_v1 — save-backup.js quét cả localStorage
   nên tự được sao lưu theo hồ sơ.
   ============================================================ */

/* ---------- 1. TRẠNG THÁI ---------- */
const CRAB_KEY = 'it_crab_car_v1';
const CRAB_PRICE = 1500, CRAB_SPD = 1.32, CRAB_D = 76, CRAB_LIFT = 38, CRAB_CELL = 512;
const CRAB_OUT = { WORLD: 1, STREET: 1, LUNAR_BASE: 1, HEAVEN: 1, INPEACE: 1, HELL: 1, XIANXIA: 1, WIN_GRAVEYARD: 1 };
const CRAB_COL = { down: 0, up: 1, right: 2, left: 2 };
let CRAB = null;
const CRAB_RT = { face: 'down', bub: 0, parts: [], last: 0, fx: 0, fy: 0, sc: 1, m: null, down: null, sig: '' };

function crabLoad() {
  try {
    const d = JSON.parse(localStorage.getItem(CRAB_KEY) || 'null');
    if (d && typeof d === 'object') return { own: d.own ? 1 : 0, drive: d.drive ? 1 : 0, rides: +d.rides || 0, secs: +d.secs || 0 };
  } catch (e) {} return { own: 0, drive: 0, rides: 0, secs: 0 };
}
function crabSave() { try { localStorage.setItem(CRAB_KEY, JSON.stringify(CRAB)); } catch (e) {} }
function crabOn() { return !!(CRAB && CRAB.drive); }
function crabOut() { return !!CRAB_OUT[S.scene]; }
function crabBeep(f, t, d, v, lag) {
  if (typeof beep !== 'function') return;
  try { if (lag) setTimeout(() => beep(f, t, d, v), lag); else beep(f, t, d, v); } catch (e) {}
}
function crabToast(m) { if (typeof showToast === 'function') { try { showToast(m); } catch (e) {} } }

/* ---------- 2. +32% TỐC ĐỘ ---------- */
/* Bọc accessor trên S.p.spd thay vì nhân thẳng: saveData() (game.js:843) KHÔNG ghi
   S.p nên giá trị phóng đại không bao giờ rơi xuống file save, và nếu mai mốt có hệ
   thống khác đổi tốc độ gốc thì setter vẫn nhận đúng — con số 1.32 chỉ nhân lúc đọc. */
let CRAB_RAW = 0, CRAB_OBJ = null;
function crabSpdHook() {
  if (typeof S === 'undefined' || !S.p || CRAB_OBJ === S.p) return;
  CRAB_RAW = S.p.spd; CRAB_OBJ = S.p;
  try { Object.defineProperty(S.p, 'spd', { enumerable: true, configurable: true,
    get: function () { return CRAB_RAW * (crabOn() ? CRAB_SPD : 1); }, set: function (v) { CRAB_RAW = v; } }); }
  catch (e) { CRAB_OBJ = null; }
}

/* ---------- 3. LÊN XE / XUỐNG XE / MUA ---------- */
function crabSet(on) {
  if (!CRAB || !CRAB.own) return;
  if (on && !crabOut()) { crabToast('🦀 Xe Cua chỉ chạy trên bản đồ ngoài trời'); crabBeep(180, 'square', .09, .04); return; }
  CRAB.drive = on ? 1 : 0; crabSpdHook(); crabBurst(); if (on) CRAB.rides++; crabSave(); crabHudPaint();
  if (on) { crabBeep(620, 'triangle', .09, .05); crabBeep(900, 'triangle', .1, .05, 90); crabToast('🦀 Lên xe — +32% tốc độ · còi: phím H'); }
  else crabToast('🦀 Xuống xe — tốc độ về bình thường');
}
function crabBuy() {
  if (!CRAB || CRAB.own) return;
  if (typeof S === 'undefined' || S.coin < CRAB_PRICE) {
    crabToast('🦀 Cần ' + CRAB_PRICE + ' Coin — ví đang có ' + (typeof S !== 'undefined' ? S.coin : 0) + ' Coin');
    crabBeep(170, 'square', .12, .04); return;
  }
  CRAB.own = 1; S.coin -= CRAB_PRICE;
  if (typeof syncHUD === 'function') { try { syncHUD(); } catch (e) {} }
  if (typeof saveGame === 'function') { try { saveGame(); } catch (e) {} }
  if (typeof showBanner === 'function') { try { showBanner('🦀 MỞ KHOÁ THÀNH CÔNG', 'XE CUA CÔNG NGHỆ', 'Tốc độ +32% · lướt phản lực cyan · bấm 🦀 để lên xe', 'gold'); } catch (e) {} }
  crabSave(); crabRender(); crabHudPaint();
}
function crabTap() {
  crabCss();
  if (CRAB.own) { crabSet(!crabOn()); return; }
  const m = crabModal();
  /* Bật display:flex TRƯỚC khi render: lúc ẩn mọi số đo layout (clientHeight,
     --shop-h) đều 0 nên cổng compact và ảnh preview đọc sai. */
  m.style.display = 'flex'; crabRender(); crabBeep(700, 'triangle', .07, .04);
}
function crabClose() {
  const m = document.getElementById('crab-modal'); if (m) m.style.display = 'none';
  if (typeof releaseFocus === 'function') { try { releaseFocus(); } catch (e) {} }
}
function crabShown() { const m = document.getElementById('crab-modal'); return !!(m && m.style.display === 'flex'); }
function crabCompact() {
  const app = document.getElementById('app');
  return app ? (parseFloat(getComputedStyle(app).getPropertyValue('--shop-h')) || 520) < 430 : false;
}

/* ---------- 4. HƯỚNG ĐI + HẠT PHẢN LỰC (bọc update) ---------- */
function crabKey(d) {
  try { return (typeof held === 'function' && held(d)) || (typeof touchDir !== 'undefined' && !!touchDir && !!touchDir[d]); } catch (e) { return false; }
}
function crabFace() {
  const u = crabKey('up'), dn = crabKey('down'), l = crabKey('left'), r = crabKey('right');
  if (u && !dn) CRAB_RT.face = 'up';
  else if (dn && !u) CRAB_RT.face = 'down';
  else if (r && !l) CRAB_RT.face = 'right';
  else if (l && !r) CRAB_RT.face = 'left';
  else if (CRAB_RT.face === 'right' || CRAB_RT.face === 'left') CRAB_RT.face = (S.p.dir || 1) > 0 ? 'right' : 'left';
}
/* Ống xả theo hướng: mặt trước phun hai bên càng, mặt sau phun hai họng giữa,
   trở ngang phun đúng đuôi xe. [dx, dy, hướng bay ngang] tính theo pixel thiết kế. */
function crabVent() {
  const f = CRAB_RT.face;
  if (f === 'right') return [[-27, -17, -1]];
  if (f === 'left') return [[27, -17, 1]];
  if (f === 'up') return [[-11, -13, 0], [11, -13, 0]];
  return [[-23, -19, -.4], [23, -19, .4]];
}
function crabSpawn(k) {
  for (const v of crabVent()) {
    CRAB_RT.parts.push({
      x: CRAB_RT.fx + v[0] * k + (Math.random() - .5) * 5, y: CRAB_RT.fy + v[1] * k,
      vx: v[2] * (34 + Math.random() * 46) * k + (Math.random() - .5) * 18, vy: -(16 + Math.random() * 30) * k,
      r: (2.3 + Math.random() * 3.4) * k, t: 0, L: .3 + Math.random() * .32
    });
  }
  if (CRAB_RT.parts.length > 130) CRAB_RT.parts.splice(0, CRAB_RT.parts.length - 130);
}
function crabBurst() {
  const k = CRAB_RT.sc || 1;
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * 6.283, s = (30 + Math.random() * 60) * k;
    CRAB_RT.parts.push({ x: CRAB_RT.fx, y: CRAB_RT.fy - 22 * k, vx: Math.cos(a) * s, vy: Math.sin(a) * s * .55 - 12 * k, r: (2 + Math.random() * 3) * k, t: 0, L: .34 + Math.random() * .3 });
  }
}
function crabMove(dt) {
  const ps = CRAB_RT.parts;
  for (let i = ps.length - 1; i >= 0; i--) {
    const p = ps[i]; p.t += dt;
    if (p.t >= p.L || p.x < -60 || p.x > 1020) { ps.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 34 * dt; p.vx *= 1 - 1.7 * dt;
  }
}
function crabStep() {
  const now = performance.now(), raw = now - (CRAB_RT.last || now); CRAB_RT.last = now;
  const dt = raw > 0 && raw < 250 ? raw / 1000 : .016;
  crabSpdHook();
  if (typeof S === 'undefined' || !S.p) return;
  /* update() chạy mỗi khung kể cả lúc tab ẩn đóng băng rAF → tích luỹ dt, không
     lấy giờ tường; hạt phản lực vì thế không nhảy cóc khi quay lại. */
  crabMove(dt);
  if (CRAB_RT.bub > 0) CRAB_RT.bub -= dt;
  if (CRAB_RT.sig !== S.scene) { CRAB_RT.sig = S.scene; crabHudPaint(); }
  crabFace();
  if (!crabOn()) return;
  if (!crabOut()) { CRAB.drive = 0; crabSave(); crabHudPaint(); crabToast('🦀 Vào nhà/minigame — xe tự đậu, tốc độ về bình thường'); return; }
  CRAB.secs += dt;
  if (S.p.moving && !(typeof openModalEl === 'function' && openModalEl())) crabSpawn(CRAB_RT.sc || 1);
}

/* ---------- 5. CSS NGỌC BÍCH – VÀNG KIM ---------- */
function crabCss() {
  if (document.getElementById('crab-style')) return;
  const s = document.createElement('style'); s.id = 'crab-style';
  /* Thanh cuộn VÀNG KIM 12px thuần ::-webkit-scrollbar — CẤM scrollbar-width /
     scrollbar-color: chạm hai tính đó là Chrome vứt nguyên khối webkit. */
  s.textContent = `
#crab-btn{position:relative;width:26px;height:26px;border-radius:8px;border:1.5px solid #d4af37;cursor:pointer;padding:0;background:linear-gradient(180deg,#0f3d3e,#06181b);color:#fbbf24;font:700 13px "Segoe UI",sans-serif} #crab-btn:hover{background:linear-gradient(180deg,#155e60,#0b2529)} #crab-btn.lock{opacity:.72}
#crab-btn.drive{background:linear-gradient(180deg,#155e60,#0a3a3d);border-color:#22d3ee;box-shadow:0 0 10px rgba(34,211,238,.55)} #crab-btn.drive::after{content:"";position:absolute;top:-3px;right:-3px;width:8px;height:8px;border-radius:50%;background:#22d3ee;border:1px solid #06181b}
#crab-modal{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:92%;max-width:430px;max-height:var(--shop-h,520px);z-index:131;display:none;flex-direction:column;overflow:hidden;border-radius:14px;background:linear-gradient(180deg,#06181b 0%,#0b2529 100%);border:1.5px solid #d4af37;color:#d1fae5;box-shadow:inset 0 0 0 1px rgba(251,191,36,.25),0 12px 36px rgba(0,0,0,.75);font:12.5px "Segoe UI",sans-serif}
#crab-modal .crab-head{display:flex;align-items:center;padding:9px 10px;font:700 14px "Segoe UI",sans-serif;color:#fbbf24;letter-spacing:.3px;background:linear-gradient(90deg,#092c2e,#0f3d3e,#092c2e);border-bottom:1px solid rgba(212,175,55,.55)}
#crab-modal .crab-x{margin-left:auto;width:26px;height:26px;flex:0 0 26px;border:1px solid rgba(212,175,55,.6);border-radius:6px;background:rgba(6,24,27,.6);color:#fbbf24;font:700 14px "Segoe UI",sans-serif;cursor:pointer} #crab-modal .crab-x:hover{background:#d4af37;color:#06181b} #crab-modal .crab-body{padding:9px 10px;overflow-y:auto}
#crab-modal .crab-body::-webkit-scrollbar{width:12px} #crab-modal .crab-body::-webkit-scrollbar-track{background:rgba(6,24,27,.85);border-radius:8px} #crab-modal .crab-body::-webkit-scrollbar-thumb{border-radius:8px;background:linear-gradient(180deg,#eab308,#ca8a04);border:2px solid #06181b;background-clip:padding-box} #crab-modal .crab-body::-webkit-scrollbar-thumb:hover{background:linear-gradient(180deg,#fbbf24,#d4af37);background-clip:padding-box}
#crab-pv{display:block;width:100%;height:84px;border-radius:10px;background:radial-gradient(120% 90% at 50% 70%,#0c3336 0%,#071f23 60%,#05171a 100%);border:1px solid rgba(34,211,238,.35)} .crab-cap{margin-top:4px;text-align:center;font:800 9.5px "Segoe UI",sans-serif;color:#67e8f9;letter-spacing:.4px}
.crab-sp{margin-top:8px;display:flex;flex-direction:column;gap:5px} .crab-row{display:flex;align-items:center;gap:7px;padding:6px 8px;border-radius:9px;background:rgba(20,184,166,.1);border:1px solid rgba(52,211,153,.26);font:700 11px "Segoe UI",sans-serif;color:#c7f5e8}
.crab-row i{font-style:normal;font-size:15px;flex:0 0 20px;text-align:center} .crab-row b{color:#fbbf24} #crab-modal .crab-foot{display:flex;gap:8px;align-items:center;padding:9px 10px;border-top:1px solid rgba(212,175,55,.45);background:rgba(6,24,27,.55);flex-shrink:0}
.crab-go{padding:7px 12px;border-radius:9px;border:1.5px solid #d4af37;cursor:pointer;font:800 12px "Segoe UI",sans-serif;color:#06181b;background:linear-gradient(180deg,#fbbf24,#d4af37);flex-shrink:0} .crab-go:hover{filter:brightness(1.08)} .crab-go.off{background:rgba(15,46,52,.7);color:#5f8f86;border-color:rgba(212,175,55,.3);cursor:default;filter:none}
#crab-modal .crab-stat{flex:1 1 auto;font:700 10.5px "Segoe UI",sans-serif;color:rgba(209,250,229,.72);text-align:right} .crab-note{margin-top:7px;font:700 9.5px "Segoe UI",sans-serif;color:#7fd1b9;line-height:1.55} .crab-note b{color:#fbbf24}
.crab-compact #crab-pv{height:62px} .crab-compact .crab-row{padding:5px 7px;font-size:10.5px} .crab-compact #crab-modal .crab-head{font-size:12.5px;padding:7px 9px}`;
  document.head.appendChild(s);
}

/* ---------- 6. DOM: NÚT HUD + MODAL ---------- */
function crabRail() {
  if (typeof ebRail === 'function') return ebRail();
  let r = document.getElementById('hud-rail');
  if (!r) { r = document.createElement('div'); r.id = 'hud-rail'; r.addEventListener('pointerdown', ev => ev.stopPropagation()); document.getElementById('app').appendChild(r); } return r;
}
function crabHudBtn() {
  const b = document.getElementById('crab-btn'); if (b) return b;
  const n = document.createElement('button'); n.id = 'crab-btn'; n.type = 'button'; n.textContent = '🦀';
  n.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); crabTap(); };
  crabRail().appendChild(n); return n;
}
function crabHudPaint() {
  const b = document.getElementById('crab-btn'); if (!b) return;
  /* Ray ẩn theo #dock-tr: Khu 5 Zen và Khu 6/7/8 dọn HUD nên nút cũng biến mất. */
  const dock = document.getElementById('dock-tr'), r = document.getElementById('hud-rail');
  if (r) r.style.display = (!dock || getComputedStyle(dock).display === 'none') ? 'none' : 'flex';
  b.classList.toggle('drive', crabOn()); b.classList.toggle('lock', !(CRAB && CRAB.own));
  b.title = !(CRAB && CRAB.own) ? '🦀 Xe Cua Công Nghệ — ' + CRAB_PRICE + ' Coin'
    : crabOn() ? '🦀 Đang lái (+32% tốc) — bấm để Xuống xe, còi phím H' : '🦀 Bấm để Lên xe (+32% tốc độ)';
}
function crabModal() {
  let m = document.getElementById('crab-modal'); if (m) return m;
  m = document.createElement('div'); m.id = 'crab-modal'; m.className = 'modal';
  m.innerHTML = '<div class="crab-head">🦀 XE CUA CÔNG NGHỆ<button class="crab-x" data-crab="close">✕</button></div>'
    + '<div class="crab-body"></div><div class="crab-foot"></div>';
  const hit = function (e) { return (e.target && e.target.closest) ? e.target.closest('[data-crab]') : null; };
  m.addEventListener('pointerdown', function (e) { e.stopPropagation(); CRAB_RT.down = hit(e); });
  /* Nút chỉ ăn khi pointerdown và click rơi trên CÙNG NÓ: kéo thanh cuộn vàng rồi
     thả hờ lên [MUA] sẽ thành vô hiệu (khuôn data-dq / data-ipass / data-lc). */
  m.addEventListener('click', function (e) {
    const b = hit(e), down = CRAB_RT.down; CRAB_RT.down = null;
    if (b && b === down) { const a = b.getAttribute('data-crab'); if (a === 'close') crabClose(); else if (a === 'buy') crabBuy(); }
  });
  ['wheel', 'touchstart', 'touchmove'].forEach(function (t) {
    m.addEventListener(t, function (e) { if (e.target && e.target.closest && e.target.closest('.crab-body')) e.stopPropagation(); }, { passive: true });
  });
  document.getElementById('app').appendChild(m); return m;
}
function crabRender() {
  const m = document.getElementById('crab-modal'); if (!m) return;
  const own = !!(CRAB && CRAB.own), coin = (typeof S !== 'undefined' && S.coin) | 0;
  const ph = Math.min(99, Math.floor((CRAB ? CRAB.secs : 0) / 60));
  m.querySelector('.crab-body').innerHTML = '<canvas id="crab-pv"></canvas><div class="crab-cap">MẶT TRƯỚC · MẶT SAU · TRỞ NGANG</div><div class="crab-sp">'
    + '<div class="crab-row"><i>⚡</i><span>Tăng <b>+32% tốc độ</b> di chuyển khi đang lái</span></div>'
    + '<div class="crab-row"><i>💨</i><span>Lướt <b>phản lực cyan</b> sau ống xả, nhún theo nhịp chạy</span></div>'
    + '<div class="crab-row"><i>📣</i><span>Còi <b>“Cạch cạch! Bíp bíp!”</b> — bấm phím <b>H</b> hoặc chạm vào xe</span></div>'
    + '<div class="crab-row"><i>🗺️</i><span>Chạy được <b>8 bản đồ ngoài trời</b>, tự đậu khi vào nhà/minigame</span></div></div>'
    + '<div class="crab-note">' + (own
      ? 'Đã mở khoá · <b>' + CRAB.rides + '</b> lượt lên xe · đã chạy <b>' + ph + '</b> phút. Bấm 🦀 trên HUD để Lên/Xuống xe.'
      : 'Mua một lần <b>' + CRAB_PRICE + ' Coin</b>, giữ vĩnh viễn trong hồ sơ. Xuống xe là tốc độ về đúng mức cũ.') + '</div>';
  m.querySelector('.crab-foot').innerHTML = own
    ? '<button class="crab-go" data-crab="close">ĐÓNG</button><div class="crab-stat">Ví: ' + coin + ' Coin</div>'
    : '<button class="crab-go' + (coin < CRAB_PRICE ? ' off' : '') + '" data-crab="buy">🛒 MUA ' + CRAB_PRICE + ' COIN</button>'
      + '<button class="crab-go off" data-crab="close">ĐÓNG</button><div class="crab-stat">Ví: ' + coin + ' Coin</div>';
  crabPreview();
  const app = document.getElementById('app'); if (app) app.classList.toggle('crab-compact', crabCompact());
}
function crabPreview() {
  const c = document.getElementById('crab-pv'); if (!c) return;
  const d = Math.min(2, window.devicePixelRatio || 1), w = c.clientWidth || 240, h = c.clientHeight || 84;
  c.width = Math.round(w * d); c.height = Math.round(h * d);
  const g = c.getContext('2d'); if (!g) return;
  g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
  const im = IMG.crabCar, D = Math.min(w / 3.1, h); if (!im) return;
  for (let i = 0; i < 3; i++) g.drawImage(im, i * CRAB_CELL, 0, CRAB_CELL, CRAB_CELL, w * (i + .5) / 3 - D / 2, h - D, D, D);
}

/* ---------- 7. VẼ XE TRONG CẢNH ---------- */
/* Co giãn theo đúng hệ số nhân vật của từng cảnh (Khu 6 Quỷ 1.25x, Khu 8 1.2x,
   Khu 5 phối cảnh 0.84–1.0) để cua + người lái không lệch cỡ. */
function crabScale() {
  try {
    if (S.scene === 'HELL' && typeof HL_P_SCALE === 'number') return HL_P_SCALE;
    if (S.scene === 'WIN_GRAVEYARD' && typeof WG_P_SCALE === 'number') return WG_P_SCALE;
    if (S.scene === 'INPEACE' && typeof ipScale === 'function' && typeof IP_FEET_TOP === 'number') return ipScale(Math.max(S.p.y + 30, IP_FEET_TOP));
  } catch (e) {}
  return 1;
}
function crabBob() {
  return S.p.moving ? Math.abs(Math.sin(S.p.step * .3)) * 2.4 : Math.sin(Date.now() / 620) * .7;
}
function crabShadow(g, cx, fy, k) {
  g.save(); g.globalAlpha = .32; g.fillStyle = '#020617'; g.beginPath();
  g.ellipse(cx, fy + 3, 29 * k, 7.6 * k, 0, 0, 6.283); g.fill(); g.restore();
}
function crabBody(g, cx, fy, k, bob) {
  const im = IMG.crabCar, D = CRAB_D * k, col = CRAB_COL[CRAB_RT.face] || 0;
  g.save(); g.translate(cx, fy + 2 - bob * k); if (CRAB_RT.face === 'left') g.scale(-1, 1);
  g.drawImage(im, col * CRAB_CELL, 0, CRAB_CELL, CRAB_CELL, -D / 2, -D, D, D); g.restore();
}
function crabJet(g) {
  if (!CRAB_RT.parts.length) return;
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const p of CRAB_RT.parts) {
    const q = p.t / p.L, r = p.r * (1 + q * 1.8), a = .85 * (1 - q) * (1 - q);
    const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    gr.addColorStop(0, 'rgba(224,255,255,' + a + ')');
    gr.addColorStop(.5, 'rgba(34,211,238,' + (a * .6) + ')');
    gr.addColorStop(1, 'rgba(8,145,178,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, r, 0, 6.283); g.fill();
  }
  g.restore();
}
function crabBubble(g, cx, fy, k) {
  if (CRAB_RT.bub <= 0) return;
  const txt = 'Cạch cạch! Bíp bíp! 🦀';
  g.save(); g.globalAlpha = Math.min(1, CRAB_RT.bub / .25);
  g.font = 'bold ' + Math.round(11 * k) + 'px ' + (typeof IZF !== 'undefined' ? IZF : 'sans-serif');
  const w = g.measureText(txt).width + 14 * k, h = 20 * k, y = fy - (CRAB_D + 24) * k;
  g.fillStyle = 'rgba(255,255,255,.95)';
  g.beginPath(); g.roundRect(cx - w / 2, y, w, h, 7 * k); g.fill();
  g.beginPath(); g.moveTo(cx - 6 * k, y + h - 1); g.lineTo(cx + 5 * k, y + h - 1); g.lineTo(cx - 1 * k, y + h + 8 * k); g.closePath(); g.fill();
  g.fillStyle = '#0b2529'; g.textAlign = 'center'; g.fillText(txt, cx, y + 14 * k);
  g.restore(); g.textAlign = 'left';
}
function crabHorn() {
  if (!crabOn()) return;
  CRAB_RT.bub = 1.5;
  crabBeep(1180, 'square', .05, .05); crabBeep(1180, 'square', .05, .05, 90);
  crabBeep(760, 'sawtooth', .13, .045, 230); crabBeep(980, 'sawtooth', .13, .045, 380);
}

/* Vẽ trong drawSprite: THÂN XE trước, NGƯỜI LÁI sau nên bóng của người rơi đúng
   xuống mui như bóng tiếp xúc, chân khuất ẩn sau vỏ cua. */
const _crabOldSpr = drawSprite;
drawSprite = function (x, y, r) {
  if (r !== 'p' || !crabOn() || !IMG.crabCar) return _crabOldSpr.apply(this, arguments);
  const k = crabScale(), bob = crabBob(), cx = x + 10, fy = y + 30;
  CRAB_RT.sc = k; CRAB_RT.fx = cx; CRAB_RT.fy = fy;
  try { const t = ctx.getTransform(); CRAB_RT.m = [t.a, t.b, t.c, t.d, t.e, t.f]; } catch (e) { CRAB_RT.m = null; }
  crabShadow(ctx, cx, fy, k); crabJet(ctx); crabBody(ctx, cx, fy, k, bob);
  _crabOldSpr.call(this, x, y - (CRAB_LIFT + bob) * k, r); crabBubble(ctx, cx, fy, k);
};

const _crabOldUpd = update;
update = function () { _crabOldUpd.apply(this, arguments); try { crabStep(); } catch (e) {} };

/* ---------- 8. CHẠM VÀO XE + PHÍM H ---------- */
/* Bỏ pixel không gian THIẾT KẾ qua ma trận ctx ghi lúc vẽ: zoom/widescreen có
   co giãn tới đâu thì phép nhân cv.width/rect.width vẫn đúng. */
function crabPoint(e) {
  const cv = document.getElementById('cv'), m = CRAB_RT.m;
  if (!cv || !m || !m[0]) return null;
  const rc = cv.getBoundingClientRect();
  if (!rc.width || !rc.height) return null;
  const bx = (e.clientX - rc.left) * cv.width / rc.width, by = (e.clientY - rc.top) * cv.height / rc.height;
  const det = m[0] * m[3] - m[1] * m[2];
  if (!det) return null;
  return [((bx - m[4]) * m[3] - (by - m[5]) * m[2]) / det, ((by - m[5]) * m[0] - (bx - m[4]) * m[1]) / det];
}
function crabBind() {
  const cv = document.getElementById('cv');
  if (!cv || cv.__crabBind) return;
  cv.__crabBind = 1;
  cv.addEventListener('pointerdown', function (e) {
    if (!crabOn()) return;
    const p = crabPoint(e); if (!p) return;
    const w = CRAB_D * CRAB_RT.sc * .52;
    if (Math.abs(p[0] - CRAB_RT.fx) < w && p[1] > CRAB_RT.fy - CRAB_D * CRAB_RT.sc && p[1] < CRAB_RT.fy + 12) crabHorn();
  });
  window.addEventListener('keydown', function (e) {
    if (e.code !== 'KeyH' || e.repeat) return;
    try { if (typeof isTypingField === 'function' && isTypingField(document.activeElement)) return; } catch (err) {}
    crabHorn();
  });
}

/* ---------- 9. MÓC NỐI + KHỞI ĐỘNG ---------- */
function crabHooks() {
  /* confirmResetGame xoá luôn khóa phụ: game.js boot gọi bản CHƯA bọc nên chỉ
     kịp lúc người chơi bấm Đặt Lại, đúng khuôn __lcResetHook. */
  if (typeof confirmResetGame !== 'function' || window.__crabResetHook) return;
  window.__crabResetHook = 1;
  const oldR = confirmResetGame;
  const wr = function () { try { localStorage.removeItem(CRAB_KEY); } catch (e) {} return oldR.apply(this, arguments); };
  for (const k in oldR) if (/Hooked$/.test(k)) wr[k] = oldR[k];
  wr.__crabResetHook = 1;
  confirmResetGame = wr;
}

CRAB = crabLoad();
if (CRAB.drive && (!CRAB.own || typeof S === 'undefined' || !CRAB_OUT[S.scene])) CRAB.drive = 0;
crabCss(); crabHudBtn(); crabHudPaint(); crabSpdHook(); crabBind(); crabHooks();
window.CRAB_CAR = { s: CRAB, rt: CRAB_RT, on: crabOn, set: crabSet, buy: crabBuy, out: CRAB_OUT };
