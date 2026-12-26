// =====================================================================
//  BẢN TIẾNG ANH (mở bằng ?lang=en; mọi giá trị khác là tiếng Việt)
//  Tiếng Việt là bản gốc, nằm nguyên trong từng file. Ở đây chỉ có bản dịch: 'chữ gốc': 'chữ tiếng Anh'.
//  Đổi một câu tiếng Việt ở file khác thì đổi cả khóa ở đây, không thì câu đó hiện tiếng Việt trong bản tiếng Anh (tests/test_full.py phần E bắt được).
//  {0}, {1}: chỗ điền tên, số. Lời giới thiệu tiếng Anh ở about.js, câu và link tiếng Anh của từng sản phẩm ở lots.js (trường en).
//  Bản tiếng Anh chỉ có các công trình đã có sản phẩm và không có bản tin, nên các chữ chỉ dùng cho hai phần đó không dịch.
// =====================================================================

// thẻ <script> đầu src/index.template.html đọc ?lang và đặt <html lang>; ở đây chỉ đọc lại (chạy bằng Node lúc build thì không có trang: tiếng Việt)
export const EN = typeof document !== 'undefined' && document.documentElement.lang === 'en';

export const DICT = {
  // ---- khung trang (index.template.html)
  "Bản đồ 3D của Thanh's City. Dùng nút Các điểm để duyệt bằng bàn phím.": "3D map of Thanh's City. Use the Projects button to browse with a keyboard.",
  'công trình': 'places', 'sản phẩm': 'projects',
  'Điều hướng': 'Navigation', 'Các điểm': 'Projects', 'Giới thiệu': 'About', 'Thẻ cư dân': 'Visitor card',
  'Thẻ cư dân: các công trình bạn đã ghé': 'Visitor card: the places you have visited',
  'Danh sách công trình': 'List of projects', 'Bay qua tất cả': 'Fly past all', 'Giới thiệu và liên hệ': 'About and contact',
  'Giờ': 'Time', 'Trực tiếp': 'Live', 'Thời tiết và địa điểm': 'Weather and location', 'Địa điểm': 'Location', 'Thời tiết': 'Weather',
  'Dữ liệu thời tiết:': 'Weather source:', '(CC BY 4.0). Giờ theo múi giờ Việt Nam.': '(CC BY 4.0). Times are Vietnam time (UTC+7).',
  'Về toàn cảnh': 'Back to the full view', 'Về toàn cảnh (H)': 'Back to the full view (H)', 'Cài đặt': 'Settings',
  'Chất lượng hình ảnh': 'Image quality', 'Tự động': 'Auto', 'Cao': 'High', 'Vừa': 'Medium', 'Thấp': 'Low',
  'Hiện nhãn công trình': 'Show project signs', 'Hiệu ứng chớp khi có giông': 'Lightning flashes in storms',
  'Máy đang bật chế độ giảm chuyển động nên chớp được tắt.': 'Your device asks for reduced motion, so flashes are off.',
  'Phím tắt': 'Keyboard shortcuts', 'Công trình trước, sau': 'Previous or next place', 'Chạy, dừng thời gian hoặc bản tin': 'Play or pause time',
  'Thời tiết mô phỏng': 'Simulated weather', 'Về trực tiếp': 'Back to live', 'Bay qua tất cả công trình': 'Fly past all projects',
  'Phóng to, thu nhỏ': 'Zoom in or out', 'Đóng, thoát': 'Close or exit',
  'Three.js (MIT), biểu tượng Lucide (ISC), phông Be Vietnam Pro và Barlow Condensed (SIL OFL 1.1). Thời tiết: Open-Meteo.com (CC BY 4.0).':
    'Three.js (MIT), Lucide icons (ISC), Be Vietnam Pro and Barlow Condensed fonts (SIL OFL 1.1). Weather: Open-Meteo.com (CC BY 4.0).',
  'Công trình trước': 'Previous place', 'Lại gần': 'Move closer', 'Công trình sau': 'Next place', 'Đóng': 'Close',
  'Phần trước': 'Previous stop', 'Tạm dừng': 'Pause', 'Phần sau': 'Next stop', 'Thoát bản tin': 'Stop the flight', 'Tiếp tục': 'Resume',
  'Bản đồ thu nhỏ. Bấm để bay tới chỗ đó.': 'Small map. Click to fly to a spot.', 'Bản đồ': 'Map',
  'Chạy thời gian': 'Play time', 'Dừng thời gian': 'Pause time', 'Bình minh': 'Sunrise', 'Hoàng hôn': 'Sunset', 'Giờ trong ngày': 'Time of day', 'Về trực tiếp (L)': 'Back to live (L)',
  'Kéo để di chuyển': 'Drag to move', 'Chuột phải để xoay': 'Right-drag to turn', 'Cuộn để phóng to': 'Scroll to zoom', 'Bấm vào biển tên để dùng thử': 'Click a sign to try a project',
  'Bỏ qua': 'Skip', 'Một thành phố, đồng lúa và biển đảo': 'A small 3D city. The signs mark my projects; the rest is scenery.',
  // ---- màn chờ
  "Thanh's City sắp lên sóng": "Thanh's City start screen", 'SẮP LÊN SÓNG': 'ON AIR SOON', "KÊNH THANH'S CITY ·": 'HANOI TIME', 'DẪN CHƯƠNG TRÌNH': 'WHO MADE THIS',
  'TRONG SỐ NÀY': 'PROJECTS', 'TRONG SỐ NÀY · {0} SẢN PHẨM': '{0} PROJECTS · PICK ONE', 'LÊN SÓNG ▸': 'EXPLORE THE CITY ▸',
  'Chào mừng trở lại · bạn đã ghé {0}/{1} công trình': 'Welcome back · you have visited {0} of {1} places',
  'Dựng xong sẽ bay tới {0}': 'Flying to {0} when ready', 'Dựng xong sẽ tự lên sóng': 'Starting when ready',
  'Đang chuẩn bị': 'Getting ready', 'Dựng bầu trời': 'Building the sky', 'Dựng địa hình': 'Shaping the land', 'Đổ nước biển và sông': 'Filling the sea and river', 'Trải đường và cầu': 'Laying roads and bridges',
  'Dựng công trình': 'Raising the buildings', 'Trồng cây': 'Planting trees', 'Thả thuyền': 'Launching boats', 'Thắp đèn': 'Lighting the lamps', 'Chuẩn bị hình ảnh': 'Preparing the picture',
  'Sẵn sàng': 'Ready', 'Sẵn sàng lên sóng': 'Ready', 'Có lỗi khi dựng thành phố. Hãy tải lại trang.': 'Something went wrong while building the city. Please reload the page.',
  // ---- không có WebGL
  'Trình duyệt này không chạy được bản đồ 3D': 'This browser cannot run the 3D map', "Thanh's City cần WebGL. Bạn vẫn xem được danh sách công trình bên dưới.": 'The map needs WebGL. You can still open every project from the list below.',
  'Sản phẩm đang mở': 'Projects',
  // ---- công trình đã có sản phẩm (lots.js); gắn sản phẩm vào công trình khác thì thêm tên, mô tả, nhóm của nó ở đây (build nhắc nếu quên)
  'Kinh tế': 'Business', 'Giáo dục': 'Education', 'Văn hóa và giải trí': 'Culture and leisure',
  'Quảng trường': 'Main square', 'Quảng trường lát đá ở trung tâm, có đài phun nước và quán cà phê ngoài trời.': 'A paved square in the city center, with a fountain and an outdoor cafe.',
  'Khu làm việc': 'Office district', 'Các tòa văn phòng hiện đại, mái phủ cây xanh.': 'Modern office blocks with green roofs.',
  'Trường học': 'School', 'Trường học xây gạch, sân bóng ở phía trước.': 'A brick school with a soccer field in front.',
  'Cầu tàu vui chơi': 'Amusement pier', 'Cầu tàu vươn ra biển với vòng quay và đu quay ngựa gỗ.': 'A pier over the sea with a Ferris wheel and a carousel.',
  'Công viên giải trí': 'Theme park', 'Tàu lượn siêu tốc, đu quay dây văng và tháp rơi tự do ở phía tây thành phố.': 'A roller coaster, a swing ride and a drop tower on the west side of the city.',
  // ---- thẻ công trình, giới thiệu, thẻ cư dân (ui.js, main.js)
  'Mở {0}': 'Open {0}', '+{0} sản phẩm': '+{0} projects', 'Thu gọn': 'Show less', 'Sản phẩm ở {0}': 'Projects at {0}', 'Liên hệ': 'Contact', 'Sản phẩm đang chạy ({0})': 'Projects ({0})',
  '{0} công trình': '{0} places', '{0} sản phẩm': '{0} projects', 'Đã ghé': 'Visited', 'Chưa ghé': 'Not visited',
  'THẺ CƯ DÂN': 'VISITOR CARD', 'công trình đã ghé': 'places visited', 'Dấu các công trình': 'Place stamps', 'Xoá lịch sử ghé thăm': 'Clear visit history', 'Bấm lần nữa để xoá hết': 'Click again to clear it all',
  '{0} lượt ghé · cấp ngày {1}': 'Visits: {0} · first visit {1}', 'Chưa có dấu nào. Bấm vào một công trình để đóng dấu đầu tiên.': 'No stamps yet. Click a sign on the map to get the first one.',
  '{0}: đã ghé {1} lượt, lần đầu {2} ngày {3}, gần nhất {4} ngày {5}': '{0}: visits {1}, first at {2} on {3}, latest at {4} on {5}', '{0}: chưa ghé': '{0}: not visited', '{0} · {1} lượt': '{0} · {1}×',
  'Thẻ chỉ lưu trong trình duyệt này của bạn, không gửi đi đâu.': 'The card is saved only in this browser and is never sent anywhere.',
  'Trình duyệt đang chặn lưu dữ liệu, nên các dấu chỉ còn tới khi đóng trang.': 'Your browser blocks saved data, so the stamps last until you close the page.',
  'Thẻ cư dân đã đủ {0}/{0} dấu': 'Visitor card complete: {0} of {0} stamps', 'Đã đóng dấu {0} vào thẻ cư dân ({1}/{2})': 'Stamped on your visitor card: {0} ({1} of {2})', 'Đã xoá lịch sử ghé thăm': 'Visit history cleared',
  // ---- bay qua các công trình
  'Toàn cảnh': 'Full view', 'Bay qua Thanh’s City': 'A flight over Thanh’s City', 'Hết chuyến bay': 'End of the flight', 'Đã bay qua tất cả công trình': 'That was every project',
  'Một vòng qua {0} công trình: thành phố, làng quê dưới chân núi và các đảo ngoài biển.': 'A round trip past the {0} places that hold my projects.',
  'Bấm vào bất kỳ công trình nào để xem lại.': 'Click any sign to see that project again.', 'Đã tạm dừng bản tin. Bấm nút phát để tiếp tục.': 'Flight paused. Press play to go on.',
  // ---- giờ, thời tiết (live.js, weather.js, sky.js)
  'Hà Nội': 'Hanoi', 'Hải Dương': 'Hai Duong', 'Hải Phòng': 'Hai Phong', 'Hạ Long': 'Ha Long', 'Huế': 'Hue', 'Đà Nẵng': 'Da Nang', 'TP. Hồ Chí Minh': 'Ho Chi Minh City', 'Cần Thơ': 'Can Tho',
  'Nắng': 'Sunny', 'Trời quang': 'Clear', 'Ít mây': 'Mostly clear', 'Có mây': 'Partly cloudy', 'Nhiều mây': 'Cloudy', 'Sương mù': 'Fog', 'Mưa': 'Rain', 'Giông': 'Storm',
  'Mưa phùn nhẹ': 'Light drizzle', 'Mưa phùn': 'Drizzle', 'Mưa phùn dày': 'Heavy drizzle', 'Mưa phùn lạnh': 'Freezing drizzle', 'Mưa nhỏ': 'Light rain', 'Mưa vừa': 'Moderate rain', 'Mưa to': 'Heavy rain',
  'Mưa lạnh': 'Freezing rain', 'Mưa lạnh to': 'Heavy freezing rain', 'Tuyết rơi nhẹ': 'Light snow', 'Tuyết rơi': 'Snow', 'Tuyết dày': 'Heavy snow', 'Hạt tuyết': 'Snow grains',
  'Mưa rào nhẹ': 'Light showers', 'Mưa rào': 'Showers', 'Mưa rào rất to': 'Violent showers', 'Mưa tuyết': 'Snow showers', 'Mưa tuyết to': 'Heavy snow showers',
  'Giông, mưa đá nhỏ': 'Storm, small hail', 'Giông mạnh': 'Severe storm', 'Giông, mưa đá to': 'Storm, large hail', 'Không rõ': 'Unknown',
  'Gió nhẹ': 'Light wind', 'Gió vừa': 'Moderate wind', 'Gió mạnh': 'Strong wind', 'Gió rất mạnh': 'Very strong wind',
  'Bắc': 'N', 'Đông Bắc': 'NE', 'Đông': 'E', 'Đông Nam': 'SE', 'Nam': 'S', 'Tây Nam': 'SW', 'Tây': 'W', 'Tây Bắc': 'NW',
  'CN': 'Sun', 'T2': 'Mon', 'T3': 'Tue', 'T4': 'Wed', 'T5': 'Thu', 'T6': 'Fri', 'T7': 'Sat',
  'Ban đêm': 'Night', 'Buổi sáng': 'Morning', 'Buổi trưa': 'Midday', 'Buổi chiều': 'Afternoon',
  'Hôm nay': 'Today', 'Mưa {0}%': 'Rain {0}%', 'Mặt trời mọc': 'Sunrise', 'Mặt trời lặn': 'Sunset', 'Mô phỏng': 'Simulated', 'Đang trực tiếp': 'Live now',
  'Đang xem giờ và thời tiết thật': 'Showing the real time and weather in Vietnam', 'Về giờ và thời tiết thật (L)': 'Back to the real time and weather (L)',
  'Đang lấy thời tiết ở {0}…': 'Getting the weather in {0}…', 'Trực tiếp ở {0}, số liệu lúc {1}': 'Live in {0}, measured at {1}', 'Chưa cập nhật được. Đang hiện số liệu lúc {0}.': 'Could not update. Showing data from {0}.',
  'Không lấy được thời tiết thật. Kiểm tra kết nối mạng; trang xem trước trên claude.ai cũng chặn việc này.': 'Could not get the real weather. Check your internet connection.',
  'Cảm giác như {0}°': 'Feels like {0}°', 'Độ ẩm': 'Humidity', 'Gió': 'Wind', 'Đang lấy thời tiết': 'Getting the weather', 'Chưa có thời tiết thật': 'No live weather yet',
  'Không cập nhật được thời tiết, đang hiện số liệu gần nhất.': 'Could not update the weather. Showing the latest data.',
  'Không lấy được thời tiết thật lúc này. Giờ vẫn chạy theo thời gian thực.': 'Could not get the real weather right now. The clock still shows the real time.',
  'Trực tiếp: giờ và thời tiết thật ở {0}': 'Live: real time and weather in {0}', 'Trực tiếp: giờ thật ở Việt Nam': 'Live: real time in Vietnam', 'Đang xem thời tiết ở {0}': 'Showing the weather in {0}',
  // ---- chất lượng hình ảnh
  ', độ phân giải {0}%': ', resolution {0}%', 'Đang dùng mức {0}{1}. Tự hạ khi máy chạy không mượt.': 'Using {0}{1}. Lowers itself if the page is not smooth.', 'Đang dùng mức {0}.': 'Using {0}.',
  'Đã giảm chất lượng hình ảnh để chạy mượt hơn': 'Image quality lowered to run more smoothly', 'Card đồ họa vừa bị ngắt. Hãy tải lại trang.': 'The graphics card was disconnected. Please reload the page.',
};

// tr('chữ gốc {0}', ...): bản tiếng Anh thì tra từ điển (không có thì giữ chữ gốc), rồi điền {0}, {1}… Trang tiếng Việt luôn ra đúng chữ gốc
export const tr = (s, ...a) => { const x = (EN && DICT[s]) || s; return a.length ? x.replace(/\{(\d)\}/g, (_, i) => a[i]) : x; };

// dịch chữ viết sẵn trong HTML: chữ hiện trên trang, nhãn cho trình đọc màn hình, chú thích khi rê chuột
export function translatePage() {
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) { const n = w.currentNode, s = n.nodeValue.trim(); if (DICT[s]) n.nodeValue = n.nodeValue.replace(s, () => DICT[s]); }
  for (const a of ['aria-label', 'title']) for (const e of document.querySelectorAll(`body [${a}]`)) e.setAttribute(a, tr(e.getAttribute(a)));
}

// các liên kết đổi ngôn ngữ: giữ nguyên tham số khác và #mã đang mở; tính lúc bấm vì #mã đổi theo công trình đang xem
export function wireLangSwitch() {
  const url = () => { const u = new URL(location.href); if (EN) u.searchParams.delete('lang'); else u.searchParams.set('lang', 'en'); return u.href; };
  for (const a of document.querySelectorAll('a.lang')) {
    if (EN) { a.textContent = 'Tiếng Việt'; a.lang = a.hreflang = 'vi'; }
    a.href = url(); for (const ev of ['click', 'auxclick', 'contextmenu']) a.addEventListener(ev, () => { a.href = url(); });
  }
}
