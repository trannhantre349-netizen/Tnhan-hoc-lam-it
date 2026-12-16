/* ============================================================================
   IT-PASSPORT — THẺ CĂN CƯỚC KỸ SƯ IT & XUẤT ẢNH .PNG (V79, ADD-ONLY)
   ----------------------------------------------------------------------------
   Module NẠP THÊM: không sửa game.js/engine.js, không đụng save hay gameplay. Chỉ
   ĐỌC hồ sơ từ module đã có (skins.js avatar · cultivation-rank.js cảnh giới +
   danh hiệu · kpi-badges.js xếp loại · companion-pets.js linh thú · S.missionsDone
   tiến độ 8 khu) rồi vẽ thẻ tông Ngọc Bích – Vàng Kim trong modal riêng.

   KHOÁ RIÊNG it_passport_v1: saveData() (js/game.js:843) là danh sách trắng cứng
   nên key lạ dán lên S bị boot xoá sạch; kho riêng lại được save-backup.js tự sao
   lưu vì sbKeys() lặp toàn bộ localStorage.

   AVATAR CÓ BẢN VECTOR DỰ PHÒNG: skHeadInto() cắt từ sheet bake. Mở game bằng
   file:// thì Chrome coi ảnh cùng đĩa là cross-origin -> canvas TAINTED nên
   toBlob()/toDataURL() chết (js/assets.js:271). Thẻ ưu tiên sheet, khi bị chặn thì
   sơn chibi vector tự vẽ (0 byte ảnh nạp) -> luôn tải the-can-cuoc-it.png.
   ========================================================================= */

/* ---------- 1. KHOÁ & TRẠNG THÁI ---------- */
const IPASS_KEY = 'it_passport_v1';
const IPASS_FILE = 'the-can-cuoc-it.png';
const IPASS_DEF = { seen: 0, exports: 0 };
const IPASS_FONT = '"Baloo 2","Segoe UI",sans-serif';
const IPASS_MONO = '"JetBrains Mono","Consolas",monospace';
const IPASS_CARD = { W: 1000, H: 630, K: 2 };      // ảnh xuất 2000x1260
let IPASS = null;
const IPASS_R = { busy: false, down: null, avSig: '', prof: null, pt: 0, pn: 0, clean: null };

function ipassLoad() {
  let o = null;
  try { o = JSON.parse(localStorage.getItem(IPASS_KEY) || 'null'); } catch (e) { o = null; }
  if (!o || typeof o !== 'object') o = {};
  for (const k in IPASS_DEF) if (typeof o[k] !== typeof IPASS_DEF[k]) o[k] = IPASS_DEF[k];
  return o;
}
function ipassSave() { try { localStorage.setItem(IPASS_KEY, JSON.stringify(IPASS)); } catch (e) {} }
function ipassPad(n) { return String(n).padStart(2, '0'); }
function ipassDmy() { const d = new Date(); return ipassPad(d.getDate()) + '/' + ipassPad(d.getMonth() + 1) + '/' + d.getFullYear(); }

/* ---------- 2. HỒ SƠ TỔNG HỢP ---------- */
/* 8 khu, id đúng theo S.missionsDone: STAGES · win0..2 (job cài Win) ·
   LUNAR_STAGES · HV_PCS · hell_st1..5 + hell_king · XX_STATIONS · WG_STATIONS.
   Khu 5 là Thánh Đường Zen nên không có ải — đo bằng Sổ Nguyện Ước. */
const IPASS_KHU = [
  { ic: '🏙️', n: 'THÀNH PHỐ NETWORK', ids: ['nat', 'pcBuild', 'crimp', 'diag', 'quiz', 'helpdesk', 'patch', 'wifi', 'trace', 'socfw', 'nocload', 'boss'] },
  { ic: '🛣️', n: 'PHỐ NGOÀI', ids: ['win0', 'win1', 'win2'] },
  { ic: '🌙', n: 'CĂN CỨ MẶT TRĂNG', ids: ['lq_lab', 'lq_bio', 'lq_sat', 'lq_bay', 'lq_cable', 'lq_sec'] },
  { ic: '☁️', n: 'THIÊN ĐÀNG IT', ids: ['hv_pc1', 'hv_pc2', 'hv_pc3'] },
  { ic: '🕊️', n: 'THÁNH ĐƯỜNG TĨNH TÂM', zen: 1 },
  { ic: '🔥', n: 'ĐỊA NGỤC TRẦN NHÂN', ids: ['hell_st1', 'hell_st2', 'hell_st3', 'hell_st4', 'hell_st5', 'hell_king'] },
  { ic: '☯️', n: 'TÔNG MÔN TU TIÊN IT', ids: ['xx_dan', 'xx_jie'] },
  { ic: '🪦', n: 'NGHĨA TRANG WIN DẠO', ids: ['wg_slmgr', 'wg_keygen', 'wg_reg', 'wg_bsod'] }
];
const IPASS_ZEN = 3;                                 // 3 nguyện ước = trọn Khu 5
function ipassFlag(k) { return !!(S && S.missionsDone && S.missionsDone[k]); }
function ipassPrayers() {
  if (performance.now() - IPASS_R.pt < 2000) return IPASS_R.pn;    // đỡ parse localStorage mỗi khung
  let n = 0;
  try { const a = JSON.parse(localStorage.getItem('network_city_it_prayers') || '[]'); n = Array.isArray(a) ? a.length : 0; } catch (e) {}
  IPASS_R.pt = performance.now(); IPASS_R.pn = n; return n;
}
function ipassAreas() {
  return IPASS_KHU.map(function (a) {
    if (a.zen) return { ic: a.ic, n: a.n, done: Math.min(ipassPrayers(), IPASS_ZEN), total: IPASS_ZEN };
    let d = 0;
    a.ids.forEach(function (k) { if (ipassFlag(k)) d++; });
    return { ic: a.ic, n: a.n, done: d, total: a.ids.length };
  });
}
function ipassHash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h.toString(36).toUpperCase().slice(0, 6);
}
function ipassProfile() {
  const p = {
    name: (typeof playerName !== 'undefined' && playerName) ? String(playerName) : 'Nhân-IT',
    female: (typeof playerGender !== 'undefined' && playerGender === 'female'),
    lv: (S && S.level) || 1, xp: (S && S.xp) || 0, xpMax: (S && S.xpMax) || 300,
    job: (S && S.title) ? String(S.title) : 'Junior Network Engineer',
    realm: '—', realmIc: '☯️', danh: '—', kpi: '—', kpiIc: '📊', pet: '—', petIc: '🐾',
    areas: ipassAreas()
  };
  /* Mỗi dòng đọc một module anh em. Thiếu file thì lệnh gọi ném ReferenceError và
     try/catch giữ nguyên giá trị '—' — thẻ không bao giờ làm chết game. */
  try { const r = crRank(crRankIdx()); if (r) { p.realm = crRealm(r); p.realmIc = r.ic || '☯️'; } } catch (e) {}
  try { const t = crTitle(); if (t) p.danh = String(t); } catch (e) {}
  try { const g = KB_RANKS[kbRankIdx()]; if (g) { p.kpi = String(g.t); p.kpiIc = g.ic || '📊'; } } catch (e) {}
  try { const t = tlpAct(); if (t) { p.pet = String(t.name); p.petIc = t.ic || '🐾'; } } catch (e) {}
  let d = 0, tt = 0;
  p.areas.forEach(function (a) { d += a.done; tt += a.total; });
  p.done = d; p.total = tt; p.pct = tt ? Math.round(d / tt * 100) : 0;
  p.serial = 'ITC-' + String(p.lv).padStart(3, '0') + '-' + ipassHash(p.name + '|' + p.job);
  p.date = ipassDmy();
  return p;
}

/* ---------- 3. CSS NGỌC BÍCH – VÀNG KIM ---------- */
function ipassCss() {
  if (document.getElementById('ipass-style')) return;
  const s = document.createElement('style');
  s.id = 'ipass-style';
  /* Thanh cuộn VÀNG KIM 12px thuần ::-webkit-scrollbar — CẤM scrollbar-width /
     scrollbar-color: chạm hai tính đó là Chrome bỏ luôn khối webkit (đo 12->15px). */
  s.textContent = `
#ipass-modal{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:92%;max-width:560px;max-height:var(--shop-h,520px);z-index:129;display:none;flex-direction:column;overflow:hidden;border-radius:14px;background:linear-gradient(180deg,#06181b 0%,#0b2529 100%);border:1.5px solid #d4af37;color:#d1fae5;box-shadow:inset 0 0 0 1px rgba(251,191,36,.25),0 12px 36px rgba(0,0,0,.75);font:12.5px "Segoe UI",sans-serif}
#ipass-modal .ip-head{display:flex;align-items:center;padding:9px 10px;font:700 14px "Segoe UI",sans-serif;color:#fbbf24;letter-spacing:.3px;background:linear-gradient(90deg,#092c2e,#0f3d3e,#092c2e);border-bottom:1px solid rgba(212,175,55,.55)}
#ipass-modal .ip-x{margin-left:auto;width:26px;height:26px;flex:0 0 26px;border:1px solid rgba(212,175,55,.6);border-radius:6px;background:rgba(6,24,27,.6);color:#fbbf24;font:700 14px "Segoe UI",sans-serif;cursor:pointer}
#ipass-modal .ip-x:hover{background:#d4af37;color:#06181b} #ipass-modal .ip-body{padding:10px;overflow-y:auto}
#ipass-modal .ip-body::-webkit-scrollbar{width:12px} #ipass-modal .ip-body::-webkit-scrollbar-track{background:rgba(6,24,27,.85);border-radius:8px}
#ipass-modal .ip-body::-webkit-scrollbar-thumb{border-radius:8px;background:linear-gradient(180deg,#eab308,#ca8a04);border:2px solid #06181b;background-clip:padding-box}
#ipass-modal .ip-body::-webkit-scrollbar-thumb:hover{background:linear-gradient(180deg,#fbbf24,#d4af37);background-clip:padding-box} #ipass-modal .ip-body::-webkit-scrollbar-corner{background:transparent}
#ipass-modal .ip-card{display:flex;gap:12px;align-items:flex-start;padding:10px;border-radius:12px;background:linear-gradient(135deg,rgba(15,61,62,.9),rgba(6,24,27,.9));border:1px solid rgba(212,175,55,.5)}
#ipass-av{width:96px;height:96px;flex:0 0 96px;border-radius:12px;border:1.5px solid #d4af37;background:#08303a}
#ipass-modal .ip-col,#ipass-modal .ip-khu>div{flex:1 1 auto;min-width:0}
#ipass-modal .ip-name{font:800 20px "Segoe UI",sans-serif;color:#fbbf24;line-height:1.15}
#ipass-modal .ip-role{font:600 11.5px "Segoe UI",sans-serif;color:#5eead4;margin-top:2px}
#ipass-modal .ip-meta{display:grid;grid-template-columns:1fr 1fr;gap:4px 10px;margin-top:8px} #ipass-modal .ip-meta>div{display:flex;gap:5px;align-items:baseline;min-width:0}
#ipass-modal .ip-meta b{flex:0 0 auto;font:700 10px "Segoe UI",sans-serif;color:rgba(212,175,55,.85)} #ipass-modal .ip-meta em{font-style:normal;font:600 12px "Segoe UI",sans-serif;color:#e6fffa;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#ipass-modal .ip-sec{margin:12px 0 6px;font:700 11px "Segoe UI",sans-serif;color:#fbbf24;letter-spacing:.4px}
#ipass-modal .ip-khu{display:flex;align-items:center;gap:8px;padding:5px 0;border-top:1px dashed rgba(212,175,55,.22)} #ipass-modal .ip-khu>i{font-style:normal;font-size:16px;width:20px;text-align:center}
#ipass-modal .ip-khu .t{font:600 11.5px "Segoe UI",sans-serif;color:#d1fae5;white-space:nowrap;overflow:hidden;text-overflow:ellipsis} #ipass-modal .ip-khu .q{flex:0 0 auto;font:700 10.5px "Segoe UI",sans-serif;color:#5eead4}
#ipass-modal .ip-khu.full .q{color:#fbbf24} #ipass-modal .ip-bar{height:9px;border-radius:6px;background:rgba(6,24,27,.9);border:1px solid rgba(212,175,55,.4);overflow:hidden}
#ipass-modal .ip-bar>i{display:block;height:100%;border-radius:5px;background:linear-gradient(90deg,#eab308,#fbbf24)}
#ipass-modal .ip-foot{display:flex;gap:8px;align-items:center;padding:9px 10px;border-top:1px solid rgba(212,175,55,.45);background:rgba(6,24,27,.55)}
#ipass-modal .ip-go{padding:7px 12px;border-radius:9px;border:1.5px solid #d4af37;cursor:pointer;font:800 12px "Segoe UI",sans-serif;color:#06181b;background:linear-gradient(180deg,#fbbf24,#d4af37)}
#ipass-modal .ip-go:hover{filter:brightness(1.08)} #ipass-modal .ip-note{flex:1 1 auto;font:600 10.5px "Segoe UI",sans-serif;color:rgba(209,250,229,.7);text-align:right}
#ipass-btn{position:relative;width:26px;height:26px;border-radius:8px;border:1.5px solid #d4af37;cursor:pointer;padding:0;background:linear-gradient(180deg,#0f3d3e,#06181b);color:#fbbf24;font:700 13px "Segoe UI",sans-serif}
#ipass-btn:hover{background:linear-gradient(180deg,#155e60,#0b2529)} #ipass-btn.new::after{content:"";position:absolute;top:-3px;right:-3px;width:8px;height:8px;border-radius:50%;background:#ef4444;border:1px solid #06181b}
.ip-compact #ipass-modal .ip-card{padding:8px;gap:9px} .ip-compact #ipass-av{width:74px;height:74px;flex:0 0 74px} .ip-compact #ipass-modal .ip-name{font-size:17px}
.ip-compact #ipass-modal .ip-meta{grid-template-columns:1fr} .ip-compact #ipass-modal .ip-sec{margin:8px 0 4px}`;
  document.head.appendChild(s);
}

/* ---------- 4. DOM: NÚT HUD + MODAL ---------- */
function ipassRail() {
  if (typeof ebRail === 'function') return ebRail();
  let r = document.getElementById('hud-rail');
  if (!r) { r = document.createElement('div'); r.id = 'hud-rail'; r.addEventListener('pointerdown', ev => ev.stopPropagation()); document.getElementById('app').appendChild(r); }
  return r;
}
function ipassHudBtn() {
  const b = document.getElementById('ipass-btn');
  if (b) return b;
  const n = document.createElement('button');
  n.id = 'ipass-btn'; n.type = 'button'; n.textContent = '🪪'; n.title = 'Thẻ Căn Cước Kỹ Sư IT';
  n.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); ipassOpen(); };
  ipassRail().appendChild(n); return n;
}
function ipassHudPaint() {
  const b = document.getElementById('ipass-btn');
  if (!b) return;
  /* Ray ẩn theo #dock-tr: Khu 5 Zen và Khu 6/7/8 dọn HUD nên thẻ cũng biến mất. */
  const dock = document.getElementById('dock-tr'), r = document.getElementById('hud-rail');
  if (r) r.style.display = (!dock || getComputedStyle(dock).display === 'none') ? 'none' : 'flex';
  b.classList.toggle('new', !!(IPASS && !IPASS.seen));
}
function ipassModal() {
  let m = document.getElementById('ipass-modal');
  if (m) return m;
  m = document.createElement('div');
  m.id = 'ipass-modal'; m.className = 'modal';
  m.innerHTML = '<div class="ip-head">🪪 THẺ CĂN CƯỚC KỸ SƯ IT</div><div class="ip-body"></div>' +
    '<div class="ip-foot"><button class="ip-go" data-ipass="export">📸 XUẤT THẺ PNG</button>' +
    '<span class="ip-note"></span><button class="ip-x" data-ipass="close">✕</button></div>';
  const hit = function (e) { return (e.target && e.target.closest) ? e.target.closest('[data-ipass]') : null; };
  m.addEventListener('pointerdown', function (e) { e.stopPropagation(); IPASS_R.down = hit(e); });
  /* Nút chỉ ăn khi pointerdown và click rơi trên CÙNG NÓ: kéo thanh cuộn vàng rồi thả
     hờ lên [Xuất Thẻ] sẽ thành vô hiệu (khuôn data-dq của NHIỆM VỤ NGÀY). */
  m.addEventListener('click', function (e) {
    const b = hit(e), down = IPASS_R.down; IPASS_R.down = null;
    if (b && b === down) { if (b.getAttribute('data-ipass') === 'close') ipassClose(); else ipassExport(); }
  });
  document.getElementById('app').appendChild(m); return m;
}
function ipassOpen() {
  ipassModal().style.display = 'flex';               // flex TRƯỚC khi render (ẩn thì đo = 0)
  if (IPASS && !IPASS.seen) { IPASS.seen = 1; ipassSave(); }
  ipassRender(); ipassHudPaint();
}
function ipassClose() {
  const m = document.getElementById('ipass-modal'); if (m) m.style.display = 'none';
  if (typeof releaseFocus === 'function') { try { releaseFocus(); } catch (e) {} }
}
function ipassShown() { const m = document.getElementById('ipass-modal'); return !!m && m.style.display === 'flex'; }

/* ---------- 5. Modal: thẻ + 8 thanh tiến độ ---------- */
function ipassMeta(ic, t, v) { return '<div><b>' + ic + ' ' + t + '</b><em>' + v + '</em></div>'; }
function ipassRow(k) {
  const pc = Math.round(k.done / Math.max(1, k.total) * 100);
  return '<div class="ip-khu' + (pc >= 100 ? ' full' : '') + '"><i>' + k.ic + '</i>' +
    '<div><div class="t">' + k.n + '</div><div class="ip-bar"><i style="width:' + pc + '%"></i></div></div>' +
    '<div class="q">' + k.done + '/' + k.total + '</div></div>';
}
function ipassRender() {
  const body = document.querySelector('#ipass-modal .ip-body'), app = document.getElementById('app');
  if (!body) return;
  const p = ipassProfile(); IPASS_R.prof = p;
  /* Compact khi #app co nhỏ (màn ngang điện thoại 844x390): gọn avatar + 1 cột meta. */
  if (app) app.classList.toggle('ip-compact', (parseFloat(getComputedStyle(app).getPropertyValue('--shop-h')) || 520) < 430);
  body.innerHTML =
    '<div class="ip-card"><canvas id="ipass-av" width="96" height="96"></canvas><div class="ip-col">' +
    '<div class="ip-name">' + p.name + '</div><div class="ip-role">' + p.job + ' · Cấp ' + p.lv + '</div>' +
    '<div class="ip-meta">' +
    ipassMeta('🧍', 'GIỚI', p.female ? 'Nữ' : 'Nam') + ipassMeta(p.realmIc, 'CẢNH GIỚI', p.realm) +
    ipassMeta('🏅', 'DANH HIỆU', p.danh) + ipassMeta(p.kpiIc, 'KPI', p.kpi) +
    ipassMeta(p.petIc, 'LINH THÚ', p.pet) + ipassMeta('🎯', 'TỔNG', p.done + '/' + p.total + ' ải · ' + p.pct + '%') +
    '</div></div></div><div class="ip-sec">🗺️ TIẾN ĐỘ CHINH PHỤC 8 KHU VỰC</div>' +
    p.areas.map(ipassRow).join('') +
    '<div class="ip-sec" style="margin-bottom:0">🧾 Số ' + p.serial + ' · Cấp ngày ' + p.date + '</div>';
  const note = document.querySelector('#ipass-modal .ip-note');
  if (note) note.textContent = 'Đã xuất ' + (IPASS.exports | 0) + ' lần';
  IPASS_R.avSig = ''; ipassAvatar();
}

/* ---------- 6. AVATAR ---------- */
function ipassChibi(g, x, y, s, female) {
  /* Chibi IT vector: tóc · đầu · kính vàng · tai nghe có mic · cổ áo ngọc.
     Không drawImage ảnh nào -> canvas sạch, xuất được cả khi chạy file://. */
  const u = s / 100, PI = Math.PI;
  const E = function (col, cx, cy, rx, ry, a0, a1, rot) {          // ellipse lấp đầy
    g.fillStyle = col; g.beginPath();
    g.ellipse(cx * u, cy * u, rx * u, ry * u, rot || 0, a0 || 0, a1 === undefined ? PI * 2 : a1);
    g.fill();
  };
  g.save(); g.translate(x, y);
  g.fillStyle = '#0f3d3e'; g.beginPath();                           // thân áo ngọc viền vàng
  g.moveTo(10 * u, 100 * u); g.quadraticCurveTo(13 * u, 70 * u, 34 * u, 63 * u);
  g.lineTo(66 * u, 63 * u); g.quadraticCurveTo(87 * u, 70 * u, 90 * u, 100 * u);
  g.closePath(); g.fill(); g.strokeStyle = '#d4af37'; g.lineWidth = 2.4 * u; g.stroke();
  g.fillStyle = '#f2c9a4'; g.fillRect(43 * u, 54 * u, 14 * u, 14 * u);      // cổ
  E('#f7d9bb', 50, 38, 24, 26);                                     // đầu
  E(female ? '#43263c' : '#2b2118', 50, female ? 30 : 28, 27, female ? 25 : 21, PI); // tóc mái sau
  if (female) { E('#43263c', 26, 44, 8, 21, 0, undefined, .18); E('#43263c', 74, 44, 8, 21, 0, undefined, -.18); }
  else { g.fillStyle = '#2b2118'; g.fillRect(26 * u, 26 * u, 6 * u, 11 * u); g.fillRect(68 * u, 26 * u, 6 * u, 11 * u); }
  E('#f7d9bb', 50, 41, 20, 19);                                     // mặt chồng lên tóc
  g.strokeStyle = 'rgba(120,72,40,.3)'; g.lineWidth = 1.4 * u; g.stroke();
  E('#1b2b34', 42, 41, 2.6, 3.2); E('#1b2b34', 58, 41, 2.6, 3.2);   // mắt
  g.strokeStyle = '#d4af37'; g.lineWidth = 1.8 * u;                 // gọng kính vàng
  g.strokeRect(34 * u, 35 * u, 14 * u, 11 * u); g.strokeRect(52 * u, 35 * u, 14 * u, 11 * u);
  g.beginPath(); g.moveTo(48 * u, 40 * u); g.lineTo(52 * u, 40 * u); g.stroke();
  g.strokeStyle = 'rgba(120,72,40,.6)'; g.lineWidth = 1.5 * u;      // miệng cười
  g.beginPath(); g.arc(50 * u, 49 * u, 6 * u, .25, PI - .25); g.stroke();
  g.strokeStyle = '#2f6f7a'; g.lineWidth = 4.5 * u;                 // vòng tai nghe
  g.beginPath(); g.arc(50 * u, 37 * u, 26 * u, PI * 1.08, PI * 1.92); g.stroke();
  E('#eab308', 24, 41, 5, 8.5); E('#eab308', 76, 41, 5, 8.5);       // 2 chụp tai vàng
  g.strokeStyle = '#eab308'; g.lineWidth = 2 * u; g.beginPath();    // cần mic + đầu ngọc
  g.moveTo(24 * u, 49 * u); g.quadraticCurveTo(26 * u, 58 * u, 38 * u, 58 * u); g.stroke();
  E('#5eead4', 40, 58, 3, 3);
  g.restore();
}
function ipassFace(g, x, y, s, female, useSheet) {
  /* Ưu tiên cắt chân dung từ sheet bake cho khớp nhân vật đi ngoài đường; sheet
     chưa nạp, bị chặn, hoặc vẽ ra canvas nhiễm độc thì thay bằng chibi vector. */
  let ok = false;
  g.save(); g.beginPath(); g.rect(x, y, s, s); g.clip();
  if (useSheet && typeof skHeadInto === 'function' && typeof skSheetReady === 'function' && skSheetReady()) {
    g.translate(x, y);
    try { skHeadInto(g, s, s * .06); ok = true; } catch (e) { ok = false; }
    g.translate(-x, -y);
  }
  if (!ok) ipassChibi(g, x, y, s, female);
  g.restore();
  return ok;
}
function ipassAvatar() {
  const cv = document.getElementById('ipass-av'), p = IPASS_R.prof;
  if (!cv || !p) return;
  const ready = (typeof skSheetReady === 'function' && skSheetReady());
  const sig = (ready ? 'S' : 'V') + (p.female ? 'f' : 'm') + (typeof skEquipped === 'function' ? skEquipped() : '0');
  if (sig === IPASS_R.avSig) return; else IPASS_R.avSig = sig;
  const T = 96, d = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
  cv.width = cv.height = Math.round(T * d);
  const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0);
  const bg = g.createLinearGradient(0, 0, 0, T);                     // nền xanh da trời nhạt
  bg.addColorStop(0, '#dff2ff'); bg.addColorStop(1, '#7ec8ff'); g.fillStyle = bg; g.fillRect(0, 0, T, T);
  ipassFace(g, 0, 0, T, p.female, ready);
}

/* ---------- 7. THẺ XUẤT PNG (độ phân giải cao) ---------- */
function ipassRR(g, x, y, w, h, r) {                                // đường bo góc
  const k = Math.min(r, w / 2, h / 2);
  g.beginPath(); g.moveTo(x + k, y); g.lineTo(x + w - k, y); g.quadraticCurveTo(x + w, y, x + w, y + k);
  g.lineTo(x + w, y + h - k); g.quadraticCurveTo(x + w, y + h, x + w - k, y + h);
  g.lineTo(x + k, y + h); g.quadraticCurveTo(x, y + h, x, y + h - k);
  g.lineTo(x, y + k); g.quadraticCurveTo(x, y, x + k, y); g.closePath();
}
function ipassTxt(g, s, x, y, size, col, weight, align, mono) {
  g.font = (weight || 700) + ' ' + size + 'px ' + (mono ? IPASS_MONO : IPASS_FONT);
  g.fillStyle = col; g.textAlign = align || 'left'; g.textBaseline = 'alphabetic'; g.fillText(s, x, y); g.textAlign = 'left';
}
function ipassBox(g, x, y, w, h, r, fill, stroke, lw) {
  ipassRR(g, x, y, w, h, r);
  if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1.4; g.stroke(); }
}
function ipassLine(g, x1, y1, x2, y2, col, lw) {
  g.strokeStyle = col; g.lineWidth = lw || 1.2; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
}
function ipassCard(cv, p, useSheet) {
  const K = IPASS_CARD.K, W = IPASS_CARD.W, H = IPASS_CARD.H, G = '#d4af37';
  cv.width = W * K; cv.height = H * K;
  const g = cv.getContext('2d'); g.setTransform(K, 0, 0, K, 0, 0);
  const bg = g.createLinearGradient(0, 0, W, H);                   // nền ngọc bích
  bg.addColorStop(0, '#06181b'); bg.addColorStop(.55, '#0b2529'); bg.addColorStop(1, '#06181b');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const gl = g.createRadialGradient(W * .18, H * .1, 20, W * .18, H * .1, W * .62);
  gl.addColorStop(0, 'rgba(94,234,212,.15)'); gl.addColorStop(1, 'rgba(94,234,212,0)');
  g.fillStyle = gl; g.fillRect(0, 0, W, H);                         // quầng ngọc góc trái
  g.strokeStyle = G; g.lineWidth = 4; g.strokeRect(10, 10, W - 20, H - 20);
  g.strokeStyle = 'rgba(212,175,55,.35)'; g.lineWidth = 1.4; g.strokeRect(20, 20, W - 40, H - 40);
  for (let i = 0; i < 4; i++) {                                    // 4 hạt vàng góc thẻ
    g.save(); g.translate(i % 2 ? W - 20 : 20, i < 2 ? 20 : H - 20); g.rotate(Math.PI / 4);
    g.fillStyle = '#fbbf24'; g.fillRect(-7, -7, 14, 14); g.restore();
  }
  const hb = g.createLinearGradient(0, 0, W, 0);                    // dải tiêu đề
  hb.addColorStop(0, '#092c2e'); hb.addColorStop(.5, '#0f3d3e'); hb.addColorStop(1, '#092c2e');
  g.fillStyle = hb; g.fillRect(22, 22, W - 44, 74);
  ipassLine(g, 22, 96, W - 22, 96, 'rgba(212,175,55,.6)', 1.6);
  ipassTxt(g, '🪪 THẺ CĂN CƯỚC KỸ SƯ IT', 44, 66, 32, '#fbbf24', 800);
  ipassTxt(g, 'TNHAN HỌC LÀM IT · NETWORK CITY', W - 44, 66, 15, '#5eead4', 700, 'right');
  ipassBox(g, 40, 118, 206, 206, 16, 'rgba(6,24,27,.7)', G, 3);
  ipassFace(g, 44, 122, 198, p.female, !!useSheet);                 // khối chân dung
  ipassBox(g, 262, 118, 698, 206, 14, 'rgba(212,175,55,.12)');
  ipassTxt(g, p.name, 286, 170, 40, '#fbbf24', 800);
  ipassTxt(g, p.job + '  ·  CẤP ' + p.lv, 286, 200, 19, '#a7f3d0', 700);
  const L = [['🧍 GIỚI TÍNH', p.female ? 'NỮ' : 'NAM'], [p.realmIc + ' CẢNH GIỚI', p.realm],
    ['🏅 DANH HIỆU', p.danh], [p.kpiIc + ' XẾP LOẠI KPI', p.kpi],
    [p.petIc + ' LINH THÚ XUẤT CHIẾN', p.pet], ['⚡ TU VI', p.xp + ' / ' + p.xpMax + ' EXP']];
  for (let i = 0; i < L.length; i++) {                             // 2 cột x 3 dòng
    const x = 286 + (i % 2) * 348, y = 234 + ((i / 2) | 0) * 46;
    ipassTxt(g, L[i][0], x, y, 13, 'rgba(212,175,55,.85)', 700);
    ipassTxt(g, L[i][1], x, y + 23, 19, '#e6fffa', 800);
  }
  ipassTxt(g, '🗺️ TIẾN ĐỘ CHINH PHỤC 8 KHU VỰC', 40, 356, 17, '#fbbf24', 800);
  ipassLine(g, 40, 366, W - 40, 366, 'rgba(212,175,55,.45)');
  const q = p.areas, qw = (W - 110) / 2;                           // 2 cột x 4 hàng
  for (let i = 0; i < q.length; i++) {
    const x = 40 + (i % 2) * (qw + 30), y = 386 + ((i / 2) | 0) * 52;
    const pc = Math.round(q[i].done / Math.max(1, q[i].total) * 100);
    ipassTxt(g, q[i].ic, x, y + 17, 18, '#e6fffa', 700);
    ipassTxt(g, q[i].n, x + 30, y + 15, 15, pc >= 100 ? '#fbbf24' : '#d1fae5', 700);
    ipassTxt(g, q[i].done + '/' + q[i].total, x + qw - 4, y + 15, 14, '#5eead4', 800, 'right', true);
    ipassBox(g, x + 30, y + 22, qw - 34, 12, 6, 'rgba(6,24,27,.9)', 'rgba(212,175,55,.45)', 1.2);
    if (pc > 0) {
      const bf = g.createLinearGradient(x + 30, 0, x + qw, 0);
      bf.addColorStop(0, '#eab308'); bf.addColorStop(1, '#fbbf24');
      ipassBox(g, x + 31, y + 23, Math.max(6, (qw - 36) * pc / 100), 10, 5, bf);
    }
  }
  ipassLine(g, 40, 592, W - 40, 592, 'rgba(212,175,55,.35)');       // dải footer
  ipassTxt(g, 'Số ' + p.serial, 40, 614, 15, '#a7f3d0', 700, 'left', true);
  ipassTxt(g, 'Tổng tiến độ ' + p.pct + '%  ·  ' + p.done + '/' + p.total + ' ải', W / 2, 614, 15, '#fbbf24', 800, 'center');
  ipassTxt(g, 'Cấp ngày ' + p.date, W - 40, 614, 15, '#a7f3d0', 700, 'right');
}
function ipassSheetClean() {
  /* Dò nhiễm độc bằng canvas 1x1 willReadFrequently (readback tấm thẻ 2000x1260 vừa
     nặng vừa sinh cảnh báo): file:// coi ảnh bake cùng đĩa là cross-origin. */
  if (IPASS_R.clean !== null) return IPASS_R.clean;
  const c = document.createElement('canvas');
  c.width = c.height = 1;
  const g = c.getContext('2d', { willReadFrequently: true });
  try {
    if (typeof skSheetReady === 'function' && skSheetReady() && typeof skSheetImg === 'function') {
      g.drawImage(skSheetImg(), 0, 0, 1, 1); g.getImageData(0, 0, 1, 1);
    }
    IPASS_R.clean = true;
  } catch (e) { IPASS_R.clean = false; }
  return IPASS_R.clean;
}
function ipassGrab(url) {
  const a = document.createElement('a');
  a.href = url; a.download = IPASS_FILE; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
}
function ipassExport() {
  if (IPASS_R.busy) return;
  IPASS_R.busy = true;
  const p = ipassProfile(), cv = document.createElement('canvas');
  const stop = function (msg) { IPASS_R.busy = false; if (typeof showToast === 'function') showToast(msg); };
  const run = function (useSheet) {
    if (useSheet && !ipassSheetClean()) return run(false);          // file:// -> sơn lại vector
    ipassCard(cv, p, useSheet);
    let done = false;
    const guard = setTimeout(function () { if (!done) { done = true; stop('⚠️ Trình duyệt không phản hồi lệnh xuất thẻ'); } }, 5000);
    const ok = function (url, revoke) {
      if (done) return;
      done = true; clearTimeout(guard);
      try { ipassGrab(url); } catch (e) { return stop('⚠️ Không tải được thẻ: ' + e.message); }
      if (revoke) setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 8000);
      IPASS.exports = (IPASS.exports | 0) + 1; ipassSave(); stop('📸 Đã tải ' + IPASS_FILE);
    };
    const fail = function () { if (done) return; done = true; clearTimeout(guard); stop('⚠️ Canvas bị chặn nên không xuất được thẻ'); };
    /* Data-URL là lối thoát khi toBlob() im lặng (canvas nhiễm độc). */
    const viaUrl = function () { try { const u = cv.toDataURL('image/png'); if (u && u.length > 200) ok(u, false); else fail(); } catch (e) { fail(); } };
    try {
      if (typeof cv.toBlob === 'function') cv.toBlob(function (b) {
        if (b) return ok(URL.createObjectURL(b), true);
        if (useSheet) return run(false); viaUrl();
      }, 'image/png'); else viaUrl();
    } catch (e) { if (useSheet) return run(false); fail(); }
  };
  const go = function () { try { run(typeof skSheetReady === 'function' ? !!skSheetReady() : false); } catch (e) { stop('⚠️ Lỗi khi vẽ thẻ: ' + e.message); } };
  /* Chờ webfont nạp xong để dấu tiếng Việt trong ảnh xuất không rơi vào font dự phòng. */
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(go, go); else go();
}

/* ---------- 8. GẮN MÓC VÀO ENGINE (ADD-ONLY) + KHỞI ĐỘNG ---------- */
function ipassHooks() {
  /* Cờ gài trên window y như __dqRenderHook / __kbRenderHook: module khác đè lên render
     thì cờ của mình vẫn còn đó, không ai bọc trùng -> không có vòng lặp vô hạn. */
  if (typeof render !== 'function' || window.__ipassRenderHook) return;
  window.__ipassRenderHook = 1;
  const old = render, w = function () {
    try {
      ipassHudBtn(); ipassHudPaint();
      if (ipassShown()) {
        const p = ipassProfile(), o = IPASS_R.prof || {};
        if (p.lv !== o.lv || p.done !== o.done || p.pet !== o.pet || p.kpi !== o.kpi) ipassRender();
        else ipassAvatar();
      }
    } catch (e) {}
    return old.apply(this, arguments);
  };
  for (const k in old) if (/Hooked$/.test(k)) w[k] = old[k];
  render = w;
  if (typeof confirmResetGame === 'function' && !window.__ipassResetHook) {
    window.__ipassResetHook = 1;
    const oldR = confirmResetGame, wr = function () { try { localStorage.removeItem(IPASS_KEY); } catch (e) {} IPASS = ipassLoad(); return oldR.apply(this, arguments); };
    for (const k in oldR) if (/Hooked$/.test(k)) wr[k] = oldR[k];
    confirmResetGame = wr;
  }
}
window.IT_PASSPORT = {
  st: function () { return IPASS; }, prof: ipassProfile, areas: ipassAreas, open: ipassOpen,
  close: ipassClose, render: ipassRender, exportCard: ipassExport, card: ipassCard,
  chibi: ipassChibi, key: IPASS_KEY, file: IPASS_FILE
};
IPASS = ipassLoad(); ipassCss(); ipassHooks(); ipassHudBtn(); ipassHudPaint();
