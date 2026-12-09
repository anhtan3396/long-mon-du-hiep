# Lộ trình: Long Môn Võ Lâm bản Việt (tên tạm)

Ngày lập: 09/12/2026. Người duyệt: anh Tân.
Gốc: https://github.com/ywchen0711/longmen-wulin (commit ff1e9d8, code MIT, model/animation Quaternius CC0).

## Hiện trạng repo gốc (đã kiểm tra 09/12)
- HTML + JS thuần, three.js, không bước build. Chạy bằng static server.
- ~3.000 dòng JS nhưng viết rất dồn (~307KB, nhiều dòng >300 ký tự). Dữ liệu nằm trong `js/data/`.
- ~990 chuỗi tiếng Trung phồn thể viết thẳng trong code, chưa có hệ thống đa ngôn ngữ.
- Đã có: 6 phái, cây võ công, đồ rơi 4 màu, hang/mộ tự sinh, 20 vùng, 24 môn phái, 108 cao thủ, tự đánh và tự nhặt (Z), tùy chỉnh ngoại hình, lưu bằng localStorage (`lmwl_save`).
- Chưa có: điều khiển trên điện thoại, lưu lên mạng, nhiều người chơi, test, CI.
- Chạy thử trên Mac (Metal): không lỗi JS. Đã vào được màn chọn phái, thị trấn, bản đồ giang hồ. Chưa test hết một vòng đánh quái, nhặt đồ ngoài bản đồ.

## Việc anh cần quyết trước khi làm
1. **Tên game** (tên tạm: "Võ Lâm Truyền Thuyết Online"? Tránh "Võ Lâm Truyền Kỳ" vì đó là tên thương mại).
2. **Bối cảnh:** (A) giữ giang hồ Trung Hoa, chỉ dịch (nhanh) hoặc (B) đổi sang võ lâm Đại Việt (khác biệt hơn, tốn thêm 2-3 tuần).
3. **Nền tảng ưu tiên:** web trên máy tính, điện thoại, hay cả hai?
4. **Có cần nhiều người chơi** không? Ảnh hưởng lớn đến chi phí server.

---

## Giai đoạn 0: Dựng nền (2-3 ngày)
- Fork về GitHub của mình, giữ LICENSE + ghi công tác giả gốc và Quaternius trong màn Credits.
- Thêm Vite (dev server, gom file, nén) nhưng không viết lại logic.
- Script chụp màn hình tự động bằng Playwright (đã có bản nháp ở /tmp/pw) để kiểm tra mỗi lần sửa.
- Test nhanh: vào game, tạo nhân vật, bật tự đánh 60 giây, kiểm tra không lỗi JS và có lên cấp hoặc nhặt đồ.
- Tự động deploy bản xem trước lên GitHub Pages hoặc Cloudflare Pages.
- Tách các dòng code quá dài thành dòng thường (prettier) để AI và người sửa dễ hơn.
- **Xong khi:** có link chạy thử, có test tự động chạy được.

## Giai đoạn 1: Việt hóa (1 tuần)
- Gom ~990 chuỗi tiếng Trung ra `js/i18n/zh.json`, thêm hàm `t('key')`.
- Dịch sang `vi.json` theo giọng truyện Kim Dung: Hàn Giang Các, Bạo Long Nhai, U Minh Giáo, Long Môn Đao Trang, Thiên Phật Tự, Ngự Yêu Tông...
- Lập bảng thuật ngữ (`GLOSSARY.md`) để tên chiêu, đồ, phái thống nhất.
- Đổi font sang loại có dấu tiếng Việt đẹp, ví dụ Noto Serif hoặc Be Vietnam Pro.
- Giữ nút chuyển ngôn ngữ vi/zh (sau này thêm en).
- **Xong khi:** không còn chữ Trung ở bản vi, chữ không bị tràn khung.

## Giai đoạn 2: Chơi trên điện thoại (1-1.5 tuần)
- Cần điều khiển ảo bên trái, nút Q/W/E/R + 4 bình máu bên phải, nút Tự đánh to.
- Chạm để đi hoặc tấn công (đã có sẵn một phần qua pointer).
- Giao diện túi đồ, kho, cây võ công vừa màn hình dọc và ngang.
- Chế độ đồ họa nhẹ: tắt bóng, giảm độ phân giải, giới hạn số quái.
- Đóng gói thành PWA để cài lên màn hình chính.
- **Xong khi:** chơi được 15 phút trên một máy Android tầm trung, đạt khoảng 30fps trở lên.

## Giai đoạn 3: Chất MU / cày cuốc (1.5-2 tuần)
- **Treo máy offline:** mở lại game thì nhận kinh nghiệm, vàng, đồ tính theo thời gian vắng mặt (có giới hạn).
- **Nhiệm vụ ngày:** giết boss, thu thập, khám phá vùng mới.
- **Nâng cấp đồ +1 đến +15** kiểu MU: đá cường hóa, càng lên cao tỉ lệ thất bại càng tăng.
- **Chuyển sinh (reset):** lên cấp tối đa thì reset nhận điểm thưởng vĩnh viễn, giữ chân người chơi lâu.
- Cân bằng lại độ khó và tốc độ lên cấp; viết script mô phỏng tự đánh để đo tốc độ lên cấp.
- **Xong khi:** người chơi mới chơi 1 tuần vẫn còn mục tiêu để theo.

## Giai đoạn 4: Lên mạng (1.5-2 tuần), dùng Supabase sẵn có của VibeCodeGame
- Đăng nhập (Google / email), lưu game lên mạng, đồng bộ giữa máy tính và điện thoại.
- Bảng xếp hạng thật: cấp, danh tiếng, số lần chuyển sinh.
- Chống gian lận cơ bản: server kiểm tra dữ liệu lưu (giới hạn tốc độ lên cấp, vàng, chỉ số đồ).
- **Xong khi:** đổi máy vẫn chơi tiếp được, bảng xếp hạng không bị sửa tay dễ dàng.

## Giai đoạn 5: Phát hành (3-5 ngày)
- Đăng làm game nổi bật trên VibeCodeGame.net, kèm bài "làm game bằng AI như thế nào".
- Đăng thêm lên itch.io, CrazyGames, Poki (tùy điều kiện từng nơi).
- Gắn đo lường: số người chơi mỗi ngày, tỉ lệ quay lại sau 1 ngày và 7 ngày, thời gian chơi, chỗ người chơi bỏ cuộc.
- **Mục tiêu tháng đầu:** 1.000 người chơi, 20% quay lại ngày hôm sau.

## Giai đoạn 6 (tùy số liệu): Mở rộng
- Bối cảnh Đại Việt (nếu chọn B): vùng Thăng Long, Lam Sơn, Hoa Lư, Tây Sơn...; phái và quái theo truyền thuyết Việt.
- Thêm phe phái, bang hội, nhiều người cùng đánh boss (cần server thời gian thực, ví dụ Colyseus).
- Kiếm tiền theo MONETIZATION.md của VibeCodeGame: quảng cáo xem để nhận thưởng, ngoại hình, không bán sức mạnh.

---

## Tổng thời gian ước tính
- Đến khi phát hành được (giai đoạn 0-5): **khoảng 6-8 tuần** nếu một người làm cùng AI.
- Bản chơi thử nội bộ (giai đoạn 0-2): **khoảng 2.5-3 tuần**.

## Rủi ro
| Rủi ro | Cách xử lý |
|---|---|
| Code dồn cục, khó sửa | Format lại ở giai đoạn 0, tách file dần khi chạm tới |
| Máy yếu chạy chậm | Chế độ đồ họa nhẹ, test trên máy thật sớm |
| Tác giả gốc cập nhật liên tục | Giữ remote `upstream`, gộp có chọn lọc |
| Tên phái lấy từ "龍門江湖志" và tên trong Kim Dung | Phái lịch sử (Thiếu Lâm, Võ Đang...) dùng được; tên nhân vật/phái hư cấu nên đổi khi lên bản thương mại |
| Gian lận khi có bảng xếp hạng | Server kiểm tra dữ liệu, giới hạn tốc độ |

---

## Quyết định của anh Tân (09/12/2026)

1. **Tên game:** chờ anh chọn. Các tên em đã tra và chưa thấy game nào trùng: "Giang Hồ Treo Máy", "Long Môn Hành", "Phong Trần Kiếm".
   - Đã loại:
     - "Long Môn Kiếm Khách": trùng tên phim.
     - "Kiếm Ảnh Giang Hồ": đã có game.
     - "Lãng Khách Giang Hồ": trùng tên môn phái trong Cửu Âm 2.
     - Mọi tên có chữ "Nhàn Hiệp": trùng game Võ Lâm Nhàn Hiệp của VNG.
2. **Bối cảnh:** A. Giữ giang hồ Trung Hoa, chỉ Việt hóa.
3. **Nền tảng:** ưu tiên điện thoại.
   - Thiết kế màn hình dọc trước.
   - Chế độ đồ họa nhẹ là mặc định.
   - Giai đoạn 2 được làm ngay sau giai đoạn 0, có thể làm song song với giai đoạn 1.
4. **Nhiều người chơi:** chưa làm bây giờ, tương lai sẽ cần.
   - Từ giai đoạn 0, code lưu game được viết qua một lớp riêng, để sau này đổi từ lưu trên máy sang lưu trên server mà không phải sửa nhiều.
   - Số liệu quan trọng (vàng, đồ, cấp) được tính ở một chỗ, để sau này dễ chuyển lên server kiểm tra chống gian lận.
