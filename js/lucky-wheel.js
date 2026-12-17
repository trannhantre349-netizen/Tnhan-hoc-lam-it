/* ============================================================
   js/lucky-wheel.js — V81+V82 VÒNG QUAY MAY MẮN (ADD-ONLY, it-game-v1.151)
   Nút 🎡 trên #hud-rail: ĐÚNG 1 lượt MIỄN PHÍ/ngày (không bán thêm — giữ chất
   hên xui), đĩa 8 ô easeOutQuint ~4s, kim vàng 12h rung theo vách, pháo vàng cho
   hai ô đặc biệt. Trừ lượt TRƯỚC khi quay, trao thưởng lúc đáp nên ESC giữa vòng
   không nuốt lượt. Khóa riêng it_lucky_wheel_v1.
     · Đĩa: assets/img/lucky_wheel_disc.png (2048² nền TRẮNG) bake bằng
       `node tools/bake-trans.cjs --wheel` -> baked 512² alpha, mực tròn 500px căn
       tâm, VÁCH quạt ở BỘI SỐ 45° từ 12h (đo ngoại tuyến 44.5/89.5/134.4/…) nên TÂM
       ô là i*45+22.5 — kim chỉ vào tâm ô. Sheet phụ kiện 1x3 chưa có ảnh nguồn ->
       kim/nút tâm vẽ vector y như emergency-bot.js làm khi thiếu ảnh.
     · Quà ghi thẳng vào module chủ (DAILY_QUESTS.prog, XIANXIA_SHOP, BOOST.xp/spd,
       addCoin) — không tự chế đường tặng riêng nên HUD ☕⚡ và Tàng Bảo Các đúng.
   ============================================================ */
const LW_KEY = 'it_lucky_wheel_v1';
const LW_SPIN_MS = 3800, LW_SPIN_JITTER = 700, LW_TURNS = 5, LW_BONUS_MS = 300000;
let LW = null;                                    // bản ghi, LW_RT = trạng thái vẽ/quay chạy ngay
const LW_RT = { ang: 0, spin: null, busy: false, win: -1, rw: null, fx: [], jig: 0, last: 0, acc: 0, sig: '', down: null, hit: 0 };

function lwDefault() { return { day: '', spun: 0, lastIdx: -1, lastLabel: '', hist: [] }; }
function lwDay(ts) { const d = new Date(ts || Date.now()); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function lwMidnight() { const d = new Date(); d.setHours(24, 0, 0, 0); return d.getTime(); }
function lwLoad() {
  let o = lwDefault();
  try { const r = JSON.parse(localStorage.getItem(LW_KEY) || 'null'); if (r && typeof r === 'object') o = Object.assign(o, r); } catch (e) {}
  if (!Array.isArray(o.hist)) o.hist = [];
  o.spun = o.day === lwDay() ? (o.spun | 0) : 0;      // mở tab xuyên đêm: qua 0h là hồi lượt
  o.day = lwDay(); return o;
}
function lwSave() { try { localStorage.setItem(LW_KEY, JSON.stringify(LW)); } catch (e) {} }
function lwFree() { return LW.spun <= 0; }
function lwToast(t) { if (typeof showToast === 'function') { try { showToast(t); } catch (e) {} } }
function lwBeep(f, ty, d, v) { if (typeof beep === 'function') { try { beep(f, ty || 'triangle', d || .1, v || .04); } catch (e) {} } }

/* ---------- 1. TÁM Ô THƯỞNG (trọng số 4/3/10/13/16/18/20/16 = 100%) ----------
   tt KHÔNG chứa emoji dẫn đầu — ô nào cũng đã có ic riêng; ai muốn "icon + tên"
   thì tự nối s.ic + ' ' + s.tt, tránh in hai emoji sát nhau như bản cũ. */
const LW_SECT = [
  { id: 'dq', w: 4, ic: '🏅', t: 'NHIỆM VỤ', tt: 'Hoàn Thành Hết Nhiệm Vụ Ngày', gold: 1 },
  { id: 'sword', w: 3, ic: '⚔️', t: 'PHI KIẾM', tt: 'Thanh Vân Phi Kiếm', gold: 1 },
  { id: 'boost', w: 10, ic: '📜', t: 'TU VI 5′', tt: 'Bùng Nổ Tu Vi 5 phút' },
  { id: 'dan', w: 13, ic: '💊', t: 'ĐAN ×2', tt: '×2 Bồi Nguyên Đan' },
  { id: 'thach', w: 16, ic: '💎', t: 'THẠCH ×3', tt: '×3 Tụ Linh Thạch' },
  { id: 'combo', w: 18, ic: '☕', t: 'BUFF ×2', tt: 'Combo ×2 EXP + Tốc Chạy 5 phút' },
  { id: 'coin', w: 20, ic: '🪙', t: 'TÚI COIN', tt: 'Túi Coin May Mắn' },
  { id: 'luck', w: 16, ic: '🍀', t: 'RÚT THẾ', tt: 'Chúc May Mắn Lần Sau' }
];
function lwPick() { let r = Math.random() * 100; for (let i = 0; i < 8; i++) { r -= LW_SECT[i].w; if (r < 0) return i; } return 7; }

/* ---------- 2. TRAO THƯỞNG — đi qua đúng API của module chủ ---------- */
function lwCoin(n) { if (typeof addCoin === 'function') addCoin(n); else if (typeof S !== 'undefined') S.coin += n; }
function lwXs() { return window.XIANXIA_SHOP ? window.XIANXIA_SHOP.st() : null; }
function lwDq() { return window.DAILY_QUESTS ? window.DAILY_QUESTS.st() : null; }
function lwSyncXs() { const m = window.XIANXIA_SHOP; if (m) { try { m.save(); m.tick(); } catch (e) {} } }
/* Trả về mô tả thật đã trao (để banner/toast/lịch sử nói đúng, không nói hộ quà ảo). */
function lwGive(i) {
  const s = LW_SECT[i], XS = lwXs(), DQ = lwDq(), now = Date.now();
  if (s.id === 'dq') {
    const pool = window.DAILY_QUESTS ? window.DAILY_QUESTS.pool : [];
    const open = DQ ? DQ.quests.filter(id => !DQ.got[id]) : [];
    if (!DQ || !open.length) {                        // cả 3 đã nhận xong -> quy đổi
      lwCoin(1000); if (XS) { XS.dan += 2; lwSyncXs(); }
      return '+1.000 Coin & 2 Linh Đan (3 nhiệm vụ hôm nay đã nhận đủ quà)';
    }
    for (const id of open) {                          // cur = target -> bảng sáng "NHẬN"
      const q = pool.filter(x => x.id === id)[0]; if (q) DQ.prog[id] = q.n;
    }
    try { window.DAILY_QUESTS.save(); window.DAILY_QUESTS.render(); } catch (e) {}
    return 'Bật xong ' + open.length + ' nhiệm vụ — vào bảng 📌 NHẬN QUÀ Ngày để nhận sạch';
  }
  if (s.id === 'sword') {
    if (XS && XS.sword) { lwCoin(900); return '+900 Coin (đã sở hữu Thanh Vân Phi Kiếm)'; }
    if (XS) { XS.sword = 1; XS.fly = 1; lwSyncXs(); return 'Mở khóa ⚔️ Kiếm Phi Hành — bay ×1.45 mọi bản đồ ngoài trời'; }
    lwCoin(900); return '+900 Coin (Tàng Bảo Các chưa nạp)';
  }
  if (s.id === 'boost' && XS) { XS.boostUntil = Math.max(XS.boostUntil, now + LW_BONUS_MS); lwSyncXs(); return 'Linh Khí ×2 trong 5 phút'; }
  if (s.id === 'dan' && XS) { XS.dan += 2; lwSyncXs(); return '+2 Bồi Nguyên Đan vào hồ lô'; }
  if (s.id === 'thach' && XS) { XS.thach += 3; lwSyncXs(); return '+3 Tụ Linh Thạch'; }
  if (s.id === 'combo' && typeof BOOST !== 'undefined') {
    BOOST.xp = Math.max(BOOST.xp, now + LW_BONUS_MS); BOOST.spd = Math.max(BOOST.spd, now + LW_BONUS_MS);
    return '×2 EXP + nhanh chân 5 phút (HUD ☕⚡)';
  }
  if (s.id === 'coin') { const n = 350 + Math.floor(Math.random() * 401); lwCoin(n); return '+' + n.toLocaleString() + ' Coin'; }
  lwCoin(50); return '+50 Coin an ủi';
}

/* ---------- 3. CSS NGỌC BÍCH – VÀNG KIM ---------- */
function lwCss() {
  if (document.getElementById('lw-style')) return;
  const s = document.createElement('style');
  s.id = 'lw-style';
  /* Thanh cuộn VÀNG KIM 12px thuần ::-webkit-scrollbar — CẤM scrollbar-width /
     scrollbar-color (Chrome vứt nguyên khối webkit, đo 12->15px). */
  s.textContent = `
#lw-btn{position:relative;width:34px;height:28px;border-radius:9px;border:1px solid rgba(212,175,55,.7);background:rgba(7,28,32,.9);color:#ffe08a;font-size:15px;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0;line-height:1;box-shadow:0 2px 10px rgba(0,0,0,.45)}
#lw-btn:hover{border-color:#fbbf24;color:#fbbf24} #lw-btn.dot::after{display:block} #lw-btn.used{opacity:.55} #lw-btn::after{content:"";position:absolute;top:-3px;right:-3px;width:9px;height:9px;border-radius:50%;background:#ef4444;border:1.5px solid #06181b;display:none}
#lw-modal{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:92%;max-width:800px;height:var(--shop-h,520px);max-height:var(--shop-h,520px);z-index:133;display:none;flex-direction:column;overflow:hidden;border-radius:14px;background:linear-gradient(180deg,#06181b 0%,#0b2529 100%);border:1.5px solid #d4af37;color:#d1fae5;box-shadow:inset 0 0 0 1px rgba(251,191,36,.25),0 12px 36px rgba(0,0,0,.75);font:12.5px "Segoe UI",sans-serif}
#lw-modal .lw-head{position:relative;display:flex;align-items:center;justify-content:center;gap:6px;padding:9px 10px;font:700 14px "Segoe UI",sans-serif;color:#fbbf24;background:linear-gradient(90deg,#092c2e,#0f3d3e,#092c2e);border-bottom:1px solid rgba(212,175,55,.55)}
#lw-modal .lw-x{position:absolute;right:8px;top:50%;transform:translateY(-50%);width:26px;height:26px;border:1px solid rgba(212,175,55,.6);border-radius:6px;background:rgba(6,24,27,.6);color:#fbbf24;font:700 14px "Segoe UI",sans-serif;cursor:pointer;display:flex;align-items:center;justify-content:center}
#lw-modal .lw-x:hover{background:#d4af37;color:#06181b} #lw-modal .lw-left{display:flex;flex-direction:column;gap:4px;min-width:0}
#lw-modal .lw-body{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) 236px;gap:10px;padding:7px 10px;overflow:hidden}
#lw-box{position:relative;flex:1;min-height:0;border-radius:12px;background:radial-gradient(circle at 50% 42%,rgba(212,175,55,.13),rgba(6,24,27,.55) 62%,rgba(4,16,19,.9))}
#lw-cv{position:absolute;inset:0;width:100%;height:100%;display:block;cursor:pointer} #lw-modal .lw-right{min-height:0;overflow-y:auto;padding-right:2px}
#lw-modal .lw-right::-webkit-scrollbar{width:12px} #lw-modal .lw-right::-webkit-scrollbar-track{background:rgba(6,24,27,.85);border-radius:8px} #lw-modal .lw-right::-webkit-scrollbar-thumb{border-radius:8px;background:linear-gradient(180deg,#eab308,#ca8a04);border:2px solid #06181b;background-clip:padding-box}
#lw-modal .lw-sec{font:900 10px "Segoe UI",sans-serif;color:#9fd8c8;letter-spacing:.5px;margin:2px 0 4px}
#lw-modal .lw-rule{font-size:10px;line-height:1.45;color:#a7d3c6;background:rgba(9,44,46,.6);border:1px solid rgba(212,175,55,.3);border-radius:9px;padding:6px 8px;margin-bottom:7px}
#lw-modal .lw-row{display:flex;align-items:center;gap:5px;font-size:10px;padding:3px 6px;border-radius:7px;border:1px solid rgba(20,184,166,.2);background:rgba(15,46,52,.55);margin-bottom:3px}
#lw-modal .lw-row i{font-style:normal;width:16px;text-align:center;flex:0 0 16px} #lw-modal .lw-row u{text-decoration:none;font:900 9px "Segoe UI",sans-serif;color:#fbbf24;flex:0 0 auto} #lw-modal .lw-row b{flex:1;font-weight:700;color:#e8fff7;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#lw-modal .lw-row.gold{border-color:rgba(212,175,55,.75);background:rgba(251,191,36,.12)} #lw-modal .lw-row.hit{border-color:#fbbf24;box-shadow:0 0 9px rgba(251,191,36,.4)}
#lw-modal .lw-hist{font-size:9.5px;color:#8fc4b7;line-height:1.5} #lw-modal .lw-win{font-size:10.5px;color:#ffeab0;flex:0 0 auto;min-width:0}   /* flex:1 ở cột CHỮ = ăn mất nửa chiều cao đĩa */
#lw-modal .lw-foot{display:flex;align-items:center;gap:8px;padding:7px 10px;border-top:1px solid rgba(212,175,55,.4);background:rgba(4,16,19,.7)}
#lw-modal .lw-go{border:1.5px solid #d4af37;background:linear-gradient(180deg,#fcd34d,#e0a52a);color:#3b2a06;border-radius:10px;padding:7px 14px;font:900 12px "Segoe UI",sans-serif;cursor:pointer;flex-shrink:0}
#lw-modal .lw-go.off{background:linear-gradient(180deg,rgba(20,184,166,.3),rgba(9,44,46,.9));color:#7fb8a8;border-color:rgba(212,175,55,.3);cursor:default} #lw-modal .lw-cd{font-size:10px;color:#9fd8c8;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#lw-modal.lw-compact .lw-head{padding:5px 9px;font-size:12.5px} #lw-modal.lw-compact .lw-x{width:20px;height:20px;flex:0 0 20px;font-size:12px} #lw-modal.lw-compact .lw-body{grid-template-columns:minmax(0,1fr) 172px;gap:7px;padding:5px 7px}
#lw-modal.lw-compact .lw-rule{font-size:8.5px;padding:4px 6px;margin-bottom:4px;line-height:1.35} #lw-modal.lw-compact .lw-sec{font-size:8.5px;margin:0 0 3px} #lw-modal.lw-compact .lw-hist{font-size:8px}
#lw-modal.lw-compact .lw-row{font-size:8.5px;padding:2px 5px;margin-bottom:2px;gap:4px} #lw-modal.lw-compact .lw-row u{font-size:8px} #lw-modal.lw-compact .lw-row b{white-space:normal;line-height:1.2}
#lw-modal.lw-compact .lw-foot{padding:4px 8px;gap:6px} #lw-modal.lw-compact .lw-go{padding:4px 10px;font-size:10.5px} #lw-modal.lw-compact .lw-cd,#lw-modal.lw-compact .lw-win{font-size:9px}`;
  document.head.appendChild(s);
}

/* ---------- 4. HUD NÚT 🎡 ---------- */
function lwRail() {                                   // dùng chung rail của emergency-bot nếu có
  if (typeof ebRail === 'function') return ebRail();
  let r = document.getElementById('hud-rail');
  if (!r) { r = document.createElement('div'); r.id = 'hud-rail'; r.addEventListener('pointerdown', ev => ev.stopPropagation()); document.getElementById('app').appendChild(r); }
  return r;
}
function lwHudBtn() {
  const b = document.getElementById('lw-btn'); if (b) return b;
  const n = document.createElement('button');
  n.id = 'lw-btn'; n.type = 'button'; n.textContent = '🎡'; n.title = 'Vòng Quay May Mắn';
  n.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); lwOpen(); };
  lwRail().appendChild(n); return n;
}
/* Ẩn theo #dock-tr: Khu 5 Zen và Khu 8 dọn HUD nên vòng quay cũng biến mất. */
function lwHudPaint() {
  const b = document.getElementById('lw-btn'); if (!b) return;
  const dock = document.getElementById('dock-tr'), r = document.getElementById('hud-rail');
  if (r) r.style.display = (!dock || getComputedStyle(dock).display === 'none') ? 'none' : 'flex';
  b.classList.toggle('dot', lwFree()); b.classList.toggle('used', !lwFree());
  b.title = lwFree() ? '🎡 Vòng Quay May Mắn — còn 1 lượt MIỄN PHÍ hôm nay'
    : '🎡 Đã quay hôm nay — lượt mới sau ' + lwCdText();
}
function lwCdText() {
  const ms = Math.max(0, lwMidnight() - Date.now()), h = Math.floor(ms / 3600000), m = Math.floor(ms % 3600000 / 60000);
  return h > 0 ? h + ' giờ ' + m + ' phút' : Math.ceil(ms / 60000) + ' phút';
}
function lwCompact() {
  const app = document.getElementById('app');
  return app ? (parseFloat(getComputedStyle(app).getPropertyValue('--shop-h')) || 520) < 430 : false;
}

/* ---------- 5. MODAL ---------- */
function lwModal() {
  let m = document.getElementById('lw-modal'); if (m) return m;
  m = document.createElement('div'); m.id = 'lw-modal'; m.className = 'modal';
  const hit = e => (e.target && e.target.closest) ? e.target.closest('[data-lw]') : null;
  m.addEventListener('pointerdown', e => { e.stopPropagation(); LW_RT.down = hit(e); });
  m.addEventListener('click', function (e) {                 // chỉ nhận click cùng cụm press+release
    const b = hit(e), down = LW_RT.down; LW_RT.down = null;
    if (!b || b !== down) return;
    const a = b.getAttribute('data-lw');
    if (a === 'close') lwClose(); else if (a === 'spin') lwStart();
  });
  ['wheel', 'touchstart', 'touchmove'].forEach(t => m.addEventListener(t, function (e) {
    if (e.target && e.target.closest && e.target.closest('.lw-right')) e.stopPropagation();
  }, { passive: true }));
  document.getElementById('app').appendChild(m);
  return m;
}
/* Bật display:flex TRƯỚC khi render: lúc ẩn, clientHeight và --shop-h = 0 làm cổng compact đọc sai. */
function lwOpen() {
  lwCss(); const m = lwModal();
  m.style.display = 'flex'; LW_RT.sig = ''; lwRender(); lwHudPaint();
  lwBeep(720, 'triangle', .09, .035);
}
function lwClose() {
  if (LW_RT.spin) lwLand();            // ESC giữa vòng: đáp ngay, trao đủ quà
  const m = document.getElementById('lw-modal');
  if (m) m.style.display = 'none';
  if (typeof releaseFocus === 'function') { try { releaseFocus(); } catch (e) {} }
}
function lwShown() { const m = document.getElementById('lw-modal'); return !!(m && m.style.display === 'flex'); }

function lwOdds() {
  let h = '';
  for (let i = 0; i < 8; i++) {
    const s = LW_SECT[i];
    h += '<div class="lw-row ' + (s.gold ? 'gold ' : '') + (LW.lastIdx === i ? 'hit' : '') + '"><i>' + s.ic + '</i><b>' +
      s.tt + '</b><u>' + s.w + '%</u></div>';
  }
  return h;
}
function lwHist() {
  if (!LW.hist.length) return '<div class="lw-hist">Chưa có lượt quay nào. Lượt đầu tiên luôn MIỄN PHÍ.</div>';
  return '<div class="lw-hist">' + LW.hist.map(x => x.l).join('<br>') + '</div>';  // x.l đã gắn icon từ lwLand
}function lwRender() {
  const m = lwModal(); if (!m) return;
  const sig = [LW.day, LW.spun, LW.lastIdx, LW.hist.length, lwCompact(), lwFree(), lwCdText()].join('|');
  if (sig === LW_RT.sig) return;
  LW_RT.sig = sig;
  m.classList.toggle('lw-compact', lwCompact());
  const win = LW_RT.rw;
  m.innerHTML =
    '<div class="lw-head">🎡 VÒNG QUAY MAY MẮN<span class="lw-x" data-lw="close">✕</span></div>' +
    '<div class="lw-body"><div class="lw-left"><div id="lw-box"><canvas id="lw-cv"></canvas></div>' +
      (win ? '<div class="lw-win">🎉 <b>' + win.t + '</b> — ' + win.g + '</div>' : '') + '</div>' +
    '<div class="lw-right"><div class="lw-sec">THỂ LỆ</div><div class="lw-rule">Mỗi ngày <b>1 lượt MIỄN PHÍ</b>, không mua thêm — hoàn toàn ăn hên. ' +
      'Quà vào thẳng kho Tàng Bảo Các, Nhiệm Vụ Ngày và HUD ☕⚡ của game. Qua 0 giờ là hồi lượt.</div>' +
      '<div class="lw-sec">TỶ LỆ 8 Ô</div>' + lwOdds() +
      '<div class="lw-sec">LỊCH SỬ</div>' + lwHist() + '</div></div>' +
    '<div class="lw-foot">' +
      (LW.spun ? '<span class="lw-cd">⏳ Lượt mới sau ' + lwCdText() + ' · ' + LW.lastLabel + '</span>'
        : '<span class="lw-cd">🆓 Còn ' + (1 - LW.spun) + ' lượt miễn phí hôm nay (' + LW.day + ')</span>') +
      '<button class="lw-go ' + (!lwFree() || LW_RT.busy ? 'off' : '') + '" data-lw="spin">' +
      (LW_RT.busy ? '🎡 ĐANG QUAY…' : lwFree() ? '🎡 QUAY MIỄN PHÍ' : '🎡 HẾT LƯỢT HÔM NAY') + '</button></div>';
}

/* ---------- 6. VẼ ĐĨA ---------- */
const LW_FONT = '"Baloo 2","Segoe UI",sans-serif';
function lwStage() {
  const box = document.getElementById('lw-box'), cv = document.getElementById('lw-cv');
  if (!box || !cv) return null;
  const w = box.clientWidth, h = box.clientHeight;          // pixel THIẾT KẾ, không nhân --scale
  if (!w || !h) return null;
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  return { g: cv.getContext('2d'), w: w, h: h };
}
/* Ảnh bake: mực tròn 500px giữa ô 512 -> vẽ to hơn R*(512/500) để mép đĩa chạm
   đúng R, kim 12h mới khớp vách ảnh. Bản vector dự phòng khi thiếu ảnh: 8 quạt
   ngọc bích + 2 ô vàng, vành vàng, 24 đinh — vách vẫn ở bội số 45°. */
function lwDisc(g, R, compact) {
  if (IMG.luckyWheelDisc) { const s = R * (512 / 500); g.drawImage(IMG.luckyWheelDisc, -s, -s, s * 2, s * 2); return; }
  for (let i = 0; i < 8; i++) {
    g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, (i * 45 - 90) * Math.PI / 180, ((i * 45 + 45) - 90) * Math.PI / 180); g.closePath();
    g.fillStyle = LW_SECT[i].gold ? 'rgba(212,175,55,.55)' : (i % 2 ? '#0f4046' : '#123c40'); g.fill();
    g.strokeStyle = 'rgba(212,175,55,.85)'; g.lineWidth = 2; g.stroke();
  }
  g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2);
  g.lineWidth = 7; g.strokeStyle = '#d4af37'; g.stroke();
  g.lineWidth = 2; g.strokeStyle = 'rgba(6,24,27,.8)'; g.stroke();
  g.fillStyle = '#fcd34d';
  for (let i = 0; i < 24; i++) {
    const t = (i * 15 - 90) * Math.PI / 180;
    g.beginPath(); g.arc(Math.cos(t) * (R - 5), Math.sin(t) * (R - 5), compact ? 1.5 : 2.1, 0, 7); g.fill();
  }
}
/* Icon + chữ LUÔN thẳng đứng theo màn hình: VỊ TRÍ quay theo đĩa (gốc + LW_RT.ang
   tính mỗi khung hình) nhưng glyphs không xoay — hết cảnh TÚI COIN / TU VI 5′ ngược
   đầu. Mỗi nhãn tách 2 dòng, strokeText viền đen mỏng nên nổi trên cả quạt ngọc lẫn
   ô vàng kim. Icon 0.71R (dưới dải kim 0.82R->R), chữ neo 0.49R (trên nụ tâm 0.24R). */
function lwLabels(g, R, compact) {
  const fs = Math.max(9, Math.round(R * (compact ? .112 : .104))), is = Math.round(fs * 1.65);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < 8; i++) {
    const s = LW_SECT[i], th = (i * 45 + 22.5 + LW_RT.ang - 90) * Math.PI / 180;
    const ux = Math.cos(th), uy = Math.sin(th);
    g.font = '900 ' + is + 'px ' + LW_FONT;
    g.fillText(s.ic, ux * R * .71, uy * R * .71);
    const w = s.t.split(' ');
    g.font = '900 ' + fs + 'px ' + LW_FONT; g.lineJoin = 'round';
    g.lineWidth = Math.max(2, fs * .26); g.strokeStyle = 'rgba(4,16,19,.95)';
    g.fillStyle = s.gold ? '#fff4c2' : '#e8fff7';
    for (let k = 0; k < w.length; k++) {
      const x = ux * R * .49, y = uy * R * .49 + (k - (w.length - 1) / 2) * fs * 1.22;
      g.strokeText(w[k], x, y); g.fillText(w[k], x, y);
    }
  }
}
function lwNeedle(g, R, compact) {
  const jig = LW_RT.jig * (compact ? 2.2 : 3.4);
  g.save(); g.rotate(-jig * Math.PI / 180);
  const W = R * .085, yTip = -R * .82, yWing = -R + 3;   // mui NHIN VAO tam, nằm ở dải 12h
  if (IMG.luckyWheelParts) g.drawImage(IMG.luckyWheelParts, 0, 0, 512, 512, -W * 1.6, yWing, W * 3.2, R * .30);
  else {
    g.beginPath(); g.moveTo(0, yTip); g.lineTo(-W, yWing); g.lineTo(0, yWing + R * .10); g.lineTo(W, yWing); g.closePath();
    const gr = g.createLinearGradient(0, yWing, 0, yTip);
    gr.addColorStop(0, '#fff3c4'); gr.addColorStop(.55, '#fcd34d'); gr.addColorStop(1, '#b45309');
    g.fillStyle = gr; g.fill(); g.lineWidth = 2; g.strokeStyle = '#3b2a06'; g.stroke();
    g.beginPath(); g.arc(0, yWing + R * .09, W * .72, 0, 7); g.fillStyle = '#fde047'; g.fill();
    g.lineWidth = 1.5; g.strokeStyle = '#7c4a06'; g.stroke();
  }
  g.restore();
}
function lwHub(g, R, compact) {
  const r = R * (compact ? .24 : .19), busy = LW_RT.busy, can = lwFree() && !busy;
  if (IMG.luckyWheelParts) g.drawImage(IMG.luckyWheelParts, 512, 0, 512, 512, -r, -r, r * 2, r * 2);
  else {
    for (let i = 0; i < 8; i++) {                          // hoa sen ngọc bích
      const t = (i * 45) * Math.PI / 180;
      g.beginPath(); g.ellipse(Math.cos(t) * r * .62, Math.sin(t) * r * .62, r * .40, r * .21, t, 0, 7);
      g.fillStyle = i % 2 ? 'rgba(20,184,166,.55)' : 'rgba(45,212,191,.75)'; g.fill();
      g.strokeStyle = 'rgba(212,175,55,.7)'; g.lineWidth = 1; g.stroke();
    }
    g.beginPath(); g.arc(0, 0, r * .60, 0, 7);
    const gr = g.createRadialGradient(0, -r * .2, r * .1, 0, 0, r * .6);
    gr.addColorStop(0, can ? '#fde68a' : '#155e5b'); gr.addColorStop(1, can ? '#d4af37' : '#06282a');
    g.fillStyle = gr; g.fill(); g.lineWidth = 2.5; g.strokeStyle = can ? '#fbbf24' : '#8a7a3f'; g.stroke();
  }
  g.font = '900 ' + Math.max(8, Math.round(r * .42)) + 'px ' + LW_FONT;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 3; g.strokeStyle = 'rgba(4,16,19,.85)'; g.lineJoin = 'round';
  const lab = busy ? '…' : can ? 'QUAY' : 'HẾT';
  g.strokeText(lab, 0, 1); g.fillStyle = can ? '#3b2a06' : '#cfe9df'; g.fillText(lab, 0, 1);
  LW_RT.hit = r;                                          // tâm (0,0) đã translate sẵn ở lwDraw
}
function lwFx(g, R, dt) {
  if (!LW_RT.fx.length) return;
  const keep = [];
  for (const p of LW_RT.fx) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.l -= dt;
    if (p.l <= 0) continue; keep.push(p);
    g.globalAlpha = Math.max(0, Math.min(1, p.l * 2));
    g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fillStyle = p.c; g.fill();
  }
  g.globalAlpha = 1; LW_RT.fx = keep;
}
/* Pháo vàng kim cho hai ô đặc biệt: 46 tia tung lên từ mép trên đĩa. */
function lwBoom(R) {
  const c = ['#fcd34d', '#fde047', '#d4af37', '#fff4c2'];
  for (let i = 0; i < 46; i++) {
    const a = Math.random() * Math.PI * 2, sp = 90 + Math.random() * 190;
    LW_RT.fx.push({ x: 0, y: -R * .95, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, r: 1.4 + Math.random() * 2.4, l: .5 + Math.random() * .7, c: c[i % 4] });
  }
}
function lwDraw(dt) {
  const st = lwStage(); if (!st) return;
  const g = st.g, R = Math.min(st.w, st.h) / 2 - 2, c = lwCompact();
  g.clearRect(0, 0, st.w, st.h); g.save(); g.translate(st.w / 2, st.h / 2);
  g.save(); g.rotate(LW_RT.ang * Math.PI / 180);
  lwDisc(g, R, c);
  g.restore();                                    // nhãn vẽ ngoài rotate: chữ thẳng, vị trí vẫn theo đĩa
  lwLabels(g, R, c);
  /* vạch chia ngay dưới kim để việc "tick" khớp mắt với tai */
  g.beginPath(); g.moveTo(-1.5, -R + 1); g.lineTo(1.5, -R + 1); g.lineTo(0, -R * .84); g.closePath();
  g.fillStyle = 'rgba(253,224,71,.9)'; g.fill();
  lwFx(g, R, dt); lwNeedle(g, R, c); lwHub(g, R, c);
  g.restore();
}
/* ---------- 7. MÁY QUAY ---------- */
function lwStart() {
  if (LW_RT.busy || !lwFree()) { lwBeep(200, 'square', .12, .03); return; }
  LW.spun = 1; LW.day = lwDay(); lwSave();               // trừ lượt TRƯỚC khi quay
  const i = lwPick(), to = -(i * 45 + 22.5);              // kim 12h -> TÂM ô i
  LW_RT.win = i; LW_RT.rw = null; LW_RT.busy = true; LW_RT.fx = [];
  LW_RT.spin = { a0: LW_RT.ang, a1: LW_RT.ang + ((to - LW_RT.ang) % 360 + 360) % 360 +
    360 * (LW_TURNS + (Math.random() < .4 ? 1 : 0)), t: 0, dur: LW_SPIN_MS + Math.random() * LW_SPIN_JITTER, wall: Math.round(LW_RT.ang / 45) };
  lwBeep(560, 'triangle', .12, .04); lwRender(); lwHudPaint();
}
function lwLand() {
  if (!LW_RT.spin) return;
  LW_RT.ang = ((LW_RT.spin.a1 % 360) + 360) % 360 - 360;  // về góc dương tương đương gần 0
  const i = LW_RT.win, s = LW_SECT[i];
  LW_RT.spin = null; LW_RT.busy = false; LW_RT.jig = 0;
  const g = lwGive(i);                                     // mô tả thật -> banner/toast/lịch sử nói đúng
  LW.lastIdx = i; LW.lastLabel = s.ic + ' ' + s.tt;
  LW.hist.unshift({ i: i, l: s.ic + ' ' + g });
  LW.hist = LW.hist.slice(0, 5); LW_RT.rw = { t: s.ic + ' ' + s.tt, g: g }; lwSave();
  if (typeof showBanner === 'function') { try { showBanner('VÒNG QUAY MAY MẮN', s.ic + ' ' + s.tt, g, s.gold ? 'gold' : ''); } catch (e) {} }
  lwToast('🎡 ' + s.tt + ' — ' + g);
  if (s.gold) { lwBoom(Math.min(300, lwStage() ? lwStage().h / 2 : 150)); setTimeout(() => lwBeep(1318, 'triangle', .2, .05), 130); }
  lwBeep(s.gold ? 1046 : 784, 'triangle', .16, .05);
  LW_RT.sig = ''; lwRender(); lwHudPaint();
}
function lwTick() {
  const now = performance.now(), dt = now - (LW_RT.last || now);
  LW_RT.last = now;
  const s = dt > 0 && dt < 5000 ? dt : 0;                 // tab ẩn: không nhảy cóc dt khổng lồ
  if (LW.day !== lwDay()) {                               // mở tab xuyên 0 giờ
    LW.day = lwDay(); LW.spun = 0; LW_RT.rw = null; lwSave(); lwHudPaint(); LW_RT.sig = '';
    if (lwShown()) lwRender();
  }
  if (LW_RT.spin && !lwShown()) lwLand();   // ESC/closeAll giấu modal giữa vòng -> đáp ngay, trao đủ quà
  if (LW_RT.spin) {
    const sp = LW_RT.spin; sp.t += s;
    const p = Math.min(1, sp.t / sp.dur), e = 1 - Math.pow(1 - p, 5);
    LW_RT.ang = sp.a0 + (sp.a1 - sp.a0) * e;
    const wall = Math.floor(LW_RT.ang / 45);
    if (wall !== sp.wall) { sp.wall = wall; LW_RT.jig = 1; lwBeep(1500 + Math.random() * 260, 'square', .022, .016); }
    if (p >= 1) lwLand();
  }
  LW_RT.jig *= .82;
  LW_RT.acc += s;
  if (LW_RT.acc > 1000 && lwShown() && !LW_RT.busy) { LW_RT.acc = 0; LW_RT.sig = ''; lwRender(); }
  if (lwShown()) lwDraw(s / 1000);
  /* Vẽ nút MỖI khung như lcTick: vào/rời Khu 5 Zen & Khu 8 là #dock-tr đổi display
     ngay khung hình đó, để trễ 1 giây là nút 🎡 còn treo trên nền cắt cảnh. */
  lwHudPaint();
}

/* ---------- 8. MÓC ENGINE (ADD-ONLY) ---------- */
function lwHooks() {
  if (typeof render === 'function' && !window.__lwRenderHook) {
    window.__lwRenderHook = 1;
    const old = render, w = function () { try { lwTick(); } catch (e) {} return old.apply(this, arguments); };
    for (const k in old) if (/Hooked$/.test(k)) w[k] = old[k];   // giữ cờ *Hooked của module khác
    render = w;
  }
  /* Click vào nụ trung tâm = QUAY: đổi client px (đã nhân --scale) về pixel thiết kế. */
  document.addEventListener('click', function (e) {
    if (!lwShown() || !LW_RT.hit) return;
    const box = document.getElementById('lw-box'); if (!box) return;
    const r = box.getBoundingClientRect(); if (!r.width || !r.height) return;
    const x = (e.clientX - r.left) * (box.clientWidth / r.width) - box.clientWidth / 2;
    const y = (e.clientY - r.top) * (box.clientHeight / r.height) - box.clientHeight / 2;
    if (Math.sqrt(x * x + y * y) <= LW_RT.hit * 1.15) lwStart();
  }, true);
  if (typeof confirmResetGame === 'function' && !window.__lwResetHook) {
    window.__lwResetHook = 1;
    const oldR = confirmResetGame, wr = function () {
      try { localStorage.removeItem(LW_KEY); } catch (e) {}
      LW = lwLoad(); LW_RT.spin = null; LW_RT.busy = false; LW_RT.rw = null; LW_RT.sig = '';
      return oldR.apply(this, arguments);
    };
    for (const k in oldR) if (/Hooked$/.test(k)) wr[k] = oldR[k];
    confirmResetGame = wr;
  }
}

window.LUCKY_WHEEL = {
  st: function () { return LW; }, key: LW_KEY, sect: LW_SECT, rt: LW_RT,
  day: lwDay, free: lwFree, pick: lwPick, give: lwGive, start: lwStart, land: lwLand,
  save: lwSave, reset: function () { LW = lwDefault(); lwSave(); LW_RT.sig = ''; },
  open: lwOpen, close: lwClose, render: lwRender, tick: lwTick, draw: lwDraw, cd: lwCdText
};
if (typeof document !== 'undefined' && document.getElementById('app')) {
  LW = lwLoad(); lwCss(); lwHooks(); lwHudBtn(); lwHudPaint();
}
