# Nhật ký thay đổi

Ghi theo dạng [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Số phiên bản theo `version` trong `package.json`.

## [Chưa phát hành]

### Thêm

- Tiêu đề và mô tả tiếng Anh ở `?lang=en`, và trang chia sẻ `/en/` (`dist/en/index.html`): gửi link này lên Facebook, LinkedIn thì hiện bản xem trước tiếng Anh, bấm vào thì tới bản tiếng Anh. Trước đây link tiếng Anh hiện bản xem trước tiếng Việt. Chữ ở `META` trong `src/en.js`; mô tả quá 160 ký tự hoặc thiếu tên sản phẩm thì build báo lỗi. `tests/test_full.py`: 1 bài kiểm (E13). Tổng 196 bài.
- **Bản tiếng Anh** (`?lang=en`, nút "English" ở góc trái, trên màn chờ và trên màn hình không có WebGL): mọi chữ giao diện, sáu sản phẩm kèm câu giới thiệu và link tiếng Anh, lời giới thiệu nói rõ phần AI làm. Chỉ công trình đã có sản phẩm bấm được, không có bản tin. Tiếng Việt vẫn là mặc định. Chữ tiếng Anh ở `src/en.js`; mỗi sản phẩm trong `src/lots.js` có thêm `en: { url, about }`, thiếu thì build báo lỗi.
- Màn hình không có WebGL: danh sách sản phẩm đứng đầu trang, phím Tab đi thẳng vào danh sách (trước đây qua 15 nút đang bị che). Chọn sản phẩm bằng bàn phím trên màn chờ hoặc trong Các điểm thì con trỏ tới thẳng nút "Mở …".
- `tests/test_full.py`: phần E, 11 bài kiểm bản tiếng Anh (chữ tiếng Việt còn sót, link, hai lần bấm, nút đè nhau ở 9 cỡ màn hình), và 1 bài kiểm danh sách khi không có WebGL. Tổng 180 bài.
- `tests/test_full.py`: 2 bài kiểm bản tiếng Anh (thẻ, danh sách và bảng About nêu đủ tên sản phẩm kèm câu giới thiệu; lời nhắc khi vào lúc ban đêm). Tổng 185 bài.
- **Kho bản tin cũ:** các số trước nằm trong `news/archive/YYYY-MM-DD.json` thay vì bị số mới ghi đè. Thẻ mở đầu và thẻ kết của bản tin có hàng "Xem số khác"; số cũ phát như số mới, chỉ bỏ phần thời tiết. Mỗi số có đường dẫn riêng (`#ban-tin-2026-12-20`), mở ra là phát luôn. Build kiểm số cũ bằng cùng quy tắc với số mới, thêm tên file, ngày và bản mẫu. Hiện chưa có số cũ nào nên hàng này chưa hiện.
- `tests/test_full.py`: phần K, 9 bài kiểm kho bản tin cũ. Tổng 167 bài.
- `tests/test_full.py`: 1 bài kiểm các nút không đè nhau lúc đang phát bản tin trên màn hình rộng 360–700 px. Tổng 168 bài.
- Gắn **Combina** (toán tổ hợp chơi được, https://combina-m17o.onrender.com/) vào Trường học, cạnh Science Lab. Trường học là công trình đầu tiên có hai sản phẩm, nên biển của nó là tập thẻ. Thành phố có 6 sản phẩm ở 5 công trình; mô tả trang nhắc thêm Combina; README, `docs/ROADMAP.md`, `docs/ARCHITECTURE.md` cập nhật theo. Các bài test tập thẻ tìm đúng biển Quảng trường (giờ trên trang có hai tập thẻ).
- **Tập thẻ** cho công trình có từ hai sản phẩm, thay cho chữ "+N" trên biển: biển ghi tên sản phẩm đầu, phía sau lộ mép thẻ; rê chuột vào (điện thoại: chạm lần đầu) thì xoè thành cột thẻ, mỗi thẻ một sản phẩm kèm câu giới thiệu, bấm là mở sản phẩm ở thẻ mới. Cột tự chọn chỗ (trên, dưới, phải, trái biển) để không bị khung giao diện che. Phát bản tin hay bay qua tất cả tới công trình đó thì tập thẻ tự xoè như dải tên trên truyền hình. Các bài test dùng sản phẩm mẫu gắn tạm ở Quảng trường; Trường học là tập thẻ thật đầu tiên (dòng trên).
- `tests/test_full.py`: 5 bài kiểm tập thẻ (đứng yên; rê chuột xoè đủ thẻ, đúng link, không bị che; rời chuột thì gập; phát bản tin tự xoè; điện thoại chạm hai lần). Tổng 158 bài.

- **Biển tên sản phẩm:** công trình có sản phẩm mang biển màu ghi tên sản phẩm, hiện ngay từ toàn cảnh, để người mới biết chỗ nào bấm vào là dùng được (trước đây từ toàn cảnh mọi nhãn chỉ còn biểu tượng như nhau). Hai biển chạm nhau thì một biển nhích lên; công trình có sản phẩm nằm ngoài mép màn hình thì biển dạt vào mép kèm mũi tên; nhãn ở xa của các công trình khác nhỏ và nhạt hơn. Dòng hướng dẫn lúc vào thành phố nhắc "Bấm vào biển tên để dùng thử".
- Câu giới thiệu sản phẩm: trường `about` (tùy chọn, tối đa 60 ký tự) cho mỗi sản phẩm trong `src/lots.js`, hiện cạnh nút "Mở …" trên thẻ công trình; build báo lỗi nếu câu sai dạng. Đã viết cho cả 5 sản phẩm.
- `tests/test_full.py`: 4 bài kiểm biển tên sản phẩm (toàn cảnh máy tính và điện thoại: đủ biển, hiện tên, không đè nhau, nằm trong màn hình; câu giới thiệu trên thẻ; chọn công trình thì không biển nào dạt vào mép, tắt nhãn thì biển ẩn). Tổng 151 bài.
- `tests/test_full.py`: 1 bài kiểm HTML gốc (số công trình, số sản phẩm khớp trang đang chạy; mô tả nhắc đủ sản phẩm). Tổng 152 bài.
- `tests/test_full.py`: 1 bài kiểm biển tên khi camera xoay chậm (tối đa 5 lần đổi độ cao, không nằm dưới khung giao diện). Tổng 153 bài.
- **Thẻ cư dân:** nút cạnh "Giới thiệu" (từ 720 px trở xuống thì ở cột nút bên phải) mở thẻ ghi các công trình người xem đã tự mở: 29 ô dấu theo màu nhóm, mỗi ô ghi ngày và số lượt, bấm một ô để bay tới. Lần đầu ghé một công trình có thông báo "Đã đóng dấu … vào thẻ cư dân (3/29)"; công trình đã ghé có dấu tích trong "Các điểm"; màn chờ chào lại người đã ghé ("Chào mừng trở lại · bạn đã ghé 3/29 công trình"). Mỗi lần mở trang mỗi công trình tính một lượt; "Phát bản tin" và "Bay qua tất cả" không tính. Chỉ lưu trong trình duyệt của người xem (`localStorage`, khoá `tc.visits`), không gửi đi đâu; nút "Xoá lịch sử ghé thăm" (bấm hai lần) xoá hết.
- Làm lại núi và chân núi: núi mọc lên dần sau một dải đồi nhấp nhô (trước đây dựng đứng như vách hộp), thung lũng sông rộng và thoải, dãy đông, tây và mũi đất thoai thoải; màu theo độ cao và độ dốc, xa thì ngả lam. Rừng phủ sườn núi thành từng đám (khoảng 2.300 cây gần có thân, đổ bóng, đung đưa; khoảng 17.000 cây xa rẻ). Thêm hồ trong thung lũng sông phía bắc (cầu gỗ, thuyền, lau sậy), đồi ngắm cảnh (chòi gỗ, ghế, cây cổ thụ), trang trại (chuồng, tháp thóc, nhà, đống rơm, rào gỗ, ao vịt) có 52 con vật tự đi lại (bò vàng, bò sữa, trâu, ngựa, cừu, dê, lợn, gà, vịt), cửa hầm cho đường ray phía đông. Camera đi tới được các chỗ này; bản đồ nhỏ giữ nguyên. Mức Thấp vẽ bớt rừng (gần 60%, không đổ bóng; xa 50%).
- Màn chờ "Sắp lên sóng" thay cho màn hình tải: hiện ngay khi mở trang, kiểu màn chờ phát sóng truyền hình, giới thiệu người dẫn chương trình (tên, dòng phụ, lời giới thiệu từ `src/about.js`) và các sản phẩm đang chạy. Dựng xong thì nút "LÊN SÓNG" sáng lên (nhấn Enter cũng được); bấm một sản phẩm thì bay thẳng tới công trình đó. Đường dẫn thẳng tới công trình (`#id`) và `?nointro` bỏ qua màn chờ.
- Một công trình chứa được nhiều sản phẩm: trường `products` (danh sách `{ name, url }`) trong `src/lots.js` thay cho `product`. Thẻ công trình hiện tối đa 3 nút "Mở …", còn lại gói trong nút "+N sản phẩm" mở rộng ngay trong thẻ; danh sách Các điểm ghi "N sản phẩm" khi có từ hai trở lên; bảng Giới thiệu liệt kê mọi sản phẩm. Lệnh build báo lỗi nếu còn trường `product` kiểu cũ. 5 sản phẩm hiện có giữ nguyên tên và link.
- `docs/ROADMAP.md`: lộ trình dài hạn (9–10 sản phẩm mỗi công trình, danh sách 290 sản phẩm đang chấm, bộ máy dùng chung, mục tiêu tới 6/2027, việc kỹ thuật để sau).
- `CLAUDE.md`: mục "Việc đang dở".
- Nút **Giới thiệu** cạnh "Các điểm" và "Phát bản tin": bảng giới thiệu về Thanh, cách liên hệ (email, GitHub, Facebook, Instagram) và các sản phẩm đang chạy (tự lấy từ trường `product` trong `src/lots.js`, bấm để mở ở tab mới). Nội dung sửa trong file mới `src/about.js`. Email lưu hai mảnh, chỉ ghép lúc trang chạy. Màn hình không có WebGL cũng hiện phần này. Dưới 900 px nút chỉ còn biểu tượng.
- `tests/test_full.py`: 7 bài kiểm bảng Giới thiệu (mở, đóng, liên kết an toàn, không lộ nguyên địa chỉ email trong file, điện thoại, không WebGL); kiểm tra đè khung tính cả nút mới. Tổng 106 bài.
- Biểu tượng tab: logo góc trái, build nhúng thẳng vào trang dạng SVG (trước đây trang không có biểu tượng, `/favicon.ico` báo 404).
- Ảnh xem trước khi chia sẻ link (Facebook, Zalo, X): thẻ `og:` và `twitter:card` trong `src/index.template.html`; build chép `docs/images/hero.jpg` thành `dist/preview.jpg`. Thay ảnh khác cỡ thì sửa cả `og:image:width`, `og:image:height`.
- `tests/test_full.py`: 2 bài kiểm biểu tượng tab và thẻ chia sẻ (ảnh có thật, đúng kích thước khai báo). Tổng 108 bài.
- `tests/test_full.py`: 2 bài kiểm góc toàn cảnh trên điện thoại (lúc mở trang và khi bấm Về toàn cảnh). Tổng 110 bài.
- `tests/test_full.py`: 2 bài kiểm bấm chọn khi hộp bấm chồng nhau (rê chuột vào giữa Thư viện; chọn ở giữa từng công trình từ góc máy của nó, đủ 29). Tổng 112 bài.
- `tests/test_full.py`: 1 bài kiểm góc máy từng công trình trên điện thoại (nằm lọt phía trên thẻ thông tin). Tổng 113 bài.
- `tests/test_full.py`: 1 bài đếm số lần vẽ mỗi khung (mức Thấp, 1280×800, toàn cảnh, mô phỏng 15:30 nắng, ngưỡng 360) để biết khi việc gộp khối bị hỏng. Tổng 114 bài.
- `tests/test_full.py`: 1 bài kiểm mức Vừa khử răng cưa bằng SMAA, không dùng MSAA. Tổng 115 bài.
- `tests/test_full.py`: 2 bài kiểm tự giảm độ phân giải ở mức Thấp khi máy chậm (giả lập khung hình chậm) và trở lại 100% khi tự chọn mức. Tổng 117 bài.
- `tests/test_full.py`: 3 bài kiểm bản tin tuần (còn mới, đã cũ, nhãn tin không có tag). Tổng 120 bài.
- `tests/test_full.py`: 1 bài kiểm tải ở mức Vừa không biên dịch shader hai lần (tối đa 60 chương trình). Tổng 121 bài.
- `tests/test_full.py`: 2 bài kiểm công trình nhiều sản phẩm (thẻ 3 nút và "+N", mở rộng, thu gọn, danh sách; trên điện thoại không đè khung). Tổng 123 bài.
- `tests/test_full.py`: 5 bài kiểm màn chờ "Sắp lên sóng" (nút sáng khi dựng xong, Enter vào thành phố, bấm sản phẩm bay tới công trình, đường dẫn thẳng bỏ qua, điện thoại gọn và chạm được). Tổng 128 bài.
- `tests/test_full.py`: 3 bài kiểm con trỏ bàn phím khi mở bảng (Cài đặt, thời tiết, Các điểm). Tổng 131 bài.
- `tests/test_full.py`: 3 bài kiểm cảnh chân núi (camera tới được hồ, đồi, trang trại; rừng bớt ở mức Thấp; động vật tự đi lại); A8b kiểm vùng của bản đồ nhỏ; D13 nâng ngưỡng lên 400 lần vẽ (thêm rừng, hồ, động vật). Tổng 134 bài.
- `tests/test_full.py`: 10 bài kiểm thẻ cư dân (đóng dấu, chọn lại không cộng lượt, bản tin không tính, bấm ô bay tới, mở lại trang, xoá, trình duyệt chặn lưu, điện thoại); kiểm tra đè khung tính cả hai nút mới. Tổng 144 bài.
- `tests/test_full.py`: 3 bài kiểm bấm trên màn chờ khi thành phố còn đang dựng (một sản phẩm, LÊN SÓNG, mở bằng đường dẫn thẳng `#mã`); bài kiểm giữ thành phố ở bước dựng đầu tiên để chắc chắn bấm lúc còn đang dựng. Tổng 147 bài.

### Thay đổi

- README (hai ngôn ngữ) nói rõ hơn ai làm gì: Claude Code viết phần lớn mã, bài kiểm thử, tài liệu; Thanh chọn phong cách, chủ đề, nền, bố cục, hình minh họa, lộ trình và quyết định thay đổi nào được đưa vào. Mục "Worth a look" viết lại. `docs/ROADMAP.md` ghi quy tắc chất lượng hình đi trước tốc độ.
- Máy yếu đỡ bị đứng ở cuối lúc mở trang: giữa các việc vẽ nhãn, bản đồ nhỏ, bầu trời và biên dịch shader có nhịp nghỉ cho trình duyệt nhận cú bấm. Đo ngày 28/12/2026 với CPU giả lập chậm 4 lần: đoạn dài nhất trước khung hình đầu ngắn đi khoảng 38% (trung vị chín cặp đo, từ 19% tới 72%); khung hình đầu không đổi, hình ảnh giống hệt. `tests/test_full.py`: 1 bài kiểm (D47), tổng 201 bài.
- **Tự động biết nâng mức hình:** máy chạy dư sức (trên 55 hình mỗi giây ba lần đo liền) thì tự lên mức cao hơn, tới Cao; điện thoại, máy tính bảng tới Vừa. Trước đây chế độ Tự động chỉ biết hạ, nên iPhone, iPad mới hay máy cảm ứng có card rời ở mãi mức Thấp. Lên mức mới mà không giữ được 45 hình mỗi giây thì trở về và thôi thử. Máy đang ở mức Cao không đổi gì. Ghi chú trong Cài đặt đổi thành "Tự nâng, hạ theo sức máy". 3 bài kiểm (A26e, A26f, A26g), tổng 199 bài.
- Bản tiếng Anh nói về sản phẩm thay vì toà nhà: thẻ ghi tên sản phẩm và câu giới thiệu (tên toà nhà là dòng nhỏ phía trên), danh sách Projects mỗi sản phẩm một dòng kèm câu giới thiệu, bảng About cũng vậy. Màn chờ ghi "Student portfolio" thay vì "On air soon". Nhiệt độ ghi °C. Vào thành phố lúc ở Hà Nội đang là đêm thì có lời nhắc kéo thanh thời gian để xem ban ngày. Trên điện thoại nút About có chữ. Viết lại câu giới thiệu tiếng Anh của Quote Sim và Dual Face. Bản tiếng Việt không đổi.
- Máy yếu đỡ bị đứng lúc mở trang: thành phố được dựng thành từng đoạn ngắn, xen kẽ cho trình duyệt vẽ màn chờ và nhận cú bấm. Đo ngày 26/12/2026 với CPU giả lập chậm 4 lần: lần đứng dài nhất từ 2,5–3,7 giây còn 1,0–1,5 giây, số lần đứng quá 1 giây từ 4–5 còn 1; cảnh dựng xong giống hệt. Ở tốc độ thường trang mở chậm hơn khoảng 0,1–0,2 giây. `tests/test_full.py`: 1 bài kiểm (D46). Tổng 195 bài.
- Thông báo không lấy được thời tiết không còn nhắc tới bản xem trước trên claude.ai.
- Màn chờ để yên thì trang nghỉ: thành phố bị che kín nên không vẽ nữa cho tới khi người xem bấm vào, chấm đỏ và nút LÊN SÓNG đứng yên sau khoảng 11 giây. Đo ngày 26/12/2026 (Chromium, 1366×768, mức Thấp): tiến trình trang từ 58% xuống 0%, tiến trình đồ hoạ từ 71% xuống 0% một nhân máy tính. Việc tự giảm chất lượng trên máy chậm giờ bắt đầu đo khi đã vào thành phố. `tests/test_full.py`: 1 bài kiểm (D42). Tổng 193 bài.
- Màn chờ trên điện thoại hiện câu đầu của lời giới thiệu (Thanh lên ý tưởng và chỉ đạo, công cụ AI viết phần lớn mã); trước đây ẩn cả đoạn nên người mở bằng điện thoại không thấy câu này.
- `README.md` viết lại: link và ảnh bản tiếng Anh, ba bước dùng thử, phần nào AI làm và phần nào Thanh làm, điều chưa ai kiểm tra, kết quả kiểm thử, giới hạn. Bỏ các câu nói quá (như "mọi công trình là một sản phẩm"). Thêm ảnh `docs/images/interface-en.jpg`.
- Lời giới thiệu (`src/about.js`): nói rõ công cụ AI viết phần lớn mã và The Oval bắt đầu từ một nhóm hackathon 5 người (trước đây ghi "Mình tự làm các sản phẩm web").
- Điện thoại rộng tới 400 px: lúc phát bản tin, nút ghi "Đang phát" thay vì "Đang phát bản tin". Trước đây chữ dài đẩy nút Giới thiệu xuống dưới cột nút bên phải ở màn hình 360 và 375 px.
- Ảnh xem trước khi chia sẻ link, cũng là ảnh đầu README (`docs/images/hero.jpg`): chụp lại với núi mới và biển tên sản phẩm. Ảnh cũ chụp ngày 01/12/2026.
- `docs/ROADMAP.md`: dữ liệu của trẻ em chỉ giữ khi cha mẹ đồng ý (trước đây ghi không thu); quy tắc chưa ghép người lạ chỉ áp dụng cho việc mới. Tài liệu không còn ghi bản tin là bản mẫu, vì bản tin thật đầu tiên đã đăng ngày 20/12/2026.
- Biển tên sản phẩm không còn nhảy lên xuống khi xoay camera. Biển đã được nâng chỉ hạ khi chỗ thấp hơn trống hẳn (cách biển khác 16 px), biển đang ở thấp giữ nguyên chỗ, và nâng hạ trượt trong 0,25 giây thay vì bật cái một. Biển không còn nằm dưới khung tên thành phố, hàng nút, đồng hồ, bản đồ nhỏ, thanh thời gian (trước đây biển The Oval có lúc nằm dưới nút "Phát bản tin"): chạm vào thì mờ đi. Xoay chậm khoảng 80 độ ở khung 1222×619: biển đổi độ cao 3 lần thay vì 6, nằm dưới khung giao diện 0 lần thay vì 161.
- HTML gốc (phần Google và ảnh xem trước trên Zalo, Messenger đọc trước khi JavaScript chạy) ghi đúng "29 công trình · 5 sản phẩm"; trước đây ghi "18 công trình · 0 sản phẩm". Số này giờ do build điền từ `src/lots.js`. Mô tả trang mới: "mỗi công trình là cửa vào một sản phẩm. Đang mở: …". Build báo lỗi nếu mô tả quá 160 ký tự hoặc thiếu tên một sản phẩm, nên thêm sản phẩm thì phải sửa cả câu này (`src/index.template.html`).
- Sản phẩm ở Trường học đổi tên từ "Khoa học 12" thành "Science Lab" (`src/lots.js`, README, `docs/ROADMAP.md`); đường dẫn và mã công trình giữ nguyên.
- `docs/ROADMAP.md`, `CLAUDE.md`: lộ trình theo danh sách sản phẩm v2 (12/12/2026): hướng chính là các trang luyện tập chỉ ra chỗ sai, thứ tự làm, 10 mục đã duyệt, khu và chủ đề của 29 địa điểm, tính năng của chính thành phố. Bỏ mục tiêu 20–30 sản phẩm tới 6/2027, hoãn bộ máy dùng chung.
- Quy trình: mọi thay đổi đều qua pull request, không đẩy thẳng lên `main` (`CLAUDE.md`, `docs/DEPLOY.md`). Quay lại bản cũ cũng bằng `git revert` trên nhánh mới rồi qua pull request.
- `CLAUDE.md`: quy ước tiêu đề commit và PR (tiếng Anh, nói đúng thay đổi, không đặt theo số phiên bản, không ghi tên Claude).
- Công trình chưa có sản phẩm ghi "Chưa xây" ở danh sách, thẻ và màn hình dự phòng (trước đây là "Trống" và "Chưa gắn sản phẩm").
- Tên sản phẩm ở Quảng trường: "CoChill" đổi thành "Cờ Chill", đúng tên trên trang của sản phẩm. Link giữ nguyên.
- Chất lượng "Tự động": máy có card đồ hoạ Intel (trừ Intel Arc) bắt đầu ở mức Thấp thay vì Vừa. Đo trên Intel Iris Xe (cửa sổ 1440×900, 05/12/2026): mức Vừa chỉ được khoảng 13–16 hình mỗi giây, trang giật khoảng 15 giây rồi mới tự hạ xuống Thấp.
- Vẽ nhanh hơn: các khối đứng yên của mọi công trình và các cây cầu được gộp chung theo vật liệu cho cả thành phố (trước đây chỉ gộp trong từng công trình). Nhà có cửa sổ và biển tên được tách theo vật liệu để gộp được. Hộp bấm chọn vô hình không còn được vẽ. Số lần vẽ mỗi khung hình ở mức Thấp giảm từ 893 xuống 459. Đo trên Intel Iris Xe (cửa sổ 1440×900, 06/12/2026): mức Thấp từ khoảng 20–29 lên khoảng 38–40 hình mỗi giây; mức Vừa gần như không đổi (nghẽn ở hậu kỳ).
- Điện thoại dựng đứng có góc toàn cảnh riêng: lùi xa, nhìn từ trên cao hơn, dời tâm vào đất liền. Trước đây hai bên thành phố bị cắt và gần nửa dưới màn hình là biển. Số công trình có tâm nằm giữa thanh nút và thanh thời gian: 390×844 từ 13 lên 20, 360×800 từ 11 lên 20. Màn hình ngang giữ góc cũ; ở giữa thì chuyển dần.
- Tải nhanh hơn ở mức Vừa và Cao: bước "Chuẩn bị hình ảnh" giờ biên dịch shader đúng loại cho bộ đệm hậu kỳ, khung đầu không phải biên dịch lại. Mở trang lần đầu (Intel Iris Xe, 08/12/2026): mức Vừa từ khoảng 6,4 còn 3,3 giây, mức Cao từ 6,1 còn 3,2 giây; số chương trình shader từ 77–80 còn 51–54. Mức Thấp không đổi.
- Ruộng lúa chỉ vẽ ở đồng bằng phía bắc, không lan lên các thung lũng chân đồi.
- Mở bảng (Cài đặt, thời tiết, Các điểm) thì con trỏ bàn phím nằm ở lựa chọn đang dùng hoặc mục đang chọn. Trước đây luôn rơi vào nút đầu tiên (ví dụ đang dùng mức Thấp nhưng con trỏ ở "Tự động"), người dùng bàn phím và trình đọc màn hình nghe sai lựa chọn hiện tại.
- Lời giới thiệu (`src/about.js`): "Mỗi công trình là chỗ dành cho các sản phẩm của mình" (trước đây "cho một sản phẩm").
- Bộ đếm ở góc trái đếm số sản phẩm ("29 công trình · 5 sản phẩm") thay vì số công trình đã gắn sản phẩm.
- Bản tin chuyển từ hằng ngày sang hằng tuần (đăng Chủ nhật). Bản tin được coi là mới trong 7 ngày kể từ `date`; thẻ mở đầu ghi "N tin trong tuần của Thanh", quá hạn thì "Chưa có bản tin mới. Đây là bản tin gần nhất". Nút và bảng phím tắt ghi "Phát bản tin tuần", tin không có `tag` mang nhãn "Tuần này". Tên file `news/today.json` giữ nguyên.
- Chế độ chất lượng Tự động: tới mức Thấp mà vẫn dưới 34 hình mỗi giây thì tự giảm độ phân giải của hình 3D (85%, rồi 75%); trên 50 hình mỗi giây trong 6 giây thì nâng lại từng bậc. Chữ, nút vẫn nét; Cài đặt ghi độ phân giải đang dùng khi dưới 100%. Máy chạy đủ nhanh thì không đổi gì. Người tự chọn một mức thì giữ đủ độ phân giải.
- Mức Vừa khử răng cưa bằng SMAA (chạy sau bước chỉnh màu) thay cho MSAA 4 lớp trên bộ đệm half-float, vốn là phần nặng nhất của mức này. Hình gần như không đổi. Đo trên Intel Iris Xe (cửa sổ 1440×900, xen kẽ, 07/12/2026): mức Vừa từ 27,5 lên 37,2 hình mỗi giây ở màn hình 100%, từ 14,4 lên 20,7 ở màn hình 150%. Mức Cao vẫn MSAA 4 lớp, mức Thấp không đổi. File trang nặng thêm khoảng 60 KB.
- `docs/ARCHITECTURE.md`: bảng chất lượng ghi đúng mức Thấp có khử răng cưa (MSAA của trình duyệt khi vẽ thẳng ra màn hình); trước đây ghi "Không".
- Gộp bộ phận chuyển động cùng nhau (ba cánh trên một tua-bin, cabin trên vòng quay, toa tàu lượn) theo vật liệu ngay trong nhóm đang chuyển động của chúng, nên vẫn chuyển động như cũ. Số lần vẽ mỗi khung hình: mức Thấp 459 → 348, Vừa 473 → 362, Cao 918 → 696; thời gian JavaScript mỗi khung khoảng 5,3 → 4,1 ms. Trên Intel Iris Xe hình mỗi giây gần như không đổi (mức Thấp 27,0 → 27,5 khi đo xen kẽ ngày 07/12/2026) vì card nghẽn ở việc tô màu điểm ảnh; phần tiết kiệm chủ yếu có ích cho máy có CPU yếu.
- Góc máy từng công trình trên điện thoại dựng đứng: lùi xa hơn (tới 1,8 lần) và dời tâm nhìn về phía camera để công trình nằm phía trên thẻ thông tin. Trước đây hai bên công trình bị cắt và nửa dưới bị thẻ che. Phần công trình nằm lọt giữa thanh nút và thẻ thông tin (trung bình 29 công trình): 390×844 từ 49% lên 97%, 360×800 từ 43% lên 95%. Nút Lại gần tính lại theo khoảng cách mới. Màn hình ngang giữ nguyên góc cũ (đã so từng con số với bản trước).
- Bấm chọn đúng công trình đang thấy dưới con trỏ khi các hộp bấm chồng nhau. Trước đây từ góc máy của Thư viện, bấm vào giữa Thư viện lại trúng Cầu tàu vui chơi (hộp bấm của cầu tàu cao vì bao cả vòng quay và nằm chắn phía trước). Giờ khi tia trúng nhiều hộp, trang chọn công trình có khối thật gần camera nhất. Đo theo từng điểm ảnh ở góc máy của 29 công trình: chọn đúng từ 93,6% lên 99,9% (Thư viện từ 58% lên 100%, Cánh đồng điện gió từ 69% lên 99,6%).
- Vùng bấm và nhãn của Đồi nho giờ bao cả căn nhà trang trại (trước đây thiếu móng và mái nên nhãn nằm ngang lưng nhà).
- Thông báo nhỏ ở đầu màn hình rộng theo chữ, tối đa bằng bề ngang màn hình. Trước đây trên điện thoại nó chỉ được rộng nửa màn hình, nên câu dài gãy thành ba dòng.
- Màn chờ "Sắp lên sóng": bấm **LÊN SÓNG** hoặc một sản phẩm được ngay cả khi thành phố còn đang dựng; nút đó sáng lên, dòng trạng thái báo sẽ làm gì, dựng xong là tự vào. Trước đây các nút bị khoá tới khi dựng xong (trên điện thoại có khi vài giây), người xem phải chờ rồi bấm lại.
- `tests/test_full.py`: bài A32 (thu phóng bằng con lăn) ghi khoảng cách camera ngay trong trang ở từng khung hình, thay vì hỏi từ Python 60 ms một lần. Trước đây máy bận thì lấy được quá ít mẫu (có lần 3 thay vì 4) nên bài hỏng lúc được lúc không.

### Sửa lỗi

- Xoay điện thoại (hoặc đổi cỡ cửa sổ) trong lúc trang đang dựng làm thành phố bị bóp méo tới lần xoay sau. Giờ camera lấy đúng tỉ lệ màn hình khi dựng xong. `tests/test_full.py`: thêm 1 bài kiểm (M17), tổng 200 bài.
- Link có dấu `%` thừa trong phần sau dấu `#` (ví dụ `#truong-hoc%`) làm trang đứng mãi ở màn chờ. Giờ trang mở bình thường, coi như link không có mã. `tests/test_full.py`: thêm 1 bài kiểm (M14), tổng 181 bài.
- Màn chờ trên điện thoại: khi trình duyệt còn thanh địa chỉ (đo ở 390×664 và 360×640), đầu thẻ có nút đổi ngôn ngữ bị đẩy khỏi mép trên và không cuộn tới được, nút **LÊN SÓNG** bị mép dưới cắt. Giờ thẻ bắt đầu từ trên và nút luôn nằm ở mép dưới, cả khi để điện thoại nằm ngang.
- Dòng hướng dẫn dưới màn hình ("Kéo để di chuyển …") bị bản đồ nhỏ che khi cửa sổ hẹp hơn khoảng 1200 px, mất đúng câu nói bấm vào biển tên. Giờ dưới 1280 px và trên máy cảm ứng dòng này chỉ còn hai câu chính và dạt sang trái.
- `tests/test_full.py`: 2 bài kiểm hai lỗi trên (M15, M16). Tổng 183 bài.
- Nút Back của trình duyệt rời hẳn trang khi đang mở thẻ hay bản tin. Giờ nó đóng thẻ, về toàn cảnh; Forward mở lại. `tests/test_full.py`: 1 bài kiểm (D38). Tổng 186 bài.
- Trang kẹt ở màn chờ khi số liệu thời tiết lưu trong trình duyệt bị thiếu mục. Giờ số liệu hỏng thì bỏ, lấy số liệu mới.
- Lần đầu không lấy được thời tiết (mạng chập chờn, hoặc máy chậm bận dựng hình quá 9 giây) thì tự thử lại một lần sau 20 giây, thay vì đợi 10 phút.
- Dựng thành phố bị lỗi giữa chừng thì hiện danh sách sản phẩm mở được ngay. Trước đây màn chờ đứng yên với các nút bấm không đi đâu.
- Build báo lỗi khi link sản phẩm không bắt đầu bằng `http://` hoặc `https://` (trước đây chỉ kiểm bản tiếng Anh). `.gitignore` chặn mật khẩu, khoá, bảng tính và ghi chú riêng trên máy.
- `tests/test_full.py`: 4 bài kiểm các lỗi trên (K10, D39, D40, D41). Tổng 190 bài.
- Hai biển tên sản phẩm vẫn đè nhau khi camera hạ thấp (26 trên 36 hướng ở khung điện thoại 390×844), vì biển đã nâng hết cỡ thì không kiểm nữa. Giờ biển xếp sau mờ đi, và chỉ hiện lại khi đã cách biển khác 16 px.
- Đồng hồ và thanh thời gian hiện sớm một phút từ giây 30 trở đi (làm tròn thay vì cắt); đồng hồ trên màn chờ có lúc hiện muộn một phút. Giờ cả ba hiện đúng phút đang chạy.
- `tests/test_full.py`: 2 bài kiểm hai lỗi trên (D43, D44). Tổng 192 bài.
- Câu mô tả trang (hiện khi tìm kiếm và khi chia sẻ link) ghi mọi công trình đều dẫn tới một sản phẩm; giờ ghi đúng là một số công trình.
- `npm run check` và `tests/test_full.py` luôn kết thúc như thể mọi thứ đều đạt, kể cả khi có lỗi, nên CI không bao giờ đỏ vì bố cục. Giờ công trình chạm thêm chỗ nào ngoài năm chỗ cố ý, hoặc có bài kiểm hỏng, thì lệnh trả mã lỗi 1.
- `tests/test_full.py`: thêm bài kiểm lệnh `npm run check` (K11) và bài so giờ mặt trời mọc, lặn với Đài quan sát Hải quân Mỹ (D45: 12 mốc giờ, lệch nhiều nhất 1 phút); bỏ khỏi tổng số bài B4b khi bản tin là bản thật, vì khi đó bài này không kiểm gì. Tổng 194 bài.

## [1.3.0] - 2026-12-01

### Thêm

- Gắn 5 sản phẩm đầu tiên bằng trường `product` trong `src/lots.js`:
  - Quảng trường: CoChill (https://cochill.vn/)
  - Trường học: Khoa học 12 (https://science-phenomenons.onrender.com/)
  - Khu làm việc: Quote Sim (https://quote-sim.onrender.com/)
  - Cầu tàu vui chơi: Dual Face (https://dualface.onrender.com/)
  - Công viên giải trí: The Oval (https://fleet-council.onrender.com/)
- README, README.vi.md, docs/ARCHITECTURE.md cập nhật theo: 5 trong 29 công trình đã gắn sản phẩm; thời tiết thật trên Render đã được kiểm.
- `.github/workflows/build.yml`: CI chạy `npm ci`, `npm run build`, `npm run check` khi đẩy hoặc mở pull request vào `main` (không chạy Playwright).
- `.nvmrc`: Node 26 (LTS, tự lấy bản vá mới nhất). Trường `engines` trong `package.json`: `>=22 <27`.
- `.gitattributes`: chuẩn hoá xuống dòng LF, đánh dấu `*.woff2`, `*.png`, `*.jpg` là file nhị phân.
- `.gitignore`: thêm `dist/` (Render tự build) và `src/*.gen.js` (file tự sinh khi build).
- `CHANGELOG.md`, `CLAUDE.md`.
- `docs/images/`: 5 ảnh chụp dùng trong README (toàn cảnh, giao diện, vịnh đảo đá, khu trung tâm, làng chài).

### Thay đổi

- Sắp xếp lại thư mục trước khi đưa lên GitHub lần đầu; trang chạy y như cũ (`dist/index.html` build ra giống hệt từng byte, cùng mã SHA-256).
  - `build.mjs`, `check_layout.mjs` chuyển vào `tools/`; `npm run build`, `npm run check` dùng như cũ.
  - `fonts/` chuyển thành `assets/fonts/`; `fixtures/` chuyển thành `tests/fixtures/`.
  - README rút gọn; nội dung chi tiết chuyển nguyên văn sang `docs/FEATURES.md`, `docs/ARCHITECTURE.md`, `docs/NEWS.md`, `docs/DEPLOY.md`.
- `tests/test_full.py`: đợi tới khi chữ trên màn hình đổi thật thay vì đợi cố định; nới giới hạn thời gian cho máy vẽ bằng CPU. Thêm chế độ tuỳ chọn `GPU=1` để chạy test bằng card đồ hoạ thật (mặc định vẫn là SwiftShader).
- `README.md` viết lại bằng tiếng Anh cho người đọc bên ngoài (ảnh chụp, tính năng, công nghệ, cấu trúc, lộ trình, ghi công). Bản tiếng Việt chuyển sang `README.vi.md`, giữ nguyên nội dung, thêm ảnh và liên kết qua lại giữa hai bản.

## [1.2.0] - 2026-11-30

Tóm tắt những gì bản 1.2 có, theo README lúc đó. Lịch sử các bản trước 1.2 không được ghi lại.

- **Thành phố:** 29 công trình bấm được (phố kiểu châu Âu, làng quê và đồng lúa Việt Nam, biển đảo), chưa gắn sản phẩm nào. Gắn sản phẩm bằng trường `product` trong `src/lots.js`, chỉ nhận liên kết `http://` hoặc `https://`.
- **Trực tiếp:** giờ thật Việt Nam (UTC+7); mặt trời mọc, lặn theo ngày và nơi xem; thời tiết thật từ Open-Meteo (cập nhật 10 phút một lần, dự báo 4 ngày), cảnh 3D đổi theo mây, mưa, sương, giông, gió. Tám nơi xem, mặc định Hà Nội. Mất mạng thì không bịa số liệu, giữ số liệu gần nhất kèm giờ lấy.
- **Mô phỏng:** thanh thời gian 00:00 tới 24:00, năm kiểu thời tiết (phím 1 tới 5), phím L về trực tiếp.
- **Bản tin hôm nay:** đọc từ `news/today.json` (tối đa 12 tin, camera bay tới công trình được gắn). Build kiểm tra file thật kỹ và dừng lại nếu sai. **Bay qua tất cả** 29 công trình.
- **Giao diện:** kiểu bản tin truyền hình; bản đồ nhỏ; bảng thời tiết; thu gọn cho màn hình hẹp và điện thoại; phím tắt; tham số `?q=`, `?nointro`, `?reduce`, `?sim`, `#<mã>`.
- **Kỹ thuật:** một file HTML khoảng 1 MB (Three.js 0.170, phông, biểu tượng nhúng sẵn), cần WebGL 2 (không có thì hiện danh sách dạng chữ); ba mức chất lượng và tự hạ mức khi máy chậm; gộp khối để giảm số lần vẽ từ khoảng 1.500 xuống khoảng 500; tôn trọng "giảm chuyển động".
- **Kiểm thử:** hai kịch bản Playwright (`test_full.py`, `test_shots.py`) dùng số liệu thời tiết giả.
