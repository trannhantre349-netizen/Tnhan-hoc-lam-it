/* ============================================================
   service-worker.js — PWA Nhân IT: CCNA Adventure
   Chiến lược: Cache-First (ưu tiên cache, fallback mạng).
   - install : nạp sẵn TOÀN BỘ tài nguyên game vào cache rồi skipWaiting.
   - activate: xoá cache phiên bản cũ cùng tiền tố, clients.claim().
   - fetch   : có trong cache → trả ngay (offline 100% từ lần 2);
               chưa có → tải mạng, lưu bản sao vào cache cho lần sau;
               mất mạng + là điều hướng trang → trả index.html trong cache.

   LƯU Ý QUAN TRỌNG: mỗi khi sửa nội dung file game, đổi CACHE_NAME
   (vd 'it-game-v1.1') để trình duyệt nạp lại bản mới.

   Thêm tài nguyên mới? Cập nhật cả ASSETS.js và PRECACHE bên dưới.
   ============================================================ */
/* v1.127 (V67): KHU 8 — NGHĨA TRANG WIN DẠO (module mới js/win-graveyard.js
   theo khuôn js/hell.js + js/xianxia.js — ADD-ONLY, nạp TRƯỚC js/camera-zoom.js
   nên ăn trước wrapper zoom/pan của cảnh cuối Phố Ngoài). Cổng Nghĩa Trang CRT
   dựng ở CUỐI PHỐ NGOÀI (STREET) x≈2810 y≈475 — ngay sau căn nhà 2790, cách xa
   HL_GATE 2620 và XX_GATE 1670 nên ba cổng không đè nhau. Khu 8 là đại lộ 2500x600
   cuộn ngang theo _camX, nền baked/win_graveyard_bg.png ghép LẬT GƯƠNG 3 thân
   (1 tile 1075px ở cao 600 → dải 3225px), dải chân đi được 435..555 đo từ profile
   dòng của chính ảnh nền. Sheet mới baked/win_graveyard_props.png (1 hàng x 4 cột
   ô 230x250, nét cao 240 neo đáy dòng 246) do bakeCells cắt theo khe trắng đo được
   0..420 | 421..716 | 717..1041 | 1042..1375: c0 Cổng CRT · c1 Bia mộ Windows ·
   c2 Ma Đạo Sĩ cầm USB Boot · c3 Tế đàn Registry. Không khí: sương BSOD xanh sát
   mặt đường, đốm ma fire xanh trôi, bia mộ c1 rải hai vỉa hè. 4 Bí Kíp Win Dạo
   Thất Truyền (slmgr, trục xuất keygen/KMS fake, regedit, hồi sinh BSOD 0x7B) mở
   bằng modal canvas nền #041526 dùng chung họ minigame với xianxia.js — chuột,
   chạm, phím tắt, thưởng Coin + EXP CHỈ lần đầu (S.missionsDone). Trạng thái
   nằm hết trong module, không đụng saveData(). CACHE_NAME tăng lên it-game-v1.127.
   ============================================================ */
/* v1.128 (V67-D1): js/win-graveyard.js lần đầu TỒN TẠI trên đĩa. Trước khung này
   PRECACHE đã liệt kê './js/win-graveyard.js' nhưng file chưa viết → addAll lỗi,
   cache v1.127 dựng không trọn nên client vẫn chạy bản cũ. Tăng lên it-game-v1.128
   để nghĩa trang (cổng CRT cuối Phố Ngoài + đại lộ 2500px cuộn ngang) chắc chắn
   được nạp lại. */
/* v1.129 (V67-D2): bổ sung 4 minigame "Bí Kíp Win Dạo Thất Truyền" vào cùng
   js/win-graveyard.js — hộp ải DOM #wg-mini (chuột + chạm + ESC), 30/20/32/26
   giây, thưởng Coin + EXP CHỈ lần đầu qua addXP/addCoin/saveGame; Bí Kíp 4 cấp
   thêm danh hiệu 🧙 Pháp Sư Hồi Sinh Hệ Thống và buff +35% EXP 180 giây.
   Tăng lên it-game-v1.129 để trình đang giữ v1.128 nạp lại module. */
/* v1.130 (V67-D2b): dọn 4 ải vừa viết — ải keygen chia 5 làn bay cố định để chip
   không chồng nhau (bấm nhầm file hệ thống vì file lậu nằm đè), sửa nhãn trùng
   biểu tượng ở banner + đầu hộp ải, gọn chuỗi slmgr /ipk trong ô nút, vẽ lại Ma
   Đạo Sĩ có mũ vành + râu và nới dải chú ngữ BSOD. Tăng lên it-game-v1.130. */
/* v1.126 (V66): ĐỒNG MÔN TU TIÊN PHI HÀNH TRÊN KHÔNG (module mới
   js/xianxia-disciples.js — ADD-ONLY, đàn thực thể tự chủ theo kiến trúc
   js/bunnies.js, nạp sau js/xianxia-shop.js, trước js/camera-zoom.js).
   Sheet mới baked/xianxia_disciples_fly.png (1 hàng x 4 cột, ô 150x140, nét
   cao 128 neo đáy dòng 134; bakeCells trong tools/bake-hell.cjs cắt theo khe
   trắng 0..371 | 372..716 | 717..1053 | 1054..1375 vì khe chỉ 17-34px, lưới
   đều 344px cắt lìa thân con 1 và 2): Kiếm Tu Sư Huynh trên phi kiếm, Linh Hạc
   Sư Tỷ cưỡi hạc, Hồ Lô Đạo Hữu ngồi hồ lô, Tiên Vân Tiểu Sư Muội đạp mây.
   Khu 7 luôn có 6-8 đồng môn chia hai dải cao (trượt trên nóc tháp/thác nước
   y 120..240) và thấp (lượn quanh sân bạch ngọc y 340..490); Khu 1, Phố Ngoài
   và Khu 4 chỉ hiện khi bật ☯️ Linh Khí Tu Tiên, tắt sang Nắng/Mưa/Matrix/Tuyết
   hoặc vào nhà thì ẩn ngay. Chuyển động: nhấp nhô sin, nghiêng người khi đổi
   hướng, lật theo dir, bóng dưới đất alpha 0.16 bán độ cao, vệt kiếm khí / hạt
   linh khí vàng dùng POOL CỐ ĐỊNH 120 hạt (không cấp phát mỗi khung). Bọc
   wrapper vẽ theo cảnh nên dải cao nằm trên mái nhà mà vẫn dưới HUD, dải thấp
   xếp trước/sau nhân vật; đồng bộ window._camX ở STREET + XIANXIA nên theo sát
   camera-zoom và khổ 844x390. Mỗi đồng môn có danh hiệu riêng vẽ gọn dưới pháp
   bảo, tới gần 110px là buông câu đối thoại Tu Tiên-IT; bấm/chạm trực tiếp hoặc
   [E] Luận Đạo → lộn kiếm lễ, +20..40 Tu Vi, +30..60 Coin (hoặc +20 Linh Lực
   nếu đã mở Đan Điền), buff ☯️ Đồng Môn Hộ Pháp +15% bay/chạy 20 giây, mỗi
   người nghỉ 25 giây để chống spam. Toàn bộ trạng thái nằm trong module, không
   đụng saveData(). CACHE_NAME tăng lên it-game-v1.126.
   ============================================================ */
/* v1.125 (V65): TÀNG BẢO CÁC TU TIÊN — cửa hàng vật phẩm Tu Tiên, thanh Đan
   Điền và cơ chế Ngự Kiếm Phi Hành (module mới js/xianxia-shop.js — ADD-ONLY,
   nạp sau js/cultivation-rank.js, trước js/camera-zoom.js). Tab thứ ba
   "☯️ Tàng Bảo Các" trong #shop-modal, đi kèm 2 tab IT sẵn có của skins.js;
   5 pháp bảo cắt từ sheet mới baked/xianxia_shop_items.png (1 hàng x 5 cột,
   cw = img.width / 5) vẽ lên canvas trong từng dòng, không dùng emoji.
   Linh Thạch 150 Coin (gói 5 viên 680) — dùng: +60 Linh Lực Đan Điền hoặc đổi
   thẳng +120 Tu Vi, và tự tiêu 1 viên để hồi 1 mạng trong ải Độ Kiếp Server
   (khu 7) bằng cách bọc XX_MG_JIE.tick. Bồi Nguyên Đan 350 — +350 Tu Vi nhân
   hệ số Đột Phá và Ngày/Đêm kèm hào quang vàng. Đan Điền 5 cấp
   600/1200/2200/3600/5500 mở maxQi 180→650 và +25% tốc độ tụ linh mỗi cấp
   (nhân đôi khi đêm và ở Khu 7); thanh Qi mini + nút ⚡ Vận Công gắn ngay dưới
   thẻ cảnh giới V64. Bí Kíp Đột Phá 900 Coin/5 phút hoặc vĩnh viễn 3 tầng
   1500/3200/6000 = +40/60/80% toàn bộ Tu Vi, cộng +50% Coin thưởng khi vượt
   cảnh giới mới kèm cột sáng bùng nổ. Thanh Vân Phi Kiếm 2500 mở vĩnh viễn,
   bật/tắt bằng nút ⚔️ trên HUD: drawChibi nâng nhân vật lơ lửng 12px nhấp nhô
   theo sin, vẽ kiếm + vệt kiếm khí + dải linh khí bay sau, cafeSpd nhân 1.45
   nên không còn bị chậm lại ở mọi bản đồ ngoài trời.
   Toàn bộ trạng thái nằm ở khoá phụ it_xianxia_shop_v1 (không đụng saveData()
   của game.js — save chính vẫn bị whitelist ghi đè nên mọi add-on phải có key
   riêng). CACHE_NAME tăng lên it-game-v1.125.
   ============================================================ */
/* v1.124 (V64): HỆ THỐNG CẢNH GIỚI & DANH HIỆU TU TIÊN IT (module mới
   js/cultivation-rank.js — ADD-ONLY, nạp sau js/xianxia.js, trước
   js/camera-zoom.js). Bảng 32 cảnh giới Luyện Khí → Tiên Vực khớp đúng khung Lv
   người chơi đưa ra, suy ra từ S.level (engine dùng S.level chứ không phải S.lv).
   Thẻ kính ngọc 86px treo sát dưới ô đồng hồ trong #minimap-box nên tự ẩn theo
   Minimap ở Khu 5/6/7 và khi thu gọn khung (dấu –); vì cột phải đã kín nên thẻ
   đẩy nút 🗺️ Khu vực xuống dưới bằng biến --cr-ap do JS đo 1 lần/0.5s.
   Linh khí đọc đồng hồ game (gameMinutes): 06:00–17:59 ☀️ Nhật Dương +EXP% bọc
   trong addXP(), 18:00–05:59 🌙 Nguyệt Âm +Coin% bọc trong addCoin(), % theo đại
   cảnh giới (5→30%). Modal ✕/ESC đóng, có thanh tiến tu, nút bật/tắt chữ trên đầu
   và 32 dòng chia 7 nhóm (đang đeo / Trang bị / 🔒 Đạt Lv.X); --shop-h < 430px
   (iPhone 13 ngang 844×390) tự nén header qua class .cr-compact.
   Danh hiệu vẽ trong wrapper drawNameTag('p') nên nằm TRONG transform WORLD: bám
   camera cuộn + zoom miễn phí, ẩn khi modal mở. ĐỘT PHÁ CẢNH GIỚI / ĐẠI CẢNH GIỚI
   dùng showBanner('violet') trễ 1s cho banner LEVEL UP của engine đọc trước, kèm
   chord + chuông. Danh hiệu đeo lưu ở khoá phụ it_cultivation_title (+ .show) —
   save chính network_city_it_support_rpg_v1 không thêm một byte nào. */
/* v1.123 (V63): CỔNG TU TIÊN DỜI XUỐNG PHỐ NGOÀI + THANH ZOOM XUỐNG ĐÁY MÀN HÌNH.
   Khu 1 (WORLD) xoá hẳn Sơn Môn và vùng bấm [E] — trả quảng trường cho cây thông
   Noel + đồ trang trí mùa. IMG.xianxiaGate giờ vẽ ở STREET: thế giới x=1670, chân
   y=535, cao 150px, giữa bụi tròn @1560 và cột điện @1780; vẽ qua wrapper
   drawSprite('p') NGAY TRƯỚC/SAU nhân vật theo chân cổng (ai thấp hơn kẻ sau) nên
   đi ngang trước cổng không bị che người, cắt theo window._camX. Ảnh 1024² bake
   một lần vào canvas phụ 180² (xxGateSprite) vì drawSprite('p') bị weather-noel
   gọi hai lần mỗi khung — 3.1ms → 0.4ms. Hạ sơn / nút ✕ trong Khu 7 đáp đúng
   trước cổng, window._camX canh giữa cổng.
   Nhãn vẽ bằng canvas (xxGateLabel trong wrapper render): game.js kết thúc render()
   sớm ở STREET nên bảng gợi ý [E] dùng chung của engine KHÔNG bao giờ vẽ ở Khu phố;
   ☯️ CỔNG TU TIÊN + [E] ☯️ PHI THĂNG TÔNG MÔN TU TIÊN giờ neo đỉnh nét cổng, trừ
   _camX, nên nhân vật đi trước không che chữ.
   js/camera-zoom.js: #cz-bar bỏ neo top, xuống bottom:40px chính giữa #app (40 chứ
   không phải 10: mép dưới 10px đè lên dải "⬇ PHỐ JOB DẠO" vẽ trên canvas ở
   y 574..596), tránh #chat-box nếu bật, ẩn khi modal/minigame/#dialog mở hoặc màn
   dọc → góc trên phải trọn cho Minimap + 🗺️ + ✕ Khu 5/6/7. */
/* v1.122 (V62): SƠN MÔN TU TIÊN + HẠ CHÓI NỀN KHU 4/KHU 7. Cổng Khu 7 ở quảng
   trường Khu 1 không còn là trụ ngọc vẽ bằng hình học mà là ảnh bake
   assets/img/baked/xianxia_gate.png (bakeFlat như heaven_gate), neo đáy nét
   xuống sân gạch tại x=615/y=420 cao 160px — cân với CỔNG THIÊN ĐÀNG 168px bên
   trái và dời khỏi cabin NOC/SOC (570..625 x 425..515). Cũng là ảnh đại diện
   thẻ KHU 7 trên Bản đồ Dịch chuyển nhanh.
   Tương phản: nền HEAVEN phủ lam-tím rgba(16,26,64,.24), cloud-vfx giảm 50%
   god rays + mây tiền cảnh ở Khu 4, nền Khu 7 phủ ngọc trầm rgba(8,28,32,.22)
   kèm giảm hạt sáng sàn y>410, nhân vật + thỏ vẽ bóng tiếp xúc đậm và viền
   shadowBlur 4px khi đứng ở nền sáng (HEAVEN/XIANXIA/snow/xianxia). */
/* v1.121 (V61-fix): SỬA TREO TAB / TRÀN STACK do hai wrapper bọc cùng một hàm.
   js/hell.js và js/xianxia.js cùng bọc showToast + vsLogicalW theo khuôn "cờ
   gán lên hàm đang treo ở tên đó" (hlHooked / xxHooked). Khi bên kia bọc đè lên,
   hàm mới chỉ mang cờ của mình nên bên còn lại tưởng chưa được bọc, bọc lại —
   hai bên lồng nhau MỖI FRAME cho tới RangeError: Maximum call stack size
   exceeded; try/catch
   nuốt lỗi nên biểu hiện chỉ là tab đơ hẳn. Sửa MỘT mình js/xianxia.js: hàm bọc
   mới giờ chép cờ hlHooked của hàm nó vừa bọc sang → hell.js không bọc trùng,
   mỗi hàm chỉ còn đúng một lớp bọc, chiều sâu cụm gọi tĩnh. */
/* v1.120 (V61): HƯỚNG TU TIÊN IT — KHU 7 + CHẾ ĐỘ THỜI TIẾT ☯️. Thêm module độc
   lập js/xianxia.js (theo khuôn js/hell.js, nạp TRƯỚC js/camera-zoom.js nên ăn
   đủ zoom + kéo camera): đại lộ ngọc 2500px cuộn theo _camX, cổng [E] PHI THĂNG
   bên phải Học Viện CCNA, [E] HẠ SƠN + nút ✕ dưới khung Minimap, 4 trạm Luyện Đan
   · Tiểu Linh Hồ · Trận Pháp Độ Kiếp · Chưởng Môn, cảnh giới Luyện Khí→Hoá Thần IT
   hiện trên HUD và lưu riêng ở khoá xianxia. 4 sheet baked mới (xianxia_bg,
   xianxia_players lưới 5x2 ô 150x178, xianxia_npcs 4 trạm ô 300x290,
   npc_xianxia_items 4 pháp bảo cầm tay ô 112x104). js/skins.js hoá thân Kiếm Tu
   (nam) / Tiên Nữ (nữ) + quầng ngọc dưới chân; js/game.js thêm thẻ KHU 7 vào Bản đồ
   Dịch chuyển nhanh. js/weather-noel.js thêm chế độ thứ 5 ☯️ LINH KHÍ TU TIÊN: hoa
   đào bay ngược gió, linh khí dâng, vòng ngọc chân bước, Lò Đan + Trận Pháp đặt ở
   Khu 1 và Phố Ngoài, NPC cầm pháp bảo, nhạc xianxia_bgm.mp3 (RMS .150 = cùng thang
   rain/matrix/xmas) — Khu 7 tự phát nhạc của nó và thời tiết nhường kênh qua
   wxBgmSceneYield(), vẫn đúng một bản nhạc mỗi thời điểm. Nhạc do
   tools/make-xianxia-bgm.cjs tổng hợp 100% bằng code (bản quyền sạch, chạy lại ra
   y hệt). */
/* v1.119 (V60): NPC HD — THAY ẢNH MỜ BẰNG SHEET 8 TẠO HÌNH. Thêm baked
   npc_chibi_hd.png (nguồn WebP lossless 1344x756 nền trắng thuần, lưới 2 hàng
   x 4 cột, bake() ép đúng lưới SK_GEO 150x178 / thân 158 / bàn chân dòng 172
   giống hệt sheet Quỷ V36) và section 7b trong js/skins.js: drawChibi() vẽ mọi
   NPC NGƯỜI (r !== 'p') từ ô tương ứng thay vì npc_*.png 90px vỡ hạt khi zoom
   2.0x. Ô ghim theo nghề để ngoại hình không đổi: lan2 · huong4 · linh6 · mai0
   · tuan5 · khoa1 · son3 · nam3 · duc7, dân đi bộ a0..a39 chia nữ/chỉ số lẻ
   vào 4 ô nữ và nam vào 4 ô nam. Chiều cao hiển thị vẫn 46px, cùng bob, cùng
   lật dir, cùng imageSmoothingQuality 'high' nên bóng đổ vfx.js, đồ cầm tay
   theo thời tiết weather-noel.js, bảng tên [E] và Z-sort giữ nguyên. Khu 6
   (HELL) loại khỏi luồng này vì Quỷ có sheet riêng; sheet chưa nạp thì NPC vẽ
   bằng ảnh cũ. */
/* v1.118 (V59): ĐỒ CẦM TAY GIÁNG SINH CHO NPC KHI TUYẾT RƠI. Thêm sheet baked
   npc_xmas_items.png (1x4: gậy kẹo · cốc ca cao nóng · đèn lồng · hộp quà, nguồn
   WebP lossless 1344x756 nền trắng, bakeCells ô 112x104 nét cao 96 ĐÁY tại dòng
   102 — cùng khuôn 3 sheet V58) và mở rộng WX_HOLD trong js/weather-noel.js cho
   mode snow: 1 món/NPC theo hash cố định, cao hiển thị 17-21px neo bàn tay
   (x+10±8, y+16), nhún theo bob + lật theo dir. Riêng cốc ca cao (cột 2) và đèn
   lồng (cột 3) thêm quầng sáng vàng ấm bake 1 lần (alpha ~0.18) + làn khói ấm li
   ti bay lên. Giữ nguyên quy tắc loại trừ V58: không gắn cho r==='p', động vật,
   trong nhà hay Khu 3/4/5/6. */
/* v1.117 (V58): VẬT PHẨM CẦM TAY CHO NPC THEO THỜI TIẾT. Thêm 3 sheet baked
   (npc_rain_umbrellas.png 4 ô dù · npc_sun_items.png trà sữa/kem/quạt ·
   npc_matrix_items.png bảng holo/máy quét/khối dữ liệu, nguồn WebP 1344x756 nền
   trắng, bakeCells ô 112x104 nét cao 96px ĐÁY tại dòng 102) và logic mới trong
   js/weather-noel.js: bọc drawChibi(), chỉ NPC NGƯỜI ở WORLD + STREET (bỏ nhân
   vật r==='p', bỏ thỏ/mèo/bồ câu/khủng long, bỏ Khu 3/4/5/6), mẫu vật chọn ổn
   định bằng hash tên+chỉ số NPC, lật theo dir + nhún theo bob, neo ĐÁY sprite
   đúng bàn tay nên khớp cả khi camera zoom 2.0× và cuộn _camX. */
/* v1.116 (V57): SỬA TUYẾT PHỦ MÁI & VỈA HÈ PHỐ NGOÀI trong js/weather-noel.js.
   Xoá thanh tuyết kẻ ngang trên nóc 9 căn (polyline WX_ST + lọc "dải gần sống
   mái") → thay bằng mặt nạ AUTO-CONTOUR: quét kênh alpha ô sprite trong sheet
   street_assets/street_assets_extra lấy biên mái từng cột, bỏ cột anten mảnh,
   clamp vách đứng, trọng số theo độ dốc mặt ngửa trời, bake 1 canvas/mỗi kiểu
   nhà rồi drawImage 1:1 theo ST_HOUSE_X trong translate(-camX) (đúng lưới
   game.js:3407: dh 172, đế 270). Vỉa hè đổi từ đốm tròn rời sang dải tuyết đọng
   tile tuần hoàn bám chân tường 272, chân+mũ bụi cây 278, mép vỉa hè 351 và chân
   trụ đèn; dày lên theo snowCover, giữ nguyên dấu chân. Không thêm asset nào.
   v1.115 (V56): NHẠC NỀN RIÊNG THEO CHẾ ĐỘ THỜI TIẾT. Thêm
   assets/sfx/rain_bgm.mp3 + assets/sfx/matrix_bgm.mp3 vào PRECACHE; khối nhạc
   trong js/weather-noel.js chuyển từ một đường Noel cứng thành bảng track theo
   S.weather (snow=xmas, rain=rain_bgm, matrix=matrix_bgm, sun=không track nào
   nên giữ bgm.mp3 của thành phố). Always exactly ONE track: đổi chế độ là fade
   nguồn cũ ra rồi kill, wrapper sfxBgmDuck ép SFX.gain về 0 cho tới khi nào còn
   nhạc thời tiết, nhường Khu 5/Khu 6, duck ~25% khi mở hộp và im khi tắt loa.
   Thiếu file mp3 chỉ console.warn, game chạy bình thường.
   v1.114 (V55): NÂNG CẤP TOÀN DIỆN 3 CHẾ ĐỘ THỜI TIẾT trong js/weather-noel.js +
   3 sheet props mới (baked/weather_sunny_props.png, weather_rain_props.png,
   weather_matrix_props.png — mỗi file 1 hàng × 2 cột, bakeCells nay có fitH).
   ☀️ Nắng: luồng nắng vàng xiên góc trên trái, 40 hạt bụi nắng/phấn hoa lơ lửng,
   mặt nước Đài Phun Nước lấp lánh, Xe Kem & Trụ Năng Lượng, chim hót + gió nhẹ tổng
   hợp bằng Web Audio. 🌧️ Mưa: mưa xiên 2 lớp xa-gần theo gió, bọt nước trên nóc 8
   toà Khu 1 + mái Phố Ngoài + mặt đường, rainCover tụ vũng nước phản chiếu xanh
   trong ~12 giây (giọt nước bắn tung khi nhân vật hay thỏ chạy qua), sấm chớp rẽ
   nhánh 12-18 giây kèm tiếng sầm tần số thấp, Giá Ô & Vịt Vàng + Máy Phát Điện có
   đèn vàng nhấp nháy. 💻 Matrix: thác ký tự IT (0/1/404/0xFF/SYN/ACK/ROOT) 2 tốc độ,
   đầu trắng-xanh #bbf7d0 đuôi #22c55e, matrixCover hiện mạch PCB neon theo viền toà
   nhà + xung gói tin chạy dọc mạch + scanline lướt, dấu chân glitch hạt pixel vuông
   + bóng mờ kỹ thuật số, Hologram Mèo Hacker + Khối Lập Phương bay theo sin(t), blip
   tín hiệu số. Tuyết Giáng Sinh V50 và mây V54 (js/cloud-vfx.js) giữ nguyên.
   v1.113 (V54): thêm js/cloud-vfx.js + assets/img/baked/cloud_wisps.png — MÂY ĐA
   TẦNG, TIA NẮNG & ĐẠP MÂY. Khu 4 Thiên Đàng có 3 tầng mây parallax (xa 4 cụm trôi
   8-14px/s sau lưng nhân vật, dải sương giữa sàn, 2 cụm mờ quét trước màn hình), 4
   tia nắng vàng-lệch nghiêng đung đưa theo sin(t) và hiệu ứng Đạp Mây: bụi xám của
   vfx.js được thay bằng cụm bông trắng viền lơ + gợn mây lan hình elip khi nhân vật
   hoặc thỏ bước trên Thiên Giới. Phố Ngoài có mây trên mái nhà (parallax 0.35 theo
   _camX) và Khu 1/2 đổ 2-3 bóng mây dịu khi trời nắng; ụ tuyết Noel chuyển sang sprite
   gradient mềm. Toàn bộ gradient bake sẵn vào canvas ẩn nên vẫn 60fps trên iPhone 13.
   v1.112 (V53): js/camera-zoom.js — KÉO HẾT CẢ ĐẠI LỘ. Phần kéo vượt khung phóng
   nay được đẩy vào camera thật của game (window._camX + S.p.x trừ lại đúng số đó
   nên thế giới và nhân vật không đổi chỗ), vì vậy ở 1.0× vẫn tuốt được từ đầu tới
   cuối Phố Ngoài 2880px, Thánh Đường 2400px và Địa Ngục 2880px thay vì chỉ ±260px
   lệch tâm như V52. Look chỉ sống trong khung vẽ: gỡ ra ở đầu update() và
   saveGame() để edge-scroll, engine clamp và file lưu luôn thấy trạng thái sạch.
   Kèm sửa lỗi ghi lệch tâm vào pan (czRoom → czFrame kẹp mốc "không kéo" về đúng
   vị trí đã biên, pan = 0 không bao giờ bị coi là kéo tràn).
   v1.111 (V52-fix): js/camera-zoom.js sửa 3 lỗi đo được khi test — (1) khoản dư
   biên bản đồ bị ghi ngược vào pan làm nhân vật lệch tâm sau mỗi lần zoom (nay có
   czTrim), (2) nền #app không trả lại màu trời cũ khi về 1.0× (cờ CZ.dark thay cho
   bộ sentinel chuỗi), (3) nhãn mức zoom in "0.8×" cho 0.85 và "2.20×" cho 2.2.
   v1.110 (V52): js/camera-zoom.js thêm KÉO CAMERA tự do (panX/panY) — chuột trái/
   giữa/phải kéo trên canvas, một ngón trượt trên map, ngưỡng 6px chống bấm nhầm,
   tự lướt về nhân vật khi bước đi, cụm nút HUD 🔍+/1.0×/🔍−/🎯 sang mép trái
   Minimap, thêm phím C. v1.109 (V51): thêm js/camera-zoom.js (phóng to/thu nhỏ)
   và sửa js/weather-noel.js (tắt bgm.mp3 khi bật tuyết Noel). */
/* v1.132 (V68): sửa lỗi KHÔNG CUỘN được trong modal. Bảng Cảnh Giới
   js/cultivation-rank.js: .cr-list khai touch-action:pan-y + overscroll-
   behavior:contain (html, body vốn mang touch-action:none nên ngón vuốt chết
   từ gốc), giữ scrollTop qua nhịp innerHTML 500ms (trước đây bị nhảy về 0 liên
   tục nên trông như không cuộn), z-index 125 để #mgt-alert (119) không đè tiêu
   đề + ✕, cuộn bằng ArrowUp/Down/PageUp/PageDown. Tàng Bảo Các
   js/xianxia-shop.js: cùng cách giữ scrollTop + pan-y cho .sp-list.xs-list
   (#shop-modal đã ở 132 nên không hạ xuống 125). js/camera-zoom.js: czInModal()
   chặn mọi preventDefault khi sự kiện nảy ra từ .modal. Tăng lên
   it-game-v1.132. */
/* v1.131 (V67-D2c): ải Ma Đạo Sĩ BSOD bỏ vạch màu "gợi ý" trên chú ngữ đúng —
   trước đây ô sáng xanh theo chỉ số rune trùng bước nghi lễ nên người chơi nhìn
   là biết đáp án, nay chỉ tô khi chú ngữ đó thực sự đã niệm (cờ done). Dải chữ
   "Nghi lễ hồi sinh" vẽ trước nền đen nên bị phủ mờ, nay dời ra sau. Tăng lên
   it-game-v1.131. */
/* v1.133 (V68): Đồng Môn Phi Hành bay THƯỜNG TRỰC ở MỌI thời tiết — js/xianxia-
   disciples.js bỏ điều kiện S.weather === 'xianxia', Khu 1 / Phố Ngoài / Khu 4
   luôn có 3-4 đồng môn lượn trên mái nhà (dải y 75..210), riêng Khu 7 hoặc bật
   ☯️ Linh Khí thì lên 6-8 con cả tầng cao lẫn tầng thấp; vào phòng nội thất
   (OFFICE / NET_ROOM / HARDWARE_LAB) vẫn ẩn. Chiều cao nét 54-62px, cắt theo ảnh
   thật cw = img.width / 4, pool hạt vệt kiếm khí hạ còn 100. Luận Đạo nay tặng
   cố định +25 Tu Vi, +40 Coin (+20 Linh Lực Đan Điền nếu đã mở đan điền), buff
   +15% trong 20 giây, hồi chiêu 25s/con, bán kính thoại 130px. Tăng lên
   it-game-v1.133. */
/* v1.134 (V69): HỆ THỐNG 4 PET TỨ LINH ĐỒNG HÀNH — module mới
   js/companion-pets.js (ADD-ONLY, nạp sau win-graveyard.js, trước camera-zoom.js)
   + sheet mới baked/tu_linh_pets.png (1 hàng x 4 cột ô 160x122, nét cao 112 neo
   đáy 118, bakeCells trong tools/bake-hell.cjs). Pet lẽo đẽo theo vai nhân vật ở
   8 bản đồ ngoài trời, có bóng đổ, nhấp nhô sin, tự lật theo hướng đi. Nút HUD
   🐾 + tab 🐾 Tứ Linh trong Cửa hàng mở "🐾 Điện Tứ Linh" (z-index 126, danh sách
   cuộn được cả trên PC lẫn 844x390); trạng thái mở khóa/pet xuất chiến nằm ở
   khóa phụ localStorage it_tu_linh_pets_v1, KHÔNG đụng file save chính.
   4 kỹ năng: 🔥 Phượng Hoàng Khai Trí (gợi ý đáp án đúng, cooldown 20s),
   🐯 Bạch Hổ Cày Việc (1.800 Coin — 18s/lượt → +45 EXP +85 Coin),
   🐉 Thanh Long Tụ Bảo (1.200 Coin — hốt đồ rơi bán kính 200px, +18% Coin
   +12% EXP), 🐢 Thần Quy Hộ Pháp (1.500 Coin — đỡ 1 đòn chết/lượt, +18% tốc độ).
   Tăng lên it-game-v1.134. */
/* v1.135 (V70): THAY SPRITE SẮC NÉT CHO Ải 1 & Ải 2 KHU 8 — sheet mới
   baked/win_graveyard_stations_12.png (nguồn WebP 1376x768, bakeCells tẩy nền
   trắng 4 mép + feather 2px; 1 hàng x 2 cột ô 320x340, nét cao 330 neo đáy 336:
   c0 🪦 BIA MỘ WINDOWS XP 297x330, c1 👻 KHU MỘ PHẦN MỀM LẬU 287x330).
   js/win-graveyard.js cắt cw = img.width / 2 và vẽ hai trạm này cao 160/170px
   (~2x supersample, imageSmoothingEnabled) thay vì phóng lại bia mộ nhỏ
   wgProps cột 1; cụm 3 bia mộ trùng lặp ở Trạm 2 đã gỡ, mộ nhỏ wgProps vẫn giữ
   rải dọc vỉa hè như cũ. Tăng lên it-game-v1.135. */
/* v1.136 (V71): QUỸ ĐẠO DI CHUYỂN TỰ DO CỦA PET + SỬA BẠCH HỔ (chỉ
   js/companion-pets.js). Pet không còn bám sát vai (34px) hay chạy ra trạm:
   vòng đệm chống đè người minDist 52px đo từ tâm thân chủ (S.p.x+10, S.p.y+18),
   điểm dạo ngẫu nhiên 56–118px đổi mỗi 2.2–3.8 giây, tự quay mặt theo chuyển
   động tuyệt đối của chính nó, lướt theo gấp ~3 lần khi vọt quá 130px cho tới
   khi về vòng 75–115px. Xếp lớp theo chân pet so với S.p.y+30 (đằng sau vẽ
   trước, đằng trước vẽ sau) + bóng đổ riêng bám chân. Bạch Hổ bỏ hẳn tlpJobSide
   (không rời chủ), vẫn chạy thanh 18s, tới 100% nhảy cẫng tại chỗ với vòng sóng
   tia chớp xanh-vàng và cộng +45 EXP / +85 Coin. Tăng lên it-game-v1.136. */
/* v1.137 (V72): BOT TRỰC CA KHẨN CẤP + BẢNG ĐÁNH GIÁ KPI.
   js/emergency-bot.js — nghe dải cảnh báo khẩn cấp #mgt-alert (MGT.alertSet của
   mg-trends.js), nút HUD 🤖 chuyển 2 chế độ TỰ ĐỘNG / HỎI Ý KIẾN. Hết 22 giây mà
   chưa ai xử: TỰ ĐỘNG + đủ Coin → bot lao ra bắn laser 2.5s rồi mở Biên Bản Báo
   Cáo Lịch Trình (4 mốc T+00:05/22/41/55, z-index 128); HỎI Ý KIẾN → popup 8 giây
   xin đánh đổi (im lặng = từ chối). Từ chối/thiếu phí → banner đỏ + trừ
   max(150, 45% EXP) + ghi 1 án phạt. js/kpi-badges.js — nút 🏅 (chấm đỏ), modal
   z-index 127 hai tab: 8 huy hiệu tự mở theo thành tích thật (+3%..+10% EXP/Coin
   bị động) và 6 án phạt gắn vào sự kiện thật, kèm debuff ⚠️ Bị Sếp Phê Bình 60s
   + nút 🧹 chuộc lỗi bằng 200 Coin hoặc 1 nhiệm vụ. Cả hai lưu localStorage key
   riêng, không đụng save chính. Sprite mới assets/img/baked/emergency_bot.png.
   Tăng lên it-game-v1.137. */
/* v1.138 (V72b): SỬA CHỒNG HUD GÓC PHẢI — hai module giờ ghép mọi nút
   (🐾 Tứ Linh, 🤖 Bot Trực Ca, 🏅 KPI) vào RAY CHUNG #hud-rail: một hàng duy
   nhất, mép phải thẳng mép phải #dock-tr (right:128px → x=832), flex-wrap tự
   tụt dòng dưới khi hết chỗ, và ray ẩn theo đúng #dock-tr nên Khu 5 Zen lẫn
   Khu 6/7/8 dọn HUD không còn để lộ nút trôi. Hết cảnh 🐾 đè nút Cài đặt.
   Tăng lên it-game-v1.138. */
/* v1.139 (V73): SAO LƯU TOÀN BỘ + BIỂU ĐỒ 7 NGÀY + MẸO LẦN ĐẦU.
   js/save-backup.js — 3 nút mới trong #settings-menu: 💾 xuất CẢ localStorage ra
   file (saveData() chỉ có tiến trình chính nên 🏅 huy hiệu, 🤖 bot, 🐾 linh thú,
   🧪 vật phẩm đều rơi), 📥 khôi phục có xác nhận, + 2 BẢN TỰ LƯU ghi ngay trước
   mỗi lần đè/reset để hoàn tác, + vòng tự save 60 giây (bằng dt tích luỹ), + bịt
   lỗ "Chơi lại từ đầu" không xoá được save (unload listener gắn bằng tham chiếu
   gốc nên removeEventListener không khớp). js/kpi-badges.js — DIỄN BIẾN 7 NGÀY đầu
   bảng: mỗi cột đếm 🤖 bot cứu / 🧑 tự vào ải / 🧹 án đã chuộc / ⚠️ án còn treo +
   tốc độ phản ứng TB; emergency-bot đẩy số liệu sang qua kpiLog(). js/hud-tips.js —
   bong bóng mẹo bám #hud-rail giới thiệu 🐾🤖🏅💾 đúng MỘT LẦN, neo bằng DOMMatrix
   .a/.d vì fitApp đặt sx≠sy. Tăng lên it-game-v1.139. */
/* v1.140 (V74): BẢNG KPI hết tự nhảy cuộn + ĐỒNG BỘ TÔNG NGỌC BÍCH.
   js/kpi-badges.js — lỗi kéo .kb-list xuống đáy rồi thả (hay chỉ chờ vài giây) là
   thanh cuộn nhảy về 0: kbTick() vẽ lại mỗi ≥500ms bằng m.innerHTML nên node danh
   sách bị vứt kèm scrollTop. Sửa bằng CHỮ KÝ dữ liệu kbSig() (không đổi → không
   vẽ) + luôn lưu/đặt lại savedScroll quanh mọi lần vẽ thật; con đếm giây của debuff
   giờ cập nhật TẠI CHỖ (kbLiveChip) thay vì kéo cả bảng redraw mỗi giây; điều khiển
   data-kb chỉ ăn click khi pointerdown và click cùng rơi trên nó (bảng này không có
   backdrop nên đây là bản tương đương, kéo thanh cuộn thả hờ ra ngoài thành vô hiệu);
   .kb-row thêm padding-right:12px + border-box và scrollbar ngọc 8px để chữ thưởng
   cột phải không bị thanh cuộn che. Toàn bộ modal đổi từ vàng amber sang jade/xanh
   thẫm theo cultivation-rank.js / xianxia-shop.js / companion-pets.js, tab ⚠️ CHỈ
   TRÍCH nền đỏ thay khối vàng chói. Tăng lên it-game-v1.140. */
/* v1.142 (V75): CẮT CẢNH CHUYỂN KHU BỐN LỚP — module mới js/area-transition.js.
   2,0 giây phim mỗi lần đi giữa 7 khu lớn (WORLD · STREET · HEAVEN · INPEACE ·
   HELL · XIANXIA · WIN_GRAVEYARD): lớp 1 ảnh phong cảnh vẽ COVER không méo + zoom
   tiến 1.00→1.08 và lướt ngược hướng bay, lớp 2 vignette + vệt tốc độ + hạt theo
   chất từng khu (mã nhị phân / tàn lửa / kiếm khí / cánh hoa / ma hoả), lớp 3
   linh bảo bay chéo kèm đuôi khí phản lực, lớp 4 banner tên khu. Phát hiện bằng
   theo dõi S.scene trong update() vì có ~12 chỗ ghi S.scene ở 8 file khác nhau —
   bọc hết là trái luật ADD-ONLY. Vẽ 100% lên #cv theo không gian BACKING, không
   dựng .modal (đúng bài học V33 Khu 5: .modal làm engine bỏ nguyên khung update
   và syncHUD tắt cụm phím cảm ứng). Ảnh nền nguồn 2720x1530 lossless WebP
   4,3-4,9MB/ảnh nên bake xuống 1600x900 lossy q82 (~1,2MB cho cả 7 ảnh) và hai
   sheet phương tiện nền trắng phải bake thành PNG alpha thật (Chrome file:///
   cấm đọc pixel nên không key lúc chạy được): node tools/bake-trans.cjs.
   Tăng lên it-game-v1.142. */
/* v1.143 (V76): BẢNG CẢNH GIỚI ĐỔI SANG TÔNG NGỌC BÍCH – VÀNG KIM + CUỘN DỄ KÉO
   (js/cultivation-rank.js). Modal #cr-modal: nền #06181b→#0b2529, viền kép vàng kim
   (1,5px #d4af37 + inset 1px rgba(251,191,36,.25)) thay nền xanh lá sáng và viền ngọc
   2px chói; header ngọc lục bảo chuyển 3 điểm #092c2e→#0f3d3e, tiêu đề #fbbf24, ✕ thành
   ô vuông bo góc viền vàng. Thẻ .cr-row nền rgba(8,28,32,.9) viền rgba(20,184,166,.22),
   dòng hiện tại nổi kim #fbbf24 trên ánh vàng rgba(251,191,36,.12), bậc khoá dịu ở
   .36; nút [Trang bị] ngọc bích trầm viền vàng kim, "ĐANG ĐEO" giờ là chip .cr-eq.worn
   cùng tông. Thẻ #cr-card dưới Minimap khớp #071c20 + viền #d4af37; dải ĐAN ĐIỀN và
   nút VẬN CÔNG thật ra là con của thẻ (CSS ở xianxia-shop.js) nên đổi sang vàng kim
   ấm bằng quy tắc #cr-card .xs-* có đặc tính cao hơn, không phải sửa file kia.
   Thanh cuộn .cr-list 12px vàng kim (rãnh rgba(6,24,27,.85), thumb
   #eab308→#ca8a04 viền #06181b, hover #fbbf24) thay thanh trắng mặc định ~15px khó bấm;
   Không khai scrollbar-width/scrollbar-color: vừa khai là Chrome chuyển sang bộ vẽ
   chuẩn và BỎ HẾT mọi quy tắc ::-webkit-scrollbar (đo thật 12 → 15px, mất gradient
   lẫn khe tối quanh thumb).
   kéo-thả chuột trái với ngưỡng 5px để không nuốt click nút [Trang bị], ngón tay vẫn
   pan-y của trình duyệt (mà bắt cả chuột lẫn ngón thì cuộn double tốc độ); danh sách dựng lại mỗi
   500ms nên mọi bước kéo phải tra lại node .cr-list từ vỏ modal. Mở bảng tự cuộn êm
   280ms canh GIỮA dòng cảnh giới hiện tại, nhân tiện sửa hai lỗi khiến việc tự canh
   chưa bao giờ chạy: crOpen đặt display:flex SAU crRenderModal nên mọi số đo layout
   còn = 0, và offsetTop của .cr-row đo theo offsetParent là vỏ modal chứ không phải
   danh sách (thừa đúng chiều cao header + khối tiến tu ~456px).
   Tăng lên it-game-v1.143. */
/* v1.144 (V77): BẢNG KPI CUỘN THEO THANH VÀNG KIM 12px GIỐNG BẢNG CẢNH GIỚI
   (js/kpi-badges.js). .kb-list bỏ scrollbar-width:thin + scrollbar-color — hai khai
   báo tiêu chuẩn đó khiến Chrome vứt bỏ toàn bộ quy tắc ::-webkit-scrollbar* nên
   thanh "ngọc 8px" chưa bao giờ hiện ra, người dùng thấy đúng thanh chuẩn 10px.
   Giờ giữ mỗi webkit: width 12px, rãnh rgba(6,24,27,.85) viền vàng mờ, thumb
   gradient #eab308→#ca8a04 bo 7px viền #06181b + background-clip:padding-box,
   hover/active #fbbf24→#d4af37, corner trong suốt. padding-right 12px của .kb-row vẫn
   giữ vì Chrome trừ rãnh 12px vào layout, chữ cột phải không bị cắt.
   Tăng lên it-game-v1.144. */
/* v1.145 (V78): NHIỆM VỤ NGÀY & ĐIỂM DANH 7 NGÀY — module mới js/daily-quests.js.
   Mỗi ngày bốc 3 nhiệm vụ từ 12 việc có thật trong game (ải Khu 1/2/3/4/6/8, trạm Xu
   Hướng, kỹ năng Tứ Linh, báo động khẩn cấp, luyện đan, độ kiếp) bằng mulberry32 seed
   hash của ngày nên F5 không đảo danh sách; dqEnsureDay() chạy mỗi nhịp nên mở tab
   xuyên nửa đêm tự sang bộ mới. Tab hai là điểm danh chuỗi 7 ngày, thưởng tăng dần
   Coin/EXP/Linh Thạch (XS.thach + xsSave) và mốc ngày 7. Tiến độ đếm theo SỰ KIỆN:
   ải cày lại được nên đếm S.missionsDone sẽ đứng yên với người chơi đã xong nội dung.
   Bọc finishMission/lqmWin/hvMiniWin/hlMgWin/xxMgWin/wgMgWin/mgtWin/winRender/
   repairReturn + 5 hàm tlp* + ebKpiLog bằng dqWrap(), có copy cờ *Hooked của module
   khác lên wrapper mới để hai addon không re-wrap lẫn nhau mỗi frame. Trạng thái nằm
   ở khóa riêng it_daily_quests_v1 (saveGame bản gốc whitelist cứng, key lạ trong S bị
   xoá ngay lúc boot) nên save-backup tự cuốn theo, không cần sửa file đó. Modal cùng
   tông Ngọc Bích – Vàng Kim #06181b→#0b2529 + viền #d4af37, thanh cuộn vàng kim 12px
   thuần ::-webkit-scrollbar (cấm scrollbar-width/scrollbar-color), cổng dq-compact
   dưới --shop-h 430px cho màn ngang 844×390, nút 📅 vào ray #hud-rail và ẩn theo
   #dock-tr ở Khu 5 Zen / Khu 6/7/8. Nạp TRƯỚC camera-zoom.js, index.html thêm 1 thẻ
   script. Tăng lên it-game-v1.145. */
/* v1.146 (V79): THẺ CĂN CƯỚC KỸ SƯ IT — module mới js/it-passport.js. Thẻ tổng
   hợp chỉ ĐỌC: avatar cắt từ sheet bake qua skHeadInto(), cảnh giới + danh hiệu từ
   cultivation-rank.js (crRankIdx/crRealm/crTitle), xếp loại từ kpi-badges.js
   (kbRankIdx + KB_RANKS), linh thú xuất chiến từ companion-pets.js (tlpAct) và 8
   thanh tiến độ khu dựng từ S.missionsDone (STAGES, win0..2, LUNAR_STAGES, HV_PCS,
   hell_st1..5 + hell_king, XX_STATIONS, WG_STATIONS); Khu 5 Zen không có ải nên đo
   bằng Sổ Nguyện Ước network_city_it_prayers. Nút 📸 vẽ lại tấm thẻ 1000x630 x2 =
   2000x1260 lên Canvas 2D rồi toBlob() tải the-can-cuoc-it.png (fallback toDataURL),
   chờ document.fonts.ready cho dấu tiếng Việt. Chạy file:// khiến canvas NHIỄM ĐỘC
   vì drawImage ảnh bake cùng đĩa (js/assets.js:271) -> ipassSheetClean() dò bằng
   getImageData rồi tự sơn chibi vector dự phòng, vẫn tải được ảnh. Modal cùng tông
   Ngọc Bích – Vàng Kim, thanh cuộn vàng kim 12px thuần ::-webkit-scrollbar, cổng
   ip-compact dưới --shop-h 430px, nút 🪪 vào ray #hud-rail và ẩn theo #dock-tr.
   Khóa riêng it_passport_v1, bọc render + confirmResetGame (xóa khóa khi reset).
   SW cache-first nên phải đổi CACHE_NAME: nó giữ index.html trong cache cũ,
   nếu không thì thẻ 🪪 không xuất hiện ở máy đã chơi. Tăng lên it-game-v1.146. */
/* v1.147 (V80): RƯƠNG CÔNG NGHỆ MAY MẮN — module mới js/lucky-crate.js. ADD-ONLY:
   1 lượt mở MIỄN PHÍ mỗi ngày (reset theo YYYY-MM-DD thật, chấm đỏ 🎁 trên ray
   #hud-rail khi còn lượt) + mở tiếp 350 Coin. Quay trọng số 6 phần thưởng: BÙA x2
   EXP và GIÀY TỐC ĐỘ ghi thẳng BOOST.xp/BOOST.spd (mốc epoch-ms, HUD ⚡☕ của game
   tự hiển thị), TÚI COIN 200-800 qua addCoin(), MỎ LINH THẠCH +2 và HỒ LÔ LINH ĐAN
   +1 vào XS.thach/XS.dan của xianxia-shop.js — thiếu Tàng Bảo Các thì đổi ra Coin
   theo giá quầy nên không mất lượt. Chốt Độ may: 8 lượt liền chưa nổ THẦN THOẠI thì
   lượt sau chắc nổ. Rung + bật nắp + tia sáng/hạt vàng vẽ Canvas 2D ăn nhịp render()
   (dt tích luỹ, tab ẩn nghỉ theo game), icon 100% canvas/không nạp ảnh. Khóa riêng
   it_lucky_crate_v1, bọc render + confirmResetGame với cờ __lcRenderHook.
   Lưu ý: kế hoạch V78 ghi "nâng lên it-game-v1.145" nhưng 1.145 đã dùng cho
   daily-quests và 1.146 cho it-passport nên bản này nhảy lên 1.147. */
/* v1.148 (V76): 🦀 XE CUA CÔNG NGHỆ — module mới js/crab-car.js + sheet đã bake
   assets/img/baked/crab_car.png (nguồn crab_car.png 2720x1530 lưới 1x3 nền TRẮNG,
   tẩy nền flood-fill từ 4 biên + feather 2px, căn giữa trục X và neo đáy từng ô bằng
   `node tools/bake-trans.cjs --crab` -> 1536x512 = 3 ô 512: mặt trước / mặt sau /
   trở ngang phải, lật ctx.scale(-1,1) khi sang trái). ADD-ONLY: bọc drawSprite để vẽ
   thân cua 76px NGAY TRƯỚC nhân vật rồi nâng người lái ngồi trên mui (bóng rơi đúng
   xuống vỏ), bọc update đọc hướng đi + bắn hạt phản lực cyan theo dt tích luỹ nên tab
   ẩn không nhảy cóc. +32% tốc độ bằng accessor trên S.p.spd — saveData() (game.js:843)
   không ghi S.p nên file save giữ nguyên từng byte. Còi "Cạch cạch! Bíp bíp!" qua phím
   H hoặc chạm vào xe (bỏ pixel thiết kế ngược qua ctx.getTransform()). Mở khoá 1.500
   Coin, tự đậu khi vào nhà/minigame, nút 🦀 ẩn theo #dock-tr ở Khu 5 Zen / Khu 6-7-8.
   Khóa riêng it_crab_car_v1, bọc confirmResetGame với cờ __crabResetHook. */
/* v1.149 (V80): SỬA 4 LỖI HIỂN THỊ MOBILE & CHUYỂN CẢNH — không đổi gameplay,
   không đụng file save. (1) css/style.css thêm khối #shop-modal.sp-compact nén header,
   thanh tab, thẻ item, nút mua và footer cho MỌI tab (trước chỉ tab ☯️ có
   .xs-compact nên Phụ Kiện IT / Tủ Đồ / Tứ Linh vẫn vẽ cỡ desktop, nhô đúng 1 dòng);
   xianxia-shop.js tách spCompactSync() gắn nhãn chung theo --shop-h < 430, còn
   .sp-foot bị bóp về 1 dòng; sửa ".sp-head b" (vốn là nhãn cho tiêu đề CỬA HÀNG IT)
   ăn luôn <b>số coin</b> làm ví Coin xuống 2 dòng — header nén từ 54px còn 37px. (2) Tab ☯️ và 🐾 giờ loại trừ nhau (xsTabOff /
   XIANXIA_SHOP.tabOff) nên dòng gợi ý vàng "Tàng Bảo Các còn trống…" không còn
   rơi sang tab Tứ Linh. (3) kpi-badges.js mở rộng .kb-compact (head, khối xếp hạng,
   chip, 2 tab, chú thích 1 dòng) để vùng cuộn hiện >= 5 huy hiệu trên 844x390.
   (4) area-transition.js vẽ lại banner: gán ctx.font TRƯỚC measureText, đo riêng icon
   và chữ rồi căn trái bằng tay (textAlign 'center' cộng advance emoji 41px trong khi
   mực chỉ 29px -> lệch phải ~26px), tự nới chuồng tới 92% ngang và hạ cỡ chữ khi chật;
   thêm AREA_TRANS.isPlaying()/pending() + cửa chặn showBanner nên khung giới thiệu tím
   của Khu 5 (và Khu 3/4/8) chỉ hiện 120ms sau khi cắt cảnh tắt hẳn. */
/* v1.150 (V81): THÊM TÍNH NĂNG VÒNG QUAY MAY MẮN (js/lucky-wheel.js) — module
   ADD-ONLY mới, không sửa logic gameplay cũ. Nút 🎡 trên #hud-rail (ẩn cùng
   #dock-tr ở Khu 5 Zen / Khu 8) mở bảng quay: ĐÚNG 1 lượt miễn phí mỗi ngày,
   không bán thêm lượt, có đồng hồ đếm tới 00:00. 8 ô theo trọng số
   4/3/10/13/16/18/20/16: Hoàn Thành Hết Nhiệm Vụ Ngày (bơm DQ.prog = q.n rồi
   dqRender để bấm nhận sạch; nếu cả 3 đã xong từ trước -> 1.000 Coin + 2 Linh
   Đan), Thanh Vân Phi Kiếm (XS.sword/fly = 1, đã có -> 900 Coin), Bùng Nổ Tu Vi
   5 phút (XS.boostUntil), x2 Bồi Nguyên Đan, x3 Tụ Linh Thạch, Combo x2 EXP +
   Tốc Chạy 5 phút (BOOST.xp/spd của engine nên HUD ⚡☕ chạy đúng), Túi Coin
   350-750, và an ủi 50 Coin. Trừ lượt NGAY lúc bắt đầu quay và trao thưởng vào
   cuối vòng (ESC giữa chừng vẫn nhận đủ quà, không nuốt lượt). Ảnh đĩa bake
   ngoài tuyến bằng `node tools/bake-trans.cjs --wheel` (2048² nền trắng ->
   512² trong suốt tròn, giữ nguyên vách quạt ở bội số 45° tính từ 12h); sheet
   phụ kiện 1x3 chưa có ảnh nguồn nên module vẽ kim/nút tâm/hộp quà bằng vector.
   Khóa localStorage riêng it_lucky_wheel_v1, bọc confirmResetGame. */
/* v1.151 (V82): VÒNG QUAY MAY MẮN — chỉ chỉnh hiển thị, không đổi logic quay/dữ liệu.
   Tiêu đề .lw-head căn giữa tuyệt đối (✕ neo absolute mép phải); modal PC nới
   max-width 560->800px, cột phải 210->236px (hết cắt chữ "Combo ×2 EXP + Tốc Chạy",
   compact cho xuống dòng thay vì ellipsis), cột trái bớt padding để đĩa lấp gần kín
   chiều cao (R ~211px trên PC thay vì ~158). Nhãn 8 ô vẽ lại: icon + CHỮ LUÔN THẲNG
   ĐỨNG theo màn hình (vị trí vẫn quay theo đĩa, cộng LW_RT.ang mỗi khung hình) nên
   không ô nào ngược đầu; mỗi nhãn 2 dòng đậm, strokeText viền tối nổi trên cả quạt
   ngọc lẫn ô vàng. Sửa lặp đôi emoji ở TỶ LỆ 8 Ô / LỊCH SỬ (tt bỏ icon dẫn đầu,
   lwHist in thẳng x.l đã có icon) và đưa #lw-modal lên z-index:133 — trên dải đỏ
   🚨 #mgt-alert (119) nhưng dưới bảng khẩn cấp (134), xác nhận (140), overlay (150). */
const CACHE_NAME = 'it-game-v1.151';

const PRECACHE = [
  // --- vỏ ứng dụng ---
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './css/mobile.css',
  // --- mã nguồn ---
  './js/engine.js',
  './js/mg-art.js',
  './js/game.js',
  './js/assets.js',
  './js/reskin.js',
  './js/skins.js',
  './js/ui.js',
  './js/bunnies.js',
  './js/vfx.js',
  './js/sfx.js',
  './js/heaven.js',
  './js/mg-coding.js',
  './js/inpeace.js',
  './js/critters.js',
  './js/hell.js',
  './js/xianxia.js',
  './js/mg-trends.js',
  './js/cultivation-rank.js',
  './js/xianxia-shop.js',
  './js/xianxia-disciples.js',
  './js/win-graveyard.js',
  './js/companion-pets.js',
  /* V72: BOT TRỰC CA + BẢNG KPI — hai module ADD-ONLY, nạp SAU companion-pets.js
     và TRƯỚC camera-zoom.js đúng thứ tự index.html. */
  './js/emergency-bot.js',
  './js/kpi-badges.js',
  /* V73: SAO LƯU TOÀN BỘ + MẸO DẪN ĐƯỜNG — vẫn nạp SAU kpi-badges.js và TRƯỚC
     camera-zoom.js, đúng thứ tự index.html (hud-tips cần nút #sb-export mà
     save-backup tạo lúc render). */
  './js/save-backup.js',
  './js/hud-tips.js',
  './js/daily-quests.js',
  './js/it-passport.js',
  './js/lucky-crate.js',
  './js/crab-car.js',
  './js/lucky-wheel.js',
  './js/camera-zoom.js',
  './js/cloud-vfx.js',
  './js/widescreen.js',
  './js/weather-noel.js',
  /* V75: CẮT CẢNH CHUYỂN KHU — nạp SAU weather-noel.js đúng theo index.html để
     wrapper render() đứng ngoài cùng (phim phải đè tuyết/mây/zoom). */
  './js/area-transition.js',
  // --- icon PWA ---
  './assets/img/icon-192.png',
  './assets/img/icon-512.png',
  // --- nền thành phố / thế giới ---
  './assets/img/bg_city.png',
  // --- nền nội thất (isometric) + base ---
  './assets/interior_bg_revamp.png?v=1',
  './assets/img/interior_network_bg_revamp.png?v=1',
  './assets/img/interior_hardware_bg_revamp.png?v=1',
  './assets/img/interior_ccna_bg_revamp.png?v=1',
  './assets/img/interior_helpdesk_isometric.png?v=2',
  './assets/img/interior_datacenter_isometric.png?v=1',
  './assets/img/interior_isp_isometric.png?v=1',
  './assets/img/interior_office_wifi_isometric.png?v=1',
  './assets/img/interior_noc_soc_isometric.png?v=1',
  './assets/lunar_base_bg.png?v=1',
  // --- phố ngoài: sprite sheet đã bake (nền trong suốt thật) ---
  './assets/img/street_bg_clean.png?v=1',
  './assets/img/baked/street_assets.png?v=1',
  './assets/img/baked/street_assets_extra.png?v=1',
  './assets/img/baked/street_env_traffic.png?v=1',
  // --- sinh vật: sheet 3x4 đã tẩy nền (Cyber-T-Rex, Mèo Server, bồ câu AI) ---
  './assets/img/baked/creatures_sheet.png?v=1',
  // --- V16: sheet 29 chú thỏ đã tẩy nền (bake bằng tools/bake-bunnies.cjs) ---
  './assets/img/baked/bunny_sheet.png?v=1',
  // --- Khu 4: sheet 3 trạm mây đã tẩy nền trời (bake bằng tools/bake-heaven-stations.cjs
  //     từ assets/img/heaven_stations.png — ảnh nguồn JPEG không alpha, game không nạp) ---
  './assets/img/baked/heaven_stations.png?v=1',
  // --- Khu 4: ẢNH NỀN TĨNH cả cảnh Thiên Đàng (1024x614, vẽ ra 960x600).
  //     Trên ảnh đã có trời sao + mặt mây + cổng IT HEAVEN + 2 tháp server nên
  //     heaven.js vẽ thẳng nó thay cho gradient/mây bezier/khối hộp Canvas.
  //     File là JPEG đổi tên nên tools/bake-*.cjs dùng pngjs sẽ throw;
  //     clean-heaven-bg.cjs ngửi magic bytes nên xử lý được cả hai loại. ---
  './assets/img/heaven_bg.png?v=1',
  // --- Khu 4: bản heaven_bg.png đã XOÁ 3 trạm vẽ tay (pill chữ nổi + laptop xám
  //     + cánh vàng + vòng cáp) để 3 ô sprite heaven_stations.png thế chỗ.
  //     Bake: node tools/clean-heaven-bg.cjs ---
  './assets/img/baked/heaven_bg_clean.png?v=1',
  // --- V24 Khu 5: ảnh nền Thánh Đường Tĩnh Tâm (1248x832). V26: ảnh THẬT đã
  //     về (JPEG đổi tên .png), inpeace.js ghép LẬT GƯƠNG thành hành lang
  //     2400px nên nội dung file đổi mà đường dẫn không đổi -> ?v=2. ---
  './assets/img/inpeace_bg.png?v=2',
  // --- V26 Khu 5: ghế dài "Ngồi Tịnh Tâm" (873x433 RGBA, nền trắng đã tẩy).
  //     Bake: node tools/bake-bench.cjs ---
  './assets/img/baked/church_bench.png?v=1',
  // --- V29 Khu 5: dàn Sư Thầy. monk_sheet.png 896x756 (lưới 7 cột x 3 hàng ô
  //     128x252: đứng niệm / kinh hành / ngồi thiền), abbot_monk.png 404x891
  //     (Trụ Trì chắp tay, chân sát đáy). Nguồn JPEG đổi tên nền trắng ở
  //     assets/img/; game chỉ nạp bản baked. Bake: node tools/bake-monks.cjs ---
  './assets/img/baked/monk_sheet.png?v=1',
  './assets/img/baked/abbot_monk.png?v=1',
  // --- nhân vật ---
  './assets/img/baked/char_player.png',
  './assets/img/char_player_female.png',
  // --- V21: sheet 4 skin x 5 hướng của nhân vật NỮ (750x712, nền trong suốt).
  //     Nguồn assets/img/female_sprites.png là JPEG nền xám, game KHÔNG nạp nó;
  //     bake: node tools/bake-female-sprites.cjs ---
  './assets/img/baked/female_sprites.png?v=1',
  // --- V22: sheet 4 skin x 5 hướng của nhân vật NAM — cùng lưới 150x178 với sheet
  //     nữ nên hai giới vẽ bằng một công thức. Nguồn assets/img/male_sprites.png
  //     là JPEG nền xám, game KHÔNG nạp nó; bake: node tools/bake-male-sprites.cjs ---
  './assets/img/baked/male_sprites.png?v=1',
  // --- V36: Khu 6 Địa Ngục Trần Nhân. Nền 1024x572 (WebP gốc đổi tên, bake ra PNG),
  //     sheet quỷ ép đúng lưới người 150x178 (2 hàng: Nam/Nữ), sheet NPC 4x2.
  //     bake: node tools/bake-hell.cjs ---
  './assets/img/baked/hell_bg.png?v=1',
  './assets/img/baked/hell_demon_sheet.png?v=1',
  './assets/img/baked/hell_npcs.png?v=1',
  // --- V41: 5 TRẠM IT SUPPORT ÂM PHỦ (ảnh rời 1024x1024, bakeFlat tẩy nền trắng
  //     giữ nguyên bố cục). bake: node tools/bake-hell.cjs ---
  './assets/img/baked/hell_st1.png?v=1',
  './assets/img/baked/hell_st2.png?v=1',
  './assets/img/baked/hell_st3.png?v=1',
  './assets/img/baked/hell_st4.png?v=1',
  './assets/img/baked/hell_st5.png?v=1',
  // --- V48:ảnh TƯỜNG LỬA DIÊM VƯƠNG cho Trạm 5 (bakeFlat giữ nguyên khung) ---
  './assets/img/baked/hell_st6.png?v=1',
  // --- V43: CỔNG VÀO ĐỊA NGỤC ở cuối Phố Ngoài (bakeFlat giữ nguyên khung) ---
  './assets/img/baked/hell_gate.png?v=1',
  // --- V44: 5 QUỶ GIAO VIỆC cạnh 5 trạm Âm Phủ (lưới đều 5 cột x 1 hàng, ô 224x304,
  //     chân dòng 300) — bake: node tools/bake-hell.cjs ---
  './assets/img/baked/hell_job_npcs.png?v=1',
  // --- V45: CỔNG LÊN THIÊN ĐÀNG thay cột sáng ở Khu Trung Tâm (bakeFlat giữ
  //     nguyên khung 765x1024, nét 743x975) — bake: node tools/bake-hell.cjs ---
  './assets/img/baked/heaven_gate.png?v=1',
  // --- V50: CÂY THÔNG NOEL + NGƯỜI TUYẾT cho chế độ Tuyết Giáng Sinh (lưới
  //     1 hàng x 2 cột, ô 256x280, chân dòng 272) — bake: node tools/bake-hell.cjs ---
  './assets/img/baked/xmas_props.png?v=1',
  // --- V54: 4 BÔNG MÂY BỒNG BỀNH cho mây đa tầng + đạp mây (nguồn WebP VP8X
  //     1376x768 lưới 2x2 nền trắng → ô 352x192 căn giữa, blur alpha 2px, sheet
  //     ra 704x384) — bake: node tools/bake-hell.cjs ---
  './assets/img/baked/cloud_wisps.png?v=1',
  // --- V55: 3 BỘ PROPS THỜI TIẾT (Nắng / Mưa / Matrix). Mỗi nguồn là WebP VP8X
  //     1376x768 mang đuôi .png, lưới 1 hàng × 2 cột trên nền trắng thuần →
  //     flood-fill 4 biên của TỪNG Ô + feather 2px, bbox HỢP NHẤT (giữ cả vịt con
  //     cạnh giá ô và mảnh vỡ quanh khối lập phương), co nét về cao 260px, ô ra
  //     272x280 neo đáy tại dòng 272 → sheet 544x280. Bake: node tools/bake-hell.cjs ---
  './assets/img/baked/weather_sunny_props.png?v=1',
  './assets/img/baked/weather_rain_props.png?v=1',
  './assets/img/baked/weather_matrix_props.png?v=1',
  // --- V58: 3 BỘ VẬT PHẨM CẦM TAY NPC (ô dù 4 cột · món nắng 3 cột · món matrix
  //     3 cột). Nguồn WebP lossy 1344x756 mang đuôi .png, nền trắng thuần →
  //     flood-fill 4 biên của TỪNG Ô + feather 2px, bbox HỢP NHẤT (bakeCells), co
  //     nét về cao 96px, ô ra 112x104 neo ĐÁY nét tại dòng 102 → đáy sprite trùng
  //     bàn tay NPC. Sheet ra 448x104 / 336x104 / 336x104.
  //     Bake: node tools/bake-hell.cjs ---
  './assets/img/baked/npc_rain_umbrellas.png?v=1',
  './assets/img/baked/npc_sun_items.png?v=1',
  './assets/img/baked/npc_matrix_items.png?v=1',
  // --- V59: SHEET ĐỒ CẦM TAY NOEL (gậy kẹo · cốc ca cao · đèn lồng · hộp quà,
  //     1 hàng x 4 cột). Cùng khuôn bakeCells 112x104 / nét cao 96 neo đáy dòng
  //     102 với 3 sheet V58 → weather-noel.js dùng chung công thức ghim bàn tay.
  //     Bake: node tools/bake-hell.cjs ---
  './assets/img/baked/npc_xmas_items.png?v=1',
  // --- V60: SHEET NPC HD (8 tạo hình, 2 hàng x 4 cột). bake() ép đúng lưới
  //     SK_GEO 150x178 / thân 158 / chân dòng 172 nên js/skins.js vẽ NPC bằng
  //     chính công thức của nhân vật chính, chỉ khác ô.
  //     Bake: node tools/bake-hell.cjs ---
  './assets/img/baked/npc_chibi_hd.png?v=1',
  /* V61: KHU 7 TÔNG MÔN TU TIÊN — 4 ảnh bake từ WebP nguồn 1344x756 nền trắng
     (tools/bake-hell.cjs):
       xianxia_bg.png      nền cảnh 1344x756, chỉ đổi container (nét kín biên)
       xianxia_players.png 750x356, lưới 5 cột x 2 hàng ô 150x178 — ÉP ĐÚNG
                            SK_GEO nên skins.js vẽ hóa thân bằng công thức
                            sẵn có, hàng 0 Kiếm Tu Nam / hàng 1 Tiên Nữ, cột 4
                            là tư thế ngự phi kiếm (thay cho tư thế bước đi)
       xianxia_npcs.png    1200x290, 4 trạm ô 300x290 nét cao 270 neo đáy 286
       npc_xianxia_items.png 448x104, 4 pháp bảo cầm tay ô 112x104 nét cao 96
                            neo đáy 102 — cùng khuôn 4 sheet V58/V59
     Bake: node tools/bake-hell.cjs --- */
  './assets/img/baked/xianxia_bg.png?v=1',
  './assets/img/baked/xianxia_players.png?v=1',
  './assets/img/baked/xianxia_npcs.png?v=1',
  './assets/img/baked/npc_xianxia_items.png?v=1',
  /* V62: SƠN MÔN TU TIÊN 1024x1024 (nét 782x858 @(122,90)) — cổng Khu 7 ở quảng
     trường Khu 1 VÀ ảnh đại diện thẻ KHU 7 trên Bản đồ Dịch chuyển nhanh. */
  './assets/img/baked/xianxia_gate.png?v=1',
  /* V65: 5 PHÁP BẢO Tàng Bảo Các — sheet 560x108 (1 hàng x 5 cột ô 112x108, nét
     cao 96 neo đáy dòng 104) do bakeCells trong tools/bake-hell.cjs xuất ra từ
     xianxia_shop_items.png (WebP lossless 1376x768 nền trắng thuần). */
  './assets/img/baked/xianxia_shop_items.png?v=1',
  /* V66: 4 ĐỒNG MÔN PHI HÀNH — sheet 600x140 (1 hàng x 4 cột ô 150x140, nét cao
     128 neo đáy dòng 134) do bakeCells cắt theo khe trắng trong
     xianxia_disciples_fly.png (WebP lossy 1376x768 nền trắng thuần). */
  './assets/img/baked/xianxia_disciples_fly.png?v=1',
  /* V67: KHU 8 NGHĨA TRANG WIN DẠO — 2 ảnh WebP 1376x768 mang đuôi .png do
     tools/bake-hell.cjs xuất ra:
       win_graveyard_props.png  sheet 920x250, 1 hàng x 4 cột ô 230x250, nét cao
                                240 neo đáy dòng 246 (bakeCells, dải cột KHÔNG đều
                                0..420 | 421..716 | 717..1041 | 1042..1375 vì quầng
                                USB chạm tế đàn, không còn cột trắng trọn vẹn nào)
       win_graveyard_bg.png     nền đại lộ, KÍN nét (4 góc là trời đêm 23..71) nên
                                chỉ đổi container sang PNG thật, không flood-fill */
  './assets/img/baked/win_graveyard_props.png?v=1',
  './assets/img/baked/win_graveyard_bg.png?v=1',
  /* V69: 4 THẦN THÚ TỨ LINH — sheet 640x122, 1 hàng x 4 cột ô 160x122, nét cao
     112 neo đáy dòng 118 (bakeCells tẩy nền trắng từ 4 mép + feather 2px từ
     tu_linh_pets.png WebP lossy 1376x768). c0 🐉 Thanh Long · c1 🐯 Bạch Hổ ·
     c2 🔥 Phượng Hoàng · c3 🐢 Thần Quy. */
  './assets/img/baked/tu_linh_pets.png?v=1',
  /* V70: 2 TRẠM NÉT Ải 1 & Ải 2 KHU 8 — sheet 640x340, 1 hàng x 2 cột ô
     320x340, nét cao 330 neo đáy dòng 336 (bakeCells tẩy nền trắng 4 mép +
     feather 2px từ win_graveyard_stations_12.png WebP 1376x768; khe trắng
     633..739 rộng 107px nên cắt lưới đều 688px). c0 🪦 Bia Mộ Windows XP ·
     c1 👻 Lăng Mộ Phần Mềm Lậu. */
  './assets/img/baked/win_graveyard_stations_12.png?v=1',
  /* V72: BOT TRỰC CA KHẨN CẤP — emergency_bot.png WebP 1024x1024 nền trắng thuần
     bakeFlat(4 biên + feather 2px, pocketMin=0 vì vỏ bạc kín trong thân bot là nét
     vẽ thật). Nét vẽ bbox 727x616 @[142,177] → emergency-bot.js cắt theo EB_INK. */
  './assets/img/baked/emergency_bot.png?v=1',
  /* V75: 7 ẢNH NỀN + 2 SHEET LINH BẢO CHO CẮT CẢNH CHUYỂN KHU (js/area-transition.js).
     Nguồn artist gửi ở assets/img/ là WebP lossless 2720x1530 đổi đuôi .png, nền
     đặc không alpha — game KHÔNG nạp chúng (32MB cho 7 ảnh, ~117MB bitmap giải mã).
     Bake một lần: node tools/bake-trans.cjs
       -> baked/bg_trans_khuN_*.png  1600x900 WebP lossy q82, 135-226KB/ảnh
       -> baked/trans_mounts_1.png   2048x512 = 4 ô 512 (ô-tô · moto · xe ngựa · thuyền)
       -> baked/trans_mounts_2.png   1536x512 = 3 ô 512 (khoan · phi kiếm · xe cứu thương)
     Nạp LAZY qua transImg() của assets.js (mỗi key một request, đúng khu đang tới),
     nhưng vẫn PRECACHE để chơi offline không bị cắt cảnh trơn tuột. */
  './assets/img/baked/bg_trans_khu1_world.png?v=1',
  './assets/img/baked/bg_trans_khu2_street.png?v=1',
  './assets/img/baked/bg_trans_khu4_heaven.png?v=1',
  './assets/img/baked/bg_trans_khu5_zen.png?v=1',
  './assets/img/baked/bg_trans_khu6_hell.png?v=1',
  './assets/img/baked/bg_trans_khu7_xianxia.png?v=1',
  './assets/img/baked/bg_trans_khu8_graveyard.png?v=1',
  './assets/img/baked/trans_mounts_1.png?v=1',
  './assets/img/baked/trans_mounts_2.png?v=1',
  /* V76: sheet 🦀 XE CUA CÔNG NGHỆ (js/crab-car.js) — nguồn assets/img/crab_car.png
     2720x1530 lưới 1x3 NỀN TRẮNG, bake bằng `node tools/bake-trans.cjs --crab`. */
  './assets/img/baked/crab_car.png?v=1',
  /* V81: đĩa VÒNG QUAY MAY MẮN (js/lucky-wheel.js) — bake từ
     assets/img/lucky_wheel_disc.png 2048² nền trắng. CHƯA đưa baked/
     lucky_wheel_parts.png vào danh sách: ảnh nguồn 1x3 chưa có, khai báo
     thừa là addAll() gặp 404 và cả SW install fail; thêm sau khi bake xong. */
  './assets/img/baked/lucky_wheel_disc.png?v=1',
  // --- V46: ảnh đại diện toàn cảnh thẻ KHU 4 trên Bản Đồ Dịch Chuyển Nhanh.
  //     File này là WebP lossy mang đuôi .jpg — trình duyệt ngửi nội dung nên
  //     vẫn render, nhưng static server trả Content-Type image/jpeg, vì vậy
  //     chỉ nạp bằng new Image() trong game.js, không qua bộ nạp ảnh đã bake. ---
  './assets/img/heaven_map_thumb.jpg',
  // --- V47: 4 TRẠM CÔNG NGHỆ XU HƯỚNG (WebP VP8X 1024x1024 nền trắng → bakeFlat
  //     tẩy nền từ 4 biên + feather 2px) — bake: node tools/bake-hell.cjs.
  //     js/mg-trends.js vẽ chúng ở Khu 1 (AI Audit, Firewall), Khu 2 (Anti-Scam)
  //     và Khu 4 (Routing) kèm 4 modal minigame. ---
  './assets/img/baked/station_ai_audit.png?v=1',
  './assets/img/baked/station_antiscam.png?v=1',
  './assets/img/baked/station_firewall.png?v=1',
  './assets/img/baked/station_routing.png?v=1',
  './assets/img/icon-113.png',
  './assets/img/baked/npc_lan.png',
  './assets/img/baked/npc_tuan.png',
  './assets/img/baked/npc_huong.png',
  './assets/img/baked/npc_duc.png',
  './assets/img/baked/npc_linh.png',
  './assets/img/baked/npc_khoa.png',
  './assets/img/baked/npc_mai.png',
  './assets/img/baked/npc_son.png',
  './assets/img/baked/npc_nam.png',
  './assets/img/baked/ship_gen.png',
  // --- font nội bộ (Baloo 2 + JetBrains Mono, gồm subset tiếng Việt) ---
  './assets/fonts/baloo-2-devanagari.woff2',
  './assets/fonts/baloo-2-vietnamese.woff2',
  './assets/fonts/baloo-2-latin-ext.woff2',
  './assets/fonts/baloo-2-latin.woff2',
  './assets/fonts/jetbrains-mono-cyrillic-ext.woff2',
  './assets/fonts/jetbrains-mono-cyrillic.woff2',
  './assets/fonts/jetbrains-mono-greek.woff2',
  './assets/fonts/jetbrains-mono-vietnamese.woff2',
  './assets/fonts/jetbrains-mono-latin-ext.woff2',
  './assets/fonts/jetbrains-mono-latin.woff2',
  './assets/audio/step.mp3',
  './assets/audio/coin.mp3',
  './assets/audio/pop.mp3',
  './assets/audio/bgm.mp3',
  // --- V23 Khu 5: nhạc tĩnh tâm (120s loop khít, tự tổng hợp bằng
  //     node tools/make-inpeace-bgm.cjs) ---
  './assets/sfx/inpeace_bgm.mp3',
  // --- V42 Khu 6: nhạc Địa Ngục Trần Nhân (js/hell.js mục 17 fetch + decode
  //     một lần, loop, duck xuống 16% khi mở hộp) ---
  './assets/sfx/hell_bgm.mp3',
  // --- V50: nhạc Giáng Sinh cho chế độ ❄️ Tuyết Noel (js/weather-noel.js fetch
  //     + decode một lần, loop, duck ~25% khi mở hộp, tắt hẳn ở Khu 5/6) ---
  './assets/sfx/xmas_bgm.mp3',
  // --- V56: nhạc riêng cho 🌧️ Mưa Rào và 💻 Mưa Code Matrix (js/weather-noel.js
  //     fetch + decode một lần/lượt, loop, duck ~25% khi mở hộp, nhường Khu 5/6,
  //     và KHÔNG bao giờ phát đồng thời với bgm.mp3 hay xmas_bgm) ---
  './assets/sfx/rain_bgm.mp3',
  './assets/sfx/matrix_bgm.mp3',
  /* V61: nhạc Khu 7 ☯️ (js/xianxia.js §17 + js/weather-noel.js khi bật chế độ
     Linh Khí Tu Tiên). File CHƯA có trong assets/sfx/ — cache.add bị 404 sẽ bị
     .catch() nuốt ở install và bộ phát nhạc chỉ console.warn một lần, game
     chạy y hệt nhưng không có nhạc. */
  './assets/sfx/xianxia_bgm.mp3'
];

/* ---------- install: nạp trước toàn bộ, không để 1 file lỗi chặn cả app ---------- */
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.all(PRECACHE.map((url) => cache.add(url).catch(() => {})));
    await self.skipWaiting();
  })());
});

/* ---------- activate: dọn cache phiên bản cũ, nhận ngay quyền điều khiển ---------- */
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys.filter((k) => k.startsWith('it-game-') && k !== CACHE_NAME).map((k) => caches.delete(k))
    );
    await self.clients.claim();
  })());
});

/* ---------- fetch: Cache-First ---------- */
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // tài nguyên ngoài (nếu có) để trình duyệt tự lo

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);

    // 1) Có trong cache → phục vụ ngay, không chạm mạng
    let hit = await cache.match(req);
    if (!hit) hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;

    // 2) Chưa có → tải mạng, đồng thời lưu bản sao cho lần sau
    try {
      const res = await fetch(req);
      if (res && res.ok) cache.put(req, res.clone()).catch(() => {});
      return res;
    } catch (err) {
      // 3) Mất mạng: điều hướng trang thì trả index.html đã cache
      if (req.mode === 'navigate') {
        const fallback = await cache.match('./index.html') || await cache.match('./');
        if (fallback) return fallback;
      }
      throw err;
    }
  })());
});
