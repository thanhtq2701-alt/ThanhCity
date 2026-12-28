# Lộ trình

Kế hoạch dài hạn của Thanh's City. Hiện trạng: bản 1.3.0, 6 sản phẩm gắn ở 5 trong 29 công trình (Cờ Chill, Science Lab, Combina, Quote Sim, Dual Face, The Oval).

Tài liệu liên quan: [ARCHITECTURE.md](ARCHITECTURE.md) (cách gắn sản phẩm), [FEATURES.md](FEATURES.md) (29 công trình).

---

## 1. Hướng chính

Thành phố được nhớ đến vì **những trang luyện tập chỉ ra đúng chỗ mình sai rồi cho luyện lại đúng chỗ đó**: cờ tướng, Toán, lập trình.

Nguyên tắc:

- Miễn phí cho người dùng, không quảng cáo.
- Mỗi sản phẩm là một trang riêng: không dùng chung đăng nhập, cơ sở dữ liệu hay theo dõi người dùng. Thành phố chỉ dẫn đường tới.
- Mỗi lúc chỉ làm **một sản phẩm mới**, có một nhóm nhỏ dùng thử thật rồi mới thêm tính năng.
- Không đặt số lượng sản phẩm. Mục tiêu cũ (20–30 sản phẩm tới 6/2027) đã bỏ ngày 12/12/2026 vì không vừa thời gian. Địa điểm chưa có sản phẩm cứ hiện "Chưa xây".
- Chỉ giữ dữ liệu của trẻ em khi cha mẹ đồng ý; không bán, không theo dõi, không dùng để huấn luyện.
- Không làm: tư vấn sức khoẻ, pháp lý, đầu tư; bản sao của app có sẵn mà không có dấu ấn riêng.
- Tạm chưa làm khi còn một mình: nơi người lạ đăng bài, đăng ảnh cần người duyệt; có tiền thật đi qua; ghép người lạ gặp nhau (áp dụng cho việc mới; phòng online đã có của Cờ Chill giữ nguyên).

## 2. Thứ tự làm

| Thứ tự | Việc chính | Xong khi |
|---|---|---|
| 1 | Cho 3–5 em đội cờ nhí dùng thử Cờ Chill; tự soạn câu hỏi cho Luyện đề | Có danh sách chỗ vướng |
| 2 | **Luyện đề đánh giá năng lực, tư duy**, bản đầu: một phần thi, bấm giờ, thống kê lỗi theo dạng | Thanh tự dùng được |
| 3 | Sửa theo góp ý; nếu rảnh thì làm Tìm lỗi trong lời giải | Không để việc dở |
| 4 | Lớp lập trình cho trẻ em, Ngân hàng bài Toán chuyên, Ký ức bàn cờ, từng cái một | Chọn lại thứ tự lúc đó |

## 3. Danh sách sản phẩm

- 290 đề xuất: 29 địa điểm, mỗi nơi 10, chấm mức muốn làm A–Z. Danh sách nằm trong file Excel Thanh giữ, **không đưa file đó vào repo** vì có thông tin cá nhân.
- Đã duyệt 10 mục (12/12/2026); 280 mục còn lại xem sau:
  - Đang chạy: Cờ Chill (A), Science Lab (B), Quote Sim (E). Combina (làm thêm 19/12/2026, ngoài 10 mục đã duyệt) cũng đang chạy, ở Trường học.
  - Sẽ làm: Luyện đề đánh giá năng lực, tư duy (A), Lớp lập trình cho trẻ em (B), Ngân hàng bài Toán chuyên (C), Tìm lỗi trong lời giải (C), Ký ức bàn cờ (D).
  - Chưa làm riêng: Sổ lỗi sai cá nhân (C), thử ý này bằng phần thống kê lỗi trong Luyện đề; Nhịp ôn thi bền vững (K), dùng lịch có sẵn là đủ.
- Sản phẩm nào chạy được thì thêm vào `products` của công trình trong `src/lots.js`.

Khu và chủ đề của 29 địa điểm:

| Khu | Địa điểm | Chủ đề |
|---|---|---|
| Học và luyện | Quảng trường | Gặp gỡ và rèn tư duy cùng nhau |
| Học và luyện | Trường học | Học có phản hồi: Toán, khoa học, lập trình |
| Học và luyện | Thư viện | Tự học có lộ trình và có nguồn |
| Học và luyện | Lâu đài trên đồi | Câu đố và trò chơi trí tuệ |
| Khám phá | Bảo tàng | Lịch sử, khoa học và nghệ thuật Việt |
| Khám phá | Đài ngắm cảnh | Bầu trời và Trái Đất qua Toán và số liệu |
| Khám phá | Vịnh đảo đá | Khoa học và địa lý biển đảo Việt Nam |
| Khám phá | Bãi biển | Đi chơi tiết kiệm, an toàn, có trách nhiệm |
| Khám phá | Nhà ga | Đi lại, bản đồ và thuật toán |
| Khám phá | Cánh đồng lúa | Nông nghiệp Việt Nam qua mô phỏng và số liệu |
| Khám phá | Cánh đồng điện gió | Năng lượng và khí hậu |
| Khám phá | Công viên và hồ | Thiên nhiên trong thành phố, khoa học công dân |
| Khám phá | Chùa | Tĩnh lặng, thời gian và di sản |
| Phong cách và sáng tạo | Trung tâm thương mại | Phong cách và tiêu dùng thông minh |
| Phong cách và sáng tạo | Đồi nho | Lớn lên từng mùa: thói quen, mục tiêu, tự đánh giá |
| Phong cách và sáng tạo | Đảo nghỉ dưỡng | Nghỉ ngơi và sáng tác |
| Cùng nhau | Tòa thị chính | Minh bạch và việc chung |
| Cùng nhau | Chợ trung tâm | Trao đổi, chia sẻ, ăn uống |
| Cùng nhau | Sân thể thao | Thi đấu công bằng và vận động |
| Cùng nhau | Công viên giải trí | Trò chơi nhóm và học qua chơi |
| Cùng nhau | Cầu tàu vui chơi | Trò chơi điện tử nhỏ cho mọi lứa tuổi |
| Cùng nhau | Làng quê | Gia đình, quê hương, người cao tuổi |
| Cùng nhau | Đình làng | Việc chung của cộng đồng và lễ hội |
| Cùng nhau | Làng chài | Kinh tế gia đình và nghề biển |
| Cùng nhau | Bệnh viện | Sức khỏe học sinh và gia đình, không chẩn đoán |
| Tương lai | Khu làm việc | Kỹ năng đi làm và làm việc có quy trình |
| Tương lai | Trường đại học | Du học, thi đại học, học sâu CS và Toán |
| Tương lai | Bến cảng và hải đăng | Cửa ngõ ra thế giới: ngôn ngữ, giao lưu, dẫn đường |
| Tương lai | Nhà máy | Sản xuất, tự động hóa và tối ưu |

## 4. Tính năng của chính thành phố

Mỗi mục lên kế hoạch riêng.

- **Gợi ý cho người mới:** đã làm (15/12/2026): công trình có sản phẩm mang biển ghi tên sản phẩm ngay từ toàn cảnh, thẻ công trình có câu nói sản phẩm là gì. Nếu người mới vẫn lạc thì làm thêm "số mở màn": một chuyến bay ngắn qua các sản phẩm.
- Trạng thái các sản phẩm: đèn xanh, đỏ trên từng công trình.
- Nhật ký thay đổi chung: mục tin mới trong bản tin.
- **Kho bản tin cũ:** đã làm (21/12/2026): số cũ nằm trong `news/archive/`, xem lại từ thẻ mở đầu và thẻ kết của bản tin, mỗi số có đường dẫn riêng.
- RSS cho bản tin tuần (dùng kho bản tin cũ).
- Nút góp ý chung.
- Chế độ nhìn toàn cảnh.
- Trang xếp hạng chung và sự kiện giải đấu game nhỏ, nếu sau này cần.

## 5. Bộ máy dùng chung (hoãn)

Những sản phẩm có chung cơ chế (tạo giải đấu, sổ thu chi minh bạch, bỏ phiếu, mô phỏng) có thể dùng chung một phần mã, nhưng vẫn là các trang riêng. Hoãn tới khi có sản phẩm thứ hai thật sự cần cùng một cơ chế.

## 6. Việc kỹ thuật để sau

- **Núi:** đã làm lại (09/12/2026): chân núi là dải đồi thoải, thung lũng sông rộng, rừng phủ sườn núi, hồ, đồi ngắm cảnh, trang trại có động vật, cửa hầm cho đường ray (chi tiết ở ARCHITECTURE.md).
- **Trang chưa mượt trên máy yếu:**
  1. Đã đo (05/12/2026, Intel Iris Xe, cửa sổ 1440×900): mức Thấp khoảng 18–23 hình mỗi giây, mức Vừa khoảng 16. Nguyên nhân chính là số lần vẽ mỗi khung hình (khoảng 890 lần, kể cả bóng đổ). Chi tiết trong [ARCHITECTURE.md](ARCHITECTURE.md), mục 6.
  2. Đã sửa (05/12/2026): ở chế độ "Tự động", card Intel (trừ Intel Arc) bắt đầu ở mức Thấp, không còn giật khoảng 15 giây đầu rồi mới tự hạ.
  3. Đã làm (06/12/2026): gộp các vật đứng yên trên toàn thành phố. Số lần vẽ mỗi khung hình ở mức Thấp từ 893 còn 459; mức Thấp lên khoảng 38–40 hình mỗi giây, mức Vừa gần như không đổi (khoảng 15).
  4. Tỉ lệ điểm ảnh (pixel ratio): mức Vừa đã giới hạn 1,5x, mức Thấp 1x; chỉ mức Cao còn 2x.
  5. Đã làm (07/12/2026): gộp bộ phận chuyển động cùng nhau (tua-bin điện gió, trò chơi…). Mức Thấp từ 459 còn 348 lần vẽ mỗi khung hình, thời gian JavaScript mỗi khung giảm khoảng một phần tư; trên Iris Xe hình mỗi giây gần như không đổi vì card nghẽn ở việc tô màu điểm ảnh (chi tiết ở ARCHITECTURE.md, mục 6).
  6. Đã làm (07/12/2026): mức Vừa khử răng cưa bằng SMAA thay cho MSAA 4 lớp trên bộ đệm half-float. Trên Iris Xe mức Vừa từ 27,5 lên 37,2 hình mỗi giây ở màn hình 100%, từ 14,4 lên 20,7 ở màn hình 150%; hình gần như không đổi.
  7. Đã làm (07/12/2026): ở chế độ Tự động, mức Thấp mà vẫn chậm thì tự giảm độ phân giải 3D (85%, rồi 75%), nhanh lại thì nâng dần. Đo cho thấy ở mức Thấp card nghẽn ở số điểm ảnh, không có phần nào áp đảo: đổi chất liệu mặt đất hay tắt bóng chỉ được khoảng 6%, bỏ ánh sáng môi trường (PMREM) được khoảng 11% nhưng làm cả cảnh xám xỉn nên không làm.

  Thay đổi về hiệu năng: đề xuất trước, chờ Thanh duyệt rồi mới sửa. Chất lượng hình đi trước tốc độ: ngày 28/12/2026 Thanh bỏ ba cách tăng tốc làm đổi hình (vẽ sẵn hoa văn ruộng lúa thành ảnh, phản chiếu mặt đất đơn giản hơn, tính bóng đổ hai khung một lần ở mức Thấp).
