// Thanh's City: điều phối thế giới 3D, bầu trời, thời tiết, camera, hậu kỳ và giao diện.
import * as THREE from 'three';
import { buildWorld, night, ambient, H, lotPos, WIND, islands, SCENERY, forestDetail, rest } from './world.js';
import { SkySystem, skyGradientStops, dayPhase } from './sky.js';
import { Weather, ORDER, PRESETS, windLabel } from './weather.js';
import { solarTimes, skyHour, nowAt } from './sun.js';
import { LOCATIONS, DEFAULT_LOC, TZ, SOURCE, fetchWeather, isWx, describe, compass, windWord, WEEKDAY, sceneParams } from './live.js';
import { NEWS, ARCHIVE } from './news.gen.js';
import { Rig } from './rig.js';
import { Post, QUALITY } from './post.js';
import { UI, safeUrl, aboutHtml, hhmm } from './ui.js';
import { icon } from './icons.gen.js';
import { LOTS, PLACES, CATS, TOUR, productsOf } from './lots.js';
import { EN, tr } from './en.js';
import { ROADS, RIVER, TRACK, shoreZ } from './layout.js';

const params = new URLSearchParams(location.search);
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches || params.has('reduce');
// vùng xem được: bao quanh mọi công trình, cách công trình ngoài cùng 5 đơn vị; bên ngoài chỉ còn núi và biển làm nền
const BOUNDS = (() => { const b = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 };
  for (const l of LOTS) { const [x, z] = lotPos(l), hw = l.fp[0] / 2, hd = l.fp[1] / 2; b.x0 = Math.min(b.x0, x - hw); b.x1 = Math.max(b.x1, x + hw); b.z0 = Math.min(b.z0, z - hd); b.z1 = Math.max(b.z1, z + hd); }
  return { x0: b.x0 - 5, x1: b.x1 + 5, z0: b.z0 - 5, z1: b.z1 + 5 }; })();
// camera được đi xa hơn bản đồ nhỏ một chút: tới cả hồ, đồi ngắm cảnh, trang trại ở chân núi (bản đồ nhỏ vẫn vẽ vùng có công trình)
const MAP_BOUNDS = { ...BOUNDS }; for (const s of SCENERY) { BOUNDS.x0 = Math.min(BOUNDS.x0, s.x - s.r); BOUNDS.x1 = Math.max(BOUNDS.x1, s.x + s.r); BOUNDS.z0 = Math.min(BOUNDS.z0, s.z - s.r); BOUNDS.z1 = Math.max(BOUNDS.z1, s.z + s.r); }
const HOME = { target: new THREE.Vector3(14, 1, 4), dist: 300, polar: 1.0, az: 0.2 };
// điện thoại dựng đứng: thành phố trải ngang nên lùi xa hơn, nhìn từ trên cao hơn, dời tâm vào đất liền cho bớt biển
const PHONE_HOME = { target: new THREE.Vector3(16, 1, -16), dist: 430, polar: 0.58, az: 0.2 };
// mức màn hình dọc theo tỉ lệ rộng/cao lúc gọi: từ 1 trở lên là 0 (ngang), từ 0,6 trở xuống là 1 (điện thoại dựng đứng), ở giữa thì chuyển dần
const portraitK = () => THREE.MathUtils.clamp((1 - innerWidth / innerHeight) / 0.4, 0, 1);
// góc toàn cảnh theo tỉ lệ màn hình lúc gọi: ngang dùng HOME, dọc hẹp (rộng/cao <= 0,6) dùng PHONE_HOME, ở giữa thì chuyển dần
const homeShot = () => { const k = portraitK(), L = THREE.MathUtils.lerp;
  return { target: HOME.target.clone().lerp(PHONE_HOME.target, k), dist: L(HOME.dist, PHONE_HOME.dist, k), polar: L(HOME.polar, PHONE_HOME.polar, k), az: L(HOME.az, PHONE_HOME.az, k) }; };
const INTRO = { target: new THREE.Vector3(6, 1, -2), dist: 640, polar: 0.42, az: 0.95 };
const HOURS_PER_SEC = 24 / 40;                  // chạy hết một ngày trong 40 giây
// lưu vài thứ nhỏ của người xem trong trình duyệt của họ (nơi xem thời tiết, số liệu gần nhất, thẻ cư dân); trình duyệt chặn thì bỏ qua (set trả về false)
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
  remove(k) { try { localStorage.removeItem(k); } catch { /* bỏ qua */ } } };
const findLoc = (id) => LOCATIONS.find((l) => l.id === id);
// thẻ cư dân (khoá tc.visits): { mã công trình: { first, last, n } }, lần đầu và lần gần nhất tính bằng mili giây, n là số lượt ghé.
// Chỉ nằm trong trình duyệt của người xem, không gửi đi đâu. Dữ liệu hỏng, hay của công trình đã đổi mã, thì bỏ qua.
const VISIT_IDS = new Set(LOTS.filter((l) => l.click !== false).map((l) => l.id));
function loadVisits() {
  let raw = null; try { raw = JSON.parse(store.get('tc.visits') || 'null'); } catch { /* hỏng: coi như chưa ghé đâu */ }
  const out = {}; if (!raw || typeof raw !== 'object') return out;
  for (const [id, s] of Object.entries(raw)) if (VISIT_IDS.has(id) && s && Number.isFinite(s.first) && Number.isFinite(s.last) && Number.isInteger(s.n) && s.n > 0) out[id] = { first: s.first, last: s.last, n: s.n };
  return out;
}
// mode 'live': giờ và thời tiết thật; 'sim': người xem tự chỉnh giờ, thời tiết (state.hour là giờ hiển thị)
const state = { hour: 15.5, playing: false, preset: 'clear', labels: true, quality: 'auto', tier: 'high', selected: null, hovered: null,
  mode: params.has('sim') ? 'sim' : 'live', loc: findLoc(store.get('tc.loc')) || findLoc(DEFAULT_LOC), wx: null, wxStatus: 'loading' };
const WEEK_LONG = ['Chủ nhật', 'thứ Hai', 'thứ Ba', 'thứ Tư', 'thứ Năm', 'thứ Sáu', 'thứ Bảy'];
const pad2 = (n) => String(n).padStart(2, '0');
const nightIcon = (ic, night) => (!night ? ic : ic === 'sun' ? 'moon' : ic === 'cloud-sun' ? 'cloud-moon' : ic);
const ui = new UI();
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function webgl2() { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } }

// ---------- không có WebGL: vẫn xem được danh sách ----------
// problem: câu báo khi máy có WebGL nhưng dựng thành phố bị lỗi giữa chừng; bỏ trống là máy không có WebGL
function noGL(problem) {
  document.body.classList.remove('booting'); document.getElementById('loading').hidden = true;
  const box = document.getElementById('nogl'); box.hidden = false; if (problem) { box.querySelector('h2').textContent = problem; box.querySelector('h2 + p').hidden = true; }
  for (const e of document.querySelectorAll('.ui, #scene')) e.hidden = true;   // các nút của bản đồ nằm khuất bên dưới: ẩn đi để phím Tab không đi qua
  // các sản phẩm đứng đầu trang, mỗi dòng một liên kết mở thẳng; bản tiếng Việt có thêm danh sách đủ các công trình phía dưới
  box.querySelector('#nogl-products').innerHTML = `<div class="pgroup" style="--c:#3DD6C6"><h4><i></i>${tr('Sản phẩm đang mở')}</h4>` + PLACES.flatMap((l) => productsOf(l).map((q) =>
    `<div class="pitem" style="--c:${CATS[l.cat].color}"><span class="pico">${icon(l.icon)}</span><span class="pname"><b>${esc(q.name)}</b><br><small>${esc(q.about || l.name)}</small></span>` +
    `<a class="pstate on" href="${esc(safeUrl(q.url))}" target="_blank" rel="noopener">${esc(tr('Mở {0}', q.name))}</a></div>`)).join('') + '</div>';
  if (!EN) box.querySelector('#nogl-list').innerHTML = Object.entries(CATS).map(([k, c]) => {
    const items = LOTS.filter((l) => l.cat === k && l.click !== false); if (!items.length) return '';
    return `<div class="pgroup" style="--c:${c.color}"><h4><i></i>${esc(c.name)}</h4>` + items.map((l) =>
      `<div class="pitem" style="--c:${c.color}"><span class="pico">${icon(l.icon)}</span><span class="pname"><b>${esc(l.name)}</b><br><small>${esc(l.desc)}</small></span>` +
      (productsOf(l).length ? productsOf(l).map((q) => `<a class="pstate on" href="${esc(safeUrl(q.url))}" target="_blank" rel="noopener">${esc(q.name)}</a>`).join('') : '<span class="pstate">Chưa xây</span>') + '</div>').join('') + '</div>';
  }).join('');
  box.insertAdjacentHTML('beforeend', `<section class="about" aria-label="${tr('Giới thiệu và liên hệ')}">${aboutHtml(!EN)}</section>`);   // giới thiệu và liên hệ, giống bảng "Giới thiệu"
}

async function start() {
  // màn chờ "Sắp lên sóng" hiện ngay trong lúc dựng thành phố; giờ theo giờ Việt Nam như đồng hồ của trang
  const sbTime = () => hhmm(nowAt(TZ).hour).join(':');
  let visits = loadVisits(), visitsSaved = true; ui.setVisits(visits);   // trước màn chờ, để màn chờ chào lại người đã ghé
  let standbyOn = false, resting = false; ui.standby(sbTime()); const sbClock = setInterval(() => ui.standbyTime(sbTime()), 15000);
  const canvas = document.getElementById('scene');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { noGL(); return; }
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(innerWidth, innerHeight, false);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, 0.5, 7000);

  ui.loading(0.03, 'Dựng bầu trời');
  try { await Promise.race([document.fonts.load('700 64px "Be Vietnam Pro"'), new Promise((r) => setTimeout(r, 1500))]); } catch { /* vẫn dùng phông dự phòng */ }
  const sky = new SkySystem(renderer, scene);
  const world = await buildWorld(scene, (p, t) => ui.loading(p, t)), pickables = world.pickables.filter((p) => PLACES.includes(p.lot));
  const byId = new Map(pickables.map((p) => [p.lot.id, p]));
  const weather = new Weather(scene, { reduceMotion });
  const rig = new Rig(camera, canvas, { heightAt: H, bounds: BOUNDS, reduceMotion });
  const post = new Post(renderer, scene, camera);
  const groundY = (p) => Math.max(p.center.y, H(p.center.x, p.center.z), 0);

  // ---------- vòng sáng đánh dấu công trình ----------
  const ringGeo = new THREE.RingGeometry(0.86, 1, 72);
  const makeRing = () => { const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false }));
    m.rotation.x = -Math.PI / 2; m.renderOrder = 5; m.userData.noAO = true; m.visible = false; scene.add(m); return m; };
  const hoverRing = makeRing(), selRing = makeRing();
  const placeRing = (ring, p) => { if (!p) { ring.visible = false; return; } ring.visible = true; const r = Math.min(p.radius, 10) + 1.6; ring.scale.set(r, r, 1);
    ring.position.set(p.center.x, groundY(p) + 0.35, p.center.z); ring.material.color.set(CATS[p.lot.cat].color); };

  // ---------- góc quay ----------
  // góc máy từng công trình (zoom, tilt cho nút Lại gần). Màn hình dọc: góc nhìn ngang hẹp nên lùi xa hơn (tới x1,8), và dời tâm nhìn về phía camera
  // để công trình nhích lên 14% chiều cao màn hình, nằm trên thẻ thông tin thay vì bị thẻ che; màn hình ngang giữ nguyên (portraitK() = 0)
  const placeShot = (p, zoom = 1, tilt = 0) => { const s = p.lot.shot || {}, big = Math.max(p.lot.fp[0], p.lot.fp[1]), k = portraitK();
    const shot = { target: new THREE.Vector3(p.center.x, groundY(p) + Math.min(p.height * 0.3, 5), p.center.z), dist: (s.dist ?? THREE.MathUtils.clamp(big * 2.5 + 14, 34, 66)) * zoom * (1 + 0.8 * k), polar: (s.polar ?? 1.04) + tilt, az: s.az ?? 0.42 };
    const lift = Math.min(0.14 * k * 2 * shot.dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.max(Math.cos(shot.polar), 0.2), shot.dist * 0.6);
    shot.target.x += Math.sin(shot.az) * lift; shot.target.z += Math.cos(shot.az) * lift; return shot; };

  // ---------- giao diện ----------
  await rest();   // nghỉ giữa các việc nặng còn lại, như lúc dựng thành phố (rest trong world.js)
  ui.buildPlaces(pickables); ui.buildMarkers(pickables);
  ui.setStats(pickables.length, pickables.reduce((n, p) => n + productsOf(p.lot).length, 0));
  const mmCfg = { bounds: MAP_BOUNDS, shoreZ, river: RIVER, roads: ROADS, track: TRACK, islands, mountainZ: -128, lots: pickables.map((p) => ({ id: p.lot.id, x: p.center.x, z: p.center.z, color: CATS[p.lot.cat].color })) };
  await rest(); ui.initMinimap(mmCfg);
  ui.setWeather(state.mode === 'live' ? null : state.preset); weather.set(state.preset, true); ui.setLive(state.mode === 'live');
  ui.buildLocations(LOCATIONS, state.loc.id);
  ui.setFlashOption(!reduceMotion, reduceMotion); ui.setPlaying(false);

  // ---------- chất lượng hình ảnh ----------
  // tên card đồ họa (nếu trình duyệt cho biết) để chọn mức khởi đầu; bộ đo khung hình vẫn tự hạ tiếp nếu cần
  const gpuName = (() => { try { const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''); } catch { return ''; } })();
  const soft = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gpuName), onPhone = () => matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 700;
  const autoTier = () => { const cores = navigator.hardwareConcurrency || 4; topTier = soft ? 0 : onPhone() ? 1 : 2;
    if (soft || onPhone()) return 'low';
    if (/intel/i.test(gpuName) && !/\barc\b/i.test(gpuName)) return 'low';
    return cores <= 4 ? 'medium' : 'high'; };
  const TIERS = ['low', 'medium', 'high']; let topTier = 2, raised = false;   // mức cao nhất được tự nâng tới: điện thoại, máy tính bảng tới Vừa (mức Cao tốn nhiều bộ nhớ); nâng thử mà chậm thì hạ xuống
  const applyQuality = (tier) => { state.tier = tier; raised = false; const q = QUALITY[tier]; post.setQuality(tier, innerWidth, innerHeight); sky.setShadowSize(q.shadow); forestDetail(tier === 'low'); weather.rainScale = q.rain; ui.setQuality(state.quality, tier, q.label); };
  const qp = params.get('q'); if (['high', 'medium', 'low'].includes(qp)) state.quality = qp;
  applyQuality(state.quality === 'auto' ? autoTier() : state.quality);

  // ---------- chọn công trình ----------
  // từ lúc chưa mở gì sang mở một thẻ hay bản tin thì thêm một mục vào lịch sử trình duyệt, để nút Back đóng nó thay vì rời trang; sau đó chỉ sửa mục ấy nên lịch sử không dài thêm
  const setHash = (id) => { const url = id ? '#' + id : location.pathname + location.search;
    try { if (id && !location.hash && !history.state) history.pushState({ card: true }, '', url); else history.replaceState(history.state, '', url); } catch { /* khung xem không cho đổi địa chỉ */ } };
  // mã sau dấu # trên địa chỉ; link chép thiếu (dấu % thừa) thì giải mã sẽ báo lỗi: giữ nguyên chữ, coi như mã không có
  const hashId = () => { const h = location.hash.slice(1); try { return decodeURIComponent(h); } catch { return h; } };
  const tourIndex = (p) => TOUR.indexOf(p.lot.id) + 1;
  function select(id, { fly = true } = {}) {
    const p = byId.get(id); if (!p) return;
    if (tour.on) stopTour(false);
    state.selected = p; placeRing(selRing, p); ui.markListSelected(id);
    ui.showPlace(p, { index: tourIndex(p), total: TOUR.length }); setHash(id); ui.hint(false); stamp(p);
    if (fly) rig.flyTo(placeShot(p));
  }
  function clearSelection(goHome = false) {
    state.selected = null; placeRing(selRing, null); ui.hidePlace(); ui.markListSelected(null); setHash(null);
    if (goHome) rig.flyTo(homeShot());
  }
  // ---------- thẻ cư dân ----------
  // người xem tự mở một công trình (bấm vào, chọn trong danh sách, phím mũi tên, nút trước sau, đường dẫn #mã) thì đóng dấu; mỗi lần mở trang
  // mỗi công trình tính một lượt. Bản tin và chuyến bay qua tất cả không gọi select() nên không tính. Đọc lại bộ nhớ trước khi ghi để hai tab không đè dấu của nhau.
  const stamped = new Set();
  function stamp(p) {
    const id = p.lot.id; if (stamped.has(id)) return; stamped.add(id);
    if (visitsSaved) visits = loadVisits();
    const now = Date.now(), s = visits[id]; visits[id] = s ? { first: s.first, last: now, n: s.n + 1 } : { first: now, last: now, n: 1 };
    visitsSaved = store.set('tc.visits', JSON.stringify(visits)); ui.setVisits(visits, visitsSaved);
    if (!s) { const n = PLACES.filter((l) => visits[l.id]).length, all = EN ? PLACES.length : VISIT_IDS.size; ui.toast(n === all ? tr('Thẻ cư dân đã đủ {0}/{0} dấu', n) : tr('Đã đóng dấu {0} vào thẻ cư dân ({1}/{2})', p.lot.name, n, all)); }
  }
  ui.on('clearVisits', () => { visits = {}; visitsSaved = true; stamped.clear(); store.remove('tc.visits'); ui.setVisits(visits); ui.toast('Đã xoá lịch sử ghé thăm'); });
  const step = (d) => { const cur = state.selected ? TOUR.indexOf(state.selected.lot.id) : -1; const i = cur < 0 ? (d > 0 ? 0 : TOUR.length - 1) : (cur + d + TOUR.length) % TOUR.length; select(TOUR[i]); };

  // ---------- thời tiết thật ----------
  let fetchToken = 0, lastFetch = 0, errShown = false, retried = false;
  try { const c = JSON.parse(store.get('tc.wx') || 'null'); if (c && c.loc && c.loc.id === state.loc.id && Date.now() - c.fetchedAt < 3600e3 && isWx(c)) { state.wx = c; state.wxStatus = 'stale'; } } catch { /* bỏ qua */ }
  function applyLive(instant = false) {
    if (state.mode !== 'live') return;
    if (state.wx) { weather.setParams(sceneParams(state.wx, PRESETS), instant); weather.setWindFrom(state.wx.windDir); }
    else weather.set('clear', instant);
  }
  function renderWx() { ui.renderWeather({ wx: state.wx, status: state.wxStatus, loc: state.loc, source: SOURCE }); }
  async function refreshWeather() {
    const loc = state.loc, token = ++fetchToken; lastFetch = Date.now();
    if (!state.wx || state.wx.loc.id !== loc.id) { state.wx = null; state.wxStatus = 'loading'; }
    renderWx();
    try {
      const wx = await fetchWeather(loc); if (token !== fetchToken) return;
      state.wx = wx; state.wxStatus = 'ok'; store.set('tc.wx', JSON.stringify(wx)); applyLive();
    } catch (e) {
      if (token !== fetchToken) return;
      state.wxStatus = state.wx ? 'stale' : 'error';
      if (!errShown) { errShown = true; ui.toast(state.wx ? 'Không cập nhật được thời tiết, đang hiện số liệu gần nhất.' : 'Không lấy được thời tiết thật lúc này. Giờ vẫn chạy theo thời gian thực.', 6500); }
      applyLive();
      // chưa có số liệu nào: thử lại một lần thay vì đợi 10 phút (mạng chập chờn, hoặc máy chậm bận dựng hình quá 9 giây nên yêu cầu đầu bị bỏ)
      if (!state.wx && !retried) { retried = true; setTimeout(() => { if (!state.wx) refreshWeather(); }, 20000); }
    }
    renderWx();
  }
  setInterval(() => { if (!document.hidden) refreshWeather(); }, 10 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - lastFetch > 10 * 60 * 1000) refreshWeather(); });
  // giờ đang hiển thị: trực tiếp thì là giờ thật ở Việt Nam, mô phỏng thì là giờ người xem chọn
  const clockHour = () => (state.mode === 'live' ? nowAt(TZ).hour : state.hour);
  function goLive(note = true) {
    if (state.mode === 'live') return;
    state.mode = 'live'; state.playing = false; ui.setPlaying(false); ui.setLive(true); ui.setWeather(null); applyLive();
    if (note) ui.toast(state.wx ? tr('Trực tiếp: giờ và thời tiết thật ở {0}', state.loc.name) : 'Trực tiếp: giờ thật ở Việt Nam');
    if (state.wxStatus === 'error' && Date.now() - lastFetch > 30000) refreshWeather();
  }
  function toSim() {
    if (state.mode !== 'live') return;
    state.hour = clockHour(); state.mode = 'sim'; ui.setLive(false);
    if (state.wx) { state.preset = describe(state.wx.code).base; weather.set(state.preset); }
    ui.setWeather(state.preset);
  }
  // mặt trời mọc, lặn hôm nay ở nơi đang xem; đổi ngày hay đổi nơi thì tính lại
  let sun = { key: '' };
  function sunToday() {
    const n = nowAt(TZ), key = `${state.loc.id}|${n.y}-${n.m}-${n.d}`;
    if (sun.key !== key) {
      const s0 = solarTimes(state.loc.lat, state.loc.lon, n.y, n.m, n.d, TZ); sun = { key, rise: s0.sunrise, set: s0.sunset };
      sky.setSunPath(s0.noonElev); ui.setSunTimes(s0.sunrise, s0.sunset); ui.setSkyBand(skyGradientStops(48, (h) => skyHour(h, s0.sunrise, s0.sunset)));
    }
    return sun;
  }

  // ---------- bản tin tuần và chuyến bay qua tất cả công trình ----------
  const todayKey = () => { const n = nowAt(TZ); return `${n.y}-${pad2(n.m)}-${pad2(n.d)}`; };
  const newsDate = (n) => { const [y, m, d] = n.date.split('-').map(Number); return { wd: new Date(Date.UTC(y, m - 1, d)).getUTCDay(), text: `${pad2(d)}/${pad2(m)}/${y}` }; };
  // mỗi số bản tin có đường dẫn riêng #ban-tin-YYYY-MM-DD (số mới nhất cũng vậy, để link vẫn đúng khi số đó thành số cũ); không có số đó thì trả về null
  const issueOf = (hash) => { if (EN) return null; const m = /^ban-tin-(.+)$/.exec(hash); return (m && [NEWS, ...ARCHIVE].find((n) => n.date === m[1])) || null; };
  const AERIAL = [{ target: new THREE.Vector3(-10, 2, -96), dist: 150, polar: 0.92, az: 0.35 }, { target: new THREE.Vector3(30, 1, 50), dist: 170, polar: 1.0, az: -0.25 }, { target: new THREE.Vector3(-80, 2, 0), dist: 150, polar: 0.95, az: 0.7 }];
  const WX_SHOT = { target: new THREE.Vector3(10, 2, -40), dist: 250, polar: 0.82, az: 0.12 };
  const tour = { on: false, kind: 'news', issue: NEWS, i: 0, steps: [], paused: false, t: 0, phase: 'fly', hold: 6 };
  // số cũ không có phần thời tiết: số liệu trên trang là của hôm nay, không phải của tuần ấy
  function newsSteps(issue) {
    const st = [{ kind: 'open' }]; if (state.wx && issue === NEWS) st.push({ kind: 'weather' });
    issue.items.forEach((it, i) => st.push({ kind: 'item', i })); st.push({ kind: 'close' }); return st;
  }
  function startTour(kind = 'news', issue = NEWS) {
    if (EN && kind === 'news') return;   // bản tin chỉ có tiếng Việt
    ui.closePanels(); ui.hint(false);
    if (kind === 'news') goLive(false);
    tour.on = true; tour.kind = kind; tour.issue = issue;
    tour.steps = kind === 'news' ? newsSteps(issue) : [{ kind: 'cityOpen' }, ...TOUR.map((id) => ({ kind: 'place', id })), { kind: 'cityClose' }];
    ui.tourButton(kind === 'news'); goStep(0);
  }
  function card(c) { state.selected = null; placeRing(selRing, null); ui.markListSelected(null); setHash(tour.kind === 'news' ? `ban-tin-${tour.issue.date}` : null); ui.showCard({ ...c, tour: true }); }
  // các số khác để chọn trên thẻ mở đầu và thẻ kết, mới nhất trước
  const otherIssues = () => [NEWS, ...ARCHIVE].filter((n) => n !== tour.issue).map((n) => ({ date: n.date, text: n === NEWS ? 'Số mới nhất' : newsDate(n).text }));
  function goStep(i) {
    tour.i = i; tour.t = 0; tour.phase = 'fly'; tour.paused = false; rig.orbit = 0; ui.tourProgress(0); ui.tourPaused(false); ui.tourFocus(null);
    // tới nơi thì tập thẻ (công trình có nhiều sản phẩm) tự xoè như dải tên trên truyền hình; sang bước khác thì gập lại (dòng trên)
    const st = tour.steps[i], hold = () => { tour.phase = 'hold'; ui.tourFocus(state.selected); }, N = tour.issue, nItems = N.items.length, isOld = N !== NEWS;
    if (st.kind === 'open') {
      // bản tin đăng Chủ nhật, còn mới trong 7 ngày kể từ ngày ghi trong date
      const age = (Date.parse(todayKey()) - Date.parse(N.date)) / 86400000, isCurrent = age >= 0 && age < 7, nd = newsDate(N), issues = otherIssues();
      card({ label: isOld ? 'Bản tin số cũ' : 'Bản tin', icon: 'newspaper', color: '#E2443A', title: `Bản tin ${WEEK_LONG[nd.wd]}, ${nd.text}`,
        desc: isOld ? `Số cũ, ${nItems} tin trong tuần đó của Thanh.` : !nItems ? 'Tuần này chưa có tin nào. Thêm tin vào file news/today.json.' : N.sample ? `Bản tin mẫu gồm ${nItems} tin hướng dẫn cách dùng, cùng thời tiết ở ${state.loc.name}.`
          : isCurrent ? `${nItems} tin trong tuần của Thanh, cùng thời tiết ở ${state.loc.name}.` : `Chưa có bản tin mới. Đây là bản tin gần nhất, ${nItems} tin.`,
        sample: N.sample, issues });
      tour.hold = issues.length ? 7 : 4.5; rig.flyTo(homeShot(), { onDone: hold });
    } else if (st.kind === 'weather') {
      const w = state.wx, d = describe(w.code), at = w.time.slice(11, 16);
      card({ label: 'Thời tiết', icon: d.icon, color: '#2F9FD8', title: `${state.loc.name}: ${Math.round(w.temp)}°C, ${d.label.toLowerCase()}`,
        desc: `Số liệu lúc ${at}. ${w.feels !== null ? `Cảm giác như ${Math.round(w.feels)}°C, ` : ''}${w.humidity !== null ? `độ ẩm ${Math.round(w.humidity)}%, ` : ''}gió ${compass(w.windDir).toLowerCase()} ${Math.round(w.windKmh)} km/h.`,
        days: w.days });
      tour.hold = 7; rig.flyTo(WX_SHOT, { onDone: hold });
    } else if (st.kind === 'item') {
      const it = N.items[st.i], p = it.place ? byId.get(it.place) : null;
      ui.showCard({ label: it.tag || (isOld ? 'Trong tuần' : 'Tuần này'), icon: p ? p.lot.icon : 'newspaper', color: p ? CATS[p.lot.cat].color : '#E2443A', idx: `${pad2(st.i + 1)} / ${pad2(nItems)}`,
        title: it.title, desc: it.detail, place: p ? p.lot.name : null, sample: N.sample, tour: true });
      state.selected = p; placeRing(selRing, p); ui.markListSelected(p ? p.lot.id : null);
      tour.hold = 7; rig.flyTo(p ? placeShot(p) : AERIAL[st.i % AERIAL.length], { onDone: hold });
    } else if (st.kind === 'close') {
      const issues = otherIssues();
      card({ label: 'Bản tin', icon: 'newspaper', color: '#E2443A', title: 'Hết bản tin', desc: 'Bấm vào bất kỳ công trình nào để xem kỹ hơn.', issues });
      tour.hold = issues.length ? 9 : 3.5; rig.flyTo(homeShot(), { onDone: hold });
    } else if (st.kind === 'cityOpen' || st.kind === 'cityClose') {
      card(st.kind === 'cityOpen' ? { label: tr('Toàn cảnh'), icon: 'plane', color: '#3DD6C6', title: tr('Bay qua Thanh’s City'), desc: tr('Một vòng qua {0} công trình: thành phố, làng quê dưới chân núi và các đảo ngoài biển.', TOUR.length) }
        : { label: tr('Toàn cảnh'), icon: 'plane', color: '#3DD6C6', title: tr('Hết chuyến bay'), desc: tr('Bấm vào bất kỳ công trình nào để xem lại.') });
      tour.hold = st.kind === 'cityOpen' ? 4.5 : 3.5; rig.flyTo(homeShot(), { onDone: hold });
    } else {
      const p = byId.get(st.id); state.selected = p; placeRing(selRing, p); ui.markListSelected(st.id); setHash(st.id);
      ui.showPlace(p, { index: i, total: TOUR.length, tour: true }); tour.hold = 6.5; rig.flyTo(placeShot(p), { onDone: hold });
    }
  }
  function stopTour(finished) {
    if (!tour.on) return; tour.on = false; rig.orbit = 0; ui.tourButton(false); ui.tourFocus(null);
    const sel = state.selected && tour.steps[tour.i] && tour.steps[tour.i].kind === 'place' ? state.selected : null;
    if (finished || !sel) { clearSelection(false); if (finished) ui.toast(tour.kind === 'news' ? 'Đã hết bản tin' : 'Đã bay qua tất cả công trình'); }
    else ui.showPlace(sel, { index: tourIndex(sel), total: TOUR.length });
  }
  function pauseTour(p = !tour.paused) { if (!tour.on) return; tour.paused = p; rig.orbit = !p && tour.phase === 'hold' ? 0.035 : 0; ui.tourPaused(p); }
  function updateTour(dt) {
    if (!tour.on || tour.paused || tour.phase !== 'hold') return;
    tour.t += dt; rig.orbit = 0.035; ui.tourProgress(tour.t / tour.hold);
    if (tour.t >= tour.hold) { if (tour.i + 1 < tour.steps.length) goStep(tour.i + 1); else stopTour(true); }
  }

  // ---------- nối các nút ----------
  ui.on('pick', (id) => select(id));
  ui.on('hover', (p) => setHover(p));
  ui.on('prev', () => step(-1)); ui.on('next', () => step(1));
  ui.on('closer', () => { if (!state.selected) return; rig.flyTo(placeShot(state.selected, 0.58, -0.06)); });
  ui.on('close', () => clearSelection(false));
  const goHome = () => { if (tour.on) stopTour(false); clearSelection(true); };
  ui.on('home', goHome);
  ui.on('tour', () => (tour.on && tour.kind === 'news' ? stopTour(false) : startTour('news')));
  ui.on('flyAll', () => startTour('city'));
  ui.on('issue', (date) => { const n = issueOf('ban-tin-' + date); if (n) startTour('news', n); });
  ui.on('issuesMore', () => pauseTour(true));   // đang mở xem hết các số thì dừng đếm giờ, để thẻ không tự chuyển
  ui.on('live', () => goLive());
  ui.on('loc', (id) => { const l = findLoc(id); if (!l) return; if (l !== state.loc) { state.loc = l; store.set('tc.loc', id); state.wx = null; refreshWeather(); } goLive(false); ui.toast(tr('Đang xem thời tiết ở {0}', l.name)); });
  ui.on('tourPrev', () => tour.on && goStep(Math.max(0, tour.i - 1)));
  ui.on('tourNext', () => { if (!tour.on) return; if (tour.i + 1 < tour.steps.length) goStep(tour.i + 1); else stopTour(true); });
  ui.on('tourPause', () => pauseTour());
  ui.on('tourStop', () => stopTour(false));
  ui.on('timePlay', () => { toSim(); state.playing = !state.playing; ui.setPlaying(state.playing); });
  ui.on('timeScrub', (h) => { toSim(); state.hour = h; state.playing = false; ui.setPlaying(false); });
  ui.on('weather', (k) => { toSim(); state.preset = k; weather.set(k); ui.setWeather(k); });
  ui.on('quality', (m) => { state.quality = m; applyQuality(m === 'auto' ? autoTier() : m); });
  ui.on('labels', (on) => { state.labels = on; });
  ui.on('flashes', (on) => { weather.flashesEnabled = on && !reduceMotion; });
  ui.on('mapPick', (x, z) => {
    if (tour.on) pauseTour(true);
    const s = rig.shot(); s.target = new THREE.Vector3(THREE.MathUtils.clamp(x, BOUNDS.x0, BOUNDS.x1), 1, THREE.MathUtils.clamp(z, BOUNDS.z0, BOUNDS.z1)); s.target.y = Math.max(0, H(s.target.x, s.target.z));
    rig.flyTo(s);
  });
  rig.onUserInput = () => {
    hideHint();
    if (introActive) { skipIntro(); return; }
    if (tour.on && !tour.paused) { pauseTour(true); ui.toast('Đã tạm dừng bản tin. Bấm nút phát để tiếp tục.'); }
  };

  // ---------- chuột: rê, bấm ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hits = pickables.map((p) => p.hit), _q = new THREE.Vector3();
  // tia trúng nhiều hộp bấm chồng nhau: chọn công trình có khối thật gần camera nhất (hộp sát của khối đứng yên, hình thật của khối chuyển động)
  const pickAt = (cx, cy) => { const r = canvas.getBoundingClientRect(); ndc.set((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, camera); const hs = ray.intersectObjects(hits, false); if (hs.length < 2) return hs[0] ? byId.get(hs[0].object.userData.lot.id) : null;
    let best = null, bestD = Infinity;
    for (const h of hs) { const p = byId.get(h.object.userData.lot.id);
      for (const k of p.parts) if (ray.ray.intersectBox(k, _q)) { const d = _q.distanceTo(ray.ray.origin); if (d < bestD) { bestD = d; best = p; } }
      const l = ray.intersectObjects(p.live, false)[0]; if (l && l.distance < bestD) { bestD = l.distance; best = p; } }
    return best || byId.get(hs[0].object.userData.lot.id); };
  function setHover(p) { if (state.hovered === p) return; state.hovered = p; placeRing(hoverRing, p && p !== state.selected ? p : null); canvas.style.cursor = p ? 'pointer' : ''; }
  let down = null, moveQueued = null;
  canvas.addEventListener('pointermove', (e) => { if (e.buttons) return; moveQueued = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerleave', () => { moveQueued = null; setHover(null); });
  canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY, e.button]; ui.closePanels(); });
  canvas.addEventListener('pointerup', (e) => {
    if (!down || down[2] !== 0 || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    const p = pickAt(e.clientX, e.clientY); if (p) select(p.lot.id); else if (state.selected && !tour.on) clearSelection(false);
  });

  // ---------- bàn phím ----------
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || standbyOn) return;   // đang ở màn chờ: chỉ dùng nút trên màn chờ
    const tag = e.target && e.target.tagName, onRange = e.target && e.target.id === 'tl-range', onButton = tag === 'BUTTON' || tag === 'A' || tag === 'INPUT';
    hideHint();
    if (e.key === 'Escape') { if (introActive) return skipIntro(); if (ui.anyPanelOpen()) return ui.closePanels(); if (tour.on) return stopTour(false); if (state.selected) return clearSelection(true); return; }
    if (introActive) return;
    if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !onRange && !(e.target && e.target.closest && e.target.closest('#wx-seg, #q-seg'))) {
      e.preventDefault(); const d = e.key === 'ArrowRight' ? 1 : -1;
      if (tour.on) { if (d > 0) { if (tour.i + 1 < tour.steps.length) goStep(tour.i + 1); else stopTour(true); } else goStep(Math.max(0, tour.i - 1)); } else step(d);
      return;
    }
    if (e.key === ' ' && !onButton) { e.preventDefault(); if (tour.on) pauseTour(); else { toSim(); state.playing = !state.playing; ui.setPlaying(state.playing); } return; }
    if (onButton && e.key === ' ') return;
    const k = e.key.toLowerCase();
    if (k >= '1' && k <= '5') { const w = ORDER[Number(k) - 1]; toSim(); state.preset = w; weather.set(w); ui.setWeather(w); return; }
    if (k === 'l') { goLive(); return; }
    if (k === 't') { tour.on && tour.kind === 'city' ? stopTour(false) : startTour('city'); return; }
    if (k === 'h') { if (tour.on) stopTour(false); clearSelection(true); return; }
    if (k === 'b') { tour.on && tour.kind === 'news' ? stopTour(false) : startTour('news'); return; }
    if (k === '+' || k === '=') { const s = rig.shot(); s.dist = Math.max(18, s.dist * 0.7); rig.flyTo(s, { duration: 0.6 }); return; }
    if (k === '-' || k === '_') { const s = rig.shot(); s.dist = Math.min(540, s.dist * 1.4); rig.flyTo(s, { duration: 0.6 }); }
  });

  // ---------- đổi cỡ cửa sổ ----------
  const onResize = () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); post.resize(innerWidth, innerHeight); ui.initMinimap(mmCfg); };
  window.addEventListener('resize', onResize);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); ui.toast('Card đồ họa vừa bị ngắt. Hãy tải lại trang.', 15000); });

  // ---------- mở đầu ----------
  let introActive = false, introTimer = 0, hintTimer = 0;
  function hideHint() { clearTimeout(hintTimer); ui.hint(false); }
  function afterIntro() {
    const id = hashId();
    if (byId.has(id)) select(id); else if (issueOf(id)) startTour('news', issueOf(id)); else { ui.hint(true); hintTimer = setTimeout(() => ui.hint(false), 10000);
      // giờ làm việc ở Mỹ là đêm ở Hà Nội: nói rõ vì sao cảnh tối và cách xem ban ngày
      if (EN && state.mode === 'live' && sky.out.nightFactor > 0.5) ui.toast(tr('Ở {0} đang là ban đêm. Kéo thanh thời gian để xem thành phố ban ngày.', state.loc.name), 7000); }
  }
  function endIntro() { if (!introActive) return; introActive = false; clearTimeout(introTimer); ui.intro(false); afterIntro(); }
  function skipIntro() { if (!introActive) return; rig.stopFlight(); rig.apply(homeShot()); endIntro(); }
  ui.on('skipIntro', skipIntro);
  window.addEventListener('hashchange', () => { const id = hashId(); if (!id) goHome(); else if (byId.has(id) && (!state.selected || state.selected.lot.id !== id)) select(id); else if (issueOf(id)) startTour('news', issueOf(id)); });

  // ---------- chuẩn bị khung hình đầu ----------
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();   // máy có thể đã xoay trong lúc dựng thành phố, khi phần đổi cỡ cửa sổ chưa chạy
  rig.apply(reduceMotion || params.has('nointro') ? homeShot() : INTRO);
  const s0 = sunToday(); applyLive(true);
  const w0 = weather.update(0, 0, camera, rig.target, H, 0); await rest();
  sky.update(skyHour(clockHour(), s0.rise, s0.set), w0, rig.target, performance.now());
  renderWx(); refreshWeather();
  ui.loading(0.96, 'Chuẩn bị hình ảnh'); await rest();
  // biên dịch shader đúng loại khung đầu sẽ dùng: mức có hậu kỳ vẽ cảnh vào bộ đệm của nó (không chỉnh màu ở bước này), khác loại vẽ thẳng ra màn hình;
  // biên dịch nhầm loại thì khung đầu phải biên dịch lại hết (tải lần đầu ở mức Vừa, Cao lâu gần gấp đôi)
  try { renderer.setRenderTarget(post.composer ? post.composer.renderTarget1 : null); const ready = renderer.compileAsync(scene, camera); renderer.setRenderTarget(null); await ready; } catch { renderer.setRenderTarget(null); /* bỏ qua: sẽ biên dịch ở khung đầu */ }
  function startShow() {
    if (reduceMotion || params.has('nointro')) { rig.apply(homeShot()); ui.intro(false); afterIntro(); }
    else { introActive = true; ui.intro(true); setTimeout(() => { if (introActive) rig.flyTo(homeShot(), { duration: 4.6 }); }, 300); introTimer = setTimeout(endIntro, 3000); }
  }
  // bấm "LÊN SÓNG": chạy đoạn mở đầu; bấm một sản phẩm: vào thẳng toàn cảnh rồi bay tới công trình đó
  ui.on('onAir', (id) => { if (!standbyOn) return; standbyOn = false; clearInterval(sbClock); ui.doneLoading();
    if (id && byId.has(id)) { rig.apply(homeShot()); ui.intro(false); select(id); } else startShow();
    if (resting) { resting = false; applyLive(true); frame(); } });   // applyLive(true): số liệu tới trong lúc nghỉ thì vào là đúng thời tiết ngay, không đổi dần trước mắt
  // mở thẳng một công trình (#id), một số bản tin (#ban-tin-…) hoặc ?nointro: bỏ qua màn chờ, trừ khi người xem đã bấm một nút trên màn chờ lúc đang dựng (làm theo lần bấm đó)
  const link = hashId();
  if ((params.has('nointro') || byId.has(link) || issueOf(link)) && !ui.picked()) { clearInterval(sbClock); ui.loading(1, 'Sẵn sàng'); ui.doneLoading(); startShow(); }
  else { ui.loading(1, 'Sẵn sàng lên sóng'); standbyOn = true; ui.standbyReady(); }

  // dữ liệu hiển thị trên đồng hồ
  function clockData(ch, sh, w, night) {
    const base = { hour: ch, phase: tr(dayPhase(sh)), night, loc: state.loc.name };
    if (state.mode === 'live') {
      if (state.wx) { const d = describe(state.wx.code); return { ...base, label: d.label, icon: nightIcon(d.icon, night), temp: state.wx.temp, wind: windWord(state.wx.windKmh) }; }
      return { ...base, label: tr(state.wxStatus === 'loading' ? 'Đang lấy thời tiết' : 'Chưa có thời tiết thật'), icon: state.wxStatus === 'loading' ? 'cloud' : 'circle-alert', temp: null, wind: windLabel(w.wind) };
    }
    const P = PRESETS[state.preset]; return { ...base, label: night ? P.night : P.label, icon: night ? P.iconNight : P.icon, temp: null, wind: windLabel(w.wind) };
  }
  // ---------- vòng lặp ----------
  const clock = new THREE.Clock(), v = new THREE.Vector3(), fps = { acc: 0, n: 0, low: 0, high: 0, since: 0, busy: false };
  let t = 0, mmAcc = 1, timeScale = 1;   // timeScale chỉ dùng cho kiểm thử tự động
  function viewPolygon() {
    const out = [];
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ndc.set(x, y); ray.setFromCamera(ndc, camera); const o = ray.ray.origin, d = ray.ray.direction; const tt = d.y < -1e-4 ? Math.min((1 - o.y) / d.y, 900) : 900; out.push([o.x + d.x * tt, o.z + d.z * tt]); }
    return out;
  }
  // chỉ ở chế độ Tự động, đo mỗi 2 giây: dưới 34 hình mỗi giây hai lần liền thì hạ Cao → Vừa → Thấp; tới Thấp mà vẫn chậm thì giảm độ phân giải 3D
  // (1 → 0,85 → 0,75), trên 50 ba lần liền thì nâng lại một bậc; sau mỗi lần đổi chờ ít nhất 6 giây
  const SCALES = [1, 0.85, 0.75];
  const setScale = (s) => { post.setScale(s, innerWidth, innerHeight); fps.since = 0; fps.low = 0; fps.high = 0; ui.setQuality(state.quality, state.tier, QUALITY[state.tier].label, s); };
  // máy dư sức (trên 55 hình mỗi giây ba lần đo liền, lúc camera không tự bay): nâng một mức. Biên dịch shader của mức mới ở nền trước rồi mới đổi, để đỡ khựng;
  // mức vừa tự nâng (raised) phải giữ được 45 hình mỗi giây, không thì trở về mức cũ và thôi thử
  async function raise() {
    const from = state.tier, to = TIERS[TIERS.indexOf(from) + 1]; fps.busy = true;
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    try { renderer.setRenderTarget(rt); const ready = renderer.compileAsync(scene, camera); renderer.setRenderTarget(null); await ready; } catch { renderer.setRenderTarget(null); }
    rt.dispose(); fps.busy = false; fps.since = 0; fps.low = 0; fps.high = 0;
    if (state.quality === 'auto' && state.tier === from) { applyQuality(to); raised = true; }
  }
  function monitor(dt) {
    if (state.quality !== 'auto' || introActive || document.hidden || fps.busy) { fps.acc = 0; fps.n = 0; return; }
    fps.since += dt; fps.acc += dt; fps.n++;
    if (fps.acc < 2) return;
    const f = fps.n / fps.acc; fps.acc = 0; fps.n = 0;
    if (post.scale === 1 && TIERS.indexOf(state.tier) < topTier) { if (fps.since > 6 && f > 55 && !rig.flying && !tour.on) { if (++fps.high >= 3) { raise(); return; } } else fps.high = 0; }
    if (state.tier !== 'low') {
      if (fps.since > 6 && f < (raised ? 45 : 34)) { if (++fps.low >= 2) { topTier = TIERS.indexOf(state.tier) - 1; if (!raised) ui.toast('Đã giảm chất lượng hình ảnh để chạy mượt hơn'); applyQuality(TIERS[topTier]); fps.low = 0; fps.since = 0; } } else fps.low = 0;
      return;
    }
    const i = SCALES.indexOf(post.scale);
    if (fps.since > 6 && f < 34 && i < SCALES.length - 1) { if (++fps.low >= 2) setScale(SCALES[i + 1]); } else fps.low = 0;
    if (i > 0) { if (fps.since > 6 && f > 50) { if (++fps.high >= 3) setScale(SCALES[i - 1]); } else fps.high = 0; }
  }
  function frame() {
    // màn chờ che kín thành phố: vẽ khung đầu (biên dịch shader) rồi nghỉ hẳn tới khi người xem bấm vào (onAir chạy tiếp), đỡ tốn pin
    if (standbyOn) resting = true; else requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05) * timeScale; t += dt;
    if (moveQueued) { setHover(pickAt(moveQueued[0], moveQueued[1])); moveQueued = null; }
    if (state.playing) state.hour = (state.hour + dt * HOURS_PER_SEC) % 24;
    rig.update(dt); updateTour(dt);
    const sn = sunToday(), ch = clockHour(), sh = skyHour(ch, sn.rise, sn.set);
    sky.setShadowExtent(camera.position.distanceTo(rig.target) * 0.62);
    const w = weather.update(dt, t, camera, rig.target, H, sky.out.nightFactor, sky.out.sunElev);
    WIND.yaw = Math.atan2(-weather.windDir.x, -weather.windDir.y);
    const look = sky.update(sh, w, rig.target, performance.now());
    for (const m of night.windows) m.emissiveIntensity = look.windows;
    for (const m of night.lamps) m.emissiveIntensity = look.lamps;
    for (const m of night.glow) m.emissiveIntensity = look.glow;
    renderer.toneMappingExposure = look.exposure;
    const at = reduceMotion ? 0 : t, adt = reduceMotion ? 0 : dt; for (const f of ambient) f(at, adt);
    const pulse = reduceMotion ? 0.7 : 0.55 + 0.3 * Math.sin(t * 3.2);
    selRing.material.opacity = pulse; hoverRing.material.opacity = 0.6;
    post.render(dt, look);
    ui.updateMarkers(pickables, camera, innerWidth, innerHeight, state.selected, state.hovered, state.labels, v);
    ui.setClock(clockData(ch, sh, w, look.nightFactor > 0.5)); ui.setTimeline(ch, state.playing);
    mmAcc += dt; if (mmAcc > 0.08) { mmAcc = 0; ui.drawMinimap(viewPolygon(), rig.target, state.selected && state.selected.lot.id); }
    monitor(dt);
  }
  frame();
  window.__city = { select, startTour, stopTour, goStep, tour, BOUNDS, MAP_BOUNDS, SCENERY, state, weather, rig, camera, renderer, post, applyQuality, HOME, PHONE_HOME, homeShot, pickables, pickAt, placeShot, byId, ui,
    setTimeScale: (k) => { timeScale = Math.max(0.1, Math.min(10, k)); },
    setWeather: (k, instant) => { ui.h.weather(k); if (instant) weather.set(k, true); }, setHour: (h) => ui.h.timeScrub(h),
    goLive, toSim, refreshWeather, NEWS, ARCHIVE, islands, sunToday: () => sunToday(), clockHour,
    view: (id) => { if (id) { select(id, { fly: false }); rig.apply(placeShot(byId.get(id))); } else { clearSelection(false); rig.apply(homeShot()); } } };
}

if (!webgl2()) noGL(); else start().catch((e) => { console.error(e); noGL(tr('Có lỗi khi dựng thành phố. Hãy tải lại trang.')); });
