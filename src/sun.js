// Giờ mặt trời mọc, lặn theo vị trí và ngày (công thức xấp xỉ của NOAA, sai số vài phút),
// và cách đổi giờ thật sang "giờ bầu trời" mà sky.js dùng (mọc 6:00, lặn 18:00).
const rad = Math.PI / 180;

function dayOfYear(y, m, d) { return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 86400000) + 1; }

// y, m, d: ngày theo giờ địa phương; tz: số giờ lệch so với UTC (Việt Nam: 7)
// trả về { sunrise, sunset, noonElev } (giờ thập phân theo giờ địa phương, độ cao mặt trời lúc trưa tính bằng độ)
export function solarTimes(lat, lon, y, m, d, tz = 7) {
  const g = 2 * Math.PI / 365 * (dayOfYear(y, m, d) - 1);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const c = Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(decl)) - Math.tan(lat * rad) * Math.tan(decl);
  const ha = Math.acos(Math.min(1, Math.max(-1, c))) / rad;
  const noon = (720 - 4 * lon - eq) / 60 + tz;
  return { sunrise: noon - ha * 4 / 60, sunset: noon + ha * 4 / 60, noonElev: 90 - Math.abs(lat - decl / rad) };
}

// giờ thật (0..24) -> giờ bầu trời: ban ngày kéo giãn về 6..18, ban đêm về 18..30
export function skyHour(h, rise, set) {
  if (h >= rise && h <= set) return 6 + (h - rise) / (set - rise) * 12;
  const nightLen = 24 - (set - rise), t = h > set ? h - set : h + 24 - set;
  return (18 + t / nightLen * 12) % 24;
}

// giờ hiện tại ở múi giờ tz: { y, m, d, hour }
export function nowAt(tz = 7, ms = Date.now()) {
  const t = new Date(ms + tz * 3600000);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), wd: t.getUTCDay(), hour: t.getUTCHours() + t.getUTCMinutes() / 60 + t.getUTCSeconds() / 3600 };
}
