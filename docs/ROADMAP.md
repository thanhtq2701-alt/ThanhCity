# Lộ trình

Kế hoạch dài hạn của Thanh's City. Hiện trạng: bản 1.3.0, 5 trong 29 công trình đã gắn sản phẩm (CoChill, Khoa học 12, Quote Sim, Dual Face, The Oval).

Tài liệu liên quan: [ARCHITECTURE.md](ARCHITECTURE.md) (cách gắn sản phẩm), [FEATURES.md](FEATURES.md) (29 công trình).

---

## 1. Mỗi công trình chứa 9–10 sản phẩm

- Hiện mỗi công trình chỉ gắn được **một** sản phẩm (trường `product` trong `src/lots.js`). Sau này mỗi công trình sẽ chứa **9–10 sản phẩm**.
- Danh sách đề xuất **290 sản phẩm** đang nằm trong một Sheet trên claude.ai. Thanh đang chấm hai cột:
  - **Mức muốn làm:** A tới Z.
  - **Cỡ:** Lớn / Vừa / Nhỏ.
- Khi Thanh duyệt xong danh sách:
  1. Xuất Sheet thành file CSV, đưa vào repo.
  2. Sửa thẻ công trình để chứa được nhiều sản phẩm (hiện thẻ chỉ có một nút "Mở …").

## 2. Bộ máy dùng chung

Những sản phẩm có chung cơ chế thì làm thành **một bộ máy dùng chung**, rồi đặt vào nhiều công trình, thay vì viết lại cho từng sản phẩm. Các cơ chế đã thấy:

- tạo giải đấu
- sổ thu chi minh bạch
- bỏ phiếu
- mô phỏng

## 3. Mục tiêu tới tháng 6/2027

- Khoảng **20–30 sản phẩm** đã gắn vào thành phố.
- Trong đó **2–3 sản phẩm lớn có người dùng thật**, CoChill là sản phẩm đầu tiên.
- Các chỗ còn lại hiện "chưa xây". Giao diện hiện đang ghi "Trống" cho công trình chưa có sản phẩm.

## 4. Việc kỹ thuật để sau

- **Núi còn thô**, sửa sau.
- **Nếu trang giật trên máy yếu:**
  1. Đo hiệu năng thật: fps và `renderer.info` ở cả ba mức chất lượng (`?q=high`, `?q=medium`, `?q=low`).
  2. Tự hạ chất lượng khi máy chậm. Trang đã có sẵn cơ chế này ở chế độ "Tự động" (đo fps rồi hạ mức), cần xem lại nó có đủ không.
  3. Giới hạn tỉ lệ điểm ảnh (pixel ratio) tối đa 1.5.

  Đề xuất trước, chờ Thanh duyệt rồi mới sửa.
