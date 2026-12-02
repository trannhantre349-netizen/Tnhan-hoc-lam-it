/* ============================================================
   js/weather-noel.js — V50 HỆ THỐNG THỜI TIẾT CHUYÊN SÂU
   ------------------------------------------------------------
   File ADD-ONLY: toàn bộ logic 5 chế độ thời tiết (Nắng · Mưa rào ·
   Mưa Code Matrix · Tuyết Giáng Sinh · Linh Khí Tu Tiên) nằm ở đây, chỉ móc vào
   các hàm cũ bằng khuôn `const _old = fn; fn = function(){...}`. engine.js không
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
     CHÍNH KÊNH ALPHA của sheet (tools/_v50_st.cjs đo tay → từ V57 §4c quét
     runtime ngay trong trình duyệt, không cần chạy tool): 13 mẫu theo trục x,
     mỗi mẫu = hàng đặc đầu tiên / chiều cao ô. Nhà trong art là mái DỐC
     (đỉnh 0.00 ở giữa, hai mái hiên 0.35-0.60) nên tuyết phải chạy theo
     đường gãy khúc, giải thích vì sao không dùng một dải ngang.
   * Đài phun nước: FOUNTAIN (engine.js:305) là ellipse 72x48 — tuyết đọng
     trên THÀNH, tức nửa trên của ellipse, không phải toàn vòng.

   Âm thanh theo khuôn hell.js:1538-1641 (fetch+decode đúng một lần, loop,
   fade bằng setTargetAtTime, tôn trọng nút 🔊 qua sfxMuted()).

   V55 NÂNG CẤP NẮNG / MƯA / MATRIX NGANG TUYẾT: mỗi chế độ có ĐỒ RIÊNG bake từ
   assets/img/weather_*_props.png (IMG.wSunnyProps / wRainProps / wMatrixProps),
   hiệu ứng TÍCH TỤ bề mặt (rainCover · matrixCover song song với cover tuyết),
   hiệu ứng theo BƯỚC CHÂN (bắn nước · dấu pixel glitch + bóng số) và ÂM MÔI
   TRƯỜNG TỔNG HỢP riêng bằng Web Audio (mưa hiss, sấm, chim hót, gió lùa, hum
   phòng máy, bíp dữ liệu). Toàn bộ đi qua node âm của CHÍNH nó nên bgm.mp3 và
   nhạc Noel V50 không bị chạm một dòng nào; tuyết V50 + mây V54 giữ nguyên.

   V56 NHẠC NỀN RIÊNG THEO CHẾ ĐỘ: bảng WX_BGM (§5) gắn xmas_bgm/rain_bgm/
   matrix_bgm với snow/rain/matrix, Nắng KHÔNG có bài nên bgm.mp3 của thành phố
   tự quay lại. wxBgmStart luôn dừng hai bài còn lại trước khi bật và §5b ép
   SFX.gain về 0 chừng nào còn nhạc thời tiết → tại một thời điểm đúng MỘT bản
   nhạc; duck ~25% khi mở hộp, im khi tắt loa, nhường Khu 5/Khu 6 như V51.

   V57 TUYẾT PHỐ NGOÀI TỰ NHIÊN HƠN: bỏ thanh tuyết kẻ ngang trên nóc 9 căn,
   thay bằng MẶT NẠ BÓ MÁI AUTO-CONTOUR (§4c) quét kênh alpha ô sprite trong
   sheet thành biên mái từng cột + trọng số mặt ngửa trời, bake một canvas cho
   mỗi kiểu nhà rồi drawImage theo ST_HOUSE_X (khớp _camX vì vẽ trong
   translate(-camX)). Vỉa hè cũng đổi từ đốm tròn rời sang dải tuyết đọng tuần
   hoàn bake sẵn bám chân tường (272), chân+mũ bụi cây (278), mép vỉa hè (351)
   và chân trụ đèn. Dấu chân tuyết trên vỉa hè giữ nguyên.

   V58 VẬT PHẨM CẦM TAY CỦA NPC (§4g): ba sheet bake lưới 1 hàng (IMG.
   npcRainUmbrellas 4 ô · npcSunItems 3 ô · npcMatrixItems 3 ô, ô 112x104,
   nét vẽ nằm trong hàng 6..101 do bakeCells neo ĐÁY nét ở foot-1). Bọc
   drawChibi() và chỉ vẽ khi r !== 'p' + role là NGƯỜI (a0..a39 hoặc tên trong
   IZ_NAMES) + cảnh WORLD/STREET → không đụng nhân vật chính, thú, trong nhà
   hay Khu 3/4/5/6. Mỗi NPC lấy đúng MỘT kiểu theo mã băm FNV-1a của
   (role|chế độ|cảnh) nên không lật bài giữa hai khung hình. Mượn nguyên công
   thức nhún bước + lật hướng của reskin.js:37 (window._amb) rồi drawImage
   trong cùng phép translate(-camX) của engine → chuẩn cả khi zoom 2.0x.

   V59 ĐỒ CẦM TAY NOEL (§4g mở rộng): thêm IMG.npcXmasItems (gậy kẹo · cốc ca
   cao · đèn lồng · hộp quà) vào WX_HOLD.snow nên chế độ ❄️ cũng gắn đồ lên tay
   NPC đúng theo khuôn V58 — món cao hiển thị 17..21px neo bàn tay (x+10±8,
   y+16). Riêng cốc ca cao (cột 2) và đèn lồng (cột 3) vẽ THÊM quầng sáng vàng
   ấm alpha ~0.18 lấy từ wxGlowImg() bake một lần + 3 làn khói ấm li ti bay lên
   theo pha thời gian (không cấp phát hạt, không gradient mỗi frame).

   V61 CHẾ ĐỘ THỨ 5 ☯️ LINH KHÍ TU TIÊN (§4h + bảng WX_*): hoa đào rơi lắc theo
   gió mượn luôn 108 hạt của WX.flakes, linh khí BẮC LÊN mượn WX.motes (đảo chiều
   bụi nắng, nhanh ~4 lần), mỗi bước chân in một vòng gợn ngọc trong WX.ripples.
   Hai trạm Lò Luyện Đan + Trận Pháp của Khu 7 đặt ở Khu 1/Phố Ngoài bằng
   IMG.xianxiaNpcs — sheet 4 cột 300x290 khác lưới đôi 272x280 của V55 nên có
   WX_WGEO riêng cho wxWProps cắt ô. NPC cầm 4 pháp bảo (IMG.npcXianxiaItems).
   Nhạc: WX_BGM.xianxia dùng ĐÚNG file xianxia_bgm.mp3 của js/xianxia.js, còn
   wxBgmSceneYield() bảo module đứng ngoài Khu 5/6/7 → bước qua cổng tông môn là
   quyền phát đổi chủ, không bao giờ có hai nguồn cùng đọc một bài.
   ============================================================ */

/* ---------- 1. TRẠNG THÁI ---------- */
const WX_MODES = ['sun', 'rain', 'matrix', 'snow', 'xianxia'];
const WX_META = {
  sun: { ic: '☀️', lb: 'Nắng đẹp' },
  rain: { ic: '🌧️', lb: 'Mưa rào' },
  matrix: { ic: '💻', lb: 'Mưa Code Matrix' },
  snow: { ic: '❄️', lb: 'Tuyết Giáng Sinh' },
  xianxia: { ic: '☯️', lb: 'Linh Khí Tu Tiên' }
};
/* cover = LƯỢNG TUYẾT ĐÓNG (0.15 lúc vừa rơi -> 1.0 sau ~15s, tan về 0
   sau ~8 giây khi chuyển sang Nắng/Mưa). Đây là con số duy nhất điều khiển
   độ dày mọi dải tuyết, nên mái/xe/đèn/dấu chân lớn lên đồng bộ.
   V55: rainCover = mặt đường TRƠN/NƯỚC ĐỌNG (vũng loang dần 0 → 1 sau ~12s,
   khô sau ~9s), matrixCover = MẠCH PCB SÁNG DẦN tương tự. Cả ba chạy song
   song nên chuyển chế độ giữa chừng là nước/tuyệt/mạch rút về 0 mượt. */
const WX = {
  cover: 0, t: 0, last: 0, scene: '',
  flakes: [], drops: [], splashes: [], cols: [], prints: [], breath: [],
  walkX: 0, walkY: 0, breathT: 0, litT: 0,
  rainCover: 0, matrixCover: 0,
  rfar: [], motes: [], kick: [], gprint: [], ghost: [], hits: [], pulses: [],
  ripples: [],
  pudW: null, roofW: null, roofS: null, trace: null,
  bolt: null, flash: 0, nextBolt: 9, scan: -1, scanT: 7,
  sparkT: 0, birdT: 4, gustT: 8, blipT: 3, walkGX: 0, walkGY: 0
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

/* ---------- 1b. V55: ĐỒ + ẢNH BAKE SẴN CHO NẮNG / MƯA / MATRIX ---------- */
/* Sheet baked từ tools/bake-hell.cjs (bakeCells fitH=260): 1 hàng × 2 cột, ô
   272x280, mực cao ĐÚNG 260 và ĐÁY mực tại dòng 272 → FOOT = 272/280 = .9714
   nên wxWProps dùng lại y hệt phép hạ đáy của cây thông Noel.
   Mỗi entry = [x chân, y chân, cột sheet, cao px hiển thị]. Toạ độ đã so với
   từng ô va chạm: Khu 1 để trống hoàn toàn hành lang cổng Thiên Đàng
   (HV_BEAM 348,470 — nét vàng cao 168px, chiếm x293..403/y302..470), Đài Phun
   Nước (x408..552, y258..354), 8 box blds và vạch qua đường (x410..520); cả ba
   chế độ đứng trong TÚI QUẢNG TRƯỜNG x553..688 / y250..400 (DC bắt đầu x688)
   nên không đồ nào che mái nhà hay bảng hiệu. Phố Ngoài chọn khe vỉa hè giữa
   hai căn đã nhìn bằng khung hình thật — 600 (giữa Tạp Hoá 470 và VP Cô Mai
   790), 1290 (giữa Kho 1150 và Công Trình 1470), 1560 (thềm trống trước Công
   Trình); các mốc khác đều trúng quầy bán hàng, xe lửa địa ngục 2150 hoặc đám
   NPC Quán Net, nên đồ vẽ sau cùng sẽ che mất họ. */
const WX_WPROP = {
  CW: 272, CH: 280, FOOT: 272 / 280, INK: 260,
  sun: {
    WORLD: [[598, 338, 0, 86], [640, 366, 1, 92]],
    STREET: [[600, 330, 0, 95], [650, 344, 1, 105]]
  },
  rain: {
    WORLD: [[600, 366, 0, 82], [640, 394, 1, 88]],
    STREET: [[1290, 330, 0, 82], [1338, 344, 1, 88]]
  },
  matrix: {
    WORLD: [[600, 366, 0, 92], [640, 396, 1, 84]],
    STREET: [[1560, 330, 0, 100], [1608, 344, 1, 90]]
  },
  /* V61 ☯️: hai trạm của Khu 7 (cột 2 = Lò Luyện Đan, cột 3 = Trận Pháp Ngự
     Kiếm) dựng ở Khu 1 + Phố Ngoài. Khu 1: lò chân 428 đứng trong lòng quảng
     trường ngay dưới Đài Phun Nước (x408..552/y258..354) nên nét 93px chỉ chạm
     10px mép dưới đài — đồ vẽ sau nên trông như đặt TRƯỚC đài, không lỗi;
     box NOC_SOC bắt đầu x570 nên lò (x405..498) không đứng trong tường vô hình
     nào. Trận chân 470 nét 84px → x613..697, dừng sát trước ISP x700 và dưới
     chân cổng Khu 7 của xianxia.js (600,385, cao 150 → tới y385 trong khi đỉnh
     sprite trận là y394). Phố Ngoài reuse khe vỉa hè 1560/1608 đã nghiệm thu
     ở 💻 V55 (thềm trống trước Công Trình, không che quầy hàng hay NPC Quán Net). */
  xianxia: {
    WORLD: [[452, 428, 2, 84], [655, 470, 3, 76]],
    STREET: [[1560, 330, 2, 88], [1608, 344, 3, 80]]
  }
};
/* Khổ ô baked KHÁC nhau theo sheet: ba sheet V55 là 1 hàng x 2 cột 272x280
   (nét 260, đáy 272), sheet trạm Khu 7 là 1 hàng x 4 cột 300x290 (nét 270,
   đáy 286 — tools/bake-hell.cjs). WX_WGEO cho chế độ vượt lưới mặc định,
   wxWProps lấy COLS để cắt ô thay vì chia đôi. */
const WX_WGEO = { xianxia: { COLS: 4, CW: 300, CH: 290, FOOT: 286 / 290, INK: 270 } };
const WX_IMG = { sun: 'wSunnyProps', rain: 'wRainProps', matrix: 'wMatrixProps', xianxia: 'xianxiaNpcs' };

/* MỌI gradient phải bake một lần rồi drawImage (đạo luật hiệu năng V54): iPhone
   13 không chịu nổi createRadialGradient mỗi frame ×40 hạt. WXC giữ canvas theo
   khoá, tái dựng khi màn hình rộng hơn ảnh đã bake. */
const WXC = {};
function wxBake(key, w, h, paint) {
  let c = WXC[key];
  if (c && c.width >= w && c.height >= h) return c;
  c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  paint(c.getContext('2d'), c.width, c.height);
  WXC[key] = c;
  return c;
}
/* TIA NẮNG: dải đứng hẹp, loang 2 bên mép, sáng nhất gần đỉnh rồi tan dần */
function wxRayImg() {
  return wxBake('ray', 128, 640, (g, W, H) => {
    const lg = g.createLinearGradient(0, 0, 0, H);
    lg.addColorStop(0, 'rgba(255,226,150,0.30)');
    lg.addColorStop(.35, 'rgba(255,206,120,0.17)');
    lg.addColorStop(1, 'rgba(255,190,110,0)');
    g.fillStyle = lg; g.fillRect(0, 0, W, H);
    const side = g.createLinearGradient(0, 0, W, 0);
    side.addColorStop(0, 'rgba(0,0,0,1)'); side.addColorStop(.5, 'rgba(0,0,0,0)');
    side.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = side; g.fillRect(0, 0, W, H);
  });
}
/* Quầng sáng mềm theo màu — dùng cho bụi nắng, đèn hiệu, hologram, khối lượng tử */
function wxGlowImg(rgb) {
  return wxBake('glow' + rgb, 128, 128, (g, W, H) => {
    const r = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2);
    r.addColorStop(0, 'rgba(' + rgb + ',0.95)');
    r.addColorStop(.45, 'rgba(' + rgb + ',0.34)');
    r.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = r; g.fillRect(0, 0, W, H);
  });
}
/* VŨNG NƯỚC: elip nền xanh trời phản chiếu + gờ sáng + vệt bóng mưa */
function wxPuddleImg() {
  return wxBake('pud', 160, 80, (g, W, H) => {
    const r = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2);
    r.addColorStop(0, 'rgba(104,152,204,0.62)');
    r.addColorStop(.55, 'rgba(66,104,158,0.52)');
    r.addColorStop(.86, 'rgba(58,92,140,0.34)');
    r.addColorStop(1, 'rgba(40,66,110,0)');
    g.fillStyle = r; g.beginPath(); g.ellipse(W / 2, H / 2, W / 2 - 1, H / 2 - 1, 0, 0, 6.283); g.fill();
    g.strokeStyle = 'rgba(214,238,255,0.5)'; g.lineWidth = 2;
    g.beginPath(); g.ellipse(W / 2, H / 2, W / 2 - 12, H / 2 - 8, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
    /* Vệt sáng phải CẮT theo elip: fillRect trần để lại quầng chữ nhật trắng
       nhìn như đám sương mù chứ không phải mặt nước. */
    g.save(); g.beginPath(); g.ellipse(W / 2, H / 2, W / 2 - 14, H / 2 - 10, 0, 0, 6.283); g.clip();
    const sh = g.createLinearGradient(0, H * .18, 0, H * .5);
    sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(.5, 'rgba(255,255,255,0.34)');
    sh.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sh; g.fillRect(W * .2, H * .18, W * .6, H * .32);
    g.restore();
  });
}
/* Ô VUÔNG neon (dấu chân digit matrix) + chấm packet */
function wxPixelImg(rgb) {
  return wxBake('px' + rgb, 48, 48, (g, W, H) => {
    const r = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2);
    r.addColorStop(0, 'rgba(' + rgb + ',0.85)');
    r.addColorStop(.5, 'rgba(' + rgb + ',0.28)');
    r.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = r; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(' + rgb + ',0.95)'; g.fillRect(W / 2 - 5, H / 2 - 5, 10, 10);
  });
}
/* TẦNG GLYPH XA của matrix: tấm 512x512 chữ mờ, cuộn dọc bằng drawImage */
function wxMatFarImg() {
  return wxBake('mfar', 512, 512, (g, W, H) => {
    const rnd = wxRnd(70707);
    g.font = '11px Consolas,Menlo,monospace'; g.textAlign = 'center';
    for (let c = 0; c < 22; c++) {
      const x = (c + .5) * (W / 22), y0 = rnd() * H, n = 5 + ((rnd() * 9) | 0);
      for (let j = 0; j < n; j++) {
        const y = (y0 + j * 15) % H;
        g.fillStyle = 'rgba(34,197,94,' + (0.3 - j * 0.028).toFixed(3) + ')';
        g.fillText(WX_GLYPH[((c * 5 + j * 3) % WX_GLYPH.length)], x, y);
      }
    }
    g.textAlign = 'left';
  });
}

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
    /* z = tầng: 0 xa (chữ nhỏ, chậm, nhạt) · 1 gần (to, nhanh, sáng) */
    WX.cols.push({ x: i, y: rnd() * -40, sp: 3.2 + rnd() * 5.2, n: 7 + ((rnd() * 6) | 0),
                   s: (rnd() * 94) | 0, z: i % 2, tok: (rnd() * 5) | 0 });
  WX.splashes = []; WX.prints = []; WX.breath = []; WX.ripples = [];
  /* V55 — lớp xa của mưa (mỏng, chậm, nhạt: chiều sâu trời) */
  WX.rfar = [];
  for (let i = 0; i < 70; i++)
    WX.rfar.push({ x: rnd(), y: rnd(), sp: 3.4 + rnd() * 2.2, len: 5 + rnd() * 6, a: .12 + rnd() * .13 });
  /* V55 — 35..45 hạt bụi nắng/phấn hoa trôi */
  WX.motes = [];
  const nMote = 35 + ((rnd() * 11) | 0);
  for (let i = 0; i < nMote; i++)
    WX.motes.push({ x: rnd(), y: rnd(), r: 1.1 + rnd() * 2.3, sp: .010 + rnd() * .026,
                    a: .22 + rnd() * .40, ph: rnd() * 6.283, sw: .5 + rnd() * 1.5, warm: rnd() });
  /* V55 — vệt bắn gót chân (mưa) + dấu chân digit & bóng số (matrix) */
  WX.kick = []; WX.gprint = []; WX.ghost = []; WX.hits = [];
  /* 18 xung gói tin chạy trên mạch PCB: ti = số thứ tự tuyến, ph = lệch pha */
  WX.pulses = [];
  for (let i = 0; i < 18; i++)
    WX.pulses.push({ ti: i, ph: rnd(), d: rnd(), sp: .06 + rnd() * .2 });
  WX.pudW = null; WX.roofW = null; WX.roofS = null; WX.trace = null;
  /* rainCover/matrixCover KHÔNG reset ở đây: đổi cỡ màn hình giữa trận mưa mà
     làm khô hết vũng thì thấy nước biến mất gian giữa 1 giây. */
}
wxSeed();

/* ---------- 3. BƯỚC TIẾN (gọi từ update hook) ---------- */
function wxStep(dt) {
  WX.t += dt;
  const m = S.weather;
  if (m === 'snow') WX.cover = Math.min(1, Math.max(.15, WX.cover) + dt * (.85 / 15));
  else WX.cover = Math.max(0, WX.cover - dt * (1 / 8));
  /* V55: nước đọng / mạch sáng tích tụ ~12 giây, khô ~9 giây */
  WX.rainCover = m === 'rain' ? Math.min(1, Math.max(.08, WX.rainCover) + dt * (1 / 12))
                              : Math.max(0, WX.rainCover - dt * (1 / 9));
  WX.matrixCover = m === 'matrix' ? Math.min(1, Math.max(.08, WX.matrixCover) + dt * (1 / 12))
                                  : Math.max(0, WX.matrixCover - dt * (1 / 9));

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
    /* tầng xa: rơi chậm hơn nhiều và gần như thẳng đứng → trời sâu thêm một lớp */
    WX.rfar.forEach(d => {
      d.y += d.sp * dt; d.x -= d.sp * dt * .018 / VW;
      if (d.y > 1) { d.y = -.05; d.x = Math.random(); }
      if (d.x < 0) d.x += 1;
    });
    WX.splashes.forEach(s => { s.age += dt; });
    WX.splashes = WX.splashes.filter(s => s.age < .55);
    if (Math.random() < dt * 14)
      WX.splashes.push({ x: Math.random(), y: .52 + Math.random() * .44, age: 0 });
    wxHitStep(dt);                       // vòng bắn ĐÚNG target: mái · đầu đèn · mặt đường
    WX.nextBolt -= dt;                   // sấm chớp 12–18 giây một lần
    if (WX.nextBolt <= 0) { WX.nextBolt = 12 + Math.random() * 6; wxMakeBolt(VW); }
    if (WX.bolt) { WX.bolt.t += dt; if (WX.bolt.t > WX.bolt.life) WX.bolt = null; }
    WX.flash = Math.max(0, WX.flash - dt * 2.2);
    if (WX.rainCover > .3 && S.p.moving) {   // chạy qua vũng là bắn gót
      const fx = S.p.x + 10 + (S.scene === 'STREET' ? (window._camX || 0) : 0), fy = S.p.y + 30;
      if (Math.hypot(fx - WX.walkGX, fy - WX.walkGY) > 11) {
        WX.walkGX = fx; WX.walkGY = fy;
        WX.kick.push({ x: fx, y: fy, age: 0, d: S.p.dir || 1 });
        if (WX.kick.length > 26) WX.kick.shift();
      }
    }
  } else if (WX.splashes.length) WX.splashes.length = 0;
  if (WX.kick.length) {
    WX.kick.forEach(k => { k.age += dt; k.x += k.d * 6 * dt; });
    WX.kick = WX.kick.filter(k => k.age < .5);
  }
  if (WX.hits.length) {
    WX.hits.forEach(h => { h.age += dt; });
    WX.hits = WX.hits.filter(h => h.age < h.life);
  }
  if (m === 'matrix') {
    WX.cols.forEach(c => {
      /* hai tầng tốc độ: cột xa chạy ~40% tốc độ cột gần */
      c.y += c.sp * dt * 26 * (c.z ? 1 : .4);
      if (c.y - c.n > 600 / 16) { c.y = Math.random() * -20; c.sp = 3.2 + Math.random() * 5.2; c.n = 7 + ((Math.random() * 6) | 0); }
    });
    if (S.p.moving) {
      const fx = S.p.x + 10 + (S.scene === 'STREET' ? (window._camX || 0) : 0), fy = S.p.y + 30;
      if (Math.hypot(fx - WX.walkGX, fy - WX.walkGY) > 11) {
        WX.walkGX = fx; WX.walkGY = fy;
        WX.gprint.push({ x: fx, y: fy, age: 0 });                 // ô pixel neon thay dấu chân
        if (WX.gprint.length > 46) WX.gprint.shift();
        WX.ghost.push({ x: fx, y: fy - 20, age: 0, d: S.p.dir || 1 });  // bóng số lệch khung
        if (WX.ghost.length > 8) WX.ghost.shift();
      }
    }
    WX.pulses.forEach(p => { p.d += p.sp * dt; if (p.d > 1) p.d -= 1; });
    WX.scanT -= dt;
    if (WX.scanT <= 0) { WX.scanT = 6 + Math.random() * 7; WX.scan = 0; }
    if (WX.scan >= 0) { WX.scan += dt * 430; if (WX.scan > 660) WX.scan = -1; }
  } else if (WX.gprint.length || WX.ghost.length) {
    WX.gprint.length = 0; WX.ghost.length = 0; WX.scan = -1;
  }
  if (m === 'sun') {
    /* bụi nắng trôi chếch theo gió nhẹ — đảo chiều chậm bằng sin để không thành mưa */
    const wind = .12 + Math.sin(WX.t * .19) * .1;
    WX.motes.forEach(o => {
      o.y -= o.sp * dt;
      o.x += (wind * o.sw + Math.sin(WX.t * .9 + o.ph) * .35 * o.sw) * dt * .16;
      if (o.y < -.05) { o.y = 1.05; o.x = Math.random(); }
      if (o.x > 1.05) o.x -= 1.1; else if (o.x < -.05) o.x += 1.1;
    });
    WX.birdT -= dt;
    if (WX.birdT <= 0) { WX.birdT = 7 + Math.random() * 11; wxChirp(); }
    WX.gustT -= dt;
    if (WX.gustT <= 0) { WX.gustT = 9 + Math.random() * 10; wxGust(); }
  }
  /* V61 ☯️ LINH KHÍ TU TIÊN: cánh đào RƠI CHẬM + LẮC MẠNH hơn tuyết (cánh hoa
     nhẹ, bay ngang chứ không rơi thẳng), linh khí là đúng mảng bụi nắng nhưng
     đảo thành tia BẮC lên nhanh gấp ~4 lần, và mỗi bước chân in một vòng gợn. */
  if (m === 'xianxia') {
    const wind = .55 + Math.sin(WX.t * .29) * .5;
    WX.flakes.forEach(f => {
      f.y += (f.sp * .5 + f.z * .16) * dt;
      f.x += (wind * f.sw * 1.5 + Math.sin(WX.t * 1.05 + f.ph) * 1.1 * f.sw) * dt * .16;
      f.ph += dt * 1.7;                    // pha xoay cánh hoa
      if (f.y > 1.05) { f.y = -.05; f.x = Math.random(); }
      if (f.x > 1.04) f.x -= 1.08; else if (f.x < -.04) f.x += 1.08;
    });
    WX.motes.forEach(o => {
      o.y -= (o.sp * 4.6 + .02) * dt;
      o.x += Math.sin(WX.t * .7 + o.ph) * o.sw * dt * .07;
      if (o.y < -.06) { o.y = 1.06; o.x = Math.random(); }
      if (o.x > 1.06) o.x -= 1.12; else if (o.x < -.06) o.x += 1.12;
    });
    if (S.p.moving) {
      const fx = S.p.x + 10 + (S.scene === 'STREET' ? (window._camX || 0) : 0), fy = S.p.y + 30;
      if (Math.hypot(fx - WX.walkGX, fy - WX.walkGY) > 14) {
        WX.walkGX = fx; WX.walkGY = fy;
        WX.ripples.push({ x: fx, y: fy, age: 0 });
        if (WX.ripples.length > 22) WX.ripples.shift();
      }
    }
  } else if (WX.ripples.length) {
    WX.ripples.length = 0;
  }
  if (m !== 'rain' && (WX.bolt || WX.flash)) { WX.bolt = null; WX.flash = 0; }
  wxAmbience(dt);
  WX.breath.forEach(b => { b.age += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += 7 * dt; b.vy *= .96; });
  WX.breath = WX.breath.filter(b => b.age < 1.3);
  WX.prints.forEach(p => { p.age += dt; });
  WX.prints = WX.prints.filter(p => p.age < 3);
  WX.gprint.forEach(p => { p.age += dt; });
  WX.gprint = WX.gprint.filter(p => p.age < 1.8);
  WX.ghost.forEach(p => { p.age += dt; });
  WX.ghost = WX.ghost.filter(p => p.age < .5);
  WX.ripples.forEach(p => { p.age += dt; });
  WX.ripples = WX.ripples.filter(p => p.age < 1.15);
}

/* ---------- 4. VẼ ---------- */
const WX_ICE = 'rgba(176,214,244,';
/* V54: ụ tuyết MỀM — mượn sprite gradient của js/cloud-vfx.js (lõi trắng → viền băng
   loang dần) thay cho ellipse trắng đặc. cvPileImg neo ĐÁY tại y nên chiều cao ảnh =
   2*ry; vì vậy ry truyền vào bằng một nửa bán kính trục đứng cũ. Không có cloud-vfx
   (file lỗi/thiếu) thì vẽ y hệt V50. */
function wxPile(x, y, rx, ryHalf, a) {
  if (typeof CVsoftPile === 'function' && CVsoftPile(x, y, rx, ryHalf, a)) return;
  ctx.fillStyle = 'rgba(252,254,255,' + a + ')';
  ctx.beginPath(); ctx.ellipse(x, y, rx, ryHalf * 2, 0, Math.PI, 0); ctx.fill();
}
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
    wxPile(x, y + ry, rx, ry * .5, .07 + .17 * c);
  }
  /* 2. ụ tuyết chân tường + chân cây */
  if (typeof blds !== 'undefined') blds.forEach(b => {
    for (let x = b.x + 8; x < b.x + b.w; x += 34) {
      const r = 9 + (x % 3) * 3;
      wxPile(x, b.y + b.h, r * 1.1, (4 + 3 * c) * .5, .2 + .5 * c);
    }
  });
  if (typeof WORLD_PROPS !== 'undefined') WORLD_PROPS.forEach(p => {
    wxPile(p[0] + p[2] / 2, p[1] + p[3], p[2] * .5, (5 + 4 * c) * .5, .18 + .45 * c);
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
/* ---------- 4c. V57: MẶT NẠ TUYẾT BÓ MÁI TỰ ĐỘNG + DẢI ĐỌNG VỈA HÈ ---------- */
/* Vì sao phải bỏ polyline cũ: V50→V56 nội suy mái từ bảng WX_ST 13 mẫu rồi lọc
   "dải gần sống mái", vẽ lại bằng một nét stroke dày — kết quả là THANH TUYẾT
   KẺ NGANG phẳng lỳ treo trên nóc, cắt cụt hai mái hiên dốc (đúng chỗ mái thật
   cong nhất thì tuyết biến mất). V57 quét KÊNH ALPHA CỦA CHÍNH Ô SPRITE trong
   sheet (assets/img/baked/street_assets.png / street_assets_extra.png, xem
   SHEET trong js/assets.js:189-215) lấy biên mái từng cột, cho trọng số theo độ
   dốc mặt ngửa trời, rồi BAKE MỘT canvas mặt nạ cho mỗi kiểu nhà. Mỗi frame chỉ
   còn 9 lệnh drawImage — rẻ hơn hẳn vòng stroke cũ.
   Lưới toạ độ khớp game.js:3407: dh = 172, đế nhà y = 270, dx = cx - dw/2. */
const WX_ST_DH = 172, WX_PAD = 14, WX_DT_W = 260;
const WX_MASK = {};
let WX_PROBE = null;

function wxProbe(w, h) {
  if (!WX_PROBE) WX_PROBE = document.createElement('canvas');
  if (WX_PROBE.width < w) WX_PROBE.width = w;
  if (WX_PROBE.height < h) WX_PROBE.height = h;
  return WX_PROBE;
}
/* Trọng số mặt ngửa trời: |dốc| > 1.15 (sườn nhà, cột biển, dây điện) -> 0,
   fades dần từ 0.65; mép nào nằm dưới 62% chiều cao ô là tường/sân, không phải
   mái -> 0. Chia theo từng cột ảnh (cols == bề rộng ô hiển thị nên 1 cột = 1px). */
function wxWeight(f, cols, dh) {
  const w = new Float32Array(cols);
  for (let j = 0; j < cols; j++) {
    const a = Math.max(0, j - 3), b = Math.min(cols - 1, j + 3);
    const sl = b > a ? Math.abs((f[b] - f[a]) * dh / (b - a)) : 0;
    w[j] = f[j] > .62 ? 0 : Math.max(0, Math.min(1, (1.15 - sl) / .5));
  }
  return w;
}
/* Quét alpha ô sheet -> {f:[biên mái theo fraction], wgt}. null nếu sheet lỗi,
   nền đầy (pocket) hoặc bị Chrome chặn đọc pixel khi mở bằng file://. */
function wxRoofScan(s, cols, dh) {
  const src = (typeof sheetSrc === 'function') ? sheetSrc(s) : null;
  if (!src || !src.width || !s || !s.w || !s.h) return null;
  const pc = wxProbe(s.w, s.h);
  const g = pc.getContext('2d', { willReadFrequently: true });
  g.clearRect(0, 0, s.w, s.h);
  g.drawImage(src, s.x, s.y, s.w, s.h, 0, 0, s.w, s.h);
  let d;
  try { d = g.getImageData(0, 0, s.w, s.h).data; } catch (e) { return null; }
  const top = new Int32Array(s.w).fill(-1);
  for (let x = 0; x < s.w; x++) {
    for (let y = 0; y < s.h - 14; y++) {
      if (d[(y * s.w + x) * 4 + 3] > 34) { top[x] = y; break; }
    }
  }
  const raw = new Float32Array(cols).fill(-1);
  for (let j = 0; j < cols; j++) {
    const x0 = Math.floor(j * s.w / cols), x1 = Math.max(x0 + 1, Math.floor((j + 1) * s.w / cols));
    let best = 1e9;
    for (let x = x0; x < x1; x++) {
      const t = top[x]; if (t < 0) continue;
      /* Bề rộng "vai" của mép: đi hai bên cho tới khi biên lệch quá mức cho
         phép, NGƯỠNG NỞ THEO KHOẢNG CÁCH để mái DỐC vẫn tính là một mặt liên
         tục (tol cũ cố định 3px đã cắt đôi sườn mái → cột dốc bị bỏ, ô tuyết
         bị kéo về giá trị bên cạnh thành khối trắng treo trong trời). */
      let run = 1;
      for (let k = x - 1; k >= 0 && top[k] >= 0 && Math.abs(top[k] - t) <= 4 + (x - k) * 1.2; k--) run++;
      for (let k = x + 1; k < s.w && top[k] >= 0 && Math.abs(top[k] - t) <= 4 + (k - x) * 1.2; k++) run++;
      if (run < 9) continue;                 // cột ăng-ten / nóc chuông mảnh
      if (t + 18 > s.h) continue;            // không có thân đặc bên dưới
      if (t < best) best = t;
    }
    if (best < 1e9) raw[j] = best;
  }
  let have = 0;
  for (let j = 0; j < cols; j++) if (raw[j] >= 0) have++;
  if (have < cols * .35) return null;
  /* Điền chỗ trống BÊN TRONG bằng nội suy tuyến tính giữa hai cột hợp lệ gần
     nhất; hai đầu ô (vùng trống ngoài nét vẽ của sprite) đánh dấu good=0 để
     trọng số về 0 — nhét giá trị lân cận vào đó sẽ kéo vệt tuyết ra tận mép ảnh,
     treo lửng trên trời. */
  const good = new Uint8Array(cols);
  for (let j = 0; j < cols; j++) good[j] = raw[j] >= 0 ? 1 : 0;
  const f = new Float32Array(cols).fill(NaN);
  let last = -1;
  for (let j = 0; j < cols; j++) {
    if (raw[j] < 0) continue;
    if (last >= 0 && j - last > 1) {
      const a = raw[last], b = raw[j];
      for (let q = last + 1; q < j; q++) { f[q] = a + (b - a) * (q - last) / (j - last); good[q] = 1; }
    }
    f[j] = raw[j]; last = j;
  }
  let first = -1;
  for (let j = 0; j < cols; j++) if (f[j] === f[j]) { first = j; break; }
  for (let j = 0; j < cols; j++) if (f[j] !== f[j]) f[j] = j < first ? f[first] : f[last];
  for (let pass = 0; pass < 2; pass++) {     // median 3 làm phẳng răng cưa nét bake
    const o = f.slice();
    for (let j = 0; j < cols; j++) {
      const a = o[Math.max(0, j - 1)], m = o[j], b = o[Math.min(cols - 1, j + 1)];
      f[j] = Math.max(Math.min(a, m), Math.min(Math.max(a, m), b));
    }
  }
  const step = s.h * .06;                    // chặn vách đứng (cột biển sát mái)
  for (let j = 1; j < cols; j++) f[j] = Math.max(f[j - 1] - step, Math.min(f[j - 1] + step, f[j]));
  let lo = 1e9, hi = -1e9;
  for (let j = 0; j < cols; j++) { f[j] /= s.h; if (f[j] < lo) lo = f[j]; if (f[j] > hi) hi = f[j]; }
  if (hi - lo < .05) return null;            // ô nền kín -> thà dùng bảng WX_ST
  return wxRoofTrim(f, good, wxWeight(f, cols, dh), cols);
}
/* Dọn trọng số mái: median 3 diệt các đảo 1-2 cột do mép mái dựng đứng (cửa sổ
   dốc ±3 cột nhảy 0↔1 dọc bậc thềm hiên), dải dưới 6 cột bỏ hẳn, hai đầu fade
   4 cột để tuyết tan mượt ra trời thay vì đứt cái cúc. */
function wxRoofTrim(f, good, wgt, cols) {
  for (let pass = 0; pass < 2; pass++) {
    const o = Float32Array.from(wgt);
    for (let j = 0; j < cols; j++) {
      const a = o[Math.max(0, j - 1)], m = o[j], b = o[Math.min(cols - 1, j + 1)];
      wgt[j] = Math.max(Math.min(a, m), Math.min(Math.max(a, m), b));
    }
  }
  for (let j = 0; j < cols; j++) if (!good[j]) wgt[j] = 0;
  let j = 0;
  while (j < cols) {
    if (wgt[j] <= 0) { j++; continue; }
    let e = j; while (e < cols && wgt[e] > 0) e++;
    if (e - j < 6) { for (let q = j; q < e; q++) wgt[q] = 0; }
    else for (let q = 0; q < 4; q++) {
      const k = (q + 1) / 4;
      wgt[j + q] = Math.min(wgt[j + q], k);
      wgt[e - 1 - q] = Math.min(wgt[e - 1 - q], k);
    }
    j = e;
  }
  /* Bịt lỗ thủng 1-3 cột nằm giữa hai dải liền mạch: bậc thềm hiên làm trọng số
     chạm 0 đúng một nhát, để hở thì dải tuyết răng cưa đứt quãng. */
  j = 0;
  while (j < cols) {
    if (wgt[j] > 0) { j++; continue; }
    let e = j; while (e < cols && wgt[e] <= 0) e++;
    if (e - j <= 3 && j > 0 && e < cols) {
      const k = Math.min(wgt[j - 1], wgt[e]);
      for (let q = j; q < e; q++) wgt[q] = k;
    }
    j = e;
  }
  for (let q = 0; q < cols; q++) if (wgt[q] < .18) wgt[q] = 0;
  return { f: f, wgt: wgt };
}
/* Dự phòng khi quét alpha thất bại: nội suy bảng WX_ST đo tay (V50) thành cùng
   định dạng profile + trọng số, nên mái vẫn ôm dốc chứ không thành thanh ngang. */
function wxRoofTable(key, cols, dh) {
  const p = WX_ST[key]; if (!p) return null;
  const f = new Float32Array(cols);
  for (let j = 0; j < cols; j++) {
    const u = (j + .5) / cols * (p.length - 1), i0 = Math.floor(u), i1 = Math.min(p.length - 1, i0 + 1);
    f[j] = p[i0] + (p[i1] - p[i0]) * (u - i0);
  }
  return { f: f, wgt: wxWeight(f, cols, dh) };
}
/* Vẽ dải tuyết lên canvas mask: viền trên trắng muốt, bụng ngả băng #bae6fd /
   #dbeafe, đáy tan mờ; dốc đứng thì trọng số về 0 nên không còn vệt chéo. */
function wxRoofPaint(g, w, pr, dh) {
  const T = 7;
  for (let j = 0; j < w; j++) {
    const a = pr.wgt[j]; if (a <= .03) continue;
    const y = WX_PAD + pr.f[j] * dh;
    const gr = g.createLinearGradient(0, y - 2, 0, y + T * 1.75);
    gr.addColorStop(0, 'rgba(255,255,255,' + a.toFixed(3) + ')');
    gr.addColorStop(.30, 'rgba(250,253,255,' + (.95 * a).toFixed(3) + ')');
    gr.addColorStop(.62, 'rgba(186,230,253,' + (.60 * a).toFixed(3) + ')');
    gr.addColorStop(1, 'rgba(219,234,254,0)');
    g.fillStyle = gr;
    g.fillRect(j, y - 2, 1.25, T * 1.75 + 2);
  }
  g.lineJoin = 'round'; g.lineCap = 'round'; g.lineWidth = 1.7;
  g.strokeStyle = 'rgba(255,255,255,.96)';
  let open = false;
  for (let j = 0; j < w; j++) {
    if (pr.wgt[j] < .55) { if (open) { g.stroke(); open = false; } continue; }
    const y = WX_PAD + pr.f[j] * dh - .8;
    if (!open) { g.beginPath(); g.moveTo(j, y); open = true; } else g.lineTo(j, y);
  }
  if (open) g.stroke();
  for (let j = 5; j < w; j += 14) {          // gờ võng + giọt treo nhỏ dưới mép mái
    const a = pr.wgt[j]; if (a < .6) continue;
    const y = WX_PAD + pr.f[j] * dh + T * 1.3;
    g.fillStyle = 'rgba(226,242,254,' + (.5 * a).toFixed(3) + ')';
    g.beginPath(); g.ellipse(j, y, 2.7, 2.0, 0, 0, 6.283); g.fill();
  }
}
function wxRoofMask(key) {
  if (WX_MASK[key] !== undefined) return WX_MASK[key];
  WX_MASK[key] = wxRoofBake(key);
  return WX_MASK[key];
}
function wxRoofBake(key) {
  if (typeof SHEET === 'undefined' || typeof sheetW !== 'function') return null;
  const s = SHEET[key]; if (!s) return null;
  const dh = WX_ST_DH, dw = Math.round(sheetW(key, dh));
  if (dw < 24 || dw > 420) return null;
  const pr = wxRoofScan(s, dw, dh) || wxRoofTable(key, dw, dh);
  if (!pr) return null;
  const H = dh + WX_PAD;
  return { cv: wxBake('roof:' + key, dw, H, (g, w) => wxRoofPaint(g, w, pr, dh)), w: dw, h: H };
}
/* Dải tuyết đọng NGANG bake 1 lần theo khoá: mép trên gợn sin hài NGUYÊN nên
   ghép tile kín mép, thân trắng → bụng băng, đáy alpha gradient hoà vào gạch.
   Toạ độ vẽ neo theo lưới thế giới 260px (không trượt khi camera đổi). */
function wxDriftImg(tag, h) {
  const hh = Math.max(6, Math.round(h));
  return wxBake('drift:' + tag + ':' + hh, WX_DT_W, hh, (g, w) => {
    /* hạt giống băm từ tag để mỗi loại dải có pha gợn riêng mà vẫn trùng khoá
       cache (cùng tag + chiều cao -> tái dùng đúng 1 canvas). */
    let hs = 7; for (let i = 0; i < tag.length; i++) hs = (hs * 31 + tag.charCodeAt(i)) & 0xffff;
    const rnd = wxRnd(1000 + hs), a1 = rnd() * 6.283, a2 = rnd() * 6.283, a3 = rnd() * 6.283;
    g.beginPath(); g.moveTo(0, hh);
    for (let x = 0; x <= w; x += 2) {
      const u = x / w * 6.283;
      const y = hh * .26 + Math.sin(u + a1) * hh * .13 + Math.sin(2 * u + a2) * hh * .09 + Math.sin(3 * u + a3) * hh * .05;
      g.lineTo(x, Math.max(.5, y));
    }
    g.lineTo(w, hh); g.closePath();
    const gr = g.createLinearGradient(0, 0, 0, hh);
    gr.addColorStop(0, 'rgba(255,255,255,.96)');
    gr.addColorStop(.34, 'rgba(246,252,255,.9)');
    gr.addColorStop(.66, 'rgba(186,230,253,.55)');
    gr.addColorStop(1, 'rgba(219,234,254,0)');
    g.fillStyle = gr; g.fill();
  });
}
function wxDriftRun(x0, x1, yb, h, a, tag) {
  if (x1 <= x0 || a <= .012) return;
  const im = wxDriftImg(tag, h), pw = im.width;
  ctx.save();
  ctx.beginPath(); ctx.rect(x0, yb - h - 8, x1 - x0, h + 16); ctx.clip();
  ctx.globalAlpha = Math.min(1, a);
  for (let i = Math.floor(x0 / pw), x = i * pw; x < x1; i++, x += pw) {
    const k = 1 - ((i % 3 + 3) % 3) * .08;      // trụ tuyết cao thấp luân phiên
    ctx.drawImage(im, x, yb - h * k, pw, h * k);
  }
  ctx.restore();
}
/* Lớp phủ TINH TẾ cho vỉa hè + lòng đường thay các ellipse rời: one tile nhiều
   ụ mềm (gradient bake sẵn, vẽ lặp cả hai phía để liền mạch khi ghép). */
function wxSnowFilm(W0, W1, c) {
  if (c <= .01) return;
  const TW = 320, TH = 240;
  const im = wxBake('film', TW, TH, (g, w, h) => {
    const rnd = wxRnd(4711);
    for (let i = 0; i < 24; i++) {
      const px = rnd() * w, py = 14 + rnd() * (h - 28), r = 18 + rnd() * 34;
      for (let q = -1; q <= 1; q++) {
        const x = px + q * w;
        if (x + r < 0 || x - r > w) continue;
        const gr = g.createRadialGradient(x, py, 1, x, py, r);
        gr.addColorStop(0, 'rgba(252,254,255,.5)');
        gr.addColorStop(.55, 'rgba(226,242,254,.26)');
        gr.addColorStop(1, 'rgba(219,234,254,0)');
        g.fillStyle = gr;
        g.beginPath(); g.ellipse(x, py, r, r * .34, 0, 0, 6.283); g.fill();
      }
    }
  });
  ctx.globalAlpha = .16 + .3 * c;
  for (let x = Math.floor(W0 / TW) * TW; x < W1; x += TW)
    for (let y = 262; y < 600; y += TH) ctx.drawImage(im, x, y, TW, TH);
  ctx.globalAlpha = 1;
}
function wxSnowStreet(camX, VW) {
  const c = WX.cover, W0 = camX - 40, W1 = camX + VW + 40;
  const hasH = typeof ST_HOUSE_X !== 'undefined' && ST_HOUSE_X && typeof sheetW === 'function';
  ctx.save(); ctx.translate(-camX, 0);
  /* 1. phủ nền vỉa hè + mặt đường */
  wxSnowFilm(W0, W1, c);
  /* 2. dải tuyết chân tường 9 căn (đế sprite y=270 → chân tường 272) */
  if (hasH) WX_ST_KEYS.forEach((k, i) => {
    const cx = ST_HOUSE_X[i];
    if (cx < W0 - 240 || cx > W1 + 240) return;
    const w = sheetW(k, WX_ST_DH);
    wxDriftRun(cx - w / 2, cx + w / 2, 272, 7 + 9 * c, .3 + .55 * c, 'wall');
  });
  /* 3. hàng rào bụi cây: dải chân 278 + mũ mềm trên đỉnh (cùng phép đặt chỗ
         với drawStreetHedge game.js:3252 để tuyết khớp đúng từng bụi) */
  if (hasH && typeof ST_BUSH !== 'undefined' && ST_BUSH && ST_BUSH.length) {
    ST_HOUSE_X.forEach((cx, i) => {
      const mid = i ? (cx + ST_HOUSE_X[i - 1]) / 2 : cx - 170;
      [[mid - 30, 0], [mid + 34, 1]].forEach(([bx, o]) => {
        const bk = ST_BUSH[(i + o) % ST_BUSH.length], bh = 22 + ((i + o) % 3) * 5;
        const bw = sheetW(bk, bh);
        wxDriftRun(bx - bw / 2, bx + bw / 2, 278, 5 + 7 * c, .28 + .5 * c, 'bush');
        wxPile(bx, 278 - bh + 3, bw * .34, (3 + 3.4 * c) * .5, .3 + .5 * c);
      });
    });
  }
  /* 4. mép vỉa hè giáp lòng đường (dải bê tông y 346..352 của game.js:3427) */
  wxDriftRun(W0, W1, 351, 6 + 8 * c, .26 + .58 * c, 'curb');
  /* 5. MÁI Auto-Contour — mặt nạ bake sẵn của từng kiểu nhà, vẽ 1:1 theo nhà */
  if (hasH) WX_ST_KEYS.forEach((k, i) => {
    const cx = ST_HOUSE_X[i];
    if (cx < W0 - 240 || cx > W1 + 240) return;
    const m = wxRoofMask(k); if (!m) return;
    const dx = cx - m.w / 2, dy = 270 - WX_ST_DH - WX_PAD;
    ctx.globalAlpha = .22 + .78 * c;
    ctx.drawImage(m.cv, dx, dy, m.w, m.h);
    /* tuyết dày lên theo cover: vẽ lại lệch xuống 2.5px nên mépบน vẫn dính
       sống mái, chỉ phần bụng đầy thêm — không bao giờ hở khe như dải ngang */
    if (c > .45) { ctx.globalAlpha = (c - .45) * .9; ctx.drawImage(m.cv, dx, dy + 2.5, m.w, m.h); }
    ctx.globalAlpha = 1;
  });
  /* 6. nóc xe đang chạy + trụ đèn (đầu đèn + chân trụ) */
  if (typeof TRAFFIC !== 'undefined') TRAFFIC.forEach(v => {
    if (v.x < W0 || v.x > W1) return;
    const dw = (typeof sheetW === 'function' ? sheetW(v.k, v.h) : 40) * .46;
    wxCap(v.x - dw / 2, v.x + dw / 2, v.y - v.h + 1, 1.5 + 4 * c);
  });
  if (typeof ST_LAMPS !== 'undefined') ST_LAMPS.forEach(L => {
    if (L[0] < W0 || L[0] > W1) return;
    wxPile(L[0], 470 - L[2] + 3, 9 + 4 * c, (2.6 + 2.6 * c) * .5, .42 + .5 * c);
    wxDriftRun(L[0] - 15, L[0] + 15, 472, 5 + 6 * c, .3 + .5 * c, 'lamp');
  });
  /* 7. dấu chân (giữ nguyên) */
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
/* ---------- 4b. V55: HÌNH HỌC NỀN (mái bắn mưa · vũng · mạch PCB) ---------- */
/* Điểm bắn trên mái 8 toà Khu 1 — lấy từ WX_ROOF (đo từ bg_city.png). */
function wxRoofWorld() {
  if (WX.roofW) return WX.roofW;
  const out = [];
  WX_ROOF.forEach(r => {
    const n = Math.max(2, Math.round((r[1] - r[0]) / 30));
    for (let i = 0; i < n; i++) out.push([r[0] + (i + .5) * (r[1] - r[0]) / n, r[2] + 1]);
  });
  WX.roofW = out; return out;
}
/* Mái dốc 9 căn Phố Ngoài — cùng phép nội suy profile WX_ST mà wxSnowStreet dùng,
   nhưng kết quả TỆP TRỌNG world-x nên chỉ dựng một lần (sheetW không đổi). */
function wxRoofStreet() {
  if (WX.roofS) return WX.roofS;
  if (typeof ST_HOUSE_X === 'undefined' || typeof sheetW !== 'function') return [];
  const out = [];
  WX_ST_KEYS.forEach((k, i) => {
    const dh = 172, dw = sheetW(k, dh), p = WX_ST[k];
    const dx = ST_HOUSE_X[i] - dw / 2, dy = 270 - dh;
    for (let j = 0; j < p.length; j++) out.push([dx + dw * (j + .5) / p.length, dy + dh * p[j] + 1]);
  });
  WX.roofS = out; return out;
}
function wxHitStep(dt) {
  if (Math.random() > dt * 12) return;
  const camX = window._camX || 0, VW = (typeof vsLogicalW === 'function' ? vsLogicalW() : 960);
  let pts = null, worldSpace = false;
  if (S.scene === 'WORLD') { pts = wxRoofWorld(); }
  else if (S.scene === 'STREET') { pts = wxRoofStreet(); worldSpace = true; }
  const r = Math.random();
  let x, y;
  if (pts && pts.length && r < .55) {          // mái nhà
    const p = pts[(Math.random() * pts.length) | 0];
    x = p[0] + (Math.random() - .5) * 12; y = p[1];
  } else if (r < .78) {                         // mặt đất / mái hiên thấp
    x = Math.random() * VW; y = 330 + Math.random() * 260;
  } else {                                      // mặt đường, nhịp 60px cố định
    x = Math.floor(Math.random() * 16) * 60 + Math.random() * 40; y = 470 - Math.random() * 120;
  }
  if (worldSpace && (x < camX - 40 || x > camX + VW + 40)) return;   // ngoài khung nhìn: bỏ
  WX.hits.push({ x: x, y: y, age: 0, life: .45 + Math.random() * .2, rx: 4 + Math.random() * 7 });
  if (WX.hits.length > 40) WX.hits.shift();
}
function wxHitsDraw() {
  if (!WX.hits.length) return;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = 1.15;
  WX.hits.forEach(h => {
    const k = h.age / h.life, r = h.rx * (.35 + k * 1.5);
    ctx.strokeStyle = 'rgba(214,238,255,' + ((1 - k) * .5).toFixed(3) + ')';
    ctx.beginPath(); ctx.ellipse(h.x, h.y, r, r * .33, 0, 0, 6.283); ctx.stroke();
    if (k < .45) {   // hai giọt bật lên rồi rơi
      ctx.fillStyle = 'rgba(226,244,255,' + ((1 - k * 2) * .55).toFixed(3) + ')';
      const up = (1 - k * 2) * 7;
      ctx.fillRect(h.x - r * .6, h.y - up - 1.6, 1.6, 2.6);
      ctx.fillRect(h.x + r * .5, h.y - up * .7 - 1.6, 1.6, 2.6);
    }
  });
  ctx.restore();
}
/* Vũng nước Khu 1 — dựng một lần, loại ô rơi vào khối nhà/đài phun/collider. */
function wxPudWorld() {
  if (WX.pudW) return WX.pudW;
  const boxes = [];
  if (typeof blds !== 'undefined') blds.forEach(b => boxes.push([b.x, b.y, b.w, b.h]));
  if (typeof WORLD_PROPS !== 'undefined') WORLD_PROPS.forEach(b => boxes.push(b));
  if (typeof FOUNTAIN !== 'undefined')
    boxes.push([FOUNTAIN.x - FOUNTAIN.rx, FOUNTAIN.y - FOUNTAIN.ry, FOUNTAIN.rx * 2, FOUNTAIN.ry * 2]);
  const rnd = wxRnd(5150), out = [];
  for (let i = 0; i < 160 && out.length < 15; i++) {
    const x = 40 + rnd() * 880, y = 296 + rnd() * 250;
    if (wxInAnyBox(x, y, boxes, 14)) continue;
    out.push({ x: x, y: y, rx: 20 + rnd() * 30, ph: rnd() * 6.283 });
  }
  WX.pudW = out; return out;
}
function wxPudDraw(p, rc) {
  const im = wxPuddleImg();
  if (!im || rc <= .02) return;
  const wob = 1 + Math.sin(WX.t * 1.7 + (p.ph || 0)) * .04;
  const rx = p.rx * (.35 + .65 * rc), ry = rx * (p.f || .5) * wob;
  ctx.globalAlpha = Math.min(.92, .25 + .68 * rc);
  ctx.drawImage(im, p.x - rx, p.y - ry, rx * 2, ry * 2);
  ctx.globalAlpha = 1;
}
/* Vũng Phố Ngoài: lưới world-x 170px — mỗi ô một vũng, mốc nguyên nên cuộn
   camera không làm vũng trượt/sinh mất (cùng khuôn wxSnowStreet dùng ô 60px).
   Ba giải chọn theo nơi KHÔNG có sprite cao: vỉa hè (chân NPC), sát mép đường
   dưới gầm xe (LANE_NEAR 425) và đáy bãi cỏ sau hàng cây. Lớp phủ thời tiết vẽ
   SAU cùng, nên vũng đặt giữa lòng đường hay giữa bụi cây sẽ che xe/cây. */
function wxPudStreet(W0, W1, rc) {
  for (let gx = Math.floor(W0 / 170) * 170; gx < W1; gx += 170) {
    const hh = ((gx / 170) | 0) % 7, hn = (hh < 0 ? hh + 7 : hh);
    wxPudDraw({ x: gx + hn * 13 + 6, y: 300 + (hn % 3) * 16, rx: 22 + (hn % 4) * 7, ph: hn, f: .42 }, rc);
    wxPudDraw({ x: gx + 62 - hn * 6, y: 440 + (hn % 2) * 5, rx: 30 + (hn % 3) * 10, ph: hn + 2, f: .3 }, rc);
    wxPudDraw({ x: gx + 104, y: 566 + (hn % 2) * 14, rx: 24 + (hn % 3) * 8, ph: hn + 4, f: .34 }, rc);
  }
}
/* Mạch PCB in trên mặt đất Khu 1: viền chân 8 toà + 3 tuyến quảng trường gấp
   khúc 90° (chỉ khúc vuông góc, đúng chất layout bo mạch). */
function wxTraces() {
  if (WX.trace) return WX.trace;
  const raw = [];
  if (typeof blds !== 'undefined') blds.forEach(b => {
    const y = b.y + b.h;
    raw.push([[b.x - 12, y], [b.x + 16, y], [b.x + 30, y + 13], [b.x + b.w - 30, y + 13], [b.x + b.w - 16, y], [b.x + b.w + 12, y]]);
    raw.push([[b.x + b.w * .5, y + 13], [b.x + b.w * .5, y + 40]]);
  });
  raw.push([[44, 448], [236, 448], [258, 468], [520, 468], [544, 448], [920, 448]]);
  raw.push([[62, 522], [300, 522], [326, 542], [700, 542], [726, 522], [902, 522]]);
  raw.push([[286, 300], [286, 358], [306, 378], [306, 430]]);
  WX.trace = raw.map(pts => {
    const seg = []; let total = 0;
    for (let i = 1; i < pts.length; i++) {
      const L = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      seg.push(L); total += L;
    }
    return { pts: pts, seg: seg, total: total };
  });
  return WX.trace;
}
function wxTraceAt(tr, d) {
  let want = d * tr.total;
  for (let i = 0; i < tr.seg.length; i++) {
    if (want <= tr.seg[i]) {
      const k = tr.seg[i] ? want / tr.seg[i] : 0, a = tr.pts[i], b = tr.pts[i + 1];
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    }
    want -= tr.seg[i];
  }
  const l = tr.pts[tr.pts.length - 1];
  return [l[0], l[1]];
}
function wxTracesDraw(list, W0, W1, mc) {
  if (mc <= .02) return;
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(34,197,94,' + (.10 + .26 * mc) + ')'; ctx.lineWidth = 2.4;
  ctx.beginPath();
  list.forEach(tr => {
    if (tr.pts[tr.pts.length - 1][0] < W0 || tr.pts[0][0] > W1) return;
    ctx.moveTo(tr.pts[0][0], tr.pts[0][1]);
    for (let i = 1; i < tr.pts.length; i++) ctx.lineTo(tr.pts[i][0], tr.pts[i][1]);
  });
  ctx.stroke();
  ctx.strokeStyle = 'rgba(187,247,208,' + (.05 + .13 * mc) + ')'; ctx.lineWidth = .8; ctx.stroke();
  /* pad hàn ở hai đầu tuyến */
  ctx.fillStyle = 'rgba(187,247,208,' + (.18 + .42 * mc) + ')';
  list.forEach(tr => {
    [tr.pts[0], tr.pts[tr.pts.length - 1]].forEach(p => {
      if (p[0] < W0 || p[0] > W1) return;
      ctx.beginPath(); ctx.arc(p[0], p[1], 2.1, 0, 6.283); ctx.fill();
    });
  });
  ctx.restore();
}
/* Xung gói tin Khu 1: chạy dọc theo từng tuyến đã cache (độ dài đo một lần) */
function wxPacketsWorld(W0, W1, mc) {
  if (mc <= .03) return;
  const im = wxPixelImg('120,255,180'), T = wxTraces();
  if (!T.length) return;
  WX.pulses.forEach(p => {
    const tr = T[p.ti % T.length]; if (!tr) return;
    const q = wxTraceAt(tr, (p.d + p.ph) % 1);
    if (q[0] < W0 - 20 || q[0] > W1 + 20) return;
    ctx.globalAlpha = .35 + .55 * mc;
    ctx.drawImage(im, q[0] - 9, q[1] - 9, 18, 18);
    ctx.globalAlpha = 1;
  });
}
/* Xung gói tin Phố Ngoài: lưới ô 220px world-x chạy dọc mép vỉa hè (352) và
   mép nhựa (447) — mỗi ô một gói, vị trí = (t*vận tốc + hash ô) mod 220 nên
   cuộn camera không làm gói nhảy chỗ. */
function wxPacketsStreet(W0, W1, mc) {
  if (mc <= .03) return;
  const im = wxPixelImg('120,255,180');
  for (let gx = Math.floor(W0 / 220) * 220; gx < W1; gx += 220) {
    const n = Math.abs(((gx / 220) | 0)) % 7;
    for (let s = 0; s < 2; s++) {
      const d = ((WX.t * (58 + n * 9) + s * 97 + n * 31) % 220);
      const x = gx + d, y = s ? 447 : 352;
      ctx.globalAlpha = .35 + .5 * mc;
      ctx.drawImage(im, x - 9, y - 9, 18, 18);
      ctx.globalAlpha = 1;
    }
  }
}
/* Dấu chân GLITCH của matrix: ô pixel neon + bóng số lệch khung sau lưng */
function wxGlitchDraw(W0, W1, mc) {
  if (mc <= .05) return;
  const im = wxPixelImg('134,239,172');
  WX.gprint.forEach(p => {
    if (p.x < W0 || p.x > W1) return;
    const a = Math.max(0, 1 - p.age / 1.8) * mc;
    if (a <= .01) return;
    ctx.globalAlpha = a * .8;
    ctx.drawImage(im, p.x - 12, p.y - 12, 24, 24);
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(187,247,208,' + (a * .85).toFixed(3) + ')';
    ctx.fillRect(p.x - 5, p.y - 1.5, 3, 3);
    ctx.fillRect(p.x + 2, p.y - 3, 3, 3);
  });
  WX.ghost.forEach(g => {
    if (g.x < W0 - 40 || g.x > W1 + 40) return;
    const a = Math.max(0, 1 - g.age / .5) * mc;
    if (a <= .01) return;
    const off = Math.sin(g.age * 30) * 4;
    ctx.strokeStyle = 'rgba(74,222,128,' + (a * .55).toFixed(3) + ')';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(g.x - 9 + off, g.y - 16, 18, 32);
    ctx.strokeRect(g.x - 9 - off * .6, g.y - 12, 18, 26);
    ctx.fillStyle = 'rgba(187,247,208,' + (a * .8).toFixed(3) + ')';
    ctx.font = 'bold 9px Consolas,Menlo,monospace';
    ctx.fillText(WX_GLYPH[((g.age * 60) | 0) % WX_GLYPH.length], g.x - 2 + off, g.y + 3);
  });
}

/* ---------- 4c. V55: ☀️ NẮNG ĐẸP ---------- */
/* Toàn bộ là screen-space nên WORLD/STREET dùng chung được; tia sáng nghiêng từ
   góc trên TRÁI theo spec, alpha tối đa .13 nên không chói. */
function wxSunSky(VW) {
  const im = wxRayImg();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  cvSmoothSafe();
  if (im) {
    for (let i = 0; i < 5; i++) {
      const ph = i * 1.31, sway = Math.sin(WX.t * .21 + ph) * .012;
      const x = VW * (.02 + i * .19) + sway * VW, a = .055 + (i % 2) * .035 + Math.sin(WX.t * .33 + ph) * .012;
      ctx.save();
      ctx.translate(x, -30); ctx.rotate(.30 + i * .012);
      ctx.globalAlpha = Math.max(.02, a);
      ctx.drawImage(im, -60, 0, 120, 620);
      ctx.restore();
    }
  }
  const gl = wxGlowImg('255,226,150');
  WX.motes.forEach(o => {
    const x = o.x * VW, y = o.y * 600, tw = .55 + .45 * Math.sin(WX.t * 2.1 + o.ph);
    const r = o.r * 4.6;
    ctx.globalAlpha = Math.min(.5, o.a * tw * .5);
    ctx.drawImage(gl, x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
    ctx.fillStyle = o.warm > .5 ? 'rgba(255,246,214,' + (o.a * tw).toFixed(3) + ')'
                                : 'rgba(255,224,168,' + (o.a * tw * .85).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(x, y, o.r, 0, 6.283); ctx.fill();
  });
  ctx.globalAlpha = 1;
  ctx.restore();
  ctx.fillStyle = 'rgba(255,214,140,0.045)'; ctx.fillRect(0, 0, VW, 600);
}
/* Lấp lánh mặt nước Đài Phun Nước + hắt sáng lên bờ */
function wxSunFountain() {
  if (typeof FOUNTAIN === 'undefined') return;
  const F = FOUNTAIN, gl = wxGlowImg('255,248,214');
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 9; i++) {
    const ph = (WX.t * .7 + i * .41) % 1;
    if (ph > .55) continue;
    const ang = Math.PI * (.15 + .7 * ((i * 0.618) % 1));
    const x = F.x + Math.cos(ang) * F.rx * (.35 + .5 * Math.sin(i * 2.3 + WX.t * .6));
    const y = F.y + Math.sin(ang) * F.ry * .5 + 4;
    const k = Math.sin(ph / .55 * Math.PI), r = 3 + k * 9;
    ctx.globalAlpha = .10 + .2 * k;
    ctx.drawImage(gl, x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = .30 + .5 * k;
    ctx.fillStyle = '#fffbe8';
    ctx.beginPath(); ctx.arc(x, y, 1.5, 0, 6.283); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}
function cvSmoothSafe() {
  if (typeof cvSmooth === 'function') { try { cvSmooth(); } catch (e) {} }
}

/* ---------- 4d. V55+V61: ĐỒ THEO CHẾ ĐỘ (IMG.wSunnyProps / wRainProps / wMatrixProps / xianxiaNpcs) ---------- */
function wxWProps(W0, W1) {
  const m = S.weather, tbl = WX_WPROP[m];
  if (!tbl) return;
  const spots = tbl[S.scene];
  if (!spots) return;
  const img = (typeof IMG !== 'undefined') ? IMG[WX_IMG[m]] : null;
  if (!img || !img.width) return;
  /* Lưới ô theo TỪNG sheet: ba sheet V55 chia đôi, sheet trạm Khu 7 4 cột. */
  const G = WX_WGEO[m] || WX_WPROP;
  const cw0 = img.width / (G.COLS || 2), ch0 = img.height;
  const T = WX.t;
  spots.forEach(([gx, gy, cell, H]) => {
    if (gx < W0 - 190 || gx > W1 + 190) return;
    const k = H / G.INK, cw = G.CW * k, chh = G.CH * k;
    let dx = gx - cw / 2, dy = gy - chh * G.FOOT;
    if (m === 'matrix' && cell === 1) dy += Math.sin(T * 1.25) * 3;   // khối lượng tử nhấp nhô
    /* vệt ướt/quầng sáng DƯỚI đồ (vẽ trước sprite để không che nét) */
    if (m === 'rain') {
      ctx.fillStyle = 'rgba(38,64,104,' + (.16 + .2 * WX.rainCover) + ')';
      ctx.beginPath(); ctx.ellipse(gx, gy + 2, cw * .46, 6, 0, 0, 6.283); ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(24,40,30,' + (m === 'matrix' ? .3 : .17) + ')';
      ctx.beginPath(); ctx.ellipse(gx, gy + 2, cw * .38, 5, 0, 0, 6.283); ctx.fill();
    }
    /* ☯️: vòng trận hà đồ xoay dưới chân + quầng ngọc bích lan lên thân đồ */
    if (m === 'xianxia') {
      const gl = wxGlowImg(cell === 2 ? '250,204,21' : '45,212,191');
      const r = cw * .78 + Math.sin(T * 1.3 + cell) * 4;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .22;
      ctx.drawImage(gl, gx - r, gy - r * .62, r * 2, r * 1.24);
      ctx.globalAlpha = 1; ctx.restore();
      ctx.strokeStyle = 'rgba(153,246,228,' + (.16 + .1 * Math.sin(T * 1.7)) + ')';
      ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.ellipse(gx, gy + 1, cw * .46, cw * .15, 0, 0, 6.283); ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = T * .5 + i * 1.047;
        ctx.beginPath();
        ctx.arc(gx + Math.cos(a) * cw * .46, gy + 1 + Math.sin(a) * cw * .15, 1.5, 0, 6.283);
        ctx.fillStyle = 'rgba(226,255,246,.5)'; ctx.fill();
      }
    }
    if (m === 'sun' && cell === 1) {                       // trụ năng lượng hấp haul sáng
      const gl = wxGlowImg('255,214,120'), r = 34 + Math.sin(T * 1.1) * 3;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = .30; ctx.drawImage(gl, gx - r, dy + chh * .06 - r, r * 2, r * 2);
      ctx.globalAlpha = 1; ctx.restore();
      ctx.fillStyle = 'rgba(255,206,120,' + (.10 + .05 * Math.sin(T * 1.1)) + ')';
      ctx.beginPath(); ctx.ellipse(gx, gy + 2, cw * .5, 7, 0, 0, 6.283); ctx.fill();
    }
    if (m === 'matrix') {                                   // cột hologram: cột sáng + khối: quầng
      const rgb = cell === 0 ? '110,231,183' : '74,222,128';
      const gl = wxGlowImg(rgb);
      if (cell === 0) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .3;
        ctx.drawImage(gl, gx - 40, dy - 26, 80, 80);
        ctx.globalAlpha = 1; ctx.restore();
        ctx.strokeStyle = 'rgba(187,247,208,' + (.16 + .12 * Math.sin(T * 2.2)) + ')';
        ctx.lineWidth = 1.4;
        for (let i = 0; i < 3; i++) {
          const yy = dy - 6 - i * 9, ww = 16 - i * 3;
          ctx.beginPath(); ctx.ellipse(gx, yy, ww, ww * .3, 0, 0, 6.283); ctx.stroke();
        }
      } else {
        const r = 26 + Math.sin(T * 1.6) * 4;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .26;
        ctx.drawImage(gl, gx - r, dy + chh * .3 - r, r * 2, r * 2);
        ctx.globalAlpha = 1; ctx.restore();
      }
    }
    cvSmoothSafe();
    ctx.drawImage(img, cell * cw0, 0, cw0, ch0, dx, dy, cw, chh);
    /* ---- lớp SÁNG TRÊN nét ---- */
    if (m === 'sun' && cell === 0) {          // hơi lạnh bốc lên từ xe kem
      const gl = wxGlowImg('232,244,252');
      for (let i = 0; i < 5; i++) {
        const ph = ((T * .34 + i * .2) % 1);
        const x = dx + cw * (.2 + .1 * i) + Math.sin(ph * 5 + i) * 5;
        const y = dy + chh * .42 - ph * 40;
        const r = 5 + ph * 13, a = (1 - ph) * .2;
        if (a <= .01) continue;
        ctx.globalAlpha = a; ctx.drawImage(gl, x - r, y - r, r * 2, r * 2);
      }
      ctx.globalAlpha = 1;
    }
    if (m === 'rain' && cell === 1) {         // đèn cảnh báo vàng nhấp nháy
      const on = Math.sin(T * 5.4) > .1;
      const gl = wxGlowImg(on ? '255,186,72' : '180,120,40');
      const bx = gx + cw * .12, by = dy + chh * .18, r = on ? 20 : 11;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = on ? .5 : .16; ctx.drawImage(gl, bx - r, by - r, r * 2, r * 2);
      ctx.globalAlpha = 1; ctx.restore();
    }
    if (m === 'rain' && cell === 0) {         // ô nhỏ giọt xuống vũng dưới chân
      const gl = wxGlowImg('198,226,250');
      for (let i = 0; i < 3; i++) {
        const ph = ((T * .9 + i * .33) % 1);
        const x = gx - cw * .2 + i * cw * .2, y = dy + chh * .5 + ph * (chh * .45);
        ctx.globalAlpha = (1 - ph) * .5;
        ctx.drawImage(gl, x - 3, y - 3, 6, 6);
      }
      ctx.globalAlpha = 1;
    }
    if (m === 'xianxia') {                    // làn linh khí bốc lên từ lò/trận
      const gl = wxGlowImg(cell === 2 ? '253,224,71' : '94,234,212');
      for (let i = 0; i < 4; i++) {
        const ph = ((T * .42 + i * .25 + cell * .4) % 1);
        const x = gx + Math.sin(ph * 5.1 + i * 1.9) * cw * .22;
        const y = dy + chh * .62 - ph * chh * .95;
        const r = 3 + ph * 11, a = Math.sin(ph * Math.PI) * .3;
        if (a <= .01) continue;
        ctx.globalAlpha = a; ctx.drawImage(gl, x - r, y - r, r * 2, r * 2);
      }
      ctx.globalAlpha = 1;
    }
  });
}

/* ---------- 4e. V55: 🌧️ MƯA RÀO — 2 tầng · vũng tích tụ · sấm chớp ---------- */
/* Nối điểm thành sub-path — KHÔNG gọi beginPath bên trong: một tia sét gồm
   thân + 4-5 nhánh phải nằm trong CÙNG một path rồi stroke hai lần (lệ + lõi).
   Nếu mỗi nhánh tự beginPath thì path chỉ còn nhánh cuối, thân tia biến mất. */
function wxBoltPath(b, pts) {
  b.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) b.lineTo(pts[i][0], pts[i][1]);
}
function wxRain(VW, camX) {
  const rc = WX.rainCover, sc = S.scene;
  const W0 = sc === 'STREET' ? camX - 60 : -60, W1 = sc === 'STREET' ? camX + VW + 60 : VW + 60;
  /* 1. trời âm u — sắc xanh xám lạnh, đủ tối để thấy chớp nhưng không che nền */
  ctx.fillStyle = 'rgba(15,28,52,0.22)'; ctx.fillRect(0, 0, VW, 600);
  /* 2. MẶT ĐẤT: vũng nước loang dần theo rainCover + vòng bắn + chân bắn nước */
  ctx.save();
  if (sc === 'STREET') ctx.translate(-camX, 0);
  if (sc === 'WORLD') wxPudWorld().forEach(p => wxPudDraw(p, rc));
  else if (sc === 'STREET') wxPudStreet(W0, W1, rc);
  wxHitsDraw();
  if (WX.kick.length) {
    const gl = wxGlowImg('206,232,255');
    WX.kick.forEach(k => {
      const t = k.age / .5;
      ctx.strokeStyle = 'rgba(222,242,255,' + ((1 - t) * .5).toFixed(3) + ')';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(k.x, k.y, 4 + t * 15, (4 + t * 15) * .32, 0, 0, 6.283); ctx.stroke();
      ctx.globalAlpha = (1 - t) * .6;
      for (let i = 0; i < 3; i++) {
        const a = (i * 2.1 + k.d) * .8, r = t * 13;
        ctx.drawImage(gl, k.x + Math.cos(a) * r - 2.5, k.y - 10 - Math.sin(a) * r * .9 - 2.5, 5, 5);
      }
      ctx.globalAlpha = 1;
    });
  }
  if (sc === 'WORLD' || sc === 'STREET') wxWProps(W0, W1);
  ctx.restore();
  /* 3. tầng mưa XA: vệt mảnh nhạt, chậm hơn và đứng hơn tầng gần — một path
         duy nhất cho 70 vệt nên rẻ hơn nhiều so với gradient/hạt riêng lẻ. */
  ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = .9;
  ctx.strokeStyle = 'rgba(190,218,246,' + (.2 + .18 * rc) + ')';
  ctx.beginPath();
  WX.rfar.forEach(d => {
    const x = d.x * VW, y = d.y * 600;
    ctx.moveTo(x, y); ctx.lineTo(x - d.len * .28, y + d.len);
  });
  ctx.stroke();
  ctx.restore();
  /* 4. tầng mưa GẦN: vệt thật, xiên theo gió, dày lên khi mưa lâu */
  ctx.save(); ctx.lineCap = 'round';
  const slant = 3.2 + Math.sin(WX.t * .23) * 1.8;
  ctx.lineWidth = 1.25; ctx.strokeStyle = 'rgba(206,230,255,' + (.42 + .2 * rc) + ')';
  ctx.beginPath();
  WX.drops.forEach(d => {
    const x = d.x * VW, y = d.y * 600;
    ctx.moveTo(x, y); ctx.lineTo(x - slant, y + d.len);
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
  /* 5. TIA SÉT phân nhánh + chớp sáng */
  const b = WX.bolt;
  if (b) {
    const k = Math.max(0, 1 - b.t / b.life);
    const flick = b.t < .05 ? 1 : (Math.sin(b.t * 52) > -.25 ? 1 : .3);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(176,214,255,' + (.22 * k * flick).toFixed(3) + ')'; ctx.lineWidth = 7;
    ctx.beginPath(); wxBoltPath(ctx, b.pts); b.br.forEach(s => wxBoltPath(ctx, s)); ctx.stroke();
    ctx.strokeStyle = 'rgba(244,251,255,' + (.8 * k * flick).toFixed(3) + ')'; ctx.lineWidth = 1.8;
    ctx.beginPath(); wxBoltPath(ctx, b.pts); b.br.forEach(s => wxBoltPath(ctx, s)); ctx.stroke();
    const gl = wxGlowImg('210,234,255'), g = b.ground;
    ctx.globalAlpha = .5 * k; ctx.drawImage(gl, g[0] - 60, g[1] - 34, 120, 68);
    ctx.globalAlpha = 1; ctx.restore();
  }
  if (WX.flash > 0) {
    ctx.fillStyle = 'rgba(198,226,255,' + (WX.flash * .36).toFixed(3) + ')';
    ctx.fillRect(0, 0, VW, 600);
  }
}
const WX_GLYPH = '01<>{}[]()/\|*+=#$%&ABCDEFabcdef0123456789';
/* Token đặc trưng IT — xuất hiện thưa ở đầu cột, đúng chất "mưa log" hơn chuỗi
   ký tự ngẫu nhiên thuần. */
const WX_TOKEN = ['404', '0xFF', 'SYN', 'ACK', 'ROOT', 'DHCP', 'eth0', 'ping'];
function wxTok(c, j) {
  const h = (c.s * 31 + j * 7 + ((c.y * 2) | 0)) >>> 0;
  if (j === 0 && c.tok === 0 && (h % 7) === 0) return WX_TOKEN[(h >>> 3) % WX_TOKEN.length];
  return WX_GLYPH[h % WX_GLYPH.length];
}
function wxMatrix(VW, camX) {
  const mc = WX.matrixCover, sc = S.scene;
  const W0 = sc === 'STREET' ? camX - 60 : -60, W1 = sc === 'STREET' ? camX + VW + 60 : VW + 60;
  /* 1. màn đêm IT — nhạt hơn bản V50 (0.5 → 0.24) để còn thấy nền phố */
  ctx.fillStyle = 'rgba(2,16,10,0.24)'; ctx.fillRect(0, 0, VW, 600);
  /* 2. TẦNG XA: tấm glyph bake sẵn cuộn dọc — 300+ chữ mà fillText mỗi frame
         là hết ngân sách frame trên iPhone, drawImage thì không. */
  const far = wxMatFarImg();
  if (far) {
    ctx.save(); ctx.globalAlpha = .3 + .35 * mc;
    const oy = (WX.t * 22) % 512;
    for (let y = -512 + oy; y < 600; y += 512)
      for (let x = 0; x < VW; x += 512) ctx.drawImage(far, x, y);
    ctx.restore();
  }
  /* 3. mạch PCB + gói tin + dấu chân glitch: mặt đất, theo toạ độ cảnh */
  ctx.save();
  if (sc === 'STREET') ctx.translate(-camX, 0);
  if (sc === 'WORLD') {
    wxTracesDraw(wxTraces(), W0, W1, mc); wxPacketsWorld(W0, W1, mc);
  } else if (sc === 'STREET') {
    const list = [];
    for (let gx = Math.floor(W0 / 220) * 220; gx < W1; gx += 220) {
      const n = ((gx / 220) | 0) % 5, nn = n < 0 ? n + 5 : n;
      /* wxTracesDraw đọc tr.pts (Khu 1 cache thành {pts,seg,total}) — tuyến
         Phố Ngoài dựng tức thì nên cũng phải bọc cùng khuôn, nếu không nó
         ném ngay dòng đầu và cả lớp matrix STREET biến mất trong try/catch. */
      list.push({ pts: [[gx, 352], [gx + 84, 352], [gx + 106, 336], [gx + 172, 336], [gx + 196, 352], [gx + 220, 352]] });
      list.push({ pts: [[gx + 30, 447], [gx + 118, 447], [gx + 146, 447 - (nn % 2) * 34], [gx + 214, 447 - (nn % 2) * 34]] });
      list.push({ pts: [[gx + 106, 336], [gx + 106, 306 - nn * 5]] });
    }
    wxTracesDraw(list, W0, W1, mc); wxPacketsStreet(W0, W1, mc);
  }
  wxGlitchDraw(W0, W1, mc);
  if (sc === 'WORLD' || sc === 'STREET') wxWProps(W0, W1);
  ctx.restore();
  /* 4. TẦNG GẦN: 46 cột chữ thật — cột chẵn xa (nhỏ, chậm, nhạt), cột lẻ gần
         (to, sáng, đầu glyph trắng-neon theo đúng yêu cầu #bbf7d0 → đuôi #22c55e) */
  const gap = VW / WX.cols.length;
  ctx.textAlign = 'center';
  for (let i = 0; i < WX.cols.length; i++) {
    const c = WX.cols[i], x = gap * (i + .5), near = !!c.z;
    const step = near ? 17 : 13;
    ctx.font = (near ? 'bold 14px ' : '11px ') + 'Consolas,Menlo,monospace';
    for (let j = 0; j < c.n; j++) {
      const y = (c.y - j) * step;
      if (y < -step || y > 620) continue;
      const g = wxTok(c, j);
      ctx.fillStyle = j === 0
        ? (near ? 'rgba(187,247,208,.95)' : 'rgba(134,239,172,.6)')
        : 'rgba(34,197,94,' + Math.max(0, (near ? .72 : .4) - j * (near ? .1 : .07)) + ')';
      ctx.fillText(g, x, y);
    }
  }
  /* 5. quét màn hình (scanline) thỉnh thoảng chạy từ trên xuống */
  if (WX.scan >= 0 && WX.scan < 620) {
    const y = WX.scan;
    const lg = ctx.createLinearGradient(0, y - 26, 0, y + 26);
    lg.addColorStop(0, 'rgba(34,197,94,0)');
    lg.addColorStop(.5, 'rgba(187,247,208,' + (.10 + .1 * mc) + ')');
    lg.addColorStop(1, 'rgba(34,197,94,0)');
    ctx.fillStyle = lg; ctx.fillRect(0, y - 26, VW, 52);
  }
  ctx.fillStyle = 'rgba(0,255,140,0.05)'; ctx.fillRect(0, 0, VW, 600);
  ctx.textAlign = 'left';
}
/* ---------- 4h. V61: ☯️ LINH KHÍ TU TIÊN ---------- */
/* Cánh đào + linh khí vẽ theo SCREEN (không cần biết camera), còn vòng gợn chân
   ở HỆ WORLD nên phải nằm trong translate(-camX) — y khuôn tầng vũng nước 💧.
   108 cánh mỗi khung bằng đúng số bông tuyết ❄️ V50 đã đo 60fps, ellipse() nhận
   luôn tham số xoay nên khỏi save/rotate/restore từng hạt. */
function wxXianxia(VW, camX) {
  const sc = S.scene;
  const W0 = sc === 'STREET' ? camX - 60 : -60, W1 = sc === 'STREET' ? camX + VW + 60 : VW + 60;
  if (sc === 'WORLD' || sc === 'STREET') {
    ctx.save();
    if (sc === 'STREET') ctx.translate(-camX, 0);
    WX.ripples.forEach(p => {
      const t = p.age / 1.15, a = (1 - t) * (1 - t), r = 5 + t * 27;
      ctx.strokeStyle = 'rgba(153,246,228,' + (a * .5).toFixed(3) + ')';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * .34, 0, 0, 6.283); ctx.stroke();
      ctx.strokeStyle = 'rgba(253,224,71,' + (a * .3).toFixed(3) + ')';
      ctx.beginPath(); ctx.ellipse(p.x, p.y, r * .55, r * .19, 0, 0, 6.283); ctx.stroke();
    });
    wxWProps(W0, W1);
    ctx.restore();
  }
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const gj = wxGlowImg('94,234,212'), gd = wxGlowImg('253,224,71');
  WX.motes.forEach(o => {
    const x = o.x * VW, y = o.y * 600, tw = .5 + .5 * Math.sin(WX.t * 1.9 + o.ph);
    const r = o.r * 3.8;
    ctx.globalAlpha = Math.min(.32, o.a * tw * .5);
    ctx.drawImage(o.warm > .74 ? gd : gj, x - r, y - r, r * 2, r * 2);
  });
  ctx.globalAlpha = 1; ctx.restore();
  for (let i = 0; i < WX.flakes.length; i++) {
    const f = WX.flakes[i], x = f.x * VW, y = f.y * 600, rr = f.r * 1.6;
    ctx.fillStyle = 'rgba(' + (f.z === 2 ? '251,146,193' : f.z === 1 ? '255,190,216' : '255,216,234') +
                    ',' + (f.a * .82).toFixed(3) + ')';
    ctx.beginPath(); ctx.ellipse(x, y, rr, rr * .42, f.ph, 0, 6.283); ctx.fill();
  }
  ctx.fillStyle = 'rgba(196,246,228,0.05)'; ctx.fillRect(0, 0, VW, 600);
}
/* Bảng điểm đặt đồ theo chế độ hiện hành: tuyết dùng WX_SPOT (V50), bốn chế độ
   V55+V61 dùng WX_WPROP. Cùng một hàm để wxPropsFront không phải biết ai đang bật. */
function wxSpots() {
  const m = S.weather;
  if (m === 'snow') return WX_SPOT[S.scene];
  const tbl = WX_WPROP[m];
  return tbl ? tbl[S.scene] : null;
}
function wxAfterRender() {
  const m = S.weather;
  /* Khu 7 đã tự có hoa đào + linh khí + quầng trận của riêng nó (XX_FX trong
     js/xianxia.js). Phủ thêm lớp thời tiết thành phố lên tông môn là hai đám
     hạt cắt chéo nhau — cùng lý do Khu 5/Khu 6 đứng ngoài. */
  if (S.scene === 'XIANXIA') return;
  const VW = (typeof vsLogicalW === 'function' ? vsLogicalW() : 960);
  const KX = (typeof vsKx === 'function' ? vsKx() : 1);
  const camX = window._camX || 0;
  const outdoor = S.scene !== 'INPEACE' && S.scene !== 'HELL';
  ctx.save();
  ctx.setTransform(KX, 0, 0, 1, 0, 0);
  if (m === 'sun') {
    /* Nắng chỉ vẽ ở Khu 1 + Phố Ngoài: Thiên Đàng đã có tia nắng riêng của
       js/cloud-vfx.js (V54), vẽ thêm là hai bộ tia chéo nhau. */
    if (S.scene === 'WORLD') { wxSunSky(VW); wxSunFountain(); wxWProps(-60, VW + 60); wxPropsFront(); }
    else if (S.scene === 'STREET') {
      ctx.save(); ctx.translate(-camX, 0); wxWProps(camX - 60, camX + VW + 60); ctx.restore();
      wxSunSky(VW); wxPropsFront(camX);
    }
  } else if (m === 'rain') {
    wxRain(VW, camX);
    if (S.scene === 'WORLD') wxPropsFront();
    else if (S.scene === 'STREET') wxPropsFront(camX);
  } else if (m === 'matrix') {
    wxMatrix(VW, camX);
    if (S.scene === 'WORLD') wxPropsFront();
    else if (S.scene === 'STREET') wxPropsFront(camX);
  } else if (m === 'xianxia') {
    wxXianxia(VW, camX);
    if (S.scene === 'WORLD') wxPropsFront();
    else if (S.scene === 'STREET') wxPropsFront(camX);
  } else if (S.scene === 'WORLD') { wxSnowWorld(VW); wxPropsFront(); }
  else if (S.scene === 'STREET') { wxSnowStreet(camX, VW); wxPropsFront(camX); }
  else if (outdoor) {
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
  const spots = wxSpots();
  if (!spots || typeof drawSprite !== 'function') return;
  const feet = S.p.y + 30;
  if (!spots.some(s => feet > s[1] - 4)) return;
  const cam = S.scene === 'STREET' ? (camX || 0) : 0;
  ctx.save(); ctx.translate(-cam, 0);
  drawSprite(S.p.x + cam, S.p.y, 'p');
  ctx.restore();
}

/* ---------- 4f. V55: SÉT + ÂM MÔI TRƯỜNG TỔNG HỢP (Web Audio) ---------- */
/* Tia sét dựng một lần rồi vẽ trong ~0.4 giây: thân chính gãy khúc 9-14 đoạn
   + 2-4 nhánh, tất cả toạ độ SCREEN nên không phải lo hệ toạ độ thế giới. */
function wxMakeBolt(VW) {
  const rnd = wxRnd((Date.now() ^ (Math.random() * 1e9)) >>> 0);
  const pts = [];
  let x = VW * (.12 + rnd() * .76), y = -14;
  const yEnd = 190 + rnd() * 210;
  pts.push([x, y]);
  while (y < yEnd) { y += 15 + rnd() * 26; x += (rnd() - .5) * 58; pts.push([x, y]); }
  const br = [];
  for (let i = 2; i < pts.length - 1; i++) {
    if (rnd() > .45) continue;
    const seg = [[pts[i][0], pts[i][1]]];
    let bx = pts[i][0], by = pts[i][1];
    const n = 2 + ((rnd() * 3) | 0);
    for (let j = 0; j < n; j++) { bx += (rnd() - .5) * 74; by += 11 + rnd() * 20; seg.push([bx, by]); }
    br.push(seg);
  }
  const g = pts[pts.length - 1];
  WX.bolt = { pts: pts, br: br, t: 0, life: .34 + rnd() * .14, ground: g };
  WX.flash = .26 + rnd() * .06;      // đỉnh ~0.13 alpha toàn màn — giật mình chứ không loá
  WX.hits.push({ x: g[0] + (S.scene === 'STREET' ? (window._camX || 0) : 0), y: g[1],
                 age: 0, life: .8, rx: 20 });
  wxThunder(.55 + rnd() * .9);            // tiếng đi sau ánh sáng vài phần giây
  wxBlip(1.6, .05);
}
/* Mọi âm của V55 đi qua đây chứ KHÔNG đụng SFX.gain (đường bgm.mp3) hay
   WX_BGM (nhạc thời tiết V56) — nên bật nắng/mưa vẫn nghe nhạc nền như cũ. */
const WA = { rain: null, rainWant: -1, hum: null, humWant: -1, noise: null };
function wxAmbLevel(base) {
  try {
    if (typeof sfxMuted === 'function' && sfxMuted()) return 0;
    if (typeof SFX !== 'undefined' && !SFX.on) return 0;   // chưa thao tác thật → context suspended
    if (typeof openModalEl === 'function' && openModalEl()) return base * .18;
  } catch (e) {}
  return base;
}
function wxNoise() {
  if (WA.noise) return WA.noise;
  const a = xhCtx(); if (!a) return null;
  try {
    const n = Math.floor(a.sampleRate * 2.5);
    const b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) {           // noise pha hồng — mềm hơn white, không rít
      const w = Math.random() * 2 - 1;
      last = (last + .02 * w) / 1.02; d[i] = last * 3.2;
    }
    WA.noise = b; return b;
  } catch (e) { return null; }
}
function wxSrc(buf, loop) {
  const a = xhCtx(); if (!a || !buf) return null;
  try { const s = a.createBufferSource(); s.buffer = buf; s.loop = !!loop; s.start(a.currentTime); return s; }
  catch (e) { return null; }
}
function wxTone(type, f0, f1, t, dur, peak, filt) {
  const a = xhCtx(); if (!a) return;
  try {
    const o = a.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur * .8);
    const g = a.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + Math.min(.03, dur * .3));
    g.gain.exponentialRampToValueAtTime(.0006, t + dur);
    let node = o;
    if (filt) { const bq = a.createBiquadFilter(); bq.type = filt[0]; bq.frequency.value = filt[1];
      bq.Q.value = filt[2] || 1; o.connect(bq); node = bq; }
    node.connect(g); g.connect(a.destination);
    o.start(t); o.stop(t + dur + .05);
    setTimeout(() => { try { o.disconnect(); g.disconnect(); if (filt) node.disconnect(); } catch (e) {} }, (dur + .3) * 1000);
  } catch (e) {}
}
/* Tiếng mưa: noise chạy loop qua bandpass (xào xạc) + lowpass (rì nền) */
function wxRainLoop(on) {
  const a = xhCtx(); if (!a) return;
  if (on && !WA.rain) {
    const buf = wxNoise(); if (!buf) return;
    const s = wxSrc(buf, true); if (!s) return;
    const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1150; bp.Q.value = .55;
    const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380;
    const g = a.createGain(); g.gain.value = 0;
    const g2 = a.createGain(); g2.gain.value = 0;
    s.connect(bp); bp.connect(g); g.connect(a.destination);
    s.connect(lp); lp.connect(g2); g2.connect(a.destination);
    WA.rain = { s: s, g: g, g2: g2, bp: bp, lp: lp };
    WA.rainWant = -1;
  } else if (!on && WA.rain) {
    const r = WA.rain; WA.rain = null; WA.rainWant = -1;
    try {
      r.g.gain.setTargetAtTime(0, a.currentTime, .3);
      r.g2.gain.setTargetAtTime(0, a.currentTime, .3);
      setTimeout(() => { try { r.s.stop(); r.s.disconnect(); r.bp.disconnect(); r.lp.disconnect();
        r.g.disconnect(); r.g2.disconnect(); } catch (e) {} }, 1100);
    } catch (e) { try { r.s.stop(); } catch (e2) {} }
  }
}
/* Tiếng matrix: hum 52Hz + dao động nhẹ, như phòng server */
function wxHumLoop(on) {
  const a = xhCtx(); if (!a) return;
  if (on && !WA.hum) {
    try {
      const o = a.createOscillator(); o.type = 'sine'; o.frequency.value = 52;
      const o2 = a.createOscillator(); o2.type = 'triangle'; o2.frequency.value = 156;
      const g = a.createGain(); g.gain.value = 0;
      const g2 = a.createGain(); g2.gain.value = 0;
      const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320;
      o.connect(g); g.connect(lp); lp.connect(a.destination);
      o2.connect(g2); g2.connect(lp);
      o.start(a.currentTime); o2.start(a.currentTime);
      WA.hum = { o: o, o2: o2, g: g, g2: g2, lp: lp };
      WA.humWant = -1;
    } catch (e) { WA.hum = null; }
  } else if (!on && WA.hum) {
    const h = WA.hum; WA.hum = null; WA.humWant = -1;
    try {
      h.g.gain.setTargetAtTime(0, a.currentTime, .25);
      h.g2.gain.setTargetAtTime(0, a.currentTime, .25);
      setTimeout(() => { try { h.o.stop(); h.o2.stop(); h.o.disconnect(); h.o2.disconnect();
        h.g.disconnect(); h.g2.disconnect(); h.lp.disconnect(); } catch (e) {} }, 900);
    } catch (e) { try { h.o.stop(); h.o2.stop(); } catch (e2) {} }
  }
}
/* Sấm: noise qua lowpass quét xuống + sub 48Hz, hai đợt rung */
function wxThunder(delay) {
  const lvl = wxAmbLevel(.5); if (lvl <= 0) return;
  const a = xhCtx(); const buf = wxNoise();
  if (!a || !buf) return;
  const t = a.currentTime + (delay || .6);
  try {
    const s = a.createBufferSource(); s.buffer = buf;
    const lp = a.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.setValueAtTime(340, t);
    lp.frequency.exponentialRampToValueAtTime(70, t + 2.6);
    const g = a.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(lvl, t + .14);
    g.gain.exponentialRampToValueAtTime(lvl * .45, t + .9);
    g.gain.linearRampToValueAtTime(lvl * .8, t + 1.25);
    g.gain.exponentialRampToValueAtTime(.0008, t + 3.0);
    s.connect(lp); lp.connect(g); g.connect(a.destination);
    s.start(t, Math.random() * 1.2, 3.0);
    const o = a.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(50, t); o.frequency.exponentialRampToValueAtTime(27, t + 2.4);
    const og = a.createGain();
    og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(lvl * .7, t + .2);
    og.gain.exponentialRampToValueAtTime(.0008, t + 2.7);
    o.connect(og); og.connect(a.destination);
    o.start(t); o.stop(t + 2.8);
    setTimeout(() => { try { s.disconnect(); lp.disconnect(); g.disconnect();
      o.disconnect(); og.disconnect(); } catch (e) {} }, 3600);
  } catch (e) {}
}
/* Chim hót: 2-4 нот sine quét lên rồi rơi, rất ngắn */
function wxChirp() {
  const lvl = wxAmbLevel(.10); if (lvl <= 0) return;
  const a = xhCtx(); if (!a) return;
  const t0 = a.currentTime + .04, n = 2 + ((Math.random() * 3) | 0);
  for (let i = 0; i < n; i++) {
    const t = t0 + i * (.10 + Math.random() * .07);
    const f = 2250 + Math.random() * 1150;
    wxTone('sine', f, f * 1.55, t, .12, lvl);
    if (Math.random() < .5) wxTone('sine', f * 1.5, f * .95, t + .06, .09, lvl * .7);
  }
}
/* Gió lùa: noise qua bandpass quét 260→780Hz, envelope cong */
function wxGust() {
  const lvl = wxAmbLevel(.07); if (lvl <= 0) return;
  const a = xhCtx(); const buf = wxNoise();
  if (!a || !buf) return;
  const t = a.currentTime;
  try {
    const s = a.createBufferSource(); s.buffer = buf; s.loop = true;
    const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = .8;
    bp.frequency.setValueAtTime(240, t);
    bp.frequency.linearRampToValueAtTime(760, t + 1.5);
    bp.frequency.linearRampToValueAtTime(300, t + 3.3);
    const g = a.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(lvl, t + 1.1);
    g.gain.linearRampToValueAtTime(0, t + 3.3);
    s.connect(bp); bp.connect(g); g.connect(a.destination);
    s.start(t); s.stop(t + 3.5);
    setTimeout(() => { try { s.disconnect(); bp.disconnect(); g.disconnect(); } catch (e) {} }, 4200);
  } catch (e) {}
}
/* Bíp dữ liệu (matrix) + một tiếng "pop" nhỏ khi sét đánh */
function wxBlip(vol, freq) {
  const lvl = wxAmbLevel(vol || .05); if (lvl <= 0) return;
  const a = xhCtx(); if (!a) return;
  const t = a.currentTime + .01;
  wxTone('triangle', freq || (900 + Math.random() * 1400), freq ? freq * .6 : 640, t, .09, lvl, ['highpass', 700, 1]);
}
function wxAmbience(dt) {
  try {
    const a = xhCtx(); if (!a) return;
    const m = S.weather, dead = S.scene === 'INPEACE' || S.scene === 'HELL';
    const wantRain = !dead && m === 'rain' && WX.rainCover > .04;
    const wantHum = !dead && m === 'matrix' && WX.matrixCover > .04;
    if (wantRain !== !!WA.rain) wxRainLoop(wantRain);
    if (wantHum !== !!WA.hum) wxHumLoop(wantHum);
    if (WA.rain) {
      const w = wxAmbLevel(.045 + .085 * WX.rainCover);
      if (Math.abs(w - WA.rainWant) > .004) {
        WA.rainWant = w;
        WA.rain.g.gain.setTargetAtTime(w, a.currentTime, .6);
        WA.rain.g2.gain.setTargetAtTime(w * 1.5, a.currentTime, .6);
        WA.rain.bp.frequency.setTargetAtTime(1000 + 500 * WX.rainCover, a.currentTime, .8);
      }
    }
    if (WA.hum) {
      const w = wxAmbLevel(.03), w2 = wxAmbLevel(.008);
      if (Math.abs(w - WA.humWant) > .002) {
        WA.humWant = w;
        WA.hum.g.gain.setTargetAtTime(w, a.currentTime, .7);
        WA.hum.g2.gain.setTargetAtTime(w2, a.currentTime, .7);
      }
    }
    if (m === 'matrix') {
      WX.blipT -= dt;
      if (WX.blipT <= 0) { WX.blipT = 1.8 + Math.random() * 3.4; wxBlip(.045); }
    }
  } catch (e) {}
}

/* ---------- 4g. V58+V59: VẬT PHẨM CẦM TAY CỦA NPC THEO THỜI TIẾT ---------- */
/* Bốn sheet bake từ ảnh nền trắng: mỗi ô 112x104, nét vẽ nằm trong hàng
   6..101 vì bakeCells neo ĐÁY nét ở foot-1 = 101 và chừa cao nhất 96 hàng.
   Biết trước đáy nét luôn ở hàng 101 nên chỉ cần MỘT hằng số để ghim món đồ
   vào đúng bàn tay — khỏi đọc pixel lúc chạy (Chrome chặn getImageData trên
   file://, xem §4c). Riêng ô dù: mái ô kết thúc ở hàng 55 (đo row-width của
   baked/npc_rain_umbrellas.png: 3px finial → 83px tán → 3px cán → móc câu từ
   hàng 91), nên khoảng 55→101 = 46 hàng chính là chiều dài cán cầm. */
const WX_HOLD = {
  rain: { img: 'npcRainUmbrellas', cols: 4 },
  sun: { img: 'npcSunItems', cols: 3 },
  matrix: { img: 'npcMatrixItems', cols: 3 },
  /* V59: sheet Noel cùng khuôn ô 112x104 / nét cao 96 neo đáy dòng 102 nên
     toàn bộ công thức ghim bàn tay dưới đây dùng chung, không cần nhánh riêng. */
  snow: { img: 'npcXmasItems', cols: 4 },
  /* V61: 4 pháp bảo (phi kiếm mini · hồ lô · phất trần · quạt lông) bake đúng
     ô 112x104 / nét 96 neo đáy 102 như ba sheet trước → dùng chung wxHoldDraw,
     chỉ cao hơn một chút vì kiếm và quạt cần thấy rõ trên tay NPC. */
  xianxia: { img: 'npcXianxiaItems', cols: 4 }
};
const WX_HOLD_BOT = 101;      // hàng ĐÁY nét trong ô bake (luôn cố định)
const WX_UMB_CAN = 55;        // hàng đáy TÁN dù → 46 hàng cán + móc câu

/* NPC NGƯỜI: dân đi bộ a0..a39 (game.js:7984) + chủ tiệm/role có tên trong
   IZ_NAMES. Thú (thỏ/mèo/bồ câu/khủng long) vẽ bằng hàm riêng ở bunnies.js +
   critters.js, không đi qua drawChibi → tự nhiên không bị gắn đồ. */
function wxHoldHuman(r) {
  if (typeof r !== 'string' || r === 'p') return false;
  if (/^a\d{1,2}$/.test(r)) return true;
  return typeof IZ_NAMES !== 'undefined' && !!IZ_NAMES[r];
}

/* FNV-1a: cùng một NPC luôn ra cùng một kiểu món đồ, không lật bài giữa hai
   khung hình (đó là lý do không dùng Math.random hay toạ độ đang chạy). */
function wxHash32(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

const WX_HOLD_STYLE = {};
function wxHoldStyle(r, m) {
  const k = r + '|' + m + '|' + S.scene;
  const st = WX_HOLD_STYLE[k];
  if (st) return st;
  const H = WX_HOLD[m], h = wxHash32(k);
  const f = (h % 1000) / 1000, g = ((h >>> 10) % 1000) / 1000;
  let o;
  if (m === 'rain') {
    /* 26..29.5px tính từ đáy tán xuống móc câu → tán dù cao hiển thị 28-32px
       đúng yêu cầu, và móc câu rơi đúng ngang tay (y+14). */
    const span = 26 + f * 3.5;
    o = { idx: h % H.cols, cols: H.cols, s: span / (WX_HOLD_BOT - WX_UMB_CAN), off: 6 + g * 2, gy: 14 };
  } else {
    /* Noel (V59) cao hiển thị 17-21px, nắng/matrix (V58) 16-20px, pháp bảo ☯️
       (V61) 19-24px vì kiếm ngắn và quạt lông mà nhỏ hơn nữa thì thành đốm.
       ô bake cao đúng 96 hàng nét → s = dh/96 là hệ số co duy nhất, dh cũng dùng
       lại cho bán kính quầng sáng/khói bên dưới nên mọi kích thước phụ theo món đồ. */
    const idx = h % H.cols;
    const dh = (m === 'xianxia' ? 19 : m === 'snow' ? 17 : 16) + f * (m === 'xianxia' ? 5 : 4);
    o = { idx: idx, cols: H.cols, s: dh / 96, dh: dh, off: 7 + g * 2, gy: 16,
          warm: m === 'snow' && (idx === 1 || idx === 2),
          steam: m === 'snow' && idx === 1,
          seed: ((h >>> 16) % 1000) / 1000 };
  }
  WX_HOLD_STYLE[k] = o;
  return o;
}

/* V59: hơi ấm toả ra từ món Noel. wxGlowImg() đã bake radial một lần (§0) nên
   mỗi NPC chỉ tốn 2-5 drawImage, không createRadialGradient mỗi frame.
   Toạ độ đề trong phép translate/scale của wxHoldDraw → quầng sáng lật theo
   hướng nhìn và nhún theo bước chân đúng như món đồ. */
function wxHoldWarm(st) {
  const dh = st.dh, cx = st.off;
  const lantern = st.idx === 2;
  const cy = st.gy - dh * (lantern ? .52 : .7);   // tim đèn / miệng cốc
  const pulse = lantern ? .86 + Math.sin(Date.now() / 430 + st.seed * 6.283) * .14 : 1;
  ctx.globalAlpha = .18 * pulse;
  const gr = dh * (lantern ? 2.0 : 1.55);
  ctx.drawImage(wxGlowImg('255,188,92'), cx - gr / 2, cy - gr / 2, gr, gr);
  if (!st.steam) { ctx.globalAlpha = 1; return; }
  /* 3 làn khói li ti: pha chạy theo đồng hồ, mỗi làn bốc lên ~1dh rồi tan giữa
     vòng đời → không mảng hạt, không cấp phát, đứng yên vẫn thấy hơi nóng. */
  const t = Date.now() / 900;
  const puff = wxGlowImg('255,246,228');
  for (let i = 0; i < 3; i++) {
    const ph = (t + i / 3 + st.seed) % 1;
    const rr = dh * (.15 + ph * .3);
    ctx.globalAlpha = Math.sin(ph * Math.PI) * .26;
    ctx.drawImage(puff,
      cx + Math.sin(ph * 4.6 + i * 2.1 + st.seed * 6.283) * dh * .18 - rr,
      st.gy - dh * .95 - ph * dh * .9 - rr * 2, rr * 2, rr * 2);
  }
  ctx.globalAlpha = 1;
}

/* Vẽ SAU thân nhân vật (xem wrapper §7): tán dù che lên đỉnh đầu, cán nằm
   trước ngực → trông như NPC đang cầm thật, không phải đội dù sau lưng.
   Mượn nguyên công thức nhún/lật của reskin.js:37 nên đồ rung theo bước chân
   và quay sang phía NPC đang nhìn; toạ độ đề trong phép translate(-camX) và
   ma trận zoom của engine → tự đúng khi cuộn phố hay phóng 2.0x. */
function wxHoldDraw(x, y, r) {
  const m = S.weather, H = WX_HOLD[m];
  if (!H || !wxHoldHuman(r)) return;
  if (S.scene !== 'WORLD' && S.scene !== 'STREET') return;
  const img = (typeof IMG !== 'undefined') ? IMG[H.img] : null;
  if (!(img && img.width && img.height)) return;
  const st = wxHoldStyle(r, m);
  const cw = img.width / st.cols, ch = img.height;
  const A = window._amb;
  const moving = A ? A.moving : false;
  const ph = (A ? A.ph : 0) * 0.32;
  const dir = A ? (A.dir || 1) : 1;
  const bob = moving ? Math.abs(Math.sin(ph)) * 2.2 : Math.sin(Date.now() / 600 + x) * 0.8;
  const wc = cw * st.s, hc = ch * st.s;
  ctx.save();
  ctx.translate(x + 10, y - bob);
  if (dir > 0) ctx.scale(-1, 1);
  try { ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; } catch (e) {}
  if (st.warm) wxHoldWarm(st);
  ctx.drawImage(img, st.idx * cw, 0, cw, ch,
                st.off - wc / 2, st.gy - WX_HOLD_BOT * st.s, wc, hc);
  ctx.restore();
}

/* ---------- 5. NHẠC NỀN RIÊNG THEO CHẾ ĐỘ THỜI TIẾT (V56) ---------- */
/* 'sun' cố tình KHÔNG có trong bảng: nắng đẹp thì để bgm.mp3 của thành phố chạy
   như cũ. Mỗi track mang luôn phần trạng thái của nó (wxBgmTrk khởi tạo lazy)
   nên tắt/bật từng bài chỉ là việc của riêng bài đó, còn quy tắc "một bản nhạc
   duy nhất" nằm ở wxBgmStart(): trước khi bật, nó dừng HẲN hai track kia.
   Âm lượng lấy theo RMS đo thật của từng file (xmas .157, rain .133, matrix
   .136) — rain/matrix phải đẩy gain lên một chút mới ngang tai với Noel. */
const WX_BGM = {
  snow: { url: 'assets/sfx/xmas_bgm.mp3', vol: .45, duck: .11 },
  rain: { url: 'assets/sfx/rain_bgm.mp3', vol: .50, duck: .125 },
  matrix: { url: 'assets/sfx/matrix_bgm.mp3', vol: .48, duck: .12 },
  /* V61 ☯️: ĐÚNG cùng file với nhạc Khu 7. Trong thành phố thì module này phát;
     bước qua cổng vào tông môn thì wxBgmSceneYield() nhường hẳn quyền phát cho
     js/xianxia.js — hai nguồn đọc cùng một bài là thành hai lớp vang. */
  xianxia: { url: 'assets/sfx/xianxia_bgm.mp3', vol: .46, duck: .11 }
};
/* Cảnh nào đã có nhạc riêng thì thời tiết phải đứng ngoài: Khu 5 (đàn + chuông),
   Khu 6 (hell_bgm), Khu 7 (xianxia_bgm). Ba wrapper nhạc nối tiếp nhau
   (hell → xianxia → weather) nên chỉ cần module ngoài cùng NHƯỜNG là chuỗi
   trong nước tự lo được bản nhạc của khu. */
function wxBgmSceneYield() {
  return S.scene === 'INPEACE' || S.scene === 'HELL' || S.scene === 'XIANXIA';
}
/* Track đang được phép phát (key của WX_BGM) hoặc null = sân khấu cho bgm.mp3. */
let WX_MUSIC = null;
function wxBgmTrk(m) {
  const t = WX_BGM[m];
  if (!t) return null;
  if (!t.kill) { t.tried = false; t.bad = false; t.buf = null; t.src = null; t.gain = null; t.want = -1; t.kill = []; }
  return t;
}
/* Chế độ đang chọn có bài riêng KHÔNG hỏng hay không. Thiếu file mp3 (fetch 404,
   decode lỗi) chỉ console.warn MỘT lần rồi đánh dấu bad: coi như chế độ đó chẳng
   có nhạc riêng → bgm.mp3 của thành phố quay lại, thay vì để người chơi ngồi im
   lặng vì một asset vắng mặt. */
function wxBgmPick() {
  const t = wxBgmTrk(S.weather);
  return t && !t.bad ? S.weather : null;
}
/* Nguồn ĐÃ rút khỏi bản nghe nhưng còn chờ hết 700ms fade-out mới stop() thật.
   Bấm qua lại giữa các chế độ vài lần trong chưa đầy giây tạo thêm cặp
   BufferSource+Gain mới trong khi cặp cũ chưa tắt → nghe chồng 2-3 lớp nhạc.
   Mọi đường START gọi hàm này trước nên tại một thời điểm chỉ MỘT nguồn phát. */
function wxBgmKill(t) {
  while (t.kill.length) {
    const k = t.kill.pop();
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
function wxBgmLoad(m) {
  const t = wxBgmTrk(m);
  if (!t || t.tried) return;
  t.tried = true;
  if (!window.fetch) return;
  const a = xhCtx();
  if (!a) { console.warn('[noel] trình duyệt không có Web Audio — nhạc thời tiết im lặng.'); return; }
  try {
    fetch(t.url).then(r => {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.arrayBuffer();
    }).then(b => a.decodeAudioData(b)).then(buf => {
      t.buf = buf;
      /* Bài này vẫn là bài được chọn lúc file về → bật ngay, không chờ frame. */
      if (WX_MUSIC === m) wxBgmStart(m);
    }).catch(e => { t.bad = true; if (WX_MUSIC === m) WX_MUSIC = null; console.warn('[noel] bỏ qua ' + t.url + ': ' + ((e && e.message) || e)); });
  } catch (e) { t.bad = true; if (WX_MUSIC === m) WX_MUSIC = null; console.warn('[noel] bỏ qua ' + t.url + ': ' + ((e && e.message) || e)); }
}
function wxBgmStart(m) {
  for (const k in WX_BGM) if (k !== m) wxBgmStop(k);
  const a = xhCtx(), t = wxBgmTrk(m);
  if (!a || !t || !t.buf || t.src) return;
  wxBgmKill(t);          // không để lại nguồn cũ đang fade đè lên nguồn mới
  try {
    const g = a.createGain(); g.gain.value = 0; g.connect(a.destination);
    const s = a.createBufferSource();
    s.buffer = t.buf; s.loop = true; s.connect(g);
    s.start(a.currentTime);
    t.src = s; t.gain = g; t.want = -1;
    g.gain.setTargetAtTime(wxBgmLevel(t), a.currentTime, .75);
    t.want = wxBgmLevel(t);
  } catch (e) { t.src = null; t.gain = null; }
}
function wxBgmStop(m) {
  const t = wxBgmTrk(m);
  if (!t) return;
  const a = xhCtx(), s = t.src, g = t.gain;
  t.src = null; t.gain = null; t.want = -1;
  if (!s) return;
  const k = { s: s, g: g };
  t.kill.push(k);
  try {
    if (g && a) {
      g.gain.cancelScheduledValues(a.currentTime);
      g.gain.setValueAtTime(g.gain.value, a.currentTime);
      g.gain.setTargetAtTime(0, a.currentTime, .18);
    }
    /* setTimeout chứ không stop() ngay: stop giữa chừng là nghe "cắt" tiếng.
       Nếu người chơi bật lại bài này trước khi hết 700ms, wxBgmKill splice
       phần tử khỏi t.kill nên callback dưới chỉ là lượt vô ích. */
    setTimeout(() => {
      const i = t.kill.indexOf(k);
      if (i < 0) return;
      t.kill.splice(i, 1);
      try { s.stop(); } catch (e) {}
      try { s.disconnect(); if (g) g.disconnect(); } catch (e) {}
    }, 700);
  } catch (e) { try { s.stop(); } catch (e2) {} }
}
function wxBgmLevel(t) {
  if (typeof sfxMuted === 'function' && sfxMuted()) return 0;
  /* sfxUiOpen() = modal HOẶC hộp hội thoại #dialog — đúng bằng ngưỡng mà sfx.js
     dùng để duck bgm.mp3 (sfx.js:230). Chỉ nhìn openModalEl() thì mở hộp nói
     chuyện với NPC, nhạc thời tiết vẫn tòe lòe trong khi nhạc phố đã nhỏ lại. */
  if (typeof sfxUiOpen === 'function' ? sfxUiOpen()
    : (typeof openModalEl === 'function' && openModalEl())) return t.duck;
  return t.vol;
}
function wxBgmSync(m) {
  const a = xhCtx(), t = wxBgmTrk(m);
  if (!a || !t || !t.gain || !t.src) return;
  const want = wxBgmLevel(t);
  if (want === t.want) return;
  t.want = want;
  try { t.gain.gain.setTargetAtTime(want, a.currentTime, want === t.vol ? .75 : .18); } catch (e) {}
}
/* Một đường duy nhất canh theo S.scene + S.weather: vào/ra khu có nhạc riêng thì
   nhường hẳn (Khu 5-6-7 tự giữ quyền chọn nhạc), đổi chế độ thời tiết thì tắt bài
   cũ rồi bật bài mới — sang Nắng là không bài nào, bgm.mp3 tự quay lại. */
function wxBgmStep() {
  try {
    const want = wxBgmSceneYield() ? null : wxBgmPick();
    if (want !== WX_MUSIC) {
      if (WX_MUSIC) wxBgmStop(WX_MUSIC);
      WX_MUSIC = want;
      if (want) { wxBgmLoad(want); wxBgmStart(want); }
    }
    if (want) wxBgmSync(want);
  } catch (e) {}
}
/* Chỉ cho nút unlock: wxBgmStep chạy mỗi frame nhưng trước thao tác thật thì
   AudioContext còn suspended, nên bật sớm cũng vô ích. */
function wxBgmArm() {
  if (wxBgmSceneYield()) return;
  const m = wxBgmPick();
  if (!m) return;
  WX_MUSIC = m;
  wxBgmLoad(m);
  wxBgmStart(m);
}

/* ---------- 5b. TẮT NHẠC NỀN CŨ KHI CÓ NHẠC THỜI TIẾT (V51 → V56) ---------- */
/* sfx.js giữ bgm.mp3 của thành phố phát SONG SONG (SFX.gain luôn ở
   SFX_BGM.vol .4 khi không mở modal), hai đường âm thanh độc lập nên chồng lên
   nhau thành một hỗn hợp. Cách chữa lấy nguyên từ js/inpeace.js:2011 và
   js/hell.js:1632: bọc sfxBgmDuck — hàm đó chạy mỗi frame từ wrapper update()
   của sfx.js:243 và chỉ chịu đụng bản nhạc khi mức SFX.duck KHÁC giá trị nó
   tính ra. Ép SFX.duck = 0 + gain về 0 thì nhạc phố im; thôi ép là frame sau
   hàm gốc tự tính lại thấy khác (.4) và mở lên, không cần sửa một dòng nào
   của sfx.js.
   Điều kiện NHƯỜNG (gọi hàm gốc):
     · Nắng đẹp / chế độ không có bài riêng → trả lại bản nhạc thành phố.
     · INPEACE / HELL / XIANXIA → nhạc thời tiết vốn đã tắt ở ba khu này
       (wxBgmStep) và wrapper của Khu 5/Khu 6/Khu 7 đang giữ quyền chọn nhạc cho
       khu; wrapper của module này nạp CUỐI nên đứng ngoài cùng, phải nhường lại. */
const _wxOldDuck = sfxBgmDuck;
sfxBgmDuck = function () {
  if (!wxBgmPick() || wxBgmSceneYield()) {
    _wxOldDuck.apply(this, arguments); return;
  }
  try {
    /* SFX.on: chưa bấm unlock thì AudioContext còn suspended, SFX.gain chưa
       tồn tại. Không gọi _wxOldDuck ở nhánh này: nó sẽ sfxBgmStart() bản nhạc
       phố ngay dưới mưa/tuyết rồi phải fade ra, tốn một nguồn vô ích. */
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
  /* V55: nước đọng / mạch sáng NHẬP LUÔN theo chế độ mới (wxStep sẽ giữ mốc
     .08 rồi tích lên ~12s); tia sét và bụi nắng dọn ngay để không sót hình. */
  if (m !== 'rain') { WX.bolt = null; WX.flash = 0; WX.hits.length = 0; WX.kick.length = 0; }
  if (m !== 'matrix') { WX.gprint.length = 0; WX.ghost.length = 0; WX.scan = -1; }
  if (m !== 'xianxia') WX.ripples.length = 0;
  if (m === 'rain') { WX.nextBolt = 5 + Math.random() * 5; WX.birdT = 99; WX.gustT = 99; }
  if (m === 'sun') { WX.birdT = 3 + Math.random() * 4; WX.gustT = 5 + Math.random() * 5; }
  /* ☯️: linh khí cần thấy ngay nên đưa bụi nắng xuống nửa dưới màn hình (tia
     Bắc lên từ đất), đồng thời ngắt tiếng chim/gió của Nắng đang chờ lịch. */
  if (m === 'xianxia') {
    WX.motes.forEach(o => { if (o.y < .55) o.y += .55; });
    WX.birdT = 99; WX.gustT = 99;
  }
  /* V56: gọi wxBgmStep NGAY tại đây chứ không chờ frame — bảng chọn thời tiết
     nằm trong modal Cài đặt mà engine pause update() khi mở hộp, nên nếu chỉ
     dựa vào vòng lặp thì đổi Mưa↔Matrix giữa hai lần đóng modal sẽ không bật
     bài nào (hoặc tệ hơn: bài cũ vẫn phát). wxBgmStep tự so sánh với WX_MUSIC
     nên tuyệt đối không đặt WX_MUSIC = null ở đây: nó sẽ tưởng bài mới đã bật
     sẵn và để luôn hai bản nhạc cùng chạy. */
  wxBgmStep();
  if (typeof syncWeatherBadge === 'function') syncWeatherBadge();
  if (typeof beep === 'function') beep(420);
  wxPersist();
  wxBuildPicker();
}
/* 5 nút trong menu Cài đặt (#wx-pick do index.html khai báo, tự dựng theo
   WX_MODES nên thêm chế độ là thêm nút, không phải sửa HTML). */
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
    hr.textContent = 'Tuyết dày ~15s · vũng nước & mạch sáng tích ~12s, tan ~9s · ☯️ hoa đào + linh khí';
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
/* Badge thời tiết trên minimap: bấm là quay vòng 5 chế độ. */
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
    wxBgmStep();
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

/* V58: đồ cầm tay vẽ NGAY SAU thân của chính NPC đó trong cùng một lần gọi
   drawChibi → xếp lớp đúng (người đi sau che được dù người đi trước), không
   cần đụng vào depth sort của reskin.js:101. */
if (typeof drawChibi === 'function') {
  const _wxOldChibiHold = drawChibi;
  drawChibi = function (x, y, r) {
    _wxOldChibiHold.apply(this, arguments);
    try { wxHoldDraw(x, y, r); } catch (e) {}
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
  /* save cũ có thể mang 'night' (chế độ đêm của engine) — danh sách WX_MODES
     không có nên đưa về nắng; engine vẫn giữ nguyên code night cho an toàn. */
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
    wxBgmArm();
    window.removeEventListener('pointerdown', unlock, true);
    window.removeEventListener('keydown', unlock, true);
  };
  window.addEventListener('pointerdown', unlock, true);
  window.addEventListener('keydown', unlock, true);
})();
