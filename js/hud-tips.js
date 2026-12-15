/* ============================================================
   v1.139 (V73) — js/hud-tips.js : MẸO DẪN ĐƯỜNG LẦN ĐẦU CHO CỤM NÚT HUD
   Bong bóng nhỏ mọc ngay dưới RAY CHUNG #hud-rail, lần lượt giới thiệu
     🐾 Tứ Linh · 🤖 Bot Trực Ca · 🏅 Bảng KPI · 💾 Sao lưu toàn bộ
   Mỗi người chỉ thấy ĐÚNG MỘT LẦN (cờ trong localStorage key riêng
   'it_hud_tips_v1'), tối đa 2 mẹo trong một phiên chơi, tự tắt sau 9 giây,
   bấm ✕ / bấm lên nút / ESC là tắt ngay.

   Vì sao vẽ bằng DOM mà không vẽ lên #cv: #app là hộp 960x600 bị scale bằng
   CSS transform nên toạ độ canvas ≠ toạ độ màn hình; muốn bám đúng một NÚT DOM
   thì phải quy rect thật về không gian thiết kế bằng DOMMatrix — lấy .a cho trục
   x và .d cho trục y (fitApp đặt sx≠sy, chia cả hai theo rect.width/960 là lệch
   ~18%). Bong bóng neo theo ray nên nó tự ẩn cùng ray khi Khu 5 Zen và Khu
   6/7/8 dọn HUD — không cần biết danh sách id nào bị ẩn.

   Module ĐỘC LẬP, ADD-ONLY: chỉ THÊM DOM + bọc render(). Không sửa file nào khác.
   ============================================================ */

const HT_KEY = 'it_hud_tips_v1';
const HT_SHOW_MS = 9000;      // thời gian mẹo hiện trên màn hình
const HT_BOOT_MS = 3200;      // nhường cho màn hình Tạo Nhân Vật kịp đóng
const HT_GAP_MS = 1400;       // giãn cách giữa hai mẹo
const HT_MAX_PER_LOAD = 2;
const HT_W = 196;             // bề rộng bubble theo KHÔNG GIAN THIẾT KẾ

const HT_TIPS = [
  { k: 'eb', id: 'eb-btn', t: '🤖 BOT TRỰC CA', d: 'TỰ ĐỘNG ứng Coin cứu sự cố 🚨 thay bạn. Bấm vào nút để đổi sang HỎI Ý KIẾN (popup 8 giây).' },
  { k: 'kb', id: 'kb-btn', t: '🏅 BẢNG ĐÁNH GIÁ KPI', d: 'Huy hiệu tự mở theo thành tích thật, cộng +% EXP/Coin vĩnh viễn. Kèm biểu đồ 7 ngày và án phạt chuộc được bằng Coin.' },
  { k: 'tlp', id: 'tlp-btn', t: '🐾 TỨ LINH ĐỒNG HÀNH', d: 'Nuôi Linh thú bay theo, mỗi con một kỹ năng riêng. Cho ăn bằng EXP để nâng cấp.' },
  { k: 'sb', id: 'sb-export', t: '💾 SAO LƯU TOÀN BỘ', d: 'Xuất CẢ huy hiệu + linh thú + vật phẩm ra file (Túi đồ chỉ có tiến trình chính). Có 2 bản tự lưu để hoàn tác.' }
];

const HT = { st: null, cur: null, left: 0, last: 0, wait: HT_BOOT_MS, fired: 0, el: null };

function htLoad() {
  try {
    const j = JSON.parse(localStorage.getItem(HT_KEY) || '{}');
    if (j && typeof j === 'object' && j.seen && typeof j.seen === 'object') return j;
  } catch (e) {}
  return { seen: {} };
}
function htSave() { try { localStorage.setItem(HT_KEY, JSON.stringify(HT.st)); } catch (e) {} }
HT.st = htLoad();
function htSeen(k) { return !!HT.st.seen[k]; }
function htMark(k) { HT.st.seen[k] = 1; htSave(); }

/* ---------- CSS + BONG BÓNG ---------- */
function htCss() {
  if (document.getElementById('ht-style')) return;
  const s = document.createElement('style');
  s.id = 'ht-style';
  /* z-index 124: trên HUD (96) và dưới modal của bot/KPI (126–128) để mẹo không
     bao giờ nằm đè lên bảng người chơi đang mở. */
  s.textContent = [
    '#ht-bub{display:none;position:absolute;z-index:124;width:' + HT_W + 'px;box-sizing:border-box;',
    'padding:7px 9px 8px;border-radius:12px;background:linear-gradient(165deg,#0c1526,#060b16);',
    'border:1.5px solid rgba(125,211,252,.62);color:#e6f6ff;font:800 10px "Segoe UI",sans-serif;',
    'box-shadow:0 14px 34px rgba(2,8,20,.66);line-height:1.42;pointer-events:auto;',
    'animation:htIn .28s ease-out}',
    '#ht-bub b{display:block;color:#fde047;font-size:11px;font-weight:900;letter-spacing:.2px;margin-bottom:2px}',
    '#ht-bub i{display:block;font-style:normal;color:#b9d8ef;font-weight:700;font-size:9px}',
    '#ht-bub::before{content:"";position:absolute;top:-7px;left:var(--ht-x,50%);margin-left:-6px;',
    'width:12px;height:7px;background:#0c1526;border-left:1.5px solid rgba(125,211,252,.62);',
    'border-top:1.5px solid rgba(125,211,252,.62);transform:rotate(45deg)}',
    '.ht-go{margin-top:6px;display:flex;justify-content:space-between;align-items:center;gap:6px}',
    '.ht-x{border:1px solid rgba(148,197,233,.5);background:rgba(125,211,252,.14);color:#dff2ff;',
    'border-radius:8px;padding:3px 9px;font:900 9px "Segoe UI",sans-serif;cursor:pointer;font-family:inherit}',
    '.ht-x:hover{background:rgba(125,211,252,.3)}',
    '.ht-t{font-size:8px;font-weight:900;color:#5f7f96;letter-spacing:.3px}',
    '@keyframes htIn{from{opacity:0;transform:translateY(-5px)}to{opacity:1;transform:none}}'
  ].join('');
  document.head.appendChild(s);
}
function htBub() {
  if (HT.el && document.getElementById('ht-bub')) return HT.el;
  let e = document.getElementById('ht-bub');
  if (!e) {
    e = document.createElement('div');
    e.id = 'ht-bub';
    e.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
    e.addEventListener('click', function (ev) {
      const b = ev.target && ev.target.closest ? ev.target.closest('[data-ht]') : null;
      if (b) { ev.preventDefault(); ev.stopPropagation(); htHide(); }
    });
    document.getElementById('app').appendChild(e);
  }
  HT.el = e;
  return e;
}

/* ---------- ĐO ĐẠC ---------- */
function htOn(t) {
  const el = document.getElementById(t.id);
  if (!el) return null;
  const cs = getComputedStyle(el);
  if (cs.display === 'none' || cs.visibility === 'hidden' || el.offsetParent === null) return null;
  const r = el.getBoundingClientRect();
  return r.width > 4 && r.height > 4 ? el : null;
}
/* Có bảng nào đang mở thì đừng nhô mẹo lên trên. getComputedStyle + rect của
   ~20 .modal mà chạy mỗi khung hình là đắt (render 60fps), nên cache 300ms:
   mẹo vốn có z-index 124 THẤP hơn modal 126–128 nên trễ chút cũng không đè. */
function htBlocked() {
  const now = performance.now();
  if (HT.blockAt && now - HT.blockAt < 300) return HT.blocked;
  HT.blockAt = now;
  HT.blocked = false;
  const a = document.querySelectorAll('.modal');
  for (let i = 0; i < a.length; i++) {
    if (getComputedStyle(a[i]).display === 'none') continue;
    if (a[i].getBoundingClientRect().height > 10) { HT.blocked = true; break; }
  }
  return HT.blocked;
}
/* rect màn hình → không gian thiết kế 960x600 của #app (sx ≠ sy!). */
function htRect(el) {
  const app = document.getElementById('app');
  if (!app) return null;
  const ra = app.getBoundingClientRect(), r = el.getBoundingClientRect();
  if (ra.width < 10) return null;
  let sx = 1, sy = 1;
  try {
    const m = new DOMMatrixReadOnly(getComputedStyle(app).transform);
    if (m.a) sx = m.a;
    if (m.d) sy = m.d;
  } catch (e) {
    sx = ra.width / 960; sy = ra.height / 600;
  }
  return { x: (r.left - ra.left) / sx, y: (r.top - ra.top) / sy, w: r.width / sx, h: r.height / sy };
}
function htPlace() {
  const e = htBub(), t = HT.cur;
  if (!e || !t) return;
  const el = htOn(t);
  if (!el) return;
  const r = htRect(el);
  if (!r) return;
  const h = e.offsetHeight || 74;
  /* Mép phải bubble thẳng mép phải nút, mũi tên chỉ lên đúng tâm nút. */
  let x = r.x + r.w - HT_W;
  x = Math.max(6, Math.min(960 - HT_W - 6, x));
  let y = r.y + r.h + 10;
  if (y + h > 594) y = Math.max(6, r.y - h - 10);
  e.style.left = Math.round(x) + 'px';
  e.style.top = Math.round(y) + 'px';
  const ax = Math.max(12, Math.min(HT_W - 12, r.x + r.w / 2 - x));
  e.style.setProperty('--ht-x', Math.round(ax) + 'px');
}

/* ---------- VÒNG ĐỜI ---------- */
function htShow(t) {
  const e = htBub();
  e.innerHTML = '<b>' + t.t + '</b><i>' + t.d + '</i>' +
    '<div class="ht-go"><span class="ht-t">mẹo lần đầu · ' + (HT.fired) + '/' + HT_MAX_PER_LOAD + '</span>' +
    '<button type="button" class="ht-x" data-ht="x">Đã hiểu ✕</button></div>';
  e.style.display = 'block';
  HT.cur = t; HT.left = HT_SHOW_MS;
  htPlace();
  if (typeof beep === 'function') { try { beep(880, 'triangle', .09, .03); } catch (x) {} }
}
function htHide() {
  const e = document.getElementById('ht-bub');
  if (e) e.style.display = 'none';
  if (HT.cur) htMark(HT.cur.k);
  HT.cur = null; HT.left = 0;
  HT.wait = HT_GAP_MS;
}
function htTick() {
  const now = performance.now();
  const dt = Math.min(400, now - (HT.last || now));
  HT.last = now;
  htCss(); htBub();
  if (HT.cur) {
    HT.left -= dt;
    if (HT.left <= 0) { htHide(); return; }
    if (!htOn(HT.cur) || htBlocked()) { htHide(); return; }   // nút biến mất giữa chừng: coi như đã đọc
    htPlace();
    return;
  }
  if (HT.fired >= HT_MAX_PER_LOAD) return;
  HT.wait -= dt;
  if (HT.wait > 0) return;
  if (htBlocked()) return;
  for (let i = 0; i < HT_TIPS.length; i++) {
    const t = HT_TIPS[i];
    if (htSeen(t.k) || !htOn(t)) continue;
    HT.fired++;
    htShow(t);
    return;
  }
  HT.wait = 4000;      // nút chưa mọc (đang trong khu ẩn HUD) → đợi lâu rồi mới dò lại
}

/* ---------- MÓC NỐI ---------- */
if (typeof render === 'function' && !window.__htRenderHook) {
  window.__htRenderHook = 1;
  const _htOldRender = render;
  render = function () {
    _htOldRender.apply(this, arguments);
    try { htTick(); } catch (e) {}
  };
}
/* Bấm đúng nút đang được giới thiệu → tắt mẹo, mở bảng thật. */
window.addEventListener('pointerdown', function (ev) {
  if (!HT.cur) return;
  const t = HT.cur;
  const el = document.getElementById(t.id);
  if (el && el.contains && ev.target && el.contains(ev.target)) htHide();
}, true);
document.addEventListener('keydown', function (ev) {
  if (HT.cur && (ev.key === 'Escape' || ev.code === 'Escape')) htHide();
});

/* ---------- MẶT NẠ DEVTOOLS ---------- */
window.HUD_TIPS = {
  st: function () { return HT.st; }, tips: HT_TIPS, tick: htTick, hide: htHide,
  reset: function () { HT.st = { seen: {} }; htSave(); HT.fired = 0; HT.wait = 0; },
  show: function (k) {
    const t = HT_TIPS.filter(function (x) { return x.k === k; })[0];
    if (t && htOn(t)) { HT.fired++; htShow(t); }
    return !!t;
  }
};
