/* ============================================================
   js/daily-quests.js — V78 NHIỆM VỤ NGÀY & ĐIỂM DANH 7 NGÀY

   ADD-ONLY: không sửa file khác, chỉ BỌC hàm sẵn có và đọc state của
   module khác qua tên global (mọi script chia sẻ một lexical scope).
   Nạp SAU hud-tips.js, TRƯỚC camera-zoom.js.

   Vì sao đếm theo SỰ KIỆN chứ không đếm S.missionsDone: minigame ở mọi
   khu CÀY LẠI được (hlMgWin/xxMgWin/lqmWin chỉ thưởng lần đầu nhưng ải
   vẫn chơi lại), nên "số mốc đã khoá" đứng yên với người chơi đã xong
   nội dung — nhiệm vụ ngày không bao giờ xong. dqWrap() bọc 9 cửa thắng
   ải + 5 kỹ năng Tứ Linh + ebKpiLog; cờ window.__dq*Hook và COPY cờ
   *Hooked của module khác lên wrapper mới, thiếu bước copy là hai addon
   cùng bọc một hàm sẽ re-wrap lẫn nhau mỗi frame (treo tab).

   Vì sao có khóa riêng it_daily_quests_v1: game.js boot gọi saveGame BẢN
   GỐC (saveData là const, whitelist cứng) trước khi addon kịp bọc nên key
   lạ nhét vào S luôn bị xoá. Khóa riêng thì save-backup.js cuốn theo miễn
   phí vì sbKeys() duyệt hết localStorage, không có whitelist.

   dqEnsureDay() so 'YYYY-MM-DD' mỗi nhịp → tab mở xuyên nửa đêm tự sang
   bộ nhiệm vụ mới, không cần tải lại trang.
   ============================================================ */

/* ---------- 1. TRẠNG THÁI + LƯU TRÌ ---------- */
const DQ_KEY = 'it_daily_quests_v1';
const DQ_PICK = 3;
const DQ_DEF = { day: '', quests: [], prog: {}, got: {}, streak: 0, last: '', tab: 0, dot: false };
let DQ = null;
/* Field chỉ sống lúc chạy — TÁCH khỏi DQ để JSON.stringify(DQ) không đụng
   object WIN của game.js (nó giữ cả node DOM). */
const DQ_RT = { win: null, down: null, acc: 0, last: 0, sig: '' };

function dqDefault() { return JSON.parse(JSON.stringify(DQ_DEF)); }
function dqLoad() {
  let o = null;
  try { o = JSON.parse(localStorage.getItem(DQ_KEY) || 'null'); } catch (e) { o = null; }
  const d = dqDefault();
  if (o && typeof o === 'object') {
    if (typeof o.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.day)) d.day = o.day;
    if (Array.isArray(o.quests)) d.quests = o.quests.filter(k => !!DQ_BY[k]).slice(0, DQ_PICK);
    if (o.prog && typeof o.prog === 'object') for (const k in o.prog) if (DQ_BY[k]) d.prog[k] = Math.max(0, Math.min(DQ_BY[k].n, o.prog[k] | 0));
    if (o.got && typeof o.got === 'object') for (const k in o.got) if (DQ_BY[k]) d.got[k] = 1;
    d.streak = Math.max(0, Math.min(7, o.streak | 0));
    if (typeof o.last === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.last)) d.last = o.last;
    d.tab = o.tab ? 1 : 0; d.dot = !!o.dot;
  }
  return d;
}
function dqSave() { try { localStorage.setItem(DQ_KEY, JSON.stringify(DQ)); } catch (e) {} }

/* ---------- 2. NGÀY THỰC + SEED ---------- */
function dqDayKey(ts) {
  const d = new Date(ts);
  return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
}
/* Số ngày tuyệt đối từ key (UTC để mùa lệch/giờ máy không làm sai hiệu số). */
function dqDayNum(k) {
  const p = String(k || '').split('-');
  return p.length === 3 ? Math.floor(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000) : 0;
}
function dqMulberry(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/* Seed = FNV hash của 'YYYY-MM-DD' → cùng ngày luôn ra cùng 3 nhiệm vụ (F5 không
   đảo danh sách), khác ngày là khác bộ. Rút gọn: xáo rồi lấy 3 cái đầu. */
function dqPick(day) {
  let h = 2166136261;
  for (let i = 0; i < day.length; i++) { h ^= day.charCodeAt(i); h = Math.imul(h, 16777619); }
  const rnd = dqMulberry(h >>> 0), ids = DQ_POOL.map(q => q.id);
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)), t = ids[i]; ids[i] = ids[j]; ids[j] = t; }
  return ids.slice(0, DQ_PICK);
}
function dqEnsureDay() {
  const k = dqDayKey(Date.now());
  if (DQ.day === k && DQ.quests.length === DQ_PICK) return false;
  DQ.day = k; DQ.quests = dqPick(k); DQ.prog = {}; DQ.got = {}; DQ.dot = true; DQ_RT.sig = '';
  dqSave();
  return true;
}

/* ---------- 3. KHO NHIỆM VỤ (ev khớp dqEvent) ---------- */
const DQ_POOL = [
  { id: 'q1', ev: 'mg1', n: 1, ic: '🖥️', t: 'Xong 1 ải ở Khu 1 — Trụ Sở IT', d: 'Vào Tòa Nhà IT, làm bất kỳ ải nào tới màn sao.', coin: 300, exp: 180 },
  { id: 'q2', ev: 'mg2', n: 1, ic: '🪟', t: 'Hoàn tất 1 job Cài Win hoặc trả máy ở Phố Ngoài', d: 'Tiệm Sửa Máy / khách Cài Win — hết câu hỏi là tính.', coin: 420, exp: 240 },
  { id: 'q3', ev: 'mg3', n: 1, ic: '🌙', t: 'Vượt 1 ải kỹ thuật ở Trạm Mặt Trăng', d: 'Bay lên Khu 3, phá 1 trạm thí nghiệm.', coin: 460, exp: 260 },
  { id: 'q4', ev: 'mg4', n: 1, ic: '☁️', t: 'Code cứu 1 nhân viên ở Khu 4 — Thiên Đình', d: 'Sửa bug cho NPC ở trạm lập trình.', coin: 500, exp: 280 },
  { id: 'q5', ev: 'mg6', n: 1, ic: '🔥', t: 'Vượt 1 ải ở Khu 6 — Địa Ngục Dữ Liệu', d: 'Một trạm khôi phục dữ liệu là đủ.', coin: 560, exp: 320 },
  { id: 'q6', ev: 'dan', n: 1, ic: '⚗️', t: 'Luyện thành 1 lô Linh Đan ở Tông Môn', d: 'Khu 7, trạm Luyện Đan — phải thắng, không cần lần đầu.', coin: 380, exp: 200, thach: 1 },
  { id: 'q7', ev: 'jie', n: 1, ic: '⚡', t: 'Vượt kiếp thành công 1 lần', d: 'Khu 7, trạm Độ Kiếp. Thua thì chưa tính.', coin: 620, exp: 360, thach: 1 },
  { id: 'q8', ev: 'mg8', n: 1, ic: '🪦', t: 'Dẹp 1 ải ở Khu 8 — Nghĩa Địa Win', d: 'BSOD / keygen / registry / quản lý ổ.', coin: 540, exp: 300 },
  { id: 'q9', ev: 'tlp', n: 2, ic: '🐉', t: 'Kích hoạt 2 lượt kỹ năng Tứ Linh', d: 'Phượng Hoàng gợi ý, Bạch Hổ gầm, Thanh Long thu, Thần Quy đỡ.', coin: 340, exp: 200 },
  { id: 'q10', ev: 'bot', n: 1, ic: '🚨', t: 'Tự tay xử lý 1 báo động khẩn cấp', d: 'Vào ải trước khi Bot Trực Ca kịp cứu mới tính.', coin: 700, exp: 380 },
  { id: 'q11', ev: 'mgt', n: 1, ic: '📈', t: 'Xử xong 1 trạm Xu Hướng', d: 'AI / lừa đảo / DDoS / định tuyến.', coin: 480, exp: 260 },
  { id: 'q12', ev: 'mg', n: 3, ic: '🎯', t: 'Hoàn thành 3 ải bất kỳ, khu nào cũng được', d: 'Mọi ải ở mọi khu đều đếm vào nhiệm vụ này.', coin: 650, exp: 400, thach: 1 }
];
const DQ_BY = {};
for (const q of DQ_POOL) DQ_BY[q.id] = q;

/* Điểm danh tăng dần ngày 1..7; Linh Thạch chỉ tới tay nếu xianxia-shop.js đã nạp. */
const DQ_SIGN = [
  { coin: 200, exp: 120, thach: 0 }, { coin: 320, exp: 180, thach: 0 }, { coin: 460, exp: 240, thach: 1 },
  { coin: 620, exp: 320, thach: 1 }, { coin: 820, exp: 420, thach: 1 }, { coin: 1080, exp: 540, thach: 2 },
  { coin: 1600, exp: 900, thach: 3 }
];
const DQ_MILE = { coin: 2500, exp: 1400, thach: 5 };

/* ---------- 4. CẤP PHÁT ---------- */
function dqThach(n) {
  if (!n) return false;
  try {
    if (typeof XS !== 'undefined' && XS && typeof xsSave === 'function') { XS.thach = (XS.thach | 0) + n; xsSave(); return true; }
  } catch (e) {}
  return false;
}
function dqGive(rw) {
  if (typeof addCoin === 'function' && rw.coin) addCoin(rw.coin);
  if (typeof addXP === 'function' && rw.exp) addXP(rw.exp);
  return dqThach(rw.thach | 0);
}
function dqToast(t) { if (typeof showToast === 'function') { try { showToast(t); } catch (e) {} } }
function dqBeep(f) { if (typeof beep === 'function') { try { beep(f, 'triangle', .12, .04); } catch (e) {} } }
function dqRewardText(t, rw, th) {
  return t + ': +' + rw.coin + ' Coin · +' + rw.exp + ' EXP' + (th ? ' · +' + rw.thach + ' Linh Thạch' : '');
}

function dqEvent(ev, n) {
  if (!DQ) return;
  dqEnsureDay();
  let hit = false;
  for (const id of DQ.quests) {
    const q = DQ_BY[id];
    if (!q || q.ev !== ev || DQ.got[id] || (DQ.prog[id] | 0) >= q.n) continue;
    DQ.prog[id] = Math.min(q.n, (DQ.prog[id] | 0) + (n || 1));
    if (DQ.prog[id] >= q.n) DQ.dot = true;
    hit = true;
  }
  if (hit) { DQ_RT.sig = ''; dqSave(); }
}
function dqWin(area) { dqEvent('mg', 1); if (area) dqEvent('mg' + area, 1); }

function dqClaim(id) {
  const q = DQ_BY[id];
  if (!q || DQ.got[id] || (DQ.prog[id] | 0) < q.n) return;
  DQ.got[id] = 1;
  const th = dqGive(q);
  DQ.dot = dqPending(); dqSave();
  dqBeep(880); dqToast('🎁 ' + dqRewardText('Quà nhiệm vụ "' + q.t + '"', q, th));
}
function dqSign() {
  const today = dqDayKey(Date.now());
  if (DQ.last === today) { dqToast('📅 Hôm nay đã điểm danh rồi — quay lại ngày mai để giữ chuỗi.'); return; }
  const gap = DQ.last ? dqDayNum(today) - dqDayNum(DQ.last) : 99;
  DQ.streak = (gap === 1 && DQ.streak < 7) ? DQ.streak + 1 : 1;
  DQ.last = today;
  const rw = DQ_SIGN[DQ.streak - 1], th = dqGive(rw);
  let msg = '📌 ' + dqRewardText('Điểm danh ngày ' + DQ.streak + '/7', rw, th);
  if (DQ.streak === 7) {
    const th2 = dqGive(DQ_MILE);
    msg += ' | ' + dqRewardText('MỐC 7 NGÀY bất khả chiến bại', DQ_MILE, th2);
    if (typeof showBanner === 'function') { try { showBanner('🏆 CHUỖI 7 NGÀY', 'Bạn đã điểm danh đủ 7 ngày liên tiếp', dqRewardText('Thưởng mốc', DQ_MILE, th2) + ' · Mai bắt đầu chu kỳ mới.', 'gold'); } catch (e) {} }
  }
  DQ.dot = dqPending(); dqSave();
  dqBeep(DQ.streak === 7 ? 1040 : 760); dqToast(msg);
  if (typeof updateQuestHUD === 'function') { try { updateQuestHUD(); } catch (e) {} }
}
function dqReady() { const r = []; for (const id of DQ.quests) if (!DQ.got[id] && (DQ.prog[id] | 0) >= DQ_BY[id].n) r.push(id); return r; }
function dqPending() { return dqReady().length > 0 || DQ.last !== dqDayKey(Date.now()); }

/* ---------- 5. CSS NGỌC BÍCH – VÀNG KIM ---------- */
function dqCss() {
  if (document.getElementById('dq-style')) return;
  const s = document.createElement('style');
  s.id = 'dq-style';
  s.textContent = [
    '#dq-btn{position:absolute;top:120px;right:128px;z-index:96;width:34px;height:28px;border-radius:9px;border:1px solid rgba(212,175,55,.7);background:rgba(7,28,32,.9);color:#ffe08a;font-size:15px;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0;line-height:1;box-shadow:0 2px 10px rgba(0,0,0,.45)}',
    '#dq-btn:hover{border-color:#fbbf24;color:#fbbf24}',
    '#dq-btn::after{content:"";position:absolute;top:-3px;right:-3px;width:9px;height:9px;border-radius:50%;background:#ef4444;border:1.5px solid #06181b;display:none}',
    '#dq-btn.dot::after{display:block}',
    /* Cùng bảng màu #cr-modal (cultivation-rank.js): nền #06181b→#0b2529, viền kép
       vàng kim 1,5px + inset 1px, header ngọc lục bảo 3 điểm, ✕ ô vuông bo góc. */
    '#dq-modal{display:none;flex-direction:column;position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:92%;max-width:560px;z-index:128;overflow:hidden;box-sizing:border-box;color:#e6f7f2;max-height:var(--shop-h,520px);background:linear-gradient(180deg,#06181b 0%,#0b2529 100%);border:1.5px solid #d4af37;border-radius:16px;font:12.5px "Segoe UI",sans-serif;box-shadow:inset 0 0 0 1px rgba(251,191,36,.25),0 12px 36px rgba(0,0,0,.75)}',
    '#dq-modal .m-head{background:linear-gradient(90deg,#092c2e,#0f3d3e,#092c2e);border-bottom:1.5px solid rgba(212,175,55,.72);color:#fbbf24;font-size:11.5px;letter-spacing:.4px;padding:9px 13px}',
    '#dq-modal .m-close{width:20px;height:20px;padding:0;border-radius:7px;display:flex;align-items:center;justify-content:center;border:1.5px solid #d4af37;background:rgba(6,24,27,.5);color:#fbbf24;font-size:10px;font-weight:900;cursor:pointer}',
    '#dq-modal .m-close:hover{background:rgba(251,191,36,.18)}',
    '.dq-top{flex-shrink:0;margin:6px 8px 0;padding:7px 10px 6px;border-radius:12px;background:rgba(9,44,46,.42);border:1px solid rgba(20,184,166,.22)}',
    '.dq-now{font-size:15px;font-weight:900;color:#fbbf24;letter-spacing:.2px}',
    '.dq-sub{margin-top:2px;font-size:10px;font-weight:800;color:#8fb8b3}.dq-sub b{color:#34d399}',
    '.dq-chip{display:inline-block;margin-top:5px;margin-right:6px;padding:3px 8px;border-radius:9px;font-size:9.5px;font-weight:900;background:rgba(20,184,166,.12);border:1px solid rgba(52,211,153,.28);color:#a7f3d0}',
    '.dq-chip.gold{background:rgba(251,191,36,.12);border-color:rgba(212,175,55,.6);color:#fbbf24}',
    '.dq-tabs{display:flex;gap:6px;padding:6px 8px;flex-shrink:0}',
    '.dq-tab{flex:1;border:1.5px solid rgba(212,175,55,.28);background:rgba(15,46,52,.7);color:#9fd8c8;border-radius:10px;padding:5px 8px;font:900 11px "Segoe UI",sans-serif;cursor:pointer;font-family:inherit}',
    '.dq-tab.on{background:linear-gradient(180deg,#14b8a6,#0c5f57);color:#f0fdf4;border-color:#fbbf24;box-shadow:0 4px 14px rgba(20,184,166,.24)}',
    /* THANH CUỘN VÀNG KIM 12px — CẤM khai scrollbar-width/scrollbar-color: vừa khai
       là Chrome chuyển sang bộ vẽ chuẩn và vứt mọi quy tắc ::-webkit-scrollbar*
       (đo thật: webkit 12px -> rãnh 12, thêm scrollbar-color -> 15, thin -> 10). */
    '.dq-list{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;-webkit-overflow-scrolling:touch;pointer-events:auto;padding:6px 10px 12px}',
    '.dq-list::-webkit-scrollbar{width:12px}',
    '.dq-list::-webkit-scrollbar-track{background:rgba(6,24,27,.85);border-radius:6px;border:1px solid rgba(212,175,55,.16)}',
    '.dq-list::-webkit-scrollbar-thumb{background:linear-gradient(180deg,#eab308,#ca8a04);border-radius:7px;border:2px solid #06181b;background-clip:padding-box;min-height:34px}',
    '.dq-list::-webkit-scrollbar-thumb:hover,.dq-list::-webkit-scrollbar-thumb:active{background:linear-gradient(180deg,#fbbf24,#d4af37)}',
    '.dq-list::-webkit-scrollbar-corner{background:transparent}',
    '.dq-row{display:flex;align-items:center;gap:8px;padding:6px 12px 6px 8px;margin-bottom:5px;border-radius:10px;box-sizing:border-box;border:1.5px solid rgba(20,184,166,.22);background:rgba(8,28,32,.9);user-select:none;-webkit-user-select:none}',
    '.dq-row.rdy{border-color:#fbbf24;background:rgba(251,191,36,.12)}.dq-row.done{opacity:.62;border-color:rgba(20,184,166,.18)}',
    '.dq-ic{font-size:17px;width:22px;text-align:center;flex-shrink:0}.dq-info{flex:1;min-width:0}',
    '.dq-info b{display:block;font-size:10.5px;font-weight:900;color:#eafff8;overflow-wrap:anywhere}',
    '.dq-info s{display:block;text-decoration:none;font-size:8.5px;font-weight:800;color:#8fb8b3;line-height:1.4}',
    '.dq-bar{display:block;margin-top:4px;height:7px;border-radius:4px;background:rgba(3,14,16,.8);border:1px solid rgba(212,175,55,.34);overflow:hidden}',
    '.dq-fill{display:block;height:100%;background:linear-gradient(90deg,#0f766e,#14b8a6,#fbbf24);transition:width .25s}',
    '.dq-tag{font-size:8px;font-weight:900;color:#fbbf24;white-space:nowrap;flex-shrink:0;text-align:right}.dq-tag em{font-style:normal;display:block;color:#34d399}',
    '.dq-btn{border:1.5px solid #d4af37;background:linear-gradient(180deg,rgba(20,184,166,.42),rgba(9,44,46,.92));color:#ffeab0;border-radius:8px;padding:4px 8px;font:900 9px "Segoe UI",sans-serif;cursor:pointer;font-family:inherit;flex-shrink:0}',
    '.dq-btn:hover{border-color:#fbbf24;color:#fff6dd}',
    '.dq-btn.rdy{background:linear-gradient(180deg,#fcd34d,#e0a52a);color:#3b2a06;border-color:#d4af37;box-shadow:0 0 10px rgba(251,191,36,.4)}',
    '.dq-note{font-size:9px;font-weight:800;color:#7fd1b9;padding:2px 4px 8px;line-height:1.5}.dq-note b{color:#fbbf24}',
    '.dq-grid{display:flex;gap:4px;margin-top:2px}',
    '.dq-dn{flex:1;min-width:0;border:1.5px solid rgba(20,184,166,.2);border-radius:9px;background:rgba(8,28,32,.86);padding:4px 2px;text-align:center;box-sizing:border-box}',
    '.dq-dn u{display:block;text-decoration:none;font-size:8px;font-weight:900;color:#8fb8b3}',
    '.dq-dn b{display:block;font-size:11px;font-weight:900;color:#eafff8}',
    '.dq-dn i{display:block;font-style:normal;font-size:7.5px;font-weight:800;color:#7fd1b9;line-height:1.35}',
    '.dq-dn.got{border-color:#10b981;background:rgba(16,185,129,.16)}.dq-dn.got b{color:#6ee7b7}',
    '.dq-dn.cur{border-color:#fbbf24;background:rgba(251,191,36,.12);box-shadow:0 0 10px rgba(251,191,36,.22)}.dq-dn.m7 b{color:#fbbf24}',
    '#dq-modal.dq-compact .dq-now{font-size:13px}#dq-modal.dq-compact .dq-top{padding:6px 10px 4px}',
    '#dq-modal.dq-compact .dq-row{padding:5px 7px}#dq-modal.dq-compact .dq-info s{font-size:8px}',
    '#dq-modal.dq-compact .m-close{width:26px;height:26px;font-size:12px}'
  ].join('');
  document.head.appendChild(s);
}

/* ---------- 6. VỎ MODAL + NÚT HUD ---------- */
function dqEl(id, tag) {
  let e = document.getElementById(id);
  if (e) return e;
  e = document.createElement(tag || 'div');
  e.id = id;
  e.addEventListener('pointerdown', ev => ev.stopPropagation());
  document.getElementById('app').appendChild(e);
  return e;
}
function dqRail() {
  /* emergency-bot.js nạp trước nên thường đã có ray + ebRail(); giữ nhánh tự tạo
     để module chạy độc lập được khi thiếu file kia. */
  if (typeof ebRail === 'function') return ebRail();
  let r = document.getElementById('hud-rail');
  if (!r) { r = document.createElement('div'); r.id = 'hud-rail'; r.addEventListener('pointerdown', ev => ev.stopPropagation()); document.getElementById('app').appendChild(r); }
  return r;
}
function dqHudBtn() {
  const b = dqEl('dq-btn', 'button');
  b.type = 'button';
  if (!b.onclick) b.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); dqOpen(); };
  b.textContent = '📅';
  b.title = 'Nhiệm Vụ Ngày & Điểm Danh 7 Ngày';
  const r = dqRail();
  if (b.parentNode !== r) r.appendChild(b);
  return b;
}
function dqHudPaint() {
  const b = document.getElementById('dq-btn');
  if (!b) return;
  /* Ray ẩn theo #dock-tr — Khu 5 Zen và Khu 6/7/8 dọn HUD (đúng khuôn kbHudPaint). */
  const dock = document.getElementById('dock-tr'), r = document.getElementById('hud-rail');
  if (r) r.style.display = (!dock || getComputedStyle(dock).display === 'none') ? 'none' : 'flex';
  b.classList.toggle('dot', !!(DQ && DQ.dot));
}
function dqModal() {
  let m = document.getElementById('dq-modal');
  if (m) return m;
  m = document.createElement('div');
  m.id = 'dq-modal'; m.className = 'modal';
  m.addEventListener('click', function (e) {
    const b = e.target && e.target.closest ? e.target.closest('[data-dq]') : null;
    /* Nút chỉ ăn khi pointerdown và click rơi TRÊN CÙNG NÓ: kéo thanh cuộn vàng
       rồi thả hờ lên [Nhận] sẽ thành vô hiệu (khuôn data-kb của bảng KPI). */
    const down = DQ_RT.down; DQ_RT.down = null;
    if (!b || b !== down) return;
    const a = b.getAttribute('data-dq');
    if (a === 'close') dqClose();
    else if (a === 'tab') { DQ.tab = +b.getAttribute('data-i'); DQ_RT.sig = ''; dqSave(); dqRender(); }
    else if (a === 'claim') dqClaim(b.getAttribute('data-id'));
    else if (a === 'sign') dqSign();
  });
  ['wheel', 'touchstart', 'touchmove', 'pointerdown'].forEach(function (t) {
    m.addEventListener(t, function (e) { if (e.target && e.target.closest && e.target.closest('.dq-list')) e.stopPropagation(); }, { passive: true });
  });
  m.addEventListener('pointerdown', function (e) { DQ_RT.down = (e.target && e.target.closest) ? e.target.closest('[data-dq]') : null; }, { passive: true });
  document.getElementById('app').appendChild(m);
  return m;
}
function dqOpen() {
  dqCss();
  dqEnsureDay();
  const m = dqModal();
  /* Bật display:flex TRƯỚC khi render: lúc ẩn mọi số đo layout (clientHeight,
     --shop-h) đều = 0 nên cổng dqShown() và cổng compact đọc sai. */
  m.style.display = 'flex';
  m.innerHTML = '';
  DQ_RT.sig = ''; DQ_RT.down = null;
  DQ.dot = false; dqSave();
  dqRender();
  dqBeep(720);
}
function dqClose() {
  const m = document.getElementById('dq-modal');
  if (m) m.style.display = 'none';
  if (typeof releaseFocus === 'function') { try { releaseFocus(); } catch (e) {} }
}
function dqShown() { const m = document.getElementById('dq-modal'); return !!(m && m.style.display === 'flex'); }

/* ---------- 7. VẺ ---------- */
function dqRow(q) {
  const cur = Math.min(q.n, DQ.prog[q.id] | 0), got = !!DQ.got[q.id], rdy = !got && cur >= q.n;
  const right = got ? '<span class="dq-tag">🎁 ĐÃ NHẬN<em>+' + q.coin + ' Coin</em></span>'
    : rdy ? '<button class="dq-btn rdy" data-dq="claim" data-id="' + q.id + '">🎁 NHẬN</button>'
      : '<span class="dq-tag">' + cur + '/' + q.n + '<em>+' + q.coin + ' 🪙 · +' + q.exp + ' XP</em></span>';
  return '<div class="dq-row ' + (rdy ? 'rdy' : '') + (got ? ' done' : '') + '"><span class="dq-ic">' + q.ic + '</span>' +
    '<span class="dq-info"><b>' + q.t + '</b><s>' + q.d + '</s>' +
    '<span class="dq-bar"><span class="dq-fill" style="width:' + Math.round(cur / q.n * 100) + '%"></span></span></span>' + right + '</div>';
}
function dqCell(i) {
  const rw = DQ_SIGN[i], done = i < DQ.streak, cur = i === DQ.streak && DQ.last !== dqDayKey(Date.now());
  return '<div class="dq-dn ' + (i === 6 ? 'm7 ' : '') + (done ? 'got ' : '') + (cur ? 'cur' : '') + '">' +
    '<u>NGÀY ' + (i + 1) + '</u><b>' + (done ? '✔' : i === 6 ? '🏆' : '🎁') + '</b>' +
    '<i>' + rw.coin + ' 🪙<br>' + rw.exp + ' XP' + (rw.thach ? '<br>' + rw.thach + ' 💎' : '') + '</i></div>';
}
function dqSig() {
  const p = [], g = [];
  for (const id of DQ.quests) { p.push(DQ.prog[id] | 0); g.push(DQ.got[id] ? 1 : 0); }
  return [DQ.day, DQ.quests.join(','), p.join(''), g.join(''), DQ.streak, DQ.last, DQ.tab].join('~');
}
function dqRender() {
  if (!dqShown()) return;
  const sig = dqSig();
  if (sig === DQ_RT.sig) return;
  DQ_RT.sig = sig;
  const m = dqModal(), list = m.querySelector('.dq-list'), keep = list ? list.scrollTop : 0;
  const done = DQ.quests.filter(id => DQ.got[id]).length, rdy = dqReady().length;
  const today = dqDayKey(Date.now()), signed = DQ.last === today, next = DQ.streak >= 7 ? 0 : DQ.streak;
  let body;
  if (DQ.tab === 0) {
    body = '<div class="dq-note">💡 Ba nhiệm vụ đổi mới mỗi ngày <b>' + today + '</b> và <b>tự reset lúc nửa đêm</b> — làm lại ải cũ vẫn tính, nên người chơi đã xong nội dung vẫn cày được. Quà đi qua addCoin/addXP nên ăn đủ hệ số đang bật.</div>' +
      DQ.quests.map(id => dqRow(DQ_BY[id])).join('');
  } else {
    body = '<div class="dq-note">📌 Điểm danh <b>đúng 1 lần mỗi ngày</b>. Bỏ 1 ngày là chuỗi về 1; đủ <b>7 ngày</b> nhận mốc lớn rồi chu kỳ mới bắt đầu.</div>' +
      '<div class="dq-grid">' + DQ_SIGN.map((x, i) => dqCell(i)).join('') + '</div><div style="height:8px"></div>' +
      (signed ? '<div class="dq-row done"><span class="dq-ic">✅</span><span class="dq-info"><b>Đã điểm danh hôm nay</b><s>Đang ở ngày ' + DQ.streak + '/7 · quay lại sau 0 giờ để giữ chuỗi.</s></span>' +
        '<span class="dq-tag">✔ HÔM NAY<em>+' + DQ_SIGN[DQ.streak - 1].coin + ' 🪙</em></span></div>'
        : '<div class="dq-row rdy"><span class="dq-ic">📅</span><span class="dq-info"><b>Điểm danh ngày ' + (next + 1) + '/7</b><s>Thưởng: +' + DQ_SIGN[next].coin + ' Coin · +' + DQ_SIGN[next].exp + ' EXP' +
          (DQ_SIGN[next].thach ? ' · +' + DQ_SIGN[next].thach + ' Linh Thạch' : '') + (next === 6 ? ' · kèm mốc 7 ngày' : '') + '</s></span>' +
          '<button class="dq-btn rdy" data-dq="sign">📌 ĐIỂM DANH</button></div>');
  }
  m.innerHTML =
    '<div class="m-head"><span>📅 NHIỆM VỤ NGÀY — ' + today + '</span><span class="m-close" data-dq="close">✕</span></div>' +
    '<div class="dq-top"><div class="dq-now">' + (rdy ? '🎁 CÓ ' + rdy + ' QUÀ CHƯA NHẬN' : '📋 NHIỆM VỤ CỦA ' + today) + '</div>' +
    '<div class="dq-sub">Chuỗi điểm danh <b>' + DQ.streak + '/7</b> · ' + (signed ? 'hôm nay đã điểm danh' : 'chưa điểm danh hôm nay') + '</div>' +
    '<div><span class="dq-chip gold">📌 Ngày ' + DQ.streak + '/7</span><span class="dq-chip">🎯 ' + done + '/' + DQ_PICK + ' nhiệm vụ</span>' +
    (rdy ? '<span class="dq-chip gold">🎁 ' + rdy + ' quà chờ</span>' : '') + '</div></div>' +
    '<div class="dq-tabs"><button class="dq-tab ' + (DQ.tab === 0 ? 'on' : '') + '" data-dq="tab" data-i="0">🎯 NHIỆM VỤ (' + done + '/' + DQ_PICK + ')</button>' +
    '<button class="dq-tab ' + (DQ.tab === 1 ? 'on' : '') + '" data-dq="tab" data-i="1">📌 ĐIỂM DANH (' + DQ.streak + '/7)</button></div>' +
    '<div class="dq-list">' + body + '</div>';
  const nl = m.querySelector('.dq-list');
  if (nl) nl.scrollTop = keep;
  const app = document.getElementById('app');
  const shopH = app ? (parseFloat(getComputedStyle(app).getPropertyValue('--shop-h')) || 520) : 520;
  m.classList.toggle('dq-compact', shopH < 430);
}

/* ---------- 8. NHỊP ---------- */
function dqTick() {
  const now = performance.now(), dt = now - (DQ_RT.last || now);
  DQ_RT.last = now;
  DQ_RT.acc += dt > 0 && dt < 5000 ? dt : 0;      // tab ẩn: rAF ngừng, không tích dt khổng lồ
  if (DQ_RT.acc < 500) return;
  DQ_RT.acc = 0;
  if (dqEnsureDay() && !dqShown()) DQ.dot = true;  // sang ngày lúc đang chơi → báo chấm đỏ
  if (dqShown()) dqRender();
  dqHudPaint();
}

/* ---------- 9. BỌC HÀM (ADD-ONLY) ---------- */
/* Một helper cho mọi móc: chạy SAU hàm gốc (không đổi giá trị trả về), tự chống
   bọc trùng bằng cờ dqHooked, và COPY cờ *Hooked của module khác lên wrapper mới. */
function dqWrap(name, after) {
  try {
    const old = window[name];
    if (typeof old !== 'function' || old.dqHooked) return;
    const w = function () { const r = old.apply(this, arguments); try { after(r, arguments); } catch (e) {} return r; };
    w.dqHooked = 1;
    for (const k in old) if (/Hooked$/.test(k)) w[k] = old[k];
    window[name] = w;
  } catch (e) {}
}
function dqHooks() {
  if (window.__dqHook) return;
  window.__dqHook = 1;
  dqWrap('finishMission', function (ok) { if (ok) dqWin(1); });      // game.js trả false nếu ải đã khoá
  dqWrap('lqmWin', function () { dqWin(3); });
  dqWrap('hvMiniWin', function () { dqWin(4); });
  dqWrap('hlMgWin', function () { dqWin(6); });
  dqWrap('wgMgWin', function () { dqWin(8); });
  dqWrap('mgtWin', function () { dqEvent('mg', 1); dqEvent('mgt', 1); });
  dqWrap('repairReturn', function () { dqWin(2); });
  /* Khu 2 không có hàm "thắng job": winRender() vẽ màn sao. Nhận diện bằng
     chính object WIN (mỗi lần mở job là object mới) nên cày lại vẫn tính 1 lần. */
  dqWrap('winRender', function () {
    try {
      if (typeof WIN === 'undefined' || !WIN || WIN === DQ_RT.win) return;
      const J = (typeof WIN_JOBS !== 'undefined' && WIN_JOBS) ? WIN_JOBS[WIN.i] : null;
      if (J && !J.rep && WIN.q >= J.qs.length) { DQ_RT.win = WIN; dqWin(2); }
    } catch (e) {}
  });
  /* Luyện đan / độ kiếp phân biệt theo trạm đang chơi trong Khu 7. */
  dqWrap('xxMgWin', function () {
    let id = '';
    try { id = (typeof XXM !== 'undefined' && XXM && XXM.st) ? XXM.st.id : ''; } catch (e) {}
    if (id === 'xx_dan') dqEvent('dan', 1);
    else if (id === 'xx_jie') dqEvent('jie', 1);
    dqWin(7);
  });
  ['tlpHintFire', 'tlpJobDone', 'tlpCollect', 'tlpRevive', 'tlpShieldFree'].forEach(function (n) {
    dqWrap(n, function () { dqEvent('tlp', 1); });
  });
  /* Báo động khẩn cấp: chỉ 'self' (người chơi tự xử trước khi Bot cứu) mới tính. */
  dqWrap('ebKpiLog', function (r, a) { if (a && a[0] === 'self') dqEvent('bot', 1); });
  /* Nhịp bảng đi nhờ mgFrame (rAF của mg-art.js) như kpi-badges — tab ẩn là nghỉ
     theo game, không mở setInterval riêng. */
  if (typeof mgFrame === 'function' && !window.__dqFrameHook) {
    window.__dqFrameHook = 1;
    const _old = mgFrame;
    mgFrame = function () { try { dqTick(); } catch (e) {} return _old.apply(this, arguments); };
  }
  /* Nút HUD dựng trong render(): #app đã có và render vẫn chạy khi update bị
     modal/minigame tạm dừng. */
  if (typeof render === 'function' && !window.__dqRenderHook) {
    window.__dqRenderHook = 1;
    const _r = render;
    render = function () { _r.apply(this, arguments); try { dqHudBtn(); dqHudPaint(); } catch (e) {} };
  }
  if (typeof confirmResetGame === 'function' && !window.__dqResetHook) {
    window.__dqResetHook = 1;
    const _c = confirmResetGame;
    confirmResetGame = function () { const r = _c.apply(this, arguments); try { localStorage.removeItem(DQ_KEY); } catch (e) {} return r; };
  }
}

/* ---------- 10. MẶT NẠ DEVTOOLS ---------- */
window.DAILY_QUESTS = {
  st: function () { return DQ; }, pool: DQ_POOL, sign: DQ_SIGN, mile: DQ_MILE, key: DQ_KEY,
  dayKey: dqDayKey, pick: dqPick, ready: dqReady, pending: dqPending, ensure: dqEnsureDay,
  open: dqOpen, close: dqClose, render: dqRender, tick: dqTick, event: dqEvent, win: dqWin,
  claim: dqClaim, doSign: dqSign, save: dqSave
};

DQ = dqLoad();
dqCss(); dqEnsureDay(); dqHooks(); dqHudBtn(); dqHudPaint();
