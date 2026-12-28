# Đưa lên mạng

Trang được build thành một file `dist/index.html` (kèm `dist/preview.jpg`, ảnh xem trước khi chia sẻ link) và đưa lên Render dưới dạng Static Site. Thư mục `dist/` không nằm trong git: Render tự build lại từ mã nguồn mỗi lần có commit mới.

Tài liệu liên quan: [ARCHITECTURE.md](ARCHITECTURE.md) (luồng build), [NEWS.md](NEWS.md) (bản tin tuần).

---

## 1. Quy trình

Quy trình nên giữ: sửa và thử trên máy (VS Code) → mở pull request → chỉ deploy bản đã thử ổn. Mọi thay đổi đều qua pull request, không đẩy thẳng lên `main`.

1. **Trên máy:** tạo nhánh mới (`git switch -c <tên-nhánh>`), sửa mã hoặc `news/today.json`, chạy `npm run build`, mở `dist/index.html` bằng trình duyệt để xem. Dời công trình thì chạy thêm `npm run check`. Xong thì commit.
2. **GitHub:** đẩy nhánh lên (`git push -u origin <tên-nhánh>`), bấm **Compare & pull request** trên GitHub để mở pull request vào `main`. CI trong `.github/workflows/build.yml` chạy `npm ci`, `npm run build`, `npm run check` trên pull request; nếu đỏ thì sửa trên nhánh rồi đẩy lại.
3. **Merge:** CI xanh thì merge pull request vào `main`, rồi xoá nhánh trên GitHub. Trên máy: `git switch main`, `git pull`, `git branch -d <tên-nhánh>`.
4. **Render:** tự build và deploy khi `main` có commit mới.

Repo công khai từ 28/12/2026. Nhánh `main` được khoá bằng ruleset tên `main` (Settings → Rules → Rulesets): chỉ vào qua pull request, mục kiểm `build` phải xanh, không force push, không xoá nhánh.

Không sửa thử trực tiếp trên bản đang chạy.

## 2. Cài đặt Render

**Render (Static Site):** Build Command `npm install && npm run build`, Publish Directory `dist`.

**Ảnh xem trước khi chia sẻ link:** Render đăng cả thư mục `dist/`, nên `preview.jpg` có ở `https://thanhcity.onrender.com/preview.jpg`. Muốn đổi ảnh thì thay `docs/images/hero.jpg` (khác cỡ thì sửa cả `og:image:width`, `og:image:height` trong `src/index.template.html`). Facebook giữ bản xem trước cũ một thời gian: sau khi deploy, mở Sharing Debugger của Facebook (https://developers.facebook.com/tools/debug/), dán địa chỉ trang và bấm "Scrape Again".

**Gửi link cho người đọc tiếng Anh:** dùng `https://thanhcity.onrender.com/en/` khi đăng hay nhắn tin, vì bản xem trước của link này bằng tiếng Anh. Mở ra thì tới `?lang=en`.

**Phiên bản Node:** dự án dùng Node 26 (LTS). File `.nvmrc` chỉ ghi số bản chính `26`, nên Render và CI tự lấy bản vá mới nhất của dòng 26. Trường `engines` trong `package.json` cho phép `>=22 <27` (có giới hạn trên, vì tài liệu Render cảnh báo khoảng không có giới hạn trên sẽ luôn lấy bản Node mới nhất). Theo tài liệu Render (https://render.com/docs/node-version), Render đọc phiên bản theo thứ tự: biến môi trường `NODE_VERSION` trên Dashboard, file `.node-version`, file `.nvmrc`, rồi `engines` trong `package.json`. Nếu không ghi gì, Render dùng bản mặc định của nó (24.22.1 với dịch vụ tạo từ 21/10/2026).

Lưu ý: tài liệu Render không có danh sách phiên bản được hỗ trợ và không nói rõ thứ tự trên có áp dụng cho Static Site hay không. Ở lần deploy đầu, mở log build trên Render và kiểm tra dòng báo phiên bản Node là 26.x.

**Nếu Render không cài được Node 26:** đặt biến môi trường `NODE_VERSION=22` trong Dashboard của dịch vụ (biến này được ưu tiên hơn `.nvmrc`). Đã có người kiểm: Node 22.23.5 build ra `dist/index.html` đúng từng byte như Node 26 (SHA-256 `cda6e21c70455861dc8f5ff061a3ec27a63c515a4d3ba038e199205f927a1d99`).

## 3. Quay lại bản cũ

Nếu bản mới có lỗi: tạo nhánh mới từ `main`, chạy `git revert <commit lỗi>` trên nhánh đó, rồi đi qua pull request như mục 1. Merge xong, Render build lại bản cũ. Nếu commit lỗi là commit merge của một pull request, dùng `git revert -m 1 <commit merge>`. Không sửa thử trực tiếp trên bản đang chạy.

## 4. Giới hạn của Open-Meteo

Thời tiết thật lấy từ [Open-Meteo](https://open-meteo.com/).

Open-Meteo không cần khóa API nên trong mã không có gì bí mật. Theo điều khoản của họ, dịch vụ miễn phí cho mục đích phi thương mại, và số liệu theo giấy phép CC BY 4.0 nên phải ghi nguồn; trang đã ghi nguồn kèm liên kết trong bảng thời tiết và trong Cài đặt.

Vì vậy:

- Không gỡ dòng ghi nguồn Open-Meteo trong bảng thời tiết và trong Cài đặt.
- Nếu trang được dùng cho mục đích thương mại, phải xem lại điều khoản của Open-Meteo trước (gói miễn phí không áp dụng cho trường hợp đó).

Thời tiết thật chỉ chạy khi trang được mở từ máy hoặc từ một trang web thường như Render. Bản xem trước trên claude.ai bị chặn gọi ra ngoài nên ở đó chỉ có giờ thật.
