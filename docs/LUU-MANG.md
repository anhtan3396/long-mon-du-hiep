# Lưu mạng + Thiên Hạ Bảng (giai đoạn 4)

## Người chơi thấy gì
- Không cần đăng ký. Mở game là tự có tài khoản khách gắn với trình duyệt đó.
- Game vẫn lưu trên máy mỗi 20 giây như cũ. Mỗi 60 giây (và khi tắt tab hoặc chuyển app) thì đẩy bản mới nhất lên mạng.
  Mất mạng vẫn chơi bình thường.
- Nút ☁️ (phím L):
  - Xem trạng thái lưu và lưu ngay.
  - **Tạo mã chuyển máy**: 8 ký tự, dùng 1 lần, hết hạn sau 15 phút. Máy mới nhập mã thì nhận nhân vật,
    máy cũ chuyển sang trạng thái "đã chuyển đi" và không ghi đè nữa.
- Mở game mà bản trên máy và bản trên mạng đều có tiến độ mới (chơi trên 2 máy) thì game hỏi giữ bản nào.
  Đang chơi mà máy khác vừa lưu thì nút ☁️ hiện chấm đỏ, mở ra để chọn.
- ⚔️ → **Thiên Hạ Bảng**: xếp hạng người chơi thật, có 2 thẻ:
  - "Cấp & chuyển sinh": chuyển sinh trước, rồi đến cấp, rồi kinh nghiệm.
  - "Danh vọng".

## Chống gian lận
- Client không ghi thẳng vào bảng. Mọi thao tác đi qua hàm RPC (security definer), có RLS.
- Số liệu xếp hạng do server tự rút từ save.
- Server kiểm tra:
  - Giới hạn tuyệt đối: cấp ≤ 200, chuyển sinh ≤ 10, bạc, Huyền Thiết, đồ ≤ +15, ô túi/kho, độ hiếm, tổng điểm tiềm năng.
  - Tốc độ giữa 2 lần lưu: cấp, bạc, chuyển sinh phải đủ cấp.
- Vi phạm thì **vẫn lưu** (người chơi không mất tiến độ vì báo nhầm) nhưng bị **loại khỏi bảng xếp hạng**.
  Lý do ghi vào `lm_flags` để xem lại. Gỡ cờ bằng tay: `update lm_saves set flagged=false where user_id=...`.
- Giới hạn: 1 lần ghi / 10 giây / người, save ≤ 512KB.
- Chưa chặn được người sửa save từ từ, trong giới hạn. Muốn chặn hẳn phải chuyển logic rơi đồ lên server (sau này).

## Bật lên (anh Tân làm 1 lần, khoảng 10 phút)
1. Vào https://supabase.com, tạo project, region **Singapore**, gói Free.
2. **Authentication → Sign In / Providers**: bật **Allow anonymous sign-ins**.
   Nên bật thêm Captcha (Turnstile) để chống tạo tài khoản ảo hàng loạt.
3. **SQL Editor**: dán toàn bộ file `supabase/migrations/0001_cloud_save.sql`, rồi bấm Run.
4. **Project Settings → API**: lấy **Project URL** và khoá **anon public**.
   Khoá này công khai được, bảo mật dựa vào RLS. KHÔNG dùng khoá service_role.
5. Trên GitHub repo, vào **Settings → Secrets and variables → Actions → Variables**, thêm:
   - `SUPABASE_URL` = Project URL
   - `SUPABASE_ANON_KEY` = khoá anon
6. Chạy lại workflow Deploy (hoặc push bất kỳ). Trong game sẽ thấy nút ☁️.

Chưa làm các bước trên thì game chạy như cũ, chỉ lưu trên máy.

## Thử ở máy (không cần Supabase thật)
```bash
node supabase/test/cloud.test.mjs                # 37 bài thử SQL (Postgres nhúng)
node supabase/test/mock-server.mjs 54400 &       # máy chủ giả: Postgres + migration thật + Auth/PostgREST giả
npm run build && npx vite preview --port 4179 &
node tools/cloud-check.mjs http://localhost:4179/ http://localhost:54400   # 3 máy: chuyển mã, xung đột, xếp hạng
# chơi tay: http://localhost:4179/?cloud=http://localhost:54400
```
`node_modules` của `supabase/test` là symlink tới `projects/vibecodegame/supabase/test/node_modules`
(gồm embedded-postgres và pg).
