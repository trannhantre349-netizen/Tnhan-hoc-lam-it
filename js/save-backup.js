/* ============================================================
   v1.139 (V73) — js/save-backup.js : SAO LƯU TOÀN BỘ TIẾN TRÌNH
   Ba nút mới trong #settings-menu:
     💾 Sao lưu tất cả  → tải về network-city-save-YYYY-MM-DD_HHMM.json
     📥 Khôi phục tất cả→ chọn file .json, xác nhận, ghi đè rồi nạp lại trang
     ♻️ Bản tự lưu      → khôi phục bản sao máy GIỮ HỘ trước khi đè (×2)

   Khác gì cặp 📤/📥 sẵn có trong Túi Đồ (index.html:196, game.js:906)?
   Cặp đó chỉ xuất saveData() = MỖI key network_city_it_support_rpg_v1. Trong khi
   tiến trình thật còn nằm ở các key RIÊNG của module ăn theo:
     it_kpi_badges_v1 (huy hiệu + án phạt) · it_emergency_bot_v1 (bot + số lần cứu)
     it_tu_linh_pets_v1 (4 linh thú) · it_xianxia_shop_v1 (vật phẩm Tu Tiên)
     it_cultivation_title[.show] (danh hiệu + hiện/ẩn) · network_city_it_prayers
     (sổ nguyện ước) · network_city_it_xianxia[.b] (kiếp/điểm tu) · .wx (thời tiết)
   Xuất mỗi SAVE_KEY = sang máy mới mất trắng huy hiệu, pet, vật phẩm. Key phụ nằm
   riêng là BẮT BUỘC (game.js:843 saveData liệt kê thủ công field và engine.js:126
   syncHUD gọi saveGame NGAY khi game.js còn đang parse, trước lúc add-on kịp bọc —
   nên mọi key giồi vào save chính đều bị xoá ở lần ghi đầu tiên), vì vậy bản sao
   lưu phải quét CẢ localStorage chứ không gõ tên từng key.

   Module ĐỘC LẬP, ADD-ONLY: THÊM DOM + bọc render / mgFrame / confirmResetGame.
   Không sửa engine.js / game.js / ui.js.
   ============================================================ */

const SB_APP = 'network-city-it-save';
const SB_VER = 1;
const SB_MAIN_KEY = 'network_city_it_support_rpg_v1';
const SB_AUTO_KEY = 'it_save_autoslot';   // mảng bản sao, bản MỚI NHẤT ở đầu
const SB_MAX = 2;                         // giữ 2 bản: đủ lùi 2 lần, không phình hạn mức
const SB_AUTOSAVE_MS = 60000;             // vòng đồng hồ tự save
const SB_POLL_MS = 1500;                  // tần suất đọc lại ô tự lưu lúc menu mở

const SB = { built: false, open: false, scanAt: 0, slots: [], busy: false, resetPending: false, timer: 0, sacc: 0 };

/* ---------- 1. BỘ NHỚ ---------- */
function sbKeys() {
  const o = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || k === SB_AUTO_KEY) continue;      // bản tự lưu không tự chứa chính nó
      const v = localStorage.getItem(k);
      if (typeof v === 'string') o[k] = v;
    }
  } catch (e) {}
  return o;
}
function sbBytes(o) {
  let n = 0;
  try { for (const k in o) n += k.length + ((o[k] || '') + '').length; } catch (e) {}
  return n;
}
function sbPayload(keys) {
  return { app: SB_APP, ver: SB_VER, at: new Date().toISOString(), keys: keys || sbKeys() };
}
function sbSort(list) {
  return list.sort(function (a, b) {
    return String((b && b.at) || '').localeCompare(String((a && a.at) || ''));
  });
}
/* Nhận cả file cũ một bản (object trần) lẫn mảng nhiều bản. */
function sbSlots() {
  let raw = null;
  try { raw = localStorage.getItem(SB_AUTO_KEY); } catch (e) { return []; }
  if (!raw) return [];
  let p = null;
  try { p = JSON.parse(raw); } catch (e) { return []; }
  if (!p) return [];
  const list = (Array.isArray(p) ? p : [p]).filter(function (x) {
    return x && x.app === SB_APP && x.keys && typeof x.keys === 'object';
  });
  return sbSort(list).slice(0, SB_MAX);
}
function sbSetSlots(list) {
  try {
    localStorage.setItem(SB_AUTO_KEY, JSON.stringify(sbSort(list).slice(0, SB_MAX)));
    return true;
  } catch (e) {
    if (typeof showToast === 'function') showToast('⚠️ Bộ nhớ trình duyệt đầy — không ghi được bản tự lưu.');
    return false;
  }
}
function sbPushSlot() {
  const list = sbSlots();
  list.unshift(sbPayload(sbKeys()));
  return sbSetSlots(list);
}
/* ---------- 2. NHÃN / TÓM TẮT ---------- */
function sbZ(n) { return ('0' + n).slice(-2); }
function sbStamp() {
  const d = new Date();
  return d.getFullYear() + '-' + sbZ(d.getMonth() + 1) + '-' + sbZ(d.getDate()) + '_' + sbZ(d.getHours()) + sbZ(d.getMinutes());
}
function sbLabel(iso) {
  const d = new Date(iso);
  if (!iso || isNaN(d.getTime())) return '?/?';
  return sbZ(d.getDate()) + '/' + sbZ(d.getMonth() + 1) + ' ' + sbZ(d.getHours()) + ':' + sbZ(d.getMinutes());
}
function sbKb(o) { return Math.round(sbBytes(o) / 1024); }
/* Đọc thẳng JSON của save chính: S có thể chưa kịp sync, key thì luôn đúng. */
function sbSummary(keys) {
  let lv = '?', coin = '?', done = 0, name = '';
  try {
    const s = JSON.parse(keys[SB_MAIN_KEY] || '{}');
    lv = s.level | 0; coin = s.coin | 0; name = s.name || '';
    for (const k in (s.missionsDone || {})) if (s.missionsDone[k]) done++;
  } catch (e) {}
  let n = 0; for (const k in keys) n++;
  return 'Cấp ' + lv + ' · ' + coin + ' Coin · ' + done + ' nhiệm vụ · ' + n + ' key · ' + sbKb(keys) + ' KB' +
    (name ? ' · ' + name : '');
}
/* Đếm thêm các key ăn theo để người chơi thấy rõ bản này "đầy" hơn 📤 cũ. */
function sbExtras(keys) {
  const a = [];
  if (keys['it_kpi_badges_v1']) a.push('🏅');
  if (keys['it_emergency_bot_v1']) a.push('🤖');
  if (keys['it_tu_linh_pets_v1']) a.push('🐾');
  if (keys['it_xianxia_shop_v1']) a.push('🧪');
  if (keys['network_city_it_prayers']) a.push('🙏');
  return a.length ? ' + ' + a.join('') : '';
}

/* ---------- 3. XUẤT ---------- */
function sbExport() {
  if (SB.busy) return;
  try { if (typeof saveGame === 'function') saveGame(); } catch (e) {}
  const keys = sbKeys();
  if (!keys[SB_MAIN_KEY]) { if (typeof showToast === 'function') showToast('⚠️ Chưa có tiến trình nào để xuất.'); return; }
  const txt = JSON.stringify(sbPayload(keys), null, 1);
  try {
    const url = URL.createObjectURL(new Blob([txt], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'network-city-save-' + sbStamp() + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 5000);
  } catch (e) {
    if (typeof showToast === 'function') showToast('❌ Trình duyệt chặn tải file về.');
    return;
  }
  if (typeof showToast === 'function') showToast('💾 ' + sbSummary(keys) + sbExtras(keys));
  if (typeof chord === 'function') { try { chord([560, 700]); } catch (e) {} }
}

/* ---------- 4. NHẬP ---------- */
function sbFileEl() {
  let i = document.getElementById('sb-file');
  if (i) return i;
  i = document.createElement('input');
  i.type = 'file';
  i.id = 'sb-file';
  i.accept = '.json,application/json';
  i.style.display = 'none';
  i.addEventListener('change', function () {
    const f = i.files && i.files[0];
    if (f) sbReadFile(f);
    i.value = '';
  });
  document.body.appendChild(i);
  return i;
}
function sbPick() {
  if (SB.busy) return;
  try { sbFileEl().click(); } catch (e) { if (typeof showToast === 'function') showToast('❌ Không mở được hộp chọn file.'); }
}
function sbReadFile(f) {
  if (f.size > 4000000) {
    if (typeof showToast === 'function') showToast('⚠️ File to bất thường (' + Math.round(f.size / 1048576) + ' MB) — bản sao lưu chỉ vài trăm KB.');
    return;
  }
  const r = new FileReader();
  r.onload = function () { sbReview(String(r.result || '')); };
  r.onerror = function () { if (typeof showToast === 'function') showToast('❌ Đọc file thất bại.'); };
  try { r.readAsText(f); } catch (e) { if (typeof showToast === 'function') showToast('❌ Không đọc được file này.'); }
}
function sbParse(txt) {
  let p = null;
  try { p = JSON.parse(txt); } catch (e) { return null; }
  if (!p || typeof p !== 'object') return null;
  /* File 📤 Xuất File Save cũ (game.js:906) là saveData() TRẦN, không có vỏ
     app/keys → nhận luôn cho đỡ khó hiểu, chỉ khác là nó không mang key phụ. */
  if (p.app === SB_APP && p.keys && typeof p.keys === 'object') return p.keys;
  if (typeof p.coin === 'number' || p.missionsDone) {
    const k = {};
    k[SB_MAIN_KEY] = JSON.stringify(p);
    return k;
  }
  return null;
}
function sbReview(txt) {
  const keys = sbParse(txt);
  if (!keys) { if (typeof showToast === 'function') showToast('❌ Không nhận ra file lưu của Network City.'); return; }
  if (!keys[SB_MAIN_KEY]) { if (typeof showToast === 'function') showToast('❌ File không chứa tiến trình chính.'); return; }
  if (sbAsk(keys, 'NHẬP FILE LƯU')) sbApply(keys, '📥 Đã khôi phục toàn bộ tiến trình');
}
function sbPickSlot(i) {
  const sl = SB.slots[i];
  if (!sl || SB.busy) return;
  if (sbAsk(sl.keys, 'KHÔI PHỤC BẢN TỰ LƯU #' + (i + 1) + ' · ' + sbLabel(sl.at))) {
    sbApply(sl.keys, '♻️ Đã khôi phục bản tự lưu ' + sbLabel(sl.at));
  }
}
function sbAsk(keys, title) {
  const cur = sbKeys();
  const ok = confirm('⚠️ ' + title + '?\n\nSẼ NẠP:\n' + sbSummary(keys) + sbExtras(keys) +
    '\n\nBỊ GHI ĐÈ:\n' + sbSummary(cur) + sbExtras(cur) +
    '\n\nTrang nạp lại ngay sau đó. Bản hiện tại được máy giữ lại làm Bản tự lưu #' + SB_MAX +
    ' nên vẫn đòi lại được bằng ♻️ — muốn có bản sao nằm NGOÀI máy thì HỦY và bấm 💾 trước.' +
    '\n\nTiến hành?');
  return !!ok;
}
function sbApply(keys, doneMsg) {
  if (SB.busy) return;
  SB.busy = true;
  sbPushSlot();                                  // lối lùi duy nhất nếu nhập nhầm file
  let n = 0;
  for (const k in keys) {
    if (!Object.prototype.hasOwnProperty.call(keys, k) || k === SB_AUTO_KEY) continue;
    try { localStorage.setItem(k, String(keys[k])); n++; } catch (e) {}
  }
  /* Chặn mọi cú ghi trễ. game.js:959 đăng ký saveGame bằng bản tham chiếu GỐC,
     còn tên saveGame lúc này đã là wrapper của camera-zoom.js:536 + weather-noel.js:2116
     → removeEventListener không gỡ được gì. Chỉ bịt tầng setItem mới chắc. */
  SB.dead = true;
  try { localStorage.setItem = function () {}; localStorage.removeItem = function () {}; } catch (e) {}
  if (typeof showToast === 'function') showToast(doneMsg + ' · ' + n + ' key');
  setTimeout(function () { location.reload(); }, 300);
}

/* ---------- 5. "CHƠI LẠI TỪ ĐẦU" THỰC SỰ XOÁ ĐƯỢC SAVE ----------
   Lỗi sẵn có: confirmResetGame (game.js:6300) removeItem(SAVE_KEY) rồi reload,
   nhưng unload listener đăng ký bằng THAM CHIẾU GỐC ở game.js:959 vẫn còn bám
   (lệnh gỡ ở :6304 trao nhầm wrapper nên không khớp) → nó ghi ngược S đang chơi
   vào lại SAVE_KEY ngay trước lúc rời trang, tức reset chỉ trông như đã chạy.
   Listener của mình đăng ký CUỐI nên chạy SAU hết thảy: thấy cờ resetPending
   thì xoá lại lần cuối. Không sửa một dòng nào của game.js. */
window.addEventListener('beforeunload', function () {
  if (!SB.resetPending || SB.dead) return;
  try {
    localStorage.removeItem(SB_MAIN_KEY);
    localStorage.removeItem(SB_MAIN_KEY + '.wx');
  } catch (e) {}
});

/* ---------- 6. NÚT TRONG MENU CÀI ĐẶT ---------- */
function sbCss() {
  if (document.getElementById('sb-style')) return;
  const s = document.createElement('style');
  s.id = 'sb-style';
  /* Menu neo right:128px (mép phải 832 = mép phải dock) và #app CẮT tràn
     overflow:hidden: 9 hàng + chú giải chạm đáy 597/600, thêm chữ là mất nút
     "Chơi lại từ đầu". Nên giới hạn chiều cao + cho chính menu cuộn theo khuôn
     .kb-list (pan-y + overscroll:contain để cú kéo không giật camera). */
  s.textContent = [
    '#settings-menu{max-height:calc(100% - 72px);overflow-y:auto;overscroll-behavior:contain;',
    'touch-action:pan-y;-webkit-overflow-scrolling:touch;scrollbar-width:thin}',
    '#settings-menu button.sb-off{opacity:.5}',
    '#settings-menu button.sb-date{font-size:9.5px}',
    '#settings-menu button.sb-date b{color:#1d6fa5}',
    '#sb-note{font-size:8.5px;font-weight:800;color:#4a6a86;line-height:1.35;padding:0 3px;max-width:184px}'
  ].join('');
  document.head.appendChild(s);
}
function sbBtn(id, label, fn) {
  let b = document.getElementById(id);
  if (b) return b;
  b = document.createElement('button');
  b.id = id;
  b.type = 'button';
  b.innerHTML = label;
  b.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
  b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); fn(); });
  return b;
}
function sbBuild() {
  const m = document.getElementById('settings-menu');
  if (!m) return;
  if (SB.built) return;
  const danger = m.querySelector('button.danger');
  /* Chèn NGAY TRÊN nút đỏ: sao lưu phải là thứ thấy trước khi phá. */
  m.insertBefore(sbBtn('sb-export', '💾 Sao lưu tất cả', sbExport), danger);
  m.insertBefore(sbBtn('sb-import', '📥 Khôi phục tất cả', sbPick), danger);
  m.insertBefore(sbBtn('sb-slot', '♻️ Bản tự lưu', function () { sbSlotMenu(); }), danger);
  m.insertBefore(sbEl('sb-note'), danger);
  SB.built = true;
  SB.scanAt = 0;
  sbScan(true);
}
function sbEl(id) {
  let e = document.getElementById(id);
  if (e) return e;
  e = document.createElement('div');
  e.id = id;
  return e;
}
/* Hai bản thì đổi lượt bấm: OK = bản mới nhất, HỦY = bản cũ hơn. */
function sbSlotMenu() {
  if (!SB.slots.length) { if (typeof showToast === 'function') showToast('ℹ️ Chưa có bản tự lưu nào.'); return; }
  if (SB.slots.length < 2) { sbPickSlot(0); return; }
  const q = confirm('♻️ BẢN TỰ LƯU\n\n#1 (mới nhất) · ' + sbLabel(SB.slots[0].at) + '\n' + sbSummary(SB.slots[0].keys) +
    '\n\n#2 · ' + sbLabel(SB.slots[1].at) + '\n' + sbSummary(SB.slots[1].keys) +
    '\n\nBấm OK để khôi phục #1, HỦY để khôi phục #2.');
  if (q) sbPickSlot(0); else sbPickSlot(1);
}
function sbScan(force) {
  const now = Date.now();
  if (!force && now - SB.scanAt < SB_POLL_MS) return;
  SB.scanAt = now;
  SB.slots = sbSlots();
  const b = document.getElementById('sb-slot');
  if (b) {
    b.classList.toggle('sb-off', !SB.slots.length);
    b.classList.toggle('sb-date', !!SB.slots.length);
    b.innerHTML = SB.slots.length
      ? '♻️ Bản tự lưu <b>' + sbLabel(SB.slots[0].at) + '</b>' + (SB.slots.length > 1 ? ' ×2' : '')
      : '♻️ Chưa có bản tự lưu';
    b.title = SB.slots.length ? sbSummary(SB.slots[0].keys) : 'Máy tự để dành một bản ngay trước mỗi lần khôi phục hoặc Chơi lại từ đầu.';
  }
  const note = document.getElementById('sb-note');
  if (note) note.textContent = '💾 Gồm cả 🏅 🤖 🐾 🧪 (Túi đồ chỉ lưu tiến trình chính) · tự lưu ×' + SB_MAX;
}
function sbTick() {
  const m = document.getElementById('settings-menu');
  if (!m) return;
  sbCss();
  sbBuild();
  const open = m.classList.contains('open');
  if (open || !SB.open) sbScan(false);   // chỉ quét khi mở menu hoặc vừa đóng
  SB.open = open;
}

/* ---------- 7. MÓC NỐI (ADD-ONLY) ---------- */
/* Vòng đồng hồ: game.js chỉ save lúc unload / hoàn thành nhiệm vụ → tắt tab đột ngột là mất
   cả tiếng chơi. Đếm bằng dt tích luỹ, KHÔNG lấy Date.now chênh lệch, vì tab ẩn
   bóp rAF thưa hẳn ra. */
function sbAutoSave(now) {
  if (!SB.timer) { SB.timer = now; return; }
  const dt = Math.min(2000, now - SB.timer);
  SB.timer = now;
  if (SB.dead) return;
  SB.sacc += dt;
  if (SB.sacc < SB_AUTOSAVE_MS) return;
  SB.sacc = 0;
  try { if (typeof saveGame === 'function') saveGame(); } catch (e) {}
}
if (typeof mgFrame === 'function' && !window.__sbFrameHook) {
  window.__sbFrameHook = 1;
  const _sbOldMgFrame = mgFrame;
  mgFrame = function () { try { sbAutoSave(performance.now()); } catch (e) {} return _sbOldMgFrame.apply(this, arguments); };
}
if (typeof render === 'function' && !window.__sbRenderHook) {
  window.__sbRenderHook = 1;
  const _sbOldRender = render;
  render = function () {
    _sbOldRender.apply(this, arguments);
    try { sbTick(); } catch (e) {}
  };
}
if (typeof confirmResetGame === 'function' && !window.__sbResetHook) {
  window.__sbResetHook = 1;
  const _sbOldReset = confirmResetGame;
  confirmResetGame = function () {
    SB.resetPending = true;              // confirm() bên trong chặn nên đọc kết quả ngay sau
    const r = _sbOldReset.apply(this, arguments);
    try { if (localStorage.getItem(SB_MAIN_KEY)) SB.resetPending = false; } catch (e) { SB.resetPending = false; }
    if (SB.resetPending) sbPushSlot();   // chỉ để bản cứu khi thật sự reset
    return r;
  };
}

/* ---------- MẶT NẠ DEVTOOLS ---------- */
window.SAVE_BACKUP = {
  keys: sbKeys, payload: sbPayload, slots: function () { return SB.slots; },
  exportFile: sbExport, pick: sbPick, review: sbReview, apply: sbApply,
  summary: sbSummary, scan: sbTick, st: SB, AUTO: SB_AUTO_KEY
};
