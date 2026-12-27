// Đóng gói thành một file HTML tự chứa (mở trực tiếp bằng trình duyệt, không cần server, không cần mạng).
// Cách dùng (chạy từ thư mục gốc của dự án): npm run build   ->  dist/index.html, kèm dist/preview.jpg (ảnh xem trước khi chia sẻ link)
// Mọi đường dẫn đọc/ghi file bên dưới tính từ thư mục gốc (nơi npm chạy), không phải từ tools/.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync, readdirSync } from 'node:fs';
import { LOTS, CATS, productsOf } from '../src/lots.js';
import { ABOUT } from '../src/about.js';
import { DICT, META } from '../src/en.js';

// 0) bản tin hằng ngày: kiểm tra news/today.json thật kỹ; sai ở đâu thì dừng build và báo đúng chỗ đó
function loadNews(path = 'news/today.json') {
  let raw; try { raw = readFileSync(path, 'utf8'); } catch { throw new Error(`Không tìm thấy ${path}.`); }
  let j; try { j = JSON.parse(raw); } catch (e) { throw new Error(`${path} không phải JSON hợp lệ: ${e.message}`); }
  const fail = (m) => { throw new Error(`${path}: ${m}`); };
  if (!j || typeof j !== 'object' || Array.isArray(j)) fail('phải là một đối tượng { "date": ..., "items": [...] }');
  for (const k of Object.keys(j)) if (!['date', 'sample', 'items'].includes(k)) fail(`trường "${k}" không có trong mẫu (chỉ dùng date, sample, items)`);
  if (typeof j.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(j.date)) fail('"date" phải có dạng "YYYY-MM-DD", ví dụ "2026-11-30"');
  const [y, m, d] = j.date.split('-').map(Number), dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) fail(`"date" không phải ngày có thật: ${j.date}`);
  if (j.sample !== undefined && typeof j.sample !== 'boolean') fail('"sample" chỉ được là true hoặc false');
  if (!Array.isArray(j.items)) fail('"items" phải là một danh sách');
  if (j.items.length > 12) fail(`tối đa 12 tin một ngày (đang có ${j.items.length})`);
  const ids = new Set(LOTS.map((l) => l.id));
  j.items.forEach((it, i) => {
    const at = `tin số ${i + 1}`;
    if (!it || typeof it !== 'object' || Array.isArray(it)) fail(`${at} phải là một đối tượng`);
    for (const k of Object.keys(it)) if (!['title', 'detail', 'place', 'tag'].includes(k)) fail(`${at}: trường "${k}" không có trong mẫu (chỉ dùng title, detail, place, tag)`);
    if (typeof it.title !== 'string' || !it.title.trim()) fail(`${at}: thiếu "title"`);
    if (it.title.length > 90) fail(`${at}: "title" dài quá 90 ký tự`);
    if (it.detail !== undefined && (typeof it.detail !== 'string' || it.detail.length > 240)) fail(`${at}: "detail" phải là chữ, tối đa 240 ký tự`);
    if (it.tag !== undefined && (typeof it.tag !== 'string' || it.tag.length > 24)) fail(`${at}: "tag" phải là chữ, tối đa 24 ký tự`);
    if (it.place !== undefined && !ids.has(it.place)) fail(`${at}: không có công trình mã "${it.place}". Các mã hợp lệ: ${[...ids].join(', ')}`);
  });
  return { date: j.date, sample: !!j.sample, items: j.items.map((it) => ({ title: it.title.trim(), detail: (it.detail || '').trim(), place: it.place || null, tag: (it.tag || '').trim() })) };
}
const NEWS = loadNews();
// 0a) các số cũ: news/archive/YYYY-MM-DD.json, cùng quy tắc với số mới; tên file phải khớp ngày bên trong, không phải bản mẫu, và cũ hơn news/today.json
function loadArchive(dir = 'news/archive') {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).sort().reverse().map((f) => {
    const path = `${dir}/${f}`, m = /^(\d{4}-\d{2}-\d{2})\.json$/.exec(f);
    if (!m) throw new Error(`${path}: tên file phải có dạng YYYY-MM-DD.json`);
    const n = loadNews(path);
    if (n.date !== m[1]) throw new Error(`${path}: tên file không khớp "date" bên trong (${n.date})`);
    if (n.sample) throw new Error(`${path}: bản tin mẫu ("sample": true) không đưa vào kho số cũ`);
    if (n.date >= NEWS.date) throw new Error(`${path}: số cũ phải trước ngày của news/today.json (${NEWS.date})`);
    return n;
  });
}
const ARCHIVE = loadArchive();
// 0b) sản phẩm của công trình: products là danh sách { name, url }; trường product (một sản phẩm, kiểu cũ) không còn được đọc nên báo lỗi
for (const l of LOTS) {
  if ('product' in l) throw new Error(`src/lots.js: công trình "${l.id}" còn dùng trường "product" kiểu cũ. Đổi thành products: [{ name: '...', url: 'https://...' }]`);
  if (l.products !== undefined && (!Array.isArray(l.products) || l.products.some((q) => !q || typeof q.name !== 'string' || !q.name.trim() || !/^https?:\/\//.test(q.url || '')))) throw new Error(`src/lots.js: công trình "${l.id}": products phải là danh sách { name, url }, url bắt đầu bằng https:// hoặc http://`);
  for (const q of l.products || []) if (q.about !== undefined && (typeof q.about !== 'string' || !q.about.trim() || q.about.length > 60)) throw new Error(`src/lots.js: công trình "${l.id}", sản phẩm "${q.name}": about phải là một câu, tối đa 60 ký tự`);
  // bản tiếng Anh (?lang=en): mỗi sản phẩm phải có link và câu giới thiệu tiếng Anh, công trình của nó phải có tên, nhóm trong src/en.js
  for (const q of l.products || []) if (!q.en || !/^https?:\/\//.test(q.en.url || '') || typeof q.en.about !== 'string' || !q.en.about.trim() || q.en.about.length > 60) throw new Error(`src/lots.js: công trình "${l.id}", sản phẩm "${q.name}": thiếu en: { url, about } cho bản tiếng Anh (about tối đa 60 ký tự)`);
  for (const s of productsOf(l).length ? [l.name, CATS[l.cat].name] : []) if (!DICT[s]) throw new Error(`src/en.js: chưa có bản tiếng Anh cho "${s}" (công trình "${l.id}" có sản phẩm nên hiện trong bản tiếng Anh)`);
}
writeFileSync('src/news.gen.js', `// Tự sinh bởi tools/build.mjs từ news/today.json. Đừng sửa tay, hãy sửa news/today.json.\nexport const NEWS = ${JSON.stringify(NEWS)};\n// các số cũ trong news/archive/, mới nhất trước\nexport const ARCHIVE = ${JSON.stringify(ARCHIVE)};\n`);

// 1) biểu tượng (bộ Lucide, giấy phép ISC): chỉ lấy những cái được dùng
const UI_ICONS = ['sun', 'moon', 'cloud-sun', 'cloud', 'cloud-rain', 'cloud-lightning', 'cloud-fog', 'wind', 'list', 'play', 'pause', 'skip-back', 'skip-forward', 'x',
  'settings', 'locate-fixed', 'zoom-in', 'zoom-out', 'house', 'map', 'keyboard', 'sunrise', 'sunset', 'clock', 'chevron-left', 'chevron-right', 'info', 'radio', 'square-play', 'eye', 'eye-off',
  'chevron-down', 'map-pin', 'newspaper', 'thermometer', 'droplets', 'navigation', 'circle-alert', 'cloud-drizzle', 'cloud-snow', 'cloud-hail', 'calendar', 'plane', 'cloud-moon', 'user-round', 'id-card', 'check'];
const names = [...new Set([...UI_ICONS, ...LOTS.map((l) => l.icon), ...ABOUT.links.map((c) => c.icon)])];
const icons = {};
for (const n of names) {
  let svg = readFileSync(`node_modules/lucide-static/icons/${n}.svg`, 'utf8');
  // chỉ bỏ width/height/class ở thẻ <svg> gốc; các hình bên trong (ví dụ <rect width height>) phải giữ nguyên
  svg = svg.replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<svg\b[^>]*>/, (tag) => tag.replace(/\s(width|height|class)="[^"]*"/g, '').replace(/\s+/g, ' ').replace(/\s>$/, '>'))
    .replace(/>\s+</g, '><').trim();
  if (/<svg\b[^>]*\s(width|height)=/.test(svg)) throw new Error('icon size ' + n);
  if (!svg.startsWith('<svg')) throw new Error('icon ' + n);
  icons[n] = svg;
}
writeFileSync('src/icons.gen.js', `// Tự sinh bởi tools/build.mjs từ lucide-static (ISC). Đừng sửa tay.\nexport const ICONS = ${JSON.stringify(icons)};\n` +
  `export const icon = (n, cls = '') => (ICONS[n] || ICONS.info).replace('<svg', '<svg class="ic ' + cls + '" aria-hidden="true" focusable="false"');\n`);

// 2) mã
const res = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020', legalComments: 'none' });
const js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

// 3) phông chữ nhúng (SIL OFL 1.1)
const VI = 'U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB';
let fonts = '';
const face = (family, file, w, sub) => `@font-face{font-family:"${family}";font-style:normal;font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${readFileSync(file).toString('base64')}) format("woff2")${sub === 'vietnamese' ? `;unicode-range:${VI}` : ''}}\n`;
for (const w of [400, 600, 700]) for (const sub of ['vietnamese', 'latin']) fonts += face('Be Vietnam Pro', `assets/fonts/be-vietnam-pro-${sub}-${w}-normal.woff2`, w, sub);
for (const w of [500, 600, 700]) for (const sub of ['vietnamese', 'latin']) fonts += face('Barlow Condensed', `node_modules/@fontsource/barlow-condensed/files/barlow-condensed-${sub}-${w}-normal.woff2`, w, sub);

// 4) biểu tượng tab: lấy logo góc trái trong khung trang, nhúng thẳng vào trang dạng data URI (không cần file favicon riêng)
const tpl = readFileSync('src/index.template.html', 'utf8');
const logo = tpl.match(/<div class="logo" aria-hidden="true">\s*(<svg\b[\s\S]*?<\/svg>)/);
if (!logo) throw new Error('logo');
const favicon = 'data:image/svg+xml,' + encodeURIComponent(logo[1].replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"').replace(/>\s+</g, '><'));

// 4b) mô tả cho Google và ảnh xem trước (đọc HTML gốc, trước khi JavaScript chạy): hai thẻ giống nhau, tối đa 160 ký tự,
//     nhắc đủ tên mọi sản phẩm trong src/lots.js; thêm sản phẩm mà quên sửa câu thì build dừng
const desc = tpl.match(/<meta name="description" content="([^"]*)">/), ogDesc = tpl.match(/<meta property="og:description" content="([^"]*)">/);
if (!desc || !ogDesc || desc[1] !== ogDesc[1]) throw new Error('src/index.template.html: thẻ description và og:description phải có và giống hệt nhau');
if (desc[1].length > 160) throw new Error(`src/index.template.html: mô tả dài ${desc[1].length} ký tự, tối đa 160`);
const missing = LOTS.flatMap(productsOf).map((q) => q.name).filter((n) => !desc[1].includes(n));
if (missing.length) throw new Error(`src/index.template.html: mô tả chưa nhắc tới sản phẩm ${missing.join(', ')}`);
if (META.desc.length > 160) throw new Error(`src/en.js: META.desc dài ${META.desc.length} ký tự, tối đa 160`);
const missingEn = LOTS.flatMap(productsOf).map((q) => q.name).filter((n) => !META.desc.includes(n));
if (missingEn.length) throw new Error(`src/en.js: META.desc chưa nhắc tới sản phẩm ${missingEn.join(', ')}`);

// số trong HTML gốc lấy từ src/lots.js, cùng cách đếm với main.js (setStats): số công trình, tổng số sản phẩm
const html = tpl
  .replaceAll('/*LOTS*/', () => String(LOTS.length))
  .replace('/*PRODUCTS*/', () => String(LOTS.reduce((n, l) => n + productsOf(l).length, 0)))
  .replace('/*FAVICON*/', () => favicon)
  .replace('/*FONTS*/', () => fonts)
  .replace('/*CSS*/', () => readFileSync('src/ui.css', 'utf8'))
  .replace('/*JS*/', () => js);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', html);
// 5) ảnh xem trước khi chia sẻ link (Facebook, Zalo, X): mạng xã hội không đọc được ảnh nhúng, cần một file có địa chỉ thật
copyFileSync('docs/images/hero.jpg', 'dist/preview.jpg');
// 6) trang chia sẻ tiếng Anh, địa chỉ /en/: Facebook, LinkedIn chỉ đọc HTML gốc nên ?lang=en luôn ra bản xem trước tiếng Việt. Trang này mang sẵn thẻ tiếng Anh
//    rồi chuyển ngay sang bản tiếng Anh (giữ tham số và #mã); không chạy mã thì có liên kết để bấm
const at = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'), size = (k) => tpl.match(new RegExp(`<meta property="og:image:${k}" content="(\\d+)">`))[1];
mkdirSync('dist/en', { recursive: true });
writeFileSync('dist/en/index.html', `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${at(META.title)}</title>
<script>{ const u = new URL(location.protocol === 'file:' ? '../index.html' : '../', location.href); u.search = location.search; u.searchParams.set('lang', 'en'); u.hash = location.hash; location.replace(u); }</script>
<meta name="description" content="${at(META.desc)}">
<meta name="theme-color" content="#0B1628">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Thanh's City">
<meta property="og:locale" content="en_US">
<meta property="og:url" content="https://thanhcity.onrender.com/en/">
<meta property="og:title" content="${at(META.title)}">
<meta property="og:description" content="${at(META.desc)}">
<meta property="og:image" content="https://thanhcity.onrender.com/preview.jpg">
<meta property="og:image:width" content="${size('width')}">
<meta property="og:image:height" content="${size('height')}">
<meta property="og:image:alt" content="Thanh's City in the morning, with signs on the buildings that lead to the projects">
<meta name="twitter:card" content="summary_large_image">
<style>body { margin: 40px 24px; background: #0B1628; color: #F2F6FB; font: 17px/1.5 system-ui, sans-serif; } a { color: #3DD6C6; }</style>
</head>
<body>
<p><a href="../?lang=en">Open Thanh's City in English</a></p>
</body>
</html>
`);
console.log('dist/index.html', (html.length / 1024).toFixed(0) + ' KB');
