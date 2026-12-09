# Lộ trình

Kế hoạch dài hạn của Thanh's City. Hiện trạng: bản 1.3.0, 5 trong 29 công trình đã gắn sản phẩm (Cờ Chill, Khoa học 12, Quote Sim, Dual Face, The Oval).

Tài liệu liên quan: [ARCHITECTURE.md](ARCHITECTURE.md) (cách gắn sản phẩm), [FEATURES.md](FEATURES.md) (29 công trình).

---

## 1. Mỗi công trình chứa 9–10 sản phẩm

- Mỗi công trình sẽ chứa **9–10 sản phẩm**. Từ 09/12/2026 phần mã đã sẵn sàng: mỗi công trình có danh sách `products` trong `src/lots.js`, thẻ công trình hiện nhiều sản phẩm.
- Danh sách đề xuất **290 sản phẩm** đang nằm trong một Sheet trên claude.ai. Thanh đang chấm hai cột:
  - **Mức muốn làm:** A tới Z.
  - **Cỡ:** Lớn / Vừa / Nhỏ.
- Khi Thanh duyệt xong danh sách:
  1. Xuất Sheet thành file CSV, đưa vào repo.
  2. Đã làm trước (09/12/2026): thẻ công trình chứa được nhiều sản phẩm. Khi có CSV, chỉ cần thêm sản phẩm vào `products`.

## 2. Bộ máy dùng chung

Những sản phẩm có chung cơ chế thì làm thành **một bộ máy dùng chung**, rồi đặt vào nhiều công trình, thay vì viết lại cho từng sản phẩm. Các cơ chế đã thấy:

- tạo giải đấu
- sổ thu chi minh bạch
- bỏ phiếu
- mô phỏng

## 3. Mục tiêu tới tháng 6/2027

- Khoảng **20–30 sản phẩm** đã gắn vào thành phố.
- Trong đó **2–3 sản phẩm lớn có người dùng thật**, Cờ Chill là sản phẩm đầu tiên.
- Các chỗ còn lại hiện "Chưa xây" (giao diện đã ghi như vậy cho công trình chưa có sản phẩm).

## 4. Việc kỹ thuật để sau

- **Núi:** đã làm lại (09/12/2026): chân núi là dải đồi thoải, thung lũng sông rộng, rừng phủ sườn núi, hồ, đồi ngắm cảnh, trang trại có động vật, cửa hầm cho đường ray (chi tiết ở ARCHITECTURE.md).
- **Trang chưa mượt trên máy yếu:**
  1. Đã đo (05/12/2026, Intel Iris Xe, cửa sổ 1440×900): mức Thấp khoảng 18–23 hình mỗi giây, mức Vừa khoảng 16. Nguyên nhân chính là số lần vẽ mỗi khung hình (khoảng 890 lần, kể cả bóng đổ). Chi tiết trong [ARCHITECTURE.md](ARCHITECTURE.md), mục 6.
  2. Đã sửa (05/12/2026): ở chế độ "Tự động", card Intel (trừ Intel Arc) bắt đầu ở mức Thấp, không còn giật khoảng 15 giây đầu rồi mới tự hạ.
  3. Đã làm (06/12/2026): gộp các vật đứng yên trên toàn thành phố. Số lần vẽ mỗi khung hình ở mức Thấp từ 893 còn 459; mức Thấp lên khoảng 38–40 hình mỗi giây, mức Vừa gần như không đổi (khoảng 15).
  4. Tỉ lệ điểm ảnh (pixel ratio): mức Vừa đã giới hạn 1,5x, mức Thấp 1x; chỉ mức Cao còn 2x.
  5. Đã làm (07/12/2026): gộp bộ phận chuyển động cùng nhau (tua-bin điện gió, trò chơi…). Mức Thấp từ 459 còn 348 lần vẽ mỗi khung hình, thời gian JavaScript mỗi khung giảm khoảng một phần tư; trên Iris Xe hình mỗi giây gần như không đổi vì card nghẽn ở việc tô màu điểm ảnh (chi tiết ở ARCHITECTURE.md, mục 6).
  6. Đã làm (07/12/2026): mức Vừa khử răng cưa bằng SMAA thay cho MSAA 4 lớp trên bộ đệm half-float. Trên Iris Xe mức Vừa từ 27,5 lên 37,2 hình mỗi giây ở màn hình 100%, từ 14,4 lên 20,7 ở màn hình 150%; hình gần như không đổi.
  7. Đã làm (07/12/2026): ở chế độ Tự động, mức Thấp mà vẫn chậm thì tự giảm độ phân giải 3D (85%, rồi 75%), nhanh lại thì nâng dần. Đo cho thấy ở mức Thấp card nghẽn ở số điểm ảnh, không có phần nào áp đảo: đổi chất liệu mặt đất hay tắt bóng chỉ được khoảng 6%, bỏ ánh sáng môi trường (PMREM) được khoảng 11% nhưng làm cả cảnh xám xỉn nên không làm.

  Thay đổi về hiệu năng: đề xuất trước, chờ Thanh duyệt rồi mới sửa.
