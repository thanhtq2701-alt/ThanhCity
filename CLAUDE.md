# CLAUDE.md

Hướng dẫn cho Claude Code khi làm việc với repo này.

## Cách làm việc với Thanh

- Trả lời Thanh bằng tiếng Việt.
- Khi đổi cách làm về kỹ thuật (thư viện, công cụ, cách build, cấu trúc), giải thích lý do.
- Chỉ sửa đúng phần được nhờ. Không tự ý đổi phần Thanh không nhờ; thấy chỗ nên sửa thì nói ra và hỏi trước.
- Bản tin trong `news/today.json` phải do Thanh viết. Không tự viết tin, không bịa việc Thanh đã làm. Có thể giúp sửa định dạng hoặc lỗi build khi được nhờ.

## Dự án

Thanh's City là trang web tĩnh: một thành phố 3D thu nhỏ (Three.js) trình bày như màn hình dự báo thời tiết trên bản tin truyền hình. Mỗi công trình là chỗ để gắn các sản phẩm của Thanh, mỗi công trình chứa được nhiều sản phẩm. esbuild đóng gói mọi thứ (mã, CSS, phông, biểu tượng) thành một file `dist/index.html` mở trực tiếp được. Lần gọi mạng duy nhất là xin thời tiết từ Open-Meteo.

Tài liệu chi tiết: `docs/FEATURES.md` (màn hình, điều khiển, 29 công trình), `docs/ARCHITECTURE.md` (cấu trúc, luồng build, gắn sản phẩm), `docs/NEWS.md` (bản tin), `docs/DEPLOY.md` (Render), `docs/ROADMAP.md` (lộ trình dài hạn).

## Cấu trúc thư mục

```
README.md              giới thiệu bằng tiếng Anh (cho người đọc bên ngoài)
README.vi.md           bản tiếng Việt của README
.github/workflows/build.yml  CI: npm ci, npm run build, npm run check
assets/fonts/          phông Be Vietnam Pro (nhúng vào HTML khi build)
docs/                  FEATURES.md, ARCHITECTURE.md, NEWS.md, DEPLOY.md, ROADMAP.md
docs/images/           ảnh chụp dùng trong README
licenses/              giấy phép bên thứ ba
news/today.json        bản tin tuần (Thanh viết, đăng Chủ nhật)
news/archive/          các số cũ, YYYY-MM-DD.json: chép today.json sang đây trước khi viết số mới
src/                   mã trang: main.js, world.js, lots.js, about.js, en.js (tiếng Anh), layout.js, live.js, sun.js,
                       sky.js, weather.js, rig.js, post.js, ui.js, ui.css, index.template.html
src/*.gen.js           TỰ SINH khi build (không nằm trong git)
tests/                 test_full.py, test_shots.py (Playwright, Python); fixtures/ là số liệu GIẢ
tools/                 build.mjs (build), check_layout.mjs (kiểm tra bố cục)
dist/index.html        kết quả build (không nằm trong git; Render tự build)
dist/preview.jpg       ảnh xem trước khi chia sẻ link, build chép từ docs/images/hero.jpg
```

Các script trong `tools/` được chạy từ thư mục gốc qua `npm run ...`: `import` dùng `../src/...`, còn đường dẫn đọc/ghi file tính từ thư mục gốc.

## Lệnh

Node 26 (`.nvmrc`; `engines` cho phép `>=22 <27`).

```sh
npm install          # cài gói
npm run build        # kiểm tra news/today.json, build ra dist/index.html
npm run check        # công trình có đè lên đường, sông, biển không (hiện báo 5 chỗ, cả 5 là cố ý)
pip install playwright && playwright install chromium   # một lần, để chạy kiểm thử
python tests/test_full.py    # kiểm thử chức năng (build trước); có thể chạy từng phần: A, B, C, D, E, K, M, N
python tests/test_shots.py   # chụp 8 khung cảnh vào tests/out/
```

CI chỉ chạy build và check, không chạy Playwright.

## Quy tắc

- Không bao giờ sửa `dist/` hay `src/*.gen.js` bằng tay. Sửa nguồn (`src/`, `news/today.json`, `tools/build.mjs`) rồi build lại.
- Quy trình: mọi thay đổi đều qua pull request, không đẩy thẳng lên `main`. Tạo nhánh mới → sửa và thử trên máy (`npm run build`, mở `dist/index.html`) → commit → đẩy nhánh lên → mở PR vào `main` trên GitHub → CI xanh → merge → xoá nhánh (trên GitHub và trên máy) → Render tự deploy. Không thử nghiệm trên bản đang chạy. Bản lỗi thì `git revert` trên một nhánh mới rồi cũng đi qua PR.
- Repo công khai từ 28/12/2026: mọi thứ đẩy lên, kể cả mô tả PR, ai cũng đọc được. `main` được khoá bằng ruleset trên GitHub: chỉ vào qua PR, mục kiểm `build` phải xanh, không force push.
- Tiêu đề commit và PR viết bằng tiếng Anh, ngắn, nói đúng thay đổi đó làm gì (ví dụ `docs: add roadmap`, `feat: …`, `fix: …`), không đặt theo số phiên bản. Không ghi tên Claude trong commit hay PR (không `Co-Authored-By`, không "Generated with Claude Code").
- Thay đổi chỉ là sắp xếp hoặc tài liệu thì `dist/index.html` phải giống hệt từng byte trước và sau (so SHA-256).
- Giữ dòng ghi nguồn Open-Meteo trên trang (CC BY 4.0, dịch vụ miễn phí chỉ cho mục đích phi thương mại).
- Thêm thay đổi đáng kể vào mục "Chưa phát hành" trong `CHANGELOG.md`.

## Việc đang dở

Chi tiết trong `docs/ROADMAP.md`. Tóm tắt:

- Hướng chính: những trang luyện tập chỉ ra đúng chỗ mình sai (cờ tướng, Toán, lập trình). Mỗi lúc chỉ làm một sản phẩm mới; không đặt số lượng (mục tiêu 20–30 sản phẩm đã bỏ 12/12/2026).
- Thứ tự: cho đội cờ nhí dùng thử Cờ Chill → Luyện đề đánh giá năng lực, tư duy → các sản phẩm tiếp theo trong lộ trình.
- Danh sách 290 sản phẩm nằm trong file Excel Thanh giữ, có thông tin cá nhân, không đưa vào repo. Đã duyệt 10 mục; mức A–Z của các mục khác chỉ là gợi ý.
- Mỗi sản phẩm là một trang riêng, không dùng chung đăng nhập, cơ sở dữ liệu hay theo dõi người dùng. Bộ máy dùng chung đang hoãn.
- Trang chưa thật mượt trên card tích hợp: Intel Iris Xe đạt khoảng 27–49 hình mỗi giây ở mức Thấp tuỳ lúc (máy nóng thì tụt); mức Vừa (khử răng cưa SMAA từ 07/12/2026) khoảng 37 ở màn hình 100%, 21 ở màn hình 150%. Ở chế độ Tự động, mức Thấp mà vẫn chậm thì tự giảm độ phân giải 3D (85%, 75%). Mức Thấp còn 348 lần vẽ mỗi khung (07/12/2026) và nghẽn ở việc tô màu điểm ảnh, không còn ở số lần vẽ. Card Intel bắt đầu ở mức Thấp. Thay đổi về hiệu năng: đề xuất trước, chờ Thanh duyệt rồi mới sửa.
