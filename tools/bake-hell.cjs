#!/usr/bin/env node
/* ============================================================
   tools/bake-hell.cjs — V36 KHU 6 ĐỊA NGỤC TRẦN NHÂN
   Chạy một lần khi artist đổi ảnh nguồn:
       node tools/bake-hell.cjs
       node tools/bake-hell.cjs --debug   ( ảnh ghép nền hồng để mắt thường soi )

   Nguồn (assets/img/, đều là WebP lossy đổi tên .png — 1024x572, nền trắng):
     demon_players_sheet.png  lưới 5 cột x 2 hàng (hàng 0 Quỷ Nam, 1 Quỷ Nữ)
     hell_npcs_sheet.png      lưới 4 cột x 2 hàng (Ma Trơi, Tiểu Quỷ / Quỷ Vương, Vạc)
     hell_st1..5.png          5 TRẠM IT SUPPORT ÂM PHỦ (V41), mỗi trạm một ảnh
   Đích (assets/img/baked/):
     hell_demon_sheet.png  750x356, ô 150x178 — ĐÚNG BẰNG grid của sheet người
                           (baked/male_sprites.png) nên skins.js vẽ bằng cùng
                           công thức SK_GEO, chỉ khác HÀNG. Bàn chân mọi ô nằm
                           tại dòng 171 (FOOT=172), thân cao 158px như người thường.
     hell_npcs.png         1024x572, ô 256x286 giữ nguyên tỉ lệ gốc, căn giữa
                           trục x và neo đáy tại dòng 278 để hell.js tự co theo
                           từng loại mà không lệch chân.
     hell_bg.png           1024x572, nền Địa Ngục chuyển từ WebP sang PNG thật
                           để offline/PWA đọc được và không lem thêm khi vẽ.
     cloud_wisps.png       704x384 (V54), 4 bông mây lưới 2x2 ô 352x192 CĂN
                           GIỮA cả hai trục + blur alpha 2px. Nguồn 1376x768.
     hell_st1..5.png       5 trạm, GIỮ NGUYÊN khổ ảnh nguồn (không cắt ô, không
                           dời cụm) — hell.js tự neo ĐÁY ảnh xuống mặt sàn và
                           tự co theo chiều cao trạm. Xem bakeFlat() bên dưới.

   Node không có bộ giải mã WebP builtin, nên ảnh RIFF/WEBP đi qua wasm của
   @jsquash/webp (devDependency trong tools/, không nằm trong gói game).
   ============================================================ */
const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');
const jpeg = require('jpeg-js');

const ROOT = path.join(__dirname, '..');
const DEBUG = process.argv.includes('--debug');

/* Nền trắng đóng gói: ba kênh đều rất sáng VÀ tổng lệch trắng nhỏ. Ngưỡng
   rộng vì nguồn là WebP lossy — quầng nén quanh tóc/sừng lem tới 240+. */
const WHITE_MIN = 205, WHITE_SUM = 150;
const SOFT = 2, SOFT_K = 255 / 60;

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

/* ---------- 1. Tẩy nền: flood-fill từ 4 biên của TỪNG Ô + làm mịn viền 2px ----------
   Seed theo ô (không theo cả ảnh) để quầng trắng giữa hai nhân vật không
   thông được sang nhau. */
function cutCell(im, x0, y0, cw, ch) {
  const W = im.w, d = im.d;
  const isWhite = (x, y) => {
    const i = (y * W + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2];
    return Math.min(r, g, b) >= WHITE_MIN && (255 - r) + (255 - g) + (255 - b) <= WHITE_SUM;
  };
  const n = cw * ch, bg = new Uint8Array(n), keep = new Uint8Array(n), q = new Int32Array(n);
  let head = 0, tail = 0;
  const seed = (i) => {
    if (bg[i]) return;
    if (isWhite(x0 + i % cw, y0 + ((i - i % cw) / cw))) { bg[i] = 1; q[tail++] = i; }
  };
  for (let x = 0; x < cw; x++) { seed(x); seed((ch - 1) * cw + x); }
  for (let y = 0; y < ch; y++) { seed(y * cw); seed(y * cw + cw - 1); }
  while (head < tail) {
    const i = q[head++], x = i % cw;
    if (x > 0) seed(i - 1);
    if (x < cw - 1) seed(i + 1);
    if (i >= cw) seed(i - cw);
    if (i < n - cw) seed(i + cw);
  }
  /* Hai vòng kề nền: alpha tỉ lệ với độ lệch trắng -> viền mờ dần thay vì cắt
     răng cưa. keep=0 nghĩa là nét đặc (alpha 255 ở bước sau). Vòng sau được
     tính từ nền GỐC cộng vòng feather trước, nhưng pixel feather không bao giờ
     bị đánh lại thành nền nên makeLayer() vẫn đọc được alpha của nó. */
  const seen = Uint8Array.from(bg);
  for (let ring = 0; ring < SOFT; ring++) {
    const frontier = [];
    for (let i = 0; i < n; i++) {
      if (seen[i]) continue;
      const x = i % cw;
      let adj = false;
      if (x > 0 && (bg[i - 1] || keep[i - 1])) adj = true;
      if (!adj && x < cw - 1 && (bg[i + 1] || keep[i + 1])) adj = true;
      if (!adj && i >= cw && (bg[i - cw] || keep[i - cw])) adj = true;
      if (!adj && i < n - cw && (bg[i + cw] || keep[i + cw])) adj = true;
      if (adj) frontier.push(i);
    }
    for (const i of frontier) {
      const s = (y0 + ((i - i % cw) / cw)) * W + (x0 + i % cw);
      const mn = Math.min(d[s * 4], d[s * 4 + 1], d[s * 4 + 2]);
      keep[i] = Math.min(255, Math.max(keep[i], Math.round((255 - mn) * SOFT_K)));
      seen[i] = 1;
    }
  }
  return { bg, keep };
}

/* ---------- 2. Cụm lớn nhất trong ô = nhân vật (bỏ nhãn chữ, vệt nén rời) ---------- */
function biggestBlob(cut, cw, ch) {
  const { bg, keep } = cut;
  const lab = new Int32Array(cw * ch).fill(-1), st = new Int32Array(cw * ch);
  let best = null, id = 0;
  for (let i = 0; i < cw * ch; i++) {
    if (bg[i] || keep[i] || lab[i] >= 0) continue;
    const cid = id++;
    let sp = 0, n = 0, bx0 = cw, by0 = ch, bx1 = -1, by1 = -1;
    st[sp++] = i; lab[i] = cid;
    while (sp) {
      const p = st[--sp], x = p % cw, y = (p - x) / cw;
      n++;
      if (x < bx0) bx0 = x; if (x > bx1) bx1 = x;
      if (y < by0) by0 = y; if (y > by1) by1 = y;
      const nb = [];
      if (x > 0) nb.push(p - 1);
      if (x < cw - 1) nb.push(p + 1);
      if (p >= cw) nb.push(p - cw);
      if (p < cw * ch - cw) nb.push(p + cw);
      for (const q2 of nb) if (!bg[q2] && lab[q2] < 0) { lab[q2] = cid; st[sp++] = q2; }
    }
    if (!best || n > best.n) best = { n, bx0, by0, bx1, by1, cid };
  }
  return best;
}

/* Lớp RGBA của ô: màu nguyên bản, alpha = 255 cho nét đặc, = mức feather cho
   viền sát nền. PHẢI cộng (x0,y0) khi đọc nguồn — cutCell trả mặt nạ theo ô
   nhưng bộ nhớ đệm layer chỉ rộng cw×ch, nên thiếu offset là mọi ô bị tô bằng
   màu của ô (0,0) (bài học 2026-11-12: Quỷ Vương + Tiểu Quỷ ra bóng xanh lơ
   Ma Trơi, còn nền trắng của ô gốc biến thành thân trắng viền dày). */
function makeLayer(im, x0, y0, cw, ch, cut) {
  const W = im.w, d = im.d;
  const lay = new Float64Array(cw * ch * 4);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const i = y * cw + x, o = i * 4, s = ((y0 + y) * W + (x0 + x)) * 4;
    if (cut.bg[i]) continue;
    lay[o] = d[s]; lay[o + 1] = d[s + 1]; lay[o + 2] = d[s + 2];
    lay[o + 3] = cut.keep[i] > 0 ? cut.keep[i] : 255;
  }
  return lay;
}

function sample(lay, cw, ch, fx, fy) {
  const x = Math.max(0, Math.min(cw - 1.001, fx)), y = Math.max(0, Math.min(ch - 1.001, fy));
  const x0 = x | 0, y0 = y | 0, tx = x - x0, ty = y - y0;
  const at = (px, py) => { const o = (py * cw + px) * 4; return [lay[o], lay[o + 1], lay[o + 2], lay[o + 3]]; };
  const a = at(x0, y0), b = at(x0 + 1, y0), c = at(x0, y0 + 1), e = at(x0 + 1, y0 + 1);
  const out = [0, 0, 0, 0];
  for (let k = 0; k < 4; k++) out[k] = (a[k] * (1 - tx) + b[k] * tx) * (1 - ty) + (c[k] * (1 - tx) + e[k] * tx) * ty;
  return out;
}

/* ---------- 3. Thu phóng NGƯỢC theo alpha tiên nhân ----------
   Vét nguồn chưa nhân alpha rồi nội suy sẽ viền xám quanh sừng/đuôi, nên mọi
   mẫu ảnh đều nhân màu với alpha trước khi cộng, và chia lại sau khi ghi. */
function blitCell(out, cellX, cellY, CW, CH, foot, lay, cw, ch, blob, fitH) {
  const sw = blob.bx1 - blob.bx0 + 1, sh = blob.by1 - blob.by0 + 1;
  const k = fitH ? fitH / sh : 1;
  const dw = Math.max(1, Math.round(sw * k)), dh = Math.max(1, Math.round(sh * k));
  const tlX = Math.round((CW - dw) / 2), tlY = foot - 1 - (dh - 1);
  for (let dy = 0; dy < dh; dy++) {
    for (let dx = 0; dx < dw; dx++) {
      const gx = tlX + dx, gy = tlY + dy;
      if (gx < 0 || gx >= CW || gy < 0 || gy >= CH) continue;
      const s = sample(lay, cw, ch, blob.bx0 + (dx + 0.5) / k, blob.by0 + (dy + 0.5) / k);
      const al = s[3] / 255;
      if (al <= 0.004) continue;
      const o = ((cellY + gy) * out.width + (cellX + gx)) * 4;
      const da = out.data[o + 3] / 255, na = al + da * (1 - al);
      for (let c = 0; c < 3; c++) {
        const src = s[c] * al, dst = out.data[o + c] * da;
        out.data[o + c] = na > 0 ? Math.round((src + dst) / na) : 0;
      }
      out.data[o + 3] = Math.round(na * 255);
    }
  }
  return { dw, dh };
}

async function bake(srcRel, outRel, cols, rows, CW, CH, foot, fitH, minPx) {
  const src = path.join(ROOT, srcRel), out = path.join(ROOT, outRel);
  const im = await readRGBA(src);
  const W = im.w, H = im.h;
  console.log('\n' + path.basename(src) + ' ' + W + 'x' + H + ' -> ' + path.basename(outRel) +
    '  lưới ' + cols + 'x' + rows + ' ô ' + CW + 'x' + CH);
  const png = new PNG({ width: CW * cols, height: CH * rows });
  const lines = [];
  for (let r = 0; r < rows; r++) {
    const y0 = Math.round(r * H / rows), ch = Math.round((r + 1) * H / rows) - y0;
    for (let c = 0; c < cols; c++) {
      const x0 = Math.round(c * W / cols), cw = Math.round((c + 1) * W / cols) - x0;
      const cut = cutCell(im, x0, y0, cw, ch);
      const blob = biggestBlob(cut, cw, ch);
      if (!blob || blob.n < minPx) {
        console.error('  Ô r' + r + 'c' + c + ' KHÔNG thấy nhân vật (px=' + (blob ? blob.n : 0) + ')');
        process.exit(1);
      }
      const lay = makeLayer(im, x0, y0, cw, ch, cut);
      const g = blitCell(png, c * CW, r * CH, CW, CH, foot, lay, cw, ch, blob, fitH);
      lines.push(`r${r}c${c} nguồn ${blob.bx1 - blob.bx0 + 1}x${blob.by1 - blob.by0 + 1} px=${blob.n} -> ${g.dw}x${g.dh} @đáy${foot - 1}`);
    }
  }
  console.log(lines.map(s => '  ' + s).join('\n'));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, PNG.sync.write(png, { deflateLevel: 9 }));
  console.log('  đã ghi ' + path.relative(ROOT, out) + ' ' + png.width + 'x' + png.height);
  if (DEBUG) {
    const p = path.join(ROOT, 'tmp', 'hell', path.basename(outRel).replace('.png', '_debug.png'));
    fs.mkdirSync(path.dirname(p), { recursive: true });
    const dbg = new PNG({ width: png.width, height: png.height });
    for (let i = 0; i < png.width * png.height; i++) {
      const a = png.data[i * 4 + 3] / 255;
      dbg.data[i * 4] = Math.round(255 * a + 255 * (1 - a));
      dbg.data[i * 4 + 1] = Math.round(40 * a);
      dbg.data[i * 4 + 2] = Math.round(180 * a + 255 * (1 - a));
      dbg.data[i * 4 + 3] = 255;
    }
    fs.writeFileSync(p, PNG.sync.write(dbg));
    console.log('  ảnh soi: ' + path.relative(ROOT, p));
  }
}

/* ---------- 4. TRẠM ÂM PHỦ: tẩy nền trắng TOÀN ẢNH, GIỮ NGUYÊN KHUNG ----------
   Khác hai sheet ở trên (cắt ô rồi dời cụm lớn nhất vào giữa), 5 trạm
   hell_st1..5 PHẢI giữ đúng bố cục Artist vẽ — mạch ảnh, dây cáp, nhân vật
   trong trạm nằm so le nhau, dời về tâm ô là hỏng hết cảnh. Nên ảnh ra cùng
   khổ ảnh nguồn, chỉ kênh alpha đổi. Flood-fill chạy trên cả ảnh: seed đúng
   4 biên, feather 2px y hệt hai sheet.
   SCRIPT IN ra "nền trắng còn sót" = số pixel đặc mà vẫn gần trắng. Nếu con
   số này lớn và nằm KÍN trong nét vẽ (không thông ra biên) thì đó là nền thật
   bị kẹt — ví dụ khoảng trống giữa các vòng dây cáp trạm 1. Với loại này ta
   truyền pocketMin > 0: tẩy thêm mọi cụm trắng thuần có diện tích >= pocketMin
   mà flood-fill biên không với tới.
   CHIỀU NGƯỢC: trạm 4 có đĩa hào quang trắng tinh quanh server, trạm 2 có quầng
   đèn lồng — đó là NÉT VẼ thật, truyền pocketMin (hoặc truyền 0) là thủng hiệu
   ứng, nên hai trạm đó để mặc định. */
async function bakeFlat(srcRel, outRel, pocketMin) {
  const src = path.join(ROOT, srcRel), out = path.join(ROOT, outRel);
  const im = await readRGBA(src);
  const W = im.w, H = im.h, d = im.d;
  const cut = cutCell(im, 0, 0, W, H);

  /* Nhãn cụm trắng thuần CHƯA bị flood-fill biên với tới = nền kẹt trong nét. */
  const kill = new Uint8Array(W * H);
  let killed = 0;
  const pockets = [];
  if (pocketMin > 0) {
    const isW = (i) => {
      const o = i * 4, r = d[o], g = d[o + 1], b = d[o + 2];
      return Math.min(r, g, b) >= WHITE_MIN && (255 - r) + (255 - g) + (255 - b) <= WHITE_SUM;
    };
    const seen = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) {
      if (cut.bg[i] || !isW(i) || seen[i]) continue;
      const comp = [];
      let n = 0, px0 = W, py0 = H, px1 = -1, py1 = -1;
      comp.push(i); seen[i] = 1;
      for (let h = 0; h < comp.length; h++) {
        const p = comp[h], x = p % W, y = (p - x) / W;
        n++;
        if (x < px0) px0 = x; if (x > px1) px1 = x;
        if (y < py0) py0 = y; if (y > py1) py1 = y;
        const nb = [];
        if (x > 0) nb.push(p - 1);
        if (x < W - 1) nb.push(p + 1);
        if (p >= W) nb.push(p - W);
        if (p < W * H - W) nb.push(p + W);
        for (const q2 of nb) if (!cut.bg[q2] && !seen[q2] && isW(q2)) { seen[q2] = 1; comp.push(q2); }
      }
      if (n >= pocketMin) {
        pockets.push(n + '@' + px0 + ',' + py0 + ' ' + (px1 - px0 + 1) + 'x' + (py1 - py0 + 1));
        killed += n;
        for (const p of comp) kill[p] = 1;
      }
    }
  }

  const png = new PNG({ width: W, height: H });
  let op = 0, pocket = 0, bx0 = W, by0 = H, bx1 = -1, by1 = -1;
  for (let i = 0; i < W * H; i++) {
    if (cut.bg[i] || kill[i]) continue;
    const o = i * 4;
    const a = cut.keep[i] > 0 ? cut.keep[i] : 255;
    png.data[o] = d[o]; png.data[o + 1] = d[o + 1]; png.data[o + 2] = d[o + 2]; png.data[o + 3] = a;
    op++;
    const x = i % W, y = (i - x) / W;
    if (x < bx0) bx0 = x; if (x > bx1) bx1 = x;
    if (y < by0) by0 = y; if (y > by1) by1 = y;
    const mn = Math.min(d[o], d[o + 1], d[o + 2]);
    if (a === 255 && mn >= WHITE_MIN && (255 - d[o]) + (255 - d[o + 1]) + (255 - d[o + 2]) <= WHITE_SUM) pocket++;
  }
  if (!op) { console.error('  ' + path.basename(srcRel) + ': KHÔNG có nét nào — ảnh trắng toàn bộ'); process.exit(1); }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, PNG.sync.write(png, { deflateLevel: 9 }));
  console.log('\n' + path.basename(srcRel) + ' ' + W + 'x' + H + ' -> ' + path.relative(ROOT, out));
  console.log('  đặc ' + op + ' px (' + (100 * op / (W * H)).toFixed(1) + '% ảnh) · bbox ' +
    (bx1 - bx0 + 1) + 'x' + (by1 - by0 + 1) + ' @(' + bx0 + ',' + by0 + ')' +
    ' · trắng sót ' + pocket + ' px (' + (100 * pocket / op).toFixed(2) + '% nét)');
  if (pocketMin > 0) console.log('  tẩy nền kẹt ' + killed + ' px' +
    (pockets.length ? ' — ' + pockets.join(' | ') : ' (không cụm nào >= ' + pocketMin + ' px)'));
  if (DEBUG) {
    const p = path.join(ROOT, 'tmp', 'hell', path.basename(outRel).replace('.png', '_debug.png'));
    fs.mkdirSync(path.dirname(p), { recursive: true });
    const dbg = new PNG({ width: W, height: H });
    for (let i = 0; i < W * H; i++) {
      const a = png.data[i * 4 + 3] / 255;
      dbg.data[i * 4] = Math.round(png.data[i * 4] * a + 255 * (1 - a));
      dbg.data[i * 4 + 1] = Math.round(png.data[i * 4 + 1] * a);
      dbg.data[i * 4 + 2] = Math.round(png.data[i * 4 + 2] * a + 255 * (1 - a));
      dbg.data[i * 4 + 3] = 255;
    }
    fs.writeFileSync(p, PNG.sync.write(dbg));
    console.log('  ảnh soi: ' + path.relative(ROOT, p));
  }
}

/* ---------- 5. V44: 5 QUỶ GIAO VIỆC (hell_job_npcs.png) ----------
   Ảnh nguồn 1024x434 có 5 nhân vật KHÔNG cách đều (khe trắng giữa 2 con chỉ
   4px, con 1 rộng 220px) nên chia lưới đều 5 cột sẽ cắt cụt con số 1 và 5.
   Vì vậy cắt theo DẢI CỘT đo từ profile mực (biên đặt giữa khe hẹp nhất),
   còn ẢNH RA vẫn đúng yêu cầu: lưới đều 5 cột x 1 hàng, neo đáy chân.
   Khác bake(): lấy bbox HỢP NHẤT mọi nét đặc trong dải thay vì cụm to nhất,
   để sừng / đuôi / vũ khí rời khỏi thân không bị bỏ lại ngoài ô.
   hell.js phải biết kích thước NÉT của từng ô để co về chiều cao mong muốn
   mà không lệch chân, nên hàm này in bảng "cN nét WxH" — chép vào HL_JINK. */
/* ybands (V61): cắt theo NHIỀU HÀNG. Mặc định = cả ảnh (1 hàng) nên 6 lệnh gọi
   cũ không đổi một pixel. Với xianxia_players_sheet thì BẮT BUỘC phải truyền:
   hai hàng người đứng sát nhau tới mức dải cột đo theo cả ảnh bị dính thành
   3 cụm 496-242-487px (tmp/v61-band.cjs), còn đo riêng từng hàng ra đúng 5 cụm
   sạch, khe hẹp nhất 11px — nên mỗi hàng có bộ xbands riêng. */
async function bakeCells(srcRel, outRel, xbands, CW, CH, foot, fitH, ybands) {
  const src = path.join(ROOT, srcRel), out = path.join(ROOT, outRel);
  const im = await readRGBA(src);
  const W = im.w, H = im.h;
  const rows = ybands || [[0, H - 1]];
  /* xbands có thể là lưới [[x0,x1],...] dùng chung mọi hàng (6 lệnh gọi cũ)
     hoặc MẢNG THEO HÀNG [[[..],[..]], [[..],[..]]] — phân biệt bằng phần tử
     đầu của dải đầu tiên, không phân biệt bằng độ dài mảng. */
  const perRow = Array.isArray(xbands[0][0]);
  const cols = perRow ? xbands[0].length : xbands.length;
  const png = new PNG({ width: CW * cols, height: CH * rows.length });
  const lines = [];
  for (let r = 0; r < rows.length; r++) {
    const bands = perRow ? xbands[r] : xbands;
    const y0 = rows[r][0], ch = rows[r][1] - y0 + 1;
    for (let c = 0; c < bands.length; c++) {
      const x0 = bands[c][0], cw = bands[c][1] - x0 + 1;
      const cut = cutCell(im, x0, y0, cw, ch);
      let bx0 = cw, bx1 = -1, by0 = ch, by1 = -1, n = 0;
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
        if (cut.bg[y * cw + x]) continue;
        n++;
        if (x < bx0) bx0 = x; if (x > bx1) bx1 = x;
        if (y < by0) by0 = y; if (y > by1) by1 = y;
      }
      if (!n) { console.error('  Ô r' + r + 'c' + c + ' trắng toàn bộ — sai dải cột?'); process.exit(1); }
      const lay = makeLayer(im, x0, y0, cw, ch, cut);
      /* fitH (V55): co nét về chiều cao đó TRƯỚC KHI ghi, dùng cho các sheet mà
         nét cao gần bằng cả ảnh nguồn (3 sheet thời tiết: mực 511-641px trong ảnh
         768px) — nếu không thì ô ra phải cao 680px, tốn bộ nhớ đệm vô ích.
         Bỏ trống (=0) thì giữ nguyên tỉ lệ gốc như hell_job_npcs. */
      const g = blitCell(png, c * CW, r * CH, CW, CH, foot, lay, cw, ch, { bx0, by0, bx1, by1 }, fitH || 0);
      lines.push('  ' + (rows.length > 1 ? 'r' + r + 'c' + c : 'c' + c) + ' nét ' + g.dw + 'x' + g.dh +
        '  (nguồn ' + (bx1 - bx0 + 1) + 'x' + (by1 - by0 + 1) + ' @' + (x0 + bx0) + ',' + (y0 + by0) + ') px=' + n);
    }
  }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, PNG.sync.write(png, { deflateLevel: 9 }));
  console.log('\n' + path.basename(src) + ' ' + W + 'x' + H + ' -> ' + path.relative(ROOT, out) +
    '  lưới ' + cols + ' cột' + (rows.length > 1 ? ' x ' + rows.length + ' hàng' : '') + ' ô ' + CW + 'x' + CH + ' chân=' + foot);
  console.log(lines.join('\n'));
  if (DEBUG) {
    const p = path.join(ROOT, 'tmp', 'hell', path.basename(outRel).replace('.png', '_debug.png'));
    fs.mkdirSync(path.dirname(p), { recursive: true });
    const dbg = new PNG({ width: png.width, height: png.height });
    for (let i = 0; i < png.width * png.height; i++) {
      const a = png.data[i * 4 + 3] / 255;
      dbg.data[i * 4] = Math.round(255 * a + 255 * (1 - a));
      dbg.data[i * 4 + 1] = Math.round(40 * a);
      dbg.data[i * 4 + 2] = Math.round(180 * a + 255 * (1 - a));
      dbg.data[i * 4 + 3] = 255;
    }
    fs.writeFileSync(p, PNG.sync.write(dbg));
    console.log('  ảnh soi: ' + path.relative(ROOT, p));
  }
}

/* ---------- 6. V54: MÂY BỒNG BỀNH (cloud_wisps.png) ----------
   Nguồn WebP VP8X 1376x768, lưới 2 hàng x 2 cột trên nền trắng thuần.
   Khác bake(): mây là cả một dải xơ mỏng, "cụm to nhất" chỉ là một bông trong
   4-5 bông của cùng một đám nên bỏ qua biggestBlob() và lấy bbox HỢP NHẤT mọi
   nét (giống bakeCells). Cũng không neo chân: mây trôi tự do, ô ra CĂN GIỮA
   cả hai trục để cloud-vfx.js chỉ cần vẽ tâm sprite đúng toạ độ đám mây.

   Sau khi blit còn một lớp LÀM MỀM: flood-fill cắt ngang phần viền trắng mờ
   của bông mây nên mép ra rất gãy, nhìn như sticker hơn là mây. Hạ nguồn
   688x384 xuống 352x192 (bilinear của blitCell) rồi box-blur alpha 2px theo
   kiểu PREMULTIPLIED — trung bình cả màu nhân alpha rồi chia lại, nếu không
   mépcloud sẽ hút màu nền trong suốt (a=0) thành quầng xám đục. */
function blurCells(png, cols, rows, CW, CH, R) {
  if (!R) return;
  const W = png.width, src = Buffer.from(png.data), dst = png.data;
  const box = 2 * R + 1;
  for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) {
    const X0 = cx * CW, Y0 = cy * CH;
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      const gx = X0 + x, gy = Y0 + y;
      let ar = 0, ag = 0, ab = 0, aa = 0;
      for (let j = -R; j <= R; j++) {
        const sy = gy + j; if (sy < Y0 || sy >= Y0 + CH) continue;
        for (let i = -R; i <= R; i++) {
          const sx = gx + i; if (sx < X0 || sx >= X0 + CW) continue;
          const o = (sy * W + sx) * 4, a = src[o + 3];
          aa += a; if (!a) continue;
          ar += src[o] * a; ag += src[o + 1] * a; ab += src[o + 2] * a;
        }
      }
      const o = (gy * W + gx) * 4, na = Math.round(aa / (box * box));
      if (na <= 0) { dst[o + 3] = 0; continue; }
      dst[o] = Math.round(ar / aa); dst[o + 1] = Math.round(ag / aa); dst[o + 2] = Math.round(ab / aa);
      dst[o + 3] = na;
    }
  }
}

async function bakeWisp(srcRel, outRel, cols, rows, CW, CH, blurR) {
  const src = path.join(ROOT, srcRel), out = path.join(ROOT, outRel);
  const im = await readRGBA(src);
  const W = im.w, H = im.h;
  const png = new PNG({ width: CW * cols, height: CH * rows });
  const lines = [];
  for (let r = 0; r < rows; r++) {
    const y0 = Math.round(r * H / rows), ch = Math.round((r + 1) * H / rows) - y0;
    for (let c = 0; c < cols; c++) {
      const x0 = Math.round(c * W / cols), cw = Math.round((c + 1) * W / cols) - x0;
      const before = (() => { let n = 0; for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
        const s = ((y0 + y) * W + (x0 + x)) * 4, mn = Math.min(im.d[s], im.d[s + 1], im.d[s + 2]);
        if (!(mn >= WHITE_MIN && (255 - im.d[s]) + (255 - im.d[s + 1]) + (255 - im.d[s + 2]) <= WHITE_SUM)) n++;
      } return n; })();
      const cut = cutCell(im, x0, y0, cw, ch);
      let bx0 = cw, bx1 = -1, by0 = ch, by1 = -1, n = 0;
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
        if (cut.bg[y * cw + x]) continue;
        n++;
        if (x < bx0) bx0 = x; if (x > bx1) bx1 = x;
        if (y < by0) by0 = y; if (y > by1) by1 = y;
      }
      if (!n) { console.error('  Ô r' + r + 'c' + c + ' trắng toàn bộ sau flood-fill'); process.exit(1); }
      const lay = makeLayer(im, x0, y0, cw, ch, cut);
      const sw = bx1 - bx0 + 1, sh = by1 - by0 + 1;
      const fitH = Math.max(1, Math.round(sh * Math.min(1, CW / sw, CH / sh)));
      const g = blitCell(png, c * CW, r * CH, CW, CH, Math.round((CH + fitH) / 2), lay, cw, ch, { bx0, by0, bx1, by1 }, fitH);
      lines.push('  r' + r + 'c' + c + ' nét ' + (bx1 - bx0 + 1) + 'x' + (by1 - by0 + 1) +
        ' @(' + (x0 + bx0) + ',' + (y0 + by0) + ') giữ ' + n + '/' + before + ' px (' +
        (100 * n / Math.max(1, before)).toFixed(0) + '%) -> ' + g.dw + 'x' + g.dh + ' giữa ô ' + CW + 'x' + CH);
    }
  }
  blurCells(png, cols, rows, CW, CH, blurR);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, PNG.sync.write(png, { deflateLevel: 9 }));
  console.log('\n' + path.basename(src) + ' ' + W + 'x' + H + ' -> ' + path.relative(ROOT, out) +
    '  lưới ' + cols + 'x' + rows + ' ô ' + CW + 'x' + CH + ' (cloud-vfx cắt cw=width/2, ch=height/2)' +
    ' · blur ' + blurR + 'px');
  console.log(lines.join('\n'));
  if (DEBUG) {
    const p = path.join(ROOT, 'tmp', 'hell', path.basename(outRel).replace('.png', '_debug.png'));
    fs.mkdirSync(path.dirname(p), { recursive: true });
    const dbg = new PNG({ width: png.width, height: png.height });
    for (let i = 0; i < png.width * png.height; i++) {
      const a = png.data[i * 4 + 3] / 255;
      dbg.data[i * 4] = Math.round(png.data[i * 4] * a + 60 * (1 - a));
      dbg.data[i * 4 + 1] = Math.round(png.data[i * 4 + 1] * a + 200 * (1 - a));
      dbg.data[i * 4 + 2] = Math.round(png.data[i * 4 + 2] * a + 90 * (1 - a));
      dbg.data[i * 4 + 3] = 255;
    }
    fs.writeFileSync(p, PNG.sync.write(dbg));
    console.log('  ảnh soi: ' + path.relative(ROOT, p));
  }
}

/* ---------- 7. NỀN: CHỈ ĐỔI CONTAINER WebP -> PNG ----------
   Ảnh nền cảnh KHÔNG tẩy nền (nét kín tới tận biên) nên giữ nguyên từng
   pixel, chỉ ghi lại để offline/PWA đọc được — tách ra thành hàm vì V61 có
   hai ảnh nền (địa ngục + tông môn) thay vì khối code lặp. */
async function copyAsPng(srcRel, outRel) {
  const im = await readRGBA(path.join(ROOT, srcRel));
  const png = new PNG({ width: im.w, height: im.h });
  png.data = Buffer.from(im.d);
  const out = path.join(ROOT, outRel);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, PNG.sync.write(png, { deflateLevel: 9 }));
  console.log('\nđã ghi ' + path.relative(ROOT, outRel) + ' ' + im.w + 'x' + im.h + ' (nền, giữ nguyên)');
}

(async () => {
  /* fitH=158 đúng bằng SK_GEO.BODY của sheet người -> Quỷ cao ngang người,
     skSheetChibi() không phải đổi một con số nào. */
  await bake('assets/img/demon_players_sheet.png', 'assets/img/baked/hell_demon_sheet.png',
    5, 2, 150, 178, 172, 158, 4000);
  /* Ô NPC giữ nguyên tỉ lệ gốc (fitH=0) — hell.js tự co theo từng loại. */
  await bake('assets/img/hell_npcs_sheet.png', 'assets/img/baked/hell_npcs.png',
    4, 2, 256, 286, 278, 0, 2500);
  /* V41: 5 TRẠM IT SUPPORT ÂM PHỦ — ảnh rời, giữ nguyên khổ, chỉ tẩy nền trắng.
     pocketMin=1 riêng trạm 1: nền trắng kẹt trong các vòng dây cáp dưới gầm bàn.
     V48:hell_st6 là Cổng TƯỜNG LỬA của Trạm 5 — cùng quy tắc, vẽ bằng IMG.hellSt6
     thay cho khung chữ nhật vector tạm trong js/hell.js. */
  for (let i = 1; i <= 6; i++)
    await bakeFlat('assets/img/hell_st' + i + '.png', 'assets/img/baked/hell_st' + i + '.png', i === 1 ? 1 : 0);
  /* V43: CỔNG VÀO ĐỊA NGỤC ở cuối Phố Ngoài — cùng quy tắc bakeFlat (giữ nguyên
     khổ, chỉ đổi kênh alpha). hell.js neo ĐÁY bbox xuống mặt sàn vỉa hè nên chỉ
     cần chép bbox log này in ra vào HL_GATE.box. */
  await bakeFlat('assets/img/hell_gate.png', 'assets/img/baked/hell_gate.png', 0);
  /* V44: 5 QUỶ GIAO VIỆC đứng cạnh 5 trạm Âm Phủ — dải cột đo bằng profile mực
     (tools/_inspect_job.cjs), ô 224x304 vì nét to nhất 220x295. */
  await bakeCells('assets/img/hell_job_npcs.png', 'assets/img/baked/hell_job_npcs.png',
    [[0, 254], [255, 408], [409, 613], [614, 800], [801, 1023]], 224, 304, 300);
  /* V45: CỔNG LÊN THIÊN ĐÀNG ở Khu Trung Tâm — cùng quy tắc bakeFlat như cổng
     hell_gate: giữ nguyên khổ, flood-fill nền trắng từ 4 biên + feather 2px.
     Nguồn là WebP lossless mang đuôi .png nên đi qua readRGBA (wasm).
     heaven.js neo ĐÁY bbox xuống mặt đất, vì vậy bbox in ra ở đây là số liệu
     duy nhất cần chép vào HG_GATE_BOX. */
  await bakeFlat('assets/img/heaven_gate.png', 'assets/img/baked/heaven_gate.png', 0);
  /* V47: 4 TRẠM CÔNG NGHỆ XU HƯỚNG mới (Kiểm Duyệt AI · Thợ Săn Scam · Tường
     Lửa DDoS · Xoay Mạch Định Tuyến) — cùng quy tắc bakeFlat: giữ nguyên khổ
     1024x1024, flood-fill nền trắng từ 4 biên + feather 2px. Nguồn là WebP
     VP8X mang đuôi .png nên đi qua readRGBA (wasm). mg-trends.js neo ĐÁY bbox
     xuống mặt đất nên bbox in ra ở đây là số liệu phải chép vào MGT_BOX. */
  for (const k of ['ai_audit', 'antiscam', 'firewall', 'routing'])
    await bakeFlat('assets/img/station_' + k + '.png', 'assets/img/baked/station_' + k + '.png', 0);
  /* V50: ĐỒ TRANG TRÍ GIÁNG SINH (1 hàng × 2 cột trên nền trắng thuần):
     cột 0 = Cây Thông Noel, cột 1 = Người Tuyết. Flood-fill tẩy nền từ 4 biên
     của TỪNG Ô + feather 2px giống hai sheet Quỷ/NPC. Nguồn WebP VP8X
     1376x768 (đo bằng tools/_v50_probe.cjs): cây thông mực 141..611 ×
     48..700, người tuyết 822..1222 × 143..623 → chia đôi tại x=688 là mỗi ô
     một món, không cụm nào cắt ngang. Ô ra 256x280, nét cao 260px neo ĐÁY tại
     dòng 272 nên weather-noel.js chỉ việc hạ đáy sprite xuống điểm chân. */
  await bake('assets/img/xmas_props.png', 'assets/img/baked/xmas_props.png',
    2, 1, 256, 280, 272, 260, 3000);
  /* V55: 3 SHEET ĐỒ TRANG TRÍ THEO THỜI TIẾT (mỗi file 1 hàng × 2 cột, WebP
     VP8X 1376x768). Profile cột (tools/_v55_probe.cjs): hai vật cách nhau một
     khe trắng thông từ 608..703 (matrix tới 735) nên chia đôi tại 688 là mỗi
     ô đúng một món, không cụm nào bị cắt.
     Dùng bakeCells CHỨ KHÔNG bake(): biggestBlob() của bake() chỉ giữ cụm đặc
     to nhất, mà các sheet này có chi tiết RỜI bắt buộc phải giữ — vịt con đứng
     cạnh giá ô (mưa), mảnh vỡ nổi quanh khối lập phương (matrix), cánh diều
     + cột biển của xe kem (nắng). bakeCells lấy bbox HỢP NHẤT nên còn đủ.
     fitH=260: mực cao 511..641px trong ảnh 768px, co về 260px để runtime vẽ
     ra 82..105px vẫn nét, và sheet chỉ 544x280 thay vì 544x680.
     foot=272/CH=280 → FOOT = 0.9714 y hệt xmasProps, wxProps dùng chung một
     phép hạ đáy. */
  for (const k of ['sunny', 'rain', 'matrix'])
    await bakeCells('assets/img/weather_' + k + '_props.png',
      'assets/img/baked/weather_' + k + '_props.png', [[0, 687], [688, 1375]], 272, 280, 272, 260);
  /* V54: 4 BÔNG MÂY cho js/cloud-vfx.js — lưới 2x2 đúng như ảnh nguồn, ô ra
     352x192 CĂN GIỮA (mây không có "chân"), blur 2px cho mềm viền. Sheet
     704x384 nên runtime cắt bằng cw = img.width / 2, ch = img.height / 2. */
  await bakeWisp('assets/img/cloud_wisps.png', 'assets/img/baked/cloud_wisps.png',
    2, 2, 352, 192, 2);
  /* V58: 3 SHEET VẬT PHẨM CẦM TAY CỦA NPC (1344x756, WebP lossy mang đuôi .png)
     — ô ra 112x104, nét cao 96px neo ĐÁY tại dòng 102. Đáy nét chính là TUẦN
     TỰ: ô = cán dù cong, món = đáy ly que / cán quạt / đế bảng — nên runtime
     chỉ cần hạ đáy sprite xuống điểm bàn tay, không phải dò bbox.
     bakeCells chứ không bake(): biggestBlob() sẽ cắt rời mảnh vỡ quanh khối dữ
     liệu và que kem khỏi cốc. Dải cột đo từ profile mực (tools/_v58_probe.cjs):
       ô dù 48..332 | 368..653 | 689..974 | 1011..1296 -> lưới ĐỀU 336px, cắt 336/672/1008
       nắng 132..403 | 567..776 | 952..1213            -> lưới ĐỀU 448px, cắt 448/896
       matrix 74..458 | ~913 | 964..1237               -> LỆCH (món 1 tràn qua 448),
                                          cắt theo khe trắng: 488 (459..516) và 940 (914..963)
     fitH=96 đồng cao từng món để weather-noel.js nhân một hệ số duy nhất. */
  await bakeCells('assets/img/npc_rain_umbrellas.png', 'assets/img/baked/npc_rain_umbrellas.png',
    [[0, 335], [336, 671], [672, 1007], [1008, 1343]], 112, 104, 102, 96);
  await bakeCells('assets/img/npc_sun_items.png', 'assets/img/baked/npc_sun_items.png',
    [[0, 447], [448, 895], [896, 1343]], 112, 104, 102, 96);
  await bakeCells('assets/img/npc_matrix_items.png', 'assets/img/baked/npc_matrix_items.png',
    [[0, 487], [488, 939], [940, 1343]], 112, 104, 102, 96);
  /* V59: SHEET ĐỒ CẦM TAY NOEL (1344x756, WebP lossless mang đuôi .png) — cùng
     khuôn ô 112x104 / nét cao 96 neo đáy dòng 102 với 3 sheet V58 nên
     weather-noel.js dùng chung một công thức ghim vào bàn tay. Profile mực
     (tools/_v59_probe.cjs): 119..267 | 406..629 | 735..930 | 1047..1256 — bốn
     dải nằm GỌN trong lưới đều 336px (cắt 336/672/1008), không phải cắt theo
     khe trắng như matrix. Chiều cao nguồn 227..261px → fitH=96 đồng bộ 4 món. */
  await bakeCells('assets/img/npc_xmas_items.png', 'assets/img/baked/npc_xmas_items.png',
    [[0, 335], [336, 671], [672, 1007], [1008, 1343]], 112, 104, 102, 96);
  /* V60: SHEET NPC HD (npc_chibi_hd.png — WebP lossless 1344x756, lưới 2 hàng x
     4 cột = 8 tạo hình trên nền trắng thuần). Dùng bake() chứ không bakeCells()
     và đúng bộ thông số của sheet Quỷ V36, vì ô PHẢI trùng khổ SK_GEO
     (150x178, thân 158, bàn chân dòng 172): skins.js vẽ NPC bằng chính công
     thức skSheetChibi(), chỉ khác ô nguồn.
     Profile mực (tmp/v60-probe.cjs): mỗi ô đúng MỘT cụm đặc — bbox hợp nhất ==
     cụm to nhất, 0% nét rời — nên biggestBlob() của bake() không cắt mất chi
     tiết nào. Mực cao 312..336px trong hàng 378px → fitH=158 co về đúng chiều
     cao thân người; ô rộng nhất 218px × 0.5 = 109px vẫn gọn trong ô 150. */
  await bake('assets/img/npc_chibi_hd.png', 'assets/img/baked/npc_chibi_hd.png',
    4, 2, 150, 178, 172, 158, 4000);
  /* ============================================================
     V61 — KHU 7 TÔNG MÔN TU TIÊN (4 ảnh nguồn WebP lossy 1344x756)
     ============================================================ */
  /* 1) 2 HÀNG x 5 CỘT người hóa thân: hàng 0 Kiếm Tu Nam, hàng 1 Tiên Nữ,
     cột 4 = ngự phi kiếm. Ô RA PHẢI TRÚNG SK_GEO (150x178, thân 158, chân
     dòng 172) y hệt hell_demon_sheet để skSheetChibi() chỉ đổi ảnh + hàng.
     bakeCells chứ không bake(): biggestBlob() bỏ lại vệt linh khí và mảnh
     kiếm rời (tmp/v61-grid.cjs đo bằng lưới đều: ô có tới 78 cụm, cụm to chỉ
     ăn 97% nét). Dải cột phải đo RIÊNG TỪNG HÀNG (tmp/v61-band.cjs): gom cả
     ảnh thì hai người cạnh nhau dính thành cụm 496px, còn tách hàng ra đúng
     5 cụm sạch, khe hẹp nhất 11px. */
  await bakeCells('assets/img/xianxia_players_sheet.png', 'assets/img/baked/xianxia_players.png',
    [
      [[0, 244], [245, 551], [552, 820], [821, 1026], [1027, 1343]],
      [[0, 283], [284, 549], [550, 798], [799, 1046], [1047, 1343]]
    ], 150, 178, 172, 158, [[0, 385], [386, 755]]);
  /* 2) 1 HÀNG x 4 CỘT TRẠM: Tiên Ông Chưởng Môn · Tiểu Linh Hồ · Lò Luyện Đan
     · Trận Pháp Ngự Kiếm. bakeCells vì cột 2 có 153 cụm (quả hồ lô treo rời)
     và cột 3 là 7 thanh kiếm bay tách hẳn trận đồ — biggestBlob() chỉ giữ lại
     ~84-91% nét. Dải cột từ tmp/v61-probe.cjs: 47..305 | 334..672 | 703..973 |
     1016..1291 — con 2 RỘNG 339px tràn ra ngoài lưới đều 336px nên phải cắt
     theo khe trắng chứ không chia đều. Ô 300x290, fitH 270 (rộng nhất sau co
     336x316 -> 287px vẫn gọn trong ô). */
  await bakeCells('assets/img/xianxia_npcs_sheet.png', 'assets/img/baked/xianxia_npcs.png',
    [[35, 317], [322, 684], [691, 985], [1004, 1303]], 300, 290, 286, 270);
  /* 3) 1 HÀNG x 4 CỘT PHÁP BẢO cầm tay: Phi kiếm mini · Hồ lô · Phất trần ·
     Quạt lông vũ. Giữ đúng khuôn ô 112x104 / nét cao 96 neo đáy dòng 102 của
     ba sheet V58 + sheet Noel V59 để weather-noel.js dùng chung một phép ghim
     bàn tay. Dải cột 79..316 | 380..648 | 701..961 | 1037..1270; mép phải dải
     cuối đặt ở 1274 để loại đốm nhiễu 1px tại x=1277 (kẻo bbox hợp nhất bị
     lệch tâm 3px). */
  await bakeCells('assets/img/npc_xianxia_items.png', 'assets/img/baked/npc_xianxia_items.png',
    [[67, 328], [368, 660], [689, 973], [1025, 1274]], 112, 104, 102, 96);
  /* 4) NỀN Khu 7: chỉ đổi container WebP -> PNG, KHÔNG flood-fill (biên ảnh
     chỉ 8.7% trắng — cả khung cảnh núi-non-cầu-vồng đã kín nét). */
  await copyAsPng('assets/img/xianxia_bg.png', 'assets/img/baked/xianxia_bg.png');
  await copyAsPng('assets/img/hell_bg.png', 'assets/img/baked/hell_bg.png');
  /* V62: SƠN MÔN TU TIÊN ở Khu 1 — cùng quy tắc bakeFlat như heaven_gate: giữ
     nguyên khổ 1024x1024, flood-fill nền trắng từ 4 biên + feather 2px. bbox
     nét in ra dưới đây là số liệu duy nhất xianxia.js chép vào XX_GATE_INK. */
  await bakeFlat('assets/img/xianxia_gate.png', 'assets/img/baked/xianxia_gate.png', 0);
  /* ============================================================
     V65 — 5 PHÁP BẢO CỦA TÀNG BẢO CÁC (xianxia_shop_items.png)
     WebP lossless VP8X 1376x768 mang đuôi .png, NỀN TRẮNG THUẦN
     (4 góc 252..255) và 5 món KHÔNG chạm nhau — khe trắng hẹp nhất
     36px, mép ô sát nét nhất 5px — nên flood-fill theo biên TỪNG Ô
     an toàn, không cụm nào thông sang cụm bên cạnh.
     Profile mực (tmp/v65-probe.cjs):
       c0 208x231 @(56,260)   đá linh khí      | c1 227x216 @(314,265) đan dược
       c2 222x199 @(579,273)  hồ lô đan điền   | c3 227x219 @(843,268) bí kíp
       c4 226x241 @(1105,254) thanh phi kiếm
     bakeCells chứ không bake(): c3 có mảnh văng/linh khí rời quanh quyển
     sách và c4 có quầng kiếm khí tách rời lưỡi kiếm — biggestBlob() sẽ ăn
     mất 3-8% nét. Dải cột cắt giữa khe trắng, fitH=96 (khuôn của 4 sheet
     cầm tay V58/V59) co món cao nhất (241px) xuống 96px: ô 112x108, món
     NGANG NHẤT là hồ lô (222x199) ra đúng 107px — để 96 chứ không 100 vì
     với 100px nó phình tới 112px = sát khít mép ô.
     foot=104 neo ĐÁY từng món xuống cùng một đường chân (chân đá 490,
     đáy hồ lô 471, mũi kiếm 494 — lệch nhau tới 23px nguồn) nên
     xianxia-shop.js chỉ cần vẽ nguyên ô, không dò bbox.
     ẢNH RA 560x108 = 1 hàng x 5 cột, runtime cắt cw = img.width / 5. */
  await bakeCells('assets/img/xianxia_shop_items.png', 'assets/img/baked/xianxia_shop_items.png',
    [[0, 288], [289, 559], [560, 821], [822, 1087], [1088, 1375]], 112, 108, 104, 96);
  /* ============================================================
     V66 — 4 ĐỒNG MÔN PHI HÀNH (xianxia_disciples_fly.png)
     WebP lossy 1376x768 mang đuôi .png, NỀN TRẮNG THUẦN (4 góc 252..255).
     Profile mực (tmp/v66-probe.cjs):
       chạy cột 44..363(320) | 381..700(320) | 735..1038(304) | 1070..1322(253)
       khe trắng giữa các con chỉ 17 / 34 / 31px — lưới đều 344px cắt LÏ thân
       con 1 và con 2, nên dải cột đặt giữa khe: 0..371 | 372..716 | 717..1053 |
       1054..1375.
     bakeCells chứ không bake(): cụm to nhất chỉ ăn 93.9–99.4% nét — dải lụa
     sau lưng và vệt kiếm khí bay rời khỏi thân, biggestBlob() sẽ bỏ lại.
     fitH=128 co cả bốn con về cùng chiều cao 128px (nguồn cao 272..342px) rồi
     neo ĐÁY tại foot=134, ô 150x140: con ngang nhất sau co đúng 124px, còn 13px
     lề hai bên. Ảnh ra 600x140 = 1 hàng x 4 cột, runtime cắt cw = img.width / 4
     và vẽ cao 54–64px (~2x supersample) nên nét không vỡ khi zoom camera. */
  await bakeCells('assets/img/xianxia_disciples_fly.png', 'assets/img/baked/xianxia_disciples_fly.png',
    [[0, 371], [372, 716], [717, 1053], [1054, 1375]], 150, 140, 134, 128);
  /* ============================================================
     V67 — 4 MÓN KHU 8 NGHĨA TRANG WIN DẠO (win_graveyard_props.png)
     WebP 1376x768 mang đuôi .png, NỀN TRẮNG THUẦN (4 góc 252..255).
     Profile mực (tmp/v67-probe.cjs + tmp/v67-split.cjs):
       c0 Cổng CRT  392x434 @27,149  chân 582
       c1 Bia Windows 291x378 @424,211 chân 588   (khe trắng 419..423 — 5px!)
       c2 Ma Đạo Sĩ + USB 293x338 @749,197 chân 534
       c3 Tế đàn Registry 305x449 @1042,140 chân 588
     LƯỚI ĐỀU 344px (0..343|344..687|688..1031|1032..1375) cắt ĐÔI VÌ thật:
     nét c1 tràn sang trái tới 344, nét c3 tràn tới 688 — quầng sáng của cây
     USB (dứt ~1015) và dải linh khí xanh của tế đàn (bắt đầu ~1035) CHẠM NHAU,
     cả ảnh không còn một cột trắng trọn vẹn nào giữa món 3 và món 4 (cột ít
     mực nhất cả vùng 960..1160 vẫn 32px).
     KHE CẮT KHÔNG CHỌN THEO MÀU mà theo CHẠY DÒNG (tmp/v67-runs.cjs): ở 9 cột
     1042..1050 hai món NẰM HAI DÃY KHÁC NHAU — đuôi quầng USB y288..341 và
     MỒM ĐÁ RÊU của tế đàn y543..578. Cắt sớm hơn 1042 (đã thử 1031|1032) bỏ
     vào ô3 vệt sáng 19 cột; cắt muộn hơn 1050 lại nhét MẢNH ĐÁ RÊU ĐẶC 9x36
     vào ô2 — mảnh đá nhìn rõ hơn vệt sáng nhiều. 1041|1042 là khe duy nhất
     vừa giữ trọn quầng USB trong ô2, vừa chỉ để lại vệt sáng MỜ 5x23 = 44px
     ở mép trên trái ô3 (tmp/v67-seam.cjs đo lại sau khi bake: 4 ô đều 0/500
     pixel đặc ở 2 cột biên — không nét nào bị cắt). Hai dải cột vì thế KHÔNG
     đều: 0..420 | 421..716 | 717..1041 | 1042..1375.
     bakeCells chứ không bake(): cả 4 món đều có nét rời (đèn lồng ma, đốm nến,
     tia sáng USB, cuộn biểu ngữ bay) — biggestBlob() sẽ ăn mất.
     fitH=240 co món cao nhất (449px) xuống 240, ô 230x250 chân 246: món NGANG
     NHẤT là cổng CRT ra đúng 217px, còn 13px lề. Ảnh ra 920x250 = 1 hàng x 4
     cột, win-graveyard.js cắt cw = img.width / 4 và vẽ 60..165px.
     NỀN Khu 8 (win_graveyard_bg.png): WebP 1376x768, 99.9% pixel CÓ mực, 4 góc
     là trời đêm 23..71 → KHÔNG flood-fill (không có nền trắng mà tẩy), chỉ đổi
     container sang PNG thật như xianxia_bg/hell_bg. Một bản cao 600 → rộng
     1075px, dải chân đi được 435..555 đo từ chính profile dòng của ảnh này. */
  await bakeCells('assets/img/win_graveyard_props.png', 'assets/img/baked/win_graveyard_props.png',
    [[0, 420], [421, 716], [717, 1041], [1042, 1375]], 230, 250, 246, 240);
  await copyAsPng('assets/img/win_graveyard_bg.png', 'assets/img/baked/win_graveyard_bg.png');
  /* ============================================================
     V69 — 4 THẦN THÚ TỨ LINH (tu_linh_pets.png)
     WebP lossy 1376x768 mang đuôi .png, NỀN TRẮNG THUẦN (4 góc 252..255,
     flood từ 4 mép ăn 82.6% diện tích).
     Profile mực (tools/_probe-tl.cjs): 1 hàng duy nhất (dòng đặc 185..535),
     4 dải cột KHÔNG đều — 57..347(291x306, xanh ngọc = Thanh Long) |
     399..657(259x233, xám trắng = Bạch Hổ) | 721..987(267x351, đỏ cam =
     Phượng Hoàng) | 1037..1318(282x206, xanh rêu = Thần Quy).
     Khe trắng giữa các con rộng 52 / 63 / 49px nên dải cột đặt GIỮA KHE,
     không cắt lưới đều 344px (lưới đều ăn mất 5px đuôi Thanh Long và sừng
     Bạch Hổ).
     bakeCells chứ không bake(): phượng có túm lửa đuôi bay rời, long có
     vẩy+water scroll, quy có mai + quầng xanh — biggestBlob() sẽ bỏ sót.
     fitH=112 co cả bốn con về cùng chiều cao 128→112px rồi neo ĐÁY tại
     foot=118, ô 160x122: con NGANG NHẤT là Thần Quy ra đúng 153px, còn 7px
     lề. Ảnh ra 640x122 = 1 hàng x 4 cột; companion-pets.js cắt
     cw = img.width / 4 và vẽ cao 44–48px (~2.4x supersample). */
  await bakeCells('assets/img/tu_linh_pets.png', 'assets/img/baked/tu_linh_pets.png',
    [[0, 372], [373, 688], [689, 1011], [1012, 1375]], 160, 122, 118, 112);
  /* ============================================================
     V70 — 2 TRẠM NÉT CHO Ải 1 & Ải 2 KHU 8 (win_graveyard_stations_12.png)
     WebP 1376x768 mang đuôi .png, NỀN TRẮNG THUẦN (4 góc 252..255).
     Profile mực (tools/_probe-wg12.cjs): đúng 2 dải cột, KHÔNG sát nhau —
       c0 Bia Mộ Windows XP  575x638 @58,61   (chân taper tới dòng 698)
       c1 Lăng Mộ PPM Lậu   594x682 @740,35   (chân taper tới dòng 716)
     KHE TRẮNG 633..739 rộng 107px nên cắt lưới đều 688px là an toàn tuyệt đối
     (cột ít mực nhất vùng giữa = 0). Không cần dò chạy dòng như V67.
     bakeCells chứ không bake(): cả hai công trình đều có nét rời — ngọn lửa
     xanh, bia con, mảnh vụn bay — biggestBlob() sẽ khoét mất.
     fitH=330 co nét cao nhất (682px) xuống 330 để win-graveyard.js vẽ 155–175px
     mà vẫn còn ~2x supersample (ảnh sắc nét đúng yêu cầu, không vỡ hạt).
     Ô 320x340 neo đáy foot=336: cột 0 ra ~297px ngang (lề 11px mỗi bên), cột 1
     ~287px. Ảnh ra 640x340 = 1 hàng x 2 cột, WG12_INK ghi đúng nét từng ô. */
  await bakeCells('assets/img/win_graveyard_stations_12.png',
    'assets/img/baked/win_graveyard_stations_12.png',
    [[0, 687], [688, 1375]], 320, 340, 336, 330);
  /* ============================================================
     V72 — BOT TRỰC CA KHẨN CẤP (emergency_bot.png)
     WebP mang đuôi .png, NỀN TRẮNG THUẦN. emergency-bot.js chỉ vẽ MỘT con
     bay quanh nhân vật nên không cần cắt ô — bakeFlat giữ nguyên khung ảnh
     nguồn, chỉ đổi kênh alpha (flood từ 4 biên + feather 2px).
     pocketMin=0: vỏ robot màu bạc/trắng là NÉT VẼ thật, kẹt kín trong thân,
     tẩy theo cụm sẽ ăn thủng bụng bot. */
  await bakeFlat('assets/img/emergency_bot.png', 'assets/img/baked/emergency_bot.png', 0);
})().catch(e => { console.error('LỖI: ' + e.stack); process.exit(1); });
