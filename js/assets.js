/* ============================================================
   assets.js — Manifest + bộ nạp ảnh AI-gen (chibi theme)
   Ảnh AI-gen không có kênh alpha thật, mà Chrome mở game bằng file:///
   lại cấm đọc pixel của ảnh cùng đĩa (Tainted canvas / CORS). Toàn bộ
   việc khử nền + cắt viền vì thế làm ngoại tuyến bằng:
       node tools/bake-sprites.cjs   ->  assets/img/baked/*.png
   Ở đây chỉ nạp ảnh đã trong suốt, không tạo canvas phụ, không getImageData.
   ============================================================ */
const ASSETS = {
  bg: 'assets/img/bg_city.png',
  street: 'assets/img/baked/street_assets.png?v=1',
  streetExtra: 'assets/img/baked/street_assets_extra.png?v=1',
  traffic: 'assets/img/baked/street_env_traffic.png?v=1',
  street_bg: 'assets/img/street_bg_clean.png?v=1',
  interior_bg: 'assets/interior_bg_revamp.png?v=1',
  net_bg: 'assets/img/interior_network_bg_revamp.png?v=1',
  hw_bg: 'assets/img/interior_hardware_bg_revamp.png?v=1',
  ccna_bg: 'assets/img/interior_ccna_bg_revamp.png?v=1',
  it_bg: 'assets/img/interior_helpdesk_isometric.png?v=2',
  dc_bg: 'assets/img/interior_datacenter_isometric.png?v=1',
  isp_bg: 'assets/img/interior_isp_isometric.png?v=1',
  sales_bg: 'assets/img/interior_office_wifi_isometric.png?v=1',
  noc_bg: 'assets/img/interior_noc_soc_isometric.png?v=1',
  lunar_bg: 'assets/lunar_base_bg.png?v=1',
  /* Sheet 3 hàng x 4 cột (1024x572) nền xanh đậm #202A39 — bake-sprites tẩy
     nền theo màu đọc từ 4 góc, giữ nguyên lưới cắt nên toạ độ ô không đổi. */
  creatures: 'assets/img/baked/creatures_sheet.png?v=1',
  /* V16: sheet 29 chú thỏ (ô 152px, đáy ô = chân) — nguồn assets/bunny.png là
     JPEG nền xám, tẩy nền + đóng gói ngoại tuyến bằng tools/bake-bunnies.cjs. */
  bunny: 'assets/img/baked/bunny_sheet.png?v=1',
  /* Khu 4: sheet 3 trạm mây (Sắp xếp thuật toán / Bắt bug / Code nâng cao) nằm
     ngang, chia 3 Ô BẰNG NHAU theo chiều rộng. Nguồn assets/img/heaven_stations.png
     là JPEG đổi tên (không có alpha, nền trời đêm chuyển màu nên không tẩy theo
     màu được) -> tẩy bằng flood-fill chặn nét viền, ngoại tuyến:
         node tools/bake-heaven-stations.cjs  ->  baked/heaven_stations.png 1023x706 */
  hvStations: 'assets/img/baked/heaven_stations.png?v=1',
  /* Khu 4: ẢNH NỀN TĨNH cả cảnh Thiên Đàng (1024x614 -> vẽ giãn ra 960x600).
     Trên ảnh đã có sẵn trời sao, mặt mây, cổng IT HEAVEN, 3 trạm và 2 tháp
     server, nên heaven.js không vẽ mây/trạm bằng Canvas nữa. File này là JPEG
     đổi phần mở rộng (magic FFD8) — browser nạp theo nội dung nên vẫn chạy,
     chỉ tools/ đọc PNG thủ công mới cần ngửi magic bytes. */
  hvBg: 'assets/img/heaven_bg.png?v=1',
  /* Bản ĐÃ XOÁ 3 trạm vẽ tay khỏi heaven_bg.png (pill chữ nổi + laptop xám +
     cánh vàng + vòng cáp), giữ nguyên mọi chi tiết khác. Sinh ngoại tuyến bằng
         node tools/clean-heaven-bg.cjs  ->  baked/heaven_bg_clean.png 1024x614
     heaven.js ưu tiên file này, chỉ quay về hvBg khi file chưa nạp được. */
  hvBgClean: 'assets/img/baked/heaven_bg_clean.png?v=1',
  /* V23: Khu 5 "Thánh Đường Tĩnh Tâm" — ảnh nền bên trong. inpeace.js cắt
     theo kiểu COVER-CROP nên ảnh thật gửi về chỉ việc ghi đè file này, không
     phải sửa code và không cần đổi kích thước chuẩn.
     V26: ảnh THẬT đã về — góc nhìn ngang 90° 1248x832 (file JPEG đổi tên .png),
     inpeace.js ghép LẬT GƯƠNG theo trục X thành hành lang 2400px. ?v=2 vì nội
     dung file đổi mà đường dẫn không đổi, phải buộc trình duyệt lấy bản mới.
     Thiếu ảnh -> inpeace.js tự vẽ fallback nâu-vàng, UI vẫn chạy. */
  ipBg: 'assets/img/inpeace_bg.png?v=2',
  /* V26: ghế dài nhà thờ để "Ngồi Tịnh Tâm" dọc hành lang. Nguồn
     assets/img/church_bench.png (JPEG đổi tên .png, nền TRẮNG) đã tẩy nền và
     cắt sát khung ngoại tuyến bằng:
         node tools/bake-bench.cjs  ->  baked/church_bench.png 873x433 RGBA
     873x433 là NGUỒN, khi vẽ inpeace.js co lại theo tỉ lệ người. */
  ipBench: 'assets/img/baked/church_bench.png?v=1',
  /* V29: DÀN SƯ THẦY Khu 5. Nguồn assets/img/monk_sheet.png (JPEG đổi tên,
     1024x765, lưới 7 cột x 3 hàng: hàng 1 đứng niệm, hàng 2 kinh hành, hàng 3
     ngồi thiền) và assets/img/abbot_monk.png (1024x1024, Sư Trụ Trì chắp tay)
     đều nền trắng -> tẩy nền ngoại tuyến bằng
         node tools/bake-monks.cjs  ->  baked/monk_sheet.png 1024x765 (GIỮ NGUYÊN
     khổ để lưới ô tính thẳng theo pixel) và baked/abbot_monk.png 404x891 (chân
     sát đáy ảnh). Thiếu ảnh -> inpeace.js tự vẽ bằng sheet tín đồ như V28. */
  ipMonkSheet: 'assets/img/baked/monk_sheet.png?v=1',
  ipAbbot: 'assets/img/baked/abbot_monk.png?v=1',
  chars: {
    p: 'assets/img/baked/char_player.png',
    /* V15: sprite NỮ đi trên bản đồ. Hai ảnh này artist xuất sẵn có kênh alpha
       thật (nền trong suốt, không phải nền trắng) nên nạp thẳng, không qua
       baked/ — bảng ASSETS.chars cũng là danh sách để tools/bake-sprites.cjs
       nhận ra ảnh nào cần bake. */
    pf: 'assets/img/char_player_female.png',
    lan: 'assets/img/baked/npc_lan.png',
    tuan: 'assets/img/baked/npc_tuan.png',
    huong: 'assets/img/baked/npc_huong.png',
    duc: 'assets/img/baked/npc_duc.png',
    linh: 'assets/img/baked/npc_linh.png',
    khoa: 'assets/img/baked/npc_khoa.png',
    mai: 'assets/img/baked/npc_mai.png',
    son: 'assets/img/baked/npc_son.png',
    nam: 'assets/img/baked/npc_nam.png',
    /* Phi thuyền Khu 3 — cùng pipeline tẩy nền trắng + cắt bbox alpha */
    ship: 'assets/img/baked/ship_gen.png'
  },
  /* V15: ảnh icon đại diện (avatar) khi chọn NỮ — khung chat, thẻ HUD, xem trước */
  avf: 'assets/img/icon-113.png',
  /* V21: SHEET TRANG PHỤC NỮ — 4 hàng skin (Thực Tập Sinh / Dân Công Sở / Hacker
     Red Team / CTO) x 5 cột hướng (đứng quay phải, đứng quay trái, lưng phải,
     lưng trái, đang bước). Nguồn assets/img/female_sprites.png là JPEG đổi tên,
     nền xám trung tính 48-50 có lưới kẻ -> tẩy nền + xếp lại thành lưới ô ĐỀU
     ngoại tuyến:
         node tools/bake-female-sprites.cjs -> baked/female_sprites.png 750x712
     Lưới đều để mọi frame dùng chung một (dw, dh): đổi hướng/đổi skin không làm
     nhân vật nhảy kích thước. Bàn chân mọi ô nằm tại dòng SK_GEO.FOOT của ô. */
  femSprites: 'assets/img/baked/female_sprites.png?v=1',
  /* V22: sheet NAM — cùng bộ ảnh, cùng lưới 150x178 với sheet nữ từng pixel một
     (chân ở dòng 172, thân cao ~158), nên hai giới vẽ bằng đúng một công thức và
     đổi giới tính không làm nhân vật to/nhỏ đi. Nguồn assets/img/male_sprites.png
     cũng là JPEG đổi tên (magic FFD8) nên phải bake:
         node tools/bake-male-sprites.cjs -> baked/male_sprites.png 750x712 */
  maleSprites: 'assets/img/baked/male_sprites.png?v=1',
  /* V36: Khu 6 — Địa Ngục Trần Nhân. Ba nguồn gốc là WebP đổi tên .png nên Chrome
     vẫn giải mã được, nhưng bộ bake cần PNG trong suốt:
         node tools/bake-hell.cjs -> baked/hell_bg.png, hell_demon_sheet.png,
                                     hell_npcs.png
     Sheet quỷ ép đúng lưới người 150x178 (chân dòng 172) nên skins.js chỉ việc
     đổi ảnh + đổi hàng theo giới tính, không đổi công thức vẽ. */
  hellBg: 'assets/img/baked/hell_bg.png?v=1',
  demonSheet: 'assets/img/baked/hell_demon_sheet.png?v=1',
  hellNpcs: 'assets/img/baked/hell_npcs.png?v=1',
  /* V41: 5 TRẠM IT SUPPORT ÂM PHỦ — ảnh rời 1024x1024, giữ nguyên bố cục gốc,
     chỉ tẩy nền trắng (tools/bake-hell.cjs, hàm bakeFlat). hell.js neo ĐÁY ảnh
     xuống mặt sàn đá và tự co theo chiều cao trạm, nên không cần biết bbox. */
  hellSt1: 'assets/img/baked/hell_st1.png?v=1',
  hellSt2: 'assets/img/baked/hell_st2.png?v=1',
  hellSt3: 'assets/img/baked/hell_st3.png?v=1',
  hellSt4: 'assets/img/baked/hell_st4.png?v=1',
  hellSt5: 'assets/img/baked/hell_st5.png?v=1',
  /* V48:ảnh TƯỜNG LỬA DIÊM VƯƠNG cho Trạm 5 — trước đây hell.js vẽ khung chữ
     nhật vector tạm, giờ dùng ảnh bake thật (bakeFlat, giữ nguyên khổ). */
  hellSt6: 'assets/img/baked/hell_st6.png?v=1',
  /* V43: CỔNG VÀO ĐỊA NGỤC ở cuối Phố Ngoài — nguồn WebP đổi tên 765x1024, bake
     bằng bakeFlat (khung giữ nguyên, chỉ kênh alpha đổi). hell.js neo ĐÁY bbox
     xuống mặt sàn vỉa hè nên không cần biết ảnh gốc chừa lề bao nhiêu. */
  hellGate: 'assets/img/baked/hell_gate.png?v=1',
  /* V44: 5 QUỶ GIAO VIỆC đứng cạnh 5 trạm — nguồn 1024x434 (WebP đổi tên) được
     bake-hell.cjs cắt theo DẢI CỘT đo từ profile mực rồi đóng lại thành lưới đều
     5 cột x 1 hàng, ô 224x304, bàn chân neo tại dòng 300. hell.js biết kích thước
     nét của từng ô (HL_JINK) nên co về ~76px mà không lệch chân. */
  hellJobNpcs: 'assets/img/baked/hell_job_npcs.png?v=1',
  /* V45: CỔNG LÊN THIÊN ĐÀNG thay cột sáng ở Khu Trung Tâm — cùng quy trình
     bakeFlat như hell_gate (giữ nguyên khổ, chỉ đổi kênh alpha), nguồn WebP
     đổi tên 765x1024, nét 743x975. heaven.js neo ĐÁY nét xuống mặt đất. */
  heavenGate: 'assets/img/baked/heaven_gate.png?v=1',
  /* V47: 4 TRẠM CÔNG NGHỆ XU HƯỚNG (Kiểm Duyệt AI · Thợ Săn Scam · Tường Lửa
     DDoS · Xoay Mạch Định Tuyến) — nguồn WebP VP8X 1024x1024 nền trắng, bake
     bằng bakeFlat. mg-trends.js neo ĐÁY nét xuống mặt đất nên không cần biết
     ảnh chừa lề bao nhiêu; thiếu ảnh thì trạm chỉ mất hình, [E] vẫn chạy. */
  stAiAudit: 'assets/img/baked/station_ai_audit.png?v=1',
  stAntiScam: 'assets/img/baked/station_antiscam.png?v=1',
  stFirewall: 'assets/img/baked/station_firewall.png?v=1',
  stRouting: 'assets/img/baked/station_routing.png?v=1',
  /* V50: ĐỒ GIÁNG SINH (cột 0 Cây Thông Noel, cột 1 Người Tuyết) — lưới 2x1, ô
     256x280, nét cao đúng 260px và ĐÁY nét nằm tại dòng 272 của ô nên
     weather-noel.js chỉ việc hạ đáy sprite xuống điểm chân. Thiếu ảnh thì Noel
     vẫn có tuyết rơi + tuyết đọng, chỉ mất hai món trang trí. */
  xmasProps: 'assets/img/baked/xmas_props.png?v=1',
  /* V54: 4 BÔNG MÂY BỒNG BỀNH — nguồn WebP 1376x768 lưới 2x2 nền trắng thuần,
     bake-hell.cjs tẩy nền bằng flood-fill 4 biên + feather 2px rồi hạ xuống ô
     352x192 CĂN GIỮA (mây không có chân) và blur alpha 2px. Sheet ra 704x384
     nên cloud-vfx.js cắt đúng cw = img.width / 2, ch = img.height / 2. */
  cloudWisps: 'assets/img/baked/cloud_wisps.png?v=1',
  /* V55: 3 BỘ ĐỒ TRANG TRÍ THEO THỜI TIẾT — mỗi file 1 hàng × 2 cột, sheet ra
     544x280 (ô 272x280, nét cao 260px, ĐÁY nét tại dòng 272 → FOOT .9714 giống
     hệt xmasProps nên wxProps dùng chung một phép hạ đáy):
       wSunnyProps  c0 Xe Kem & Cà Phê IT · c1 Trụ Năng Lượng Mặt Trời
       wRainProps   c0 Giá Ô + Vịt Vàng    · c1 Máy Phát Điện (đèn vàng nhấp nháy)
       wMatrixProps c0 Hologram Mèo Hacker · c1 Khối Lập Phương Lượng Tử (bay)
     Cột nào thuộc ảnh nào do weather-noel.js quyết định theo S.weather, và chỉ
     thời tiết ĐANG BẬT mới vẽ — thiếu ảnh thì hiệu ứng vẫn chạy, chỉ mất món
     trang trí (loadOne không chặn assetsReady). */
  wSunnyProps: 'assets/img/baked/weather_sunny_props.png?v=1',
  wRainProps: 'assets/img/baked/weather_rain_props.png?v=1',
  wMatrixProps: 'assets/img/baked/weather_matrix_props.png?v=1',
  /* V58: 3 BỘ VẬT PHẨM CẦM TAY CỦA NPC — nguồn 1344x756 nền trắng, sheet ra
     ô 112x104, nét cao 96px và ĐÁY nét nằm ngay hàng 101 (đầu cán dù cong, đáy
     ly trà sữa, cán quạt, đế bảng...). Nghĩa là ĐÁY SPRITE = BÀN TAY NPC, runtime
     chỉ cần hạ đáy ô xuống điểm cầm, không dò bbox:
       npcRainUmbrellas c0 Ô đỏ-trắng · c1 Ô xanh dương · c2 Ô vàng · c3 Ô tím
       npcSunItems      c0 Trà sữa đá  · c1 Kem que      · c2 Quạt cầm tay
       npcMatrixItems   c0 Bảng holo   · c1 Máy quét lượng tử · c2 Khối dữ liệu
     V59 thêm bộ Noel:
       npcXmasItems     c0 Gậy kẹo     · c1 Cốc ca cao nóng  · c2 Đèn lồng     · c3 Hộp quà
     Runtime cắt cw = img.width / (hàng có 4 hoặc 3 cột). Mẫu nào cho NPC nào do
     weather-noel.js băm theo chỉ số NPC (ổn định giữa các frame), và chỉ NPC
     NGƯỜI ở WORLD/STREET mới cầm — thiếu ảnh thì NPC đi tay không, không lỗi. */
  npcRainUmbrellas: 'assets/img/baked/npc_rain_umbrellas.png?v=1',
  npcSunItems: 'assets/img/baked/npc_sun_items.png?v=1',
  npcMatrixItems: 'assets/img/baked/npc_matrix_items.png?v=1',
  npcXmasItems: 'assets/img/baked/npc_xmas_items.png?v=1',
  /* V60: SHEET NPC HD — 8 tạo hình người lớn (nguồn WebP lossless 1344x756 nền
     trắng thuần, lưới 2 hàng x 4 cột) thay cho 9 ảnh npc_*.png 1 hướng độ phân
     giải thấp bị bể hạt khi zoom. Ô ra ÉP ĐÚNG LƯỚI SK_GEO (150x178, thân 158,
     bàn chân dòng 172) y hệt sheet Quỷ V36 nên skins.js vẽ NPC bằng chính công
     thức skSheetChibi(), chỉ khác ô nguồn:
       ô0 nữ áo cam · ô1 nam khăn đỏ · ô2 nữ áo xanh lá · ô3 hacker kính cyan
       ô4 nữ tóc xanh đậm · ô5 chủ tiệm tạp dề · ô6 nữ tai nghe · ô7 cố vấn cà vạt
     Thiếu ảnh thì NPC tự vẽ lại bằng ảnh cũ (reskin.js), không mất hình. */
  npcChibiHd: 'assets/img/baked/npc_chibi_hd.png?v=1',
  /* V61: KHU 7 TÔNG MÔN TU TIÊN — 4 ảnh nguồn WebP lossy 1344x756 nền trắng
     thuần (riêng nền cảnh thì kín nét, chỉ đổi container), bake bằng
     tools/bake-hell.cjs:
       xianxiaSheet   2 hàng x 5 cột, ô ÉP ĐÚNG SK_GEO 150x178 (thân 158, chân
                      dòng 172) giống sheet Quỷ → skins.js vẽ bằng chính công
                      thức skSheetChibi(), chỉ đổi ảnh + hàng.
                      hàng 0 Kiếm Tu Nam · hàng 1 Tiên Nữ · cột 4 = ngự phi kiếm
       xianxiaNpcs    1 hàng x 4 cột, ô 300x290 nét cao 270 neo đáy dòng 286:
                      c0 Chưởng Môn · c1 Tiểu Linh Hồ · c2 Lò Luyện Đan ·
                      c3 Trận Pháp Ngự Kiếm
       npcXianxiaItems 1 hàng x 4 cột ô 112x104 nét cao 96 neo đáy dòng 102 —
                      CÙNG KHUÔN với 4 sheet cầm tay V58/V59 nên weather-noel.js
                      dùng chung phép ghim bàn tay:
                      c0 Phi kiếm mini · c1 Hồ lô · c2 Phất trần · c3 Quạt lông vũ
       xianxiaBg      1344x756, xianxia.js ghép LẬT GƯƠNG thành đại lộ 2500px
     Thiếu ảnh nào thì cảnh vẫn chạy: xianxia.js tự vẽ fallback trụ mây + nền
     ngọc bích, NPC đi tay không, nhân vật mặc sheet người thường. */
  xianxiaBg: 'assets/img/baked/xianxia_bg.png?v=1',
  xianxiaSheet: 'assets/img/baked/xianxia_players.png?v=1',
  xianxiaNpcs: 'assets/img/baked/xianxia_npcs.png?v=1',
  npcXianxiaItems: 'assets/img/baked/npc_xianxia_items.png?v=1',
  /* V62: SƠN MÔN TU TIÊN — cổng Khu 7 dựng ở quảng trường Khu 1, thay trụ xanh
     vẽ bằng hình học. bakeFlat như heaven_gate: WebP VP8X 1024x1024 nền trắng,
     nét 782x858 @(122,90); xianxia.js neo ĐÁY nét xuống mặt sân. */
  xianxiaGate: 'assets/img/baked/xianxia_gate.png?v=1',
  /* V65: 5 PHÁP BẢO của Tàng Bảo Các Tu Tiên — 1 hàng x 5 cột, ô 112x108, nét
     cao 96 neo đáy dòng 104 (bakeCells trong tools/bake-hell.cjs):
     c0 Linh Thạch (đá linh khí) · c1 Bồi Nguyên Đan · c2 hồ lô Đan Điền ·
     c3 Bí Kíp Đột Phá · c4 Thanh Vân Phi Kiếm. Runtime cắt cw = width / 5. */
  xianxiaShop: 'assets/img/baked/xianxia_shop_items.png?v=1',
  /* V66: 4 ĐỒNG MÔN PHI HÀNH — 1 hàng x 4 cột, ô 150x140, nét cao 128 neo đáy
     dòng 134 (bakeCells trong tools/bake-hell.cjs):
     c0 Kiếm Tu Sư Huynh trên phi kiếm · c1 Linh Hạc Sư Tỷ cưỡi hạc ·
     c2 Hồ Lô Đạo Hữu ngồi hồ lô · c3 Tiên Vân Tiểu Sư Muội đạp mây.
     Runtime cắt cw = width / 4 và vẽ cao 54–64px. */
  xianxiaDisciples: 'assets/img/baked/xianxia_disciples_fly.png?v=1',
  /* V67: KHU 8 NGHĨA TRANG WIN DẠO — 2 ảnh nguồn WebP 1376x768 mang đuôi .png,
     bake bằng tools/bake-hell.cjs:
       wgProps  1 hàng x 4 cột, ô 230x250, nét cao 240 neo đáy dòng 246
                (bakeCells, dải cột KHÔNG đều vì quầng USB chạm tế đàn):
                c0 Cổng CRT · c1 Bia mộ Windows · c2 Ma Đạo Sĩ cầm USB Boot ·
                c3 Tế đàn Registry. Runtime cắt cw = width / 4, vẽ cao 60–165px.
       wgBg     1376x768 kín nét (4 góc là trời đêm) → copyAsPng, không tẩy nền;
                win-graveyard.js ghép LẬT GƯƠNG thành đại lộ 2500px như xianxiaBg.
     Thiếu ảnh thì win-graveyard.js vẽ fallback cổng/khu mộ bằng hình học. */
  wgProps: 'assets/img/baked/win_graveyard_props.png?v=1',
  wgBg: 'assets/img/baked/win_graveyard_bg.png?v=1',
  /* V70: 2 TRẠM NÉT cho Ải 1 & Ải 2 Khu 8 — nguồn WebP 1376x768 mang đuôi .png,
     bakeCells tẩy nền trắng 4 mép + feather 2px, 1 hàng x 2 cột ô 320x340,
     nét cao 330 neo đáy dòng 336 (c0 297x330, c1 287x330):
       c0 🪦 BIA MỘ WINDOWS XP (vòm đá rêu + CRT XP) ·
       c1 👻 KHU MỘ PHẦN MỀM LẬU (lăng mộ gai + xích + ổ cứng vỡ).
     Runtime cắt cw = width / 2 và vẽ cao 155–175px (~2x supersample). */
  wgStations12: 'assets/img/baked/win_graveyard_stations_12.png?v=1',
  /* V69: 4 THẦN THÚ TỨ LINH (pet đồng hành) — nguồn WebP 1376x768 mang đuôi
     .png, bakeCells tẩy nền trắng từ 4 mép + feather 2px ra 1 hàng x 4 cột,
     ô 160x122, nét cao 112 neo đáy dòng 118:
       c0 🐉 Thanh Long (xanh ngọc) · c1 🐯 Bạch Hổ (xám trắng) ·
       c2 🔥 Phượng Hoàng (đỏ cam) · c3 🐢 Thần Quy (xanh rêu, ngang nhất 158px).
     Runtime cắt cw = width / 4 và vẽ cao 44–48px. */
  tuLinhPets: 'assets/img/baked/tu_linh_pets.png?v=1',
  /* V72: BOT TRỰC CA KHẨN CẤP — nguồn WebP 1024x1024 mang đuôi .png, bakeFlat
     flood-fill tẩy nền trắng từ 4 biên + feather 2px, GIỮ NGUYÊN khung (không
     cắt ô vì chỉ có 1 con). Nét thật 727x616 @142,177: bi cầu đỏ-vàng, còi
     báo động, mắt cyan, kẹp biên bản + tên lửa mini. Phần trắng còn lại là
     giáp bạc trên thân — nét vẽ, không phải nền kẹt. */
  emergencyBot: 'assets/img/baked/emergency_bot.png?v=1',
  /* V75: CẮT CẢNH CHUYỂN KHU. Nguồn artist gửi nằm ở assets/img/ với tên
     bg_trans_khuN_*.png + transition_mounts_N.png — tất cả là WebP lossless đổi
     đuôi .png, 2720x1530, KHÔNG có kênh alpha (nền trắng đặc). Game KHÔNG nạp
     bản nguồn:
         node tools/bake-trans.cjs
       -> baked/bg_trans_khuN_*.png  1600x900 WebP lossy q82 (~150-230KB/ảnh)
       -> baked/trans_mounts_N.png   lưới ô 512x512, PNG alpha thật
     Vì sao phải bake nền: 7 ảnh nguồn = 32MB trong PRECACHE và ~117MB bitmap
     giải mã thường trú — mobile Chrome ném khỏi cache rồi giải mã lại đúng lúc
     phát phim, tức khớp chỗ cần 60fps nhất. Vì sao phải bake xe: Chrome mở
     game bằng file:/// cấm đọc pixel ảnh cùng đĩa nên không key nền lúc chạy. */
  bgTransKhu1: 'assets/img/baked/bg_trans_khu1_world.png?v=1',
  bgTransKhu2: 'assets/img/baked/bg_trans_khu2_street.png?v=1',
  bgTransKhu4: 'assets/img/baked/bg_trans_khu4_heaven.png?v=1',
  bgTransKhu5: 'assets/img/baked/bg_trans_khu5_zen.png?v=1',
  bgTransKhu6: 'assets/img/baked/bg_trans_khu6_hell.png?v=1',
  bgTransKhu7: 'assets/img/baked/bg_trans_khu7_xianxia.png?v=1',
  bgTransKhu8: 'assets/img/baked/bg_trans_khu8_graveyard.png?v=1',
  transMounts1: 'assets/img/baked/trans_mounts_1.png?v=1',
  transMounts2: 'assets/img/baked/trans_mounts_2.png?v=1',
  /* V76: 🦀 XE CUA CÔNG NGHỆ — nguồn assets/img/crab_car.png (WebP lossless đổi
     tên, 2720x1530, lưới 1 hàng x 3 cột NỀN TRẮNG) tẩy nền + cắt cụm + căn đáy
     ngoại tuyến bằng `node tools/bake-trans.cjs --crab` -> baked/crab_car.png
     1536x512 = 3 ô 512: mặt trước / mặt sau / trở ngang phải. */
  crabCar: 'assets/img/baked/crab_car.png?v=1',
  /* V81: VÒNG QUAY MAY MẮN (js/lucky-wheel.js) — nguon assets/img/
     lucky_wheel_disc.png 2048x2048 nen TRANG, may moc tron 1845px da can tam
     san; `node tools/bake-trans.cjs --wheel` tay nen flood-fill + feather 2px
     va cat tron theo duong kinh -> baked 512x512 co kenh alpha that.
     Sheet 1x3 (kim chi / nut tam / hop qua) chua co nen module ve vector. */
  luckyWheelDisc: 'assets/img/baked/lucky_wheel_disc.png?v=1',
  luckyWheelParts: 'assets/img/baked/lucky_wheel_parts.png?v=1'
};

const IMG = { bg: null, chars: {}, avf: null, femSprites: null, maleSprites: null, street: null, streetExtra: null, traffic: null, street_bg: null, interior_bg: null, net_bg: null, hw_bg: null, ccna_bg: null, it_bg: null, dc_bg: null, isp_bg: null, sales_bg: null, noc_bg: null, lunar_bg: null, creatures: null, bunny: null, hvStations: null, hvBg: null, hvBgClean: null, ipBg: null, ipBench: null, ipMonkSheet: null, ipAbbot: null, hellBg: null, demonSheet: null, hellNpcs: null, hellSt1: null, hellSt2: null, hellSt3: null, hellSt4: null, hellSt5: null, hellSt6: null, hellGate: null, hellJobNpcs: null, heavenGate: null, stAiAudit: null, stAntiScam: null, stFirewall: null, stRouting: null, xmasProps: null, cloudWisps: null, wSunnyProps: null, wRainProps: null, wMatrixProps: null, npcRainUmbrellas: null, npcSunItems: null, npcMatrixItems: null, npcXmasItems: null, npcChibiHd: null, xianxiaBg: null, xianxiaSheet: null, xianxiaNpcs: null, npcXianxiaItems: null, xianxiaGate: null, xianxiaShop: null, xianxiaDisciples: null, wgProps: null, wgBg: null, wgStations12: null, tuLinhPets: null, emergencyBot: null, bgTransKhu1: null, bgTransKhu2: null, bgTransKhu4: null, bgTransKhu5: null, bgTransKhu6: null, bgTransKhu7: null, bgTransKhu8: null, transMounts1: null, transMounts2: null, crabCar: null, luckyWheelDisc: null, luckyWheelParts: null };
let assetsReady = false;

/* ============================================================
   SPRITE SHEET ĐƯỜNG PHỐ (baked/street_assets.png + baked/street_assets_extra.png — 1024x572)
   Ảnh nguồn AI-gen nền trắng #FFFFFF; tools/bake-sprites.cjs flood-fill
   từ mép ngoài ảnh để tẩy nền (pixel r,g,b > 240 → alpha = 0) và ghi ra
   PNG có alpha thật, nên tuyết trên ngọn thông, sọc bạt tiệm tạp hoá và
   chữ trên biển hiệu vẫn còn nguyên (chúng không thông với mép ảnh).
   Bảng SHEET lưu tọa độ cắt (x, y, w, h) — dò theo bbox vùng không trắng.
   Ô mặc định lấy từ sheet chính; ô đánh dấu extra: 1 thuộc sheet phụ;
   ô có sheet: 'traffic' thuộc sheet xe cộ / đám đông / đồ đường (2400x1792).
   Ô đánh dấu pocket: cần tẩy cả mảng trắng kín trong ô (bầu trời bị khung
   giàn giáo / dây điện khoanh lại, khoảng hở giữa các song hàng rào) —
   script bake đọc đúng bảng này.
   ============================================================ */
const SHEET = {
  // --- hàng trên: 3 toà nhà ---
  hoa:        { x: 81,  y: 21,  w: 208, h: 198 },  // Nhà Chị Hoa (nhà cam)
  tuan:       { x: 385, y: 25,  w: 242, h: 194 },  // Tạp hoá Anh Tuấn
  mai:        { x: 731, y: 21,  w: 232, h: 194 },  // Văn phòng Cô Mai
  // --- dải đường nhựa (lặp tile) — inset sâu để bỏ mép AA chuyển màu, chống hở nối ---
  road:       { x: 44,  y: 452, w: 743, h: 92 },
  // --- cây thông ---
  pineL:      { x: 43,  y: 261, w: 104, h: 152 },  // thông xanh lớn
  pineM:      { x: 157, y: 279, w: 88,  h: 134 },  // thông xanh vừa
  pineSnowL:  { x: 273, y: 261, w: 102, h: 152 },  // thông tuyết lớn
  pineSnowM:  { x: 389, y: 279, w: 88,  h: 132 },  // thông tuyết vừa
  // --- cột đèn / cột điện ---
  lampDouble: { x: 509, y: 271, w: 76,  h: 142 },  // đèn đôi cổ điển
  lampPost:   { x: 617, y: 271, w: 44,  h: 142 },  // đèn cong đơn
  poleUtil:   { x: 697, y: 251, w: 176, h: 162, pocket: 1 },  // cặp cột điện gỗ có dây (vùng trắng kín giữa 2 cột = nền)
  // --- bụi cây / biển báo ---
  bushBig:    { x: 867, y: 367, w: 58,  h: 46 },
  bushSmall:  { x: 937, y: 375, w: 44,  h: 34 },
  bushRound:  { x: 939, y: 487, w: 54,  h: 46 },
  signCity:   { x: 813, y: 461, w: 120, h: 72 },   // biển "VỀ THÀNH PHỐ"
  // --- 6 căn nhà còn lại (street_assets_extra.png) ---
  kho_dung:    { x: 36,  y: 56,  w: 325, h: 204, extra: 1 },  // Kho Anh Dũng
  cong_trinh:  { x: 407, y: 50,  w: 248, h: 210, extra: 1, pocket: 1 },  // khung giàn giáo + bạt khoanh kín nền trời
  lap_rap:     { x: 719, y: 53,  w: 253, h: 197, extra: 1 },  // Lắp Ráp Mô Hình PC
  quan_net:    { x: 68,  y: 321, w: 271, h: 229, extra: 1 },  // Quán Net Anh Ba
  server_mini: { x: 413, y: 316, w: 232, h: 234, extra: 1 },  // Server Mini Công Ty
  tiem_sua:    { x: 704, y: 321, w: 288, h: 229, extra: 1, pocket: 1 },   // Tiệm Sửa Máy (khe nền sau giá/biển phụ)

  /* ===== sheet street_env_traffic.png (2400x1792): xe cộ, tai nạn, đám đông, đồ đường ===== */
  // --- phương tiện (hàng 1-2) ---
  car_orange:    { x: 58,   y: 60,  w: 303, h: 218, sheet: 'traffic' },
  car_yellow:    { x: 408,  y: 72,  w: 346, h: 207, sheet: 'traffic' },
  truck_small:   { x: 798,  y: 48,  w: 379, h: 230, sheet: 'traffic' },   // ben xám
  pickup_blue:   { x: 1221, y: 61,  w: 392, h: 217, sheet: 'traffic' },
  moto_black:    { x: 1679, y: 100, w: 208, h: 185, sheet: 'traffic' },   // xe số xanh đen
  moto_red:      { x: 80,   y: 326, w: 264, h: 212, sheet: 'traffic' },   // tay ga đỏ
  moto_red_b:    { x: 1290, y: 335, w: 240, h: 203, sheet: 'traffic' },
  moto_blue:     { x: 1585, y: 369, w: 245, h: 170, sheet: 'traffic' },   // tay ga xanh
  van_beige:     { x: 1935, y: 41,  w: 408, h: 238, sheet: 'traffic' },
  van_blue:      { x: 830,  y: 307, w: 376, h: 231, sheet: 'traffic' },
  van_green:     { x: 408,  y: 315, w: 353, h: 223, sheet: 'traffic' },
  bicycle:       { x: 1879, y: 303, w: 208, h: 235, sheet: 'traffic' },   // người đạp xe, mũ xanh
  bicycle_b:     { x: 2141, y: 301, w: 202, h: 237, sheet: 'traffic' },   // người đạp xe, mũ đỏ
  // --- hiện trường tai nạn ---
  car_crashed_blue:  { x: 57,  y: 585, w: 420, h: 301, sheet: 'traffic' },  // xe con xanh nghiêng, xước thân
  moto_crashed_red:  { x: 505, y: 640, w: 332, h: 217, sheet: 'traffic' },  // xe đỏ đổ, mảnh vụn
  cone_orange:       { x: 888, y: 696, w: 138, h: 155, sheet: 'traffic' },
  barrier_stripe:    { x: 1386, y: 620, w: 287, h: 244, sheet: 'traffic' }, // rào sọc đỏ-trắng, 1 đèn
  barrier_orange:    { x: 1714, y: 619, w: 295, h: 243, sheet: 'traffic' }, // rào sọc cam, 2 đèn
  barrier_stripe_b:  { x: 2130, y: 1572, w: 226, h: 203, sheet: 'traffic' },
  sign_warning:      { x: 2063, y: 604, w: 137, h: 253, sheet: 'traffic' }, // biển tam giác "!"
  sign_no_left:      { x: 2221, y: 604, w: 124, h: 253, sheet: 'traffic' }, // biển tròn cấm rẽ trái
  sign_no_left_b:    { x: 1961, y: 1361, w: 101, h: 241, sheet: 'traffic' },
  // --- đám đông ---
  cop_hand:    { x: 56,   y: 940, w: 198, h: 329, sheet: 'traffic' },   // công an giơ tay
  npc_point_1: { x: 379,  y: 940, w: 190, h: 329, sheet: 'traffic' },   // áo xanh lá, chỉ tay
  npc_point_2: { x: 1188, y: 950, w: 139, h: 319, sheet: 'traffic' },   // nữ sinh giơ tay
  npc_scared:  { x: 1947, y: 948, w: 132, h: 321, sheet: 'traffic' },   // ôm mặt, hoảng
  npc_arms:    { x: 695,  y: 947, w: 130, h: 322, sheet: 'traffic' },   // khoanh tay
  npc_think:   { x: 1701, y: 947, w: 126, h: 322, sheet: 'traffic' },   // sờ cằm
  npc_teen:    { x: 945,  y: 946, w: 131, h: 323, sheet: 'traffic' },   // cậu bé áo xanh
  npc_worried: { x: 1442, y: 951, w: 141, h: 318, sheet: 'traffic' },   // nữ sinh lo lắng
  npc_phone:   { x: 2188, y: 952, w: 155, h: 317, sheet: 'traffic' },   // vừa đi vừa gọi
  // --- đồ đường ---
  pole_wire:    { x: 1209, y: 1341, w: 453, h: 423, sheet: 'traffic', pocket: 1 }, // cặp cột + dây võng (kẽ kín nền trời)
  lamp_post:    { x: 1705, y: 1358, w: 199, h: 408, sheet: 'traffic' },            // đèn đôi sáng vàng
  guardrail:    { x: 526,  y: 1370, w: 612, h: 101, sheet: 'traffic' },            // hộ lan kim loại
  fence_picket: { x: 49,   y: 1372, w: 435, h: 198, sheet: 'traffic', pocket: 1 }, // rào mũi giáo
  fence_iron:   { x: 517,  y: 1621, w: 631, h: 144, sheet: 'traffic', pocket: 1 }, // rào sắt lưới
  fence_iron_s: { x: 55,   y: 1602, w: 386, h: 163, sheet: 'traffic', pocket: 1 },
  pot_flowers:  { x: 2247, y: 1415, w: 103, h: 133, sheet: 'traffic' },
  pot_bush:     { x: 2092, y: 1419, w: 126, h: 132, sheet: 'traffic' },
  bush:         { x: 1890, y: 1621, w: 179, h: 145, sheet: 'traffic' },

  /* ===== sheet creatures_sheet.png (1024x572, sheet:'creatures') — sinh vật =====
     Lưới 3 hàng x 4 cột: hàng 1 Cyber-T-Rex (đứng, bước, glitch 404, gầm),
     hàng 2 Mèo Server trên nóc tủ mini (ngủ Zzz, thức nhìn, cào rớt dây cáp),
     hàng 3 bồ câu AI (cánh lên, cánh xuống, đậu) + ô 'cre_pkt' là hộp Packet
     Loss cắt riêng ở cột 3 hàng 3 (phần dưới, không kèm chữ bake) để thả rơi.
     MỖI Ô CÙNG HÀNG CÓ CHIỀU CAO NHƯ NHAU và lấy TRÚNG TÂM TIẾP ĐẤT làm trục
     (đo từ ảnh: tâm chân Rex, tâm chân tủ mini của mèo, tâm chân chim) — nếu
     cắt theo bbox khít thì khung có chữ "Zzz"/"404" cao hơn khung bên cạnh,
     đổi frame là sinh vật bị lún xuống hoặc nhảy ngang. Riêng 'cre_rex_glitch'
     cao 180 vì ôm cả dòng "404" phía trên đầu: vẽ thì phóng theo tỉ lệ
     h/154 (đơn vị thân Rex) để thân không bị co. Đáy ô = mặt đất. */
  cre_rex_idle:   { x: 39,  y: 32,  w: 194, h: 154, sheet: 'creatures' },
  cre_rex_walk:   { x: 298, y: 32,  w: 194, h: 154, sheet: 'creatures' },
  cre_rex_glitch: { x: 530, y: 6,   w: 200, h: 180, sheet: 'creatures' },
  cre_rex_roar:   { x: 778, y: 32,  w: 190, h: 154, sheet: 'creatures' },
  cre_cat_sleep:  { x: 88,  y: 206, w: 184, h: 175, sheet: 'creatures' },
  cre_cat_look:   { x: 344, y: 206, w: 184, h: 175, sheet: 'creatures' },
  cre_cat_play:   { x: 578, y: 206, w: 186, h: 175, sheet: 'creatures' },
  cre_bird_up:    { x: 114, y: 407, w: 136, h: 131, sheet: 'creatures' },
  cre_bird_dn:    { x: 361, y: 407, w: 142, h: 131, sheet: 'creatures' },
  cre_bird_perch: { x: 830, y: 407, w: 146, h: 131, sheet: 'creatures' },
  cre_pkt:        { x: 682, y: 494, w: 54,  h: 55,  sheet: 'creatures' }
};

/* Vẽ 1 món cắt từ sheet vào (dx, dy, dw, dh). Trả false nếu sheet chưa nạp. */
function sheetSrc(s) { return s && IMG[s.sheet || (s.extra ? 'streetExtra' : 'street')]; }
function sheetDraw(g, key, dx, dy, dw, dh) {
  const s = SHEET[key], src = sheetSrc(s);
  if (!s || !src) return false;
  g.drawImage(src, s.x, s.y, s.w, s.h, dx, dy, dw, dh);
  return true;
}
/* Chiều cao tương ứng khi kéo rộng dw (giữ tỉ lệ gốc) */
function sheetH(key, dw) { const s = SHEET[key]; return s ? dw * s.h / s.w : 0; }
/* Chiều rộng tương ứng khi đặt cao dh */
function sheetW(key, dh) { const s = SHEET[key]; return s ? dh * s.w / s.h : 0; }

/* Vẽ 1 frame sinh vật (sheet:'creatures') neo ĐẾ tại (bx, by), cao dh px.
   flip=1 -> lật ngược (art gốc luôn quay mặt sang phải). */
function creDraw(g, key, bx, by, dh, flip) {
  const s = SHEET[key];
  if (!s || !IMG.creatures) return false;
  const dw = dh * s.w / s.h;
  g.save();
  if (flip) { g.translate(bx, 0); g.scale(-1, 1); g.drawImage(IMG.creatures, s.x, s.y, s.w, s.h, -dw / 2, by - dh, dw, dh); }
  else g.drawImage(IMG.creatures, s.x, s.y, s.w, s.h, bx - dw / 2, by - dh, dw, dh);
  g.restore();
  return true;
}
function loadOne(src) {
  return new Promise(res => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => { console.warn('[assets] không nạp được ' + src + ' — chạy bản vẽ vector.'); res(null); };
    im.src = src;
  });
}

/* V75: NẠP LAZY ảnh cắt cảnh — transImg('bgTransKhu5') trả ảnh nếu đã có, không
   thì phát một lượt tải (mỗi key tối đa MỘT request) và trả null. Lý do không
   cho vào jobs: 9 ảnh ~1,2MB chỉ dùng lúc BẤM CỔNG, đưa vào jobs là chậm màn boot
   và giữ ~40MB bitmap suốt buổi chơi; cũng không tải hết một lượt vì điện thoại
   yếu sẽ khựng ngay khung hình đầu của cắt cảnh. area-transition.js gọi lại mỗi
   khung cho tới khi ảnh về nên lần xem sau có đủ bốn lớp. */
const TRANS_LOADING = {};
function transImg(key) {
  if (IMG[key]) return IMG[key];
  if (!ASSETS[key] || TRANS_LOADING[key]) return null;
  TRANS_LOADING[key] = 1;
  loadOne(ASSETS[key]).then(im => { IMG[key] = im; });
  return null;
}

(function preloadAssets() {
  const jobs = [];
  jobs.push(loadOne(ASSETS.bg).then(im => { IMG.bg = im; }));
  jobs.push(loadOne(ASSETS.street).then(im => { IMG.street = im; }));
  jobs.push(loadOne(ASSETS.streetExtra).then(im => { IMG.streetExtra = im; }));
  jobs.push(loadOne(ASSETS.traffic).then(im => { IMG.traffic = im; }));
  jobs.push(loadOne(ASSETS.street_bg).then(im => { IMG.street_bg = im; }));
  jobs.push(loadOne(ASSETS.interior_bg).then(im => { IMG.interior_bg = im; }));
  jobs.push(loadOne(ASSETS.net_bg).then(im => { IMG.net_bg = im; }));
  jobs.push(loadOne(ASSETS.hw_bg).then(im => { IMG.hw_bg = im; }));
  jobs.push(loadOne(ASSETS.ccna_bg).then(im => { IMG.ccna_bg = im; }));
  jobs.push(loadOne(ASSETS.it_bg).then(im => { IMG.it_bg = im; }));
  jobs.push(loadOne(ASSETS.dc_bg).then(im => { IMG.dc_bg = im; }));
  jobs.push(loadOne(ASSETS.isp_bg).then(im => { IMG.isp_bg = im; }));
  jobs.push(loadOne(ASSETS.sales_bg).then(im => { IMG.sales_bg = im; }));
  jobs.push(loadOne(ASSETS.noc_bg).then(im => { IMG.noc_bg = im; }));
  jobs.push(loadOne(ASSETS.lunar_bg).then(im => { IMG.lunar_bg = im; }));
  jobs.push(loadOne(ASSETS.creatures).then(im => { IMG.creatures = im; }));
  jobs.push(loadOne(ASSETS.bunny).then(im => { IMG.bunny = im; }));
  jobs.push(loadOne(ASSETS.hvStations).then(im => { IMG.hvStations = im; }));
  jobs.push(loadOne(ASSETS.hvBg).then(im => { IMG.hvBg = im; }));
  jobs.push(loadOne(ASSETS.hvBgClean).then(im => { IMG.hvBgClean = im; }));
  jobs.push(loadOne(ASSETS.ipBg).then(im => { IMG.ipBg = im; }));
  /* V26: ghế dài "Ngồi Tịnh Tâm" (Khu 5). Thiếu file thì inpeace.js tự bỏ
     qua sprite, chỉ giữ nhãn [E] — không lỗi, không chờ. */
  jobs.push(loadOne(ASSETS.ipBench).then(im => { IMG.ipBench = im; }));
  /* V29: dàn Sư Thầy (Khu 5). Không có ảnh thì inpeace.js vẽ bằng sheet tín
     đồ — chỉ thiếu hình, không thiếu tính năng. */
  jobs.push(loadOne(ASSETS.ipMonkSheet).then(im => { IMG.ipMonkSheet = im; }));
  jobs.push(loadOne(ASSETS.ipAbbot).then(im => { IMG.ipAbbot = im; }));
  jobs.push(loadOne(ASSETS.avf).then(im => { IMG.avf = im; }));
  jobs.push(loadOne(ASSETS.femSprites).then(im => { IMG.femSprites = im; }));
  jobs.push(loadOne(ASSETS.maleSprites).then(im => { IMG.maleSprites = im; }));
  /* V60: sheet NPC HD. Nạp TRONG jobs (cùng lượt với hai sheet người) để ngay
     khung hình đầu tiên đã có ảnh — NPC không kịp loá ảnh cũ độ phân giải thấp.
     Thiếu ảnh thì skins.js tự bỏ qua, reskin.js vẽ tiếp bằng npc_*.png cũ. */
  jobs.push(loadOne(ASSETS.npcChibiHd).then(im => { IMG.npcChibiHd = im; }));
  /* V36: thiếu ảnh Khu 6 thì hell.js tự vẽ bằng trụ lửa / nền tối — không lỗi. */
  jobs.push(loadOne(ASSETS.hellBg).then(im => { IMG.hellBg = im; }));
  jobs.push(loadOne(ASSETS.demonSheet).then(im => { IMG.demonSheet = im; }));
  jobs.push(loadOne(ASSETS.hellNpcs).then(im => { IMG.hellNpcs = im; }));
  /* V41: 5 trạm Âm Phủ — thiếu ảnh nào hell.js vẽ khối trụ đá thay ảnh đó, vẫn
     bấm [E] sửa máy được bình thường. */
  for (let i = 1; i <= 6; i++)
    jobs.push(loadOne(ASSETS['hellSt' + i]).then(im => { IMG['hellSt' + i] = im; }));
  /* V43: cổng vào Khu 6 ở Phố Ngoài — thiếu ảnh thì hell.js tự vẽ lại khe nứt
     vector cũ, vẫn vào Địa Ngục được, không lỗi. */
  jobs.push(loadOne(ASSETS.hellGate).then(im => { IMG.hellGate = im; }));
  /* V44: bộ 5 Quỷ Giao Việc — thiếu ảnh thì hell.js tự vẽ lại bằng ô trong sheet
     hell_npcs.png cũ, nhân vật vẫn đứng cạnh trạm, không lỗi. */
  jobs.push(loadOne(ASSETS.hellJobNpcs).then(im => { IMG.hellJobNpcs = im; }));
  /* V45: cổng lên Thiên Đàng — thiếu ảnh thì heaven.js vẫn vẽ cột sáng vector
     cũ, người chơi bấm [E] lên Khu 4 được, không lỗi. */
  jobs.push(loadOne(ASSETS.heavenGate).then(im => { IMG.heavenGate = im; }));
  /* V47: 4 trạm xu hướng — nạp NGOÀI jobs để không chậm màn boot (3,8MB ảnh
     bake). mg-trends.js kiểm tra IMG mỗi khung hình, ảnh về tới là vẽ. */
  ['stAiAudit', 'stAntiScam', 'stFirewall', 'stRouting'].forEach(k => {
    loadOne(ASSETS[k]).then(im => { IMG[k] = im; });
  });
  /* V50: Cây Thông + Người Tuyết — cũng nạp ngoài jobs (chế độ Noel mới dùng,
     thiếu ảnh thì weather-noel.js bỏ qua hai món, tuyết vẫn rơi bình thường). */
  loadOne(ASSETS.xmasProps).then(im => { IMG.xmasProps = im; });
  /* V54: 4 bông mây — cũng nạp NGOÀI jobs (264KB, chỉ Khu 1/2/4 dùng). Thiếu ảnh
     thì cloud-vfx.js bỏ hết lớp mây sprite, tia nắng + đạp mây vẫn chạy. */
  loadOne(ASSETS.cloudWisps).then(im => { IMG.cloudWisps = im; });
  /* V55: 3 bộ props Nắng/Mưa/Matrix — cũng nạp NGOÀI jobs (~130-200KB mỗi sheet,
     một thời tiết chỉ dùng một sheet). Thiếu ảnh thì weather-noel.js bỏ món
     trang trí, mọi hiệu ứng trời/tia nắng/vũng nước/mạch PCB vẫn chạy. */
  loadOne(ASSETS.wSunnyProps).then(im => { IMG.wSunnyProps = im; });
  loadOne(ASSETS.wRainProps).then(im => { IMG.wRainProps = im; });
  loadOne(ASSETS.wMatrixProps).then(im => { IMG.wMatrixProps = im; });
  /* V58+V59: 4 bộ vật phẩm cầm tay của NPC (46KB-90KB mỗi sheet) — cũng nạp NGOÀI
     jobs vì chỉ WORLD/STREET mới vẽ và NPC đi tay không khi ảnh chưa về. */
  loadOne(ASSETS.npcRainUmbrellas).then(im => { IMG.npcRainUmbrellas = im; });
  loadOne(ASSETS.npcSunItems).then(im => { IMG.npcSunItems = im; });
  loadOne(ASSETS.npcMatrixItems).then(im => { IMG.npcMatrixItems = im; });
  loadOne(ASSETS.npcXmasItems).then(im => { IMG.npcXmasItems = im; });
  /* V61: bộ 4 ảnh Tu Tiên. Nền + 2 sheet nhân vật/trạm vào jobs vì Khu 7 mở ra
     là cần ngay; sheet pháp bảo cầm tay để NGOÀI jobs đúng theo khuôn 4 sheet
     V58/V59 — NPC đi tay không khi ảnh chưa về, không lỗi. */
  jobs.push(loadOne(ASSETS.xianxiaBg).then(im => { IMG.xianxiaBg = im; }));
  jobs.push(loadOne(ASSETS.xianxiaSheet).then(im => { IMG.xianxiaSheet = im; }));
  jobs.push(loadOne(ASSETS.xianxiaNpcs).then(im => { IMG.xianxiaNpcs = im; }));
  loadOne(ASSETS.npcXianxiaItems).then(im => { IMG.npcXianxiaItems = im; });
  /* V62: SƠN MÔN TU TIÊN ở Khu 1 — vào jobs như heaven_gate vì cổng là lối vào
     Khu 7 ngay từ khung hình đầu; thiếu ảnh thì xianxia.js vẽ lại trụ ngọc
     vector cũ, [E] ☯️ PHI THĂNG vẫn dùng được. */
  jobs.push(loadOne(ASSETS.xianxiaGate).then(im => { IMG.xianxiaGate = im; }));
  /* V65: sheet 5 pháp bảo Tàng Bảo Các — để NGOÀI jobs như 4 sheet cầm tay
     V58/V59: chỉ Cửa hàng cần, thiếu ảnh thì ô icon trống, mua bán vẫn chạy. */
  loadOne(ASSETS.xianxiaShop).then(im => { IMG.xianxiaShop = im; });
  /* V66: 4 đồng môn phi hành — vào jobs như nền Khu 7 vì đàn NPC vẽ ngay từ
     khung hình đầu; thiếu ảnh thì xianxia-disciples.js chỉ bỏ vẽ, không lỗi. */
  jobs.push(loadOne(ASSETS.xianxiaDisciples).then(im => { IMG.xianxiaDisciples = im; }));
  /* V67: 2 ảnh Khu 8 — vào jobs vì cổng nghĩa trang dựng ở CUỐI PHỐ NGOÀI ngay
     từ khung hình đầu và nền Khu 8 cần lúc bước vào; thiếu ảnh thì
     win-graveyard.js vẽ cổng vector + nền BSOD chuyển sắc, [E] vẫn dùng được. */
  jobs.push(loadOne(ASSETS.wgProps).then(im => { IMG.wgProps = im; }));
  jobs.push(loadOne(ASSETS.wgBg).then(im => { IMG.wgBg = im; }));
  jobs.push(loadOne(ASSETS.wgStations12).then(im => { IMG.wgStations12 = im; }));
  /* V69: sheet Tứ Linh — vào jobs vì pet lẽo đẽo theo nhân vật ngay khung hình
     đầu; thiếu ảnh thì companion-pets.js chỉ bỏ vẽ, bốn kỹ năng vẫn chạy. */
  jobs.push(loadOne(ASSETS.tuLinhPets).then(im => { IMG.tuLinhPets = im; }));
  /* V72: bot trực ca — vào jobs như các ảnh bake khác; thiếu ảnh thì
     emergency-bot.js vẽ bot bằng vector tam giác+đèn, tính năng vẫn chạy. */
  jobs.push(loadOne(ASSETS.emergencyBot).then(im => { IMG.emergencyBot = im; }));
  /* V76: sheet 3 tư thế Xe Cua để NGOÀI jobs đúng khuôn 4 sheet cầm tay
     V58/V59 — chưa nạp kịp thì nhân vật đi bộ bình thường, không lỗi vẽ. */
  loadOne(ASSETS.crabCar).then(im => { IMG.crabCar = im; });
  /* V81: đĩa VÒNG QUAY MAY MẮN — cũng ngoài jobs: chưa nạp kịp hay thiếu ảnh thì
     lucky-wheel.js tự vẽ đĩa/quạt bằng vector, không lỗi khung hình. */
  loadOne(ASSETS.luckyWheelDisc).then(im => { IMG.luckyWheelDisc = im; });
  /* Sheet phụ kiện 1x3 (kim / nụ tâm / hộp quà) CHƯA có ảnh nguồn nên bỏ qua lời
     gọi: để đó mỗi lần mở game là một 404 trong console. Artist đưa
     assets/img/lucky_wheel_parts.png -> chạy `node tools/bake-trans.cjs --wheel`
     rồi bỏ comment dòng dưới và thêm baked/lucky_wheel_parts.png vào PRECACHE. */
  // loadOne(ASSETS.luckyWheelParts).then(im => { IMG.luckyWheelParts = im; });

  Object.entries(ASSETS.chars).forEach(([k, src]) => {
    jobs.push(loadOne(src).then(im => { IMG.chars[k] = im; }));
  });
  Promise.all(jobs).then(() => {
    assetsReady = true;
    // Nền đã có -> dựng lại background thế giới bằng ảnh AI
    try { if (typeof buildWorldBG === 'function') buildWorldBG(); } catch (e) {}
    try { if (typeof renderHudAvatar === 'function') renderHudAvatar(); } catch (e) {}
    /* V14: bảng Tạo Nhân Vật có thể đã mở từ lúc ảnh chưa nạp xong → vẽ lại ô xem trước */
    try { if (typeof ccPreview === 'function' && document.getElementById('cc-av')) ccPreview(); } catch (e) {}
  });
})();
