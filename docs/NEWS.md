# Bản tin tuần

Bản tin đọc từ file `news/today.json`. Lệnh build kiểm tra file này trước khi đóng gói; sai thì không ra được bản build.

Tài liệu liên quan: [FEATURES.md](FEATURES.md#4-hai-mươi-chín-công-trình) (danh sách mã công trình dùng cho `place`), [DEPLOY.md](DEPLOY.md) (đưa lên mạng).

---

## 1. Bản tin chạy thế nào

Bấm **Phát bản tin** (hoặc phím B). Camera đi lần lượt:

1. Mở đầu: ngày của bản tin.
2. Thời tiết ở nơi đang xem, kèm dự báo 4 ngày (chỉ khi có số liệu thật).
3. Từng tin trong `news/today.json`. Tin nào có ghi công trình thì camera bay tới công trình đó.
4. Kết.

**Xem lại số cũ:** thẻ mở đầu và thẻ kết có hàng **Xem số khác** (hiện 4 số mới nhất, còn lại trong nút "+N số"). Số cũ không có phần thời tiết, vì số liệu trên trang là của hôm nay. Mỗi số có đường dẫn riêng dạng `#ban-tin-2026-12-20`, mở ra là phát luôn; link của số tuần này vẫn dùng được khi nó đã thành số cũ. Chưa có số cũ thì không có hàng này.

**Bay qua tất cả:** nút trong danh sách **Các điểm** (hoặc phím T) cho camera đi qua cả 29 công trình, mỗi chỗ dừng khoảng 6,5 giây.

## 2. Định dạng `news/today.json`

```json
{
  "date": "2026-11-30",
  "sample": false,
  "items": [
    { "title": "Viết xong phần mở bài", "detail": "Một hai câu kể rõ hơn.", "place": "truong-hoc", "tag": "Học tập" }
  ]
}
```

- `date`: ngày đăng bản tin (Chủ nhật), dạng `YYYY-MM-DD`. Bản tin được coi là mới trong 7 ngày kể từ ngày này (tới hết thứ Bảy, giờ Việt Nam); ngoài khoảng đó, thẻ mở đầu ghi rõ "Chưa có bản tin mới. Đây là bản tin gần nhất".
- `sample`: `true` thì mỗi thẻ ghi chú "Nội dung mẫu". Tin thật thì để `false` (từ bản tin ngày 20/12/2026).
- `items`: tối đa 12 tin. Mỗi tin có `title` (bắt buộc, tối đa 90 ký tự), `detail` (tối đa 240), `place` (mã công trình ở [danh sách công trình](FEATURES.md#4-hai-mươi-chín-công-trình), không bắt buộc), `tag` (nhãn ngắn, tối đa 24).

## 3. Quy tắc kiểm tra khi build

Lệnh build kiểm tra file này rất kỹ: sai ngày, gõ nhầm tên trường, mã công trình không có, chữ quá dài thì build dừng lại và báo đúng tin số mấy sai ở đâu. Nhờ vậy bản lỗi không lên được Render.

Chi tiết các quy tắc (theo hàm `loadNews` trong `tools/build.mjs`):

| Phần | Quy tắc |
|---|---|
| Cả file | Phải có, phải là JSON hợp lệ, phải là một đối tượng `{ ... }` (không phải danh sách) |
| Tên trường ở ngoài cùng | Chỉ được dùng `date`, `sample`, `items` |
| `date` | Bắt buộc, dạng `YYYY-MM-DD`, và phải là ngày có thật (ví dụ `2026-02-30` bị từ chối) |
| `sample` | Không bắt buộc; nếu có thì chỉ được là `true` hoặc `false` |
| `items` | Bắt buộc, là một danh sách, tối đa 12 tin |
| Mỗi tin | Phải là một đối tượng; chỉ được dùng `title`, `detail`, `place`, `tag` |
| `title` | Bắt buộc, là chữ, không được để trống, tối đa 90 ký tự |
| `detail` | Không bắt buộc; là chữ, tối đa 240 ký tự |
| `tag` | Không bắt buộc; là chữ, tối đa 24 ký tự |
| `place` | Không bắt buộc; phải là một mã công trình có trong `src/lots.js`. Sai mã thì thông báo lỗi liệt kê luôn các mã hợp lệ |

Số cũ trong `news/archive/` chịu đúng các quy tắc trên (hàm `loadArchive`), thêm bốn điều: tên file dạng `YYYY-MM-DD.json`, tên khớp với `date` bên trong, không phải bản mẫu, và ngày phải trước `news/today.json`. Nếu đổi mã một công trình thì phải sửa cả các số cũ nhắc tới nó.

Khi qua kiểm tra, khoảng trắng thừa ở đầu và cuối `title`, `detail`, `tag` được cắt bỏ, rồi kết quả được ghi vào `src/news.gen.js` (file tự sinh, không sửa tay).

## 4. Cập nhật mỗi tuần

Bản tin đăng vào Chủ nhật: kể chuyện trong tuần vừa qua và dự báo cho tuần sau. Tên file vẫn là `news/today.json`.

**Trước khi viết số mới, cất số cũ:** chép nguyên `news/today.json` sang `news/archive/`, đặt tên theo ngày của số đó, ví dụ `news/archive/2026-12-20.json`. Bỏ bước này thì số cũ mất khỏi trang, chỉ còn trong lịch sử git; build không tự biết để nhắc.

Sau đó sửa `news/today.json`, đổi `date` thành ngày Chủ nhật đó, chạy `npm run build` để thử trên máy, rồi đưa lên bằng pull request như mọi thay đổi khác (xem [DEPLOY.md](DEPLOY.md)). Merge xong, Render tự build lại.

Nội dung bản tin là việc Thanh thật sự đã làm, do Thanh tự viết.
