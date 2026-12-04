/* ============================================================
   js/camera-zoom.js — V51+V52+V53: PHÓNG TO / THU NHỎ & KÉO CAMERA TỰ DO
   ------------------------------------------------------------
   NẠP TRƯỚC js/widescreen.js để wrapper render() của widescreen vẫn đứng
   ngoài cùng (nó setTransform kx cho toàn cảnh); module này KHÔNG đụng vào
   ctx một lệnh nào — chỉ ghi CSS transform lên #cv, và (V53) đẩy
   window._camX ở đúng ba map cuộn ngang.

   VÌ SAO PHÓNG BẰNG CSS transform chứ không bằng ctx.setTransform:
   toàn bộ phép đổi toạ độ chạm/chuột → thế giới của game đang viết dạng
   (clientX - rect.left) * LOGIC_W / rect.width, rải rác ở bunnies.js:421,
   critters.js:515, mg-art.js:26, inpeace.js:1515/1925/2828, hell.js:1126/1222.
   getBoundingClientRect() của #cv LUÔN tính cả CSS transform (kể cả phần
   translate của pan), nên tỷ số (clientX - rect.left) / rect.width vẫn là cùng
   một ĐIỂM TRÊN CẢNH: bấm vào đâu vẫn trúng đó ở mọi mức zoom + mọi lệch pan,
   không phải sửa một dòng nào của 5 file kia.
   Hệ quả tốt kèm theo: HUD DOM, modal minigame, canvas .mg-cv là ANH EM với
   #cv chứ không phải CON, nên transform của #cv không tài nào làm lệch UI.

   HAI KHẨU CỦA NÚT KÉO (V52 + V53):
   transform = translate(dx,dy) scale(z) với origin 0 0 → pixel canvas p rơi
   vào z·p + d. Khung nhìn là [0, W] nên hết nền đen ⟺ d ∈ [W(1−z), 0].
   Ở đúng z = 1 khoảng đó suy về d = 0: khung nhìn ĐÃ phủ kín canvas, kéo thêm
   là kéo ra ngoài bản đồ — nên WORLD/HEAVEN chỉ kéo được khi phóng to.
   Ba map dọc đại lộ (STREET 2880 · INPEACE 2400 · HELL 2880) còn một khẩu nữa:
   chính camera của game. V53 đẩy phần kéo TRÀN khung phóng sang window._camX
   và trừ lại S.p.x đúng bằng nhau ⇒ world = S.p.x + _camX KHÔNG đổi, nhân vật
   không dịch một milimet nào trong thế giới, chỉ là ống nhìn trượt dọc đại lộ.
   Xem khối V53 ngay trước czStep để biết vì sao look phải GỠ ra trong update().

   TÂM NHÌN = (S.p.x + 10, S.p.y + 18) × (vsKx(), 1) — đúng điểm giữa thân nhân
   vật mà drawSprite dùng làm bóng (engine.js:1549 vẽ ellipse tại x+10, y+30).
   Ở ba map cuộn KHÔNG cộng window._camX vì S.p.x của chúng đã là toạ độ MÀN
   HÌNH do cơ chế edge-scroll chỉnh (game.js:3668, inpeace.js:529, hell.js:189),
   và czStep đọc nó sau czLookOff() nên luôn là bản SẠCH.

   CHỐNG BẤM NHẦM KHI KÉO (ngưỡng 6px): bunTap/crtTap/nút ✕ Khu 5-Khu 6/chạm-sàn-
   để-đi đều reacted trên POINTERDOWN, tức trước khi kịp biết đây là bấm hay kéo.
   Nên window nghe pointerdown ở CAPTURE: khi ĐANG KÉO ĐƯỢC (z > 1, hoặc map cuộn
   ở bất kỳ mức zoom — lúc duy nhất kéo có tác dụng) và ngón/chuột đặt ngay trên
   #cv thì GIỮ LẠI (stopPropagation) rồi mới "trả" sự kiện cho game khi nhả tay
   mà quảng dịch ≤ 6px. Kéo quá 6px → sự kiện bị bỏ luôn, không nhặt thỏ nhầm,
   không chạy nhân vật nhầm, không bấm ✕ nhầm. Chuột giữa/phải game vốn bỏ qua
   (button!==0) nên không cần giữ.

   MÀN DỌC: css/style.css:1506 đặt #app:has(.portrait-mode){overflow:visible}
   cho dải phím cảm ứng tràn ra dưới khung → phóng/kéo lúc đó là canvas đổ tràn
   lên joystick. czBusy() coi màn dọc là "đang bận": trả transform về không.
   ============================================================ */

const CZ = {
  want: 1, z: 1, min: .85, max: 2.2,   // want = mức người chơi đặt, z = mức đang hiển thị (làm mượt)
  fx: 480, fy: 300,                    // tâm nhìn đang theo (px CSS của #cv)
  panX: 0, panY: 0,                    // độ lệch kéo tự do (px CSS của #cv)
  last: 0, css: '', scene: '', busyAt: 0, busy: false,
  pinch: null, drag: null, home: false, noCtx: 0, placeAt: 0,
  bar: null, tv: null, appBg: '', dark: false, replay: 0,
  lookW: 0, look: 0, camSet: 0         // V53: khoản nhìn xa qua _camX (px logic của game)
};
const CZ_TAP_PX = 6;      // ngưỡng "đang kéo camera" — dưới mức này vẫn là cú bấm thường
const CZ_STEP = .25;      // mỗi lần bấm 🔍+ / 🔍−

/* vsKx() là hàm khai báo ở widescreen.js — file nạp SAU module này, nên lúc
   parse chưa tồn tại. czStep chỉ chạy từ frame đầu tiên trở đi. */
function czKx() {
  try { if (typeof vsKx === 'function') return vsKx() || 1; } catch (e) {}
  try { if (typeof VS !== 'undefined' && VS && typeof VS.kx === 'function') return VS.kx() || 1; } catch (e) {}
  return 1;
}

/* Đang có thứ cần ma trận vẽ ở chuẩn: modal (minigame, hội thoại NPC, cửa
   hàng, bản đồ dịch chuyển) — engine cũng đã dừng update lúc đó — hay màn
   dọc. Cắt thêm hai cơn fade chuyển cảnh Khu 5/Khu 6: nút ✕ của chúng vẽ bằng
   canvas nên đang zoom thì lọt ra ngoài khung phóng → không thoát được. */
function czBusy() {
  try { if (typeof openModalEl === 'function' && openModalEl()) return true; } catch (e) {}
  try { if (typeof fitVp === 'function' && fitVp().portrait) return true; } catch (e) {}
  try { if (typeof IP_CUT !== 'undefined' && IP_CUT) return true; } catch (e) {}
  try { if (typeof HL_CUT !== 'undefined' && HL_CUT) return true; } catch (e) {}
  return false;
}

/* openModalEl() quét ~30 thẻ .modal bằng getComputedStyle → chỉ vài lần/giây.
   120ms nhanh hơn mắt thấy và ngắn hơn mọi cú kéo nên không frame nào "lỡ". */
function czBlocked() {
  const n = performance.now();
  if (n - CZ.busyAt >= 120) { CZ.busyAt = n; CZ.busy = czBusy(); }
  return CZ.busy;
}

/* Chuột/vuốt nảy ra từ BÊN TRONG một modal (Bảng Cảnh Giới, Tàng Bảo Các, Bản
   đồ, Nhiệm vụ, Cài đặt) thì module này phải rút hẳn tay: không preventDefault
   thì trình duyệt mới cuộn được danh sách, vì #app mang transform:scale và
   html, body mang touch-action:none. czBusy() đã quét openModalEl() nhưng chỉ
   nhớ kết quả 120ms — cú đầu tiên sau khi mở bảng có thể lọt — nên kiểm tra
   thẳng e.target ở từng handler. */
function czInModal(t) {
  try { if (typeof openModalEl === 'function' && openModalEl()) return true; } catch (e) {}
  try { return !!(t && t.closest && t.closest('.modal')); } catch (e) { return false; }
}

function czClamp(v) { return Math.max(CZ.min, Math.min(CZ.max, v)); }
function czMoving() { try { return !!(S && S.p && S.p.moving); } catch (e) { return false; } }

function czSet(v) {
  CZ.want = czClamp(Math.round(v * 1000) / 1000);
  czLabel();
}
function czZoom(d) { czSet(CZ.want + d); }

function czLabel() {
  if (!CZ.tv) return;
  /* Tối đa 2 chữ số và bỏ số 0 thừa: làm tròn 1 chữ số in "0.8×" cho mức 0.85
     (0.85 ở dạng nhị phân là 0.8499…), còn 2 chữ số cố định in "2.20×" vô duyên. */
  const t = (Math.round(CZ.want * 100) / 100).toFixed(2).replace(/0$/, '') + '×';
  if (t !== CZ.tv.textContent) CZ.tv.textContent = t;
}

/* 🎯 / phím 0-C: trả camera về nhân vật. pan về 0 từ từ cho thấy đường lướt. */
function czHome(full) {
  CZ.home = true;
  if (full) czSet(1);
}

/* Ghi transform (chỉ khi chuỗi đổi — gán style mỗi frame cho canvas 2000×600
   là bắt GPU composite lại vô ích). */
function czApply(dx, dy, z) {
  const css = (z === 1 && dx === 0 && dy === 0) ? ''
    : 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(' + z.toFixed(3) + ')';
  if (css === CZ.css) return;
  CZ.css = css;
  cv.style.transform = css;
  cv.style.willChange = css ? 'transform' : 'auto';
  /* z<1: ảnh co lại giữa khung, nền #app (#bfe3ff — màu trời Khu 1) sẽ loè
     thành hai dải sáng. Đổi sang tối cho giống viền điện ảnh.
     Cờ dark chứ không so sánh chuỗi: giá trị nền gốc HỢP LỆ cũng có thể là ''
     (inline style rỗng), nên bộ sentinel "appBg === ''" không phân biệt được
     "chưa đổi" và "đổi rồi mà nền gốc vốn rỗng" → restore không bao giờ chạy. */
  const app = document.getElementById('app');
  if (app && z < 1) {
    if (!CZ.dark) { CZ.dark = true; CZ.appBg = app.style.background; app.style.background = '#0b1220'; }
  } else if (app && CZ.dark) {
    CZ.dark = false; app.style.background = CZ.appBg; CZ.appBg = '';
  }
}

/* ============================================================
   V53 — LOOK QUA CAMERA THẬT CỦA GAME (kéo được CẢ đại lộ, cả ở 1.0x)

   Ba map STREET / INPEACE / HELL cuộn ngang bằng window._camX, và game luôn
   vẽ mọi thứ tại (toạ độ thế giới − _camX). Nghĩa là:

       world_x_của_nhân_vật  =  S.p.x + _camX          (bất biến)

   NÊN muốn nhìn xa hơn khỏi khung phóng thì ĐẨY _camX và TRỪ LẠI S.p.x đúng
   bằng nhau — thế giới trôi đi, nhân vật giữ nguyên vị trí THẬT, không ai bị
   dịch vào tường vô hình. Pan của người chơi được chia làm hai khẩu:

     • khẩu CSS  : phần nằm trong khung phóng (dx ∈ [W(1−z), 0]) → không đen;
     • khẩu LOOK : phần TRÀN chỉ có ở map cuộn → trừ/clamp theo [0, camMax].

   Vì khẩu CSS bằng 0 đúng lúc z = 1.0, nhờ LOOK mà 1.0x vẫn kéo được trên ba
   map dài (đúng yêu cầu "kéo cả khi đang ở 1.0x"), còn WORLD/HEAVEN vẫn chỉ
   kéo được khi phóng to — kéo ở 1.0x là lộ nền đen.

   LOOK chỉ tồn tại TRONG KHUNG VẼ: gỡ ra ở đầu update() và đầu saveGame() để
   edge-scroll của game, engine clamp S.p.x ∈ [15, vw−35] và file lưu luôn nhìn
   thấy trạng thái SẠCH. wmGo/cửa scene tự đặt _camX = 0 → czLookOn phát hiện
   _camX không khớp camSet thì bỏ look chứ không cộng/trừ S.p.x bừa.
   ============================================================ */

/* Map nào có camera cuộn ngang? Trả {max = camMax px logic} hoặc null. */
function czScroller() {
  try {
    if (!S || !S.scene) return null;
    const vw = (typeof vsLogicalW === 'function') ? (vsLogicalW() || 960) : 960;
    if (S.scene === 'STREET') return { max: Math.max(0, 2880 - vw) };
    if (S.scene === 'INPEACE' && typeof IP_CAM_MAX !== 'undefined') return { max: Math.max(0, IP_CAM_MAX) };
    if (S.scene === 'HELL' && typeof HL_CAM_MAX !== 'undefined') return { max: Math.max(0, HL_CAM_MAX) };
  } catch (e) {}
  return null;
}

/* Gỡ khoản nhìn xa: trả nhân vật về đúng S.p.x màn hình mà game đang quản. */
function czLookOff() {
  const L = CZ.look; if (!L) return;
  CZ.look = 0;
  const cam = window._camX || 0;
  if (Math.abs(cam - CZ.camSet) <= 1) { window._camX = cam - L; S.p.x += L; }
}

/* Bỏ khoản nhìn xa vào _camX + S.p.x (thế giới không đổi). Gọi khi đang SẠCH. */
function czLookOn() {
  CZ.look = 0;
  let v = CZ.lookW; if (!v) return;
  const sl = czScroller(); if (!sl) { CZ.lookW = 0; return; }
  const cam = window._camX || 0;
  v = Math.min(Math.max(v, -cam), Math.max(0, sl.max - cam));
  if (!v) { CZ.lookW = v; return; }
  window._camX = cam + v; S.p.x -= v;
  CZ.look = v; CZ.camSet = cam + v;
}

/* Ngân sách của một trục. base = offset ĐỂ CANH GIỮA nhân vật (0 khi z = 1,
   W(1−z)/2 khi thu nhỏ); [a, b] = hai biên CSS không lộ nền đen.
     eff  = base đã kẹp vào [a,b]  → mốc "không kéo gì" thực sự hiển thị
     css  = phần pan người chơi mà CSS tiêu được, kẹp quanh eff nên LUÔN chứa 0
     over = phần pan CSS từ chối → nhường cho camera (czLookOn)
     dx   = eff + css               → vẫn trong [a,b], bao giờ cũng kín nền
   Kẹp base TRƯỚC rồi mới chia pan là điểm cốt: nếu lấy clamp(base+pan) − base
   làm khẩu pan thì khoản nhân vật lệch tâm sát mép canvas rò vào pan thành số
   phantom (pan = −base), sang đúng ngưỡng z = 1 lại hoá thành cái nhìn xa
   hundreds pixel mà người chơi không hề kéo. */
function czFrame(base, pan, a, b) {
  const eff = Math.min(b, Math.max(a, base));
  const css = Math.min(b - eff, Math.max(a - eff, pan));
  return { dx: eff + css, css: css, over: pan - css };
}

function czStep() {
  const now = performance.now();
  const dt = CZ.last ? Math.min(.1, Math.max(0, (now - CZ.last) / 1000)) : 1 / 60;
  CZ.last = now;
  czLookOff();                       // đọc S.p.x/_camX SẠCH từ đây
  const blk = czBlocked();
  czPlace(false, blk);

  if (blk) {
    CZ.z = 1; CZ.panX = 0; CZ.panY = 0; CZ.home = false; CZ.lookW = 0;
    czApply(0, 0, 1); return;
  }

  const W = cv.clientWidth || 960, H = cv.clientHeight || 600, k = czKx();
  const tx = (S.p.x + 10) * k, ty = S.p.y + 18;

  /* Đổi khu (wmGo, cổng, exit) là nhân vật nhảy tức thì sang toạ độ khác →
     tâm nhìn phải nhảy theo, không trượt qua nửa bản đồ. */
  if (S.scene !== CZ.scene) {
    CZ.scene = S.scene; CZ.fx = tx; CZ.fy = ty;
    CZ.panX = 0; CZ.panY = 0; CZ.home = false; CZ.lookW = 0;
  } else {
    /* Hệ số hội tụ độc lập với framerate: sau dt giây còn lại (base^dt) phần
       khoảng cách. .004/s ≈ bám trong ~0.25s. */
    const a = 1 - Math.pow(.004, dt);
    CZ.fx += (tx - CZ.fx) * a;
    CZ.fy += (ty - CZ.fy) * a;
    CZ.z += (CZ.want - CZ.z) * (1 - Math.pow(.002, dt));
    if (Math.abs(CZ.want - CZ.z) < .0015) CZ.z = CZ.want;

    /* TỰ VỀ NHÂN VẬT: đang bước đi (phím/joystick) thì pan trôi về 0; bấm 🎯
       thì trôi nhanh hơn ~3 lần. Không tự về lúc tay đang giữ chuột kéo. */
    if (!CZ.drag && (CZ.home || czMoving())) {
      const b = CZ.home ? .00002 : .006;
      const g = 1 - Math.pow(b, dt);
      CZ.panX -= CZ.panX * g; CZ.panY -= CZ.panY * g;
      if (Math.abs(CZ.panX) < .5) CZ.panX = 0;
      if (Math.abs(CZ.panY) < .5) CZ.panY = 0;
      if (CZ.home && CZ.panX === 0 && CZ.panY === 0) CZ.home = false;
    }
  }

  let z = CZ.z;
  if (z > .9995 && z < 1.0005) z = 1;
  const cenX = z === 1 ? 0 : (z > 1 ? W / 2 - z * CZ.fx : W * (1 - z) / 2);
  const cenY = z === 1 ? 0 : (z > 1 ? H / 2 - z * CZ.fy : H * (1 - z) / 2);
  const ax = czFrame(cenX, CZ.panX, Math.min(0, W * (1 - z)), Math.max(0, W * (1 - z)));
  const ay = czFrame(cenY, CZ.panY, Math.min(0, H * (1 - z)), Math.max(0, H * (1 - z)));

  /* Phần kéo mà CSS từ chối → camera thật của game (chỉ map cuộn ngang, và chỉ
     trục dọc đại lộ: không có camera dọc nên ay.over bỏ luôn, không tích nợ). */
  CZ.lookW = -ax.over / k;
  czLookOn();
  /* LOOK dương = nhìn về Đông = nội dung trôi TRÁI (ngược dấu panX) → pan chỉ
     giữ đúng độ lệch đang biểu hiện (CSS + camera) để tự về mượt và không cộng
     dồn ảo qua lại giữa hai khẩu. */
  CZ.panX = ax.css - CZ.look * k;
  CZ.panY = ay.css;
  czApply(ax.dx, ay.dx, z);
}

/* ---------- CỤM NÚT HUD — CHÍNH GIỮA MÉP DƯỚI (V63) ---------- */
/* Trước đây bar neo mép TRÁI khung Minimap, tức chiếm trọn góc trên bên phải —
   chỗ mà nút 🗺️ + ✕ của Khu 5/6/7 (vẽ canvas, cùng góc) cần. V63 dời xuống
   chính giữa mép dưới để trả góc phải cho Minimap/🗺️/✕.
   Neo bằng #app chứ không bằng hằng số px: widescreen.js đổi bề ngang #app
   (960 → VIRTUAL_W) theo từng màn, còn clientWidth/offsetWidth trả px KHÔNG nhân
   transform — đúng hệ toạ độ của #cz-bar position:absolute bên trong #app.
   Dùng `bottom` (bỏ hẳn `top`): mép dưới tự bám khi khung đổi chiều cao.
   Đáy neo ở 40px CHỨ không phải 10px: game.js:3495 vẽ dải "⬇ PHỐ JOB DẠO" của
   Khu 1 ngay sát mép canvas (y 574..596 trong khung 960x600) — bar cao ~35px mà
   bottom:10 thì che mất đúng dòng gợi ý đó. 40px nâng bar lên y 525..560, vẫn
   hoàn toàn tự do giữa joystick và nút Tương tác.
   #chat-box cũng chiếm chính giữa đáy (bottom:12px) — bật lên thì bar NHẢY LÊN
   TRÊN nó chứ không đè; hiện tại style.css:1699 tắt display:none nên bar nằm
   sát mép dưới. Joystick (trái 30px, 128px) và nút Tương tác (phải 18px, 70px)
   cách đều tâm ≥ 380px nên không bao giờ đụng nhau trên PC lẫn ngang 844×390. */
function czDlgOpen() {
  try {
    const d = document.getElementById('dialog');
    return !!d && getComputedStyle(d).display !== 'none';
  } catch (e) { return false; }
}

function czPlace(force, busy) {
  const bar = CZ.bar; if (!bar) return;
  /* Ẩn/hiện SO MỖI FRAME (chỉ so chuỗi, không đo lại layout): hộp hội thoại vừa
     đóng là nút hiện lại ngay, không chờ hết nhịp 500ms. visibility giữ nguyên
     bề ngang nên offsetWidth dưới đây không bao giờ đọc phải 0. */
  const vis = (busy === undefined ? czBlocked() : busy) || czDlgOpen() ? 'hidden' : 'visible';
  if (bar.style.visibility !== vis) {
    bar.style.visibility = vis;
    bar.style.pointerEvents = vis === 'visible' ? 'auto' : 'none';
  }
  const now = performance.now();
  if (!force && now - CZ.placeAt < 500) return;
  CZ.placeAt = now;
  const app = document.getElementById('app');
  const bw = bar.offsetWidth || 152;
  const W = (app && app.clientWidth) || 960;
  const cb = document.getElementById('chat-box');
  const cbH = (cb && cb.offsetParent) ? cb.offsetHeight + 6 : 0;
  let left = Math.round((W - bw) / 2);
  if (left < 6) left = 6;
  const L = left + 'px', B = (40 + cbH) + 'px';
  if (bar.style.left !== L) bar.style.left = L;
  if (bar.style.bottom !== B) bar.style.bottom = B;
  if (bar.style.top) bar.style.top = '';
}

function czBuild() {
  const app = document.getElementById('app');
  if (!app || CZ.bar) return;
  const bar = document.createElement('div');
  bar.id = 'cz-bar';
  bar.style.cssText = 'position:absolute;left:404px;bottom:40px;z-index:95;display:flex;align-items:center;gap:3px;'
    + 'padding:3px;border-radius:13px;background:rgba(8,18,32,.40);'
    + 'border:1.5px solid rgba(255,255,255,.55);box-shadow:0 6px 16px rgba(0,0,0,.28);'
    + 'backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);'
    + 'opacity:.78;transition:opacity .18s ease;touch-action:manipulation';
  const st = 'height:27px;min-width:31px;padding:0 6px;border-radius:10px;cursor:pointer;'
    + 'font:800 11px/1 system-ui,sans-serif;color:#16507f;background:rgba(255,255,255,.90);'
    + 'border:none;box-shadow:0 2px 6px rgba(0,0,0,.18);touch-action:manipulation';
  const mk = (txt, title, fn) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = txt; b.title = title;
    b.setAttribute('aria-label', title);
    b.style.cssText = st;
    /* preventDefault: #app có handler pointer/keydown chung của game — nút phải
       bấm một lần là xong, không rơi xuống điều khiển nhân vật. */
    const go = (e) => { if (e) { e.preventDefault(); e.stopPropagation(); } fn(); };
    b.addEventListener('click', go);
    b.addEventListener('pointerdown', (e) => e.stopPropagation(), true);
    b.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
    bar.appendChild(b);
    return b;
  };
  mk('🔍+', 'Phóng to +0.25x (phím + / con lăn chuột)', () => czZoom(CZ_STEP));
  CZ.tv = mk('1.0×', 'Mức zoom hiện tại — bấm để về 1.0x (phím 0)', () => czSet(1));
  mk('🔍−', 'Thu nhỏ −0.25x (phím − / con lăn chuột)', () => czZoom(-CZ_STEP));
  mk('🎯', 'Đưa camera về đúng nhân vật', () => czHome(false));
  bar.addEventListener('pointerenter', () => { bar.style.opacity = '1'; });
  bar.addEventListener('pointerleave', () => { bar.style.opacity = '.78'; });
  app.appendChild(bar);
  CZ.bar = bar;
  cv.style.transformOrigin = '0 0';
  /* Kéo bằng một ngón trên canvas không được biến thành cuộn trang/zoom trình
     duyệt; joystick là phần tử riêng nên không dính. */
  cv.style.touchAction = 'none';
  czPlace(true);
}

/* ---------- CHUỘT: CON LĂN ---------- */
cv.addEventListener('wheel', (e) => {
  if (czBusy() || czInModal(e.target)) return;
  e.preventDefault();
  czSet(CZ.want * Math.exp(-e.deltaY * .0014));
}, { passive: false });

/* ---------- PHÍM + / − / 0 / C ---------- */
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;   // nhường Ctrl+= / Ctrl+- của trình duyệt
  if (czBusy() || czInModal(e.target)) return;      // đang mở bảng: nhường phím cho danh sách
  try { if (typeof isTypingField === 'function' && isTypingField(e.target)) return; } catch (e2) {}
  const k = e.key;
  if (k === '+' || k === '=') czZoom(CZ_STEP);
  else if (k === '-' || k === '_') czZoom(-CZ_STEP);
  else if (k === '0') czHome(true);
  else if (k === 'c' || k === 'C') czHome(true);   // 'c' chưa nơi nào trong game dùng
  else return;
  e.preventDefault();
});

/* ---------- KÉO CAMERA (chuột trái/giữa/phải + một ngón) ---------- */
/* Hệ số px-client → px-canvas: rect.width = W·z·scale nên chia cho nó là ra
   đúng đơn vị canvas bất kể zoom, khung co giãn hay sx ≠ sy. */
function czK() {
  const r = cv.getBoundingClientRect();
  return (cv.clientWidth || 960) / (r.width || 1);
}

function czReplay(d) {
  const e0 = d.e0; if (!e0) return;
  const opt = {
    pointerId: e0.pointerId, pointerType: e0.pointerType, isPrimary: e0.isPrimary,
    clientX: e0.clientX, clientY: e0.clientY, screenX: e0.screenX, screenY: e0.screenY,
    button: e0.button, buttons: 0, bubbles: true, cancelable: true
  };
  let ne = null;
  try { ne = new PointerEvent('pointerdown', opt); } catch (err) {}
  if (!ne) { try { ne = new MouseEvent('pointerdown', opt); } catch (err2) { return; } }
  /* Cú phát lại KHÔNG được tự trang bị một cú kéo mới (chính handler capture ở
     dưới sẽ nuốt nó rồi để lại CZ.drag cụt → pointermove di chuột không cũng
     kéo camera nhảy theo). */
  CZ.replay = 1;
  try { cv.dispatchEvent(ne); } catch (err3) {}
  CZ.replay = 0;
}

function czDragEnd(replay) {
  const d = CZ.drag; if (!d) return;
  CZ.drag = null;
  if (d.hold && !d.moved && replay) czReplay(d);
  if (d.moved) CZ.noCtx = performance.now();
}

window.addEventListener('pointerdown', (e) => {
  if (CZ.replay) return;
  if (czInModal(e.target)) return;                   // bảng đang mở: không giữ cú bấm
  if (CZ.drag || e.target !== cv) return;            // HUD/modal/joystick: không phải canvas
  /* Chỉ giành sự kiện khi thật sự có cái để kéo: khung phóng còn dư (z > 1),
     hoặc map cuộn ngang — V53 kéo được cả ở 1.0x nhờ đẩy _camX. Ở WORLD/HEAVEN
     mà đang 1.0x thì kéo không đi đâu cả, để nguyên cho game bấm normal. */
  if (czBusy() || (CZ.z <= 1.0005 && CZ.want <= 1.0005 && !czScroller())) return;
  const left = e.button === 0;                      // chuột giữa (1) / phải (2): game vốn bỏ qua
  if (e.pointerType === 'mouse' && e.button === 1) { try { e.preventDefault(); } catch (x) {} }
  CZ.drag = {
    id: e.pointerId, x: e.clientX, y: e.clientY, px: CZ.panX, py: CZ.panY,
    k: czK(), moved: false, hold: left,
    e0: left ? {
      pointerId: e.pointerId, pointerType: e.pointerType, isPrimary: e.isPrimary,
      clientX: e.clientX, clientY: e.clientY, screenX: e.screenX, screenY: e.screenY, button: e.button
    } : null
  };
  /* GIỮ sự kiện: chưa biết đây là bấm hay kéo. Nếu thành cú kéo thì bỏ hẳn,
     nếu về dưới ngưỡng 6px thì phát lại y nguyên ở pointerup. */
  if (left) { try { e.stopPropagation(); } catch (x) {} }
}, { capture: true });

window.addEventListener('pointermove', (e) => {
  const d = CZ.drag; if (!d || d.id !== e.pointerId) return;
  /* Con trỏ chui vào vùng bảng: buông thế kéo ngay để mặc trình duyệt cuộn. */
  if (czInModal(e.target)) { czDragEnd(false); return; }
  const mx = e.clientX - d.x, my = e.clientY - d.y;
  if (!d.moved) {
    if (Math.abs(mx) < CZ_TAP_PX && Math.abs(my) < CZ_TAP_PX) return;
    d.moved = true;
    CZ.home = false;
    /* Cú bấm bị huỷ cũng phải đóng menu Cài đặt như bình thường (document
       không còn thấy pointerdown đã bị giữ ở capture). */
    try { const m = document.getElementById('settings-menu'); if (m) m.classList.remove('open'); } catch (x) {}
  }
  if (czBusy()) { czDragEnd(false); return; }
  CZ.panX = d.px + mx * d.k;
  CZ.panY = d.py + my * d.k;
  try { e.preventDefault(); e.stopPropagation(); } catch (x) {}
}, { capture: true, passive: false });

window.addEventListener('pointerup', (e) => {
  const d = CZ.drag; if (!d || d.id !== e.pointerId) return;
  czDragEnd(true);
}, { capture: true });
window.addEventListener('pointercancel', (e) => {
  const d = CZ.drag; if (!d || d.id !== e.pointerId) return;
  czDragEnd(false);
}, { capture: true });
/* Bấm ra ngoài cửa sổ rồi quay lại: pointerup không bao giờ tới → giải phóng
   thế kéo để cú bấm kế không bị nuốt. */
window.addEventListener('blur', () => czDragEnd(false));
cv.addEventListener('contextmenu', (e) => {
  if ((CZ.drag && CZ.drag.moved) || performance.now() - CZ.noCtx < 800) { try { e.preventDefault(); } catch (x) {} }
});

/* ---------- CẢM ỨNG: CHỤM 2 NGÓN (V51) ---------- */
/* Capture trên window: hai ngón đặt trên #cv thì touchstart cũng đang được
   bunnies.js/critters.js/inpeace.js/hell.js nghe để "chạm để đi" — dừng lan
   truyền suốt cú chụm để không biến cái pinch thành hai lệnh bấm. Một ngón đặt
   trước đó đã bị pointerdown giữ lại → xoá CZ.drag là cú bấm đó mất hiệu lực,
   đúng ý "đang chụm thì không bấm". */
function czDist(a, b) { return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); }
function czOnCv(t) { return t && t.target === cv; }

window.addEventListener('touchstart', (e) => {
  if (e.touches.length !== 2) return;
  if (czBusy() || czInModal(e.target) ||
      !czOnCv(e.touches[0]) || !czOnCv(e.touches[1])) { CZ.pinch = null; return; }
  CZ.drag = null;                    // huỷ cú giữ một ngón đang chờ phân loại
  CZ.pinch = { d: Math.max(12, czDist(e.touches[0], e.touches[1])), z: CZ.want };
  e.preventDefault(); e.stopPropagation();
}, { capture: true, passive: false });

window.addEventListener('touchmove', (e) => {
  if (!CZ.pinch) return;
  if (e.touches.length !== 2) { CZ.pinch = null; return; }
  if (czBusy() || czInModal(e.target) || czInModal(e.touches[0].target)) { CZ.pinch = null; return; }
  czSet(CZ.pinch.z * czDist(e.touches[0], e.touches[1]) / CZ.pinch.d);
  e.preventDefault(); e.stopPropagation();
}, { capture: true, passive: false });

const czPinchOff = () => { CZ.pinch = null; };
window.addEventListener('touchend', czPinchOff, { capture: true });
window.addEventListener('touchcancel', czPinchOff, { capture: true });

/* ---------- NHỊP ---------- */
/* Móc render chứ không móc update: engine.js dừng update khi modal mở nhưng
   vẫn gọi render mỗi frame, nên transform luôn được đưa về chuẩn đúng lúc.
   czStep chạy TRƯỚC phần vẽ: khoản LOOK tính xong phải có tác dụng ngay frame
   này (không trễ một frame), còn wrapper của widescreen.js vẫn nằm ngoài cùng. */
const _czOldRender = render;
render = function () {
  try { czStep(); } catch (e) {}
  _czOldRender.apply(this, arguments);
};
/* Móc update để GỠ look trước khi game tự đi bước tiếp theo: engine kẹp S.p.x
   trong [15, khung nhìn − 35] và edge-scroll của STREET/Khu 5/Khu 6 đọc S.p.x —
   cho chúng thấy trạng thái SẠCH thì không có chuyện kẹp nhầm hay cao su. */
const _czOldUpdate = update;
update = function () {
  try { czLookOff(); } catch (e) {}
  return _czOldUpdate.apply(this, arguments);
};
/* saveGame lưu nguyên S.p.x. Nếu ghi lúc đang đeo look thì nhân vật bị lưu lệch
   đúng khoản nhìn xa (tắt mở tab là dịch người thật). Wrapper này chỉ mượn
   khoảnh khắc serialize ở trạng thái sạch. */
if (typeof saveGame === 'function') {
  const _czOldSave = saveGame;
  saveGame = function () {
    czLookOff();
    try { return _czOldSave.apply(this, arguments); } finally { czLookOn(); }
  };
}
window.addEventListener('resize', () => czPlace(true));
window.addEventListener('orientationchange', () => setTimeout(() => { try { czPlace(true); } catch (e) {} }, 260));

window.CZ = {
  get: () => CZ.want, set: czSet, reset: () => czHome(true), home: () => czHome(false),
  pan: () => ({ x: CZ.panX, y: CZ.panY }), setPan: (x, y) => { CZ.panX = x; CZ.panY = y; },
  look: () => CZ.look, scroller: czScroller,
  min: CZ.min, max: CZ.max, state: CZ, busy: czBusy,
  build: czBuild, place: czPlace, transform: () => cv.style.transform
};
czBuild();
czLabel();
