# Các phiên bản app Dịch video (PhaHa)

Số phiên bản hiện ở đầu trang app và ở dòng đầu nhật ký mỗi lần chạy.
Cách đọc: năm.tháng.ngày.lần-sửa-trong-ngày.

## 2026.12.16.1
Lồng tiếng Gemini viết lại theo quy trình PHA Rednote (bản đặc tả 16/12):
- **Gemini 3.8 trả file WAV** (có phần đầu file): nay đọc đúng định dạng theo loại Google báo về. Trước đây phần
  đầu file bị đọc như âm thanh → một tiếng "tách/xoẹt" rất ngắn ở đầu mỗi gói. Không gửi "temperature" nữa
  (Gemini 3.8 không nhận), chỉ giữ "hạt giống".
- **Khoá loại + giọng sau gói đầu tiên đọc được.** Sau đó nếu loại đó hết lượt / không dùng được trên mọi mã →
  **tạm dừng**, giữ audio đã xong; không tự đổi loại Gemini, không tự chuyển Giọng máy. Trước khi có gói nào
  thành công thì vẫn được thử loại khác / giọng kế tiếp.
- **Lưu mọi gói đã đọc vào bộ nhớ máy (IndexedDB)**: tải lại trang, bấm Làm lại, hay sau khi tạm dừng vẫn dùng
  lại được; chỉ đọc các gói còn thiếu. Không trộn audio khác loại/giọng (đổi giọng thì đọc mới).
- Luôn gửi **1 yêu cầu mỗi lúc**; nhận **tối đa 20 mã**; hết lượt ngày chỉ khoá đúng cặp mã + loại;
  mỗi yêu cầu tối đa 60 giây, mỗi gói thử tối đa 90 giây.
- Giữ nguyên nguyên nhân lỗi của Google (mã HTTP, thông báo, finishReason, blockReason). "Không có audio"
  không bị coi là hết lượt; nội dung bị từ chối thì báo ngay, không gửi lặp qua các mã khác.
- **Bỏ chú thích nhạc / âm thanh** ("[nhạc nền]", "(vỗ tay)", "♪"…) khỏi lời đọc; dòng chỉ có nhạc không đọc và
  không gộp lời trước/sau xuyên qua đoạn nhạc.
- Thêm nút **⏹ Dừng** (huỷ yêu cầu đang gửi, giữ gói đã đọc). Lỗi lồng tiếng luôn báo đúng bước "Lồng tiếng"
  và báo ngay (không chờ tách nhạc / chèn chữ xong).
- Nhật ký "GEMINI-TTS · …": từng gói (mốc, số chữ, loại, giọng, mã số mấy, thời gian, số byte, mới hay dùng lại),
  mốc dự kiến → thực tế, tốc độ, độ trễ. Lời đọc dài quá vượt cuối video → **cảnh báo rõ** (không âm thầm cắt).

## 2026.11.27.1
- Thêm giọng lồng tiếng **VieNeu (máy Mac)**: AI đọc tiếng Việt VieNeu-TTS v3 Turbo chạy ngay trên máy Mac,
  không cần mã, không tốn lượt. Có nút bật/tắt trong ⚙️ Cài đặt (mặc định tắt). Chỉ dùng khi mở app bằng trình
  duyệt trên Mac; trên iPhone/iPad mục này ẩn. Bật VieNeu trên Mac bằng 1 lệnh Terminal (hướng dẫn trong ⚙️);
  VieNeu chưa bật thì app tự đọc bằng giọng kế tiếp.

## 2026.11.25.1
- Giọng lồng tiếng khớp phụ đề và hình hơn: mỗi lượt Gemini (đọc liền nhiều câu) được cắt ra TỪNG CÂU tại chỗ
  ngắt hơi, mỗi câu đặt đúng mốc giờ của nó. Trước đây chỉ đầu lượt đúng giờ, các câu sau trong lượt lệch dần.
  Không tốn thêm lượt Gemini.
- Không còn giọng Việt cất lên trước khi người trong video nói: bộ nghe Groq lấy mốc giờ theo TỪNG CHỮ, câu bắt
  đầu đúng lúc chữ đầu tiên được nói (trước đây câu đầu hay bị ghi từ giây 0, cả đoạn nhạc dạo).

## 2026.11.17.3
- Lọc tiếng nhiễu kiểu radio trong giọng Gemini: nhận biết tiếng nói bằng NHỊP RUNG của giọng (cao độ), không
  chỉ bằng độ "rè chói" như trước → nhiễu trầm kiểu radio cũng bị lọc. Lọc cả ở khoảng nghỉ giữa các câu
  (trước chỉ lọc 2 đầu mỗi lượt đọc). Phụ âm đầu từ (s, x, ph, th…) vẫn giữ nguyên.

## 2026.11.17.2
- Cả video đọc CÙNG MỘT TỐC ĐỘ: khi lời Việt dài hơn lời gốc, app tính 1 tốc độ chung cho cả video; mỗi lượt
  chỉ được nhanh hơn tốc độ chung một chút. Trước đây lượt này tua 1,5 lần, lượt sau bị trễ phải tua gấp tới
  1,9 lần → nghe như 2 giọng khác nhau và có tiếng "xoẹt" ở chỗ nối giữa 2 lượt Gemini.

## 2026.11.17.1
- Hết tiếng "xoẹt" cuối câu sau mỗi lượt Gemini đọc: bản trước còn giữ tới 0,15 giây tiếng rè dính sát sau lời
  đọc; nay cắt hết (tiếng Việt không có từ tận cùng bằng âm gió nên không mất chữ), cuối đoạn nhỏ dần 50 ms.
- Giọng đồng nhất hơn giữa các lượt: mọi lượt Gemini đọc với cùng độ ngẫu nhiên thấp (0,6) và cùng "hạt giống",
  bớt cảnh lượt này cao/nhanh, lượt kia trầm/chậm. Loại Gemini nào không nhận thì tự gửi lại không kèm.

## 2026.11.16.3
- Cả video chỉ 1 giọng: chốt 1 loại Gemini ngay từ đầu cho cả video. Loại đó hết lượt hoặc Google báo quá tải
  thì đọc lại CẢ video bằng loại khác (không còn ghép 2 loại giọng trong 1 video). Đoạn đã đọc được lưu theo
  từng loại, lần làm lại không lấy nhầm đoạn của loại khác.
- Google quá tải (lỗi 503) ở nhiều mã → bỏ loại đó ngay, không xoay mã mãi; chờ quá 2 phút cũng đổi loại.
- Bớt tiếng "xoẹt" khi chuyển đoạn: mọi đoạn giọng to đều nhau; nhạc nền ở khúc còn sót giọng gốc
  giảm/tăng từ từ (0,4 giây) và không bật tắt liên tục giữa các câu.

## 2026.11.16.2
- Hiện số phiên bản ở đầu trang và trong nhật ký; thêm trang ghi các thay đổi này.

## 2026.11.16.1
- Giọng lồng tiếng không còn tiếng "xoẹt xoẹt" giữa các lượt Gemini: cắt tạp âm 2 đầu mỗi đoạn giọng,
  làm mềm chỗ nối, không khuếch đại tạp âm; chống vỡ tiếng khi trộn với nhạc nền.

## Trước 16/11/2026
- 24/10: dùng đúng SRT tiếng Việt bạn dán (đúng số câu và mốc giờ); bỏ lời bài hát của nhạc nền;
  tự giảm nhạc nền ở khúc còn sót giọng gốc.
- 21/10: viết lại giọng đọc Gemini cho mã miễn phí (đọc từng đoạn, chờ ngắn cùng mã, khoá tạm và đổi mã khi
  phải chờ lâu, nhớ hết lượt theo từng mã + loại giọng); khách chỉ dán mã giọng đọc vẫn chạy được; bỏ qua mã
  Gemini có ký tự lạ; cài đặt và mã riêng cho từng tài khoản trên cùng máy.
