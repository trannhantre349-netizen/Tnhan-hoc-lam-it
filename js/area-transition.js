/* ============================================================
   v1.142 (V75) — js/area-transition.js : CẮT CẢNH CHUYỂN KHU BỐN LỚP
   2,0 giây phim ngắn mỗi lần đi giữa 7 khu lớn (WORLD · STREET · HEAVEN ·
   INPEACE · HELL · XIANXIA · WIN_GRAVEYARD), dựng từ 7 ảnh phong cảnh thật:

     Lớp 1  NỀN SỐNG   : ảnh baked/bg_trans_khuN_*.png vẽ COVER (không méo),
                         zoom tiến 1.00 -> 1.08 + lướt ngược hướng bay.
     Lớp 2  HẠT + VỆT  : vignette tối rìa, vệt tốc độ, và hạt theo chất riêng
                         của từng khu (mã nhị phân / tàn lửa / kiếm khí / cánh
                         hoa / đom đóm ma).
     Lớp 3  LINH BẢO   : sprite phương tiện tách nền thật (baked/trans_mounts_N.png)
                         bay CHÉO LÊN ở tiền cảnh kèm luồng khí phản lực.
     Lớp 4  BANNER     : dải tên khu vẽ nét, nằm giữa màn hình.

   Vì sao phát hiện bằng CÁCH THEO DÕI S.scene chứ không bọc từng hàm vào khu:
   có tới ~12 chỗ ghi S.scene (engine.js:2108, game.js:3701/5265/5576,
   heaven.js:1022, hell.js:686, inpeace.js:1398, xianxia.js:769,
   win-graveyard.js:659, ui.js:116/135, cả Bản đồ dịch chuyển nhanh). Bọc hết
   là sửa ngược vào 8 file khác — trái luật ADD-ONLY. Một phép so sánh mỗi
   khung hình trong update() bắt được TẤT CẢ, kể cả lối đi code khác thêm sau này.

   Vì sao vẽ 100% lên #cv (không dựng .modal): đúng bài học V33 của Khu 5 —
   openModalEl() thấy .modal display:flex là engine bỏ nguyên khung update,
   syncHUD gắn body.modal-open làm tắt cụm phím cảm ứng ngay lúc chuyển cảnh.
   Ở đây chỉ có ctx.setTransform(1,0,0,1,0,0) rồi vẽ theo KHÔNG GIAN BACKING
   (cv.width × cv.height) nên ảnh phủ khít dù widescreen.js đang giãn bằng kx.

   Ảnh nền 2720x1530 lossless WebP gốc nặng 4,3-4,9MB/ảnh (32MB cho 7 ảnh,
   ~117MB bitmap giải mã thường trú) nên bake lại 1600x900 lossy q82:
       node tools/bake-trans.cjs
   Hai sheet phương tiện nền TRẮNG nên cũng phải bake thành PNG có alpha thật —
   Chrome mở game bằng file:/// cấm đọc pixel, không key được lúc chạy.

   Module ĐỘC LẬP, ADD-ONLY: chỉ bọc update() + render() + doAction().
   Không sửa engine.js / game.js / ui.js.
   ============================================================ */

const AT_DUR = 2000;            // ms toàn bộ cắt cảnh
const AT_IN = .16, AT_OUT = .82; // mốc bắt đầu hiện hết / bắt đầu mờ ra
const AT_CELL = 512;             // ô vuông của atlas phương tiện (bake-trans.cjs)
const AT_FONT = '"Baloo 2","Segoe UI",sans-serif';
const AT_MONO = '"JetBrains Mono","Consolas",monospace';

/* m: [sheet số, chỉ số ô] — thứ tự ô đúng theo cột trái->phải của ảnh nguồn. */
const AT_AREAS = {
  WORLD: {
    bg: 'bgTransKhu1', m: [1, 0], icon: '🏙️', title: 'THÀNH PHỐ NETWORK', sub: 'Network City — Trụ sở IT Support',
    motes: 'bin', sky: ['#0b2a3f', '#123a52'], glow: '#38bdf8', from: '#071726'
  },
  STREET: {
    bg: 'bgTransKhu2', m: [1, 1], icon: '🏮', title: 'PHỐ NGOÀI', sub: 'Phố Cài Win Dạo — Tiệm Net & đèn neon',
    motes: 'bin', sky: ['#241a33', '#3b2a44'], glow: '#f0abfc', from: '#150e20'
  },
  HEAVEN: {
    bg: 'bgTransKhu4', m: [1, 2], icon: '☁️', title: 'THIÊN ĐÀNG IT', sub: 'IT Heaven — Đám Mây Lập Trình',
    motes: 'spark', sky: ['#1b3a63', '#6f7fae'], glow: '#fde68a', from: '#0c1c33'
  },
  INPEACE: {
    bg: 'bgTransKhu5', m: [1, 3], icon: '🕊️', title: 'THÁNH ĐƯỜNG TĨNH TÂM', sub: 'In Peace — Đại Lộ Tĩnh Tâm',
    motes: 'petal', sky: ['#0f2f2f', '#245049'], glow: '#a7f3d0', from: '#07201f'
  },
  HELL: {
    bg: 'bgTransKhu6', m: [2, 0], icon: '🔥', title: 'ĐỊA NGỤC TRẦN NHÂN', sub: 'Âm Phủ — 5 Trạm IT Support',
    motes: 'ember', sky: ['#2a120c', '#4a1d12'], glow: '#fb923c', from: '#170906'
  },
  XIANXIA: {
    bg: 'bgTransKhu7', m: [2, 1], icon: '☯️', title: 'TÔNG MÔN TU TIÊN', sub: 'Tông Môn Tu Tiên IT — Linh Khí Phi Hành',
    motes: 'qi', sky: ['#123043', '#2f5f6b'], glow: '#5eead4', from: '#0a1f2c'
  },
  WIN_GRAVEYARD: {
    bg: 'bgTransKhu8', m: [2, 2], icon: '🪦', title: 'NGHĨA TRANG WIN DẠO', sub: 'Bãi Ma Máy Cũ — Đồng Môn Phi Hành',
    motes: 'wisp', sky: ['#0e2430', '#1c3a45'], glow: '#7dd3fc', from: '#071620'
  }
};

const AT = { prev: null, cut: null, last: 0, vig: null, vigW: 0, vigH: 0, glow: {}, down: null };

/* ---------- 1. ẢNH (nạp lazy qua transImg của assets.js) ---------- */
function atImg(key) {
  if (typeof transImg === 'function') return transImg(key);
  return (typeof IMG !== 'undefined') ? IMG[key] : null;
}
function atMount(a) {
  const im = atImg('transMounts' + a.m[0]);
  return im ? { im: im, sx: a.m[1] * AT_CELL, sy: 0, sw: AT_CELL, sh: AT_CELL } : null;
}

/* ---------- 2. BỘ ĐỆM VẼ (không đọc pixel ảnh nguồn) ---------- */
/* Vignette cache theo khổ backing: tab ẩn vẫn đổi cỡ khi xoay máy, dựng lại
   khi W/H khác, còn lại dùng suốt nên mỗi frame chỉ 1 drawImage. */
function atVignette(W, H) {
  if (AT.vig && AT.vigW === W && AT.vigH === H) return AT.vig;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .32, W / 2, H / 2, Math.max(W, H) * .78);
  rg.addColorStop(0, 'rgba(0,0,0,0)');
  rg.addColorStop(.62, 'rgba(0,0,0,.30)');
  rg.addColorStop(1, 'rgba(0,0,0,.82)');
  g.fillStyle = rg; g.fillRect(0, 0, W, H);
  AT.vig = c; AT.vigW = W; AT.vigH = H;
  return c;
}
/* Quầng sáng tròn cho khí phản lực + hạt phát sáng — vẽ bằng 'lighter'. */
function atGlow(color) {
  if (AT.glow[color]) return AT.glow[color];
  const R = 64, c = document.createElement('canvas');
  c.width = c.height = R * 2;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(R, R, 0, R, R, R);
  rg.addColorStop(0, color);
  rg.addColorStop(.35, color);
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalAlpha = 1; g.fillStyle = rg;
  g.beginPath(); g.arc(R, R, R, 0, 6.2832); g.fill();
  AT.glow[color] = c;
  return c;
}
function atBlitGlow(color, x, y, r, a) {
  const im = atGlow(color);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = a;
  ctx.drawImage(im, x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

/* ---------- 3. DÀN HẠT THEO CHẤT TỪNG KHU ---------- */
function atSeed(a) {
  const n = a.motes === 'bin' ? 34 : 40, out = [];
  for (let i = 0; i < n; i++) out.push({
    x: Math.random(), y: Math.random(),          // tỉ lệ khung, tự theo cỡ màn
    v: .35 + Math.random() * .95,                // tốc độ trôi (giây/vòng)
    s: 4 + Math.random() * 12,                   // cỡ
    ph: Math.random() * 6.28,
    ch: Math.random() < .5 ? '0' : '1',
    rot: (Math.random() - .5) * 1.4
  });
  return out;
}
function atStreaks() {
  const out = [];
  for (let i = 0; i < 16; i++) out.push({
    x: Math.random(), y: Math.random(), len: .06 + Math.random() * .16,
    w: .6 + Math.random() * 2.2, a: .10 + Math.random() * .30, v: .5 + Math.random()
  });
  return out;
}
/* Bay chéo lên góc phải -> mọi thứ bay NGƯỢC (xuống trái) mới ra tốc độ. */
const AT_DX = -.78, AT_DY = .62;

function atParticles(c, W, H, t) {
  const a = AT_AREAS[c.area];
  ctx.save();
  for (let i = 0; i < c.motes.length; i++) {
    const p = c.motes[i];
    const life = (t * p.v + p.ph) % 1.6;
    const x = ((p.x + AT_DX * life) % 1 + 1) % 1 * W;
    const y = ((p.y + AT_DY * life) % 1 + 1) % 1 * H;
    const fade = Math.sin(Math.min(1, life / 1.6) * Math.PI);
    if (a.motes === 'bin') {
      ctx.globalAlpha = .16 + .5 * fade;
      ctx.fillStyle = i % 3 ? '#7dd3fc' : '#e0f2fe';
      ctx.font = '700 ' + (8 + p.s * .9).toFixed(0) + 'px ' + AT_MONO;
      ctx.fillText(p.ch, x, y);
    } else if (a.motes === 'ember') {
      atBlitGlow('#fb923c', x, y, p.s * 1.5, .30 * fade);
      ctx.globalAlpha = .85 * fade; ctx.fillStyle = '#fed7aa';
      ctx.beginPath(); ctx.arc(x, y, Math.max(.7, p.s * .17), 0, 6.2832); ctx.fill();
    } else if (a.motes === 'wisp') {
      atBlitGlow('#38bdf8', x, y, p.s * 2.1, .26 * fade);
      ctx.globalAlpha = .8 * fade; ctx.fillStyle = '#dbeafe';
      ctx.beginPath(); ctx.arc(x, y, Math.max(.8, p.s * .2), 0, 6.2832); ctx.fill();
    } else if (a.motes === 'spark') {
      atBlitGlow('#fde68a', x, y, p.s * 1.8, .22 * fade);
      ctx.globalAlpha = .9 * fade; ctx.strokeStyle = '#fffbeb';
      ctx.lineWidth = 1.2; ctx.beginPath();
      ctx.moveTo(x - p.s * .5, y); ctx.lineTo(x + p.s * .5, y);
      ctx.moveTo(x, y - p.s * .5); ctx.lineTo(x, y + p.s * .5); ctx.stroke();
    } else if (a.motes === 'qi') {
      ctx.globalAlpha = .55 * fade; ctx.strokeStyle = '#5eead4';
      ctx.lineWidth = 1.6; ctx.beginPath();
      ctx.arc(x, y, p.s * .9, p.rot + t * 2, p.rot + t * 2 + 2.2); ctx.stroke();
      atBlitGlow('#0ea5e9', x, y, p.s * 1.4, .16 * fade);
    } else {                                        // petal
      ctx.globalAlpha = .62 * fade; ctx.fillStyle = '#f9a8d4';
      ctx.save(); ctx.translate(x, y); ctx.rotate(p.rot + t * 1.4);
      ctx.beginPath(); ctx.ellipse(0, 0, p.s * .55, p.s * .26, 0, 0, 6.2832); ctx.fill();
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
  /* Vệt tốc độ: vạch dài song song hướng bay, mờ dần về hai đầu. */
  ctx.lineCap = 'round';
  for (let i = 0; i < c.streaks.length; i++) {
    const s = c.streaks[i], life = (t * s.v + s.x) % 1;
    const x = ((s.x + AT_DX * life * 1.8) % 1 + 1) % 1 * W;
    const y = ((s.y + AT_DY * life * 1.8) % 1 + 1) % 1 * H;
    const L = s.len * W;
    ctx.globalAlpha = s.a * Math.sin(Math.min(1, life) * Math.PI) * c.streakA;
    ctx.strokeStyle = a.glow; ctx.lineWidth = s.w;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - AT_DX * L, y - AT_DY * L); ctx.stroke();
  }
  ctx.restore();
}

/* ---------- 4. LỚP 1: NỀN PHONG CẢNH ---------- */
function atBackdrop(c, W, H, k) {
  const a = AT_AREAS[c.area], im = c.bg;
  /* Gradient dự phòng vẽ TRƯỚC: ảnh về trễ (hoặc thiếu file) thì nền vẫn đúng
     tông, không bao giờ thấy khung cảnh cũ xuyên qua. */
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, a.sky[0]); g.addColorStop(1, a.sky[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (!im) return;
  /* COVER + zoom tiến: ảnh luôn phủ kín dù khung 16:9 hay dọc, không bao giờ
     giãn méo vì chỉ dùng MỘT hệ số s cho cả hai trục. */
  const zoom = 1 + .08 * k;
  const s = Math.max(W / im.width, H / im.height) * zoom;
  const dw = im.width * s, dh = im.height * s;
  const dx = AT_DX * .035 * W * k, dy = AT_DY * .035 * H * k;
  ctx.drawImage(im, (W - dw) / 2 + dx, (H - dh) / 2 + dy, dw, dh);
}

/* ---------- 5. LỚP 3: PHƯƠNG TIỆN BAY CHÉO ---------- */
function atMountDraw(c, W, H, t, p) {
  const a = AT_AREAS[c.area], m = c.mount;
  const hh = Math.max(60, H * .40);
  /* Qũy đạo KÉO DÀI: điểm đến chỉ cách góc phải-trên ~1/10 khung nên linh bảo
     còn nhìn thấy rõ suốt đoạn mờ ra. Cho nó bay lọt hẳn ra ngoài ở p≈0.85 thì
     300ms cuối cắt cảnh trống rỗng, mất hẳn ấn tượng "phương tiện chở đi". */
  const q = Math.min(1, p);
  const e = q * q * (3 - 2 * q);                    // smoothstep: vút lên rồi lượn
  const x = W * (-.25 + 1.18 * e);
  const y = H * (1.24 - 1.22 * e) + Math.sin(t * 3.1) * H * .022;
  const rot = -.30 + Math.sin(t * 2.2) * .05;
  if (!m) {                                          // thiếu sprite: khối sáng bay
    atBlitGlow(a.glow, x, y, hh * .6, .5); return;
  }
  const dw = AT_CELL * (hh / AT_CELL) * (m.sw / AT_CELL), dh = hh;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot);
  /* ĐUÔI KHÍ: ba bóng mờ lùi theo hướng ngược lại + quầng sáng cộng hưởng. */
  const tx = -dw * .5, ty = dh * .42;
  for (let i = 3; i >= 1; i--) {
    ctx.globalAlpha = .055 * i;
    ctx.drawImage(m.im, m.sx, m.sy, m.sw, m.sh, tx - i * dw * .13, ty + i * dh * .06, dw, dh);
  }
  ctx.globalAlpha = 1;
  atBlitGlow(a.glow, tx - dw * .12, ty + dh * .10, hh * .42, .55);
  ctx.drawImage(m.im, m.sx, m.sy, m.sw, m.sh, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();
}

/* ---------- 6. LỚP 4: BANNER TÊN KHU ---------- */
function atRound(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
/* Cụm [icon][TÊN KHU] căn bằng TAY, không giao cho textAlign:'center':
   measureText cộng advance nguyên của emoji (đo thật 🏙️ = 41px) trong khi mực
   chỉ vẽ ~29px, nên cả dòng bị đẩy lệch phải ~26px và sát mép khung. Ở đây gán
   ctx.font TRƯỚC khi đo (sai thứ tự là measureText trả số của font cũ), đo riêng
   icon và chữ, rồi đặt cụm tại startX = cx - total/2. Chuồng chữ tự hạ theo tỉ lệ
   khi vẫn chật, nhưng chỉ SAU khi đã nới khung tới 92% chiều ngang khung hình. */
function atTitle(c, W, u) {
  const a = AT_AREAS[c.area], gap = 9 * u, pad = 20 * u, min = Math.max(11, 13 * u);
  const measure = fs => {
    ctx.font = '900 ' + Math.round(fs) + 'px ' + AT_FONT;
    const iw = ctx.measureText(a.icon).width, tw = ctx.measureText(a.title).width;
    return { fs: fs, iw: iw, tw: tw, w: iw + gap + tw };
  };
  ctx.save();                                    // chỉ đo: trả nguyên font cũ cho người vẽ
  let t = measure(30 * u);
  const bw = Math.max(Math.min(W * .86, 640 * u), Math.min(W * .92, t.w + pad * 2));
  for (let i = 0; i < 5 && t.w + pad * 2 > bw && t.fs > min; i++) {
    t = measure(Math.max(min, t.fs * (bw - pad * 2) / t.w));
  }
  ctx.restore();
  return { bw: bw, t: t };
}
function atBanner(c, W, H, alpha) {
  const a = AT_AREAS[c.area];
  const u = H / 600;                                  // mọi cỡ chữ theo chiều cao khung
  const fit = atTitle(c, W, u), bw = fit.bw, bh = 104 * u;
  const bx = (W - bw) / 2, by = (H - bh) / 2, x0 = W / 2 - fit.t.w / 2;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.shadowColor = 'rgba(0,0,0,.75)'; ctx.shadowBlur = 18 * u;
  const g = ctx.createLinearGradient(bx, by, bx, by + bh);
  g.addColorStop(0, 'rgba(6,20,26,.90)'); g.addColorStop(1, 'rgba(3,10,14,.94)');
  ctx.fillStyle = g; atRound(bx, by, bw, bh, 16 * u); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = a.glow; ctx.globalAlpha = alpha * .85; ctx.lineWidth = Math.max(1.2, 2 * u);
  atRound(bx + .5, by + .5, bw - 1, bh - 1, 16 * u); ctx.stroke();
  ctx.globalAlpha = alpha;
  /* Hai vệt cánh hai bên để dải banner không "nổi lềnh bềnh". */
  ctx.fillStyle = a.glow; ctx.globalAlpha = alpha * .5;
  ctx.fillRect(bx - 46 * u, by + bh / 2 - 1.5 * u, 40 * u, 3 * u);
  ctx.fillRect(bx + bw + 6 * u, by + bh / 2 - 1.5 * u, 40 * u, 3 * u);
  ctx.globalAlpha = alpha;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#8fd8bd';
  ctx.font = '800 ' + Math.round(11 * u) + 'px ' + AT_FONT;
  ctx.textAlign = 'center';
  ctx.fillText('CHUYỂN KHU', W / 2, by + 20 * u);
  ctx.fillStyle = '#fde047';
  ctx.textAlign = 'left';
  /* PHẢI gán font đúng bằng cỡ đã đo ở atTitle(): đo 30px mà vẽ bằng font còn
     sót của dòng trên (11px) thì chữ ngắn hơn chỗ trống → cả dải lệch trái. */
  ctx.font = '900 ' + Math.round(fit.t.fs) + 'px ' + AT_FONT;
  ctx.fillText(a.icon, x0, by + 48 * u);
  ctx.fillText(a.title, x0 + fit.t.iw + 9 * u, by + 48 * u);
  /* Dòng phụ vẫn căn giữa; co chữ nếu dài hơn chuồng (màn ngang hẹp). */
  ctx.fillStyle = '#cfeee2';
  let fsSub = Math.round(13 * u);
  ctx.font = '700 ' + fsSub + 'px ' + AT_FONT;
  while (fsSub > Math.round(8 * u) && ctx.measureText(a.sub).width > bw - 32 * u) {
    fsSub -= 1; ctx.font = '700 ' + fsSub + 'px ' + AT_FONT;
  }
  ctx.textAlign = 'center';
  ctx.fillText(a.sub, W / 2, by + 80 * u);
  ctx.restore();
}

/* ---------- 7. HÂM NÓNG ẢNH ---------- */
/* Lazy thuần có cái giá rõ: LẦN ĐẦU tiên vào mỗi khu (đúng lúc người chơi đang
   chờ) ảnh 150-230KB chưa kịp tải + giải mã nên chỉ thấy gradient. Vì vậy sau
   khi boot xong, nạp dần cả 9 ảnh — mỗi 1,2 giây MỘT ảnh, ưu tiên atlas linh bảo
   rồi nền của khu đang đứng. Nạp rải chứ không gọi một lượt: 7 nền 1600x900 là
   ~40MB bitmap, giải mã dồn trong một khung hình là mobile Chrome khựng hẳn. */
const AT_WARM = { on: false, q: [], last: 0 };
function atWarmKeys() {
  const cur = (typeof S !== 'undefined' && S && AT_AREAS[S.scene]) ? S.scene : 'WORLD';
  const keys = ['transMounts1', 'transMounts2', AT_AREAS[cur].bg];
  for (const a in AT_AREAS) if (AT_AREAS[a].bg !== AT_AREAS[cur].bg) keys.push(AT_AREAS[a].bg);
  return keys;
}
function atWarm(now) {
  if (!AT_WARM.on) {
    if (typeof assetsReady === 'undefined' || !assetsReady) return;
    AT_WARM.on = true; AT_WARM.q = atWarmKeys(); AT_WARM.last = now - 1200;
  }
  if (AT.cut || !AT_WARM.q.length) return;
  if (now - AT_WARM.last < 1200) return;
  AT_WARM.last = now;
  atImg(AT_WARM.q.shift());
}

/* ---------- 8. VÒNG ĐỜI ---------- */
function atStart(area, from) {
  AT.cut = {
    area: area, from: from, t0: performance.now(), bg: atImg(area && AT_AREAS[area].bg),
    mount: atMount(AT_AREAS[area]), motes: atSeed(AT_AREAS[area]), streaks: atStreaks(),
    streakA: 1, loaded: !!atImg(AT_AREAS[area].bg)
  };
  /* Ảnh chưa kịp về (lần đầu vào khu) thì nạp ngay, cắt cảnh sau sẽ có đủ lớp. */
  atImg('transMounts' + AT_AREAS[area].m[0]);
  try {
    if (typeof beep === 'function') { beep(150, 'sawtooth', .5, .05); beep(520, 'triangle', .35, .04); }
  } catch (e) {}
}
function atStep(now) {
  const c = AT.cut;
  if (!c) { AT.prev = S.scene; return; }
  const p = (now - c.t0) / AT_DUR;
  if (p >= 1) { AT.cut = null; AT.prev = S.scene; return; }
  if (!c.loaded) {                       // ảnh về giữa chừng -> nạp lại con trỏ
    c.bg = atImg(AT_AREAS[c.area].bg);
    c.mount = atMount(AT_AREAS[c.area]);
    if (c.bg) c.loaded = true;
  }
  /* Đang phim thì không cho đi tiếp: cùng cách Khu 5 giữ người chơi đứng yên
     giữa fade để vị trí lúc cảnh hiện ra không lộn xộn. */
  try { if (typeof resetInput === 'function') resetInput(); } catch (e) {}
}
function atDraw(now) {
  const c = AT.cut;
  if (!c) return;
  const W = cv.width, H = cv.height;
  if (!W || !H) return;
  const p = Math.min(1, (now - c.t0) / AT_DUR);
  const t = (now - c.t0) / 1000;
  const a = AT_AREAS[c.area];
  /* Fade vào từ cảnh thật -> nền phim -> fade ra về cảnh thật. Không dùng đen
     hoàn toàn vì người chơi cần thấy đích đến của mình. */
  const inA = p < AT_IN ? p / AT_IN : 1;
  const outA = p > AT_OUT ? 1 - (p - AT_OUT) / (1 - AT_OUT) : 1;
  const alpha = Math.max(0, Math.min(1, Math.min(inA, outA)));
  const k = Math.min(1, p / .92);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = alpha;
  atBackdrop(c, W, H, k);
  c.streakA = .55 + .45 * Math.sin(Math.PI * p);
  atParticles(c, W, H, t);
  ctx.drawImage(atVignette(W, H), 0, 0);
  /* Viền màu khu + chớp sáng lúc phương tiện vút qua giữa khung hình. */
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha * .16 * Math.sin(Math.PI * p);
  ctx.fillStyle = a.glow; ctx.fillRect(0, 0, W, H);
  ctx.restore();
  atMountDraw(c, W, H, t, p);
  atBanner(c, W, H, alpha);
  ctx.restore();
}

/* ---------- 9. MÓC NỐI (ADD-ONLY) ---------- */
/* V80 — CỬA CHẶN BANNER DOM: #banner (showBanner, khung tím .violet của Khu 5,
   Khu 3, Khu 4, Khu 8) là thẻ DOM nằm TRÊN #cv nên nó đè thẳng lên cắt cảnh.
   ipEnter() gọi showBanner ngay trong lượt update() đổi cảnh — tức sớm hơn một
   khung hình so với lúc atStart() kịp phát hiện S.scene khác — nên cửa chặn phải
   nhìn cả trạng thái CHỜ phim, không chỉ AT.cut. Lời banner được giữ lại và phát
   lại 120ms sau khi phim tắt hẳn (fade ra tính luôn), nhờ đó 3,2 giây tự tắt của
   banner bắt đầu từ lúc người chơi thực sự thấy cảnh mới. */
const AT_HOLD = { args: null, t: 0, el: null, play: null };
function atPending() {
  if (AT.cut) return true;
  if (typeof S === 'undefined' || !S) return false;
  return S.scene !== AT.prev && !!AT_AREAS[S.scene] && !!AT_AREAS[AT.prev];
}
function atDomOff() {
  const bn = AT_HOLD.el || (AT_HOLD.el = document.getElementById('banner'));
  if (bn && bn.className) bn.className = '';
}
function atGate(now) {
  if (atPending()) { atDomOff(); return; }
  if (!AT_HOLD.args || now - AT_HOLD.t < 120) return;
  const a = AT_HOLD.args; AT_HOLD.args = null;
  try { AT_HOLD.play.apply(null, a); } catch (e) {}
}
function atBannerHook() {
  if (window.__atBannerHook || typeof showBanner !== 'function') return;
  window.__atBannerHook = 1;
  const old = showBanner;
  AT_HOLD.play = old;
  showBanner = function (top, main, sub, cls) {
    if (!atPending()) return old.apply(this, arguments);
    AT_HOLD.args = [top, main, sub, cls];
    AT_HOLD.t = performance.now();
    atDomOff();
  };
}
atBannerHook();
if (typeof update === 'function' && !window.__atUpdHook) {
  window.__atUpdHook = 1;
  const _atOldUpd = update;
  update = function () {
    const now = performance.now();
    const sc = (typeof S !== 'undefined' && S) ? S.scene : null;
    /* Bắt mọi lối đổi cảnh: cả [E] cổng, Bản đồ dịch chuyển nhanh, lẫn script.
       Chỉ phim giữa 2 KHU LỚN — ra/vào phòng làm việc vẫn dùng fade ngắn sẵn có. */
    if (!AT.cut && sc !== AT.prev && AT_AREAS[sc] && AT_AREAS[AT.prev]) atStart(sc, AT.prev);
    AT.prev = sc;
    try { atStep(now); } catch (e) {}
    try { atWarm(now); } catch (e) {}
    try { atBannerHook(); atGate(now); } catch (e) {}
    return _atOldUpd.apply(this, arguments);
  };
}
if (typeof render === 'function' && !window.__atRenderHook) {
  window.__atRenderHook = 1;
  const _atOldRender = render;
  render = function () {
    _atOldRender.apply(this, arguments);
    try { atDraw(performance.now()); } catch (e) {}
  };
}
if (typeof doAction === 'function' && !window.__atActHook) {
  window.__atActHook = 1;
  const _atOldAct = doAction;
  doAction = function () { if (AT.cut) return; return _atOldAct.apply(this, arguments); };
}

/* ---------- MẶT NẠ DEVTOOLS ---------- */
window.AREA_TRANS = {
  areas: AT_AREAS, cut: function () { return AT.cut; },
  /* V80 cho các module khác hỏi: đang chiếu cắt cảnh (hoặc sắp chiếu) hay không.
     isPlaying() = phim ĐANG chạy kể cả fade ra; pending() = thêm cả tick đổi cảnh
     mà atStart() chưa kịp thấy. Banner giới thiệu khu phải đợi isPlaying() hết. */
  get active() { return !!AT.cut; },
  isPlaying: function () { return !!AT.cut; },
  pending: atPending,
  hold: function () { return AT_HOLD.args; },
  /* Giây còn lại của phim, 0 khi không có phim. */
  left: function () { return AT.cut ? Math.max(0, AT_DUR - (performance.now() - AT.cut.t0)) : 0; },
  /* Trạng thái hâm nóng để soi bằng console: {on, còn lại, giờ ảnh gần nhất}. */
  warm: function () { return { on: AT_WARM.on, left: AT_WARM.q.length, last: Math.round(AT_WARM.last) }; },
  /* Chơi thử một cắt cảnh tại chỗ (không đổi cảnh thật): AREA_TRANS.play('HELL') */
  play: function (area) { if (AT_AREAS[area]) atStart(area, S.scene); },
  stop: function () { AT.cut = null; },
  dur: AT_DUR
};
