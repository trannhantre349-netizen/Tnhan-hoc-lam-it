/* ============================================================
   js/companion-pets.js — V69 HỆ THỐNG 4 PET TỨ LINH ĐỒNG HÀNH (ADD-ONLY)

   Một module độc lập, bọc các hàm ĐÃ CÓ của engine (drawSprite / render /
   update / addCoin / addXP / cafeSpd / renderShop / 4 hàm *Lose), KHÔNG sửa
   game.js, engine.js, skins.js, hell.js, heaven.js, xianxia.js, mg-*.js hay
   win-graveyard.js. Nạp SAU js/win-graveyard.js (đọc WGM/XXM/MGM/HVM/HLM) và
   TRƯỚC camera-zoom.js / widescreen.js để hai wrapper đó vẫn là lớp ngoài
   cùng của render().

   Ảnh: assets/img/baked/tu_linh_pets.png — 1 hàng x 4 cột, ô 160x122, nét cao
   112 neo đáy dòng 118 (bakeCells tẩy nền trắng 4 mép + feather 2px trong
   tools/bake-hell.cjs). Cắt cw = img.width / 4, vẽ cao 46px.
     c0 🐉 Thanh Long · c1 🐯 Bạch Hổ · c2 🔥 Phượng Hoàng · c3 🐢 Thần Quy.

   Vì sao pet vẽ trong drawSprite('p') chứ không ở render(): mọi bản đồ gọi
   drawSprite ngay tại điểm chân nhân vật, nên lấy chính (x,y) đó làm mốc thì
   pet tự đúng KHÔNG GIAN MÀN HÌNH của cả 8 khu cuộn lẫn tĩnh — khỏi phải đoán
   window._camX của từng khu (khuynh hướng sai một là pet bay lệch nửa bản đồ).

   Lưu trữ: khóa phụ localStorage it_tu_linh_pets_v1, KHÔNG đụng file save
   chính (game.js boot-rewrite sẽ xoá mọi khóa lạ nhét trong save).
   ============================================================ */

/* ---------- 1. SỐ LIỆU KHÓA ---------- */
const TLP_COLS = 4, TLP_INK = 112, TLP_FOOT = 118;
const TLP_H = 46;                       // chiều cao nét khi vẽ
const TLP_KEY = 'it_tu_linh_pets_v1';
const TLP_TIGER_SEC = 18, TLP_TIGER_REST = 10, TLP_TIGER_XP = 45, TLP_TIGER_COIN = 85;
const TLP_HINT_CD = 20, TLP_HINT_SHOW = 9;
const TLP_DRAG_R = 200, TLP_DRAG_COIN = 1.18, TLP_DRAG_XP = 1.12;
const TLP_TURT_SPD = 1.18;
const TLP_TAP_MS = 130;
/* Quỹ đạo dạo chơi (đơn vị = px lệch so với CHÂN nhân vật).
   TLP_LIFT: thân nhân vật cao hơn điểm chân 12px (vẽ ở y+30, tâm thân ở y+18),
   nên khoảng cách thật giữa hai "người" là hypot(ox, oy + 12). */
const TLP_LIFT = 12;
const TLP_MIN = 52, TLP_MAX = 130;            // vòng chống đè / vòng bám theo
const TLP_R0 = 56, TLP_R1 = 118;              // bán kính điểm dạo ngẫu nhiên
const TLP_ROAM_A = 2.2, TLP_ROAM_B = 3.8;     // giây giữa hai lần đổi điểm
const TLP_HOMES = 75, TLP_HOME1 = 115;        // phạm vi đích khi bám theo
const TLP_LEAP = .95;                         // giây Bạch Hổ nhảy cẫng
/* Thứ tự phải khớp cột của sheet. */
const TLP_PETS = [
  { k: 'azure_dragon', ic: '🐉', name: 'Thanh Long Tụ Bảo', cost: 1200,
    sk: 'Tự bay hốt đồ rơi trong bán kính 200px · +18% Coin, +12% EXP mọi phần thưởng.' },
  { k: 'white_tiger', ic: '🐯', name: 'Bạch Hổ Cày Việc', cost: 1800,
    sk: 'Luôn hộ tống cạnh chủ, tự xử lý 1 ticket mỗi 18 giây: +45 EXP, +85 Coin.' },
  { k: 'phoenix', ic: '🔥', name: 'Phượng Hoàng Khai Trí', cost: 0,
    sk: 'Mở bài tập / câu đố / ghép lệnh: gợi ý đúng đáp án + mẹo IT (hồi chiêu 20s).' },
  { k: 'spirit_turtle', ic: '🐢', name: 'Thần Quy Hộ Pháp', cost: 1500,
    sk: 'Khiên xanh-vàng: đỡ miễn phí 1 đòn mất mạng mỗi lượt ải · +18% tốc độ.' }
];
/* 8 bản đồ ngoài trời có pet lẽo đẽo theo vai. */
const TLP_OUT = { WORLD: 1, STREET: 1, LUNAR_BASE: 1, HEAVEN: 1, INPEACE: 1,
                  HELL: 1, XIANXIA: 1, WIN_GRAVEYARD: 1 };
const TLP_LINES = {
  phoenix: ['🔥 BANG BANG! Trí tuệ rực sáng!', '🔥 Phượng hoàng soi đáp án!', '🔥 Bí kíp đây rồi!'],
  dragon: ['🐉 Linh khí quy về một mối!', '🐉 Hốt hết rồi nha!', '🐉 Châu báu đầy tay!'],
  turtle: ['🐢 Mai rùa đỡ đòn!', '🐢 An toàn rồi chủ ơi!', '🐢 Linh quy hộ pháp!']
};

/* ---------- 2. TRẠNG THÁI + BỘ NHỚ PHỤ ---------- */
function tlpLoad() {
  let o = null;
  try { o = JSON.parse(localStorage.getItem(TLP_KEY) || 'null'); } catch (e) { o = null; }
  if (!o || typeof o !== 'object') o = {};
  if (!o.un || typeof o.un !== 'object') o.un = {};
  o.un.phoenix = 1;                                   // Phượng Hoàng mở sẵn
  if (!TLP_PETS.some(p => p.k === o.act)) o.act = 'phoenix';
  if (!o.un[o.act]) o.un[o.act] = 1;
  return o;
}
const TLP_DB = tlpLoad();
function tlpSave() { try { localStorage.setItem(TLP_KEY, JSON.stringify(TLP_DB)); } catch (e) {} }
function tlpIdx(k) { for (let i = 0; i < TLP_PETS.length; i++) if (TLP_PETS[i].k === k) return i; return -1; }
function tlpAct() { return TLP_PETS[tlpIdx(TLP_DB.act)] || TLP_PETS[2]; }
function tlpActIdx() { return tlpIdx(TLP_DB.act); }
function tlpHas(k) { return !!TLP_DB.un[k]; }
function tlpOn(k) { return TLP_DB.act === k && TLP_DB.un[k]; }

const TLP = { t: 0, last: 0, ox: -78, oy: -12, rd: 78, ra: 3.14159, rdt: 78, rat: 3.14159,
              lpx: 0, lpy: 0, dir: 1, ph: 0,
              job: 0, jobT: 0, rest: 0, spark: 0, bub: '', bubT: 0,
              hintCd: 0, tip: null, tipT: 0, shield: 0, run: null, tapT: 0, tabOn: 0, fresh: 0,
              rt: 0, leap: 0, wx: 0, have: 0 };

const tlpClamp = (v, a, b) => v < a ? a : v > b ? b : v;
const tlpRnd = (a, b) => a + Math.random() * (b - a);
const tlpPick = a => a[Math.floor(Math.random() * a.length)];
function tlpSay(txt) { TLP.bub = txt; TLP.bubT = 2.6; }

/* ---------- 3. KỸ NĂNG: PHƯỢNG HOÀNG — đọc câu đố đang mở ---------- */
function tlpVis(id) {
  const m = document.getElementById(id);
  if (!m) return false;
  const d = m.style.display;
  return d === 'flex' || (d !== 'none' && getComputedStyle(m).display !== 'none');
}
function tlpPuzzle() {
  try {
    if (typeof QUIZ !== 'undefined' && typeof quizState !== 'undefined' && tlpVis('quiz-modal') &&
        quizState.i < QUIZ.length) {
      const q = QUIZ[quizState.i];
      if (q && !quizState.locked) return { ans: q.a[q.c], tip: q.hint,
        hi: () => { const o = document.querySelectorAll('#quiz-body .quiz-opt'); if (o[q.c]) o[q.c].classList.add('tlp-hit'); } };
    }
    if (typeof MGM !== 'undefined' && MGM && MGM.g && !MGM.g.over && !MGM.g.dead && MGM.s) {
      const g = MGM.g, k = MGM.s.g;
      if (k === 'ai' && g.qs && g.qs[g.n]) { const q = g.qs[g.n]; return { ans: q.ok ? '✅ HỢP LỆ' : '❌ AI BỊA ĐẶT', tip: q.why }; }
      if (k === 'scam' && g.cards && g.cards[g.n]) { const c = g.cards[g.n]; return { ans: c.bad ? '🗑️ CHẶN SCAM' : '🛡️ AN TOÀN', tip: c.why }; }
    }
    if (typeof WGM !== 'undefined' && WGM && WGM.g && !WGM.g.over && !WGM.g.dead) {
      const g = WGM.g;
      if (Array.isArray(g.btns) && typeof g.step === 'number' && typeof WG_SL !== 'undefined' && WG_SL[g.step])
        return { ans: WG_SL[g.step].cmd, tip: 'Niệm đúng ấn chú ' + (g.step + 1) + '/4 theo trật tự cổ truyền.' };
    }
    if (typeof XXM !== 'undefined' && XXM && XXM.g && !XXM.g.dead) {
      const g = XXM.g;
      if (Array.isArray(g.bank) && typeof g.i === 'number' && typeof XX_D_ROUNDS !== 'undefined') {
        const seq = XX_D_ROUNDS[g.round === 0 ? g.r1 : g.r2].seq, want = seq[g.i];
        if (want) return { ans: want, tip: 'Lò ' + (g.round + 1) + '/2 — đan khí chỉ thuận khi xếp đúng thứ tự.' };
      }
    }
    if (typeof HVM !== 'undefined' && HVM && !HVM.done && HVM.mod && typeof HVM.mod.hint === 'function') {
      const s = String(HVM.mod.hint(HVM.g, typeof MGX !== 'undefined' ? MGX.t : 0) || '');
      if (s.length > 3) return { ans: 'Mảnh code kế tiếp', tip: s };
    }
  } catch (e) {}
  return null;
}
function tlpHintFire() {
  const p = tlpPuzzle();
  if (!p || TLP.hintCd > 0 || !tlpOn('phoenix')) return;
  TLP.tip = p; TLP.tipT = TLP_HINT_SHOW; TLP.hintCd = TLP_HINT_CD;
  try { if (p.hi) p.hi(); } catch (e) {}
  tlpSay(tlpPick(TLP_LINES.phoenix));
  if (typeof sfxPlay === 'function') sfxPlay('pop'); else if (typeof beep === 'function') beep(980, 'triangle', .08, .03);
  if (typeof showToast === 'function') showToast('🔥 Phượng Hoàng Khai Trí: ' + p.ans);
}

/* ---------- 4. KỸ NĂNG: BẠCH HỔ — hộ tống và cày ticket tại chỗ ---------- */
/* V69 chạy theo cơ chế "chạy ra trạm gần nhất" (tlpJobSide đọc XX_STATIONS /
   HL_STATIONS / WG_STATIONS / HV_PCS / MGT_ST). V71 bỏ hẳn: hổ không rời chủ,
   chỉ dạo trong vòng 55–120px và nổ hiệu ứng ngay tại chỗ khi xong 18 giây. */
const TLP_TIGER_BUB = '🐯 Gầm! Đã xử lý xong 1 ticket hộ chủ nhân!';

function tlpJobStart() {
  TLP.job = 1; TLP.jobT = 0; TLP.spark = 0;
  TLP.leap = 0;
  tlpJobBar();
}
function tlpJobDone() {
  TLP.job = 0; TLP.rest = TLP_TIGER_REST; TLP.leap = TLP_LEAP;
  const mul = 1 + Math.min(.6, Math.max(0, (S.level || 1) - 1) * .03);
  const xp = Math.round(TLP_TIGER_XP * mul), coin = Math.round(TLP_TIGER_COIN * mul);
  if (typeof addXP === 'function') addXP(xp);
  if (typeof addCoin === 'function') addCoin(coin);
  tlpSay(TLP_TIGER_BUB);
  if (typeof sfxPlay === 'function') sfxPlay('pop');
  if (typeof showBanner === 'function')
    showBanner('🐯 BẠCH HỔ CÀY VIỆC', TLP_TIGER_BUB,
      '+' + xp + ' EXP · +' + coin + ' Coin (Lv.' + (S.level || 1) + ')', 'amber');
  else if (typeof showToast === 'function') showToast('🐯 Bạch Hổ xong việc: +' + xp + ' EXP +' + coin + ' Coin');
  tlpJobBar();
}

/* ---------- 5. KỸ NĂNG: THANH LONG — hốt đồ rơi ---------- */
function tlpCollect() {
  const px = S.p.x + 10, py = S.p.y + 30;
  const cam = (S.scene === 'STREET' || S.scene === 'XIANXIA' || S.scene === 'HELL') ? (window._camX || 0) : 0;
  const near = (x, y) => Math.hypot(x - cam - px, y - py) <= TLP_DRAG_R;
  try {
    if (S.scene === 'XIANXIA' && typeof XX_FOX !== 'undefined' && XX_FOX.loot > 0 && near(XX_FOX.x, XX_FOX.y)) {
      if (typeof xxStartle === 'function') { xxStartle(); tlpSay(tlpPick(TLP_LINES.dragon)); return true; }
    }
    if (S.scene === 'HELL' && typeof HL_IMPS !== 'undefined' && typeof hlStartle === 'function') {
      for (const im of HL_IMPS) if (im.loot > 0 && near(im.x, im.y)) { hlStartle(im); tlpSay(tlpPick(TLP_LINES.dragon)); return true; }
    }
    if (typeof CRT !== 'undefined' && CRT.herd && CRT.herd[S.scene] && CRT.herd[S.scene].rex) {
      const r = CRT.herd[S.scene].rex;
      if (r.lootCd <= 0 && r.fx !== undefined && near(r.fx, r.fy)) {
        r.flee(S.scene);
        if (typeof addCoin === 'function') addCoin(CRT_REX_COIN);
        if (typeof addXP === 'function') addXP(CRT_REX_XP);
        tlpSay(tlpPick(TLP_LINES.dragon)); return true;
      }
    }
  } catch (e) {}
  return false;
}

/* ---------- 6. KỸ NĂNG: THẦN QUY — khiên đỡ một đòn ---------- */
function tlpRevive(g) {
  if (!g) return false;
  let did = false;
  if (g.dead) { g.dead = false; did = true; }
  if (g.over) { g.over = 0; did = true; }
  if (g.win) { g.win = false; did = true; }
  if (g.flash) g.flash = 0;
  ['qs', 'cards'].forEach(k => {
    if (Array.isArray(g[k]) && typeof g.n === 'number' && g.n >= g[k].length) g.n = g[k].length - 1;
  });
  /* Máu/sinh khí/độ bền về mức đủ chơi tiếp: nếu không, khung hình kế tục
     điều kiện hp<=0 sẽ giết người chơi ngay dù khiên đã đỡ. */
  if (typeof g.hp === 'number' && g.hp <= 0) g.hp = 3;
  if (typeof g.life === 'number' && g.life <= 0) g.life = 2;
  if (typeof g.integ === 'number' && g.integ <= 0) g.integ = 30;
  if (typeof g.t === 'number' && g.t < 6) g.t = 9;
  if (typeof g.time === 'number' && g.time < 6) g.time = 9;
  return did;
}
const TLP_GUARD = [
  ['mgtLose', () => (typeof MGM !== 'undefined' && MGM) ? MGM.g : null, null],
  ['hlMgLose', () => (typeof HLM !== 'undefined' && HLM) ? HLM.g : null, () => HLM],
  ['xxMgLose', () => (typeof XXM !== 'undefined' && XXM) ? XXM.g : null, () => XXM],
  ['wgMgLose', () => (typeof WGM !== 'undefined' && WGM) ? WGM.g : null, null],
  /* ☁️ Bắt Bug Thiên Đàng (mg-coding.js): vòng hvMiniFrame gọi hvMiniDead() khi
     HVM.g.dead — đỡ đòn là xoá dead TRƯỚC khi hàm gốc kịp đổi chân trang. */
  ['hvMiniDead', () => (typeof HVM !== 'undefined' && HVM) ? HVM.g : null, () => HVM]
];
function tlpShieldFree() { return tlpOn('spirit_turtle') && !TLP.shield; }
function tlpGuard(name, spec) {
  const old = window[name];
  if (typeof old !== 'function') return;
  window[name] = function () {
    if (tlpShieldFree()) {
      const g = spec[1]();
      if (g && tlpRevive(g)) {
        const d = spec[2] && spec[2]();
        if (d) d.done = false;
        TLP.shield = 1;
        tlpSay(tlpPick(TLP_LINES.turtle));
        if (typeof showBanner === 'function')
          showBanner('🛡️ THẦN QUY HỘ PHÁP', '🛡️ Thần Quy đã đỡ đòn hộ bạn!', 'Khiên chỉ còn 1 lần mỗi lượt ải', 'green');
        else if (typeof showToast === 'function') showToast('🛡️ Thần Quy đã đỡ đòn hộ bạn!');
        if (typeof sfxPlay === 'function') sfxPlay('coin');
        return;
      }
    }
    return old.apply(this, arguments);
  };
}

/* ---------- 7. VÒNG UPDATE ---------- */
function tlpBand() {
  const w = typeof vsLogicalW === 'function' ? vsLogicalW() : 960;
  return { x0: 20, x1: w - 20 };
}
/* ---------- 7b. QUỸ ĐẠO DẠO CHƠI TỰ DO (toạ độ cực quanh chủ) ----------
   Pet giữ bằng toạ độ CỰC: rd = khoảng cách THẬT từ tâm thân chủ
   (S.p.x + 10, S.p.y + 18) tới chân pet, ra = góc (0 = bên phải chủ, dương =
   chếch ra phía trước). Vì pet đi vòng bằng cách QUAY góc nên nó trượt vòng
   quanh người chủ chứ không cắt ngang qua lưng, và rd bị khoá cứng trong
   [52, 130] — vừa không bao giờ "ôm" chủ, vừa không bao giờ tụt lại quá xa.
   (ox, oy) chỉ là toạ độ suy ra để tlpDraw / tlpTap dùng chung. */
const TLP_TAU = 6.28318, TLP_PI = 3.14159;
function tlpDist() { return Math.hypot(TLP.ox, TLP.oy + TLP_LIFT); }
function tlpAngDiff(a, b) {
  let d = (a - b) % TLP_TAU;
  if (d > TLP_PI) d -= TLP_TAU; else if (d < -TLP_PI) d += TLP_TAU;
  return d;
}
function tlpRoamPick() {
  TLP.rdt = tlpRnd(TLP_R0, TLP_R1);
  TLP.rat = TLP.ra + (Math.random() < .5 ? -1 : 1) * tlpRnd(.85, 2.3);
  TLP.rt = tlpRnd(TLP_ROAM_A, TLP_ROAM_B);
}
function tlpRoam(dt) {
  if (!TLP.have) { TLP.lpx = S.p.x; TLP.lpy = S.p.y; TLP.wx = S.p.x + 10 + TLP.ox; }
  /* Hướng mặt theo chuyển động TUYỆT ĐỐI của chính pet (kể cả khi chủ kéo nó). */
  const wx = S.p.x + 10 + TLP.ox;
  if (TLP.have) { if (wx - TLP.wx > .18) TLP.dir = 1; else if (wx - TLP.wx < -.18) TLP.dir = -1; }
  TLP.wx = wx; TLP.have = 1;

  const pdx = S.p.x - TLP.lpx, pdy = S.p.y - TLP.lpy;
  TLP.lpx = S.p.x; TLP.lpy = S.p.y;
  let pull = dt * 1.7, swing = dt * 1.6;
  if (Math.hypot(pdx, pdy) > .35) {
    /* Chủ đang chạy: pet trôi ra sau gáy, căng dây tới gần ngưỡng 130px. */
    TLP.rat = Math.atan2(-pdy, -pdx);
    TLP.rdt = TLP_MAX - 8;
    TLP.rt = Math.max(TLP.rt, .5);          // đang chạy thì chưa đổi điểm dạo
  } else if (TLP.rd > TLP_HOME1 || TLP.rd < TLP_MIN + 1) {
    /* Bám theo: vào lại giữa vòng 75–115px nhanh gấp ~3 lần bước dạo. */
    TLP.rdt = tlpRnd(TLP_HOMES, TLP_HOME1);
    TLP.rt = TLP_ROAM_B;
    pull = dt * 6; swing = dt * 3.4;
  } else {
    TLP.rt -= dt;
    if (TLP.rt <= 0) tlpRoamPick();
  }
  TLP.rd = tlpClamp(TLP.rd + (TLP.rdt - TLP.rd) * Math.min(1, pull), TLP_MIN, TLP_MAX);
  TLP.ra += tlpAngDiff(TLP.rat, TLP.ra) * Math.min(1, swing);

  /* Bán kính đứng chỉ 52px (vừa đủ ngưỡng chống đè) trong khi bán kính ngang tới
     118px: vòng dạo thành hình BẦU DỤC DẸT theo thế nằm ngang của bản đồ, pet
     không treo lửng ngang đầu chủ mà khoảng cách thật vẫn luôn ≥ 52px.
     Chạm lề màn hình thì TRƯỢT DỌC THEO ELLIP (dâng/hạ chân), không nén vào lưng. */
  const rx = TLP.rd, ry = Math.min(TLP.rd, TLP_MIN);
  const band = tlpBand(), sx = S.p.x + 10;
  let cx = Math.cos(TLP.ra) * rx;
  const cy = Math.sin(TLP.ra) * ry;
  const cl = tlpClamp(cx, band.x0 - sx, band.x1 - sx);
  if (cl !== cx) {
    const f = tlpClamp(1 - (cl * cl) / (rx * rx), 0, 1);
    cx = cl;
    TLP.oy = (cy < 0 ? -1 : 1) * ry * Math.sqrt(f) - TLP_LIFT;
  } else TLP.oy = cy - TLP_LIFT;
  TLP.ox = cx;
}
function tlpStep() {
  const now = performance.now();
  const dt = tlpClamp((now - (TLP.last || now)) / 1000, 0, .05);
  TLP.last = now; TLP.t += dt;
  if (TLP.bubT > 0) TLP.bubT = Math.max(0, TLP.bubT - dt);
  if (TLP.hintCd > 0) TLP.hintCd = Math.max(0, TLP.hintCd - dt);
  if (TLP.tipT > 0) { TLP.tipT = Math.max(0, TLP.tipT - dt); if (!TLP.tipT) TLP.tip = null; }
  if (TLP.leap > 0) TLP.leap = Math.max(0, TLP.leap - dt);
  /* Một lượt ải = một khiên. NEO THEO TRẠNG THÁI `g`, không neo theo module:
     cả năm ải đều dựng `g` mới khi 🔄 CHẠY LẠI (mg-trends:312, hell:1783,
     xianxia:1536, win-graveyard:1207, mg-coding:1077) nên chơi lại là khiên
     tự hồi, còn chạy tiếp một lượt cũ thì khiên vẫn hết. */
  const cur = (typeof MGM !== 'undefined' && MGM && MGM.g) ||
              (typeof HLM !== 'undefined' && HLM && HLM.g) ||
              (typeof XXM !== 'undefined' && XXM && XXM.g) ||
              (typeof WGM !== 'undefined' && WGM && WGM.g) ||
              (typeof HVM !== 'undefined' && HVM && HVM.g) || null;
  if (cur !== TLP.run) { TLP.run = cur; TLP.shield = 0; }
  tlpHintDom();
  if (typeof openModalEl === 'function' && openModalEl()) return;   // đang mở bảng: hổ nghỉ
  if (!TLP_OUT[S.scene]) { TLP.job = 0; TLP.rest = 0; TLP.have = 0; return; }

  /* Bạch Hổ: chu kỳ 18s -> thưởng -> nghỉ 10s, luôn ngay cạnh chủ. */
  if (tlpOn('white_tiger')) {
    if (TLP.job) {
      TLP.jobT += dt;
      if (TLP.jobT >= TLP_TIGER_SEC) tlpJobDone();
      else if (TLP.jobT > 2.2) { TLP.spark -= dt; if (TLP.spark <= 0) TLP.spark = .5; }
    } else {
      TLP.rest -= dt;
      if (TLP.rest <= 0) tlpJobStart();
    }
  } else { TLP.job = 0; }

  /* Thanh Long: bay lượn trong cùng quỹ đạo, hốt đồ rơi */
  if (tlpOn('azure_dragon') && TLP.t % 1 < dt) tlpCollect();

  /* Nhảy cẫng thì đứng yên tại chỗ, hiệu ứng xong mới dạo tiếp. */
  if (TLP.leap > 0) TLP.wx = S.p.x + 10 + TLP.ox;
  else tlpRoam(dt);
  tlpJobPaint();
}

/* ---------- 8. VẼ ---------- */
function tlpCell() {
  const img = IMG.tuLinhPets;
  if (!img || !img.width) return null;
  return { img, sw: Math.round(img.width / TLP_COLS), sh: Math.round(img.height) };
}
function tlpDraw(g, x, y) {
  const c = tlpCell();
  if (!c) return;
  const i = tlpActIdx();
  if (i < 0) return;
  const k = TLP_H / TLP_INK, cw = c.sw * k, ch = c.sh * k;
  const bob = Math.sin(TLP.t * 3.1 + TLP.ph) * (TLP.leap > 0 ? 1.2 : 2.4);
  const footY = y + 30 + TLP.oy;                    // chân PET để xếp lớp + đổ bóng
  const lift = TLP.leap > 0 ? Math.sin((1 - TLP.leap / TLP_LEAP) * Math.PI) * 17 : 0;
  const fx = x + 10 + TLP.ox, fy = footY + bob - lift;
  /* Bóng đổ riêng, bám đúng chân pet; co lại khi nhảy để đọc được độ cao. */
  g.save();
  g.globalAlpha = .22 * (1 - lift / 34); g.fillStyle = '#0b1220';
  g.beginPath(); g.ellipse(fx, footY + 2, cw * .26 * (1 - lift / 60), 4.5, 0, 0, 6.283); g.fill();
  g.restore();
  if (TLP.leap > 0) tlpRings(g, fx, footY);
  if (tlpOn('spirit_turtle')) {
    g.save();
    g.strokeStyle = 'rgba(74,222,128,' + (.22 + .1 * Math.sin(TLP.t * 2.6)) + ')';
    g.lineWidth = 2; g.beginPath(); g.arc(x + 10, y + 14, 34, 0, 6.283); g.stroke();
    g.restore();
  }
  g.save();
  g.translate(fx, fy); g.scale(TLP.dir, 1);
  g.drawImage(c.img, i * c.sw, 0, c.sw, c.sh, -cw / 2, -TLP_FOOT * k, cw, ch);
  g.restore();
  if (TLP.leap <= 0 && TLP.job && TLP.spark > .25 && tlpOn('white_tiger')) tlpBolt(g, fx, fy - TLP_H * .6, 0);
  if (TLP.bubT > 0 && TLP.bub) tlpBubble(g, fx, fy - TLP_H - 8, TLP.bub, Math.min(1, TLP.bubT * 2));
}
/* Vòng sóng tia chớp xanh-vàng lan ra từ chân hổ khi xong việc. */
function tlpRings(g, x, y) {
  const p = 1 - TLP.leap / TLP_LEAP;
  tlpBolt(g, x, y - TLP_H * .55, 1);
  for (let b = 0; b < 3; b++) {
    const q = p * 1.5 - b * .34;
    if (q <= 0 || q >= 1) continue;
    g.save();
    g.globalAlpha = .8 * (1 - q);
    g.strokeStyle = b % 2 ? '#fde047' : '#38bdf8';
    g.lineWidth = 2.6 * (1 - q) + .6;
    g.beginPath(); g.ellipse(x, y, 9 + q * 52, (9 + q * 52) * .38, 0, 0, 6.283); g.stroke();
    g.restore();
  }
}
/* Tia chớp hàn gắn nhỏ — 3 nhánh gấp khúc, đổi dạng theo giây. */
function tlpBolt(g, x, y, big) {
  const s = Math.floor(TLP.t * 6);
  g.save(); g.lineWidth = big ? 2 : 1.6; g.globalAlpha = .85;
  for (let b = 0; b < 3; b++) {
    const a = ((s + b * 5) % 12) / 12 * 6.283, r = (big ? 20 : 12) + ((s + b) % 3) * (big ? 7 : 4);
    g.strokeStyle = b % 2 ? '#fde047' : '#7dd3fc';
    g.beginPath(); g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * r * .5, y + Math.sin(a) * r * .5 - 4);
    g.lineTo(x + Math.cos(a + .5) * r, y + Math.sin(a + .5) * r);
    g.stroke();
  }
  g.restore();
}
function tlpBubble(g, x, y, txt, al) {
  g.save();
  g.globalAlpha = al;
  g.font = 'bold 11px ' + (typeof IZF !== 'undefined' ? IZF : 'sans-serif');
  const w = Math.max(40, g.measureText(txt).width + 14);
  g.fillStyle = 'rgba(255,255,255,.94)';
  g.beginPath(); g.roundRect(x - w / 2, y - 18, w, 19, 7); g.fill();
  g.fillStyle = '#1e293b'; g.textAlign = 'center'; g.fillText(txt, x, y - 4);
  g.restore();
  g.textAlign = 'left';
}

const _tlpOldSprite = drawSprite;
drawSprite = function (x, y, r) {
  if (r !== 'p' || !IMG.tuLinhPets || !TLP_OUT[S.scene] || tlpActIdx() < 0)
    return _tlpOldSprite.apply(this, arguments);
  /* Xếp lớp theo chân: pet đứng CAO HƠN chân chủ (oy < 0) là ở phía sau ⇒ vẽ
     trước; đứng thấp hơn ⇒ vẽ sau nên đi đè lên chân chủ như vật thể thật. */
  const front = TLP.oy > 2;
  if (!front) { try { tlpDraw(ctx, x, y); } catch (e) {} }
  const out = _tlpOldSprite.apply(this, arguments);
  if (front) { try { tlpDraw(ctx, x, y); } catch (e) {} }
  return out;
};

/* ---------- 9. DOM: nút HUD 🐾 + thanh việc + bảng gợi ý + modal ---------- */
function tlpCss() {
  if (document.getElementById('tlp-style')) return;
  const s = document.createElement('style');
  s.id = 'tlp-style';
  s.textContent = [
    '#tlp-btn{position:absolute;top:8px;right:142px;z-index:96;width:34px;height:34px;border-radius:50%;',
    'border:1px solid rgba(148,197,253,.5);background:rgba(12,20,38,.78);color:#fff;font-size:16px;',
    'display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0;line-height:1;',
    'box-shadow:0 2px 10px rgba(0,0,0,.4)}',
    '#tlp-btn.on{border-color:#fcd34d;background:rgba(60,40,8,.85)}',
    '#tlp-job{position:absolute;top:46px;right:120px;z-index:96;width:150px;display:none;',
    'flex-direction:column;gap:2px;font-size:10px;color:#fde68a;text-shadow:0 1px 2px #000;',
    'background:rgba(10,16,30,.72);border:1px solid rgba(253,224,71,.35);border-radius:8px;padding:4px 6px}',
    '#tlp-job b{font-weight:700}',
    '.tlp-jbar{height:6px;border-radius:3px;background:rgba(255,255,255,.16);overflow:hidden}',
    '.tlp-jfill{height:100%;width:0%;background:linear-gradient(90deg,#f59e0b,#fde047);transition:width .2s linear}',
    '#tlp-hint{position:absolute;left:50%;transform:translateX(-50%);bottom:74px;z-index:128;',
    'padding:7px 14px;border-radius:20px;border:1px solid #fcd34d;background:rgba(40,26,4,.92);',
    'color:#fde68a;font-size:13px;font-weight:700;cursor:pointer;display:none;white-space:nowrap}',
    '#tlp-hint.cd{opacity:.45;cursor:default;border-color:#64748b}',
    '#tlp-tip{position:absolute;left:50%;transform:translateX(-50%);bottom:112px;z-index:128;',
    'max-width:86%;padding:9px 12px;border-radius:10px;background:rgba(8,14,26,.95);',
    'border:1px solid rgba(252,211,77,.6);color:#e2e8f0;font-size:12px;line-height:1.45;display:none}',
    '#tlp-tip b{color:#fde047;display:block;margin-bottom:3px}',
    '.tlp-hit{outline:2px solid #fcd34d !important;outline-offset:2px;animation:tlpblink 1s ease-in-out infinite}',
    '@keyframes tlpblink{0%,100%{outline-color:#fcd34d}50%{outline-color:rgba(252,211,77,.15)}}',
    /* .cr-list là khuôn cuộn đã kiểm chứng: #app scale nên KHÔNG dùng vh/vw,
       chỉ con của vỏ flex mới cuộn (touch-action:pan-y + overscroll contain). */
    '.tlp-list{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;',
    '-webkit-overflow-scrolling:touch;padding:4px 2px}',
    /* Tab 🐾 trong #shop-modal vẽ đúng .sp-list của engine (đã có overflow:auto)
       nên chỉ cần chặn cuộn dây chuyền sang #app + cho touch cuộn theo trục Y. */
    '.sp-list.tlp-scroll{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y}',
    '.tlp-row{display:flex;align-items:center;gap:8px;padding:8px;margin:0 2px 6px;border-radius:10px;',
    'background:rgba(15,26,46,.72);border:1px solid rgba(148,197,253,.18)}',
    '.tlp-row.act{border-color:#fcd34d;background:rgba(58,42,8,.7)}',
    '.tlp-ic{font-size:22px;width:28px;text-align:center}',
    '.tlp-info{flex:1;min-width:0}.tlp-info b{display:block;font-size:13px;color:#e2e8f0}',
    '.tlp-info s{display:block;font-size:11px;color:#94a3b8;text-decoration:none;line-height:1.35}',
    '.tlp-buy{border:0;border-radius:8px;padding:6px 9px;font-size:11px;font-weight:700;cursor:pointer;',
    'background:#2563eb;color:#fff;white-space:nowrap}',
    '.tlp-buy.gh{background:transparent;border:1px solid #475569;color:#94a3b8}',
    '.tlp-buy.go{background:#f59e0b;color:#1c1207}',
    '.tlp-intro{padding:2px 2px 8px;font-size:11px;color:#94a3b8;line-height:1.4}',
    /* Nén cho MỌI tab của #shop-modal (nhãn sp-compact do xianxia-shop.js gắn theo
       --shop-h): màn ngang 844×390 chỉ còn ~320px nội vi, hàng 49px + mô tả dài là
       cả vùng cuộn nổi đúng một Thần Thú. Ở đây ép mô tả về 1 dòng, hạ icon/chữ. */
    '#shop-modal.sp-compact .tlp-intro{padding:1px 2px 5px;font-size:9.5px}',
    '#shop-modal.sp-compact .tlp-row{padding:4px 6px;margin-bottom:4px;gap:6px}',
    '#shop-modal.sp-compact .tlp-ic{font-size:17px;width:22px}',
    '#shop-modal.sp-compact .tlp-info b{font-size:11px}',
    '#shop-modal.sp-compact .tlp-info s{font-size:9px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#shop-modal.sp-compact .tlp-buy{font-size:9.5px;padding:4px 7px}',
    '@media (max-height:420px){.tlp-info s{font-size:10px}.tlp-row{padding:6px}}'
  ].join('');
  (document.head || document.documentElement).appendChild(s);
}
function tlpEl(id, tag, cls) {
  let e = document.getElementById(id);
  if (e) return e;
  e = document.createElement(tag || 'div');
  e.id = id; if (cls) e.className = cls;
  e.addEventListener('pointerdown', ev => ev.stopPropagation());
  document.getElementById('app').appendChild(e);
  return e;
}
function tlpHudBtn() {
  const b = tlpEl('tlp-btn', 'button');
  b.type = 'button';
  if (b.onclick) return b;
  b.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); tlpModalOpen(); };
  return b;
}
function tlpJobBar() {
  const e = tlpEl('tlp-job');
  if (!e.innerHTML) e.innerHTML = '<b id="tlp-job-t">🐯 Bạch Hổ hỗ trợ việc: 0%</b><div class="tlp-jbar"><div class="tlp-jfill" id="tlp-jf"></div></div>';
}
function tlpJobPaint() {
  const e = document.getElementById('tlp-job');
  if (!e) return;
  const show = !!TLP.job && tlpOn('white_tiger') && !!TLP_OUT[S.scene];
  e.style.display = show ? 'flex' : 'none';
  if (!show) return;
  const pc = Math.round(Math.min(100, TLP.jobT / TLP_TIGER_SEC * 100));
  const t = document.getElementById('tlp-job-t'), f = document.getElementById('tlp-jf');
  if (t) t.textContent = '🐯 Bạch Hổ hỗ trợ việc: ' + pc + '% (' + Math.max(0, Math.ceil(TLP_TIGER_SEC - TLP.jobT)) + 's)';
  if (f) f.style.width = pc + '%';
}
function tlpHintDom() {
  const btn = tlpEl('tlp-hint'), tip = tlpEl('tlp-tip');
  const live = !!tlpAct() && tlpOn('phoenix') && !!tlpPuzzle();
  btn.style.display = live ? 'block' : 'none';
  if (live) {
    btn.classList.toggle('cd', TLP.hintCd > 0);
    btn.textContent = TLP.hintCd > 0 ? '🔥 Hồi chiêu ' + Math.ceil(TLP.hintCd) + 's' : '🔥 Phượng Hoàng Gợi Ý';
    if (!btn.onclick) btn.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); tlpHintFire(); };
  }
  if (TLP.tip) {
    tip.style.display = 'block';
    tip.innerHTML = '<b>🔥 ' + TLP.tip.ans + '</b>' + TLP.tip.tip;
  } else tip.style.display = 'none';
}

/* ---------- 10. MODAL 🐾 ĐIỆN TỨ LINH (z-index 126) ---------- */
const TLP_MODAL = 'tlp-modal';
function tlpRows() {
  return TLP_PETS.map((p, i) => {
    const un = tlpHas(p.k), act = TLP_DB.act === p.k;
    let right;
    if (act) right = '<span class="tlp-buy gh">✔ ĐANG RA TRẬN</span>';
    else if (un) right = '<button class="tlp-buy go" data-tlp="go" data-k="' + p.k + '">🐾 Ra trận</button>';
    else right = '<button class="tlp-buy" data-tlp="buy" data-k="' + p.k + '">Mở khoá ' + p.cost.toLocaleString() + ' Coin</button>';
    return '<div class="tlp-row' + (act ? ' act' : '') + '"><span class="tlp-ic">' + p.ic + '</span>' +
      '<span class="tlp-info"><b>' + p.name + '</b><s>' + p.sk + '</s></span>' + right + '</div>';
  }).join('');
}
function tlpModal() {
  let m = document.getElementById(TLP_MODAL);
  if (m) return m;
  m = document.createElement('div');
  m.id = TLP_MODAL; m.className = 'modal';
  /* --shop-h do fitApp đặt (đơn vị nội vi 600px); 126 nằm trên #cr-modal (125)
     và dải cảnh báo (119), dưới #shop-modal (132) — nên mở từ HUD, không mở
     chồng lên cửa hàng. */
  m.style.cssText = 'display:none;flex-direction:column;position:absolute;top:50%;left:50%;' +
    'transform:translate(-50%,-50%);width:92%;max-width:520px;z-index:126;' +
    'max-height:var(--shop-h,520px);overflow:hidden;box-sizing:border-box;';
  m.addEventListener('click', ev => {
    const b = ev.target && ev.target.closest ? ev.target.closest('[data-tlp]') : null;
    if (!b) return;
    const a = b.getAttribute('data-tlp');
    if (a === 'close') tlpModalClose();
    else if (a === 'buy') tlpBuy(b.getAttribute('data-k'));
    else if (a === 'go') tlpEquip(b.getAttribute('data-k'));
  });
  ['wheel', 'touchstart', 'touchmove', 'pointerdown'].forEach(t => m.addEventListener(t, ev => {
    if (ev.target && ev.target.closest && ev.target.closest('.tlp-list')) ev.stopPropagation();
  }, { passive: true }));
  document.getElementById('app').appendChild(m);
  return m;
}
function tlpPaint() {
  const m = tlpModal();
  const l0 = m.querySelector('.tlp-list'), keep = l0 ? l0.scrollTop : -1;
  const p = tlpAct();
  m.innerHTML = '<div style="padding:10px 12px;border-bottom:1px solid rgba(148,197,253,.2)">' +
    '<b style="font-size:15px;color:#fde68a">🐾 Điện Tứ Linh</b>' +
    '<div style="font-size:11px;color:#94a3b8;margin-top:2px">Thần thú đang xuất chiến: ' + p.ic + ' ' + p.name +
    ' · Coin: ' + (S.coin || 0).toLocaleString() + '</div></div>' +
    '<div class="tlp-list">' + tlpRows() + '</div>' +
    '<div style="padding:8px 12px;border-top:1px solid rgba(148,197,253,.2);text-align:right">' +
    '<button class="tlp-buy gh" data-tlp="close">✖ ĐÓNG</button></div>';
  const l1 = m.querySelector('.tlp-list');
  if (l1 && keep >= 0) l1.scrollTop = keep;
}
function tlpModalOpen() {
  tlpCss(); tlpPaint();
  const m = tlpModal();
  m.style.display = 'flex';
  if (typeof beep === 'function') beep(680, 'triangle', .08, .03);
}
function tlpModalClose() { const m = document.getElementById(TLP_MODAL); if (m) m.style.display = 'none'; }
function tlpBuy(k) {
  const p = TLP_PETS[tlpIdx(k)];
  if (!p || tlpHas(k)) return;
  if ((S.coin || 0) < p.cost) {
    if (typeof showToast === 'function') showToast('🐾 Cần ' + p.cost.toLocaleString() + ' Coin — hiện có ' + (S.coin || 0).toLocaleString());
    return;
  }
  if (p.cost && typeof addCoin === 'function') addCoin(-p.cost);
  TLP_DB.un[k] = 1; tlpSave(); tlpEquip(k);
}
function tlpEquip(k) {
  if (!tlpHas(k)) return;
  TLP_DB.act = k; tlpSave();
  TLP.job = 0; TLP.rest = 0; TLP.leap = 0;
  TLP.rdt = TLP.rd; TLP.rat = TLP.ra; TLP.rt = 0;   // giữ nguyên chỗ đang đứng, không giật qua lưng chủ
  const p = TLP_PETS[tlpIdx(k)];
  tlpSay(p.ic + ' ' + p.name + ' xuất chiến!');
  if (typeof showToast === 'function') showToast('🐾 ' + p.name + ' đã ra trận');
  tlpPaint();
  try { if (typeof renderShop === 'function' && tlpTabShown()) renderShop(); } catch (e) {}
}
function tlpTabShown() { const m = document.getElementById('shop-modal'); return !!(m && m.style.display === 'flex'); }

/* ---------- 11. TAB 🐾 TRONG CỬA HÀNG + KINH TẾ ---------- */
const _tlpOldRenderShop = renderShop;
renderShop = function () {
  let keep = -1;
  try { const l = document.querySelector('#shop-modal .sp-list'); if (l) keep = l.scrollTop; } catch (e) {}
  if (TLP.fresh) { TLP.fresh = 0; keep = -1; }
  _tlpOldRenderShop.apply(this, arguments);
  let m = null;
  try { m = shopBox(); } catch (e) { return; }
  if (!m) return;
  tlpCss();
  /* skins.js innerHTML lại .sp-tabs MỖI lần render nên tab của mình phải được
     chèn lại sau đó — và phải chèn dù tab Tứ Linh ĐANG mở hay chưa, nếu không
     không bao giờ có nút mà bấm vào. */
  const tabs = m.querySelector('.sp-tabs'), list = m.querySelector('.sp-list') || m.querySelector('.wd-list');
  if (!tabs || !list) return;
  let mine = document.getElementById('tlp-tab');
  if (!mine) {
    mine = document.createElement('button');
    mine.id = 'tlp-tab'; mine.className = 'sp-tab'; mine.textContent = '🐾 Tứ Linh';
    mine.addEventListener('click', () => {
      TLP.tabOn = !TLP.tabOn; TLP.fresh = 1;
      /* Nhường .sp-list + .sp-foot: tab ☯️ Tàng Bảo Các vẽ đè cả hai, nếu không
         đóng nó thì dòng gợi ý vàng của Tu Tiên vẫn hiện trên tab Tứ Linh. */
      if (TLP.tabOn && window.XIANXIA_SHOP) window.XIANXIA_SHOP.tabOff();
      renderShop();
    });
    const hint = tabs.querySelector('.sp-tab-hint');
    tabs.insertBefore(mine, hint || null);
  } else if (mine.parentNode !== tabs) {
    const hint = tabs.querySelector('.sp-tab-hint');
    tabs.insertBefore(mine, hint || null);
  }
  if (!TLP.tabOn) { mine.classList.remove('act'); return; }
  Array.prototype.forEach.call(tabs.querySelectorAll('.sp-tab'), b => b.classList.toggle('act', b === mine));
  m.classList.remove('wd-mode');
  list.className = 'sp-list tlp-scroll';
  list.innerHTML = '<div class="tlp-intro">Chọn Thần Thú xuất chiến — mở khoá bằng Coin, kỹ năng chạy ngay trên mọi bản đồ ngoài trời.</div>' + tlpRows();
  list.onclick = ev => {
    const b = ev.target && ev.target.closest ? ev.target.closest('[data-tlp]') : null;
    if (!b) return;
    const a = b.getAttribute('data-tlp');
    if (a === 'buy') tlpBuy(b.getAttribute('data-k'));
    else if (a === 'go') tlpEquip(b.getAttribute('data-k'));
  };
  if (keep >= 0) list.scrollTop = keep;
};
const _tlpOldShopTab = shopTab;
shopTab = function () { TLP.tabOn = false; return _tlpOldShopTab.apply(this, arguments); };
const _tlpOldSwitch = switchShopTab;
switchShopTab = function () { TLP.tabOn = false; return _tlpOldSwitch.apply(this, arguments); };
/* Tab 🐾: bật/tắt ngay khi bấm vào chính nó — giữ nguyên các tab khác của shop. */
const _tlpOldShopOpen = typeof openShop === 'function' ? openShop : null;
if (_tlpOldShopOpen) openShop = function () { TLP.tabOn = false; return _tlpOldShopOpen.apply(this, arguments); };

if (typeof addCoin === 'function') {
  const old = addCoin;
  addCoin = function (n) { return old.call(this, (n > 0 && tlpOn('azure_dragon')) ? Math.round(n * TLP_DRAG_COIN) : n); };
}
if (typeof addXP === 'function') {
  const old = addXP;
  addXP = function (n) { return old.call(this, (n > 0 && tlpOn('azure_dragon')) ? Math.round(n * TLP_DRAG_XP) : n); };
}
if (typeof cafeSpd === 'function') {
  const old = cafeSpd;
  cafeSpd = function () { return old.apply(this, arguments) * (tlpOn('spirit_turtle') ? TLP_TURT_SPD : 1); };
}

/* ---------- 12. CHẠM PET + ĐIỂM NỐI ---------- */
function tlpTap(ev) {
  try {
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    if (!IMG.tuLinhPets || !TLP_OUT[S.scene] || tlpActIdx() < 0) return;
    if (typeof openModalEl === 'function' && openModalEl()) return;
    const now = performance.now();
    if (now - TLP.tapT < TLP_TAP_MS) return;
    TLP.tapT = now;
    const r = cv.getBoundingClientRect();
    if (r.width < 60 || r.height < 40) return;
    const p = (ev.touches && ev.touches[0]) || ev;
    const lw = typeof vsLogicalW === 'function' ? vsLogicalW() : 960;
    const sx = (p.clientX - r.left) * lw / r.width, sy = (p.clientY - r.top) * 600 / r.height;
    const px = S.p.x + 10 + TLP.ox, py = S.p.y + 30 + TLP.oy;
    if (Math.abs(sx - px) < 26 && sy > py - TLP_H - 6 && sy < py + 8) {
      const a = tlpAct();
      tlpSay(a.ic + ' ' + tlpPick(TLP_LINES[a.k] || ['🐾']));
      if (typeof sfxPlay === 'function') sfxPlay('pop');
    }
  } catch (e) {}
}
if (typeof cv !== 'undefined' && cv) cv.addEventListener('pointerdown', tlpTap);

window.addEventListener('keydown', function (e) {
  const m = document.getElementById(TLP_MODAL);
  if (m && m.style.display === 'flex') {
    if (e.code === 'Escape') { tlpModalClose(); return; }
    const l = m.querySelector('.tlp-list');
    if (l && (e.code === 'ArrowDown' || e.code === 'ArrowUp' || e.code === 'PageDown' || e.code === 'PageUp')) {
      e.preventDefault(); e.stopPropagation();
      l.scrollTop += (e.code === 'ArrowDown' ? 46 : e.code === 'ArrowUp' ? -46
        : (e.code === 'PageDown' ? 1 : -1) * Math.max(80, l.clientHeight - 60));
    }
    return;
  }
  if (!TLP.tabOn) return;
  const s = document.getElementById('shop-modal');
  if (!s || s.style.display !== 'flex') return;
  const l = s.querySelector('.sp-list');
  if (!l) return;
  const c = e.code;
  if (c !== 'ArrowDown' && c !== 'ArrowUp' && c !== 'PageDown' && c !== 'PageUp') return;
  e.preventDefault(); e.stopPropagation();
  l.scrollTop += (c === 'ArrowDown' ? 46 : c === 'ArrowUp' ? -46
    : (c === 'PageDown' ? 1 : -1) * Math.max(80, l.clientHeight - 60));
});

TLP_GUARD.forEach(spec => tlpGuard(spec[0], spec));

const _tlpOldUpd = update;
update = function () { _tlpOldUpd.apply(this, arguments); try { tlpStep(); } catch (e) {} };
const _tlpOldRender = render;
render = function () {
  _tlpOldRender.apply(this, arguments);
  try {
    tlpCss(); tlpHudBtn(); tlpJobBar();
    const b = document.getElementById('tlp-btn');
    if (b) { b.textContent = tlpAct().ic; b.classList.toggle('on', tlpModalShown()); b.title = '🐾 Điện Tứ Linh — ' + tlpAct().name; }
  } catch (e) {}
};
function tlpModalShown() { const m = document.getElementById(TLP_MODAL); return !!(m && m.style.display === 'flex'); }

/* Reset game thì xoá luôn khóa phụ (save chính do engine lo). */
if (typeof confirmResetGame === 'function') {
  const old = confirmResetGame;
  confirmResetGame = function () { const r = old.apply(this, arguments); try { localStorage.removeItem(TLP_KEY); } catch (e) {} return r; };
}

/* ---------- 13. MẶT NẠ DEVTOOLS ---------- */
window.TU_LINH_PETS = {
  st: TLP, db: TLP_DB, pets: TLP_PETS, geo: { cols: TLP_COLS, ink: TLP_INK, foot: TLP_FOOT, h: TLP_H },
  orbit: { min: TLP_MIN, max: TLP_MAX, r0: TLP_R0, r1: TLP_R1, lift: TLP_LIFT, dist: tlpDist },
  act: tlpAct, idx: tlpActIdx, has: tlpHas, on: tlpOn, buy: tlpBuy, equip: tlpEquip,
  puzzle: tlpPuzzle, hint: tlpHintFire, job: tlpJobStart, collect: tlpCollect,
  revive: tlpRevive, shieldFree: tlpShieldFree, open: tlpModalOpen, close: tlpModalClose, step: tlpStep
};
