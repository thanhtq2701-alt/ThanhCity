# Kiến trúc và chi tiết kỹ thuật

Tài liệu này gom phần kỹ thuật trước đây nằm trong README: các file trong `src/` làm gì, luồng build, cách gắn sản phẩm, cách sửa thành phố, kỹ thuật, kiểm thử và giới hạn hiện tại. Phần dành cho người xem (màn hình, trực tiếp và mô phỏng, điều khiển, 29 công trình) nằm ở [FEATURES.md](FEATURES.md).

Tài liệu liên quan: [FEATURES.md](FEATURES.md) (tính năng cho người xem), [NEWS.md](NEWS.md) (bản tin tuần), [DEPLOY.md](DEPLOY.md) (đưa lên mạng).

---

## 1. Cấu trúc thư mục

```
.github/workflows/build.yml  CI trên GitHub: npm ci, build, check (không chạy Playwright)
assets/fonts/          phông Be Vietnam Pro (woff2) và giấy phép OFL đi kèm
docs/                  tài liệu (file này, FEATURES.md, NEWS.md, DEPLOY.md)
licenses/              toàn văn giấy phép của thư viện, phông, biểu tượng bên thứ ba
news/today.json        bản tin tuần
news/archive/          các số bản tin cũ (YYYY-MM-DD.json)
src/
  main.js              điều phối: trực tiếp và mô phỏng, chọn công trình, bản tin, phím tắt, chất lượng
  world.js             địa hình, núi, rừng, hồ, trang trại, đồng lúa, sông, biển, đảo, cây, 29 công trình, gộp khối để vẽ nhanh
  lots.js              danh sách công trình, nhóm, biểu tượng, góc máy, thứ tự bay qua
  en.js                bản tiếng Anh (?lang=en): từ điển, hàm tr(), nút đổi ngôn ngữ
  about.js             nội dung bảng "Giới thiệu": tên, đoạn giới thiệu, các cách liên hệ
  layout.js            đường, sông, bờ biển, đường ray
  live.js              thời tiết thật từ Open-Meteo, danh sách nơi xem
  sun.js               giờ mặt trời mọc, lặn theo nơi và ngày
  sky.js               bầu trời, mặt trời, mặt trăng, sao, ánh sáng theo giờ
  weather.js           mây, mưa, chớp, sương
  rig.js               camera: kéo, xoay, thu phóng mượt, bay giữa các góc máy
  post.js              hậu kỳ: bóng tối góc khuất, quầng sáng, khử răng cưa, 3 mức chất lượng
  ui.js, ui.css        giao diện kiểu bản tin
  index.template.html  khung trang
  icons.gen.js         tự sinh khi build (không đưa vào git)
  news.gen.js          tự sinh khi build, từ news/today.json (không đưa vào git)
tests/
  test_full.py         kiểm thử chức năng toàn diện (Playwright, Python)
  test_shots.py        chụp 8 khung cảnh
  fixtures/            số liệu thời tiết GIẢ, chỉ dùng cho kiểm thử
tools/
  build.mjs            kiểm tra bản tin, đóng gói mọi thứ thành một file HTML, chép ảnh xem trước
  check_layout.mjs     kiểm tra công trình có đè lên đường, sông, biển không
dist/index.html        kết quả build (không đưa vào git, Render tự build)
dist/preview.jpg       ảnh xem trước khi chia sẻ link, build chép từ docs/images/hero.jpg
dist/en/index.html     trang chia sẻ tiếng Anh (/en/), chuyển ngay sang ?lang=en
```

Các script trong `tools/` luôn được chạy từ thư mục gốc qua `npm run ...`. Lệnh `import` trong đó dùng đường dẫn tương đối tới file (`../src/...`), còn mọi đường dẫn đọc/ghi file (`news/today.json`, `src/...`, `assets/fonts/...`, `node_modules/...`, `dist/`) tính từ thư mục gốc.

## 2. Luồng build

`npm run build` chạy `tools/build.mjs`, lần lượt:

1. **Bản tin:** đọc `news/today.json`, kiểm tra kỹ (quy tắc ở [NEWS.md](NEWS.md)). Sai ở đâu thì dừng build và báo đúng chỗ đó. Đúng thì ghi ra `src/news.gen.js`.
2. **Biểu tượng:** lấy từ gói `lucide-static` (giấy phép ISC), chỉ những biểu tượng giao diện dùng và những biểu tượng khai báo trong `src/lots.js` và `src/about.js`. Bỏ `width`, `height`, `class` ở thẻ `<svg>` gốc rồi ghi ra `src/icons.gen.js`.
3. **Mã:** esbuild đóng gói `src/main.js` (kèm Three.js và hai file `.gen.js`) thành một khối IIFE đã thu gọn, đích ES2020, bỏ chú thích giấy phép trong mã (toàn văn giấy phép nằm ở `licenses/`).
4. **Phông chữ:** nhúng thẳng vào CSS dạng base64: Be Vietnam Pro từ `assets/fonts/`, Barlow Condensed từ gói `@fontsource/barlow-condensed`; mỗi phông có bản chữ Việt và bản Latin.
5. **Biểu tượng tab:** lấy SVG logo góc trái (`<div class="logo">` trong `src/index.template.html`), thêm `xmlns`, mã hoá thành `data:image/svg+xml,...`. Đổi logo thì biểu tượng tab đổi theo; không tìm thấy logo thì build dừng.
6. **Ghép trang:** thay `/*FAVICON*/`, `/*FONTS*/`, `/*CSS*/` (nội dung `src/ui.css`), `/*JS*/` và hai con số `/*LOTS*/` (số công trình), `/*PRODUCTS*/` (số sản phẩm) trong `src/index.template.html`, ghi ra `dist/index.html`.
7. **Ảnh xem trước:** chép `docs/images/hero.jpg` thành `dist/preview.jpg`. Facebook, Zalo, X không đọc được ảnh nhúng trong trang nên ảnh này phải là file riêng; thẻ `og:image` trong `src/index.template.html` trỏ tới `https://thanhcity.onrender.com/preview.jpg`. Thay ảnh khác cỡ thì sửa cả `og:image:width`, `og:image:height` (bài D12 trong `tests/test_full.py` báo lỗi nếu lệch).
8. **Trang chia sẻ tiếng Anh:** ghi `dist/en/index.html` với tiêu đề, mô tả tiếng Anh (`META` trong `src/en.js`) và cùng ảnh xem trước. Mạng xã hội không chạy JavaScript nên `?lang=en` luôn cho bản xem trước tiếng Việt; trang này cho bản tiếng Anh, rồi chuyển sang `?lang=en`, giữ tham số và `#mã`.

Không bao giờ sửa tay `dist/` hay `src/*.gen.js`: lần build sau sẽ ghi đè.

`npm run check` chạy `tools/check_layout.mjs`: kiểm tra mỗi công trình có đè lên đường, sông, đường ray, biển hay công trình khác không, rồi in số chỗ có vấn đề. Năm chỗ chạm cố ý ghi sẵn ở đầu file; có thêm chỗ nào khác thì lệnh dừng với mã lỗi, CI đỏ.

## 3. Cách gắn một sản phẩm

Trong `src/lots.js`, thêm sản phẩm vào danh sách `products` của công trình muốn gắn. Một công trình chứa được nhiều sản phẩm (ví dụ chỉ để minh họa cú pháp):

```js
{ id: 'quang-truong', name: 'Quảng trường', ...,
  products: [
    { name: 'Cờ Chill', url: 'https://cochill.vn/', about: 'Chơi cờ tướng, học từ nước đi của mình',
      en: { url: 'https://cochill.vn/?lang=en', about: 'Learn Xiangqi (Chinese chess)' } },
    { name: 'Sản phẩm thứ hai', url: 'https://...', en: { url: 'https://...', about: '...' } },
  ] },
```

Rồi chạy `npm run build`. Thẻ của công trình có mỗi sản phẩm một nút "Mở …" (mở thẻ mới); từ sản phẩm thứ tư trở đi được gói vào nút "+N sản phẩm", bấm thì hiện hết, để thẻ không quá cao trên điện thoại. Danh sách Các điểm ghi tên sản phẩm (hoặc "N sản phẩm" khi có từ hai trở lên) thay cho "Chưa xây", bộ đếm sản phẩm ở góc trái tăng lên, và sản phẩm tự có mặt trong mục "Sản phẩm đang chạy" của bảng Giới thiệu. Chỉ liên kết `http://` hoặc `https://` được chấp nhận; liên kết khác bị thay bằng `#`.

Trên bản đồ, công trình có sản phẩm tự mang biển ghi tên sản phẩm đầu tiên (`buildMarkers`, `updateMarkers` trong `src/ui.js`). Có từ hai sản phẩm thì biển thành tập thẻ: phía sau lộ mép thẻ, rê chuột vào (điện thoại: chạm lần đầu) thì xoè thành cột thẻ, mỗi thẻ một sản phẩm kèm câu `about`, bấm là mở sản phẩm. `updateMarkers` đặt cột ở phía trên, dưới, phải hoặc trái biển, chỗ nào ít bị khung giao diện che nhất; khi phát bản tin, `tourFocus` cho tập thẻ của công trình đang tới tự xoè. `about` (tùy chọn, tối đa 60 ký tự) là một câu nói sản phẩm là gì: công trình có một sản phẩm thì câu này hiện cạnh nút "Mở …", có nhiều sản phẩm thì hiện khi rê chuột lên từng nút. Viết câu bằng tiếng Việt như phần còn lại của trang.

`en` (bắt buộc) là link bản tiếng Anh và câu giới thiệu tiếng Anh, dùng khi mở trang bằng `?lang=en`. Bản tiếng Anh chỉ hiện các công trình đã có sản phẩm, nên lần đầu gắn sản phẩm vào một công trình thì dịch thêm tên và nhóm của nó trong `src/en.js`; thiếu thì build dừng và báo đúng chỗ. Đổi một câu tiếng Việt ở bất kỳ file nào thì đổi cả khoá của câu đó trong `src/en.js`.

Mọi chỗ hiện sản phẩm đều đọc qua hàm `productsOf` trong `src/lots.js`. Lệnh build dừng và báo lỗi nếu một công trình còn dùng trường `product` kiểu cũ (một sản phẩm), hoặc `products` không phải danh sách `{ name, url }`, hoặc `about` không phải một câu tối đa 60 ký tự.

## 4. Cách sửa thành phố

- **Tên, mô tả, biểu tượng, góc máy:** `src/lots.js`. Biểu tượng lấy tên từ bộ Lucide (lucide.dev). Góc máy riêng đặt trong `shot` (`az` góc xoay, `polar` góc nghiêng, `dist` khoảng cách).
- **Góc toàn cảnh:** `HOME` (màn hình ngang) và `PHONE_HOME` (điện thoại dựng đứng) đầu `src/main.js`. Hàm `homeShot()` chọn theo tỉ lệ rộng/cao lúc gọi: từ 1 trở lên dùng `HOME`, từ 0,6 trở xuống dùng `PHONE_HOME`, ở giữa thì chuyển dần. Mọi chỗ về toàn cảnh (nút nhà, phím H, cuối đoạn mở đầu, cảnh toàn thành phố trong bản tin) đều gọi `homeShot()`.
- **Thứ tự bay qua:** mảng `TOUR` trong `src/lots.js`, đủ 29 mã, mỗi mã một lần.
- **Dời công trình:** sửa `at` rồi chạy `npm run check`. Lệnh này hiện báo 5 chỗ chạm nhau, cả 5 là cố ý (4 con đường chạm mép quảng trường, đường lên lâu đài). Vùng xem được tự co giãn theo vị trí các công trình.
- **Thêm công trình:** thêm một dòng trong `src/lots.js` và viết hàm hình dáng `B.<tên>` trong `src/world.js`.
- **Đường, sông, bờ biển:** `src/layout.js`. **Núi, đồng lúa:** `hBase`, `mountainK`, `fieldMask` trong `src/world.js`.
- **Danh sách nơi xem thời tiết:** `LOCATIONS` trong `src/live.js`.
- **Giới thiệu và liên hệ:** `src/about.js` (tên, dòng phụ, đoạn giới thiệu, các cách liên hệ, dòng cuối). Email ghi thành hai mảnh `['tên', 'tên-miền']`, chỉ ghép lúc trang chạy, nên trong file HTML không có nguyên địa chỉ cho máy quét thư rác nhặt. Liên kết khác chỉ nhận `http://`, `https://`. Mục "Sản phẩm đang chạy" tự lấy từ trường `products` trong `src/lots.js`, không sửa ở `about.js`.
- **Màu trời theo giờ:** bảng `KEYS` đầu `src/sky.js`. **Năm kiểu thời tiết mô phỏng:** `PRESETS` trong `src/weather.js`.

## 5. Kỹ thuật

- **Một file HTML khoảng 1,2 MB**, gồm cả Three.js 0.170, phông chữ, biểu tượng và biểu tượng tab. Mở trực tiếp được, không cần server. Riêng ảnh xem trước khi chia sẻ link (`dist/preview.jpg`) là file thứ hai, chỉ mạng xã hội đọc, trang không cần tới. Lần gọi mạng duy nhất là xin số liệu thời tiết từ Open-Meteo. Không dùng cookie, không theo dõi người dùng. Vài thứ nhỏ lưu trong `localStorage` của chính trình duyệt người xem, không gửi đi đâu: nơi xem thời tiết (`tc.loc`), số liệu thời tiết gần nhất (`tc.wx`), thẻ cư dân (`tc.visits`).
- **Cần WebGL 2.** Máy không có WebGL 2 sẽ thấy danh sách 29 công trình dạng chữ, kèm phần giới thiệu và liên hệ.
- **Thẻ cư dân** (`stamp()`, `loadVisits()` trong `src/main.js`; `setVisits()`, `_renderResident()` trong `src/ui.js`): `select()` gọi `stamp()`, nên chỉ những lần người xem tự mở công trình mới được tính; bản tin và chuyến bay qua tất cả đặt công trình thẳng trong `goStep()`, không qua `select()`. Dữ liệu `{ mã: { first, last, n } }` (mili giây, số lượt) ở khoá `tc.visits`. Mỗi lần mở trang mỗi công trình tính một lượt (`stamped`); trước khi ghi thì đọc lại để hai tab không đè dấu của nhau; mã lạ hay dữ liệu hỏng thì bỏ qua; ghi không được (`store.set` trả về `false`) thì thẻ báo là không giữ được. Từ 720 px trở xuống, nút chuyển từ hàng nút trên cùng (`#btn-resident`) xuống cột nút bên phải (`#btn-resident-m`), vì hàng trên cùng hết chỗ.
- **Đồng lúa liền mạch:** màu lúa non, lúa xanh, lúa chín vẽ thẳng lên mặt đất bằng các vạt màu mềm, không chia ô. Cây lúa ở cánh đồng số 19 mọc tự nhiên, không theo hàng lối, và lấy đúng màu mặt đất chỗ nó mọc nên không lộ đường ranh.
- **Đảo đá vôi:** dáng lấy theo Piaynemo, Wayag (Raja Ampat) và Hạ Long, Lan Hạ. Có bốn dáng (vòm thấp, tổ ong, tháp, trụ đá nhỏ); đảo lớn ghép thêm một hai khối phụ nên có nhiều đỉnh. Chân đảo bị sóng khoét lõm vào, vách có rãnh dọc và gờ ngang, rừng phủ phần lớn đảo, đá lộ thành mảng trên vách dốc. Vòm cây và vệt nước chảy trên đá được vẽ trong shader theo toạ độ thế giới, ở xa thì tắt dần để không nhiễu hạt. Quanh chân đảo có vùng nước nông xanh ngọc mờ dần ra ngoài.
- **Đảo cát:** bãi biển thoai thoải, đồi cỏ ở giữa, viền bờ uốn lượn; dừa, ô, nhà đặt đúng độ cao mặt đất.
- **Núi và chân núi** (`hShape`, `mountainK` trong `src/world.js`): núi mọc lên dần theo `k^1.6` sau một dải đồi thấp nhấp nhô (mạnh nhất khi `k` khoảng 1/3), thay vì dựng thành vách; thung lũng sông rộng (độ cao núi giảm dần trong khoảng 10–140 đơn vị quanh sông); dãy đông, tây và mũi đất có khoảng chuyển rộng hơn; dọc đường ray phía đông giữ một dải phẳng. Màu theo độ cao, độ dốc và nhiễu: đồng cỏ loang ở chân, nền sẫm ở chỗ rừng dày, cỏ ô-liu trên cao, đá ở vách dốc; càng xa càng ngả lam (học từ tranh phong cảnh của Heinrich Berann và cách chia lớp xa gần của Firewatch). Ruộng lúa chỉ vẽ ở đồng bằng phía bắc (`fieldMask`).
- **Hồ, ao, đồi ngắm cảnh, trang trại:** toạ độ ở `LAKE`, `POND`, `VIEW`, `FARM` đầu `src/world.js`; lòng hồ đào ngay trong `hBase` (`basin`), mặt nước là một hình elip phẳng đúng mực nước. Camera được đi tới các chỗ này (`SCENERY`, `main.js` nới vùng xem; bản đồ nhỏ vẫn vẽ vùng có công trình, `MAP_BOUNDS`). Đường ray phía đông dừng ở một cửa hầm khi mặt đất cao hơn đầu tuyến 4,5 đơn vị.
- **Rừng** (`wildForest`): rải cây trên lưới 5 đơn vị (gần) và 6 đơn vị (xa), lọc theo độ cao so với đồng bằng, độ dốc, một mặt nạ mật độ để cây mọc thành đám (cách làm như `ForestGenerator` của three.js), tránh sông, hồ, ruộng, đường. Gần thành phố là cây có thân (tán lá rộng nhiều khối, tùng một hoặc hai tầng), đổ bóng và đung đưa; xa thì cây rẻ không thân, không bóng. Độ cao đọc thẳng từ lưới địa hình đã dựng (`gridH`) cho nhanh. Dùng chuỗi ngẫu nhiên riêng (`RF`) để cây cối, nhà cửa đã có trong thành phố không xê dịch. Mức Thấp vẽ 60% rừng gần (không đổ bóng) và 50% rừng xa (`forestDetail`; thứ tự cây đã xáo trộn, thân và tán của một cây luôn đi cùng nhau).
- **Động vật** (`SPECIES`, `HERDS`, `farmAnimals`): mỗi loài là một khối gộp sẵn (màu ghi vào đỉnh), vẽ chung một lần bằng `InstancedMesh`; mỗi khung đổi ma trận từng con: đi tới một chỗ ngẫu nhiên trong bãi, đứng gặm cỏ (cúi người), gà mổ thóc, vịt bơi vòng trên ao. Bật "giảm chuyển động" thì đứng yên.
- **Làng chài:** lấy theo Cửa Vạn, Vung Viêng. Nhà bè đặt trên phao thùng phuy, vách ván sơn màu nhạt, mái tôn hai dốc, cửa sổ có cánh chớp và sáng đèn ban đêm; cầu ván nối các nhà, lồng bè nuôi cá, thuyền thúng và thuyền gỗ chèo một mái. Nhà đứng yên nên được gộp còn vài lần vẽ, chỉ thuyền chuyển động.
- **Bầu trời:** shader tự viết, vẽ vào cubemap làm nền và làm ánh phản chiếu cho kính, mặt nước.
- **Ánh sáng:** một nguồn sáng có bóng đổ (mặt trời ban ngày, mặt trăng ban đêm). Vùng bóng đổ rộng hẹp theo khoảng cách camera, đổi theo bậc để bóng không nhấp nháy.
- **Vẽ nhanh:** các khối đứng yên của mọi công trình và các cây cầu được gộp chung theo vật liệu cho cả thành phố (khối nào có hoạt ảnh thì tự phát hiện và giữ riêng). Khối nhiều vật liệu (nhà có cửa sổ, biển tên) được tách theo vật liệu trước khi gộp. Việc gộp chạy lúc tải trang, sau khi đã tính vùng bấm và vị trí nhãn, nên thêm hay dời công trình rồi build lại vẫn đúng. Hộp bấm chọn để ẩn (tia bấm chọn vẫn trúng). Bộ phận chuyển động cùng nhau (ba cánh trên một tua-bin, cabin trên vòng quay, toa tàu lượn) được gộp theo vật liệu ngay trong nhóm đang chuyển động của chúng: lúc chạy thử hoạt ảnh, khối nào tự đổi vị trí so với nhóm cha là gốc chuyển động, các khối con đứng yên so với gốc thì gộp lại và vẫn chuyển động theo gốc. Toàn bộ mây vẽ trong một lần. Mức Thấp còn 348 lần vẽ mỗi khung hình (07/12/2026; trước đó 459, và 893 trước 06/12).
- **Bấm chọn:** mỗi công trình có một hộp bấm lớn (vô hình) bao trọn công trình, nên bấm vào khoảng trống quanh công trình vẫn chọn được. Hộp lớn bao cả khoảng trống (hộp của Cầu tàu vui chơi cao 25 đơn vị vì có vòng quay), nên khi tia bấm trúng từ hai hộp lớn trở lên, trang chọn công trình có khối thật gần camera nhất trên tia: khối đứng yên tính theo hộp sát của từng khối (tính lúc tải trang, trước khi gộp), khối chuyển động tính theo hình thật ở tư thế lúc bấm. Không công trình nào có khối thật trên tia thì chọn hộp lớn gần nhất. Đo bằng cách tô mỗi công trình một màu rồi đọc từng điểm ảnh (07/12/2026): ở góc máy của 29 công trình, số điểm chọn đúng tăng từ 93,6% lên 99,9%.
- **Ba mức chất lượng:**

  | Mức | Độ phân giải tối đa | Bóng đổ | Góc khuất | Quầng sáng | Khử răng cưa | Mưa |
  |---|---|---|---|---|---|---|
  | Cao | 2x | 4096 | Có | Có | MSAA 4x | 100% |
  | Vừa | 1,5x | 2048 | Không | Có | SMAA | 70% |
  | Thấp | 1x | 1024 | Không | Không | MSAA của trình duyệt | 45% |

  Mặc định là **Tự động**: máy vẽ bằng phần mềm, màn hình cảm ứng, cửa sổ có cạnh ngắn dưới 700 điểm ảnh và card Intel (trừ Intel Arc) bắt đầu ở mức Thấp; máy có từ 4 luồng xử lý trở xuống (`navigator.hardwareConcurrency`) bắt đầu ở mức Vừa; còn lại bắt đầu ở mức Cao. Sau đó nếu máy chạy dưới 34 hình mỗi giây trong hai lần đo liên tiếp (mỗi lần 2 giây) thì tự hạ một mức. Ngược lại, nếu chạy trên 55 hình mỗi giây trong ba lần đo liên tiếp, lúc camera không tự bay, thì tự nâng một mức, tới Cao (màn hình cảm ứng và cửa sổ nhỏ chỉ tới Vừa, máy vẽ bằng phần mềm thì không nâng). Shader của mức mới được biên dịch ở nền trước khi đổi: đo trên Intel Iris Xe, lúc đổi trang khựng khoảng 0,85 giây, không làm vậy thì 8–12 giây. Mức vừa tự nâng phải giữ được 45 hình mỗi giây; không thì trở về mức cũ, không hiện thông báo, và không thử lại trong lần mở trang đó. Tới mức Thấp mà vẫn dưới 34 thì giảm độ phân giải của hình 3D từng bậc: 85%, rồi 75% (chữ, nút HTML vẫn nét); trên 50 hình mỗi giây trong ba lần đo liên tiếp thì nâng lại một bậc độ phân giải; sau mỗi lần đổi chờ ít nhất 6 giây. Hai ngưỡng cách xa nhau để không nhảy qua lại, kể cả khi card nghẽn hoàn toàn ở số điểm ảnh. Khi độ phân giải dưới 100%, Cài đặt ghi thêm, ví dụ "Đang dùng mức thấp, độ phân giải 85%". Tự chọn một mức thì trở lại 100%.
- **Tôn trọng "giảm chuyển động" của hệ điều hành:** bỏ đoạn bay mở đầu, tắt chớp, cây, mây, vòng quay, thuyền đứng yên, mưa rơi chậm.

### Tham số trên đường dẫn

| Tham số | Tác dụng |
|---|---|
| `?q=high`, `?q=medium`, `?q=low` | Ép mức chất lượng, tắt tự nâng, tự hạ |
| `?nointro` | Bỏ màn chờ "Sắp lên sóng" và đoạn mở đầu |
| `?reduce` | Giả lập "giảm chuyển động" |
| `?sim` | Mở ở chế độ mô phỏng thay vì trực tiếp |
| `#<mã>` | Mở thẳng một công trình, ví dụ `#benh-vien` |

## 6. Kiểm thử

Thư mục `tests/` có hai kịch bản Playwright (Python). Thời tiết trong kiểm thử là số liệu GIẢ từ `tests/fixtures/openmeteo_hanoi.json`, không gọi mạng thật. Bộ này không chạy trong CI trên GitHub (quá nặng); chạy trên máy trước khi đẩy những thay đổi lớn.

- `test_full.py`: mở đầu; danh sách và cả 29 thẻ; mỗi mép vùng xem có công trình cách đúng 5 đơn vị; biểu tượng vẽ đủ hình; mọi phím tắt; chuyển trực tiếp và mô phỏng; giờ thật Việt Nam; bảng thời tiết, đổi nơi xem và gọi đúng toạ độ; mất mạng khi đã có và khi chưa có số liệu; thu phóng bằng con lăn trôi qua nhiều bước, không nhảy một lần; camera không ra ngoài vùng có công trình; bấm vào toà nhà trong cảnh 3D; bản tin đủ các phần, đúng tiêu đề, camera tới đúng công trình; bay qua đủ 29 điểm; tạm dừng khi người xem thao tác; đường dẫn `#benh-vien`; `?reduce`; nút mở sản phẩm và chặn liên kết không an toàn; bảng Giới thiệu (mở, đóng, liên kết an toàn, file HTML không chứa nguyên địa chỉ email); thẻ cư dân (đóng dấu, chọn lại không cộng lượt, bản tin không tính, mở lại trang, xoá, trình duyệt chặn lưu, điện thoại); các khung giao diện không đè nhau ở 7 cỡ màn hình (1440, 1180, 900, 700 và 390, 375, 360); máy không có WebGL; không có lỗi trong console.
- `test_shots.py`: chụp 8 khung cảnh (ngày, nhiều mây, mưa, giông, sương, hoàng hôn, bình minh, đêm).

Cách chạy: `pip install playwright && playwright install chromium`, build trước, rồi `python tests/test_full.py` (hoặc từng phần: `A` giao diện, `B` bản tin, `C` cỡ màn hình, `D` đường dẫn và mất mạng, `E` bản tiếng Anh, `K` kho bản tin cũ, `M` điện thoại, `N` không WebGL). Ảnh chụp nằm trong `tests/out/`.

Mặc định test vẽ bằng CPU (SwiftShader), rất chậm trên laptop và có thể hỏng vì quá thời gian chờ. Trên Windows có card đồ hoạ, chạy bằng card thật cho nhanh: `$env:GPU = '1'; python tests/test_full.py` (PowerShell).

**Đã thử ở đâu:** Chrome không giao diện trên Linux, vẽ bằng phần mềm (SwiftShader, không có card đồ họa). Tốc độ đo được ở đó không phản ánh máy thật. Ngày 01/12/2026 chạy thêm trên Windows bằng card đồ hoạ thật (Intel Iris Xe, Direct3D 11, chế độ `GPU=1`): đạt đủ 99/99 bài, hết dưới 2 phút. Đây là test tự động, chưa phải đo tốc độ khi người xem mở trang. Ngày 06/12/2026, sau khi thêm bảng Giới thiệu: 106/106 bài.

Ngày 05/12/2026 đo tốc độ trong cửa sổ Chrome thật 1440×900 trên Intel Iris Xe: mức Thấp khoảng 18–23 hình mỗi giây, mức Vừa khoảng 16; mức Cao chỉ đo ở chế độ không cửa sổ, khoảng 9. Nguyên nhân chính: mỗi khung hình vẽ khoảng 890 lần (cảnh và bóng đổ); ở mức Vừa và Cao, phần hậu kỳ (quầng sáng, khử răng cưa) còn nặng thêm với card tích hợp. Cùng ngày thử nhanh bằng Playwright trên WebKit 27.2 (máy tính và giả lập iPhone 13) và Firefox 159: mở được, các chức năng chính chạy đúng, không có lỗi. Không đo tốc độ trên hai trình duyệt này vì khi chạy không cửa sổ chúng vẽ bằng phần mềm.

Ngày 06/12/2026, sau khi gộp vật đứng yên toàn thành phố, đo lại cùng cách: mức Thấp còn 459 lần vẽ mỗi khung hình và đạt khoảng 38–40 hình mỗi giây (trước đó 20–29 khi đo xen kẽ cùng lúc); mức Vừa gần như không đổi, khoảng 14–17, vì nghẽn ở phần hậu kỳ. Phần còn lại chủ yếu là khoảng 190 khối có hoạt ảnh (tua-bin điện gió, trò chơi, đồng lúa…) chưa gộp được.

Ngày 07/12/2026, sau khi gộp bộ phận chuyển động cùng nhau: mức Thấp từ 459 còn 348 lần vẽ mỗi khung hình (Vừa 473 → 362, Cao 918 → 696), thời gian JavaScript mỗi khung từ khoảng 5,3 còn 4,1 ms. Đo trong cửa sổ Chrome thật 1440×900, xen kẽ bản cũ và mới: mức Thấp 27,0 → 27,5 hình mỗi giây, mức Vừa 13,7 → 14,4, tức là gần như không đổi trên Iris Xe. Cùng ngày, mức Thấp chỉ đạt khoảng 27 (thấp hơn số 38–40 hôm trước) và tụt dần khi máy nóng lên, nên phải đo xen kẽ sát nhau mới so được. Thử bật tắt từng phần cho thấy ở mức Thấp card nghẽn ở việc tô màu điểm ảnh: giảm số điểm ảnh còn một nửa mỗi chiều thì tăng rõ, ẩn mặt đất (một khối 360 nghìn tam giác phủ cả màn hình) cũng tăng rõ, còn tắt bóng đổ không đổi; JavaScript chỉ chiếm khoảng 4–7 ms mỗi khung. Giảm số lần vẽ vẫn có ích cho máy có CPU yếu (nhiều điện thoại).

Cũng ngày 07/12/2026, mức Vừa đổi cách khử răng cưa: bỏ MSAA 4 lớp trên bộ đệm half-float, thay bằng SMAA chạy sau bước chỉnh màu. Thử bật tắt từng phần cho thấy MSAA trên bộ đệm half-float là phần nặng nhất của mức Vừa (bỏ nó thì nhanh hơn khoảng 70%), còn quầng sáng tốn ít. SMAA cho hình gần như y hệt MSAA; FXAA nhanh hơn chút nhưng làm chữ trên biển hiệu hơi nhoè nên không chọn. Đo trong cửa sổ Chrome thật 1440×900, xen kẽ bản cũ và mới: mức Vừa từ 27,5 lên 37,2 hình mỗi giây ở màn hình 100%, từ 14,4 lên 20,7 ở màn hình 150%; mức Thấp không đổi (khoảng 47). Lần đo này máy chạy nhanh hơn hẳn lần buổi sáng (mức Thấp 47–49 so với 27): số đo trên laptop phụ thuộc nhiều vào lúc đo, chỉ nên so xen kẽ trong cùng một lần. File trang nặng thêm khoảng 60 KB vì SMAA nhúng hai ảnh tra cứu.

Ngày 09/12/2026, sau khi làm lại núi (rừng, hồ, trang trại, động vật), đo xen kẽ với bản trước: mức Thấp chậm hơn khoảng 3–14% tuỳ lần đo (máy nóng nguội làm số dao động mạnh), mức Vừa khoảng 8%; tải lần đầu thêm khoảng 0,2 giây; mức Thấp từ 371 lên 381 lần vẽ, từ khoảng 1,06 lên 1,25 triệu tam giác mỗi khung (kể cả lượt vẽ bóng). Đã thử làm lưới địa hình mịn hơn (giãn 1,05 thay vì 1,09): tốn thêm khoảng 15–18% hình mỗi giây ở mức Thấp mà nhìn gần như không khác, nên giữ lưới cũ.

Ngày 08/12/2026 đo thời gian tải, mỗi lần một trình duyệt mới chưa có bộ nhớ đệm shader (giống người xem lần đầu), cửa sổ 1440×900, Intel Iris Xe. Ở mức Vừa và Cao, bước "Chuẩn bị hình ảnh" trước đây biên dịch shader cho kiểu vẽ thẳng ra màn hình, trong khi hai mức này vẽ cảnh vào bộ đệm hậu kỳ, nên khung đầu phải biên dịch lại hết (77–80 chương trình shader thay vì 51–54). Sửa lại để biên dịch đúng loại: thời gian tới khi hiện thành phố ở mức Vừa từ khoảng 6,4 còn 3,3 giây, mức Cao từ 6,1 còn 3,2 giây; mức Thấp không đổi (khoảng 3,3 giây, 39 chương trình). Cùng lúc đo các bước tải trên máy tính (lần mở thứ hai): dựng địa hình khoảng 1,2 giây, dựng công trình 0,9, thả thuyền 0,5, thắp đèn 0,5, chuẩn bị hình ảnh 1,4. Điện thoại giả lập (CPU chậm 4 lần) mất khoảng 22 giây mới hiện thành phố.

Ngày 26/12/2026, việc dựng thành phố được chia nhỏ: `buildWorld` chạy liền quá 40 ms thì nghỉ một nhịp (`tired`, `rest` trong `src/world.js`) rồi làm tiếp đúng thứ tự cũ. Đo bằng Chromium 1366×768, mức Thấp, CPU giả lập chậm 4 lần, bốn lần mỗi bản, xen kẽ: lần đứng dài nhất từ 2,5–3,7 giây còn 1,0–1,5 giây. Ở tốc độ thường (năm lần mỗi bản, trung vị): mức Thấp 3,5 → 3,7 giây, mức Vừa 4,0 → 4,1 giây. Phần đứng còn lại là biên dịch shader và khung hình đầu tiên; đã thử chia nhỏ cả bước biên dịch nhưng bước đó lâu gần gấp đôi nên bỏ. Thêm vòng lặp dài vào `buildWorld` thì đặt `if (tired()) await rest();` trong vòng lặp đó.

Ngày 28/12/2026, phần cuối lúc mở trang trong `src/main.js` (nhãn và danh sách, bản đồ nhỏ, bầu trời, biên dịch shader) cũng có bốn nhịp nghỉ `await rest()`. Trước đó các việc này chạy liền một mạch. Đo với CPU giả lập chậm 4 lần, chín cặp xen kẽ: đoạn dài nhất trước khung hình đầu ngắn đi 19–72%, trung vị khoảng 38% (máy nóng nguội làm số dao động mạnh). Khung hình đầu tiên không ngắn đi và giờ thường là lần đứng dài nhất. Cảnh dựng xong giống hệt; ở tốc độ thường thời gian mở trang không khác rõ (sáu lần mỗi bản, trung vị 10,35 và 10,45 giây, đo lúc máy đang nóng và chạy chậm).

## 7. Giới hạn hiện tại

- **Chưa thật mượt trên card đồ hoạ tích hợp:** trên Intel Iris Xe mức Thấp đạt khoảng 27–49 hình mỗi giây tuỳ lúc (máy nóng thì tụt), mức Vừa khoảng 37 ở màn hình 100% và khoảng 21 ở màn hình 150% (số đo ở mục 6). Ở mức Thấp card nghẽn ở việc tô màu điểm ảnh, không còn ở số lần vẽ. Chưa thử trên iPhone, máy Mac hay card đồ hoạ rời thật; Safari và Firefox mới thử bằng Playwright (05/12/2026). Bộ test tự động đã chạy đạt trên card Intel Iris Xe (01/12/2026). Đã mở thử trên điện thoại Android thật; trước đó giao diện điện thoại chỉ được thử bằng giả lập màn hình trong Chrome.
- **Màn hình hẹp dưới 360 px chưa được hỗ trợ** (ví dụ iPhone SE đời đầu 320 px, màn ngoài Galaxy Z Fold): nút Giới thiệu bị cột nút bên phải che một phần, thẻ công trình đè lên thanh thời gian. Giữ nguyên vì máy cỡ này hiếm; bộ test kiểm từ 360 px trở lên.
- **Đã thử với dữ liệu Open-Meteo thật** trên Render (01/12/2026): Thanh đã so bảng thời tiết với một trang dự báo khác, số liệu ổn. Trước đó cách đọc số liệu được kiểm theo tài liệu của Open-Meteo và thử bằng số liệu giả cùng định dạng.
- Giờ mặt trời mọc, lặn là tính gần đúng (sai vài phút). Bầu trời được cách điệu, không mô phỏng vật lý.
- Thời tiết vẽ ra là cách điệu: cùng một mã "nhiều mây" thì cảnh 3D giống nhau ở mọi nơi; tuyết (hiếm ở các nơi trong danh sách) chỉ hiện chữ, không vẽ tuyết rơi.
- Mới gắn sản phẩm cho 5 trong 29 công trình (Quảng trường, Trường học, Khu làm việc, Cầu tàu vui chơi, Công viên giải trí); riêng Trường học có hai sản phẩm (Science Lab, Combina).

## 8. Bước tiếp theo

1. Chốt danh sách công trình, rồi gắn sản phẩm dần vào danh sách `products` của từng công trình.
