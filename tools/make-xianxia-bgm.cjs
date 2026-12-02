#!/usr/bin/env node
/* ============================================================
   tools/make-xianxia-bgm.cjs — SINH NHẠCH ☯️ TÔNG MÔN TU TIÊN (Khu 7)
   ------------------------------------------------------------
   Nhạc tự TỔNG HỢP 100% bằng code (không tải từ đâu về) nên bản quyền sạch;
   có seed nên chạy lại ra y hệt file đã commit, ghi theo toạ độ % N nên đuôi
   vang tràn sang đầu file = vòng lặp khít. Khuôn theo make-inpeace-bgm.cjs.

     node tools/make-xianxia-bgm.cjs            -> assets/sfx/xianxia_bgm.mp3
     node tools/make-xianxia-bgm.cjs --secs 12  -> bản ngắn để thử nhanh
     node tools/make-xianxia-bgm.cjs --dry      -> tính thôi, không ghi

   Đổi không khí: sửa PENTA/PROG (ngũ cung + vòng hợp âm), BAR (nhịp),
   DECAY (độ ngân của đàn gảy) hoặc mốc .15 ở bước chuẩn âm.
   ------------------------------------------------------------
   Âm lượng chuẩn hoá về RMS ~0.15 — CÙNG THANG với xmas/rain/matrix
   (.157/.133/.136) nên js/xianxia.js đặt vol .5 và js/weather-noel.js .46
   mà không bản nào đè bật lên các bản kia.
   ============================================================ */
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
/* lamejs nằm trong tools/node_modules (bản npm CommonJS hỏng require vòng lặp)
   nên nạp bằng dynamic import + đường dẫn tuyệt đối. */
const LAME = pathToFileURL(path.join(__dirname, 'node_modules',
  '@breezystack', 'lamejs', 'dist', 'lamejs.js')).href;

const SR = 44100, KBPS = 96, CH = 2;
const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : +process.argv[i + 1]; };
const SECS = arg('--secs', 96), DRY = process.argv.includes('--dry');
const N = SR * SECS;
const OUT = path.join(__dirname, '..', 'assets', 'sfx', 'xianxia_bgm.mp3');

/* ----- 1. Hợp âm ngũ cung (C-D-E-G-A) trên vòng C · Am · F · G ----- */
const PENTA = [60, 62, 64, 67, 69];               // C pentatonic (chế độ Cung)
const PROG = [
  [48, 60, 64, 67],                                // C
  [45, 57, 60, 64],                                // Am
  [41, 57, 60, 65],                                // F
  [43, 55, 62, 67]                                 // G
];
const BAR = 4;                                     // giây mỗi ô nhịp (60bpm, 4 phách)
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

function rnd(seed) {
  let t = seed >>> 0;
  return () => {
    t += 0x6D2B79F5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
/* Tự dò hỏng ngay khi nạp: chỉ cần sai một dấu ngoặc trong Math.imul là mọi giá
   trị trả ra 0 — bản nhạc thành tiếng "bụp" vô hồn mà không báo lỗi gì cả. */
{ const T = rnd(7), a = T(), b = T();
  if (!(a > 0 && b > 0 && a !== b)) throw new Error('rnd() hỏng: ' + a + ' / ' + b); }
const TAB = new Float32Array(65536);
for (let i = 0; i < 65536; i++) TAB[i] = Math.sin(6.283185307 * i / 65536);
const osc = ph => TAB[(ph & 65535)];

/* ----- 2. Đàn tranh (Karplus-Strong): ồn trắng nuôi vòng trễ có giảm âm -----
   D (hệ số bền) tính theo tần số để mọi nốt ngân dài ~DECAY giây như nhau,
   không phải nốt trầm tắt hẳn còn nốt cao rè. */
const DECAY = 3.4;
function pluck(buf, at, f, amp, pan, seed) {
  const R = rnd(seed);
  const dly = Math.max(2, Math.round(SR / f));
  const line = new Float32Array(dly);
  for (let i = 0; i < dly; i++) line[i] = R() * 2 - 1;
  const D = Math.exp(Math.log(1e-3) * dly / (SR * DECAY));
  const len = Math.round((DECAY + 1.2) * SR);
  const a0 = Math.round(at * SR);
  let prev = 0;
  /* pan đối xứng: 0 = giữa, ±1 = sát lề. Luật cos/sin thuần thì pan=0 đã dồn
     hết vào loa trái (R = sin 0 = 0) nên phải quay 45° trước đã. */
  const ang = (.25 + pan * .25) * 3.14159;
  const gL = Math.cos(ang), gR = Math.sin(ang);
  for (let i = 0; i < len; i++) {
    const nxt = line[(i + 1) % dly];
    let v = .5 * (line[i % dly] + nxt) * D;
    v = v + .25 * (prev - v);            // one-pole làm mềm âm sắc (bỏ tiếng "nhạc cụ đồ chơi")
    line[i % dly] = v;
    const t = i / SR;
    const env = Math.min(1, t / .004) * Math.exp(-t / DECAY);
    const s = v * env * amp;
    const o = (a0 + i) % N;
    buf[o * 2] += s * gL;
    buf[o * 2 + 1] += s * gR;
    prev = v;
  }
}

/* Sáo trúc: sin + 2 hoạ âm, rung vibrato chậm, hơi thở lọt kẽ */
function flute(buf, at, f, dur, amp, pan, seed) {
  const R = rnd(seed);
  const a0 = Math.round(at * SR), len = Math.round(dur * SR);
  const ph0 = R() * 6.283, vib = .0045 + R() * .0025;
  const ang = (.25 + pan * .25) * 3.14159;
  const gL = Math.cos(ang), gR = Math.sin(ang);
  let br = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    let e;
    if (t < .09) e = .5 - .5 * Math.cos(Math.PI * t / .09);
    else if (t > dur - .35) e = .5 + .5 * Math.cos(Math.PI * Math.min(1, (t - (dur - .35)) / .35));
    else e = 1;
    const w = 6.283185307 * f * (1 + vib * Math.sin(6.283 * 5.1 * t)) / SR * 10430.378;
    let s = osc((w * i + ph0 * 10430.378) | 0)
          + .22 * osc((w * 2 * i + ph0 * 10430.378) | 0)
          + .07 * osc((w * 3 * i + ph0 * 10430.378) | 0);
    br += .06 * ((R() * 2 - 1) - br);            // hơi: ồn tối, chỉ thấy ở pha ngân
    s = s * .82 + br * .05;
    const o = (a0 + i) % N;
    buf[o * 2] += s * e * amp * gL;
    buf[o * 2 + 1] += s * e * amp * gR;
  }
}

/* ----- 4. Đáy: drone ngũ cung + gió núi ----- */
function drone(buf, seed) {
  const R = rnd(seed);
  const VO = [[36, .020, .0], [43, .013, .18], [48, .009, -.16], [55, .0055, .28]];
  const inc = VO.map(v => 6.283185307 * mtof(v[0]) / SR * 10430.378);
  const ph = VO.map(() => R() * 6.283 * 10430.378);
  let gust = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const slow = .78 + .22 * Math.sin(6.283 * .017 * t);
    let s = 0;
    for (let v = 0; v < VO.length; v++) {
      const vib = 1 + .0016 * Math.sin(6.283 * .22 * t + v);
      s += VO[v][1] * slow * osc((inc[v] * vib * i + ph[v]) | 0) *
           (1 + .18 * Math.sin(6.283 * .07 * t + v * 1.7));
    }
    buf[i * 2] += s * .95;
    buf[i * 2 + 1] += s;
  }
}
function wind(buf, seed) {
  const R = rnd(seed);
  let lp = 0, hp = 0, last = 0;
  for (let i = 0; i < N; i++) {
    const w = R() * 2 - 1;
    lp += .02 * (w - lp);
    hp = .985 * (hp + lp - last); last = lp;
    const m = .010 * (.55 + .45 * Math.sin(6.283 * .031 * i / SR) * Math.sin(6.283 * .0071 * i / SR + 1.2));
    buf[i * 2] += hp * m * 1.02;
    buf[i * 2 + 1] += hp * m * .98;
  }
}

/* ----- 5. Reverb Schroeder lớn hơn Khu 5 (sơn môn rộng, vang chân núi) ----- */
function reverb(dry, mix) {
  const COMB = [1501, 1733, 2179, 2647, 3121, 3907, 4519], FB = .76, DAMP = .28;
  const out = new Float32Array(dry), acc = new Float32Array(N);
  for (let c = 0; c < 2; c++) {
    acc.fill(0);
    /* Lệch độ dài comb 37 mẫu giữa hai kênh: giữ nguyên số đo thì đuôi vang L/R
       giống hệt nhau, bản nhạc bị "mono" dù đã pan. */
    const OFF = c ? 37 : 0;
    for (const d0 of COMB) {
      const d = d0 + OFF;
      const b = new Float32Array(N);
      let s = 0;
      for (let i = d; i < N; i++) {
        b[i] = dry[i * 2 + c] + b[i - d] * FB;
        s = b[i] * (1 - DAMP) + s * DAMP;
        acc[i] += s;
      }
    }
    for (let i = 0; i < N; i++) out[i * 2 + c] = dry[i * 2 + c] * (1 - mix) + (acc[i] / COMB.length) * mix;
  }
  for (let c = 0; c < 2; c++) {
    for (const spec of [[211, .5], [613, .5]]) {
      const d = spec[0], g = spec[1], v = new Float32Array(N);
      for (let i = d; i < N; i++) {
        v[i] = out[i * 2 + c] + g * v[i - d];
        out[i * 2 + c] = -g * v[i] + v[i - d];
      }
    }
  }
  return out;
}

/* ----- 6. Dàn bản nhạc ----- */
const t0 = Date.now();
const dry = new Float32Array(N * 2);
const BARS = Math.floor(SECS / BAR);
const A = rnd(20261201);
/* Chuỗi riêng cho pan: đừng rút nối tiếp ngay sau chuỗi nốt nhạc, vì vị trí
   trái/phải sẽ tương quan với cao độ/trường độ của nốt. */
const PANA = rnd(20261202);

/* 6a. Đòn rải: mỗi phách một tiếng, nốt bậc thang lên xuống trong ngũ cung */
let cur = 2;                                      // chỉ số PENTA đang đứng
for (let b = 0; b < BARS; b++) {
  const ch = PROG[b % PROG.length];
  for (let k = 0; k < 4; k++) {
    const at = (b * BAR + k + (A() < .12 ? .5 : 0)) % SECS;
    cur += A() < .55 ? 1 : -1;
    if (cur > 4) cur = 3; if (cur < 0) cur = 1;
    let m = PENTA[cur] + (A() < .22 ? 12 : 0);
    if (k === 0) m = ch[0] + 12;                   // phách 1 neo về chủ âm quãng dưới
    const pan = (PANA() - .5) * .8;
    pluck(dry, at, mtof(m), .052 + A() * .016, pan, (b * 31 + k * 7 + m) >>> 0);
    /* móc đôi mỏng ở giữa phách cho có "nước" */
    if (A() < .3) pluck(dry, (at + .5) % SECS, mtof(PENTA[(cur + 1) % 5] + 12), .020, pan * -.6, (b * 13 + k) >>> 0);
  }
}
/* 6b. Tiếng nhấn mở đầu mỗi 4 ô nhịp (phách mạnh, hai quãng tám trên) */
for (let b = 0; b < BARS; b += 4) {
  const ch = PROG[b % PROG.length];
  pluck(dry, (b * BAR) % SECS, mtof(ch[2] + 24), .030, b % 2 ? .3 : -.3, 900 + b);
}
/* 6c. Sáo: vào sau 16s, mỗi câu 2 ô nhịp, nhịp tự do quanh chủ âm */
for (let b = 4; b < BARS; b += 2) {
  const ch = PROG[b % PROG.length];
  const R = rnd(4000 + b);
  let t = b * BAR + R() * .6;
  const n = 3 + ((R() * 3) | 0);
  for (let j = 0; j < n; j++) {
    const m = (j === n - 1) ? ch[1] + 12 : PENTA[(R() * 5) | 0] + 12 + (R() < .25 ? 12 : 0);
    const d = .45 + R() * (j === n - 1 ? 1.5 : .7);
    flute(dry, t % SECS, mtof(m), d, .030 + R() * .012, (PANA() - .5) * .7, 7000 + b * 17 + j);
    t += d + .18 + R() * .5;
    if (t > (b + 2) * BAR) break;
  }
}
drone(dry, 909);
wind(dry, 1717);
console.log('dry ' + ((Date.now() - t0) / 1000).toFixed(1) + 's');

/* ----- 7. Vang + chuẩn hoá + mã hoá mp3 ----- */
(async () => {
  const { Mp3Encoder } = await import(LAME);
  const wet = reverb(dry, .34);
  /* chẩn đoán: hai kênh phải cân — lệch rõ là có nhạc cụ ghi một kênh */
  const chRms = b => { let l = 0, r = 0; for (let i = 0; i < N; i++) { l += b[i * 2] * b[i * 2]; r += b[i * 2 + 1] * b[i * 2 + 1]; }
    return Math.sqrt(l / N).toFixed(4) + ' / ' + Math.sqrt(r / N).toFixed(4); };
  console.log('dry L/R ' + chRms(dry) + ' — wet L/R ' + chRms(wet));
  let peak = 0;
  for (let i = 0; i < N * 2; i++) { const a = Math.abs(wet[i]); if (a > peak) peak = a; }
  /* Chuẩn hoá 2 bước: bóp đỉnh về .62 rồi đo RMS, sau đó chỉnh lại cho RMS ra
     ~.15 — đúng thang đã đo của xmas (.157) / rain (.133) / matrix (.136) mà
     §5 weather-noel.js đang dùng cho vol. Không có bước hai thì bản nhạc này
     to gấp đôi ba bài kia dù để cùng mức gain. */
  let g = .62 / (peak || 1), acc = 0;
  for (let i = 0; i < N * 2; i++) { const v = wet[i] * g; acc += v * v; }
  const rms = Math.sqrt(acc / (N * 2));
  g *= .15 / (rms || 1);
  const L = new Int16Array(N), Rr = new Int16Array(N);
  for (let i = 0; i < N; i++) {
    L[i] = Math.round(Math.max(-1, Math.min(1, wet[i * 2] * g)) * 32767);
    Rr[i] = Math.round(Math.max(-1, Math.min(1, wet[i * 2 + 1] * g)) * 32767);
  }
  const enc = new Mp3Encoder(CH, SR, KBPS), mp3 = [], block = 1152;
  for (let i = 0; i < N; i += block) {
    const o = enc.encodeBuffer(L.subarray(i, i + block), Rr.subarray(i, i + block));
    if (o.length) mp3.push(Buffer.from(o));
  }
  const fin = enc.flush();
  if (fin.length) mp3.push(Buffer.from(fin));
  const data = Buffer.concat(mp3);
  /* Kiểm tra lại sau khi lượng tử hoá 16-bit: RMS hai kênh phải sát mốc .15
     và cân nhau — lệch quá xa nghĩa là có nhạc cụ nào ghi lệch kênh. */
  let sL = 0, sR = 0;
  for (let i = 0; i < N; i++) {
    sL += (L[i] / 32767) * (L[i] / 32767);
    sR += (Rr[i] / 32767) * (Rr[i] / 32767);
  }
  const rl = Math.sqrt(sL / N), rr = Math.sqrt(sR / N);
  console.log(SECS + 's -> ' + (data.length / 1048576).toFixed(2) + ' MB, RMS ' +
              Math.sqrt((rl * rl + rr * rr) / 2).toFixed(3) + ' (L ' + rl.toFixed(3) +
              ' / R ' + rr.toFixed(3) + '), tổng ' + ((Date.now() - t0) / 1000).toFixed(1) + 's');
  if (!DRY) {
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    fs.writeFileSync(OUT, data);
    console.log('ghi ' + path.relative(process.cwd(), OUT));
  }
})();
