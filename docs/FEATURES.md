# Tính năng

Phần dành cho người xem, chuyển nguyên văn từ ARCHITECTURE.md: các thành phần trên màn hình, chế độ trực tiếp và mô phỏng, cách điều khiển, danh sách 29 công trình.

Tài liệu liên quan: [ARCHITECTURE.md](ARCHITECTURE.md) (kỹ thuật, tham số trên đường dẫn), [NEWS.md](NEWS.md) (bản tin tuần), [DEPLOY.md](DEPLOY.md) (đưa lên mạng).

---

## 1. Màn hình

**Màn chờ "Sắp lên sóng":** mở trang là thấy ngay, trong lúc thành phố đang dựng. Kiểu màn chờ phát sóng của đài truyền hình: sọc màu, thanh đỏ "SẮP LÊN SÓNG" kèm giờ Việt Nam, mục **Dẫn chương trình** (tên, dòng phụ, lời giới thiệu lấy từ `src/about.js`) và mục **Trong số này** (mọi sản phẩm đang chạy, kèm tên công trình). Dựng xong thì nút **LÊN SÓNG** sáng lên và được chọn sẵn (nhấn Enter cũng được): bấm thì chạy đoạn bay mở đầu. Bấm một sản phẩm thì vào thẳng và bay tới công trình của sản phẩm đó. Không cần chờ dựng xong: bấm **LÊN SÓNG** hay một sản phẩm khi thành phố còn đang dựng thì nút đó sáng lên, dòng trạng thái báo "Dựng xong sẽ tự lên sóng" hoặc "Dựng xong sẽ bay tới …", dựng xong là tự vào (bấm nút khác thì đổi lựa chọn). Mở đường dẫn thẳng tới một công trình (ví dụ `#benh-vien`) hoặc thêm `?nointro` thì bỏ qua màn chờ, trừ khi người xem đã kịp bấm một nút trên màn chờ lúc đang dựng. Trên điện thoại, lời giới thiệu chỉ hiện câu đầu; thẻ dài hơn màn hình thì cuộn được và nút **LÊN SÓNG** luôn nằm ở mép dưới. Màn chờ để yên thì trang nghỉ (không vẽ thành phố phía sau, hai hiệu ứng nhấp nháy tự dừng) cho đỡ tốn pin.

| Vị trí | Thành phần | Dùng để làm gì |
|---|---|---|
| Góc trên trái | Logo **Thanh's City** | Số công trình và số sản phẩm |
| Dưới logo | **Các điểm** | Danh sách 29 công trình theo nhóm, và nút **Bay qua tất cả** |
| Dưới logo | **Phát bản tin** | Bản tin tuần: thời tiết thật, rồi từng tin trong `news/today.json`; thẻ mở đầu và thẻ kết cho chọn xem lại các số cũ |
| Dưới logo | **Giới thiệu** | Giới thiệu về Thanh, cách liên hệ (email, GitHub, Facebook, Instagram) và các sản phẩm đang chạy (bấm để mở ở tab mới) |
| Dưới logo | **Thẻ cư dân** | Các công trình người xem đã ghé: mỗi công trình một ô dấu, ghi ngày và số lượt; bấm một ô để bay tới. Chỉ lưu trong trình duyệt của người xem |
| Góc trên phải | Đồng hồ | Nhãn **Trực tiếp** hoặc **Mô phỏng**, giờ, nhiệt độ, thời tiết, buổi trong ngày, sức gió, nơi đang xem |
| Dưới đồng hồ | Tên nơi (ví dụ **Hà Nội**) | Mở bảng thời tiết: số liệu chi tiết, dự báo 4 ngày, đổi nơi xem |
| Cạnh đồng hồ | Nhà, Cài đặt | Về toàn cảnh; chỉnh chất lượng, nhãn, chớp sáng |
| Góc dưới trái | Thẻ thông tin | Nhóm, số thứ tự, tên, mô tả, các sản phẩm (tối đa 3 nút "Mở …", còn lại trong nút "+N sản phẩm"; có một sản phẩm thì kèm một câu nói sản phẩm là gì), nút trước/sau/lại gần/đóng |
| Góc dưới phải | Bản đồ nhỏ | Vùng camera đang nhìn, các đảo. Bấm vào bản đồ để bay tới chỗ đó |
| Đáy màn hình | Thanh thời gian | Kéo để xem giờ khác (00:00 tới 24:00), nút chạy thời gian, nút **Trực tiếp** |
| Đáy màn hình | Năm nút thời tiết | Nắng, Nhiều mây, Mưa, Giông, Sương mù (chế độ mô phỏng) |

**Biển tên sản phẩm:** công trình có sản phẩm mang biển màu ghi tên sản phẩm, hiện ở mọi khoảng cách, kể cả từ toàn cảnh, để người mới biết chỗ nào bấm vào là dùng được; nhãn của các công trình khác ở xa thì nhỏ và nhạt hơn. Hai biển chạm nhau thì một biển trượt lên một nấc; biển đã lên chỉ hạ xuống khi chỗ thấp hơn đã trống hẳn, và biển đang ở thấp giữ nguyên chỗ, nên khi xoay camera biển ít đổi độ cao và không bật lên xuống. Biển không nằm dưới khung tên thành phố, hàng nút, đồng hồ, bản đồ nhỏ hay thanh thời gian: chạm vào thì mờ đi. Camera hạ thấp làm hai biển vẫn chạm nhau dù đã lên nấc cao nhất thì biển xếp sau cũng mờ đi. Khi chưa chọn công trình nào, công trình có sản phẩm nằm ngoài mép trái hay phải màn hình thì biển dạt vào mép, kèm mũi tên chỉ hướng; bấm vào là bay tới. Tắt "Hiện nhãn công trình" trong Cài đặt thì biển cũng ẩn.

**Tập thẻ (công trình có từ hai sản phẩm):** biển ghi tên sản phẩm đầu, phía sau lộ một mép thẻ (hai sản phẩm) hoặc hai mép (từ ba sản phẩm), lệch lên phải như một tập thẻ; không ghi "+N". Rê chuột vào biển thì tập thẻ xoè thành một cột, mỗi thẻ một sản phẩm kèm câu giới thiệu, các thẻ trượt ra lần lượt; bấm một thẻ là mở sản phẩm đó ở thẻ mới. Rời chuột khỏi cả biển lẫn cột thì sau 0,25 giây cột gập lại. Trên điện thoại: chạm biển lần đầu thì xoè, chạm lần nữa thì chọn công trình (cột gập lại vì thẻ thông tin đã liệt kê đủ sản phẩm), chạm ra ngoài thì gập. Cột đặt ở phía trên biển, hoặc dưới chân biển, bên phải, bên trái, chỗ nào ít bị khung giao diện che nhất. Khi **Phát bản tin** hay **Bay qua tất cả** tới công trình đó, tập thẻ tự xoè như dải tên trên truyền hình, sang tin khác thì gập. Xoè một tập thẻ thì dòng hướng dẫn ở đáy màn hình tắt (người xem đã biết cách dùng). Trường học (Science Lab, Combina) là công trình đầu tiên như vậy.

**Thẻ cư dân:** người xem tự mở một công trình (bấm vào, chọn trong **Các điểm**, phím mũi tên, nút trước sau trên thẻ thông tin, đường dẫn `#mã`) thì thẻ đóng dấu công trình đó, ghi lần ghé đầu, lần gần nhất và số lượt; mỗi lần mở trang, mỗi công trình chỉ tính một lượt. **Phát bản tin** và **Bay qua tất cả** đi qua công trình thì không tính. Lần đầu ghé một công trình có thông báo nhỏ "Đã đóng dấu … vào thẻ cư dân (3/29)". Thẻ có 29 ô dấu theo màu nhóm (rê chuột lên ô để xem giờ ghé), bấm một ô để bay tới công trình đó. Công trình đã ghé có dấu tích trong **Các điểm**; người quay lại thấy dòng "Chào mừng trở lại · bạn đã ghé 3/29 công trình" trên màn chờ. Dữ liệu chỉ nằm trong trình duyệt của người xem, không gửi đi đâu; nút **Xoá lịch sử ghé thăm** (bấm hai lần) xoá hết. Trình duyệt chặn lưu thì dấu chỉ còn tới khi đóng trang, thẻ có ghi rõ.

Màn hình hẹp được thu gọn: dưới 1280 px (và trên máy cảm ứng) dòng hướng dẫn chỉ còn hai câu chính; dưới 1180 px các nút thời tiết chỉ còn biểu tượng; dưới 900 px nút **Trực tiếp** chỉ còn chấm đỏ, nút **Giới thiệu** và **Thẻ cư dân** chỉ còn biểu tượng (bản tiếng Anh không có nút bản tin nên nút About vẫn giữ chữ); từ 720 px trở xuống nút **Thẻ cư dân** chuyển xuống cột nút bên phải (hàng nút trên cùng hết chỗ); dưới 680 px (điện thoại) ẩn bản đồ nhỏ, đồng hồ chuyển xuống thanh thời gian (bấm vào để về trực tiếp) và bảng thời tiết mở bằng nút mây ở cột nút bên phải.

Màn hình dọc (điện thoại) có góc toàn cảnh riêng: lùi xa và nhìn từ trên cao hơn để thấy đủ bề ngang thành phố, bớt phần biển phía dưới. Máy tính bảng dựng đứng hay cửa sổ hẹp nằm giữa hai góc. Xoay máy xong thì bấm **Về toàn cảnh** (nút nhà) để lấy góc hợp với chiều mới; camera không tự bay khi xoay máy. Góc máy từng công trình trên màn hình dọc cũng lùi xa hơn và đặt công trình cao hơn, nằm trọn phía trên thẻ thông tin; muốn nhìn kỹ thì bấm **Lại gần** (kính lúp) trên thẻ.

**Bản tiếng Anh:** nút "English" cạnh tên thành phố, trên màn chờ và trên màn hình không có WebGL mở trang bằng `?lang=en`; nút "Tiếng Việt" ở cùng chỗ để quay lại. Chỉ `?lang=en` là tiếng Anh, mọi giá trị khác là tiếng Việt; không lưu lựa chọn. Bản tiếng Anh chỉ cho bấm các công trình đã có sản phẩm (nơi khác là cảnh nền), mở link tiếng Anh của từng sản phẩm, và không có bản tin. Thẻ, danh sách và bảng Giới thiệu nói về sản phẩm (tên, câu giới thiệu) thay vì mô tả toà nhà; tên toà nhà là dòng nhỏ phía trên thẻ. Nhiệt độ ghi °C. Vào thành phố lúc ở Hà Nội đang là đêm thì có lời nhắc kéo thanh thời gian để xem ban ngày.

**Khi trình duyệt không có WebGL:** trang hiện danh sách các sản phẩm, mỗi dòng một liên kết mở thẳng, đi được hết bằng phím Tab. Bản tiếng Việt có thêm danh sách đủ các công trình ở dưới. Máy có WebGL nhưng dựng thành phố bị lỗi giữa chừng thì cũng hiện danh sách này, kèm dòng báo lỗi.

## 2. Trực tiếp và mô phỏng

**Trực tiếp** (mặc định khi mở trang):

- Giờ là giờ thật ở Việt Nam (UTC+7), không phụ thuộc đồng hồ máy người xem đặt ở múi giờ nào.
- Mặt trời mọc, lặn theo đúng ngày và nơi đang xem (tính theo công thức thiên văn, sai số vài phút). Mùa đông mặt trời thấp hơn nên bóng dài hơn.
- Thời tiết lấy từ [Open-Meteo](https://open-meteo.com/): nhiệt độ, cảm giác như, độ ẩm, gió và hướng gió, lượng mưa, mây, dự báo 4 ngày. Cập nhật 10 phút một lần và mỗi khi quay lại trang sau một lúc. Cảnh 3D đổi theo số liệu: độ phủ mây, mưa to hay nhỏ, sương mù, giông có chớp, cây và tua-bin điện gió quay theo sức gió và hướng gió thật.
- Nơi xem mặc định là Hà Nội. Đổi được sang Hải Dương, Hải Phòng, Hạ Long, Huế, Đà Nẵng, TP. Hồ Chí Minh, Cần Thơ. Trình duyệt nhớ lựa chọn này.

**Mô phỏng:** kéo thanh thời gian, bấm chạy thời gian, bấm một nút thời tiết hoặc phím 1 tới 5 thì trang chuyển sang mô phỏng để người xem thử các giờ và kiểu thời tiết. Nhãn trên đồng hồ đổi thành **Mô phỏng** và không hiện nhiệt độ, vì lúc đó không còn là số liệu thật. Bấm **Trực tiếp** hoặc phím L để quay lại.

**Khi không lấy được thời tiết** (mất mạng, hoặc đang xem bản trên claude.ai, nơi trang bị chặn gọi ra ngoài): giờ vẫn chạy theo giờ thật, đồng hồ ghi "Chưa có thời tiết thật", trang không tự bịa số liệu, và tự thử lại một lần sau 20 giây rồi theo nhịp 10 phút. Nếu trước đó đã lấy được số liệu thì giữ số liệu gần nhất và ghi rõ là số liệu lúc mấy giờ.

Điều khoản sử dụng Open-Meteo (phi thương mại, ghi nguồn CC BY 4.0) xem ở [DEPLOY.md](DEPLOY.md#4-giới-hạn-của-open-meteo).

## 3. Điều khiển

**Chuột:** kéo chuột trái để di chuyển, kéo chuột phải để xoay và nghiêng, cuộn để phóng to thu nhỏ về phía con trỏ (thu phóng trôi mượt, không nhảy từng nấc). Bấm vào một công trình hoặc nhãn của nó để chọn, bấm chỗ trống để bỏ chọn.

**Cảm ứng:** một ngón để di chuyển, hai ngón để phóng to và xoay.

**Nút Back của trình duyệt** (điện thoại: cử chỉ quay lại): đang mở thẻ hay bản tin thì đóng nó và về toàn cảnh, bấm Forward thì mở lại; chưa mở gì thì rời trang như thường. Mở nhiều thẻ liên tiếp cũng chỉ thêm một mục vào lịch sử trình duyệt.

**Bàn phím:**

| Phím | Tác dụng |
|---|---|
| ← → | Công trình trước, sau (khi đang phát: cảnh trước, sau) |
| Space | Chạy hoặc dừng thời gian (khi đang phát: tạm dừng, tiếp tục) |
| 1 tới 5 | Thời tiết mô phỏng: Nắng, Nhiều mây, Mưa, Giông, Sương mù |
| L | Về trực tiếp |
| B | Phát hoặc dừng bản tin tuần |
| T | Bay qua tất cả công trình |
| H | Về toàn cảnh |
| + − | Phóng to, thu nhỏ |
| Esc | Bỏ qua mở đầu, đóng bảng, dừng bản tin, bỏ chọn (theo thứ tự đó) |

Khi đang phát mà người xem kéo hoặc cuộn bản đồ, bản tin tự tạm dừng và báo cách tiếp tục.

## 4. Hai mươi chín công trình

Cột **Mã** dùng cho đường dẫn trực tiếp (ví dụ `.../#benh-vien`) và cho trường `place` trong bản tin.

| # | Công trình | Mã | Nhóm | Vị trí |
|---|---|---|---|---|
| 1 | Quảng trường | `quang-truong` | Văn hóa và giải trí | Trung tâm, bờ đông sông |
| 2 | Tòa thị chính | `toa-thi-chinh` | Hành chính | Phía bắc quảng trường |
| 3 | Trung tâm thương mại | `tttm` | Kinh tế | Phía đông quảng trường |
| 4 | Chợ trung tâm | `cho` | Kinh tế | Phía nam quảng trường, gần biển |
| 5 | Khu làm việc | `khu-lam-viec` | Kinh tế | Đông bắc trung tâm |
| 6 | Bệnh viện | `benh-vien` | Y tế | Phía đông, trên đại lộ |
| 7 | Trường học | `truong-hoc` | Giáo dục | Đông bắc |
| 8 | Trường đại học | `dai-hoc` | Giáo dục | Bờ tây sông |
| 9 | Thư viện | `thu-vien` | Giáo dục | Tây nam, gần biển |
| 10 | Bảo tàng | `bao-tang` | Văn hóa và giải trí | Tây bắc, dưới chân đồi lâu đài |
| 11 | Lâu đài trên đồi | `lau-dai` | Văn hóa và giải trí | Góc tây bắc thành phố |
| 12 | Cầu tàu vui chơi | `khu-vui-choi` | Văn hóa và giải trí | Tây nam, vươn ra biển |
| 13 | Sân thể thao | `san-the-thao` | Văn hóa và giải trí | Đông nam |
| 14 | Công viên và hồ | `cong-vien` | Thiên nhiên | Phía tây |
| 15 | Bãi biển | `bai-bien` | Thiên nhiên | Góc tây nam |
| 16 | Đồi nho | `doi-nho` | Thiên nhiên | Góc đông bắc |
| 17 | Bến cảng và hải đăng | `ben-cang` | Hạ tầng | Đông nam, trên biển |
| 18 | Nhà ga | `ga-tau` | Hạ tầng | Phía bắc, sát đường ray |
| 19 | Cánh đồng lúa | `dong-lua` | Làng quê | Đồng lúa phía bắc: chòi canh, người làm đồng, trâu, bù nhìn |
| 20 | Làng quê | `lang-que` | Làng quê | Dưới chân núi phía tây bắc: nhà ngói, nhà ống, ao làng, lũy tre, cổng làng |
| 21 | Đình làng | `dinh-lang` | Làng quê | Cạnh làng: đình mái cong, sân gạch, cây đa, giếng, cờ hội |
| 22 | Chùa | `chua` | Làng quê | Dưới chân núi phía đông bắc: tháp bảy tầng, gác chuông, hồ sen |
| 23 | Nhà máy | `nha-may` | Kinh tế | Phía đông, cạnh đường ray: xưởng mái răng cưa, ống khói, bãi container |
| 24 | Cánh đồng điện gió | `dien-gio` | Hạ tầng | Ngoài khơi phía đông: 7 tua-bin quay theo gió thật |
| 25 | Công viên giải trí | `cong-vien-giai-tri` | Văn hóa và giải trí | Phía tây: tàu lượn, tháp rơi tự do, đu quay dây văng |
| 26 | Đài ngắm cảnh | `dai-ngam-canh` | Văn hóa và giải trí | Gò đất sát biển phía tây |
| 27 | Vịnh đảo đá | `vinh-da` | Biển đảo | Ngoài khơi phía đông nam: cụm đảo đá vôi, lạch nước xanh ngọc, thuyền buồm nâu, kayak |
| 28 | Làng chài | `lang-chai` | Biển đảo | Ngoài khơi phía tây nam: nhà bè dưới chân núi đá, cầu ván, lồng cá, thuyền thúng, thuyền gỗ |
| 29 | Đảo nghỉ dưỡng | `dao-nghi-duong` | Biển đảo | Phía nam: bãi cát, hàng dừa, nhà gỗ trên mặt nước, cầu tàu |

Thứ tự khi bấm ← → và khi bay qua tất cả nằm trong mảng `TOUR` ở `src/lots.js`.

Chỉ để làm cảnh, không bấm được: núi, sông, biển, đồng lúa ngoài cánh đồng số 19, rừng trên núi, các đảo đá và đảo xanh ở xa, thuyền buồm, đường, cầu, đèn đường, đường ray.

**Chân núi (làm lại 09/12/2026):** núi mọc lên dần từ một dải đồi nhấp nhô, không còn dựng đứng như vách; thung lũng sông rộng và thoải. Rừng phủ sườn núi thành từng đám (cây lá rộng, tùng, càng xa càng ngả lam). Trong thung lũng sông phía bắc có **hồ** với cầu gỗ, thuyền, lau sậy; phía tây có **đồi ngắm cảnh** với chòi gỗ, ghế, cây cổ thụ nhìn ra hồ; phía đông có **trang trại**: chuồng đỏ, tháp thóc, nhà, đống rơm, rào gỗ, ao vịt và động vật tự đi lại (bò vàng, bò sữa, trâu, ngựa, cừu, dê, lợn, gà, vịt). Đường ray phía đông chui vào núi qua một cửa hầm. Kéo camera lên phía bắc là tới được các chỗ này.
