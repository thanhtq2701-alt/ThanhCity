// Thời tiết thật từ Open-Meteo (miễn phí cho mục đích phi thương mại, dữ liệu theo giấy phép CC BY 4.0,
// phải ghi nguồn kèm liên kết ở chỗ hiển thị). Không cần khóa API nên không có gì bí mật trong mã nguồn.
import { tr } from './en.js';

export const SOURCE = { name: 'Open-Meteo.com', url: 'https://open-meteo.com/' };
export const TZ = 7;   // mọi địa điểm trong danh sách đều ở Việt Nam (UTC+7)

export const LOCATIONS = [
  { id: 'ha-noi', name: 'Hà Nội', lat: 21.0285, lon: 105.8542 },
  { id: 'hai-duong', name: 'Hải Dương', lat: 20.9373, lon: 106.3146 },
  { id: 'hai-phong', name: 'Hải Phòng', lat: 20.8449, lon: 106.6881 },
  { id: 'ha-long', name: 'Hạ Long', lat: 20.9712, lon: 107.0448 },
  { id: 'hue', name: 'Huế', lat: 16.4637, lon: 107.5909 },
  { id: 'da-nang', name: 'Đà Nẵng', lat: 16.0544, lon: 108.2022 },
  { id: 'tp-hcm', name: 'TP. Hồ Chí Minh', lat: 10.7769, lon: 106.7009 },
  { id: 'can-tho', name: 'Cần Thơ', lat: 10.0452, lon: 105.7469 },
];
for (const l of LOCATIONS) l.name = tr(l.name);
export const DEFAULT_LOC = 'ha-noi';

// Mã thời tiết WMO mà Open-Meteo trả về -> chữ, biểu tượng, kiểu thời tiết dùng để vẽ, độ mưa
const W = (label, icon, base, rain = 0) => ({ label: tr(label), icon, base, rain });
const WMO = {
  0: W('Trời quang', 'sun', 'clear'), 1: W('Ít mây', 'cloud-sun', 'clear'), 2: W('Có mây', 'cloud-sun', 'cloudy'), 3: W('Nhiều mây', 'cloud', 'cloudy'),
  45: W('Sương mù', 'cloud-fog', 'fog'), 48: W('Sương mù', 'cloud-fog', 'fog'),
  51: W('Mưa phùn nhẹ', 'cloud-drizzle', 'rain', 0.22), 53: W('Mưa phùn', 'cloud-drizzle', 'rain', 0.32), 55: W('Mưa phùn dày', 'cloud-drizzle', 'rain', 0.42),
  56: W('Mưa phùn lạnh', 'cloud-drizzle', 'rain', 0.3), 57: W('Mưa phùn lạnh', 'cloud-drizzle', 'rain', 0.42),
  61: W('Mưa nhỏ', 'cloud-rain', 'rain', 0.42), 63: W('Mưa vừa', 'cloud-rain', 'rain', 0.7), 65: W('Mưa to', 'cloud-rain', 'rain', 1),
  66: W('Mưa lạnh', 'cloud-rain', 'rain', 0.5), 67: W('Mưa lạnh to', 'cloud-rain', 'rain', 0.9),
  71: W('Tuyết rơi nhẹ', 'cloud-snow', 'cloudy'), 73: W('Tuyết rơi', 'cloud-snow', 'cloudy'), 75: W('Tuyết dày', 'cloud-snow', 'cloudy'), 77: W('Hạt tuyết', 'cloud-snow', 'cloudy'),
  80: W('Mưa rào nhẹ', 'cloud-rain', 'rain', 0.48), 81: W('Mưa rào', 'cloud-rain', 'rain', 0.75), 82: W('Mưa rào rất to', 'cloud-rain', 'rain', 1),
  85: W('Mưa tuyết', 'cloud-snow', 'cloudy'), 86: W('Mưa tuyết to', 'cloud-snow', 'cloudy'),
  95: W('Giông', 'cloud-lightning', 'storm', 0.9), 96: W('Giông, mưa đá nhỏ', 'cloud-hail', 'storm', 1), 97: W('Giông mạnh', 'cloud-lightning', 'storm', 1), 99: W('Giông, mưa đá to', 'cloud-hail', 'storm', 1),
};
export const describe = (code) => WMO[code] || W('Không rõ', 'cloud', 'cloudy');

const DIRS = ['Bắc', 'Đông Bắc', 'Đông', 'Đông Nam', 'Nam', 'Tây Nam', 'Tây', 'Tây Bắc'].map((s) => tr(s));
export const compass = (deg) => DIRS[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
export const windWord = (kmh) => tr(kmh < 12 ? 'Gió nhẹ' : kmh < 29 ? 'Gió vừa' : kmh < 50 ? 'Gió mạnh' : 'Gió rất mạnh');
export const WEEKDAY = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'].map((s) => tr(s));

const CURRENT = 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m';
const DAILY = 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max';
export const apiUrl = (loc) => `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}&current=${CURRENT}&daily=${DAILY}&timezone=Asia%2FBangkok&forecast_days=4`;

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

// Lấy và kiểm tra dữ liệu. Dữ liệu sai hình dạng thì báo lỗi, không đoán.
export async function fetchWeather(loc, { timeoutMs = 9000 } = {}) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(apiUrl(loc), { signal: ctl.signal, cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return parse(await res.json(), loc);
  } finally { clearTimeout(timer); }
}

export function parse(j, loc) {
  const c = j && j.current, d = j && j.daily;
  if (!c || num(c.temperature_2m) === null || num(c.weather_code) === null) throw new Error('Dữ liệu thiếu');
  const days = [];
  if (d && Array.isArray(d.time)) for (let i = 0; i < Math.min(4, d.time.length); i++) {
    const [y, m, dd] = String(d.time[i]).split('-').map(Number);
    if (!y || num(d.temperature_2m_max?.[i]) === null || num(d.temperature_2m_min?.[i]) === null) continue;
    days.push({ y, m, d: dd, wd: new Date(Date.UTC(y, m - 1, dd)).getUTCDay(), code: num(d.weather_code?.[i]) ?? 3,
      max: d.temperature_2m_max[i], min: d.temperature_2m_min[i], pop: num(d.precipitation_probability_max?.[i]) });
  }
  return {
    loc, time: String(c.time || ''), fetchedAt: Date.now(),
    temp: c.temperature_2m, feels: num(c.apparent_temperature), humidity: num(c.relative_humidity_2m), isDay: c.is_day === 1,
    precip: num(c.precipitation) ?? 0, code: c.weather_code, cloud: num(c.cloud_cover), windKmh: num(c.wind_speed_10m) ?? 0, windDir: num(c.wind_direction_10m) ?? 0,
    days,
  };
}

// số liệu đọc lại từ trình duyệt phải đủ các mục như parse() trả về; thiếu mục nào (lưu hỏng, hoặc bản sau này đổi dạng lưu) thì bỏ, lấy số liệu mới
export const isWx = (w) => ['temp', 'precip', 'code', 'windKmh', 'windDir'].every((k) => num(w[k]) !== null) && ['feels', 'humidity', 'cloud'].every((k) => k in w) && typeof w.time === 'string' && Array.isArray(w.days);

// dữ liệu thật -> thông số cho hệ thời tiết 3D (cùng dạng với PRESETS trong weather.js)
export function sceneParams(wx, PRESETS) {
  const d = describe(wx.code), p = { ...PRESETS[d.base] };
  if (wx.cloud !== null) p.cover = Math.max(d.base === 'clear' ? 0.04 : 0.3, Math.min(1, wx.cloud / 100));
  p.overcast = Math.max(p.overcast, (p.cover - 0.55) * 0.9);
  p.wind = Math.min(1, 0.12 + wx.windKmh / 38);
  if (d.rain) { p.rain = Math.max(d.rain, Math.min(1, wx.precip / 6)); p.wet = 1; }
  else if (wx.precip > 0.05) { p.rain = Math.min(0.5, 0.18 + wx.precip / 4); p.wet = 0.8; }
  return p;
}
