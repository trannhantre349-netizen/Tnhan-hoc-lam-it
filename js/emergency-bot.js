/* ============================================================
   v1.137 (V72) — js/emergency-bot.js : BOT TRỰC CA KHẨN CẤP
   Khi dải 🚨 CẢNH BÁO của Sếp hết 22 giây đếm ngược mà KHÔNG ai xử lý, một
   con bot trực ca nhảy vào: hoặc tự bỏ Coin ra cứu (TỰ ĐỘNG), hoặc hỏi ý kiến
   bằng popup 8 giây (HỎI Ý KIẾN). Đồng ý → bot bay quanh nhân vật bắn laser
   2.5 giây rồi in Biên Bản Báo Cáo Lịch Trình. Từ chối / không đủ vàng → Sếp
   trừ nặng EXP và ghi 1 án phạt vào js/kpi-badges.js.

   Module ĐỘC LẬP, ADD-ONLY, nạp sau js/companion-pets.js:
     • bọc mgFrame()  → Nhịp đồng hồ. PHẢI dùng mgFrame chứ không update():
       engine.js:1438 cho update() trả về sớm whenever có .modal đang mở, mà
       popup 8 giây và biên bản đều LÀ modal → đếm ngược sẽ đứng cứng.
       mgFrame là vòng rAF riêng của mg-art.js:2111, chạy bất kể modal.
     • bọc drawSprite() → bot + laser vẽ theo tọa độ WORLD của chính nhân vật
       (mọi cảnh đều đi qua drawSprite('p') — cùng bài học companion-pets.js:16),
       nên tự đúng khi camera cuộn, zoom và đổi Khu.
     • KHÔNG sửa mg-trends.js: chỉ ĐỌC MGT.alertSet (const top-level, scope
       lexical chung) và gọi mgtAlertPaint(false) để đóng dải cảnh báo.
   Tên gắn EB_/eb_ để không trùng 6 file script khác cùng một scope.
   Lưu trữ: localStorage key riêng 'it_emergency_bot_v1' (chế độ + số lần cứu).
   ============================================================ */

const EB_KEY = 'it_emergency_bot_v1';
const EB_ASK_MS = 8000;                 // popup hỏi ý kiến
const EB_FLY_MS = 2500;                 // bot bay + bắn laser
const EB_EARLY_MS = 6000;               // chế độ HỎI: đề xuất trước khi hết hạn 6s
const EB_ALERT_MS = 22000;              // = MGT_ALERT_MS (mg-trends.js:207)
const EB_ALERT_GAP = 95000;             // = MGT_ALERT_GAP
/* Nét thật trong baked/emergency_bot.png (1024x1024, bakeFlat giữ nguyên khung)
   — 727x616 @142,177. Vẽ theo nét, không theo khung, để tâm bot đúng thân bot. */
const EB_INK = { x: 142, y: 177, w: 727, h: 616 };
const EB_H = 46;                        // chiều cao bot trên màn hình
const EB_REPORT = [
  '[T+00:05] Phát hiện & cô lập phân đoạn mạng/server gặp sự cố.',
  '[T+00:22] Kích hoạt tuyến dự phòng & chuyển hướng lưu lượng an toàn.',
  '[T+00:41] Khôi phục dịch vụ lõi & kiểm tra độ trễ ổn định.',
  '[T+00:55] Đã gửi báo cáo nghiệm thu trực tiếp lên Sếp — Giữ vững 100% KPI!'
];

const EB = {
  last: 0, alertSet: 0, deadline: 0, handled: true, asked: false,
  popup: 0, cost: 0, fly: -1, tgt: null, mode: 'auto', rescue: 0, txt: '', logged: false
};

function ebLoad() {
  try {
    const j = JSON.parse(localStorage.getItem(EB_KEY) || '{}');
    EB.mode = j.mode === 'ask' ? 'ask' : 'auto';
    EB.rescue = j.rescue | 0;
  } catch (e) {}
}
function ebSave() { try { localStorage.setItem(EB_KEY, JSON.stringify({ mode: EB.mode, rescue: EB.rescue })); } catch (e) {} }
ebLoad();

/* cost = 250 + min(300, level*15): Lv.1 → 265, Lv.20+ → 550 Coin. */
function ebCost() { return 250 + Math.min(300, (S.level || 1) * 15); }

/* Đẩy số liệu sự cố sang biểu đồ 7 ngày của bảng KPI (kpiLog ở kpi-badges.js).
   EB.logged chặn ghi trùng trong cùng một chu kỳ 🚨: người chơi bấm vào ải rồi
   thì bot không còn gì để báo, và ngược lại. ms = dải 🚨 đã bật bao lâu thì có
   người xử — EB.alertSet là performance.now() của LÚC dải bật nên hiệu số đúng. */
function ebKpiLog(kind, now) {
  if (EB.logged) return;
  EB.logged = true;
  if (typeof kpiLog !== 'function') return;
  try { kpiLog(kind, EB.alertSet > 0 ? Math.max(0, Math.round(now - EB.alertSet)) : 0); } catch (e) {}
}

/* ---------- CSS + DOM ---------- */
function ebCss() {
  if (document.getElementById('eb-style')) return;
  const s = document.createElement('style');
  s.id = 'eb-style';
  s.textContent = [
    /* RAY HUD CHUNG #hud-rail — một hàng duy nhất ngay dưới #dock-tr, mép phải
       thẳng với mép phải dock (right:128px → x=832), flex-wrap tự tụt xuống dòng
       dưới khi hết chỗ. Mọi con trong ray bị ép position:static nên CSS riêng của
       từng nút (#tlp-btn top:8px, #eb-btn top:120px…) không còn tự đặt chỗ được
       nữa — nhờ vậy 🐾 Tứ Linh thôi đè lên nút Cài đặt cuối dock.
       Ray đặt ở y 100..128: dưới dải 🚨 #mgt-alert (56..94), trên #cr-card (155).
       #eb-btn/#kb-btn vẫn giữ toạ độ tuyệt đối làm phương án dự phòng khi ray
       chưa tồn tại; khi nằm trong ray thì quy tắc #hud-rail>* thắng. */
    '#hud-rail{position:absolute;top:100px;right:128px;z-index:96;display:flex;',
    'flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:6px;max-width:380px;',
    'pointer-events:none}',
    '#hud-rail>*{pointer-events:auto;position:static!important}',
    '#eb-btn{position:absolute;top:120px;right:170px;z-index:96;height:28px;padding:0 10px;',
    'border-radius:14px;border:1px solid rgba(125,211,252,.55);background:rgba(8,18,34,.82);',
    'color:#e0f2fe;font:800 10px "Segoe UI",sans-serif;cursor:pointer;white-space:nowrap;',
    'box-shadow:0 2px 10px rgba(0,0,0,.45);display:flex;align-items:center;gap:4px}',
    '#eb-btn.ask{border-color:#fcd34d;background:rgba(58,42,8,.85);color:#fde68a}',
    '#eb-pop{display:none;flex-direction:column;position:absolute;top:50%;left:50%;',
    'transform:translate(-50%,-50%);width:92%;max-width:430px;z-index:126;overflow:hidden;',
    'max-height:var(--shop-h,520px);box-sizing:border-box;background:linear-gradient(165deg,#0b1220,#050a14);',
    'border:2px solid #38bdf8;border-radius:16px;color:#e6f6ff;font:13px "Segoe UI",sans-serif;',
    'box-shadow:0 22px 60px #000c,0 0 0 3px rgba(56,189,248,.18)}',
    '.eb-q{padding:10px 14px 2px;font-size:13.5px;font-weight:800;line-height:1.45}',
    '.eb-q b{color:#fde047;font-size:15px}',
    '.eb-warn{padding:2px 14px 8px;font-size:11px;color:#fca5a5;font-weight:800}',
    '.eb-bar{margin:0 14px;height:8px;border-radius:4px;background:rgba(255,255,255,.14);overflow:hidden}',
    '.eb-fill{height:100%;width:100%;background:linear-gradient(90deg,#22d3ee,#f59e0b)}',
    '.eb-sec{margin:4px 14px 0;font-size:10.5px;font-weight:900;color:#7dd3fc}',
    '.eb-btns{display:flex;gap:10px;padding:10px 14px 12px}',
    '.eb-ok,.eb-no{flex:1;border:0;border-radius:10px;padding:9px 6px;font:900 12px "Segoe UI",sans-serif;cursor:pointer}',
    '.eb-ok{background:linear-gradient(180deg,#22c98d,#0f8f66);color:#04140f}',
    '.eb-no{background:linear-gradient(180deg,#b91c1c,#7f1d1d);color:#ffe4e4}',
    '.eb-tip{padding:0 14px 12px;font-size:10px;color:#94a3b8;line-height:1.5}',
    '#eb-modal{display:none;flex-direction:column;position:absolute;top:50%;left:50%;',
    'transform:translate(-50%,-50%);width:92%;max-width:520px;z-index:128;overflow:hidden;',
    'max-height:var(--shop-h,520px);box-sizing:border-box;background:linear-gradient(165deg,#08131f,#04080f);',
    'border:2px solid #67e8f9;border-radius:16px;color:#e6f6ff;font:12.5px "Segoe UI",sans-serif;',
    'box-shadow:0 22px 60px #000c}',
    '.eb-rb{padding:8px 12px 12px;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;',
    '-webkit-overflow-scrolling:touch;flex:1;min-height:0}',
    '.eb-step{display:flex;gap:8px;align-items:flex-start;padding:6px 8px;margin-bottom:5px;border-radius:10px;',
    'background:rgba(103,232,249,.08);border-left:3px solid #22d3ee;font-size:11.5px;line-height:1.45;',
    'opacity:0;animation:ebIn .45s ease-out forwards}',
    '.eb-step i{font-style:normal;font-weight:900;color:#0b1220;background:#67e8f9;border-radius:50%;',
    'width:16px;height:16px;line-height:16px;text-align:center;font-size:10px;flex-shrink:0;margin-top:1px}',
    '@keyframes ebIn{from{opacity:0;transform:translateX(-10px)}to{opacity:1;transform:none}}',
    '.eb-foot{margin-top:6px;padding:7px 10px;border-radius:10px;background:rgba(34,201,141,.14);',
    'border:1px solid rgba(34,201,141,.45);font-size:11px;font-weight:800;color:#a7f3d0}',
    '.eb-foot b{color:#fde047}',
    '@media (max-height:420px){.eb-q{font-size:12px;padding-top:6px}.eb-step{font-size:10.5px;padding:5px}}',
    /* .modal gốc nền sáng viền trắng + .m-head xanh dương — hai hộp của bot
       theo tông tối, nên ghi đè đúng trong phạm vi id (đặc tính cao hơn class). */
    '#eb-pop .m-head,#eb-modal .m-head{background:linear-gradient(180deg,#0e2a3f,#08192b);',
    'border-bottom:2px solid rgba(103,232,249,.55);color:#a5f3fc;letter-spacing:.4px;font-size:11.5px}'
  ].join('');
  (document.head || document.documentElement).appendChild(s);
}
function ebEl(id, tag) {
  let e = document.getElementById(id);
  if (e) return e;
  e = document.createElement(tag || 'div');
  e.id = id;
  e.addEventListener('pointerdown', ev => ev.stopPropagation());
  document.getElementById('app').appendChild(e);
  return e;
}

/* ---------- RAY HUD CHUNG ----------
   emergency-bot.js nạp trước kpi-badges.js nên tạo ray ở đây; module khác
   tìm lại đúng node #hud-rail (kbRail() gọi thẳng ebRail() khi có). */
function ebRail() {
  let r = document.getElementById('hud-rail');
  if (!r) {
    r = document.createElement('div');
    r.id = 'hud-rail';
    r.addEventListener('pointerdown', ev => ev.stopPropagation());
    document.getElementById('app').appendChild(r);
  }
  return r;
}
function ebSlot(el) { const r = ebRail(); if (el && el.parentNode !== r) r.appendChild(el); }

/* ---------- Nút HUD: 🤖 Bot Trực Ca ---------- */
function ebHudBtn() {
  const b = ebEl('eb-btn', 'button');
  b.type = 'button';
  if (!b.onclick) {
    b.onclick = ev => {
      ev.preventDefault(); ev.stopPropagation();
      EB.mode = EB.mode === 'auto' ? 'ask' : 'auto';
      ebSave(); ebPaintBtn();
      if (typeof beep === 'function') beep(EB.mode === 'auto' ? 740 : 520, 'triangle', .1, .04);
      if (typeof showToast === 'function')
        showToast(EB.mode === 'auto' ? '🤖 Bot Trực Ca: TỰ ĐỘNG bỏ Coin ra cứu sự cố.'
                                     : '🤖 Bot Trực Ca: HỎI Ý KIẾN trước khi chi tiền.');
    };
  }
  ebSlot(b);
  /* 🐾 Tứ Linh của companion-pets.js đang absolute ở top:8px right:142px
     (784..818 × 8..42) — đè khít lên nút Cài đặt cuối dock (788..832 × 12..56).
     Kéo nó vào cùng một ray, không sửa file bạn ấy. */
  ebSlot(document.getElementById('tlp-btn'));
  const job = document.getElementById('tlp-job');
  if (job && job.dataset.hudrail !== '1') {
    job.dataset.hudrail = '1';
    /* Dải tiến độ 🐯 của pet (top:46px right:120px) nằm đè lên cả dock lẫn dải
       🚨 — hạ xuống sát ngay dưới ray cho liền mắt với nút 🐾 mới. */
    job.style.top = '132px'; job.style.right = '128px';
  }
  return b;
}
function ebPaintBtn() {
  const b = document.getElementById('eb-btn');
  if (!b) return;
  /* Cả cụm HUD phải trên dùng chung số phận với #dock-tr: Khu 5 Zen và Khu
     6/7/8 ẩn dock bằng inline style thì ray cũng phải ẩn theo (trước đây canh
     theo #minimap-box nên Khu 8 — nơi minimap vẫn còn — để lộ nút trôi nổi). */
  const dock = document.getElementById('dock-tr');
  const r = document.getElementById('hud-rail');
  if (r) r.style.display = (!dock || getComputedStyle(dock).display === 'none') ? 'none' : 'flex';
  const t = EB.mode === 'auto' ? '🤖 Bot Trực Ca: TỰ ĐỘNG' : '🤖 Bot Trực Ca: HỎI Ý KIẾN';
  if (b.innerText !== t) b.innerText = t;
  b.classList.toggle('ask', EB.mode === 'ask');
  b.title = 'Bấm để đổi: TỰ ĐỘNG chi Coin cứu sự cố ngay / HỎI Ý KIẾN bằng popup 8 giây.\n' +
    'Đã cứu ' + EB.rescue + ' sự cố · phí hiện tại ' + ebCost() + ' Coin';
}

/* ---------- POPUP 8 GIÂY ---------- */
function ebPopup() {
  const p = ebEl('eb-pop');
  p.className = 'modal';
  if (p.dataset.built) return p;
  p.dataset.built = '1';
  p.innerHTML =
    '<div class="m-head"><span>🤖 BOT TRỰC CA KHẨN CẤP</span>' +
    '<span class="m-close" data-eb="no">✕</span></div>' +
    '<div class="eb-q" id="eb-q"></div>' +
    '<div class="eb-warn">⏱ Bạn có 8 giây quyết định — không bấm gì coi như TỪ CHỐI.</div>' +
    '<div class="eb-bar"><div class="eb-fill" id="eb-fill"></div></div>' +
    '<div class="eb-sec" id="eb-sec"></div>' +
    '<div class="eb-btns"><button class="eb-ok" data-eb="ok">✅ ĐỒNG Ý ĐÁNH ĐỔI</button>' +
    '<button class="eb-no" data-eb="no">❌ TỪ CHỐI</button></div>' +
    '<div class="eb-tip">💢 Bỏ sự cố quá hạn: Sếp trừ nặng EXP và ghi 1 án phạt vào bảng Chỉ Trích.</div>';
  p.addEventListener('click', function (e) {
    const b = e.target && e.target.closest ? e.target.closest('[data-eb]') : null;
    if (!b) return;
    if (b.getAttribute('data-eb') === 'ok') ebAccept(); else ebRefuse('no');
  });
  ['wheel', 'touchstart', 'touchmove'].forEach(function (t) {
    p.addEventListener(t, function (e) { if (e.target && e.target.closest && e.target.closest('.eb-rb')) e.stopPropagation(); }, { passive: true });
  });
  return p;
}
function ebAsk() {
  EB.asked = true; EB.cost = ebCost(); EB.popup = EB_ASK_MS;
  const p = ebPopup();
  document.getElementById('eb-q').innerText =
    '🤖 Bot đề xuất xử lý thay với phí ' + EB.cost + ' Coin (bạn có ' + (S.coin | 0) + ')';
  p.style.display = 'flex';
  ebPaintBar();
  if (typeof beep === 'function') { beep(900, 'square', .12, .05); setTimeout(() => beep(680, 'square', .16, .045), 150); }
}
function ebPaintBar() {
  const f = document.getElementById('eb-fill'), s = document.getElementById('eb-sec');
  if (!f) return;
  const k = Math.max(0, EB.popup) / EB_ASK_MS;
  f.style.width = (k * 100).toFixed(1) + '%';
  if (s) s.innerText = '⏱ Còn ' + (Math.max(0, EB.popup) / 1000).toFixed(1) + ' giây';
}
function ebHidePopup() { const p = document.getElementById('eb-pop'); if (p) p.style.display = 'none'; EB.popup = 0; }

function ebAccept() {
  ebHidePopup();
  if ((S.coin | 0) < EB.cost) { ebPenalty('poor'); return; }
  ebResolve();
}
function ebRefuse() { ebHidePopup(); ebPenalty('late'); }

/* ---------- NHÁNH BOT XỬ LÝ ---------- */
function ebResolve() {
  EB.handled = true; EB.asked = false;
  EB.cost = EB.cost || ebCost();
  S.coin = Math.max(0, (S.coin | 0) - EB.cost);
  if (typeof syncHUD === 'function') syncHUD();
  EB.tgt = ebTargets(); EB.fly = 0;
  EB.rescue++; ebSave();
  /* PHẢI đo TRƯỚC ebCloseAlert(): hàm đó đổi EB.alertSet sang chu kỳ KẾ TIẾP
     (tương lai) nên hiệu số sẽ âm và mất luôn mốc thời gian của vụ này. */
  ebKpiLog('bot', performance.now());
  ebCloseAlert();
  if (typeof kpiPraise === 'function') { try { kpiPraise('rescue'); } catch (e) {} }
  if (typeof sfxPlay === 'function') sfxPlay('coin');
  if (typeof showToast === 'function') showToast('🤖 Bot trả ' + EB.cost + ' Coin, đang xử lý sự cố…');
}
/* Đóng dải 🚨 của Sếp: chỉ cần khi bot cứu TRƯỚC hạn (chế độ HỎI). */
function ebCloseAlert() {
  try {
    if (typeof MGT !== 'undefined') { MGT.alertSet = performance.now() + EB_ALERT_GAP; EB.alertSet = MGT.alertSet; EB.deadline = MGT.alertSet + EB_ALERT_MS; }
    if (typeof mgtAlertPaint === 'function') mgtAlertPaint(false);
  } catch (e) {}
}
function ebPenalty(kind) {
  EB.handled = true; EB.asked = false;
  const xp = Math.max(0, S.xp | 0);
  const cut = Math.max(150, Math.floor(xp * 0.45));
  S.xp = Math.max(0, xp - cut);
  if (typeof syncHUD === 'function') syncHUD();
  if (typeof showBanner === 'function')
    showBanner('Sếp trực tiếp nhắc', '💢 Sự cố quá hạn không người xử lý!',
      kind === 'poor'
        ? 'Bot muốn cứu nhưng bạn <b>không đủ ' + EB.cost + ' Coin</b> — Sếp trừ <b>-' + cut + ' EXP</b> vì thiếu trách nhiệm!'
        : 'Sếp trừ nặng <b>-' + cut + ' EXP</b> điểm kinh nghiệm vì thiếu trách nhiệm!', 'red');
  if (typeof beep === 'function') { beep(196, 'sawtooth', .34, .07); setTimeout(() => beep(147, 'sawtooth', .42, .07), 180); }
  if (typeof kpiBlame === 'function') { try { kpiBlame(kind); } catch (e) {} }
}

/* ---------- BIÊN BẢN BÁO CÁO ---------- */
function ebReportModal() {
  const m = ebEl('eb-modal');
  m.className = 'modal';
  if (!m.dataset.built) {
    m.dataset.built = '1';
    m.addEventListener('click', function (e) {
      const b = e.target && e.target.closest ? e.target.closest('[data-ebc]') : null;
      if (b) ebHideReport();
    });
    ['wheel', 'touchstart', 'touchmove'].forEach(function (t) {
      m.addEventListener(t, function (e) { if (e.target && e.target.closest && e.target.closest('.eb-rb')) e.stopPropagation(); }, { passive: true });
    });
  }
  return m;
}
function ebHideReport() { const m = document.getElementById('eb-modal'); if (m) m.style.display = 'none'; }
function ebOpenReport() {
  const m = ebReportModal();
  m.innerHTML =
    '<div class="m-head"><span>🧾 BIÊN BẢN BÁO CÁO LỊCH TRÌNH XỬ LÝ SỰ CỐ</span>' +
    '<span class="m-close" data-ebc="x">✕</span></div>' +
    '<div class="eb-rb">' +
    EB_REPORT.map((s, i) => '<div class="eb-step" style="animation-delay:' + (i * 240) + 'ms"><i>' +
      (i + 1) + '</i><span>' + s + '</span></div>').join('') +
    '<div class="eb-foot">🤖 Bot Trực Ca đã cứu <b>' + EB.rescue + '</b> sự cố · phí lần này <b>-' + EB.cost +
    ' Coin</b> · KPI còn <b>100%</b></div></div>';
  m.style.display = 'flex';
  if (typeof chord === 'function') chord([660, 880, 1174]);
  if (typeof showBanner === 'function')
    showBanner('Bot Trực Ca', '✅ Sự cố đã được xử lý', '🤖 Bot chi <b>' + EB.cost + ' Coin</b> cứu hệ thống thay bạn.', 'green');
}

/* ---------- VẼ BOT BAY + LASER (world space, trong drawSprite) ---------- */
function ebTargets() {
  const a = [];
  for (let i = 0; i < 4; i++)
    a.push({ dx: -50 + i * 33 + (Math.random() * 12 - 6), dy: 4 + (Math.random() * 30 - 15) });
  return a;
}
function ebDraw(g, x, y) {
  const t = EB.fly, k = Math.min(1, t / EB_FLY_MS);
  const cx = x + 10, cy = y - 34;
  const ang = k * Math.PI * 4.6;
  const bx = cx + Math.cos(ang) * 56;
  const by = cy + Math.sin(ang) * 24 - 10 + Math.sin(t / 110) * 3;

  /* vùng sự cố quanh nhân vật: vòng đèn đỏ quay */
  g.save();
  g.globalAlpha = .34 + .16 * Math.sin(t / 90);
  g.strokeStyle = '#ef4444'; g.lineWidth = 2;
  g.setLineDash([9, 7]); g.lineDashOffset = -t / 26;
  ellipsePath(g, cx, y + 26, 62, 26); g.stroke();
  g.restore();

  /* laser: đổi mục tiêu mỗi 320ms, chùm sáng loe hai đầu */
  const ti = Math.floor(t / 320) % EB.tgt.length;
  const tg = EB.tgt[ti];
  const tx = cx + tg.dx, ty = y + tg.dy;
  const pulse = .55 + .45 * Math.sin(t / 45);
  g.save();
  g.globalCompositeOperation = 'lighter';
  const lg = g.createLinearGradient(bx, by, tx, ty);
  lg.addColorStop(0, 'rgba(125,255,255,' + (.85 * pulse) + ')');
  lg.addColorStop(1, 'rgba(56,189,248,.05)');
  g.strokeStyle = lg; g.lineWidth = 2.6;
  g.beginPath(); g.moveTo(bx, by); g.lineTo(tx, ty); g.stroke();
  g.lineWidth = 6; g.globalAlpha = .22 * pulse; g.strokeStyle = '#7dd3fc';
  g.beginPath(); g.moveTo(bx, by); g.lineTo(tx, ty); g.stroke();
  g.globalAlpha = 1; g.fillStyle = '#a5f3fc';
  ellipsePath(g, tx, ty, 5.5 * pulse, 5.5 * pulse); g.fill();
  g.strokeStyle = 'rgba(253,224,71,.85)'; g.lineWidth = 1.6;
  ellipsePath(g, tx, ty, 10 * pulse, 10 * pulse); g.stroke();
  g.restore();

  /* bóng + thân bot */
  g.save();
  g.globalAlpha = .3; g.fillStyle = '#000';
  ellipsePath(g, bx, y + 28, 15, 5.5); g.fill();
  g.restore();
  const im = (typeof IMG !== 'undefined') ? IMG.emergencyBot : null;
  if (im && (im.naturalWidth || im.width)) {
    const sc = EB_H / EB_INK.h;
    g.drawImage(im, bx - (EB_INK.x + EB_INK.w / 2) * sc, by - (EB_INK.y + EB_INK.h / 2) * sc,
      im.width * sc, im.height * sc);
  } else {
    g.fillStyle = '#dc2626'; rr(g, bx - 13, by - 11, 26, 22, 8); g.fill();
    g.fillStyle = '#fbbf24'; rr(g, bx - 5, by - 18, 10, 8, 3); g.fill();
    g.fillStyle = '#67e8f9'; g.fillRect(bx - 8, by - 4, 5, 5); g.fillRect(bx + 3, by - 4, 5, 5);
  }
  /* quầng hoàn thành khi sắp xong */
  if (k > .78) {
    g.save();
    g.globalAlpha = (k - .78) / .22; g.strokeStyle = '#22c98d'; g.lineWidth = 2.4;
    ellipsePath(g, cx, cy + 6, 40 + 26 * k, 18 + 12 * k); g.stroke();
    g.restore();
  }
}

/* ---------- NHỊP ---------- */
function ebWatch(now) {
  if (typeof MGT === 'undefined') return;
  const a = MGT.alertSet;
  if (a !== EB.alertSet) {
    /* Dải cảnh báo vừa sang chu kỳ MỚI = 22 giây cũ đã hết. Không ai xử lý và
       bot cũng chưa lên tiếng → sự cố quá hạn, phạt ngay. */
    const missed = EB.alertSet > 0 && !EB.handled && !EB.asked && EB.popup <= 0 && EB.fly < 0;
    EB.alertSet = a; EB.deadline = a + EB_ALERT_MS;
    EB.handled = false; EB.asked = false; EB.logged = false;
    if (missed) ebExpiry();
  }
  if (!EB.deadline || EB.fly >= 0) return;
  /* Người chơi tự bấm dải 🚨 bước vào ải = đã có người xử lý → rút đề xuất,
     KỂ CẢ khi popup đang mở (không được phạt người đang chiến đấu trong ải). */
  if (window.mgtDbg && window.mgtDbg.mg && window.mgtDbg.mg()) {
    if (now >= EB.alertSet) ebKpiLog('self', now);
    EB.handled = true;
    if (EB.asked || EB.popup > 0) { ebHidePopup(); EB.asked = false; }
    return;
  }
  if (EB.popup > 0 || EB.handled || EB.asked) return;
  const left = EB.deadline - now;
  if (EB.mode === 'auto') { if (left <= 0) ebExpiry(); return; }
  if (left <= EB_EARLY_MS) ebAsk();
}
function ebExpiry() {
  EB.cost = ebCost();
  if (EB.mode === 'auto' && (S.coin | 0) >= EB.cost) { ebResolve(); return; }
  ebPenalty(EB.mode === 'auto' ? 'poor' : 'late');
}
function ebTick() {
  const now = performance.now();
  const dt = Math.min(120, now - (EB.last || now));
  EB.last = now;
  if (EB.popup > 0) {
    const p = document.getElementById('eb-pop');
    if (!p || p.style.display !== 'flex') { EB.popup = 0; EB.asked = false; ebRefuse('esc'); }
    else {
      EB.popup -= dt;
      ebPaintBar();
      if (EB.popup <= 0) { EB.asked = false; ebRefuse('timeout'); }
    }
  }
  if (EB.fly >= 0) {
    EB.fly += dt;
    if (EB.fly >= EB_FLY_MS) { EB.fly = -1; EB.tgt = null; ebOpenReport(); }
  }
  ebWatch(now);
}

/* ---------- BỌC HÀM (ADD-ONLY) ---------- */
if (typeof mgFrame === 'function' && !window.__ebHook) {
  window.__ebHook = 1;
  const _ebOldMgFrame = mgFrame;
  mgFrame = function () { try { ebTick(); } catch (e) {} return _ebOldMgFrame.apply(this, arguments); };
}
if (typeof drawSprite === 'function' && !window.__ebDrawHook) {
  window.__ebDrawHook = 1;
  const _ebOldSprite = drawSprite;
  drawSprite = function (x, y, r) {
    const out = _ebOldSprite.apply(this, arguments);
    if (r === 'p' && EB.fly >= 0 && EB.tgt) { try { ebDraw(ctx, x, y); } catch (e) {} }
    return out;
  };
}
/* Đồng hồ popup chỉ chạy trong mgFrame, còn nút HUD + CSS vẽ theo render()
   (render vẫn chạy khi modal mở — companion-pets.js:734 đã dùng khuôn này). */
if (typeof render === 'function' && !window.__ebRenderHook) {
  window.__ebRenderHook = 1;
  const _ebOldRender = render;
  render = function () {
    _ebOldRender.apply(this, arguments);
    try { ebCss(); ebHudBtn(); ebPaintBtn(); } catch (e) {}
  };
}
if (typeof confirmResetGame === 'function' && !window.__ebResetHook) {
  window.__ebResetHook = 1;
  const _ebOldReset = confirmResetGame;
  confirmResetGame = function () {
    const r = _ebOldReset.apply(this, arguments);
    try { localStorage.removeItem(EB_KEY); } catch (e) {}
    return r;
  };
}

/* ---------- MẶT NẠ DEVTOOLS ---------- */
window.EMERGENCY_BOT = {
  st: EB, cost: ebCost, tick: ebTick, ask: ebAsk, accept: ebAccept, refuse: ebRefuse,
  resolve: ebResolve, penalty: ebPenalty, report: ebOpenReport, expiry: ebExpiry,
  closeAlert: ebCloseAlert, hidePopup: ebHidePopup, hideReport: ebHideReport, log: ebKpiLog
};
