# CLAUDE.md

Hướng dẫn cho Claude Code khi làm việc với repo này.

## Cách làm việc với Thanh

- Trả lời Thanh bằng tiếng Việt.
- Khi đổi cách làm về kỹ thuật (thư viện, công cụ, cách build, cấu trúc), giải thích lý do.
- Chỉ sửa đúng phần được nhờ. Không tự ý đổi phần Thanh không nhờ; thấy chỗ nên sửa thì nói ra và hỏi trước.
- Bản tin trong `news/today.json` phải do Thanh viết. Không tự viết tin, không bịa việc Thanh đã làm. Có thể giúp sửa định dạng hoặc lỗi build khi được nhờ.

## Dự án

Thanh's City là trang web tĩnh: một thành phố 3D thu nhỏ (Three.js) trình bày như màn hình dự báo thời tiết trên bản tin truyền hình. Mỗi công trình là chỗ để sau này gắn một sản phẩm của Thanh. esbuild đóng gói mọi thứ (mã, CSS, phông, biểu tượng) thành một file `dist/index.html` mở trực tiếp được. Lần gọi mạng duy nhất là xin thời tiết từ Open-Meteo.

Tài liệu chi tiết: `docs/FEATURES.md` (màn hình, điều khiển, 29 công trình), `docs/ARCHITECTURE.md` (cấu trúc, luồng build, gắn sản phẩm), `docs/NEWS.md` (bản tin), `docs/DEPLOY.md` (Render).

## Cấu trúc thư mục

```
README.md              giới thiệu bằng tiếng Anh (cho người đọc bên ngoài)
README.vi.md           bản tiếng Việt của README
.github/workflows/build.yml  CI: npm ci, npm run build, npm run check
assets/fonts/          phông Be Vietnam Pro (nhúng vào HTML khi build)
docs/                  FEATURES.md, ARCHITECTURE.md, NEWS.md, DEPLOY.md
docs/images/           ảnh chụp dùng trong README
licenses/              giấy phép bên thứ ba
news/today.json        bản tin hằng ngày (Thanh viết)
src/                   mã trang: main.js, world.js, lots.js, layout.js, live.js, sun.js, sky.js,
                       weather.js, rig.js, post.js, ui.js, ui.css, index.template.html
src/*.gen.js           TỰ SINH khi build (không nằm trong git)
tests/                 test_full.py, test_shots.py (Playwright, Python); fixtures/ là số liệu GIẢ
tools/                 build.mjs (build), check_layout.mjs (kiểm tra bố cục)
dist/index.html        kết quả build (không nằm trong git; Render tự build)
```

Các script trong `tools/` được chạy từ thư mục gốc qua `npm run ...`: `import` dùng `../src/...`, còn đường dẫn đọc/ghi file tính từ thư mục gốc.

## Lệnh

Node 26 (`.nvmrc`; `engines` cho phép `>=22 <27`).

```sh
npm install          # cài gói
npm run build        # kiểm tra news/today.json, build ra dist/index.html
npm run check        # công trình có đè lên đường, sông, biển không (hiện báo 5 chỗ, cả 5 là cố ý)
pip install playwright && playwright install chromium   # một lần, để chạy kiểm thử
python tests/test_full.py    # kiểm thử chức năng (build trước); có thể chạy từng phần: A, B, C, D, M, N
python tests/test_shots.py   # chụp 8 khung cảnh vào tests/out/
```

CI chỉ chạy build và check, không chạy Playwright.

## Quy tắc

- Không bao giờ sửa `dist/` hay `src/*.gen.js` bằng tay. Sửa nguồn (`src/`, `news/today.json`, `tools/build.mjs`) rồi build lại.
- Quy trình: sửa và thử trên máy (`npm run build`, mở `dist/index.html`) → đẩy lên GitHub → Render tự deploy. Không thử nghiệm trên bản đang chạy. Bản lỗi thì `git revert` rồi đẩy lại.
- Thay đổi chỉ là sắp xếp hoặc tài liệu thì `dist/index.html` phải giống hệt từng byte trước và sau (so SHA-256).
- Giữ dòng ghi nguồn Open-Meteo trên trang (CC BY 4.0, dịch vụ miễn phí chỉ cho mục đích phi thương mại).
- Thêm thay đổi đáng kể vào mục "Chưa phát hành" trong `CHANGELOG.md`.
