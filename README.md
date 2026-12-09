# Long Môn Du Hiệp

> Giang hồ treo máy. Game nhập vai kiếm hiệp 3D chơi trên trình duyệt, ưu tiên điện thoại.

Chơi thử: https://anhtan3396.github.io/long-mon-du-hiep/

## Nguồn gốc & bản quyền

Đây là bản Việt hóa và phát triển tiếp, **lấy cảm hứng từ và dựa trên** dự án
[**longmen-wulin (龍門武林)**](https://github.com/ywchen0711/longmen-wulin) của **ywchen0711**, phát hành theo giấy phép MIT.
README gốc được giữ tại [`README.original.md`](README.original.md).

- Code: MIT, xem [`LICENSE`](LICENSE) (giữ nguyên ghi công tác giả gốc).
- Mô hình nhân vật và hoạt ảnh: [Quaternius](https://quaternius.com), CC0.

## Chạy

```bash
npm install
npm run dev       # http://localhost:4175
npm run build     # ra dist/
npm run smoke     # build xong rồi chạy: tạo nhân vật, tự luyện công 60s, kiểm tra không lỗi và có lên XP/bạc
```

`npm run smoke` cần Google Chrome. Đổi đường dẫn bằng `CHROME_PATH=...`. Giả lập điện thoại bằng `SMOKE_MOBILE=1`.

Lộ trình phát triển: xem [`ROADMAP-VN.md`](ROADMAP-VN.md).
