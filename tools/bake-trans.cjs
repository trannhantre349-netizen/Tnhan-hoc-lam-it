#!/usr/bin/env node
/* ============================================================
   tools/bake-trans.cjs — V75 ẢNH NỀN + PHƯƠNG TIỆN CẮT CẢNH CHUYỂN KHU

   Chạy một lần khi artist đổi ảnh nguồn:
       node tools/bake-trans.cjs
       node tools/bake-trans.cjs --bg       ( chỉ 7 ảnh nền )
       node tools/bake-trans.cjs --mounts    ( chỉ 2 sheet phương tiện )
       node tools/bake-trans.cjs --crab      ( chỉ sheet 🦀 Xe Cua Công Nghệ )
       node tools/bake-trans.cjs --wheel     ( đĩa + phụ kiện VÒNG QUAY MAY MẮN )
       node tools/bake-trans.cjs --debug     ( ghép nền hồng soi viền )

   NGUỒN (assets/img/, đều là WebP lossless đổi tên .png, 2720x1530 = 16:9):
     bg_trans_khu{1,2,4,5,6,7,8}_*.png   7 phong cảnh toàn khung
     transition_mounts_1.png             4 xe: ô-tô tương lai, moto bay,
                                         xe ngựa cánh thiên thần, thuyền mái chùa
     transition_mounts_2.png             3 xe: khoan Địa Ngục, phi kiếm, xe cứu thương

   ĐÍCH (assets/img/baked/):
     bg_trans_khuN_*.png   1600x900 WebP lossy q=82 đổi tên .png. Ảnh nguồn
                           4,5MB/ảnh bất chấp 7 ảnh = 32MB nằm chết trong
                           PRECACHE và mỗi ảnh giải mã thành ~16,7MB bitmap
                           thường trú (7 ảnh = ~117MB) — mobile Chrome sẽ ném
                           khỏi cache rồi giải mã lại ngay giữa cắt cảnh, tức
                           khớp đúng chỗ cần 60fps. Bản bake ~300KB/ảnh, vẫn
                           nét trên màn 1080p vì cắt cảnh chỉ hiện ~2 giây.
     trans_mounts_1.png    2048x512 = 4 ô 512x512, trans_mounts_2.png
                           1536x512 = 3 ô. Tẩy nền trắng bằng flood-fill từ
                           biên (khép kín nên không thủng vào trong thân xe),
                           feather 2px, giữ nguyên tỉ lệ, CĂN GIỮA trục x và
                           neo ĐÁY cụm cách đáy ô 16px. PNG thật có kênh alpha.
     crab_car.png          V76: 1536x512 = 3 ô 512x512 cho 🦀 Xe Cua Công Nghệ
                           (js/crab-car.js) — cùng khuôn tẩy nền/căn đáy ở trên,
                           cột 1 mặt trước, cột 2 mặt sau, cột 3 trở ngang phải.

   Vì sao không key nền lúc chạy: assets.js ghi rõ Chrome mở game bằng file:///
   cấm đọc pixel ảnh cùng đĩa (tainted canvas) nên mọi khử nền làm ngoại tuyến.
   ============================================================ */
const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');
const jpeg = require('jpeg-js');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'assets', 'img');
const OUT = path.join(SRC, 'baked');
const argv = process.argv.slice(2);
const DEBUG = argv.includes('--debug');
const only = argv.find(a => a === '--bg' || a === '--mounts' || a === '--crab' || a === '--wheel');

/* ---------- nền ---------- */
const BG = [
  ['bg_trans_khu1_world.png', 1600],
  ['bg_trans_khu2_street.png', 1600],
  ['bg_trans_khu4_heaven.png', 1600],
  ['bg_trans_khu5_zen.png', 1600],
  ['bg_trans_khu6_hell.png', 1600],
  ['bg_trans_khu7_xianxia.png', 1600],
  ['bg_trans_khu8_graveyard.png', 1600]
];
const BG_Q = 82;

/* ---------- phương tiện: sheet -> số ô dự kiến ---------- */
const MOUNTS = [
  ['transition_mounts_1.png', 4, 'trans_mounts_1.png'],
  ['transition_mounts_2.png', 3, 'trans_mounts_2.png']
];
/* V76: 🦀 XE CUA CÔNG NGHỆ — assets/img/crab_car.png lưới 1 hàng x 3 CỘT THẬT
   (đo ngoại tuyến: 3 cụm nối liền 777x567 / 776x537 / 830x562, mọi cụm còn lại
   <=4px do nén lossy). Cột 1 = mặt trước (đi xuống), cột 2 = mặt sau (đi lên),
   cột 3 = trở ngang phải (lật ctx.scale(-1,1) khi sang trái) -> đúng thứ tự
   blobs() sắp theo x0, nên đi chung khuôn MOUNTS, chỉ khác cờ chạy. */
const CRAB = ['crab_car.png', 3, 'crab_car.png'];
/* V81: VÒNG QUAY MAY MẮN (js/lucky-wheel.js).
   - đĩa: 2048x2048 nền TRẮNG, mực tròn 1845px ĐÃ căn sẵn tâm 1024 (đo ngoại
     tuyến), 8 quạt vách ở bội số 45° tính từ 12h. Không đi qua bakeSheet():
     cụm "không-nền" của nó là 1 khối liền nên ô nào cũng dính mép ảnh.
   - phụ kiện: sheet 1 hàng x 3 cột (kim chỉ / nút tâm hoa sen / hộp quà) ->
     dùng đúng khuôn bakeSheet như CRAB. */
const WHEEL_DISC = ['lucky_wheel_disc.png', 'lucky_wheel_disc.png', 512, 6];
const WHEEL_PARTS = ['lucky_wheel_parts.png', 3, 'lucky_wheel_parts.png'];
const CELL = 512, CELL_PAD = 16, FIT = 470;

async function readRGBA(f) {
  const buf = fs.readFileSync(f);
  if (buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP') {
    const mod = await import('@jsquash/webp/decode.js');
    const wasmPath = path.join(__dirname, 'node_modules', '@jsquash', 'webp', 'codec', 'dec', 'webp_dec.wasm');
    await mod.init(new WebAssembly.Module(fs.readFileSync(wasmPath)));
    const img = await mod.default(buf);
    return { w: img.width, h: img.height, d: Buffer.from(img.data) };
  }
  if (buf.readUInt32BE(0) === 0x89504e47) { const p = PNG.sync.read(buf); return { w: p.width, h: p.height, d: p.data }; }
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    const j = jpeg.decode(buf, { useTArray: true, toRGBA32: true });
    return { w: j.width, h: j.height, d: Buffer.from(j.data) };
  }
  throw new Error('định dạng ảnh lạ: ' + f);
}

let encReady = false;
async function encodeWebP(d, w, h, quality) {
  const mod = await import('@jsquash/webp/encode.js');
  if (!encReady) {
    /* Không init() trần: bộ nạp wasm của gói này gọi fetch() khi không được đưa
       module sẵn → Node bật nguyên REQUEST_FAILED. Đọc webp_enc_simd.wasm từ đĩa
       y như bên giải mã. */
    const dir = path.join(__dirname, 'node_modules', '@jsquash', 'webp', 'codec', 'enc');
    const f = fs.existsSync(path.join(dir, 'webp_enc_simd.wasm')) ? 'webp_enc_simd.wasm' : 'webp_enc.wasm';
    await mod.init(new WebAssembly.Module(fs.readFileSync(path.join(dir, f))));
    encReady = true;
  }
  const buf = await mod.default({ data: d, width: w, height: h }, { quality: quality, method: 6 });
  return Buffer.from(buf);
}

/* Box filter có trọng số (lấy mẫu mỗi 2px vì ảnh nguồn nét đều, tránh quét
   cả 2720 cột cho một điểm ảnh đích). */
function resize(im, tw) {
  const th = Math.max(1, Math.round(im.h * tw / im.w));
  const out = Buffer.alloc(tw * th * 4);
  const sx = im.w / tw, sy = im.h / th;
  for (let y = 0; y < th; y++) {
    const y0 = Math.floor(y * sy), y1 = Math.min(im.h, Math.ceil((y + 1) * sy));
    for (let x = 0; x < tw; x++) {
      const x0 = Math.floor(x * sx), x1 = Math.min(im.w, Math.ceil((x + 1) * sx));
      let r = 0, g = 0, b = 0, n = 0;
      for (let yy = y0; yy < y1; yy += 2) for (let xx = x0; xx < x1; xx += 2) {
        const i = (yy * im.w + xx) * 4; r += im.d[i]; g += im.d[i + 1]; b += im.d[i + 2]; n++;
      }
      const o = (y * tw + x) * 4;
      out[o] = Math.round(r / n); out[o + 1] = Math.round(g / n); out[o + 2] = Math.round(b / n); out[o + 3] = 255;
    }
  }
  return { w: tw, h: th, d: out };
}

/* ---------- tẩy nền trắng cho sheet phương tiện ---------- */
const WHITE_MIN = 236, WHITE_SUM = 60, SOFT = 2, SOFT_K = 255 / 55;

function isWhite(im, x, y) {
  const i = (y * im.w + x) * 4, r = im.d[i], g = im.d[i + 1], b = im.d[i + 2];
  return Math.min(r, g, b) >= WHITE_MIN && (255 - r) + (255 - g) + (255 - b) <= WHITE_SUM;
}

/* Nền = mọi pixel trắng nối được với BIÊN ảnh. Thân xe màu kem/vàng sáng vẫn
   sống vì flood-fill không lọt qua được viền tối bao quanh từng cụm. */
function backgroundMask(im) {
  const n = im.w * im.h, bg = new Uint8Array(n), q = new Int32Array(n);
  let head = 0, tail = 0;
  const seed = (i, x, y) => {
    if (bg[i] || !isWhite(im, x, y)) return;
    bg[i] = 1; q[tail++] = i;
  };
  for (let x = 0; x < im.w; x++) { seed(x, x, 0); seed((im.h - 1) * im.w + x, x, im.h - 1); }
  for (let y = 0; y < im.h; y++) { seed(y * im.w, 0, y); seed(y * im.w + im.w - 1, im.w - 1, y); }
  while (head < tail) {
    const i = q[head++], x = i % im.w;
    if (x > 0 && !bg[i - 1]) seed(i - 1, x - 1, (i - x + 1) / im.w - 1);
    if (x < im.w - 1 && !bg[i + 1]) seed(i + 1, x + 1, (i - x - 1) / im.w + 1);
    if (i >= im.w && !bg[i - im.w]) seed(i - im.w, x, (i - im.w) / im.w | 0);
    if (i < n - im.w && !bg[i + im.w]) seed(i + im.w, x, (i + im.w) / im.w | 0);
  }
  /* 2 vòng feather: alpha tỉ lệ độ lệch trắng -> viền mờ, không răng cưa. */
  const keep = new Uint8Array(n), seen = Uint8Array.from(bg);
  for (let ring = 0; ring < SOFT; ring++) {
    const frontier = [];
    for (let i = 0; i < n; i++) {
      if (seen[i] || keep[i]) continue;
      const x = i % im.w;
      let adj = false;
      if (x > 0 && (bg[i - 1] || keep[i - 1])) adj = true;
      if (!adj && x < im.w - 1 && (bg[i + 1] || keep[i + 1])) adj = true;
      if (!adj && i >= im.w && (bg[i - im.w] || keep[i - im.w])) adj = true;
      if (!adj && i < n - im.w && (bg[i + im.w] || keep[i + im.w])) adj = true;
      if (adj) frontier.push(i);
    }
    for (const i of frontier) {
      const mn = Math.min(im.d[i * 4], im.d[i * 4 + 1], im.d[i * 4 + 2]);
      keep[i] = Math.min(255, Math.round((255 - mn) * SOFT_K));
      seen[i] = 1;
    }
  }
  return { bg, keep };
}

/* Các cụm không-nền, giữ cụm >= 0,15% diện tích cụm lớn nhất (bỏ quầng nén rời). */
function blobs(im, mask) {
  const n = im.w * im.h, lab = new Int32Array(n).fill(-1), st = new Int32Array(n);
  const out = [];
  let id = 0;
  for (let i = 0; i < n; i++) {
    if (mask.bg[i] || lab[i] >= 0) continue;
    let sp = 0, cnt = 0, x0 = im.w, y0 = im.h, x1 = -1, y1 = -1;
    st[sp++] = i; lab[i] = id;
    while (sp) {
      const p = st[--sp], x = p % im.w, y = (p - x) / im.w;
      cnt++;
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
      const nb = [];
      if (x > 0) nb.push(p - 1);
      if (x < im.w - 1) nb.push(p + 1);
      if (p >= im.w) nb.push(p - im.w);
      if (p < n - im.w) nb.push(p + im.w);
      for (const q of nb) if (!mask.bg[q] && lab[q] < 0) { lab[q] = id; st[sp++] = q; }
    }
    out.push({ n: cnt, x0, y0, x1, y1, id });
    id++;
  }
  const top = Math.max(...out.map(b => b.n));
  return out.filter(b => b.n >= top * .15).sort((a, b) => a.x0 - b.x0);
}

/* Nội suy bilinear trên RGBA TIÊN NHÂN rồi chia lại alpha — tránh viền xám. */
function sample(d, W, fx, fy) {
  const x = Math.max(0, Math.min(W - 1.001, fx)) | 0;
  return x;
}
function blit(im, mask, blob, out, cellIdx) {
  const sw = blob.x1 - blob.x0 + 1, sh = blob.y1 - blob.y0 + 1;
  const k = Math.min(FIT / sw, FIT / sh);
  const dw = Math.max(1, Math.round(sw * k)), dh = Math.max(1, Math.round(sh * k));
  const tx = Math.round((CELL - dw) / 2), ty = CELL - CELL_PAD - dh;
  const cx = cellIdx * CELL;
  for (let dy = 0; dy < dh; dy++) {
    const sy0 = blob.y0 + (dy / dh) * sh, sy1 = blob.y0 + ((dy + 1) / dh) * sh;
    for (let dx = 0; dx < dw; dx++) {
      const sx0 = blob.x0 + (dx / dw) * sw, sx1 = blob.x0 + ((dx + 1) / dw) * sw;
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      for (let yy = Math.floor(sy0); yy < Math.max(Math.floor(sy0) + 1, Math.ceil(sy1)); yy++) {
        for (let xx = Math.floor(sx0); xx < Math.max(Math.floor(sx0) + 1, Math.ceil(sx1)); xx++) {
          const i = yy * im.w + xx, m = mask.bg[i] ? 0 : (mask.keep[i] || 255);
          const al = m / 255;
          r += im.d[i * 4] * al; g += im.d[i * 4 + 1] * al; b += im.d[i * 4 + 2] * al; a += m; n++;
        }
      }
      if (!n || a <= 1) continue;
      const al = (a / n) / 255;
      const o = ((ty + dy) * out.width + (cx + tx + dx)) * 4;
      const da = out.data[o + 3] / 255, na = al + da * (1 - al);
      for (let c = 0; c < 3; c++) {
        const src = (c === 0 ? r : c === 1 ? g : b) / n + (da > 0 ? out.data[o + c] * da : 0);
        out.data[o + c] = na > 0 ? Math.round(src / na) : 0;
      }
      out.data[o + 3] = Math.round(na * 255);
    }
  }
  return { dw, dh };
}

/* Đĩa tròn: flood-fill biên + feather như sheet, nhưng đóng gói CĂN GIỮA ô vuông
   và cắt theo vòng tròn — 4 góc vuông của ảnh nguồn trắng sát mép tròn nên chỉ
   tẩy nền là còn viền trắng mỏng quanh đĩa khi ghép lên nền tối. */
async function bakeDisc(cfg) {
  const [f, dst, side, margin] = cfg;
  const src = path.join(SRC, f);
  if (!fs.existsSync(src)) { console.log('BỎ QUA (thiếu nguồn): ' + f); return; }
  const im = await readRGBA(src);
  const mask = backgroundMask(im);
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) {
    const i = y * im.w + x;
    if (mask.bg[i] && !mask.keep[i]) continue;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (x1 < 0) { console.log('!! ' + f + ': cả ảnh là nền trắng'); return; }
  const iw = x1 - x0 + 1, ih = y1 - y0 + 1, avail = side - margin * 2;
  const k = Math.min(avail / iw, avail / ih), step = Math.max(1, Math.floor(1 / k));
  const out = new PNG({ width: side, height: side });
  const ccx = side / 2, ccy = side / 2, rad = (Math.max(iw, ih) * k) / 2 + .75;
  for (let oy = 0; oy < side; oy++) {
    const dy = oy - ccy, syC = y0 + ih / 2 + dy / k;
    for (let ox = 0; ox < side; ox++) {
      const dx = ox - ccx;
      if (dx * dx + dy * dy > rad * rad) continue;
      const sxC = x0 + iw / 2 + dx / k;
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      for (let yy = 0; yy < step; yy++) for (let xx = 0; xx < step; xx++) {
        const sx = Math.min(im.w - 1, Math.max(0, Math.round(sxC - (step - 1) / 2 + xx)));
        const sy = Math.min(im.h - 1, Math.max(0, Math.round(syC - (step - 1) / 2 + yy)));
        const i = sy * im.w + sx, al = mask.bg[i] ? 0 : (mask.keep[i] || 255);
        r += im.d[i * 4] * al; g += im.d[i * 4 + 1] * al; b += im.d[i * 4 + 2] * al; a += al; n++;
      }
      if (!n || a <= 0) continue;
      const o = (oy * side + ox) * 4;
      out.data[o] = Math.round(r / a); out.data[o + 1] = Math.round(g / a);
      out.data[o + 2] = Math.round(b / a); out.data[o + 3] = Math.round(a / n);
    }
  }
  fs.writeFileSync(path.join(OUT, dst), PNG.sync.write(out));
  console.log('ĐĨA  ' + dst.padEnd(30) + im.w + 'x' + im.h + ' mực ' + iw + 'x' + ih +
    ' -> ' + side + 'x' + side + ' r=' + rad.toFixed(1) + ' bước ' + step + 'x' + step + '  ' +
    (fs.statSync(path.join(OUT, dst)).size / 1024).toFixed(0) + 'KB');
  if (DEBUG) debugPng(out, path.join(ROOT, 'tmp', 'dbg_' + dst));
}

function debugPng(p, file) {
  const d = Buffer.from(p.data);
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3] / 255;
    d[i] = Math.round(d[i] * a + 255 * (1 - a));
    d[i + 1] = Math.round(d[i + 1] * a + 40 * (1 - a));
    d[i + 2] = Math.round(d[i + 2] * a + 200 * (1 - a));
    d[i + 3] = 255;
  }
  const q = new PNG({ width: p.width, height: p.height }); q.data = d;
  fs.writeFileSync(file, PNG.sync.write(q));
}

/* Một sheet 1 hàng x N cột: tẩy nền biên -> cắt cụm -> đóng ô CELL vuông. */
async function bakeSheet(cfg) {
  const [f, expect, dst] = cfg;
  const src = path.join(SRC, f);
  if (!fs.existsSync(src)) { console.log('BỎ QUA (thiếu nguồn): ' + f); return; }
  const im = await readRGBA(src);
  const mask = backgroundMask(im);
  const bs = blobs(im, mask);
  if (bs.length !== expect) {
    console.log('!! ' + f + ': tìm thấy ' + bs.length + ' cụm, dự kiến ' + expect +
      ' — ' + bs.map(b => b.n + '@x' + b.x0).join(', '));
  }
  const out = new PNG({ width: CELL * bs.length, height: CELL });
  const rects = [];
  for (let i = 0; i < bs.length; i++) {
    const r = blit(im, mask, bs[i], out, i);
    rects.push(i + ':' + (i * CELL) + ',' + bs[i].x0 + '-' + bs[i].x1 + ' -> ' + r.dw + 'x' + r.dh);
  }
  fs.writeFileSync(path.join(OUT, dst), PNG.sync.write(out));
  console.log('XE   ' + dst.padEnd(30) + out.width + 'x' + out.height + '  ' + bs.length + ' ô  ' +
    (fs.statSync(path.join(OUT, dst)).size / 1024).toFixed(0) + 'KB');
  console.log('     ' + rects.join(' | '));
  if (DEBUG) debugPng(out, path.join(ROOT, 'tmp', 'dbg_' + dst));
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });

  if (only === '--crab') { await bakeSheet(CRAB); return; }
  if (only === '--wheel') { await bakeDisc(WHEEL_DISC); await bakeSheet(WHEEL_PARTS); return; }

  if (only !== '--mounts') {
    for (const [f, tw] of BG) {
      const src = path.join(SRC, f);
      if (!fs.existsSync(src)) { console.log('BỎ QUA (thiếu nguồn): ' + f); continue; }
      const im = await readRGBA(src);
      const small = resize(im, tw);
      const bytes = await encodeWebP(small.d, small.w, small.h, BG_Q);
      fs.writeFileSync(path.join(OUT, f), bytes);
      console.log('NỀN  ' + f.padEnd(30) + im.w + 'x' + im.h + ' -> ' + small.w + 'x' + small.h +
        '  ' + (fs.statSync(src).size / 1048576).toFixed(2) + 'MB -> ' + (bytes.length / 1024).toFixed(0) + 'KB');
    }
  }

  if (only !== '--bg') { for (const s of MOUNTS) await bakeSheet(s); }
})().catch(e => { console.error(e); process.exit(1); });
