/* ============================================================================
   RƯƠNG CÔNG NGHỆ MAY MẮN — js/lucky-crate.js   (ADD-ONLY, thuần Vanilla)
   ----------------------------------------------------------------------------
   Nút 🎁 trên #hud-rail (ẩn cùng #dock-tr ở Khu 5 Zen / Khu 6-7-8) mở bảng rương:
   1 lượt MIỄN PHÍ mỗi ngày (reset theo YYYY-MM-DD thật) + mở tiếp bằng 350 Coin.
   Sáu phần thưởng quay có trọng số (x2 EXP, TỐC ĐỘ, COIN 200-800, LINH THẠCH,
   LINH ĐAN, KHO BỔNG THẦN THOẠI); sau 8 lượt liền chưa nổ Thần Thoại thì lượt kế
   chắc nổ — bộ đếm "Độ may" hiện cho người chơi. Rung + bật nắp + tia sáng vẽ
   Canvas 2D theo nhịp render() (tab ẩn nghỉ theo game, không setInterval riêng).
   Không đụng saveData/engine.js; khóa riêng it_lucky_crate_v1 nên save-backup tự chép.
   ============================================================================ */

/* ---------- 1. KHO LƯU & TRẠNG THÁI ---------- */
const LC_KEY = 'it_lucky_crate_v1';
const LC_PRICE = 350;        // Coin cho một lượt mở thêm
const LC_BOOST = 180000;     // 3 phút, mốc epoch-ms đúng khuôn BOOST.xp/spd
const LC_PITY = 8;           // số lượt liền chưa nổ Thần Thoại -> lượt sau chắc nổ
let LC = null;
/* LC_RT = trạng thái chạy KHÔNG lưu: pha, tiến độ 0..1, kim giây, danh sách tia. */
const LC_RT = {
  down: null, sig: '', kind: '', pick: null, rw: null, got: '', spokes: null,
  phase: '', ph: 0, clk: 0, last: 0, busy: false
};

function lcLoad() {
  const z = { day: '', opens: 0, pity: 0, best: '', hist: [] };
  try {
    const o = JSON.parse(localStorage.getItem(LC_KEY) || 'null');
    if (o && typeof o === 'object') {
      z.day = String(o.day || ''); z.opens = o.opens | 0; z.pity = o.pity | 0;
      z.best = String(o.best || ''); z.hist = Array.isArray(o.hist) ? o.hist.slice(0, 8) : [];
    }
  } catch (e) { return { day: '', opens: 0, pity: 0, best: '', hist: [] }; }
  return z;
}
function lcSave() { try { localStorage.setItem(LC_KEY, JSON.stringify(LC)); } catch (e) {} }
function lcDay(ts) { const d = new Date(ts || Date.now()); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function lcFreeLeft() { return !!LC && LC.day !== lcDay(); }

/* ---------- 2. BẢNG THƯỞNG (w = trọng số, tổng 100) ---------- */
const LC_RW = [
  { id: 'xp', ic: '☕', w: 22, cl: 'hiem', tr: 'HIẾM', t: 'BÙA x2 EXP', d: 'Nhân đôi mọi nguồn điểm EXP trong 3 phút.' },
  { id: 'coin', ic: '🪙', w: 20, cl: 'thuong', tr: 'THƯỜNG', t: 'TÚI COIN MAY MẮN', d: 'Nhận ngay 200 – 800 Coin.' },
  { id: 'spd', ic: '⚡', w: 20, cl: 'hiem', tr: 'HIẾM', t: 'GIÀY TỐC ĐỘ', d: 'Đẩy nhanh bước chạy trong 3 phút.' },
  { id: 'thach', ic: '💎', w: 16, cl: 'thuong2', tr: 'THƯỢNG', t: 'MỎ LINH THẠCH', d: '+2 Linh Thạch cho kho Tàng Bảo Các.' },
  { id: 'dan', ic: '💊', w: 16, cl: 'thuong2', tr: 'THƯỢNG', t: 'HỒ LÔ LINH ĐAN', d: '+1 Bồi Nguyên Đan (Linh Đan).' },
  { id: 'boss', ic: '🐲', w: 6, cl: 'boss', tr: 'THẦN THOẠI', t: 'KHO BỔNG CÔNG NGHỆ', d: '+1200 Coin · +3 Linh Thạch · +2 Linh Đan.' }
];
const LC_BY = {}; for (const r of LC_RW) LC_BY[r.id] = r;
const LC_RANK = { thuong: 1, thuong2: 2, hiem: 3, boss: 4 };

function lcRoll() {
  if (LC.pity >= LC_PITY) return LC_BY.boss;
  let sum = 0; for (const r of LC_RW) sum += r.w;
  let x = Math.random() * sum;
  for (const r of LC_RW) { x -= r.w; if (x < 0) return r; }
  return LC_RW[0];
}
/* Linh Thạch/Linh Đan thuộc js/xianxia-shop.js — thiếu file đó thì đổi ra Coin
   (giá theo quầy Tàng Bảo Các) để người chơi không mất lượt đã trả. */
function lcXian(n, m) {
  try {
    if (typeof XS !== 'undefined' && XS && typeof xsSave === 'function') {
      XS.thach = (XS.thach | 0) + n; XS.dan = Math.max(0, (XS.dan | 0) + m); xsSave();
      return '+' + n + ' Linh Thạch · +' + m + ' Linh Đan';
    }
  } catch (e) {}
  const c = n * 150 + m * 350;
  if (typeof addCoin === 'function') addCoin(c);
  return '+' + c + ' Coin (chưa mở được Tàng Bảo Các)';
}
/* Trả về mô tả thật đã trao — luôn đi qua addCoin/BOOST của engine nên ăn đủ
   hệ số đang bật và hiện trên HUD ⚡/☕ của game. */
function lcGive(r) {
  try {
    const end = Date.now() + LC_BOOST;
    if (r.id === 'xp') { BOOST.xp = Math.max(BOOST.xp, end); return 'x2 EXP suốt 3 phút'; }
    if (r.id === 'spd') { BOOST.spd = Math.max(BOOST.spd, end); return '+20% tốc chạy suốt 3 phút'; }
    if (r.id === 'coin') { const n = 200 + ((Math.random() * 601) | 0); addCoin(n); return '+' + n + ' Coin'; }
    if (r.id === 'thach') return lcXian(2, 0);
    if (r.id === 'dan') return lcXian(0, 1);
    if (typeof addCoin === 'function') addCoin(1200);
    return '+1200 Coin · ' + lcXian(3, 2);
  } catch (e) { return 'quà đã trao'; }
}
function lcToast(t) { if (typeof showToast === 'function') { try { showToast(t); } catch (e) {} } }
function lcBeep(f) { if (typeof beep === 'function') { try { beep(f, 'triangle', .12, .045); } catch (e) {} } }

/* ---------- 3. CHU KỲ MỞ RƯƠNG ---------- */
function lcStart(kind) {
  if (LC_RT.busy || !LC) return;
  if (kind === 'free') {
    if (!lcFreeLeft()) { lcToast('🎁 Lượt miễn phí hôm nay đã mở rồi — hẹn bạn sau 0 giờ.'); lcBeep(220); return; }
    LC.day = lcDay();
  } else {
    const have = (typeof S !== 'undefined' && S) ? S.coin | 0 : 0;
    if (have < LC_PRICE) { lcToast('🪙 Cần ' + LC_PRICE + ' Coin cho một lượt mở — bạn đang có ' + have + '.'); lcBeep(220); return; }
    try { S.coin = have - LC_PRICE; if (typeof syncHUD === 'function') syncHUD(); } catch (e) { return; }
  }
  LC.opens++;
  LC_RT.kind = kind; LC_RT.pick = lcRoll(); LC_RT.rw = null; LC_RT.got = '';
  LC_RT.spokes = null; LC_RT.phase = 'shake'; LC_RT.ph = 0; LC_RT.busy = true;
  lcSave(); lcRender(); lcBeep(300);
}
function lcReveal() {
  const r = LC_RT.pick || lcRoll();
  LC_RT.pick = null; LC_RT.rw = r;
  LC.pity = r.id === 'boss' ? 0 : LC.pity + 1;
  if ((LC_RANK[r.cl] | 0) > (LC_RANK[(LC_BY[LC.best] || {}).cl] | 0)) LC.best = r.id;
  LC.hist.unshift({ i: r.id, k: LC_RT.kind, d: lcDay() });
  if (LC.hist.length > 8) LC.hist.length = 8;
  LC_RT.got = lcGive(r);
  LC_RT.spokes = lcSpokes(r);
  LC_RT.phase = 'burst'; LC_RT.ph = 0;
  lcSave(); lcRender(); lcBeep(r.id === 'boss' ? 1180 : 860);
  lcToast('🎁 ' + r.t + ' — ' + LC_RT.got);
  if (r.id === 'boss' && typeof showBanner === 'function') {
    try { showBanner('🐲 NỔ RƯƠNG THẦN THOẠI', r.t, LC_RT.got, 'gold'); } catch (e) {}
  }
}
/* Nhịp chạy theo frame: dt tích luỹ (không dùng đồng hồ tường thuật) nên tab ẩn không
   nhảy pha, và MCP latency không làm lệch thời lượng hiệu ứng. */
function lcTick() {
  const now = performance.now(), raw = now - (LC_RT.last || now);
  LC_RT.last = now;
  const dt = raw > 0 && raw < 250 ? raw : 0;
  LC_RT.clk += dt / 1000;
  if (LC_RT.phase === 'shake') {
    LC_RT.ph += dt / 760;
    if (LC_RT.ph >= 1) lcReveal();
  } else if (LC_RT.phase === 'burst') {
    LC_RT.ph += dt / 1150;
    if (LC_RT.ph >= 1) { LC_RT.ph = 0; LC_RT.phase = 'idle'; LC_RT.busy = false; lcRender(); }
  }
  const m = document.getElementById('lc-modal');
  if (m) { m.classList.toggle('lc-shk', LC_RT.phase === 'shake'); m.classList.toggle('lc-lit', LC_RT.phase === 'burst'); }
  if (lcShown()) lcDraw();
  lcHudPaint();
}
function lcEnd() { LC_RT.phase = ''; LC_RT.ph = 0; LC_RT.busy = false; LC_RT.sig = ''; }

/* ---------- 4. CSS NGỌC BÍCH – VÀNG KIM ---------- */
function lcCss() {
  if (document.getElementById('lc-style')) return;
  const s = document.createElement('style');
  s.id = 'lc-style';
  /* Thanh cuộn VÀNG KIM 12px thuần ::-webkit-scrollbar — CẤM khai scrollbar-width /
     scrollbar-color: chạm hai tính đó là Chrome vứt nguyên khối webkit (đo 12->15px). */
  s.textContent = `
#lc-modal{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:92%;max-width:540px;max-height:var(--shop-h,520px);z-index:130;display:none;flex-direction:column;overflow:hidden;border-radius:14px;background:linear-gradient(180deg,#06181b 0%,#0b2529 100%);border:1.5px solid #d4af37;color:#d1fae5;box-shadow:inset 0 0 0 1px rgba(251,191,36,.25),0 12px 36px rgba(0,0,0,.75);font:12.5px "Segoe UI",sans-serif}
#lc-modal .lc-head{display:flex;align-items:center;padding:9px 10px;font:700 14px "Segoe UI",sans-serif;color:#fbbf24;letter-spacing:.3px;background:linear-gradient(90deg,#092c2e,#0f3d3e,#092c2e);border-bottom:1px solid rgba(212,175,55,.55)}
#lc-modal .lc-x{margin-left:auto;width:26px;height:26px;flex:0 0 26px;border:1px solid rgba(212,175,55,.6);border-radius:6px;background:rgba(6,24,27,.6);color:#fbbf24;font:700 14px "Segoe UI",sans-serif;cursor:pointer}
#lc-modal .lc-x:hover{background:#d4af37;color:#06181b} #lc-modal .lc-body{padding:8px 10px;overflow-y:auto}
#lc-modal .lc-body::-webkit-scrollbar{width:12px} #lc-modal .lc-body::-webkit-scrollbar-track{background:rgba(6,24,27,.85);border-radius:8px}
#lc-modal .lc-body::-webkit-scrollbar-thumb{border-radius:8px;background:linear-gradient(180deg,#eab308,#ca8a04);border:2px solid #06181b;background-clip:padding-box}
#lc-modal .lc-body::-webkit-scrollbar-thumb:hover{background:linear-gradient(180deg,#fbbf24,#d4af37);background-clip:padding-box} #lc-modal .lc-body::-webkit-scrollbar-corner{background:transparent}
#lc-modal .lc-chips{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:7px} .lc-chip{padding:3px 8px;border-radius:9px;font:800 10px "Segoe UI",sans-serif;background:rgba(20,184,166,.12);border:1px solid rgba(52,211,153,.28);color:#a7f3d0}
.lc-chip.gold{background:rgba(251,191,36,.12);border-color:rgba(212,175,55,.6);color:#fbbf24} .lc-chip.used{opacity:.62}
.lc-chip.free{background:linear-gradient(180deg,rgba(20,184,166,.34),rgba(9,44,46,.9));border-color:#d4af37;color:#ffeab0}
#lc-box{position:relative;height:186px;border-radius:12px;overflow:hidden;background:radial-gradient(120% 90% at 50% 62%,#0c3336 0%,#071f23 58%,#05171a 100%);border:1px solid rgba(212,175,55,.45)} #lc-box canvas{position:absolute;inset:0;display:block}
.lc-win{position:absolute;left:6px;right:6px;bottom:6px;padding:6px 9px;border-radius:10px;background:rgba(4,16,18,.82);border:1px solid rgba(212,175,55,.55);text-align:center;pointer-events:none}
.lc-win b{display:block;font:900 13px "Segoe UI",sans-serif;color:#fbbf24} .lc-win s{display:block;text-decoration:none;font:700 10.5px "Segoe UI",sans-serif;color:#eafff8;margin-top:1px}
.lc-win u{display:block;text-decoration:none;font:900 9px "Segoe UI",sans-serif;color:#7fd1b9;margin-top:2px}
.lc-win.hiem{border-color:#34d399} .lc-win.thuong,.lc-win.thuong2{border-color:rgba(20,184,166,.5)} .lc-win.boss{border-color:#fbbf24;background:rgba(63,42,6,.85);box-shadow:0 0 16px rgba(251,191,36,.45)} .lc-win.boss b{color:#fff3c4}
.lc-win.pop{animation:lc-pop .42s cubic-bezier(.2,1.5,.4,1)} @keyframes lc-pop{from{transform:scale(.6) translateY(14px);opacity:0}to{transform:none;opacity:1}}
#lc-modal.lc-shk #lc-box{animation:lc-shk .16s linear infinite} @keyframes lc-shk{0%{transform:translate(0,0)}25%{transform:translate(-2px,1px)}50%{transform:translate(2px,-1px)}75%{transform:translate(-1px,-2px)}100%{transform:translate(1px,2px)}}
#lc-modal.lc-lit #lc-box{border-color:#fbbf24;box-shadow:inset 0 0 26px rgba(251,191,36,.28)}
.lc-odds{display:grid;grid-template-columns:1fr 1fr;gap:3px 8px;margin-top:8px} .lc-o{display:flex;align-items:center;gap:4px;font:700 10px "Segoe UI",sans-serif;color:#bfe9dd;border-top:1px dashed rgba(212,175,55,.2);padding-top:2px;min-width:0}
.lc-o i{font-style:normal;font-size:12px} .lc-o b{margin-left:auto;color:#fbbf24;flex:0 0 auto} .lc-o.boss{color:#fff3c4} .lc-o.boss b{color:#fff}
.lc-hist{display:flex;gap:4px;margin-top:7px;align-items:center} .lc-hist>span{font-size:14px;width:24px;height:24px;flex:0 0 24px;display:flex;align-items:center;justify-content:center;border-radius:8px;background:rgba(8,28,32,.9);border:1px solid rgba(212,175,55,.34)}
.lc-hist>span.f{border-color:#14b8a6} .lc-hist>em{font-style:normal;font:800 9.5px "Segoe UI",sans-serif;color:#7fd1b9} .lc-note{margin-top:6px;font:700 9.5px "Segoe UI",sans-serif;color:#7fd1b9;line-height:1.5} .lc-note b{color:#fbbf24}
#lc-modal .lc-foot{display:flex;gap:8px;align-items:center;padding:9px 10px;border-top:1px solid rgba(212,175,55,.45);background:rgba(6,24,27,.55);flex-shrink:0}
.lc-go{padding:7px 12px;border-radius:9px;border:1.5px solid #d4af37;cursor:pointer;font:800 12px "Segoe UI",sans-serif;color:#06181b;background:linear-gradient(180deg,#fbbf24,#d4af37);flex-shrink:0}
.lc-go:hover{filter:brightness(1.08)} .lc-go.off{background:rgba(15,46,52,.7);color:#5f8f86;border-color:rgba(212,175,55,.3);cursor:default;filter:none}
.lc-go.coin{background:linear-gradient(180deg,#14b8a6,#0c5f57);color:#f0fdf4} #lc-modal .lc-stat{flex:1 1 auto;font:700 10.5px "Segoe UI",sans-serif;color:rgba(209,250,229,.72);text-align:right}
#lc-btn{position:relative;width:26px;height:26px;border-radius:8px;border:1.5px solid #d4af37;cursor:pointer;padding:0;background:linear-gradient(180deg,#0f3d3e,#06181b);color:#fbbf24;font:700 13px "Segoe UI",sans-serif}
#lc-btn:hover{background:linear-gradient(180deg,#155e60,#0b2529)} #lc-btn.free::after{content:"";position:absolute;top:-3px;right:-3px;width:8px;height:8px;border-radius:50%;background:#ef4444;border:1px solid #06181b}
.lc-compact #lc-box{height:132px} .lc-compact .lc-win{padding:4px 7px} .lc-compact .lc-win b{font-size:11.5px}
.lc-compact .lc-odds{grid-template-columns:1fr} .lc-compact #lc-modal .lc-head{font-size:12.5px;padding:7px 9px}`;
  document.head.appendChild(s);
}

/* ---------- 5. DOM: NÚT HUD + MODAL ---------- */
function lcRail() {
  if (typeof ebRail === 'function') return ebRail();
  let r = document.getElementById('hud-rail');   /* emergency-bot.js đã dựng ray + ebRail() */
  if (!r) { r = document.createElement('div'); r.id = 'hud-rail'; r.addEventListener('pointerdown', ev => ev.stopPropagation()); document.getElementById('app').appendChild(r); }
  return r;
}
function lcHudBtn() {
  const b = document.getElementById('lc-btn'); if (b) return b;
  const n = document.createElement('button');
  n.id = 'lc-btn'; n.type = 'button'; n.textContent = '🎁'; n.title = 'Rương Công Nghệ May Mắn';
  n.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); lcOpen(); };
  lcRail().appendChild(n); return n;
}
function lcHudPaint() {
  const b = document.getElementById('lc-btn'); if (!b) return;
  /* Ray ẩn theo #dock-tr: Khu 5 Zen và Khu 6/7/8 dọn HUD nên rương cũng biến mất. */
  const dock = document.getElementById('dock-tr'), r = document.getElementById('hud-rail');
  if (r) r.style.display = (!dock || getComputedStyle(dock).display === 'none') ? 'none' : 'flex';
  b.classList.toggle('free', lcFreeLeft());
  b.title = lcFreeLeft() ? 'Rương May Mắn — còn 1 lượt MIỄN PHÍ hôm nay' : 'Rương May Mắn — ' + LC_PRICE + ' Coin/lượt';
}
function lcModal() {
  let m = document.getElementById('lc-modal');
  if (m) return m;
  m = document.createElement('div');
  m.id = 'lc-modal'; m.className = 'modal';
  const hit = function (e) { return (e.target && e.target.closest) ? e.target.closest('[data-lc]') : null; };
  m.addEventListener('pointerdown', function (e) { e.stopPropagation(); LC_RT.down = hit(e); });
  /* Nút chỉ ăn khi pointerdown và click rơi trên CÙNG NÓ: kéo thanh cuộn vàng rồi thả
     hờ lên [MỞ RƯƠNG] sẽ thành vô hiệu (khuôn data-dq / data-ipass). */
  m.addEventListener('click', function (e) {
    const b = hit(e), down = LC_RT.down; LC_RT.down = null;
    if (b && b === down) { const a = b.getAttribute('data-lc'); if (a === 'close') lcClose(); else lcStart(a); }
  });
  ['wheel', 'touchstart', 'touchmove'].forEach(function (t) {
    m.addEventListener(t, function (e) { if (e.target && e.target.closest && e.target.closest('.lc-body')) e.stopPropagation(); }, { passive: true });
  });
  document.getElementById('app').appendChild(m);
  return m;
}
function lcOpen() {
  lcCss(); const m = lcModal();
  /* Bật display:flex TRƯỚC khi render: lúc ẩn mọi số đo layout (clientHeight,
     --shop-h) đều = 0 nên cổng lcShown() và cổng compact đọc sai. */
  m.style.display = 'flex'; LC_RT.sig = ''; lcRender(); lcHudPaint(); lcBeep(720);
}
function lcClose() {
  const m = document.getElementById('lc-modal');
  if (m) m.style.display = 'none';
  /* KHÔNG hủy pha đang chạy: ESC/closeAll() chỉ giấu .modal, còn máy trạng thái đi
     tới lcReveal để quà đã trả Coin vẫn vào túi (toast báo), chỉ tắt vẽ Canvas. */
  if (typeof releaseFocus === 'function') { try { releaseFocus(); } catch (e) {} }
}
function lcShown() { const m = document.getElementById('lc-modal'); return !!(m && m.style.display === 'flex'); }
function lcCompact() {
  const app = document.getElementById('app');
  return app ? (parseFloat(getComputedStyle(app).getPropertyValue('--shop-h')) || 520) < 430 : false;
}

/* ---------- 6. CANVAS: RƯƠNG + TIA SÁNG ---------- */
function lcRR(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
/* Đọc hộp #lc-box bằng clientWidth/Height = pixel THIẾT KẾ (không nhân --scale-y
   như getBoundingClientRect) nên vẽ đúng dù app đang co giãn. */
function lcStage() {
  const box = document.getElementById('lc-box');
  if (!box) return null;
  const w = Math.max(140, box.clientWidth | 0), h = Math.max(90, box.clientHeight | 0);
  let cv = box.firstElementChild;
  if (!cv || cv.tagName !== 'CANVAS') { cv = document.createElement('canvas'); box.insertBefore(cv, box.firstChild); }
  const d = Math.min(2, window.devicePixelRatio || 1);
  if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) {
    cv.width = Math.round(w * d); cv.height = Math.round(h * d);
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
  }
  const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0);
  return { g: g, w: w, h: h };
}
function lcSpokes(r) {
  const out = [], n = r.id === 'boss' ? 22 : 15;
  const pal = r.id === 'boss' ? ['#fff3c4', '#fbbf24', '#5eead4'] : ['#fbbf24', '#eab308', '#5eead4'];
  for (let i = 0; i < n; i++) {
    out.push({ a: (i / n) * Math.PI * 2 + Math.random() * .18, l: .55 + Math.random() * .65,
      w: 1 + Math.random() * 2.6, s: .5 + Math.random() * 1.1, c: pal[i % pal.length] });
  }
  return out;
}
function lcCrate(g, cx, cy, s, sh, lid, glow) {
  const ST = function (gr, a, b) { gr.addColorStop(0, a); gr.addColorStop(1, b); return gr; };
  const line = Math.max(1.4, s * .05);
  g.save(); g.translate(cx + sh, cy);
  g.fillStyle = ST(g.createRadialGradient(0, -s * .12, s * .1, 0, -s * .12, s * 1.7), 'rgba(251,191,36,' + (.55 * glow).toFixed(3) + ')', 'rgba(251,191,36,0)');
  g.fillRect(-s * 1.7, -s * 1.8, s * 3.4, s * 3.4);
  g.fillStyle = 'rgba(2,10,12,.5)'; g.beginPath(); g.ellipse(0, s * .62, s * .8, s * .15, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#082a2c'; lcRR(g, -s * .62, -s * .34, s * 1.24, s * .96, s * .12); g.fill();
  if (lid > 0) {
    g.fillStyle = ST(g.createLinearGradient(0, -s * .3, 0, s * .5), 'rgba(255,240,190,' + (.9 * lid).toFixed(3) + ')', 'rgba(251,191,36,0)');
    g.fillRect(-s * .58, -s * .3, s * 1.16, s * .86);
  }
  g.fillStyle = ST(g.createLinearGradient(0, -s * .1, 0, s * .6), '#17696b', '#08303a');
  lcRR(g, -s * .62, -s * .06, s * 1.24, s * .68, s * .1); g.fill();
  g.strokeStyle = '#d4af37'; g.lineWidth = line; g.stroke();
  g.fillStyle = 'rgba(212,175,55,.88)'; g.fillRect(-s * .62, s * .16, s * 1.24, s * .09); g.fillRect(-s * .1, -s * .06, s * .2, s * .68);
  g.fillStyle = '#fbbf24'; lcRR(g, -s * .15, s * .1, s * .3, s * .26, s * .06); g.fill();
  g.fillStyle = '#0a2a2c'; g.beginPath(); g.arc(0, s * .2, s * .05, 0, Math.PI * 2); g.fill(); g.fillRect(-s * .02, s * .22, s * .04, s * .09);
  g.save(); g.translate(0, -s * .1 - lid * s * .46); g.rotate(-lid * .3);
  g.fillStyle = ST(g.createLinearGradient(0, -s * .5, 0, 0), '#1d8083', '#0d4044');
  lcRR(g, -s * .62, -s * .46, s * 1.24, s * .5, s * .16); g.fill();
  g.strokeStyle = '#d4af37'; g.lineWidth = line; g.stroke();
  g.fillStyle = 'rgba(212,175,55,.85)'; g.fillRect(-s * .1, -s * .46, s * .2, s * .46);
  g.restore(); g.restore();
}
function lcDraw() {
  const st = lcStage();
  if (!st) return;
  const g = st.g, w = st.w, h = st.h, ph = LC_RT.phase, p = Math.min(1, Math.max(0, LC_RT.ph));
  g.clearRect(0, 0, w, h);
  const cx = w / 2, s = Math.min(w * .3, h * .46), cy = h * .56;
  let sh = 0, lid = 0, glow = .22;
  if (ph === 'shake') { sh = Math.sin(p * 46) * s * .1 * Math.min(1, .3 + p * 1.4); lid = p > .8 ? (p - .8) / .2 : 0; glow = .22 + p * 1.1; }
  else if (ph === 'burst') { lid = 1; glow = 1.3 - p * .5; }
  else if (ph === 'idle') { lid = 1; glow = .3 + Math.sin(LC_RT.clk * 2.4) * .07; }
  if (ph === 'burst') lcRays(g, cx, cy - s * .15, s * (1.2 + p * 3.2), p);
  lcCrate(g, cx, cy + Math.sin(LC_RT.clk * 2.1) * s * .03, s, sh, lid, glow);
}
function lcRays(g, cx, cy, R, p) {
  const sp = LC_RT.spokes;
  if (!sp) return;
  const fade = Math.max(0, 1 - p);
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const s of sp) {
    const a = s.a, d = R * s.s * p;
    g.strokeStyle = s.c; g.globalAlpha = fade * .8; g.lineWidth = s.w * (1 + p * .6);
    g.beginPath(); g.moveTo(cx + Math.cos(a) * R * .08, cy + Math.sin(a) * R * .08);
    g.lineTo(cx + Math.cos(a) * R * s.l, cy + Math.sin(a) * R * s.l * .8); g.stroke();
    g.globalAlpha = fade * .9; g.fillStyle = s.c;
    g.beginPath(); g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * .7 + R * .55 * p * p, s.w * .6 + 1, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = fade * .85; g.strokeStyle = '#fff3c4'; g.lineWidth = 2.5 * fade + .8;
  g.beginPath(); g.arc(cx, cy, R * (.12 + p), 0, Math.PI * 2); g.stroke();
  g.restore();
}

/* ---------- 7. VẺ BẢNG ---------- */
function lcOdds() {
  let sum = 0; for (const r of LC_RW) sum += r.w;
  return '<div class="lc-odds">' + LC_RW.map(function (r) {
    return '<span class="lc-o ' + r.cl + '"><i>' + r.ic + '</i>' + r.t + '<b>' + Math.round(r.w / sum * 100) + '%</b></span>';
  }).join('') + '</div>';
}
function lcHist() {
  if (!LC.hist.length) return '<div class="lc-hist"><em>Chưa mở lần nào — lượt đầu tiên luôn MIỄN PHÍ.</em></div>';
  let out = '<div class="lc-hist"><em>8 lượt gần nhất:</em>';
  for (const h of LC.hist) { const r = LC_BY[h.i]; if (r) out += '<span class="' + (h.k === 'free' ? 'f' : '') + '">' + r.ic + '</span>'; }
  return out + '</div>';
}
function lcSig() {
  return [LC.day, LC.opens, LC.pity, LC.best, LC.hist.length, (typeof S !== 'undefined' && S) ? S.coin | 0 : 0,
    LC_RT.phase, LC_RT.rw ? LC_RT.rw.id : '', lcCompact() ? 1 : 0].join('~');
}
function lcRender() {
  const m = document.getElementById('lc-modal');
  if (!m || m.style.display !== 'flex') return;
  const sig = lcSig(); if (sig === LC_RT.sig) return;
  LC_RT.sig = sig; m.classList.toggle('lc-compact', lcCompact());
  const free = lcFreeLeft(), coin = (typeof S !== 'undefined' && S) ? S.coin | 0 : 0, r = LC_RT.rw;
  const card = r ? '<div class="lc-win pop ' + r.cl + '"><b>' + r.ic + ' ' + r.t + '</b><s>' + LC_RT.got + '</s>' +
    '<u>' + r.tr + (LC_RT.kind === 'free' ? ' · lượt miễn phí' : ' · lượt Coin') + '</u></div>' :
    '<div class="lc-win"><b>' + (LC_RT.busy ? '…' : '🎁 CHỌN MỘT LƯỢT MỞ') + '</b><s>' +
      (LC_RT.busy ? 'Rương đang rung…' : 'Bấm bên dưới để mở rương công nghệ.') + '</s></div>';
  const may = LC.pity >= LC_PITY ? 'lượt này CHẮC NỔ Thần Thoại' : 'còn ' + (LC_PITY - LC.pity) + ' lượt tới chắc nổ';
  m.innerHTML =
    '<div class="lc-head">🎁 RƯƠNG CÔNG NGHỆ MAY MẮN<span class="lc-x" data-lc="close">✕</span></div>' +
    '<div class="lc-body"><div class="lc-chips">' +
      '<span class="lc-chip ' + (free ? 'free' : 'used') + '">' + (free ? '🎁 MIỄN PHÍ HÔM NAY: CÒN 1' : '✅ Đã dùng lượt ' + LC.day) + '</span>' +
      '<span class="lc-chip gold">🪙 ' + LC_PRICE + ' Coin/lượt</span><span class="lc-chip">📦 Đã mở ' + LC.opens + '</span>' +
      '<span class="lc-chip">🍀 ' + may + '</span>' +
      (LC.best ? '<span class="lc-chip gold">🏆 ' + (LC_BY[LC.best] || {}).t + '</span>' : '') + '</div>' +
      '<div id="lc-box">' + card + '</div>' + lcOdds() + lcHist() +
      '<div class="lc-note">🍀 <b>Độ may</b> đếm ' + LC.pity + '/' + LC_PITY + ' lượt liên tiếp chưa nổ <b>THẦN THOẠI</b>; chạm ' + LC_PITY + ' là lượt sau chắc chắn ra Kho Bổng. ' +
        'Quà buff ghi thẳng vào <b>BOOST.xp / BOOST.spd</b> nên HUD ⚡☕ của game vẫn chạy đúng, còn Linh Thạch & Linh Đan nhập thẳng kho <b>Tàng Bảo Các</b>. ' +
        'Lượt miễn phí tự mở lại sau 0 giờ theo ngày máy (' + lcDay() + ').</div></div>' +
    '<div class="lc-foot"><button class="lc-go ' + (free && !LC_RT.busy ? '' : 'off') + '" data-lc="free">🎁 MỞ MIỄN PHÍ</button>' +
      '<button class="lc-go coin ' + (coin >= LC_PRICE && !LC_RT.busy ? '' : 'off') + '" data-lc="coin">🪙 MỞ ' + LC_PRICE + ' COIN</button>' +
      '<span class="lc-stat">Ví: ' + coin.toLocaleString() + ' Coin</span></div>';
}

/* ---------- 8. MÓC ENGINE (ADD-ONLY) + KHỞI ĐỘNG ---------- */
function lcHooks() {
  /* Cờ trên window y như __dqRenderHook / __kbRenderHook / __ipassRenderHook:
     module khác bọc đè lên render thì cờ của mình vẫn còn -> không ai bọc trùng. */
  if (typeof render !== 'function' || window.__lcRenderHook) return;
  window.__lcRenderHook = 1;
  const old = render, w = function () {
    try { lcHudBtn(); lcTick(); } catch (e) {}
    return old.apply(this, arguments);
  };
  for (const k in old) if (/Hooked$/.test(k)) w[k] = old[k];
  render = w;
  if (typeof confirmResetGame === 'function' && !window.__lcResetHook) {
    window.__lcResetHook = 1;
    const oldR = confirmResetGame, wr = function () { try { localStorage.removeItem(LC_KEY); } catch (e) {} LC = lcLoad(); lcEnd(); return oldR.apply(this, arguments); };
    for (const k in oldR) if (/Hooked$/.test(k)) wr[k] = oldR[k];
    confirmResetGame = wr;
  }
}
window.LUCKY_CRATE = {
  st: function () { return LC; }, rw: LC_RW, key: LC_KEY, price: LC_PRICE, pity: LC_PITY,
  freeLeft: lcFreeLeft, roll: lcRoll, give: lcGive, start: lcStart, open: lcOpen, close: lcClose,
  render: lcRender, tick: lcTick, draw: lcDraw, day: lcDay
};

LC = lcLoad(); lcCss(); lcHooks(); lcHudBtn(); lcHudPaint();
