# Đưa lên mạng

Trang được build thành một file `dist/index.html` và đưa lên Render dưới dạng Static Site. Thư mục `dist/` không nằm trong git: Render tự build lại từ mã nguồn mỗi lần có commit mới.

Tài liệu liên quan: [ARCHITECTURE.md](ARCHITECTURE.md) (luồng build), [NEWS.md](NEWS.md) (bản tin hằng ngày).

---

## 1. Quy trình

Quy trình nên giữ: sửa và thử trên máy (VS Code) → đẩy lên GitHub → chỉ deploy bản đã thử ổn.

1. **Trên máy:** sửa mã hoặc `news/today.json`, chạy `npm run build`, mở `dist/index.html` bằng trình duyệt để xem. Dời công trình thì chạy thêm `npm run check`.
2. **GitHub:** đẩy lên nhánh `main` (hoặc mở pull request vào `main`). CI trong `.github/workflows/build.yml` chạy `npm ci`, `npm run build`, `npm run check`; nếu đỏ thì sửa trước khi deploy.
3. **Render:** tự build và deploy khi `main` có commit mới.

Không sửa thử trực tiếp trên bản đang chạy.

## 2. Cài đặt Render

**Render (Static Site):** Build Command `npm install && npm run build`, Publish Directory `dist`.

**Phiên bản Node:** dự án dùng Node 26 (LTS). File `.nvmrc` chỉ ghi số bản chính `26`, nên Render và CI tự lấy bản vá mới nhất của dòng 26. Trường `engines` trong `package.json` cho phép `>=22 <27` (có giới hạn trên, vì tài liệu Render cảnh báo khoảng không có giới hạn trên sẽ luôn lấy bản Node mới nhất). Theo tài liệu Render (https://render.com/docs/node-version), Render đọc phiên bản theo thứ tự: biến môi trường `NODE_VERSION` trên Dashboard, file `.node-version`, file `.nvmrc`, rồi `engines` trong `package.json`. Nếu không ghi gì, Render dùng bản mặc định của nó (24.22.1 với dịch vụ tạo từ 21/10/2026).

Lưu ý: tài liệu Render không có danh sách phiên bản được hỗ trợ và không nói rõ thứ tự trên có áp dụng cho Static Site hay không. Ở lần deploy đầu, mở log build trên Render và kiểm tra dòng báo phiên bản Node là 26.x.

**Nếu Render không cài được Node 26:** đặt biến môi trường `NODE_VERSION=22` trong Dashboard của dịch vụ (biến này được ưu tiên hơn `.nvmrc`). Đã có người kiểm: Node 22.23.5 build ra `dist/index.html` đúng từng byte như Node 26 (SHA-256 `cda6e21c70455861dc8f5ff061a3ec27a63c515a4d3ba038e199205f927a1d99`).

## 3. Quay lại bản cũ

Nếu bản mới có lỗi: `git revert <commit lỗi>` rồi đẩy lên GitHub, Render build lại bản cũ. Không sửa thử trực tiếp trên bản đang chạy.

## 4. Giới hạn của Open-Meteo

Thời tiết thật lấy từ [Open-Meteo](https://open-meteo.com/).

Open-Meteo không cần khóa API nên trong mã không có gì bí mật. Theo điều khoản của họ, dịch vụ miễn phí cho mục đích phi thương mại, và số liệu theo giấy phép CC BY 4.0 nên phải ghi nguồn; trang đã ghi nguồn kèm liên kết trong bảng thời tiết và trong Cài đặt.

Vì vậy:

- Không gỡ dòng ghi nguồn Open-Meteo trong bảng thời tiết và trong Cài đặt.
- Nếu trang được dùng cho mục đích thương mại, phải xem lại điều khoản của Open-Meteo trước (gói miễn phí không áp dụng cho trường hợp đó).

Thời tiết thật chỉ chạy khi trang được mở từ máy hoặc từ một trang web thường như Render. Bản xem trước trên claude.ai bị chặn gọi ra ngoài nên ở đó chỉ có giờ thật.
