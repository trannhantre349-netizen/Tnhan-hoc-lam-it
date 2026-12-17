/* ============================================================
   v1.137 (V72) — js/kpi-badges.js : BẢNG ĐÁNH GIÁ HUY HIỆU KHEN THƯỞNG / CHỈ TRÍCH
   Nút 🏅 trên HUD (chấm đỏ khi có tin mới) mở bảng tối màu 2 tab:
     Tab 1 — 8 huy hiệu TỰ mở khóa theo thành tích thật, thưởng Coin+EXP ngay
             và cộng bonus bị động +3%..+10% EXP/Coin (tổng tối đa +30%).
     Tab 2 — 6 mức án phạt gắn vào SỰ KIỆN THẬT trong game; mỗi án trừ EXP/Coin,
             bật debuff ⚠️ Bị Sếp Phê Bình (-10% thưởng trong 60 giây) và có
             nút 🧹 chuộc lỗi bằng 200 Coin hoặc hoàn thành 1 nhiệm vụ.
   Xếp hạng IT = điểm Khen (thưởng) − điểm Trích (án chưa chuộc).
   V73: đầu bảng có BIỂU ĐỒ 7 NGÀY — mỗi cột đếm 🤖 bot cứu / 🧑 bạn tự vào ải /
   🧹 án đã chuộc / ⚠️ án còn treo và tính tốc độ phản ứng trung bình. Số liệu
   bot/self do js/emergency-bot.js đẩy qua kpiLog(), án phạt ĐẾM thẳng từ
   st.blame (mỗi án đã mang sẵn t/red) nên không cần backfill.

   Module ĐỘC LẬP, ADD-ONLY, nạp sau js/emergency-bot.js:
     • KHÔNG sửa mg-trends / xianxia / win-graveyard / game.js. Án phạt được
       phát hiện bằng cách BỌC các hàm thua cuộc đã là khai báo top-level
       (xxMgLose, wgMgLose, hdLose — đi qua tên toàn cục nên bọc được) và
       ĐO counter của ải DDoS qua window.mgtDbg.mg().
     • bọc mgFrame() (không phải update()): engine.js:1438 cho update() nghỉ
       khi có modal mở, mà bảng KPI là modal → đồng hồ debuff sẽ đứng.
     • bọc addXP/addCoin: thưởng bị động + phạt phê bình, chuỗi ra sau
       cultivation-rank / companion-pets / win-graveyard nên nhân đè lên hết.
   Lưu trữ: localStorage key riêng 'it_kpi_badges_v1' — file save chính không
   chứa các key lạ này nên applySave() không bao giờ xoá.

   V74 — hai lỗi người chơi báo:
     1) Kéo .kb-list xuống đáy, thả ra (hoặc chỉ ngồi chờ vài giây) là thanh cuộn
        TỰ NHẢY về đầu. Căn nguyên: kbTick() gọi kbRender() vô điều kiện mỗi
        ≥500ms lúc bảng mở, mà kbRender() gán m.innerHTML = … → trình duyệt HUỶ
        node .kb-list cũ (kèm scrollTop) rồi dựng node mới ở 0. Fix = KHÔNG vẽ lại
        khi dữ liệu không đổi (chữ ký kbSig) + luôn lưu/đặt lại scrollTop quanh
        mọi lần vẽ thật. Oan nhất là chip ⚠️ đếm ngược giây: nó đổi số mỗi giây nên
        từng kéo cả bảng vẽ lại mỗi giây — giờ số giây cập nhật TẠI CHỖ
        (kbLiveChip), chỉ vẽ lại đúng 1 lần khi debuff thật sự hết hạn.
     2) Modal vàng amber lệch hẳn tông Ngọc Bích của Khu 7 Tu Tiên → đổi toàn bộ
        sang jade/xanh thẫm theo cultivation-rank.js / xianxia-shop.js /
        companion-pets.js, tab ⚠️ CHỈ TRÍCH nền đỏ (thay khối vàng chói cũ).
   Bảng này KHÔNG có nền tối (backdrop) riêng — .modal trong css/style.css là hộp
   tự giữa, engine.js closeAll() chỉ đóng bằng ESC. Nên "kéo thanh cuộn trượt tay
   ra ngoài rồi thả" không hề đóng bảng; thứ nó làm là bấm nhầm ĐIỀU KHIỂN. Fix:
   một data-kb chỉ ăn click khi pointerdown và pointerup CÙNG rơi trên đúng điều
   khiển đó (KB.down), thả hờ ra ngoài = không có gì xảy ra.
   ============================================================ */

const KB_KEY = 'it_kpi_badges_v1';
const KB_DEBUFF_MS = 60000, KB_DEBUFF_MUL = 0.9, KB_REDEEM_COIN = 200, KB_PASS_CAP = 30;

const KB_RANKS = [
  { min: -999, ic: '🚨', t: 'Sắp Bị Đuổi Việc', c: '#fca5a5', tip: 'Sếp đang đếm ngày. Chuộc lỗi ngay!' },
  { min: -1, ic: '🧪', t: 'Thử Việc', c: '#fcd34d', tip: 'Đang bị theo dõi sát sao.' },
  { min: 1, ic: '✅', t: 'Đạt Chuẩn', c: '#a7f3d0', tip: 'Làm việc ổn, giữ nhịp đều.' },
  { min: 4, ic: '🌟', t: 'Nhân Viên Xuất Sắc', c: '#93c5fd', tip: 'Sếp hay nhắc tên bạn trong họp.' },
  { min: 8, ic: '👑', t: 'Huyền Thoại Công Ty', c: '#f0abfc', tip: 'Kỷ lục chưa ai phá nổi.' }
];

/* need()/prog() đọc thẳng state engine + khóa phụ của module khác — chỉ ĐỌC. */
/* Giá trị missionsDone do từng module ghi (true/1) nên chỉ xét_truthy, đừng so
   === true —key 'wg_bsod' được win-graveyard ghi bằng 1. */
function kbDone(id) { return !!(typeof S !== 'undefined' && S.missionsDone && S.missionsDone[id]); }
function kbPetsAll() {
  try {
    const j = JSON.parse(localStorage.getItem('it_tu_linh_pets_v1') || '{}');
    const u = j.un || {};
    /* key đúng như TLP_PETS[].k trong companion-pets.js:44 (Thần Quy = spirit_turtle). */
    return !!u.phoenix && !!u.white_tiger && !!u.azure_dragon && !!u.spirit_turtle;
  } catch (e) { return false; }
}
const KB_BADGES = [
  { id: 'rescue', ic: '🛡️', t: 'Chiến Thần Cứu Cáp', d: 'Bot Trực Ca xử lý 5 sự cố khẩn cấp thay bạn.', coin: 300, xp: 150, pct: 5, need: st => st.resc >= 5, prog: st => st.resc + '/5 lần cứu' },
  { id: 'farmer', ic: '⛏️', t: 'Tỷ Phú Cày Cuốc', d: 'Tổng thu nhập tích lũy đạt 5.000 Coin.', coin: 200, xp: 100, pct: 3, need: st => st.earn >= 5000, prog: st => kbNum(st.earn) + '/5.000 Coin' },
  { id: 'realm', ic: '⚔️', t: 'Bậc Thầy Cảnh Giới', d: 'Vượt Lv.15 — Kim Đan Trung Kỳ.', coin: 250, xp: 120, pct: 4, need: () => (S.level || 0) >= 15, prog: () => 'Lv.' + (S.level || 1) + '/15' },
  { id: 'immortal', ic: '☯️', t: 'Đạo Tổ Tu Tiên', d: 'Vượt Lv.30 — bước vào Tiên Vực.', coin: 500, xp: 300, pct: 10, need: () => (S.level || 0) >= 30, prog: () => 'Lv.' + (S.level || 1) + '/30' },
  { id: 'malware', ic: '🦠', t: 'Thợ Săn Mã Độc', d: 'Hoàn thành cả hai trạm Chống Mã Độc + Tường Lửa.', coin: 220, xp: 120, pct: 4, need: () => kbDone('mgt_scam') && kbDone('mgt_ddos'), prog: () => (kbDone('mgt_scam') ? 1 : 0) + (kbDone('mgt_ddos') ? 1 : 0) + '/2 trạm' },
  { id: 'bsod', ic: '💙', t: 'Pháp Sư Hồi Sinh BSOD', d: 'Cứu sống một máy xanh trong Khu 8.', coin: 260, xp: 150, pct: 6, need: () => kbDone('wg_bsod'), prog: () => kbDone('wg_bsod') ? 'đã cứu 1/1' : 'chưa cứu máy nào' },
  { id: 'beast', ic: '🐉', t: 'Chúa Tể Tứ Linh', d: 'Sở hữu đủ Thanh Long · Bạch Hổ · Phượng Hoàng · Thần Quy.', coin: 400, xp: 200, pct: 8, need: kbPetsAll, prog: () => kbPetsAll() ? 'đủ 4/4 linh thú' : 'chưa đủ bộ tứ' },
  { id: 'model', ic: '🌟', t: 'Nhân Viên Gương Mẫu', d: 'Sưu đủ 7 huy hiệu kia mà chưa một lần bị chỉ trích.', coin: 150, xp: 80, pct: 3, need: st => kbUnl(st) >= 7 && kbBlameOpen(st) === 0, prog: st => kbUnl(st) + '/7 huy hiệu · ' + kbBlameOpen(st) + ' án phạt' }
];

/* xp/coin = mức ÁN PHẠT bảng KPI tự trừ; 'late'/'poor' đã được emergency-bot
   trừ nặng ngay tại chỗ (45% EXP) nên ở đây chỉ ghi án + bật debuff. */
const KB_BLAMES = [
  { id: 'late', ic: '⏰', t: 'Trễ Hạn Báo Động Của Sếp', d: 'Sự cố quá hạn không người xử lý.', xp: 0, coin: 0, note: 'Sếp trừ 45% EXP tại chỗ' },
  { id: 'poor', ic: '💸', t: 'Rỗng Túi Không Đủ Phí Cứu Hộ', d: 'Bot xin cứu nhưng Coin không đủ trả phí.', xp: 0, coin: 0, note: 'Sếp trừ 45% EXP tại chỗ' },
  { id: 'ddos', ic: '🎯', t: 'Bấm Nhầm Gói Tin Người Dùng', d: '3 lần bắn nhầm user thật trong ải DDoS.', xp: 25, coin: 0, note: '-25 EXP' },
  { id: 'jie', ic: '⚡', t: 'Tẩu Hỏa Nhập Ma Độ Kiếp', d: 'Một kiếp Độ Kiếp thất bại tan tành.', xp: 60, coin: 0, note: '-60 EXP' },
  { id: 'keygen', ic: '💿', t: 'Cài Nhầm Mã Độc Keygen', d: 'Xài keygen lậu, máy thành cục gạch.', xp: 60, coin: 50, note: '-60 EXP · -50 Coin' },
  { id: 'neglect', ic: '📞', t: 'Bỏ Bê Công Việc', d: 'Ticket helpdesk hết hạn ngay trước mặt.', xp: 40, coin: 0, note: '-40 EXP' }
];

function kbCountDone() {
  let n = 0;
  try { for (const k in (typeof S !== 'undefined' && S ? S.missionsDone : {})) if (S.missionsDone[k]) n++; } catch (e) { return 0; }
  return n;
}
const KB = { st: null, tab: 0, acc: 0, miss: 0, done: 0, dot: false, sig: '', down: null };

function kbNum(n) { return (n | 0).toLocaleString('vi-VN'); }
function kbDefault() { return { unl: {}, blame: [], hist: [], resc: 0, earn: 0, praise: 0, deb: 0, want: 0, seen: 0 }; }
function kbLoad() {
  try { return Object.assign(kbDefault(), JSON.parse(localStorage.getItem(KB_KEY) || '{}')); }
  catch (e) { return kbDefault(); }
}
function kbSave() { try { localStorage.setItem(KB_KEY, JSON.stringify(KB.st)); } catch (e) {} }
KB.st = kbLoad();
/* Nền nhiệm vụ đã hoàn lúc nạp = mốc so sánh. Không seeding thì kbTick() đầu
   tiên coi cả chục án cũ là "vừa xong" và xoá giúp một án phạt còn treo. */
KB.done = kbCountDone();

function kbUnl(st) { let n = 0; for (const b of KB_BADGES) if (st.unl && st.unl[b.id]) n++; return n; }
function kbBlameOpen(st) { return (st.blame || []).filter(b => !b.red).length; }
function kbScore() { return (KB.st.praise | 0) - kbBlameOpen(KB.st); }
function kbRankIdx() {
  const s = kbScore(); let i = 0;
  for (let k = 0; k < KB_RANKS.length; k++) if (s >= KB_RANKS[k].min) i = k;
  return i;
}
function kbDebuffOn() { return Date.now() < (KB.st.deb || 0); }
function kbPassive() {
  let p = 0;
  for (const b of KB_BADGES) if (KB.st.unl[b.id]) p += b.pct;
  return Math.min(KB_PASS_CAP, p);
}

/* ---------- 7 NGÀY: SỰ CỐ & TỐC ĐỘ PHẢN ỨNG ----------
   Chỉ bot/self cần GHI (không có chỗ nào khác giữ); án phạt và chuộc lỗi ĐẾM NGAY
   từ st.blame vì mỗi án đã mang sẵn mốc t/red — khỏi backfill, khỏi lệch đếm. */
const KB_HIST_DAYS = 7, KB_HIST_KEEP = 16;
const KB_DOW = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
function kbDayKey(ts) {
  const d = new Date(ts);
  return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
}
function kbBucket(day, create) {
  const h = Array.isArray(KB.st.hist) ? KB.st.hist : (KB.st.hist = []);
  for (let i = 0; i < h.length; i++) if (h[i] && h[i].day === day) return h[i];
  if (!create) return null;
  const e = { day: day, bot: 0, self: 0, ms: 0, msn: 0 };
  h.push(e);
  if (h.length > KB_HIST_KEEP) {
    h.sort(function (a, b) { return a.day < b.day ? -1 : 1; });
    h.splice(0, h.length - KB_HIST_KEEP);
  }
  return e;
}
/* emergency-bot.js gọi qua tên toàn cục (bên đó có typeof guard). */
function kbLogIn(kind, ms) {
  const e = kbBucket(kbDayKey(Date.now()), true);
  if (!e) return;
  if (kind === 'bot') e.bot++;
  else if (kind === 'self') {
    e.self++;
    if (ms > 0 && ms < 120000) { e.ms += Math.round(ms); e.msn++; }
  }
  kbSave();
}
function kpiLog(kind, ms) { try { kbLogIn(kind, ms); } catch (e) {} }
function kbSeries() {
  const out = [], t0 = new Date();
  t0.setHours(0, 0, 0, 0);
  const bl = KB.st.blame || [];
  const todayK = kbDayKey(Date.now());
  for (let i = KB_HIST_DAYS - 1; i >= 0; i--) {
    const d = new Date(t0.getTime() - i * 86400000);
    const k = kbDayKey(d.getTime());
    let bad = 0, red = 0;
    for (let j = 0; j < bl.length; j++) {
      const e = bl[j];
      if (!e || !e.t || kbDayKey(e.t) !== k) continue;
      if (e.red) red++; else bad++;
    }
    const h = kbBucket(k, false) || {};
    out.push({ k: k, dw: KB_DOW[d.getDay()], dm: d.getDate(), today: k === todayK,
      bot: h.bot | 0, self: h.self | 0, ms: h.ms | 0, msn: h.msn | 0, bad: bad, red: red });
  }
  return out;
}
function kbChart() {
  const s = kbSeries();
  let max = 1, sum = 0, n = 0, ev = 0, open = 0;
  for (let i = 0; i < s.length; i++) {
    const d = s[i];
    max = Math.max(max, d.bot + d.self + d.bad + d.red);
    sum += d.ms; n += d.msn;
    ev += d.bot + d.self + d.bad + d.red; open += d.bad;
  }
  const avg = n ? (sum / n / 1000) : 0;
  const seg = function (v, c) { return v > 0 ? '<i class="' + c + '" style="height:' + Math.max(9, Math.round(v / max * 100)) + '%"></i>' : ''; };
  const cols = s.map(function (d) {
    const tip = 'Thứ ' + d.dw + ' ' + d.dm + '/' + (parseInt(d.k.slice(5, 7), 10) || new Date().getMonth() + 1) +
      ' · 🤖 bot ' + d.bot + ' · 🧑 bạn ' + d.self + ' · 🧹 chuộc ' + d.red + ' · ⚠️ án ' + d.bad +
      (d.msn ? ' · phản ứng TB ' + (d.ms / d.msn / 1000).toFixed(1) + 's' : '');
    return '<div class="kb-col' + (d.today ? ' today' : '') + '" title="' + tip.replace(/"/g, '') + '">' +
      '<div class="kb-stack">' + seg(d.bot, 'b') + seg(d.self, 's') + seg(d.red, 'r') + seg(d.bad, 'a') + '</div>' +
      '<em>' + d.dm + '</em></div>';
  }).join('');
  const cap = ev === 0
    ? 'chưa có dữ liệu — biểu đồ đầy dần sau mỗi dải 🚨 trên Phố Ngoài'
    : '🚨 ' + ev + ' lượt · ⚠️ còn ' + open + ' án · ⚡ bạn phản ứng TB <b>' + (avg ? avg.toFixed(1) + 's' : 'chưa tự xử lần nào') + '</b>';
  return '<div class="kb-chart"><div class="kb-ch-t"><span>DIỄN BIẾN 7 NGÀY</span><span>' + cap + '</span></div>' +
    '<div class="kb-cols">' + cols + '</div>' +
    '<div class="kb-lgd">🤖 bot cứu &nbsp;·&nbsp; 🧑 bạn tự vào ải &nbsp;·&nbsp; 🧹 án đã chuộc &nbsp;·&nbsp; ⚠️ án còn treo</div></div>';
}

/* ---------- NHẬN THƯỞNG / GHI ÁN ---------- */
function kbReward(b) {
  KB.st.unl[b.id] = Date.now();
  KB.st.praise = (KB.st.praise | 0) + 1;
  KB.st.seen = 0; KB.dot = true; kbSave();
  if (typeof addCoin === 'function') addCoin(b.coin);
  if (typeof addXP === 'function') addXP(b.xp);
  if (typeof showBanner === 'function')
    showBanner('Khen thưởng', b.ic + ' ' + b.t, '+' + b.coin + ' Coin · +' + b.xp + ' EXP · bị động +' + b.pct + '% EXP/Coin', 'green');
  if (typeof showToast === 'function') showToast(b.ic + ' Mở khóa huy hiệu: ' + b.t);
  if (typeof chord === 'function') chord([659, 784, 988, 1319]);
}
/* id = key án phạt; nguồn = 'bot'|'ddos'|... chỉ để in log. */
function kbBlame(id) {
  const b = KB_BLAMES.filter(x => x.id === id)[0];
  if (!b) return;
  KB.st.blame.push({ k: b.id, t: Date.now(), red: 0 });
  if (KB.st.blame.length > 40) KB.st.blame.splice(0, KB.st.blame.length - 40);
  KB.st.deb = Date.now() + KB_DEBUFF_MS;
  KB.dot = true;
  if (b.xp > 0) { const xp = Math.max(0, S.xp | 0); S.xp = Math.max(0, xp - b.xp); }
  if (b.coin > 0) S.coin = Math.max(0, (S.coin | 0) - b.coin);
  if (typeof syncHUD === 'function') syncHUD();
  kbSave();
  if (typeof showBanner === 'function')
    showBanner('Chỉ trích', b.ic + ' ' + b.t, b.d + ' <b>' + (b.note || '') + '</b> · ⚠️ Bị Sếp Phê Bình 60s', 'red');
  if (typeof beep === 'function') { beep(220, 'sawtooth', .3, .06); setTimeout(() => beep(165, 'sawtooth', .34, .06), 170); }
}
/* emergency-bot.js gọi hai hàm này (khai báo top-level nên nhìn thấy từ xa). */
function kpiBlame(id) { kbBlame(id); }
function kpiPraise(kind) {
  if (kind === 'rescue') { KB.st.resc = (KB.st.resc | 0) + 1; KB.st.praise = (KB.st.praise | 0) + 1; kbSave(); }
}
function kbRedeem(entry, byCoin) {
  if (!entry || entry.red) return;
  if (byCoin) {
    if ((S.coin | 0) < KB_REDEEM_COIN) { if (typeof showToast === 'function') showToast('💸 Cần ' + KB_REDEEM_COIN + ' Coin để chuộc lỗi.'); return; }
    S.coin = Math.max(0, (S.coin | 0) - KB_REDEEM_COIN);
    if (typeof syncHUD === 'function') syncHUD();
    if (typeof sfxPlay === 'function') sfxPlay('coin');
  } else {
    KB.st.want = 0;
    if (typeof showToast === 'function') showToast('🛠️ Đã ghi: chuộc lỗi bằng nhiệm vụ kế tiếp.');
  }
  entry.red = Date.now();
  KB.st.praise = (KB.st.praise | 0) + 1;
  KB.st.deb = 0;
  kbSave(); kbRender();
  /* style.css chỉ định nghĩa #banner.green/.violet/.red (1263–1268) — không có
     'amber' nên dùng green cho thông báo chuộc lỗi. */
  if (typeof showBanner === 'function') showBanner('Chuộc lỗi thành công', '🧹 Sếp đã bỏ qua án phạt', 'Điểm KPI được cộng +1 Khen.', 'green');
}

/* ---------- CSS + DOM ---------- */
function kbCss() {
  if (document.getElementById('kb-style')) return;
  const s = document.createElement('style');
  s.id = 'kb-style';
  s.textContent = [
    /* Nút 🏅 vào RAY HUD CHUNG #hud-rail (xem emergency-bot.js: ebRail()) —
       một hàng duy nhất, mép phải thẳng mép phải dock, tự xuống dòng khi hết
       chỗ. Toạ độ tuyệt đối chỉ còn là phương án dự phòng lúc ray chưa tồn tại. */
    '#hud-rail{position:absolute;top:100px;right:128px;z-index:96;display:flex;',
    'flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:6px;max-width:380px;',
    'pointer-events:none}',
    '#hud-rail>*{pointer-events:auto;position:static!important}',
    '#kb-btn{position:absolute;top:120px;right:128px;z-index:96;width:34px;height:28px;border-radius:9px;',
    'border:1px solid rgba(252,211,77,.55);background:rgba(8,18,34,.86);color:#fde68a;font-size:15px;',
    'display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0;line-height:1;',
    'box-shadow:0 2px 10px rgba(0,0,0,.45)}',
    '#kb-btn::after{content:"";position:absolute;top:-3px;right:-3px;width:9px;height:9px;border-radius:50%;',
    'background:#ef4444;border:1.5px solid #1e293b;display:none}',
    '#kb-btn.dot::after{display:block}',
    '#kb-modal{display:none;flex-direction:column;position:absolute;top:50%;left:50%;',
    'transform:translate(-50%,-50%);width:92%;max-width:560px;z-index:127;overflow:hidden;',
    /* Tông Ngọc Bích – Xanh Thẫm, cùng bảng màu cultivation-rank.js / xianxia-shop.js
       / companion-pets.js. Viền 1.5px + bóng sâu thay cho viền vàng 2px chói. */
    'max-height:var(--shop-h,520px);box-sizing:border-box;background:linear-gradient(180deg,#071c20 0%,#0b262c 100%);',
    'border:1.5px solid rgba(16,185,129,.45);border-radius:16px;color:#e6f7f2;',
    'font:12.5px "Segoe UI",sans-serif;box-shadow:0 26px 68px rgba(1,10,14,.86),0 0 0 3px rgba(16,185,129,.1)}',
    '#kb-modal .m-head{background:rgba(13,42,48,.85);border-bottom:1.5px solid rgba(16,185,129,.35);',
    'color:#fbbf24;font-size:11.5px;letter-spacing:.4px;padding:9px 13px}',
    '#kb-modal .m-close{color:#7fd1b9}',
    '#kb-modal .m-close:hover{color:#fbbf24}',
    '.kb-top{flex-shrink:0;margin:6px 8px 0;padding:7px 10px 6px;border-radius:12px;',
    'background:rgba(13,42,48,.85);border:1px solid rgba(16,185,129,.18)}',
    '.kb-now{font-size:15px;font-weight:900;letter-spacing:.2px}',
    '.kb-sub{margin-top:2px;font-size:10px;font-weight:800;color:#8fb8b3}',
    '.kb-sub b{color:#34d399}',
    '.kb-bar{margin-top:6px;height:8px;border-radius:4px;background:rgba(5,20,24,.9);',
    'border:1px solid rgba(16,185,129,.22);overflow:hidden}',
    '.kb-fill{height:100%;background:linear-gradient(90deg,#10b981,#34d399)}',
    '.kb-chip{display:inline-block;margin-top:5px;margin-right:6px;padding:3px 8px;border-radius:9px;',
    'font-size:9.5px;font-weight:900;background:rgba(16,185,129,.1);border:1px solid rgba(52,211,153,.25);color:#a7f3d0}',
    '.kb-chip.bad{background:rgba(220,38,38,.2);border-color:rgba(248,113,113,.55);color:#fecaca}',
    '.kb-chip.good{background:rgba(16,185,129,.16);border-color:rgba(52,211,153,.5);color:#6ee7b7}',
    '.kb-tabs{display:flex;gap:6px;padding:6px 8px;flex-shrink:0}',
    /* Tab đang chọn: HUY HIỆU xanh ngọc, CHỈ TRÍCH đỏ — thay khối vàng #e2be5a
       chói gắt cũ (màu đó giờ chỉ dành cho chữ tiêu đề/nhãn thưởng). */
    '.kb-tab{flex:1;border:1.5px solid rgba(52,211,153,.25);background:rgba(15,46,52,.7);color:#8fd8bd;',
    'border-radius:10px;padding:5px 8px;font:900 11px "Segoe UI",sans-serif;cursor:pointer;font-family:inherit}',
    '.kb-tab.on{background:linear-gradient(135deg,#059669,#10b981);color:#f0fdf4;border-color:#34d399;',
    'box-shadow:0 4px 14px rgba(16,185,129,.26)}',
    '.kb-tab.on.bad{background:linear-gradient(135deg,#991b1b,#dc2626);color:#fff1f1;border-color:#fca5a5;',
    'box-shadow:0 4px 14px rgba(220,38,38,.28)}',
    /* Khuôn cuộn đã kiểm chứng ở .cr-list: #app scale nên cấm vh/vw, chỉ con
       của vỏ flex mới cuộn, pan-y + overscroll:contain để không kéo #app.
       VÀNG KIM 12px: TUYỆT ĐỐI không khai scrollbar-width/scrollbar-color — vừa
       khai là Chrome chuyển sang bộ vẽ chuẩn rồi BỎ HẾT mọi quy tắc
       ::-webkit-scrollbar* của phần tử đó (đo thật: webkit 12px -> rãnh 12,
       thêm scrollbar-color -> 15, thêm scrollbar-width:thin -> 10). */
    '.kb-list{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;',
    '-webkit-overflow-scrolling:touch;pointer-events:auto;padding:4px 10px 12px}',
    '.kb-list::-webkit-scrollbar{width:12px}',
    '.kb-list::-webkit-scrollbar-track{background:rgba(6,24,27,.85);border-radius:6px;border:1px solid rgba(212,175,55,.16)}',
    '.kb-list::-webkit-scrollbar-thumb{background:linear-gradient(180deg,#eab308,#ca8a04);border-radius:7px;border:2px solid #06181b;background-clip:padding-box;min-height:34px}',
    '.kb-list::-webkit-scrollbar-thumb:hover,.kb-list::-webkit-scrollbar-thumb:active{background:linear-gradient(180deg,#fbbf24,#d4af37)}',
    '.kb-list::-webkit-scrollbar-corner{background:transparent}',
    /* padding-right 12px (trái 8): Chrome vẽ thanh 12px CHIẾM CHỖ trong layout nên
       nhãn thưởng "+300 Coin · +150 EXP" không bị che, nhưng khoảng đệm này giữ cho
       chữ không dính sát mép rãnh vàng. */
    '.kb-row{display:flex;align-items:center;gap:8px;padding:6px 12px 6px 8px;margin-bottom:4px;',
    'border-radius:10px;box-sizing:border-box;border:1.5px solid rgba(16,185,129,.22);',
    'background:rgba(11,35,40,.9);user-select:none;-webkit-user-select:none}',
    '.kb-row.unl{border-color:#10b981;background:linear-gradient(90deg,rgba(16,185,129,.2),rgba(11,35,40,.9))}',
    '.kb-row.miss{border-color:rgba(248,113,113,.45);background:linear-gradient(90deg,rgba(127,29,29,.24),rgba(11,35,40,.92))}',
    '.kb-row.red{opacity:.55}',
    '.kb-ic{font-size:17px;width:22px;text-align:center;flex-shrink:0}',
    '.kb-info{flex:1;min-width:0}',
    '.kb-info b{display:block;font-size:10.5px;font-weight:900;color:#eafff8}',
    '.kb-info s{display:block;text-decoration:none;font-size:8.5px;font-weight:800;color:#8fb8b3;line-height:1.4}',
    '.kb-tag{font-size:8px;font-weight:900;color:#fbbf24;white-space:nowrap;flex-shrink:0;text-align:right}',
    '.kb-tag em{font-style:normal;display:block;color:#34d399}',
    '.kb-fix{border:1.5px solid rgba(52,211,153,.55);background:rgba(16,185,129,.2);color:#d9fff2;',
    'border-radius:8px;padding:4px 7px;font:900 9px "Segoe UI",sans-serif;cursor:pointer;font-family:inherit;flex-shrink:0}',
    '.kb-fix:hover{background:rgba(16,185,129,.36)}',
    '.kb-note{font-size:9px;font-weight:800;color:#7fd1b9;padding:2px 4px 8px;line-height:1.5}',
    '.kb-note b{color:#fbbf24}',
    /* Biểu đồ 7 ngày: cột flex đều nên co theo bề rộng modal, không cần vh/vw.
       Cột % cao theo #kb-chart .kb-stack (32px cố định) → không phình. */
    '.kb-chart{margin:6px 0 2px;padding:5px 7px 4px;border-radius:10px;background:rgba(5,20,24,.55);',
    'border:1px solid rgba(16,185,129,.18)}',
    '.kb-ch-t{display:flex;justify-content:space-between;gap:8px;align-items:baseline;font-size:8px;',
    'font-weight:900;color:#6f9a94;letter-spacing:.3px;line-height:1.35}',
    '.kb-ch-t b{color:#34d399}',
    '.kb-cols{display:flex;align-items:flex-end;gap:3px;margin-top:4px}',
    '.kb-col{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:2px}',
    '.kb-stack{display:flex;flex-direction:column-reverse;gap:1px;width:100%;height:32px;border-radius:3px;',
    'background:rgba(16,185,129,.08);overflow:hidden}',
    '.kb-stack i{display:block;width:100%;border-radius:2px}',
    '.kb-stack i.b{background:#22d3ee}.kb-stack i.s{background:#34d399}',
    '.kb-stack i.r{background:#0e7490}.kb-stack i.a{background:#f87171}',
    '.kb-col em{font-style:normal;font-size:7.5px;font-weight:900;color:#6f9a94}',
    '.kb-col.today em{color:#fbbf24}',
    '.kb-lgd{font-size:7.5px;font-weight:800;color:#6f9a94;margin-top:2px;text-align:center}',
    /* Nén màn ngang mobile (kb-compact = --shop-h < 430, tức viewport cao <= 524px:
       844x390 -> 320, 1024x468 -> 384). Bản cũ chỉ hạ cỡ chữ + padding nhẹ nên
       phần đỉnh (head + khối xếp hạng + 2 tab) ngốn ~160/320px, vùng cuộn còn
       ~148px = 4 dòng; ép thêm 1 dòng cho mô tả và chip để dư ra 5-6 huy hiệu. */
    '#kb-modal.kb-compact{max-width:520px}',
    '#kb-modal.kb-compact .m-head{padding:5px 10px;font-size:10.5px}',
    '#kb-modal.kb-compact .kb-top{margin:4px 6px 0;padding:5px 8px 4px;border-radius:9px}',
    '#kb-modal.kb-compact .kb-now{font-size:12.5px}',
    '#kb-modal.kb-compact .kb-sub{margin-top:1px;font-size:9px}',
    '#kb-modal.kb-compact .kb-bar{margin-top:4px;height:6px}',
    '#kb-modal.kb-compact .kb-chip{margin-top:3px;margin-right:4px;padding:2px 6px;font-size:8.5px}',
    '#kb-modal.kb-compact .kb-tabs{padding:4px 6px;gap:5px}',
    '#kb-modal.kb-compact .kb-tab{padding:3px 6px;font-size:9.5px;border-radius:8px}',
    '#kb-modal.kb-compact .kb-list{padding:3px 8px 8px}',
    '#kb-modal.kb-compact .kb-row{padding:3px 6px;margin-bottom:3px;gap:6px;border-radius:8px}',
    '#kb-modal.kb-compact .kb-ic{font-size:14px;width:18px}',
    '#kb-modal.kb-compact .kb-info b{font-size:9.5px}',
    '#kb-modal.kb-compact .kb-info s{font-size:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#kb-modal.kb-compact .kb-tag{font-size:7.5px}',
    '#kb-modal.kb-compact .kb-fix{padding:3px 6px;font-size:8.5px}',
    '#kb-modal.kb-compact .kb-note{font-size:8px;padding:1px 4px 5px;line-height:1.35;',
    'display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:1;overflow:hidden}',
    '#kb-modal.kb-compact .kb-chart{display:none}'
  ].join('');
  document.head.appendChild(s);
}
function kbModal() {
  let m = document.getElementById('kb-modal');
  if (m) return m;
  m = document.createElement('div');
  m.id = 'kb-modal'; m.className = 'modal';
  m.addEventListener('click', function (e) {
    const b = e.target && e.target.closest ? e.target.closest('[data-kb]') : null;
    /* Một điều khiển data-kb chỉ ăn khi pointerdown và click rơi TRÊN CÙNG NÓ.
       Kéo thanh cuộn rồi thả hờ lên nút/tab vì thế thành vô hiệu — đây là bản
       tương đương của quy tắc "backdrop" vì modal này không có nền tối riêng. */
    const down = KB.down; KB.down = null;
    if (!b || b !== down) return;
    const a = b.getAttribute('data-kb');
    if (a === 'close') kbClose();
    else if (a === 'tab') { KB.tab = +b.getAttribute('data-i'); kbRender(); }
    else if (a === 'coin') kbRedeem(KB.st.blame[+b.getAttribute('data-i')], true);
    else if (a === 'quest') { KB.st.want = 1; kbSave(); kbRender(); if (typeof showToast === 'function') showToast('🛠️ Sếp giao: hoàn thành 1 nhiệm vụ để chuộc lỗi.'); }
  });
  ['wheel', 'touchstart', 'touchmove', 'pointerdown'].forEach(function (t) {
    m.addEventListener(t, function (e) {
      if (e.target && e.target.closest && e.target.closest('.kb-list')) e.stopPropagation();
    }, { passive: true });
  });
  m.addEventListener('pointerdown', function (e) {
    /* Không dọn KB.down ở pointerup: thứ tự sự kiện là down → up → click, xoá
       ở up thì cú bấm thật cũng mất dấu. click bên trên tự dọn. */
    KB.down = (e.target && e.target.closest) ? e.target.closest('[data-kb]') : null;
  }, { passive: true });
  document.getElementById('app').appendChild(m);
  return m;
}
function kbRail() {
  /* emergency-bot.js nạp trước nên thường đã tạo ray + helper; giữ nhánh tự
     tạo để kpi-badges.js chạy độc lập được nếu thiếu file kia. */
  if (typeof ebRail === 'function') return ebRail();
  let r = document.getElementById('hud-rail');
  if (!r) {
    r = document.createElement('div');
    r.id = 'hud-rail';
    r.addEventListener('pointerdown', ev => ev.stopPropagation());
    document.getElementById('app').appendChild(r);
  }
  return r;
}
function kbHudBtn() {
  const b = kbEl('kb-btn', 'button');
  b.type = 'button';
  if (!b.onclick) b.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); kbOpen(); };
  b.textContent = '🏅';
  b.title = 'Đánh Giá KPI — Huy Hiệu Khen Thưởng & Chỉ Trích';
  const r = kbRail();
  if (b.parentNode !== r) r.appendChild(b);
  return b;
}
function kbEl(id, tag) {
  let e = document.getElementById(id);
  if (e) return e;
  e = document.createElement(tag || 'div');
  e.id = id;
  e.addEventListener('pointerdown', ev => ev.stopPropagation());
  document.getElementById('app').appendChild(e);
  return e;
}
function kbHudPaint() {
  const b = document.getElementById('kb-btn');
  if (!b) return;
  /* Ray ẩn theo #dock-tr (Khu 5 Zen + Khu 6/7/8 dọn HUD) — xem ebPaintBtn(). */
  const dock = document.getElementById('dock-tr');
  const r = document.getElementById('hud-rail');
  if (r) r.style.display = (!dock || getComputedStyle(dock).display === 'none') ? 'none' : 'flex';
  b.classList.toggle('dot', !!KB.dot || kbDebuffOn());
}
function kbOpen() {
  kbCss();
  KB.dot = false; KB.st.seen = kbUnl(KB.st); kbSave();
  const m = kbModal();
  /* PHẢI bật display:flex TRƯỚC khi render: kbRender() có cổng kbShown() (đọc
     style.display) để không vẽ lại vô ích mỗi 0.5s — mở sau thì bảng ra trắng. */
  m.style.display = 'flex';
  m.innerHTML = '';
  KB.sig = ''; KB.down = null;    // vỏ mới trống trơn → lần vẽ đầu tiên chắc chắn chạy
  kbRender();
  if (typeof beep === 'function') beep(780, 'triangle', .1, .035);
}
function kbClose() {
  const m = document.getElementById('kb-modal');
  if (m) m.style.display = 'none';
  if (typeof releaseFocus === 'function') { try { releaseFocus(); } catch (e) {} }
}
function kbShown() { const m = document.getElementById('kb-modal'); return !!(m && m.style.display === 'flex'); }

function kbBadgeRow(b) {
  const got = !!KB.st.unl[b.id], st = KB.st;
  const tag = got
    ? '<span class="kb-tag">🏆 ĐÃ NHẬN<em>+' + b.pct + '% EXP/Coin</em></span>'
    : '<span class="kb-tag">🔒 ' + b.prog(st) + '<em>+' + b.coin + ' Coin · +' + b.xp + ' EXP</em></span>';
  return '<div class="kb-row ' + (got ? 'unl' : '') + '"><span class="kb-ic">' + b.ic + '</span>' +
    '<span class="kb-info"><b>' + b.t + '</b><s>' + b.d + '</s></span>' + tag + '</div>';
}
function kbBlameRow(e, i) {
  const b = KB_BLAMES.filter(x => x.id === e.k)[0] || { ic: '⚠️', t: e.k, d: '', note: '' };
  const d = new Date(e.t);
  const hh = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  const right = e.red
    ? '<span class="kb-tag">🧹 ĐÃ CHUỘC<em>' + hh + '</em></span>'
    : '<button class="kb-fix" data-kb="coin" data-i="' + i + '">🪙 ' + KB_REDEEM_COIN + '</button>' +
      '<button class="kb-fix" data-kb="quest" data-i="' + i + '">🛠️ 1 nhiệm vụ</button>';
  return '<div class="kb-row miss ' + (e.red ? 'red' : '') + '"><span class="kb-ic">' + b.ic + '</span>' +
    '<span class="kb-info"><b>' + b.t + '</b><s>' + b.d + ' · ' + (b.note || '') + ' · lúc ' + hh + '</s></span>' + right + '</div>';
}
/* Chữ ký mọi thứ bảng Thật sự in ra. ĐỔI → phải vẽ lại; KHÔNG đổi → bỏ qua, nhờ
   vậy nhịp 0.5s của kbTick không còn xoá .kb-list (và scrollTop) mỗi nhịp.
   Cố ý KHÔNG cho S.coin/S.xp vào: bảng không in hai số đó, mà chúng đổi liên tục
   thì chữ ký sẽ mất tác dụng. S.level thì CÓ — huy hiệu "Vượt cảnh giới" tiến
   theo cấp. Con đếm giây của debuff cũng đứng ngoài signature: nó nhích mỗi giây
   mà chỉ là một dòng chữ, kbLiveChip sửa tại chỗ. */
function kbSig() {
  const st = KB.st, bl = st.blame || [];
  let red = 0;
  for (let i = 0; i < bl.length; i++) if (bl[i] && bl[i].red) red++;
  const last = bl.length ? (bl[bl.length - 1].t | 0) : 0;
  const tb = kbBucket(kbDayKey(Date.now()), false) || {};
  const s = (typeof S !== 'undefined' && S) ? S : {};
  return [KB.tab, kbUnl(st), st.praise | 0, st.resc | 0, st.want ? 1 : 0,
    bl.length, red, last, kbDebuffOn() ? 1 : 0, (s.level | 0), (st.earn | 0),
    (tb.bot | 0) + '/' + (tb.self | 0) + '/' + (tb.msn | 0), (st.hist || []).length].join('~');
}
function kbRender(force) {
  if (!kbShown()) return;
  const m = kbModal(), st = KB.st;
  const sig = kbSig();
  if (sig === KB.sig && !force) { kbLiveChip(); return; }
  KB.sig = sig;
  /* Vẽ lại = innerHTML mới hoàn toàn → node .kb-list cũ bị vứt, scrollTop về 0.
     Bắt lại TRƯỚC khi ghi, trả lại NGAY sau khi ghi (đọc/ghi scrollTop là layout
     đồng bộ nên không cần chờ khung hình kế). */
  const oldList = m.querySelector('.kb-list');
  const savedScroll = oldList ? oldList.scrollTop : 0;
  const r = KB_RANKS[kbRankIdx()], open = kbBlameOpen(st);
  const pct = Math.max(4, Math.min(100, Math.round((kbScore() + 3) / (KB_RANKS.length * 4) * 100)));
  const left = Math.max(0, Math.ceil(((st.deb || 0) - Date.now()) / 1000));
  const bl = (st.blame || []).slice().reverse().slice(0, 20);
  let list = '';
  if (KB.tab === 0) {
    list = '<div class="kb-note">💡 Huy hiệu TỰ mở khóa khi đạt điều kiện — không cần bấm nhận. Bonus bị động cộng thẳng vào mọi khoản EXP/Coin (tổng tối đa +' + KB_PASS_CAP + '%).</div>' +
      KB_BADGES.map(kbBadgeRow).join('');
  } else {
    list = '<div class="kb-note">⚖️ Mỗi án phạt trừ thẳng EXP/Coin và bật <b>⚠️ Bị Sếp Phê Bình</b> (-10% thưởng 60 giây). Chuộc lỗi bằng ' + KB_REDEEM_COIN + ' Coin HOẶC hoàn thành 1 nhiệm vụ để cộng +1 Khen.</div>' +
      (bl.length ? bl.map((e, i) => kbBlameRow(e, (st.blame.length - 1 - i))).join('')
        : '<div class="kb-row unl"><span class="kb-ic">🍀</span><span class="kb-info"><b>Chưa có án phạt nào</b><s>Giữ tinh thần trách nhiệm như vậy là đạt.</s></span></div>');
    if (st.want) list += '<div class="kb-note">🛠️ Sếp đang chờ bạn hoàn thành 1 nhiệm vụ để xoá án gần nhất.</div>';
  }
  m.innerHTML =
    '<div class="m-head"><span>🏅 ĐÁNH GIÁ KPI — KHEN THƯỞNG & CHỈ TRÍCH</span>' +
    '<span class="m-close" data-kb="close">✕</span></div>' +
    '<div class="kb-top"><div class="kb-now" style="color:' + r.c + '">' + r.ic + ' ' + r.t + '</div>' +
    '<div class="kb-sub">' + r.tip + ' · Điểm KPI <b>' + kbScore() + '</b> (' + (st.praise | 0) + ' khen − ' + open + ' trích)</div>' +
    '<div class="kb-bar"><div class="kb-fill" style="width:' + pct + '%"></div></div>' +
    '<div><span class="kb-chip good">🏆 ' + kbUnl(st) + '/' + KB_BADGES.length + ' huy hiệu</span>' +
    '<span class="kb-chip good">✨ Bị động +' + kbPassive() + '% EXP/Coin</span>' +
    '<span class="kb-chip good">🤖 Bot cứu ' + (st.resc | 0) + '</span>' +
    (left > 0 ? '<span class="kb-chip bad deb">⚠️ Bị Sếp Phê Bình ' + left + 's (-10%)</span>' : '') +
    '</div>' + kbChart() + '</div>' +
    '<div class="kb-tabs"><button class="kb-tab ' + (KB.tab === 0 ? 'on' : '') + '" data-kb="tab" data-i="0">🏆 HUY HIỆU (' + kbUnl(st) + '/' + KB_BADGES.length + ')</button>' +
    '<button class="kb-tab ' + (KB.tab === 1 ? 'on bad' : '') + '" data-kb="tab" data-i="1">⚠️ CHỈ TRÍCH (' + open + ')</button></div>' +
    '<div class="kb-list">' + list + '</div>';
  const listEl = m.querySelector('.kb-list');
  if (listEl) listEl.scrollTop = savedScroll;
  const app = document.getElementById('app');
  const shopH = app ? (parseFloat(getComputedStyle(app).getPropertyValue('--shop-h')) || 520) : 520;
  m.classList.toggle('kb-compact', shopH < 430);
}
/* Chỉ mỗi con số giây trên chip phê bình — tránh cả bảng redraw 1 lần/giây. */
function kbLiveChip() {
  const m = document.getElementById('kb-modal');
  if (!m) return;
  const chip = m.querySelector('.kb-chip.deb');
  if (!chip) return;
  const left = Math.max(0, Math.ceil(((KB.st.deb || 0) - Date.now()) / 1000));
  const txt = '⚠️ Bị Sếp Phê Bình ' + left + 's (-10%)';
  if (chip.textContent !== txt) chip.textContent = txt;
}

/* ---------- NHỊP: mở huy hiệu, dò án phạt, vẽ lại bảng ---------- */
function kbCheckBadges() {
  for (const b of KB_BADGES) {
    if (KB.st.unl[b.id]) continue;
    let ok = false;
    try { ok = !!b.need(KB.st); } catch (e) { ok = false; }
    if (ok) { kbReward(b); return; }        // mỗi nhịp một huy hiệu, tránh dồn banner
  }
}
function kbCheckMission() {
  const n = kbCountDone();
  const d = n - KB.done; KB.done = n;
  return d > 0 ? d : 0;
}
function kbWatchDdos() {
  try {
    const mg = window.mgtDbg && window.mgtDbg.mg ? window.mgtDbg.mg() : null;
    if (!mg || !mg.g || !mg.s || mg.s.g !== 'ddos') return;
    const miss = mg.g.miss | 0;
    /* mg.g.miss reset về 0 mỗi lần vào ải mới → lấy min để không cộng dồn xuyên ải. */
    KB.miss = miss;
    if (KB.miss >= 3) { KB.miss = 0; kbBlame('ddos'); }
  } catch (e) { KB.miss = 0; }
}
function kbTick() {
  const now = performance.now();
  const dt = Math.min(200, now - (KB.last || now));
  KB.last = now;
  KB.acc += dt;
  if (KB.acc < 500) { if (kbShown()) kbPaintLive(); return; }
  KB.acc = 0;
  if (kbCheckMission() > 0 && KB.st.want) { KB.st.want = 0; kbRedeem(KB.st.blame.filter(b => !b.red).pop(), false); }
  kbCheckBadges();
  kbWatchDdos();
  if (kbShown()) kbRender();
  kbHudPaint();
}
/* Nhịp nhanh (<500ms) lúc bảng mở: chỉ cập nhật con số giây trên chip phê bình.
   Hết hạn debuff thì kbRender() mới vẽ lại ĐÚNG 1 lần để gỡ chip (signature đã
   đổi vì kbDebuffOn() lật 1→0). */
function kbPaintLive() {
  const m = document.getElementById('kb-modal');
  if (!m) return;
  if (!kbDebuffOn()) { if (m.querySelector('.kb-chip.deb')) kbRender(); return; }
  kbLiveChip();
}

/* ---------- BỌC HÀM (ADD-ONLY) ---------- */
if (typeof mgFrame === 'function' && !window.__kbHook) {
  window.__kbHook = 1;
  const _kbOldMgFrame = mgFrame;
  mgFrame = function () { try { kbTick(); } catch (e) {} return _kbOldMgFrame.apply(this, arguments); };
}
if (typeof render === 'function' && !window.__kbRenderHook) {
  window.__kbRenderHook = 1;
  const _kbOldRender = render;
  render = function () {
    _kbOldRender.apply(this, arguments);
    try { kbCss(); kbHudBtn(); kbHudPaint(); } catch (e) {}
  };
}
/* Thưởng bị động huy hiệu + án phạt phê bình, nhân trên số ĐỀ NGHỊ cộng. */
const _kbOldAddXP = addXP;
addXP = function (n) {
  if (typeof n === 'number' && n > 0) n = Math.round(n * (1 + kbPassive() / 100) * (kbDebuffOn() ? KB_DEBUFF_MUL : 1));
  return _kbOldAddXP(n);
};
const _kbOldAddCoin = addCoin;
addCoin = function (n) {
  if (typeof n === 'number' && n > 0) {
    KB.st.earn = (KB.st.earn | 0) + n;
    n = Math.round(n * (1 + kbPassive() / 100) * (kbDebuffOn() ? KB_DEBUFF_MUL : 1));
  }
  return _kbOldAddCoin(n);
};
/* Ba hàm thua cuộc của 3 module khác — khai báo `function` top-level nên bọc
   được mà không cần sửa file của họ. Cờ window.__kbLoseHook chống bọc trùng. */
if (!window.__kbLoseHook) {
  window.__kbLoseHook = 1;
  if (typeof xxMgLose === 'function') {
    const _old = xxMgLose;
    xxMgLose = function () { try { kbBlame('jie'); } catch (e) {} return _old.apply(this, arguments); };
  }
  if (typeof wgMgLose === 'function') {
    const _old = wgMgLose;
    wgMgLose = function (st) {
      try { if (st && st.id === 'wg_keygen') kbBlame('keygen'); } catch (e) {}
      return _old.apply(this, arguments);
    };
  }
  if (typeof hdLose === 'function') {
    const _old = hdLose;
    hdLose = function () { try { kbBlame('neglect'); } catch (e) {} return _old.apply(this, arguments); };
  }
}
if (typeof confirmResetGame === 'function' && !window.__kbResetHook) {
  window.__kbResetHook = 1;
  const _kbOldReset = confirmResetGame;
  confirmResetGame = function () {
    const r = _kbOldReset.apply(this, arguments);
    try { localStorage.removeItem(KB_KEY); } catch (e) {}
    return r;
  };
}

/* ---------- MẶT NẠ DEVTOOLS ---------- */
window.KPI_BADGES = {
  st: KB, badges: KB_BADGES, blames: KB_BLAMES, ranks: KB_RANKS,
  score: kbScore, rank: kbRankIdx, passive: kbPassive, debuff: kbDebuffOn,
  blame: kbBlame, praise: kpiPraise, redeem: kbRedeem, reward: kbReward,
  open: kbOpen, close: kbClose, render: kbRender, tick: kbTick,
  log: kpiLog, series: kbSeries, chart: kbChart
};
