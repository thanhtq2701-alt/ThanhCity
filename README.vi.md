<p align="right"><a href="README.md">English</a> | <b>Tiếng Việt</b></p>

# Thanh's City

[![Build](https://github.com/thanhtq2701-alt/ThanhCity/actions/workflows/build.yml/badge.svg)](https://github.com/thanhtq2701-alt/ThanhCity/actions/workflows/build.yml)

[Xem trực tiếp](https://thanhcity.onrender.com/) · [Tính năng](docs/FEATURES.md) · [Kiến trúc](docs/ARCHITECTURE.md) · [Đưa lên mạng](docs/DEPLOY.md)

![Toàn cảnh Thanh's City buổi sáng](docs/images/hero.jpg)

Một thành phố 3D thu nhỏ của riêng Thanh, chạy trên trình duyệt, trình bày theo kiểu màn hình dự báo thời tiết trên bản tin truyền hình. Mỗi công trình là một "chỗ" để gắn các sản phẩm thật của Thanh. Khung thành phố được dựng trước, sản phẩm được ghép vào sau, từng chỗ một.

**Trạng thái (21/12/2026):** bản 1.3. Có 29 công trình bấm được, **đã gắn 6 sản phẩm**: Cờ Chill, Science Lab, Combina, Quote Sim, Dual Face, The Oval. Giờ và thời tiết chạy theo thời gian thực. Bản tin tuần đọc từ file `news/today.json`; bản tin thật đầu tiên đăng ngày 20/12/2026.

**Ai làm gì:** Thanh lên ý tưởng, chỉ đạo, chọn phong cách, chủ đề bản tin thời tiết, nền, bố cục và hình minh họa, đặt lộ trình, viết bản tin tuần và quyết định thay đổi nào được đưa vào. Claude Code viết phần lớn mã, bài kiểm thử và tài liệu; Thanh không dùng công cụ AI nào khác ở đây. The Oval bắt đầu từ một nhóm hackathon 5 người. Chưa có ai ngoài dự án đọc lại mã.

## Ý tưởng

Thành phố kiểu châu Âu nằm trong một thung lũng nhìn ra biển. Phía bắc là đồng lúa và làng quê Việt Nam nằm dưới chân núi, không sát phố. Hai bên là núi chạy ra tới biển. Ngoài khơi có quần đảo đá vôi, làng chài và đảo nghỉ dưỡng. Mỗi công trình sau này sẽ dẫn tới một sản phẩm cụ thể, ví dụ Cờ Chill đặt trong một quán cà phê dạy cờ.

Bản đồ nhỏ bao quanh các công trình: mép nào cũng có một công trình cách mép đúng 5 đơn vị. Camera đi được trong vùng đó và xa thêm về phía bắc, tới hồ, đồi ngắm cảnh và trang trại dưới chân núi. Bên ngoài chỉ còn núi và biển làm nền, camera không đi ra đó được.

<p align="center">
  <img src="docs/images/interface.jpg" alt="Giao diện kiểu bản tin thời tiết">
  <br><sub>Giao diện kiểu màn hình bản tin thời tiết.</sub>
</p>

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/images/bay.jpg" alt="Vịnh đảo đá lúc hoàng hôn"><br><sub>Vịnh đảo đá lúc hoàng hôn</sub></td>
    <td align="center" width="33%"><img src="docs/images/city-center.jpg" alt="Khu trung tâm ban ngày"><br><sub>Khu trung tâm ban ngày</sub></td>
    <td align="center" width="33%"><img src="docs/images/village-night.jpg" alt="Làng chài ban đêm"><br><sub>Làng chài ban đêm</sub></td>
  </tr>
</table>

## Chạy trên máy

Cần Node 26 (ghi trong `.nvmrc`); Node 22 cũng build được.

```sh
npm install
npm run build
```

Rồi mở `dist/index.html` bằng trình duyệt (không cần server). Trang cần WebGL 2.

## Các lệnh

| Lệnh | Tác dụng |
|---|---|
| `npm run build` | Kiểm tra `news/today.json`, đóng gói mọi thứ thành `dist/index.html` |
| `npm run check` | Kiểm tra công trình có đè lên đường, sông, biển không |
| `python tests/test_full.py` | Kiểm thử chức năng (Playwright, build trước) |
| `python tests/test_shots.py` | Chụp 8 khung cảnh vào `tests/out/` |

Cài Playwright cho kiểm thử: `pip install playwright && playwright install chromium`.

## Tài liệu

- [docs/FEATURES.md](docs/FEATURES.md): màn hình, chế độ trực tiếp và mô phỏng, điều khiển, 29 công trình và mã của chúng.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): cấu trúc thư mục, luồng build, cách gắn sản phẩm, cách sửa thành phố, kỹ thuật, tham số trên đường dẫn, kiểm thử, giới hạn hiện tại.
- [docs/NEWS.md](docs/NEWS.md): bản tin tuần, định dạng `news/today.json` và các quy tắc kiểm tra khi build.
- [docs/DEPLOY.md](docs/DEPLOY.md): đưa lên Render, quy trình máy → GitHub → Render, quay lại bản cũ, giới hạn của Open-Meteo.
- [CHANGELOG.md](CHANGELOG.md): các thay đổi theo phiên bản.

## Bản quyền

© 2026 Trần Quốc Thanh. All rights reserved.

Các thành phần bên thứ ba giữ giấy phép riêng:

| Thành phần | Giấy phép | File |
|---|---|---|
| three.js 0.170 | MIT | `licenses/three.js-MIT.txt` |
| Biểu tượng Lucide | ISC | `licenses/lucide-ISC.txt` |
| Phông Be Vietnam Pro | SIL Open Font License 1.1 | `licenses/BeVietnamPro-OFL.txt` |
| Phông Barlow Condensed | SIL Open Font License 1.1 | `licenses/BarlowCondensed-OFL.txt` |
| Số liệu thời tiết Open-Meteo | CC BY 4.0 (ghi nguồn trên trang) | |
