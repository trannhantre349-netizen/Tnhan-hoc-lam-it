/* ============================================================
   js/weather-noel.js — V50 HỆ THỐNG THỜI TIẾT CHUYÊN SÂU
   ------------------------------------------------------------
   File ADD-ONLY: toàn bộ logic 4 chế độ thời tiết (Nắng · Mưa rào ·
   Mưa Code Matrix · Tuyết Giáng Sinh) nằm ở đây, chỉ móc vào các hàm cũ
   bằng khuôn `const _old = fn; fn = function(){...}`. engine.js không
   phải sửa một dòng nào.

   Vì sao tuyết/mái nhà lại cần SỐ ĐO, không cần đoán:
   * Khu 1 (WORLD) là ảnh nền tĩnh — reskin.js:19 đã `decor.length = 0`
     nên không còn sprite nào để gắn tuyết lên. Nóc thật của 8 toà nhà đo
     trực tiếp từ assets/img/bg_city.png (WebP 1264x848 → màn 960x600,
     scale 1.3167/1.4133) bằng tools/_v50_roof.cjs: quét từng cột, tìm
     hàng đầu tiên khác màu trời ≥4 hàng liên tiếp, lấy MODE (bucket 4px)
     làm thềm mái — mode chứ không phải min vì mấy cột đầu của DATA CENTER
     là TÁN CÂY cao hơn cả mái (263-275px), min sẽ vẽ tuyết lơ lửng giữa
     trời. Kết quả chép vào WX_ROOF dưới dạng [x0, x1, y].
   * Phố Ngoài (STREET) vẽ nhà bằng sprite SHEET nên profile mái lấy từ
     CHÍNH KÊNH ALPHA của sheet (tools/_v50_st.cjs): 13 mẫu theo trục x,
     mỗi mẫu = hàng đặc đầu tiên / chiều cao ô. Nhà trong art là mái DỐC
     (đỉnh 0.00 ở giữa, hai mái hiên 0.35-0.60) nên tuyết phải chạy theo
     đường gãy khúc, giải thích vì sao không dùng một dải ngang.
   * Đài phun nước: FOUNTAIN (engine.js:305) là ellipse 72x48 — tuyết đọng
     trên THÀNH, tức nửa trên của ellipse, không phải toàn vòng.

   Âm thanh theo khuôn hell.js:1538-1641 (fetch+decode đúng một lần, loop,
   fade bằng setTargetAtTime, tôn trọng nút 🔊 qua sfxMuted()).
   ============================================================ */

/* ---------- 1. TRẠNG THÁI ---------- */
const WX_MODES = ['sun', 'rain', 'matrix', 'snow'];
const WX_META = {
  sun: { ic: '☀️', lb: 'Nắng đẹp' },
  rain: { ic: '🌧️', lb: 'Mưa rào' },
  matrix: { ic: '💻', lb: 'Mưa Code Matrix' },
  snow: { ic: '❄️', lb: 'Tuyết Giáng Sinh' }
};
/* cover = LƯỢNG TUYẾT ĐÓNG (0.15 lúc vừa rơi -> 1.0 sau ~15s, tan về 0
   sau ~8 giây khi chuyển sang Nắng/Mưa). Đây là con số duy nhất điều khiển
   độ dày mọi dải tuyết, nên mái/xe/đèn/dấu chân lớn lên đồng bộ. */
const WX = {
  cover: 0, t: 0, last: 0, scene: '',
  flakes: [], drops: [], splashes: [], cols: [], prints: [], breath: [],
  walkX: 0, walkY: 0, breathT: 0, litT: 0
};

/* Nóc 8 toà Khu 1 — [x0, x1, y] đo từ bg_city.png (xem header). */
const WX_ROOF = [
  [84, 216, 8], [266, 494, 8], [762, 924, 8],
  [52, 202, 192], [722, 914, 192],
  [89, 227, 372], [233, 268, 400], [704, 902, 384], [580, 616, 428]
];
/* 9 căn Phố Ngoài theo đúng thứ tự ST_HOUSE_X (game.js:3331). */
const WX_ST_KEYS = ['hoa', 'tuan', 'mai', 'kho_dung', 'cong_trinh', 'lap_rap',
                    'quan_net', 'server_mini', 'tiem_sua'];
const WX_ST = {
  hoa: [.354, .268, .177, .096, 0, .035, .076, .121, .162, .222, .283, .338, .394],
  tuan: [.608, .160, .139, .113, .088, .062, .036, .010, .021, .072, .113, .170, .412],
  mai: [.165, .144, .119, .098, .072, .046, .021, 0, .046, .103, .149, .201, .402],
  kho_dung: [.529, .206, .167, .127, .088, .044, .010, 0, 0, .054, .157, .485, .623],
  cong_trinh: [.148, .143, .152, .138, .110, .076, .067, .038, .071, .124, .157, .248, .290],
  lap_rap: [.792, .183, .152, .122, .091, .061, .030, 0, .041, .086, .127, .188, .640],
  quan_net: [.048, .022, .135, .100, .066, .031, 0, .039, .083, .127, .109, .358, .402],
  server_mini: [.235, .205, .073, .077, .090, .034, .047, .056, .068, .060, .038, .047, .235],
  tiem_sua: [.585, .192, .157, .122, .087, .052, .017, .013, .057, .100, .114, .371, .572]
};
/* Cây thông + người tuyết baked (lưới 2x1, ô 256x280, nét cao 260, ĐÁY nét
   tại dòng 272 → 272/280 = 0.9714 theo chiều cao ô). */
const WX_PROP = { CW: 256, CH: 280, FOOT: .9714, treeH: 135, manH: 72 };
const WX_SPOT = {
  /* Khu 1: dải quảng trường trống giữa Đài Phun Nước (x<=552) và Data Center
     (x>=688). Cây thông chân 372, người tuyết chân 402 đều là nền đường sáng,
     không đè lên ô toà nhà nào (HARDWARE y<=344, DC x>=688/y<=366,
     NOC_SOC y>=425, ISP x>=700/y>=408) lẫn vùng vạch qua đường (x 410..520). */
  WORLD: [[600, 372, 0], [655, 402, 1]],
  STREET: [[970, 330, 0], [1016, 342, 1]]
};
/* Điểm sáng trên cây thông: [fx, fy] trong ô vẽ, màu đổi theo nhịp. */
const WX_LIGHTS = [[.50, .10], [.38, .26], [.62, .30], [.30, .48], [.70, .52],
                   [.44, .62], [.62, .70], [.24, .82], [.76, .84], [.50, .92]];
const WX_LCOL = ['#ffd166', '#ff6b6b', '#7ee787', '#6ec6ff', '#f5a3ff'];

/* PRNG cố định: các cụm tuyết phải nằm yên giữa hai frame (ngẫu nhiên mỗi
   frame là cảnh nhảy loạn). */
function wxRnd(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
function wxInAnyBox(x, y, boxes, pad) {
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (x > b[0] - pad && x < b[0] + b[2] + pad && y > b[1] - pad && y < b[1] + b[3] + pad) return true;
  }
  return false;
}

/* ---------- 2. SINH HẠT ---------- */
function wxSeed() {
  const rnd = wxRnd(20261130);
  WX.flakes = [];
  for (let i = 0; i < 108; i++) {
    const z = i % 3;                       // 0 xa · 1 giữa · 2 gần
    WX.flakes.push({ x: rnd(), y: rnd(), z, sp: [.5, .95, 1.55][z], r: [1.3, 2.0, 2.9][z],
                     a: [.45, .7, .95][z], ph: rnd() * 6.283, sw: [.5, .9, 1.4][z] });
  }
  WX.drops = [];
  for (let i = 0; i < 96; i++)
    WX.drops.push({ x: rnd(), y: rnd(), sp: 8 + rnd() * 6, len: 9 + rnd() * 13, a: .28 + rnd() * .3 });
  WX.cols = [];
  for (let i = 0; i < 46; i++)
    WX.cols.push({ x: i, y: rnd() * -40, sp: 3.2 + rnd() * 5.2, n: 7 + ((rnd() * 6) | 0), s: (rnd() * 94) | 0 });
  WX.splashes = []; WX.prints = []; WX.breath = [];
}
wxSeed();

/* ---------- 3. BƯỚC TIẾN (gọi từ update hook) ---------- */
function wxStep(dt) {
  WX.t += dt;
  const m = S.weather;
  if (m === 'snow') WX.cover = Math.min(1, Math.max(.15, WX.cover) + dt * (.85 / 15));
  else WX.cover = Math.max(0, WX.cover - dt * (1 / 8));

  const VW = (typeof vsLogicalW === 'function' ? vsLogicalW() : 960);
  if (m === 'snow') {
    const wind = .35 + Math.sin(WX.t * .23) * .3;
    WX.flakes.forEach(f => {
      f.y += (f.sp * 1.9 + f.z * .4) * dt;
      f.x += (wind * f.sw * 1.4 + Math.sin(WX.t * 1.6 + f.ph) * .5 * f.sw) * dt * .16;
      if (f.y > 1.04) { f.y = -.04; f.x = Math.random(); }
      if (f.x > 1.03) f.x -= 1.06; else if (f.x < -.03) f.x += 1.06;
    });
    /* dấu chân: in khi đang đi && tuyết đã phủ >= 0.25, cách nhau ~13px */
    if (WX.cover > .25 && S.p.moving) {
      const fx = S.p.x + 10 + (S.scene === 'STREET' ? (window._camX || 0) : 0), fy = S.p.y + 30;
      if (Math.hypot(fx - WX.walkX, fy - WX.walkY) > 13) {
        WX.walkX = fx; WX.walkY = fy;
        WX.prints.push({ x: fx, y: fy, age: 0, d: S.p.dir || 1 });
        if (WX.prints.length > 64) WX.prints.shift();
      }
    }
    /* hơi thở lạnh */
    WX.breathT -= dt;
    if (WX.breathT <= 0) {
      WX.breathT = S.p.moving ? .9 : 1.9;
      const d = S.p.dir || 1;
      WX.breath.push({ x: S.p.x + 10 + d * 5, y: S.p.y - 10, vx: d * 11, vy: -15, r: 3, age: 0 });
      if (WX.breath.length > 12) WX.breath.shift();
    }
  } else if (WX.prints.length || WX.breath.length) {
    WX.prints.length = 0; WX.breath.length = 0;
  }
  if (m === 'rain') {
    WX.drops.forEach(d => {
      d.y += d.sp * dt; d.x -= d.sp * dt * .055 / VW;
      if (d.y > 1) { d.y = -.06; d.x = Math.random(); }
      if (d.x < 0) d.x += 1;
    });
    WX.splashes.forEach(s => { s.age += dt; });
    WX.splashes = WX.splashes.filter(s => s.age < .55);
    if (Math.random() < dt * 14)
      WX.splashes.push({ x: Math.random(), y: .52 + Math.random() * .44, age: 0 });
  } else if (WX.splashes.length) WX.splashes.length = 0;
  if (m === 'matrix') {
    WX.cols.forEach(c => {
      c.y += c.sp * dt * 26;
      if (c.y - c.n > 600 / 16) { c.y = Math.random() * -20; c.sp = 3.2 + Math.random() * 5.2; c.n = 7 + ((Math.random() * 6) | 0); }
    });
  }
  WX.breath.forEach(b => { b.age += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += 7 * dt; b.vy *= .96; });
  WX.breath = WX.breath.filter(b => b.age < 1.3);
  WX.prints.forEach(p => { p.age += dt; });
  WX.prints = WX.prints.filter(p => p.age < 3);
}

/* ---------- 4. VẼ ---------- */
const WX_ICE = 'rgba(176,214,244,';
/* Dải tuyết trên một đường nóc: viền xanh băng + thân trắng + 3 giọt lơ lửng */
function wxCap(x0, x1, y, th) {
  const sc = 4 + th;
  ctx.fillStyle = 'rgba(255,255,255,' + (.72 + .24 * WX.cover) + ')';
  ctx.beginPath();
  ctx.moveTo(x0 - 2, y + th);
  ctx.lineTo(x0 + 2, y - 1);
  ctx.lineTo(x1 - 2, y - 1);
  ctx.lineTo(x1 + 2, y + th);
  for (let i = 4; i >= 0; i--) {
    const px = x0 + (x1 - x0) * (i / 5);
    ctx.quadraticCurveTo(px + (x1 - x0) / 10, y + th + sc * .38, px, y + th);
  }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = WX_ICE + (.35 + .3 * WX.cover) + ')';
  ctx.lineWidth = 1.3; ctx.stroke();
}
function wxSnowWorld(VW) {
  const c = WX.cover;
  /* 1. mặt đất: các cụm tuyết MỀM, bỏ ô rơi vào khối nhà/collider — nhờ thế
         tuyết tự nằm đúng sân, cỏ, nhựa mà không nhoà lên tường. */
  const boxes = [];
  if (typeof blds !== 'undefined') blds.forEach(b => boxes.push([b.x, b.y, b.w, b.h]));
  if (typeof WORLD_PROPS !== 'undefined') WORLD_PROPS.forEach(b => boxes.push(b));
  const rnd = wxRnd(7788);
  for (let i = 0; i < 130; i++) {
    const x = rnd() * VW, y = 196 + rnd() * 396;
    if (wxInAnyBox(x, y, boxes, 6)) continue;
    const rx = 22 + rnd() * 34, ry = 7 + rnd() * 9;
    ctx.fillStyle = 'rgba(246,252,255,' + (.07 + .17 * c) + ')';
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 6.283); ctx.fill();
  }
  /* 2. ụ tuyết chân tường + chân cây */
  if (typeof blds !== 'undefined') blds.forEach(b => {
    for (let x = b.x + 8; x < b.x + b.w; x += 34) {
      const r = 9 + (x % 3) * 3;
      ctx.fillStyle = 'rgba(252,254,255,' + (.2 + .5 * c) + ')';
      ctx.beginPath(); ctx.ellipse(x, b.y + b.h, r, 4 + 3 * c, 0, Math.PI, 0); ctx.fill();
    }
  });
  if (typeof WORLD_PROPS !== 'undefined') WORLD_PROPS.forEach(p => {
    ctx.fillStyle = 'rgba(252,254,255,' + (.18 + .45 * c) + ')';
    ctx.beginPath(); ctx.ellipse(p[0] + p[2] / 2, p[1] + p[3], p[2] * .48, 5 + 4 * c, 0, Math.PI, 0); ctx.fill();
  });
  /* 3. mái 8 toà + thành đài phun */
  const th = 2 + 8 * c;
  WX_ROOF.forEach(r => wxCap(r[0], r[1], r[2], th));
  if (typeof FOUNTAIN !== 'undefined') {
    ctx.strokeStyle = 'rgba(255,255,255,' + (.55 + .4 * c) + ')';
    ctx.lineWidth = 2 + 5 * c; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.ellipse(FOUNTAIN.x, FOUNTAIN.y, FOUNTAIN.rx, FOUNTAIN.ry, 0, Math.PI * 1.04, Math.PI * 1.96); ctx.stroke();
  }
  /* 4. cây thông + người tuyết Noel rồi mới tới bông tuyết rơi (đàn tuyết
         phải đè lên đồ trang trí, không bị nó che) */
  wxPropsAt(-40, VW + 40);
  /* 5. bông tuyết */
  WX.flakes.forEach(f => {
    const x = f.x * VW, y = f.y * 600;
    ctx.fillStyle = 'rgba(255,255,255,' + f.a + ')';
    ctx.beginPath(); ctx.arc(x, y, f.r, 0, 6.283); ctx.fill();
    if (f.z === 2) { ctx.fillStyle = 'rgba(226,242,255,.5)'; ctx.beginPath(); ctx.arc(x, y, f.r * 2.1, 0, 6.283); ctx.fill(); }
  });
  /* 6. ánh sáng đông lạnh */
  ctx.fillStyle = 'rgba(210, 235, 255, 0.08)'; ctx.fillRect(0, 0, VW, 600);
  ctx.fillStyle = 'rgba(198,226,250,' + (.05 + .1 * c) + ')'; ctx.fillRect(0, 0, VW, 600);
}
function wxSnowStreet(camX, VW) {
  const c = WX.cover, W0 = camX - 40, W1 = camX + VW + 40;
  ctx.save(); ctx.translate(-camX, 0);
  /* mặt đường + vỉa hè phủ tuyết (cụm mềm theo world x, neo mốc 60px để
     cụm không trượt khi camera đổi) */
  for (let gx = Math.floor(W0 / 60) * 60; gx < W1; gx += 60) {
    const h = ((gx / 60) % 7 + 7) % 7;
    ctx.fillStyle = 'rgba(246,252,255,' + (.08 + .18 * c) + ')';
    ctx.beginPath(); ctx.ellipse(gx + h * 7, 300 + (h % 3) * 90, 46, 12, 0, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.ellipse(gx + 26, 470 + (h % 2) * 60, 52, 13, 0, 0, 6.283); ctx.fill();
  }
  /* ụ tuyết dọc hai mép vỉa hè */
  for (let gx = Math.floor(W0 / 46) * 46; gx < W1; gx += 46) {
    ctx.fillStyle = 'rgba(252,254,255,' + (.2 + .5 * c) + ')';
    ctx.beginPath(); ctx.ellipse(gx, 347, 15, 4 + 3 * c, 0, Math.PI, 0); ctx.fill();
    ctx.beginPath(); ctx.ellipse(gx + 23, 453, 15, 4 + 3 * c, 0, Math.PI, 0); ctx.fill();
  }
  /* mái dốc 9 căn — profile đo từ alpha sheet (đỉnh ink đầu tiên mỗi cột) */
  if (typeof ST_HOUSE_X !== 'undefined' && typeof sheetW === 'function') {
    const th = 2.5 + 6 * c;
    WX_ST_KEYS.forEach((k, i) => {
      const cx = ST_HOUSE_X[i];
      if (cx < W0 - 200 || cx > W1 + 200) return;
      const dh = 172, dw = sheetW(k, dh), dx = cx - dw / 2, dy = 270 - dh, p = WX_ST[k];
      /* Hai cột ngoài cùng của ô sheet KHÔNG phải mái: đó hàng rào, cột biển
         hay gốc cây thấp hơn mái cả nửa ô, nối vào là ra hai vệt tuyết chéo
         treo lơ lửng trước mặt đường. Chỉ lấy dải liên tục dài nhất các mẫu
         còn gần sống mái (<= đáy + 0.18). */
      const lim = Math.min.apply(null, p) + .18;
      let best = [-1, -1], cur = -1;
      for (let j = 0; j <= p.length; j++) {
        const ok = j < p.length && p[j] <= lim;
        if (ok) { if (cur < 0) cur = j; }
        else if (cur >= 0) { if (j - 1 - cur > best[1] - best[0]) best = [cur, j - 1]; cur = -1; }
      }
      if (best[1] - best[0] < 2) return;
      /* tuyết NẰM TRÊN mặt mái nên dải trắng lệch xuống dưới đường bao
         (trục nét ở y + th/2), không cắt đôi đường bao như vẽ nổi trên trời */
      ctx.beginPath();
      for (let j = best[0]; j <= best[1]; j++) {
        const x = dx + dw * (j + .5) / p.length, y = dy + dh * p[j] + th * .5;
        if (j === best[0]) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.lineWidth = th; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(255,255,255,' + (.72 + .24 * c) + ')'; ctx.stroke();
      ctx.lineWidth = 1.2; ctx.strokeStyle = WX_ICE + (.3 + .3 * c) + ')'; ctx.stroke();
    });
  }
  /* nóc xe đang chạy + xe nạn + đầu cột đèn */
  if (typeof TRAFFIC !== 'undefined') TRAFFIC.forEach(v => {
    if (v.x < W0 || v.x > W1) return;
    const dw = (typeof sheetW === 'function' ? sheetW(v.k, v.h) : 40) * .46;
    wxCap(v.x - dw / 2, v.x + dw / 2, v.y - v.h + 1, 1.5 + 4 * c);
  });
  if (typeof ST_LAMPS !== 'undefined') ST_LAMPS.forEach(L => {
    if (L[0] < W0 || L[0] > W1) return;
    ctx.fillStyle = 'rgba(255,255,255,' + (.4 + .5 * c) + ')';
    ctx.beginPath(); ctx.ellipse(L[0], 470 - L[2] - 2, 9 + 4 * c, 3 + 3 * c, 0, 0, 6.283); ctx.fill();
  });
  /* dấu chân */
  WX.prints.forEach(p => {
    const a = Math.max(0, 1 - p.age / 3);
    ctx.fillStyle = WX_ICE + (a * .5) + ')';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 5.2, 2.3, p.d * .3, 0, 6.283); ctx.fill();
  });
  wxPropsAt(W0, W1);
  ctx.restore();
  WX.flakes.forEach(f => {
    ctx.fillStyle = 'rgba(255,255,255,' + f.a + ')';
    ctx.beginPath(); ctx.arc(f.x * VW, f.y * 600, f.r, 0, 6.283); ctx.fill();
  });
  ctx.fillStyle = 'rgba(210, 235, 255, 0.08)'; ctx.fillRect(0, 0, VW, 600);
}
/* Cây thông + người tuyết (IMG.xmasProps) kèm đèn nháy ấm */
function wxPropsAt(W0, W1) {
  const img = (typeof IMG !== 'undefined') ? IMG.xmasProps : null;
  if (!img || !WX.cover) return;
  const spots = WX_SPOT[S.scene];
  if (!spots) return;
  spots.forEach(([gx, gy, cell]) => {
    if (gx < W0 - 160 || gx > W1 + 160) return;
    const H = cell === 0 ? WX_PROP.treeH : WX_PROP.manH;
    const k = H / 260, cw = WX_PROP.CW * k, chh = WX_PROP.CH * k;
    const dy = gy - chh * WX_PROP.FOOT, dx = gx - cw / 2;
    ctx.fillStyle = 'rgba(190,220,240,' + (.18 + .2 * WX.cover) + ')';
    ctx.beginPath(); ctx.ellipse(gx, gy + 2, cw * .42, 5, 0, 0, 6.283); ctx.fill();
    ctx.drawImage(img, cell * WX_PROP.CW, 0, WX_PROP.CW, WX_PROP.CH, dx, dy, cw, chh);
    /* mũ len người tuyết + khăn: nét trắng dày thêm khi tuyết phủ dày */
    if (cell === 1) {
      ctx.fillStyle = 'rgba(255,255,255,' + (.25 + .5 * WX.cover) + ')';
      ctx.beginPath(); ctx.ellipse(gx, dy + chh * .26, cw * .2, 3 + 3 * WX.cover, 0, 0, 6.283); ctx.fill();
    }
    if (cell === 0) {
      WX_LIGHTS.forEach((L, i) => {
        const ph = Math.sin(WX.t * 2.4 + i * 1.7);
        if (ph < -.15) return;
        const x = dx + cw * L[0], y = dy + chh * L[1];
        ctx.fillStyle = 'rgba(255,214,120,' + (.2 + .2 * ph) + ')';
        ctx.beginPath(); ctx.arc(x, y, 5.5, 0, 6.283); ctx.fill();
        ctx.fillStyle = WX_LCOL[i % WX_LCOL.length];
        ctx.beginPath(); ctx.arc(x, y, 1.9, 0, 6.283); ctx.fill();
      });
    }
  });
}
function wxRain(VW) {
  ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = 1.25;
  ctx.strokeStyle = 'rgba(206,230,255,.55)';
  ctx.beginPath();
  WX.drops.forEach(d => {
    const x = d.x * VW, y = d.y * 600;
    ctx.moveTo(x, y); ctx.lineTo(x - 3.4, y + d.len);
  });
  ctx.stroke();
  ctx.strokeStyle = 'rgba(186,230,253,.42)';
  WX.splashes.forEach(s => {
    const r = 2 + s.age * 16, a = Math.max(0, .42 - s.age * .7);
    ctx.globalAlpha = a; ctx.beginPath(); ctx.ellipse(s.x * VW, s.y * 600, r, r * .34, 0, 0, 6.283); ctx.stroke();
  });
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(96,132,184,0.16)'; ctx.fillRect(0, 0, VW, 600);
  ctx.restore();
}
const WX_GLYPH = '01<>{}[]()/\|*+=#$%&ABCDEFabcdef0123456789';
function wxMatrix(VW) {
  ctx.fillStyle = 'rgba(2,10,5,0.5)'; ctx.fillRect(0, 0, VW, 600);
  const step = 16, gap = VW / WX.cols.length;
  ctx.font = 'bold 14px Consolas,Menlo,monospace'; ctx.textAlign = 'center';
  for (let i = 0; i < WX.cols.length; i++) {
    const c = WX.cols[i], x = gap * (i + .5);
    for (let j = 0; j < c.n; j++) {
      const y = (c.y - j) * step;
      if (y < -step || y > 620) continue;
      const g = WX_GLYPH[(i * 7 + j * 3 + c.s + ((c.y * 2) | 0)) % WX_GLYPH.length];
      ctx.fillStyle = j === 0 ? 'rgba(226,255,235,.95)' : 'rgba(34,197,94,' + Math.max(0, .75 - j * .1) + ')';
      ctx.fillText(g, x, y);
    }
  }
  ctx.fillStyle = 'rgba(0,255,140,0.05)'; ctx.fillRect(0, 0, VW, 600);
  ctx.textAlign = 'left';
}
function wxAfterRender() {
  const m = S.weather;
  if (m !== 'snow' && m !== 'rain' && m !== 'matrix') return;
  const VW = (typeof vsLogicalW === 'function' ? vsLogicalW() : 960);
  const KX = (typeof vsKx === 'function' ? vsKx() : 1);
  ctx.save();
  ctx.setTransform(KX, 0, 0, 1, 0, 0);
  if (m === 'rain') wxRain(VW);
  else if (m === 'matrix') wxMatrix(VW);
  else if (S.scene === 'WORLD') { wxSnowWorld(VW); wxPropsFront(); }
  else if (S.scene === 'STREET') { wxSnowStreet(window._camX || 0, VW); wxPropsFront(window._camX || 0); }
  else if (S.scene !== 'INPEACE' && S.scene !== 'HELL') {
    /* HEAVEN / Khu 3-4-6 có nền riêng: chỉ rơi tuyết, không đọng mái */
    WX.flakes.forEach(f => {
      ctx.fillStyle = 'rgba(255,255,255,' + f.a + ')';
      ctx.beginPath(); ctx.arc(f.x * VW, f.y * 600, f.r, 0, 6.283); ctx.fill();
    });
    ctx.fillStyle = 'rgba(210, 235, 255, 0.08)'; ctx.fillRect(0, 0, VW, 600);
  }
  ctx.restore();
}
/* Vật trang trí vẽ sau cùng nên nếu người chơi đứng TRƯỚC nó thì phải vẽ lại
   người (drawSprite đúng là lệnh depth-sort của engine đã dùng).
   STREET: drawSprite nhận WORLD x và engine gọi nó TRONG translate(-camX),
   nên ở đây phải dựng lại phép trừ camera y hệt — nếu không nhân vật bị vẽ
   lệch nguyên một đoạn camX. */
function wxPropsFront(camX) {
  const spots = WX_SPOT[S.scene];
  if (!spots || typeof drawSprite !== 'function') return;
  const feet = S.p.y + 30;
  if (!spots.some(s => feet > s[1] - 4)) return;
  const cam = S.scene === 'STREET' ? (camX || 0) : 0;
  ctx.save(); ctx.translate(-cam, 0);
  drawSprite(S.p.x + cam, S.p.y, 'p');
  ctx.restore();
}

/* ---------- 5. NHẠC GIÁNG SINH ---------- */
const XH_URL = 'assets/sfx/xmas_bgm.mp3';
const XH_VOL = .45, XH_DUCK = .11;          // duck ~25% như hell.js:1540
const XH_AUDIO = { tried: false, buf: null, src: null, gain: null, want: -1, on: false };
/* Nguồn ĐÃ rút khỏi bản nghe nhưng còn chờ hết 700ms fade-out mới stop() thật.
   Bấm Nắng↔Tuyết vài lần trong chưa đầy giây tạo thêm cặp BufferSource+Gain
   mới trong khi cặp cũ chưa tắt → nghe chồng 2-3 lớp nhạc cùng lúc. Mọi đường
   START gọi xhKillPending() trước nên tại một thời điểm chỉ MỘT nguồn xmas phát. */
const XH_KILL = [];
function xhKillPending() {
  while (XH_KILL.length) {
    const k = XH_KILL.pop();
    try { k.s.stop(); } catch (e) {}
    try { k.s.disconnect(); } catch (e) {}
    try { if (k.g) k.g.disconnect(); } catch (e) {}
  }
}
function xhCtx() {
  try { if (typeof sfxCtx === 'function') return sfxCtx(); } catch (e) {}
  try { if (typeof getAC === 'function') return getAC(); } catch (e) {}
  return null;
}
function xhBgmLoad() {
  if (XH_AUDIO.tried) return;
  XH_AUDIO.tried = true;
  if (!window.fetch) return;
  const a = xhCtx();
  if (!a) { console.warn('[noel] trình duyệt không có Web Audio — nhạc Giáng Sinh im lặng.'); return; }
  try {
    fetch(XH_URL).then(r => {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.arrayBuffer();
    }).then(b => a.decodeAudioData(b)).then(buf => {
      XH_AUDIO.buf = buf;
      if (S.weather === 'snow') xhBgmStart();
    }).catch(e => { console.warn('[noel] bỏ qua nhạc Giáng Sinh: ' + ((e && e.message) || e)); });
  } catch (e) { console.warn('[noel] bỏ qua nhạc Giáng Sinh: ' + ((e && e.message) || e)); }
}
function xhBgmStart() {
  const a = xhCtx();
  if (!a || !XH_AUDIO.buf || XH_AUDIO.src) return;
  xhKillPending();          // không để lại nguồn cũ đang fade đè lên nguồn mới
  try {
    const g = a.createGain(); g.gain.value = 0; g.connect(a.destination);
    const s = a.createBufferSource();
    s.buffer = XH_AUDIO.buf; s.loop = true; s.connect(g);
    s.start(a.currentTime);
    XH_AUDIO.src = s; XH_AUDIO.gain = g; XH_AUDIO.want = -1;
    g.gain.setTargetAtTime(xhLevel(), a.currentTime, .75);
    XH_AUDIO.want = xhLevel();
  } catch (e) { XH_AUDIO.src = null; XH_AUDIO.gain = null; }
}
function xhBgmStop() {
  const a = xhCtx(), s = XH_AUDIO.src, g = XH_AUDIO.gain;
  XH_AUDIO.src = null; XH_AUDIO.gain = null; XH_AUDIO.want = -1;
  if (!s) return;
  const k = { s: s, g: g };
  XH_KILL.push(k);
  try {
    if (g && a) {
      g.gain.cancelScheduledValues(a.currentTime);
      g.gain.setValueAtTime(g.gain.value, a.currentTime);
      g.gain.setTargetAtTime(0, a.currentTime, .18);
    }
    /* setTimeout chứ không stop() ngay: stop giữa chừng là nghe "cắt" tiếng.
       Nếu người chơi bật tuyết lại trước khi hết 700ms, xhKillPending() splice
       phần tử này khỏi XH_KILL nên callback dưới chỉ là lượt vô ích. */
    setTimeout(() => {
      const i = XH_KILL.indexOf(k);
      if (i < 0) return;
      XH_KILL.splice(i, 1);
      try { s.stop(); } catch (e) {}
      try { s.disconnect(); if (g) g.disconnect(); } catch (e) {}
    }, 700);
  } catch (e) { try { s.stop(); } catch (e2) {} }
}
function xhLevel() {
  if (typeof sfxMuted === 'function' && sfxMuted()) return 0;
  if (typeof openModalEl === 'function' && openModalEl()) return XH_DUCK;
  return XH_VOL;
}
function xhBgmSync() {
  const a = xhCtx();
  if (!a || !XH_AUDIO.gain || !XH_AUDIO.src) return;
  const want = xhLevel();
  if (want === XH_AUDIO.want) return;
  XH_AUDIO.want = want;
  try { XH_AUDIO.gain.gain.setTargetAtTime(want, a.currentTime, want === XH_VOL ? .75 : .18); } catch (e) {}
}
/* Một đường duy nhất canh theo S.scene + S.weather: vào/ra Khu 5-6 tắt hẳn,
   đổi chế độ thời tiết cũng tắt hẳn (spec V50 mục 4). */
function xhBgmStep() {
  try {
    const sc = S.scene;
    const want = S.weather === 'snow' && sc !== 'INPEACE' && sc !== 'HELL';
    if (want !== XH_AUDIO.on) {
      XH_AUDIO.on = want;
      if (want) { xhBgmLoad(); xhBgmStart(); } else xhBgmStop();
    }
    if (want) xhBgmSync();
  } catch (e) {}
}

/* ---------- 5b. TẮT NHẠC NỀN CŨ KHI BẬT TUYẾT (V51) ---------- */
/* sfx.js giữ bgm.mp3 của thành phố phát NHỜ NHẠC Noel (SFX.gain luôn ở
   SFX_BGM.vol .4 khi không mở modal), hai đường âm thanh độc lập nên chồng lên
   nhau thành một hỗn hợp. Cách chữa lấy nguyên từ js/inpeace.js:2011 và
   js/hell.js:1632: bọc sfxBgmDuck — hàm đó chạy mỗi frame từ wrapper update()
   của sfx.js:243 và chỉ chịu đụng bản nhạc khi mức SFX.duck KHÁC giá trị nó
   tính ra. Ép SFX.duck = 0 + gain về 0 thì nhạc phố im; thôi ép là frame sau
   hàm gốc tự tính lại thấy khác (.4) và mở lên, không cần sửa một dòng nào
   của sfx.js.
   Điều kiện NHƯỜNG (gọi hàm gốc):
     · S.weather !== 'snow'  → trả lại bản nhạc thành phố.
     · INPEACE / HELL        → tuyết vốn đã tắt ở hai khu này (xhBgmStep) và
       wrapper của Khu 5/Khu 6 đang giữ quyền chọn nhạc cho khu; wrapper của
       module này nạp CUỐI nên đứng ngoài cùng, phải nhường lại. */
const _wxOldDuck = sfxBgmDuck;
sfxBgmDuck = function () {
  if (S.weather !== 'snow' || S.scene === 'INPEACE' || S.scene === 'HELL') {
    _wxOldDuck.apply(this, arguments); return;
  }
  try {
    /* SFX.on: chưa bấm unlock thì AudioContext còn suspended, SFX.gain chưa
       tồn tại. Không gọi _wxOldDuck ở nhánh này: nó sẽ sfxBgmStart() bản nhạc
       phố ngay dưới tuyết rồi phải fade ra, tốn một nguồn vô ích. */
    if (typeof SFX !== 'undefined' && SFX.on && SFX.gain && SFX.duck !== 0) {
      SFX.duck = 0;
      SFX.gain.gain.setTargetAtTime(0, SFX.ctx.currentTime, SFX_BGM.tc);
    }
  } catch (e) {}
};

/* ---------- 6. BẢNG CHỌN + LƯU ---------- */
/* Gương tuỳ chọn: game.js lưu tiến trình bằng saveData() (hàm const, không bọc
   được) và KHÔNG có trường weather, mà đoạn khởi động của game.js lại gọi
   syncHUD() → saveGame() BẢN GỐC ngay khi file được nạp — tức là trước khi
   module này kịp đọc. Kết quả: key "wx" trong file save bị xoá sạch trước khi
   wxBoot nhìn thấy. Nên V50 giữ thêm một bản sao ngắn trong SAVE_KEY + '.wx'.
   Đây là tuỳ chọn hiển thị (như tắt tiếng), không phải tiến trình. */
const WX_KEY = SAVE_KEY + '.wx';
function wxPersist() {
  try { localStorage.setItem(WX_KEY, S.weather); } catch (e) {}
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const d = JSON.parse(raw);
    if (d && typeof d === 'object' && d.wx !== S.weather) {
      d.wx = S.weather;
      localStorage.setItem(SAVE_KEY, JSON.stringify(d));
    }
  } catch (e) {}
}
function wxSet(m) {
  if (WX_MODES.indexOf(m) < 0) m = 'sun';
  S.weather = m;
  if (m === 'snow' && WX.cover < .15) WX.cover = .15;
  if (m !== 'snow') { WX.prints.length = 0; WX.breath.length = 0; }
  /* KHÔNG đặt XH_AUDIO.on = false ở đây: xhBgmSo sánh want với on, nếu ép
     on = false thì chiều tắt (snow → nắng/mưa/matrix) sẽ bị coi là "đã tắt
     sẵn" và bản nhạc cứ phát mãi. */
  if (typeof syncWeatherBadge === 'function') syncWeatherBadge();
  if (typeof beep === 'function') beep(420);
  wxPersist();
  wxBuildPicker();
}
/* 4 nút trong menu Cài đặt (#wx-pick do index.html khai báo). */
function wxBuildPicker() {
  const box = document.getElementById('wx-pick');
  if (!box) return;
  if (!box.childElementCount) {
    box.style.cssText = 'display:flex;flex-direction:column;gap:4px;padding:2px 0 4px';
    WX_MODES.forEach(m => {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.wx = m;
      b.textContent = WX_META[m].ic + ' ' + WX_META[m].lb;
      b.addEventListener('click', () => wxSet(m));
      box.appendChild(b);
    });
    const hr = document.createElement('span');
    hr.textContent = 'Tuyết dày dần ~15 giây, tan ~8 giây';
    hr.style.cssText = 'font-size:9px;color:#5b7fa6;font-weight:700;padding:2px 2px 0';
    box.appendChild(hr);
  }
  Array.prototype.forEach.call(box.querySelectorAll('button'), b => {
    const on = b.dataset.wx === S.weather;
    b.style.background = on ? '#d9f0ff' : 'rgba(255,255,255,.9)';
    b.style.borderColor = on ? '#2b8fd6' : '#cfe3f2';
    b.style.fontWeight = on ? '900' : '800';
  });
}
/* Badge thời tiết trên minimap: bấm là quay vòng 4 chế độ. */
weatherIcon = function () { return (WX_META[S.weather] || WX_META.sun).ic; };
toggleWeather = function () {
  const i = WX_MODES.indexOf(S.weather);
  wxSet(WX_MODES[(i < 0 ? 0 : i + 1) % WX_MODES.length]);
};

/* ---------- 7. MÓC NỐI ---------- */
/* saveGame là hàm khai báo nên bọc được; bản gốc không có từ điển weather
   nên ghi thêm key wx vào đúng file save (không tạo key localStorage riêng,
   "Chơi lại từ đầu" xoá là sạch). */
const _wxOldSave = saveGame;
saveGame = function () {
  _wxOldSave.apply(this, arguments);
  wxPersist();
};
window.addEventListener('beforeunload', wxPersist);

/* "Chơi lại từ đầu" chỉ removeItem(SAVE_KEY) nên gương .wx phải bị xoá theo,
   nếu không một tiến trình mới tinh sẽ nhận lại chế độ tuyết của người chơi
   cũ. Bọc hàm (nút bấm gọi qua onclick, giải quyết tên lúc bấm → wrapper chạy). */
if (typeof confirmResetGame === 'function') {
  const _wxOldReset = confirmResetGame;
  confirmResetGame = function () {
    _wxOldReset.apply(this, arguments);
    try { if (!localStorage.getItem(SAVE_KEY)) localStorage.removeItem(WX_KEY); } catch (e) {}
  };
}

const _wxOldUpd = update;
update = function () {
  _wxOldUpd.apply(this, arguments);
  try {
    const now = Date.now();
    const dt = WX.last ? Math.min(.1, Math.max(0, (now - WX.last) / 1000)) : 1 / 60;
    WX.last = now;
    wxStep(dt);
    xhBgmStep();
  } catch (e) {}
};
const _wxOldRender = render;
render = function () {
  _wxOldRender.apply(this, arguments);
  try { wxAfterRender(); } catch (e) {}
};
/* Hơi thở lạnh vẽ ngay sau nhân vật trong depth sort → đúng tầng, không bị
   toà nhà/đài phun che rồi lại không đè lên người chơi. */
if (typeof drawChibi === 'function') {
  const _wxOldChibi = drawChibi;
  drawChibi = function (x, y, r) {
    _wxOldChibi.apply(this, arguments);
    if (r !== 'p' || S.weather !== 'snow' || !WX.breath.length) return;
    try {
      WX.breath.forEach(b => {
        const a = Math.max(0, 1 - b.age / 1.3);
        ctx.fillStyle = 'rgba(240,250,255,' + (a * .34) + ')';
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.283); ctx.fill();
      });
    } catch (e) {}
  };
}

/* Mưa rào bản cũ vẽ BÔNG TUYẾT TRẮNG (engine.js:1967 nhầm nhãn "TUYẾT RƠI").
   Không sửa engine được, nhưng vòng lặp đó chỉ quét mảng S.rain — cho nó rỗng
   là xoá sạch hình sai mà không đụng một dòng code cũ. Tuyết/mưa của V50 dùng
   mảng riêng (WX.flakes / WX.drops). */
const _wxOldSeed = wxSeed;
wxSeed = function () {
  _wxOldSeed();
  try { if (typeof S !== 'undefined' && S.rain) S.rain.length = 0; } catch (e) {}
};

/* ---------- 8. KHỞI ĐỘNG ---------- */
(function wxBoot() {
  /* save cũ có thể mang 'night' (chế độ đêm của engine) — V50 chỉ còn 4 chế
     độ nên đưa về nắng; engine vẫn giữ nguyên code night cho an toàn. */
  try {
    let m = null;
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) { const d = JSON.parse(raw); if (d && WX_MODES.indexOf(d.wx) >= 0) m = d.wx; }
    } catch (e) {}
    if (!m) { const k = localStorage.getItem(WX_KEY); if (WX_MODES.indexOf(k) >= 0) m = k; }
    if (m) S.weather = m;
    else if (!localStorage.getItem(SAVE_KEY)) S.weather = 'sun';
  } catch (e) {}
  if (S.weather === 'night') S.weather = 'sun';
  if (S.weather === 'snow') WX.cover = .15;
  wxSeed();
  if (typeof syncWeatherBadge === 'function') syncWeatherBadge();
  wxBuildPicker();
  /* nhạc chỉ được phép phát sau thao tác thật (context còn suspended) */
  const unlock = () => {
    if (typeof sfxUnlock === 'function') { try { sfxUnlock(); } catch (e) {} }
    if (S.weather === 'snow') { xhBgmLoad(); xhBgmStart(); }
    window.removeEventListener('pointerdown', unlock, true);
    window.removeEventListener('keydown', unlock, true);
  };
  window.addEventListener('pointerdown', unlock, true);
  window.addEventListener('keydown', unlock, true);
})();
