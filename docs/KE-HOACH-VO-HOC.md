# Kế hoạch làm lại hệ thống võ học (bản nháp, 13/12/2026)

Trạng thái (16/12): 4d xong (a1da3e1). Đợt 1 bộ máy chiêu chủ lực XONG — xem mục 9. Đợt 2–3 chờ anh Tân chốt các câu ở mục 8.

## 1. Vấn đề hiện tại (đã đo trong game)
- Chiêu bị khoá theo độ dài hoạt ảnh: Sword_Heavy_Combo dài 4,33s, nhân vật đứng chờ khoảng 2,5s mỗi lần ra chiêu, trong khi hồi chiêu chỉ 0,7–2s.
- Tốc đánh chia đều cho mọi thứ (đánh thường, hoạt ảnh, hồi chiêu), nên không có lối xây đồ riêng.
- Mỗi phái có 16 chiêu, cái nào cũng spam được, nên không có "chiêu chính" rõ ràng.

## 2. Nguyên tắc mới (kiểu Võ Lâm 1 / Kiếm Thế)

```
            ┌───────────────────────────────────────────┐
 Ô CHỦ  ──► │ CHIÊU CHỦ LỰC (1 chiêu, tự đánh lặp lại)  │ ← tốc đánh quyết định
 (chuột     │ thay cho đánh thường, không hồi chiêu     │
  phải)     └───────────────────────────────────────────┘
 Q W E R ─► CHIÊU KÍCH HOẠT  (hồi chiêu cố định, tung nhanh 0,2–0,35s) ← giảm hồi chiêu quyết định
            CHIÊU HỖ TRỢ     (buff có thời gian, tự bật lại)
 D F     ─► THÂN PHÁP / HỒI PHỤC (lướt, độn, hồi máu)
 (ngầm)  ─► NỘI CÔNG BỊ ĐỘNG (cộng chỉ số, kích hoạt khi đánh trúng)
```

### 2.1 Chiêu chủ lực
- Tại một thời điểm chỉ đặt được 1 chiêu vào ô chủ. Nhân vật đánh lặp lại chiêu này như đánh thường, theo nhịp:
  `nhịp = nhịp gốc của binh khí × hệ số chiêu ÷ tốc đánh`
  - Nhịp gốc của binh khí: Chủy/ám khí 0,9s, Quyền 1,0s, Kiếm 1,1s, Quạt 1,2s, Đao 1,3s, Thương 1,4s.
  - Hệ số chiêu: chiêu nhẹ ×0,8, chiêu thường ×1, chiêu nặng/diện rộng ×1,4.
- Tốc đánh: tối đa +200% (đánh nhanh gấp 3). Chỉ có tác dụng với chiêu chủ lực và đánh thường.
- Mỗi đòn tốn ít nội lực (1–4). Hết nội lực thì tự chuyển về đánh thường tay không chiêu.
- Hoạt ảnh được co hoặc cắt cho vừa nhịp, đòn trúng ở khoảng 35% nhịp. Hết cảnh nhân vật đứng chờ 2,5s.
- Nội công kích hoạt khi đánh trúng (Lôi Động, Truy Ảnh, choáng, độc, hút máu, hồi nội lực) áp dụng cho mọi đòn của chiêu chủ lực. Như vậy tốc đánh cao sẽ ra nhiều lần kích hoạt hơn.

### 2.2 Chiêu kích hoạt
- Hồi chiêu cố định, không bị tốc đánh chia. Chỉ giảm bằng chỉ số "giảm hồi chiêu" (tối đa 40%).
- Thời gian tung cố định 0,2–0,35s. Sau đó nhân vật làm việc khác ngay, hoạt ảnh tự ngắt.
- Gồm: chiêu bùng nổ diện rộng, khống chế (choáng, đóng băng), triệu hồi, lướt.
- Trên thanh chiêu đặt tối đa 4 chiêu kích hoạt hoặc hỗ trợ (Q W E R).

### 2.3 Chiêu hỗ trợ (buff)
- Tồn tại 30–120s, tự bật lại khi treo máy.
- Mỗi lộ tuyến có 1–2 buff đặc trưng, ví dụ buff tốc đánh cho lộ cận chiến, buff giảm hồi chiêu cho lộ dùng chiêu.

## 3. Mỗi phái chia 2 lộ tuyến (giống hệ phái Võ Lâm 1)

Mỗi lộ tuyến có chuỗi chiêu chủ lực theo cấp. Lên mốc cấp mới thì có chiêu chủ lực mạnh hơn để thay chiêu cũ.

| Mốc cấp | Loại chiêu |
|---|---|
| 1 | Nhập môn: chiêu chủ lực 1, có sẵn khi tạo nhân vật |
| 10 | Chiêu kích hoạt 1 + nội công 1 |
| 20 | Chiêu hỗ trợ (buff) |
| 30 | Chiêu chủ lực 2 |
| 40 | Chiêu kích hoạt 2 (khống chế) |
| 50 | Nội công 2 (kích hoạt khi trúng) |
| 60 | Chiêu chủ lực 3 (chiêu chính giữa game) |
| 90 | Trấn phái: chiêu kích hoạt mạnh + nội công lớn |
| 120 | Tuyệt học: chiêu chủ lực 4, chỉ mở sau lần chuyển sinh đầu tiên |

Chia lộ tuyến cho các phái hiện có (giữ tên chiêu cũ, sắp lại vai trò):

- **Hàn Giang Các (Kiếm)**
  - Lộ *Kiếm Khí* (tầm xa, Nội lực): chủ lực Kiếm Khí → Ngưng Băng Kiếm → Vạn Kiếm Quy Tông; kích hoạt Lạc Tuyết Kiếm Trận, Băng Phong Thiên Lý; buff Hàn Sương Hộ Thể.
  - Lộ *Khinh Kiếm* (cận chiến, Thân pháp, ăn tốc đánh): chủ lực Tam Điệp → Toàn Phong Kiếm → Băng Liên Trảm; kích hoạt Khinh Công, Đạp Tuyết Vô Ngân; buff Nhất Kiếm Quang Hàn (tốc đánh).
  - Trấn phái: Thiên Hàn Kiếm Vực.
- **Bạo Long Nhai (Thương)**
  - Lộ *Long Thương* (cận chiến, Sức mạnh): chủ lực Đột Thích → Hoành Tảo → Long Khiếu Thương; kích hoạt Long Quyển, Bạo Long Xuất Hải.
  - Lộ *Viêm Long* (lửa, đốt): chủ lực Viêm Long Kình → Hỏa Long Thương → Liệt Diệm Thương Hoàn; kích hoạt Phần Thiên.
  - Chung: Xung Phong, Chiến Hống, Bất Động Như Sơn. Trấn phái: Thương Khung Phá.
- **U Minh Giáo (Ám khí)**
  - Lộ *Phi Tiêu* (tầm xa, tốc đánh): Thiên Nữ Tán Hoa → Thấu Cốt Đinh → Thiên Cơ Tiễn.
  - Lộ *Độc Công* (độc, sát thương theo thời gian): Độc Tiêu → Ngũ Độc Chưởng → Vạn Độc Phệ Tâm.
  - Chung: Yên Độn, Phân Thân, Quỷ Trảo. Trấn phái: Vô Thường Đoạt Mệnh.
- **Long Môn Đao Trang (Đao)**
  - Lộ *Cuồng Đao* (sát thương, hút máu): Phách Sơn → Liên Hoàn Đao → Toàn Phong Đao.
  - Lộ *Đao Thuẫn* (thủ, phản đòn): Thuẫn Kích → Đao Khí Tung Hoành → Long Môn Trảm.
  - Trấn phái: Đoạn Nhạc Trảm.
- **Thiên Phật Tự (Quyền)**
  - Lộ *La Hán Quyền* (cận chiến, tốc đánh): La Hán Quyền → Hàng Ma Xử → Long Tượng Bát Nhã.
  - Lộ *Thiền Chưởng* (chưởng tầm xa, hồi máu): Kim Cương Chưởng → Niêm Hoa Chỉ → Như Lai Thần Chưởng.
  - Trấn phái: Vạn Phật Triều Tông.
- **Ngự Yêu Tông (Quạt)**
  - Lộ *Triệu Yêu*: chủ lực là Hồ Hỏa (yếu), sức mạnh chính nằm ở linh yêu triệu hồi.
  - Lộ *Yêu Thuật*: Hồ Hỏa → Quỷ Hỏa Liên Châu → Bách Quỷ Dạ Hành.
  - Trấn phái: Vạn Yêu Dạ Yến.

Quy tắc học chiêu:
- Lúc vào phái (cấp 10) chọn 1 lộ tuyến chính. Chiêu chủ lực và nội công của lộ kia bị khoá.
- Chiêu "chung" của phái thì lộ nào cũng học được.
- Tẩy điểm võ học có sẵn ở Chưởng môn, tốn bạc.

## 4. Hệ thống cấp và chuyển sinh (đề xuất mới)

| | Hiện tại | Đề xuất |
|---|---|---|
| Cấp tối đa | không giới hạn, bản đồ cao nhất cấp 89 | 120; thêm 3 vùng cấp 90–120 hoặc tầng tháp cao |
| Chuyển sinh | cấp 40 + 5n, tối đa 10 lần | cấp **90** cố định (đã có chiêu trấn phái), tối đa 10 lần |
| Sau chuyển sinh | về cấp 1, chiêu chưa đủ cấp thì khoá | về cấp 1, **được chọn lại lộ tuyến**, chiêu tự khoá hoặc mở theo cấp như hiện nay |
| Thưởng mỗi lần | +30 tiềm năng, +5% sát thương, +5% sinh lực | giữ nguyên, thêm +2 điểm võ học, +1% tốc đánh và +1% giảm hồi chiêu (cộng ngoài giới hạn) |
| Ký ức tiền kiếp | không có | giữ 1 nội công của lộ tuyến cũ (ở 50% cấp), nên mỗi lần trùng sinh tạo ra một kiểu kết hợp riêng |
| Chuyển kiếp | 10 lần chuyển sinh + cấp 90 | 10 lần chuyển sinh + cấp **120**, **được đổi phái**, mở tuyệt học cấp 120 |
| Điểm võ học | 1 điểm mỗi cấp (+2 ở cấp chia hết cho 5), chỉ khi vượt cấp cao nhất từng đạt | giữ nguyên; chiêu tối đa cấp 10, riêng chủ lực tối đa cấp 15 |

Đường kinh nghiệm: giữ như hiện tại tới cấp 90. Từ 90 đến 120 kinh nghiệm cần ×1,5, để chuyển sinh (ở cấp 90) vẫn là đích chính.

## 4b. Trang bị yếu đi theo cấp nhân vật (ý anh Tân 18:39, 13/12)
Ý tưởng: trang bị cấp cao khi mặc bởi nhân vật cấp thấp (ví dụ sau chuyển sinh về cấp 1) chỉ phát huy một phần sức mạnh.

- Công thức đề xuất: `hệ số = min(1, cấp nhân vật ÷ cấp món đồ)`, `chỉ số thật = chỉ số gốc × hệ số`.
  - Ví dụ của anh: đồ cấp 100 có +50% tốc đánh, nhân vật cấp 1 → 50 × 1/100 = **+0,5%**. Lên cấp 50 → +25%, cấp ≥100 → đủ +50%.
- Không còn chặn "chưa đủ cấp thì không mặc được": mặc được mọi món, chỉ yếu đi. Sau chuyển sinh không phải cởi đồ.
- Tooltip hiện 2 số: `Tốc đánh +0,5% (gốc +50%, 1%)`. Món đang bị giảm hiện viền mờ hoặc nhãn "Áp chế 1%".
- Điểm cần chốt:
  1. Áp cho cả chỉ số gốc (sát thương vũ khí, phòng thủ) hay chỉ các dòng thuộc tính?
  2. Ngọc khảm và hiệu ứng đồ bộ có bị giảm theo không? (em đề xuất: có, tính theo cấp món chứa ngọc)
  3. Có cho sàn tối thiểu không (ví dụ không dưới 10%), để mới chuyển sinh không quá yếu? Ví dụ của anh (0,5%) nghĩa là không có sàn.
  4. Phần cường hóa (+1..+n) có bị giảm không?
- Không áp dụng cho: thưởng chuyển sinh / chuyển kiếp (sức mạnh vĩnh viễn) và chỉ số tiềm năng.
- Ảnh hưởng: tính trong `recalc()` (actors.js) khi cộng mods của trang bị; outfit.js khi chọn bộ phải dùng chỉ số đã giảm; treo máy tự mặc đồ cũng vậy.

## 4c. Trang bị khan hiếm (ý anh Tân 18:42, 13/12)
Lý do: đồ cấp cao không còn bị cấm mặc mà chỉ bị áp chế theo cấp, nên một món tốt dùng được qua nhiều lần chuyển sinh. Nếu đồ rơi nhiều, chuyển sinh mất ý nghĩa → phải giảm rơi đồ để mỗi món có giá trị.

Tỉ lệ hiện tại (items.js `lootTable`/`makeItem`, treo máy ~10 quái/phút ≈ 600 quái/giờ):
- Quái thường 8% ra đồ (tối đa 30% với Tầm Bảo) → ~48 món/giờ. Tinh anh 1–2 món, thủ lĩnh 3–4 món (chắc chắn 1 Hoàng kim + 1 Vàng).
- Phẩm: Trắng 71,5% · Lam 22% · Vàng 4% · Bộ 1,5% · Hoàng kim 1% → ~2 Vàng, ~0,7 đồ Bộ, ~0,5 Hoàng kim mỗi giờ (chưa tính thủ lĩnh).

Đề xuất mới (con số để chỉnh khi cân bằng):
| | Hiện tại | Đề xuất |
|---|---|---|
| Quái thường ra đồ | 8% (trần 30%) | **1,5%** (trần 4%) |
| Tinh anh | 1 món + 35% thêm 1 | **30%** ra 1 món |
| Thủ lĩnh | 3–4 món, chắc chắn Hoàng kim | **1–2 món**, 25% Hoàng kim, 10% đồ Bộ |
| Rương thủ lĩnh | 3–5 món | 1–2 món |
| Phẩm Trắng/Lam/Vàng/Bộ/HK | 71,5 / 22 / 4 / 1,5 / 1 | 75 / 20 / 4 / 0,7 / 0,3 |
| Tầm Bảo | tăng phẩm + số món (×2,5) | chỉ tăng phẩm, số món tối đa ×1,5 |

Kết quả ước tính: ~10 món/giờ, ~0,5 Vàng/giờ, đồ Bộ/Hoàng kim chủ yếu từ thủ lĩnh (vài giờ/món).

Bù lại để người chơi vẫn có đường tiến:
- Bạc, nguyên liệu, ngọc, linh thú **giữ nguyên hoặc tăng** → sức mạnh chuyển sang cường hóa, khảm ngọc, tẩy luyện.
- **Tẩy luyện** ở Thợ rèn (mới): tốn nguyên liệu + bạc, đổi ngẫu nhiên 1 dòng → đồ tốt dùng lâu dài.
- **Nâng cấp món đồ** (mới, tùy chọn): tốn nguyên liệu để nâng cấp món đồ +5 cấp (tối đa bằng cấp map cao nhất), để đồ cũ theo kịp áp chế.
- **Bảo hiểm thủ lĩnh**: mỗi 10 lần hạ thủ lĩnh không ra Hoàng kim thì lần sau chắc chắn ra.
- Đồ rơi giữ lâu hơn (đồ Vàng trở lên 90s thay vì 30s) vì giờ hiếm.
- Bán đồ được nhiều bạc hơn / phân giải đồ ra nguyên liệu.

Cần chốt:
1. Mức khan hiếm: ~10 món/giờ treo máy có ổn không (hay còn ít hơn)?
2. Có làm Tẩy luyện / Nâng cấp cấp đồ / Bảo hiểm thủ lĩnh không?
3. Có thêm phân giải đồ ra nguyên liệu không?

## 4d. Tự khoá đồ quan trọng (ý anh Tân 18:44, 13/12)
Lý do: đồ khan hiếm và dùng qua nhiều kiếp, nên không được để treo máy bán/vứt/phân giải nhầm.

1. **Chuyển sinh / chuyển kiếp**: toàn bộ đồ đang mặc lúc bấm chuyển sinh được tự gắn 🔒 (`it.lock = true`).
   - Cần thêm: nếu sau chuyển sinh có cởi ra (ví dụ treo máy tự mặc đồ cấp thấp hơn vì đồ cũ đang bị áp chế) thì món đó vẫn giữ 🔒 trong hành trang.
2. **Bộ đồ đã lưu** (3 bộ trong `P.outfits`, lưu theo `id` món): món nào nằm trong bất kỳ bộ đã lưu nào thì khi cởi ra (tay, nút "Mặc bộ", treo máy đổi đồ) tự gắn 🔒.
   - Lưu bộ mới: món đang mặc trong bộ đó cũng được đánh dấu để khi cởi ra thì khoá.
   - Xoá/ghi đè bộ: KHÔNG tự mở khoá (an toàn hơn), người chơi tự mở bằng tay.
3. Đồ 🔒 thì: treo máy không bán, không vứt khi đầy túi, không phân giải, không đem khảm/tẩy luyện tự động; bán tay phải xác nhận (đã có `force` ở main.js ~1449).
4. Thông báo nhỏ: "Đã khoá n món đang mặc" khi chuyển sinh; tooltip ghi "🔒 Tự khoá: trang bị trước chuyển sinh" hoặc "🔒 Tự khoá: thuộc bộ đồ 1".
5. Áp dụng ngay cho save cũ: lần đầu vào bản mới, khoá đồ đang mặc + đồ trong các bộ đã lưu.

Chỗ sửa dự kiến: rebirth.js (doRebirth/doKiep), main.js (unequip / mặc bộ ~1867–1875, sell/drop ~1275, 1449), auto.js (~622 bán đồ), ui.js tooltip ~2143.
Phần này độc lập, làm được ngay cả trước đợt 1.

## 5. Treo máy
- Luôn đánh bằng chiêu chủ lực. Cứ mỗi nhịp đánh thì xét chiêu kích hoạt theo thứ tự: cứu mạng → buff sắp hết → khống chế khi quái đông hoặc gặp thủ lĩnh → bùng nổ diện rộng.
- Tùy chọn nội lực (Hết sức / Cân bằng / Tiết kiệm) chỉ áp cho chiêu kích hoạt, chiêu chủ lực luôn được giữ đủ nội lực.

## 6. Chuyển đổi save cũ
- Điểm võ học cũ được trả lại hết, kèm 1 lần tẩy điểm miễn phí. Lần đăng nhập đầu tiên hiện bảng chọn lộ tuyến.
- Đồ có dòng Tấn Tiệp hoặc giảm hồi chiêu giữ nguyên.
- Thêm `supabase/migrations/0003_*.sql` để chặn cấp vượt 120 và kiểm tra lộ tuyến hợp lệ.

## 7. Thứ tự làm

| Đợt | Nội dung | Rủi ro |
|---|---|---|
| 1 | Bộ máy: ô chủ lực tự đánh, thời gian tung chiêu và cắt hoạt ảnh, tốc đánh chỉ cho chủ lực, hồi chiêu cố định, treo máy mới. Tạm đánh dấu chiêu `main: true` cho các chiêu spam hiện có | Trung bình |
| 2 | Dữ liệu: chia 2 lộ tuyến × 6 phái, thêm chiêu ở các mốc 20/40/50/120, cân bằng bằng tools/balance.mjs | Cao, nhiều số liệu |
| 3 | Cấp 120, chuyển sinh ở 90, chọn lại lộ tuyến, ký ức tiền kiếp, chuyển kiếp đổi phái, bản đồ 90–120, SQL 0003 | Cao, đụng save và server |
| 4 | Test: smoke, cân bằng 6 phái × 2 lộ, treo máy dài, thử trên điện thoại | |

## 8. Cần anh Tân chốt
1. Mỗi phái 2 lộ tuyến hay 3 lộ tuyến (Võ Lâm 1 có phái 3 lộ)?
2. Cấp tối đa 120 có được không? Chuyển sinh cố định ở cấp 90 có được không?
3. Chuyển kiếp có cho đổi phái không?
4. Có giữ "ký ức tiền kiếp" (1 nội công của lộ cũ) không?
6. Trang bị giảm theo cấp: chốt 4 điểm ở mục 4b.
7. Trang bị khan hiếm: chốt 3 điểm ở mục 4c.
5. Làm đợt 1 trước để anh chơi thử cảm giác đánh, hay làm liền cả 3 đợt?


## 8b. Anh Tân đã chốt (13:00, 16/12)
1. Mỗi phái **2 lộ tuyến**.
2. Cấp tối đa **200** (thay cho 120).
3. Chuyển kiếp **không** đổi phái.
4. **Có** ký ức tiền kiếp.
5. Đồ yếu theo cấp: **giảm** cả chỉ số gốc, dòng thuộc tính, ngọc, cường hóa (không sàn, giữ đúng ví dụ 0,5%).
6. Khan hiếm ~10 món/giờ là đủ; **tạm thời không làm** Tẩy luyện / Nâng cấp đồ / Bảo hiểm thủ lĩnh.

## 9. Đợt 1 đã làm (16/12)
- `classes.js`: `isMain(S)` = chiêu sát thương proj/line/cone/aoe, hồi chiêu gốc ≤ 2,2s. `BAT` nhịp binh khí (ám khí 0,55 · quyền 0,5 · kiếm 0,6 · quạt 0,65 · đao 0,72 · thương 0,78s), `swingMul` chiêu nặng chậm hơn, `castTime` 0,12–0,3s, tốc đánh tối đa ×3.
- `actors.js`:
  - `P.main` (lưu trong save) = chiêu chủ lực; chưa chọn thì tự lấy chiêu chủ lực mạnh nhất đã học.
  - Tấn công (chuột trái / treo máy) → `swing()`: đánh chiêu chủ lực theo nhịp `BAT × swingMul ÷ tốc đánh`, 1–4 nội lực/đòn, hết nội lực thì đánh tay. Clip dài (>1,1s) thay bằng đòn ngắn của binh khí, co cho vừa nhịp; đòn trúng ở 35% nhịp.
  - Chiêu kích hoạt: hồi chiêu cố định (tốc đánh không chia), chỉ giảm bằng `cdr` (≤40%), tung 0,12–0,3s rồi làm việc khác.
  - Chiêu loại chủ lực mà không được chọn: hồi chiêu ×2 (tối thiểu 2,5s) → không spam như cũ.
- `auto.js`: treo máy không xét chiêu chủ lực (Player tự đánh), chỉ chọn chiêu kích hoạt.
- `ui.js`: nút ⚔ trong cây võ học chọn chủ lực, ô chủ lực trên thanh có viền cam + ⚔, tooltip hiện nhịp/đòn và nội lực/đòn.
- Đo lv20 đồ trắng (quái/phút, trước → sau): Kiếm 53→76, Thương 48→88, Ám khí 31→20~38 (dao động), Đao 29→71, Quyền 56→57~63, Quạt 48→47~56. 0 lỗi JS, smoke pass.
- Còn lệch: Thương/Đao/Kiếm giờ mạnh hơn hẳn U Minh/Ngự Yêu → cân lại ở đợt 2 khi chia lộ tuyến.

## 10. Đợt 2–3 + 4b, 4c đã làm (16/12 chiều)

- **4b Đồ yếu theo cấp:** `scaleOf(it, plvl) = min(1, cấp NV / cấp đồ)`, áp lên mọi chỉ số của đồ: dòng thuộc tính, chỉ số gốc, phòng thủ, set, ngọc khảm. Không có mức sàn. Pháp bảo (pet) được miễn. Bỏ giới hạn cấp khi mặc đồ; tooltip hiện "Áp chế N%".
- **4c Đồ khan hiếm:**
  - Tỉ lệ độ hiếm: Hoàng kim 0,3%, Bộ 0,7%, Vàng 4%, Lam 20%.
  - Quái thường rơi tối đa 3%, tinh anh 6%.
  - Thủ lĩnh rơi chắc 1 món Vàng+: 25% Hoàng kim, 10% Bộ. 25% có thêm món thứ hai.
  - Mô phỏng: khoảng 10–18 món mỗi giờ.
- **Đợt 2 lộ tuyến:**
  - Mỗi phái 2 lộ (`PATHS` trong classes.js), chọn từ cấp 10.
  - Chọn một lộ thì khóa chiêu của lộ kia và hoàn điểm. Chiêu dùng chung vẫn dùng được.
  - Tẩy tủy lần đầu miễn phí, từ lần sau tốn 2000 × cấp.
  - Thuộc tính lưu là `player.route`, không đặt tên `path` vì trùng với mảng tìm đường.
- **Đợt 3:**
  - Cấp tối đa 200. Từ cấp 90, XP cần ×1,5.
  - Chuyển sinh cố định ở cấp 90, chuyển kiếp ở cấp 120.
  - Mỗi lần chuyển sinh: +1% tốc đánh và +1% giảm hồi chiêu vượt trần (cdrX tối đa 50), +2 điểm võ học.
  - Ký ức tiền kiếp: giữ nội công mạnh nhất của lộ cũ ở ½ cấp.
  - Thêm 8 vùng Cửu Trùng Thiên, cấp 91 → 196.
- **SQL:** chạy `supabase/migrations/0003_vo_hoc.sql` sau `0002`.
- **Icon đồ:**
  - 15 model Kiln do Codex dựng. Nguồn ở `projects/kiln-trial/my-assets/longmen/`, chạy `build.mjs` rồi `icons.mjs`.
  - Ảnh PNG 128px nằm ở `public/icons/items/`, ảnh tổng hợp ở `docs/img/icons-items.png`.
  - `ui.itemIcon()` dùng ảnh nếu có, chữ cũ làm alt. Ánh màu độ hiếm bằng CSS drop-shadow.
