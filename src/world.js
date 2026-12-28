// Dựng toàn bộ thành phố bằng code: địa hình tới chân trời, biển, sông, đường, công trình, cây.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LOTS } from './lots.js';
import { ROADS, RIVER, TRACK, shoreZ, CORE } from './layout.js';

export const night = { windows: [], lamps: [], glow: [] };            // vật liệu sáng lên theo giờ
export const ambient = [];                                            // các hàm chạy mỗi khung hình
export const SWAY = { time: { value: 0 }, wind: { value: 0.25 } };    // cây đung đưa theo gió
export const surfaces = { roads: [], terrain: null, water: [] };      // để thời tiết làm ướt đường, gợn nước

// ============================================================ ngẫu nhiên có hạt giống, nhiễu
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const R = rng(1125);
const pick = (a) => a[Math.floor(R() * a.length)];
const between = (a, b) => a + (b - a) * R();
function hash(i, j) { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967295; }
function vnoise(x, z) { const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz; }
const fbm = (x, z) => vnoise(x, z) * 0.55 + vnoise(x * 2.1, z * 2.1) * 0.3 + vnoise(x * 4.3, z * 4.3) * 0.15;
const smooth = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };

// ============================================================ hình học 2D
function nearest(px, pz, pts) {
  let best = { d: 1e9, x: 0, z: 0 };
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
    const x = ax + t * dx, z = az + t * dz, d = Math.hypot(px - x, pz - z);
    if (d < best.d) best = { d, x, z };
  }
  return best;
}
const RBOX = RIVER.reduce((b, [x, z]) => ({ x0: Math.min(b.x0, x), x1: Math.max(b.x1, x), z0: Math.min(b.z0, z), z1: Math.max(b.z1, z) }), { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 });
const riverDist = (x, z, pad = 40) => (x < RBOX.x0 - pad || x > RBOX.x1 + pad || z < RBOX.z0 - pad || z > RBOX.z1 + pad) ? 1e9 : nearest(x, z, RIVER).d;
export const lotPos = (l) => [l.at[0], l.coast !== undefined ? shoreZ(l.at[0]) + l.coast : l.at[1]];
const SEA_LOTS = new Set(['pier', 'harbor', 'karstBay', 'fishingVillage', 'resortIsland', 'windFarm']);
const FREE_LOTS = new Set([...SEA_LOTS, 'beach', 'vineyard', 'riceField', 'village']);

// ============================================================ địa hình
const bump = (x, z, cx, cz, r, h) => h * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r) * 1.4);
// thung lũng làng quê: 0 trong thành phố và dải ven biển, 1 ở cánh đồng phía bắc và hai bên thành phố
export function plainK(x, z) {
  const sh = shoreZ(x), north = smooth(-50, -64, z), side = smooth(98, 118, Math.abs(x)) * smooth(sh - 10, sh - 24, z);
  return Math.max(north, side);
}
const plainH = (x, z) => 2.35 + (vnoise(x * 0.013 + 7, z * 0.013 + 3) - 0.5) * 0.5;
// núi: dãy phía bắc ngay sau các làng, hai dãy hai bên, ra tới biển thành mũi đất ở hai đầu
export function mountainK(x, z) {
  const sh = shoreZ(x), north = smooth(-128, -300, z), inland = smooth(sh - 10, sh - 120, z);
  const east = smooth(176, 330, x) * inland, west = smooth(-166, -320, x) * inland, head = smooth(250, 420, Math.abs(x));
  return Math.max(north, east, west, head);
}
// khoảng cách tới đường ray (chỉ tính dọc tuyến ray phía đông), để giữ một dải phẳng cho ray
const trackDist = (x, z) => { if (x < -10 || x > 320) return 1e9; let i = 0; while (i < TRACK.length - 2 && x > TRACK[i + 1][0]) i++; const [ax, az] = TRACK[i], [bx, bz] = TRACK[i + 1], u = Math.min(1, Math.max(0, (x - ax) / (bx - ax))); return Math.abs(z - (az + (bz - az) * u)); };
function hShape(x, z) {
  let h = 1.4 + (20 - z) * 0.03;
  const sh = shoreZ(x), coastK = smooth(sh - 12, sh - 4, z);
  h += (fbm(x * 0.045 + 3, z * 0.045) - 0.5) * 1.6 * (1 - 0.75 * coastK);
  if (z > sh - 4) h -= (z - (sh - 4)) * 0.45;
  if (z < sh - 2.6) h = Math.max(h, 0.75 + (sh - 2.6 - z) * 0.03);
  h += bump(x, z, -50, -38, 11, 7) + bump(x, z, 66, -39, 11, 4.5) + bump(x, z, -72, -50, 12, 5) + bump(x, z, 70, 2, 9, 2.5);
  const P = plainK(x, z);
  if (P > 0) h += (plainH(x, z) - h) * P;
  h += bump(x, z, -108, 18, 9, 3.2);   // gò đất dưới đài ngắm cảnh
  const k = mountainK(x, z);
  if (k > 0) {
    const n = fbm(x * 0.011 + 4, z * 0.011 + 7), r = 1 - Math.abs(fbm(x * 0.026 + 9, z * 0.026) * 2 - 1);
    const deep = smooth(-190, -460, z) + smooth(240, 520, Math.abs(x));   // càng vào sâu càng cao
    const rd = riverDist(x, z, 150), valley = smooth(10, 140, rd);   // thung lũng sông rộng, hai bên thoải dần
    const m = (16 + 46 * n + 30 * r * r + 70 * Math.min(1, deep)) * (0.1 + 0.9 * valley * valley);
    // chân núi là dải đồi thấp nhấp nhô (mạnh nhất khi k khoảng 1/3), núi mọc lên dần theo k^1.6 thay vì dựng thành vách
    const hills = Math.max(0, fbm(x * 0.03 + 2, z * 0.03 + 5) - 0.3) * 30 * Math.sin(Math.PI * Math.min(1, k * 1.5)) * smooth(6, 40, rd) * smooth(5, 18, trackDist(x, z));
    h = Math.max(h, h * (1 - k) + (plainH(x, z) + m * Math.pow(k, 1.6)) * k + hills);
  }
  return Math.max(h, -14);
}
// ---- cảnh ở chân núi: hồ trong thung lũng sông phía bắc, ao của trang trại, đồi thoải để ngắm cảnh, trang trại
export const LAKE = { x: 22, z: -262, rx: 26, rz: 16 }, POND = { x: 102, z: -200, rx: 6.5, rz: 4.2 }, VIEW = { x: -92, z: -218, r: 24, h: 9 }, FARM = { x: 122, z: -192 };
// vùng camera được đi tới thêm ngoài các công trình (main.js nới vùng xem để tới được hồ, đồi ngắm cảnh, trang trại)
export const SCENERY = [{ x: LAKE.x, z: LAKE.z, r: 34 }, { x: VIEW.x, z: VIEW.z, r: 28 }, { x: FARM.x, z: FARM.z, r: 40 }];
LAKE.y = hShape(LAKE.x, LAKE.z) + 0.2; POND.y = hShape(POND.x, POND.z) + 0.15;
// lòng hồ trũng dưới mực nước, bờ thoải dần về địa hình xung quanh
function basin(h, x, z, b, depth) {
  const e = Math.hypot((x - b.x) / b.rx, (z - b.z) / b.rz); if (e >= 2) return h;
  return e < 1 ? Math.min(h, b.y - 0.35 - depth * (1 - e * e)) : h + (b.y + 0.45 - h) * (1 - smooth(1, 2, e));
}
function hBase(x, z) { return basin(basin(hShape(x, z) + bump(x, z, VIEW.x, VIEW.z, VIEW.r, VIEW.h), x, z, LAKE, 3), x, z, POND, 1.2); }
const FLAT = LOTS.filter((l) => !FREE_LOTS.has(l.build)).map((l) => { const [x, z] = lotPos(l); return { x, z, r: Math.hypot(l.fp[0], l.fp[1]) / 2, h: hBase(x, z) }; }).concat([{ x: FARM.x, z: FARM.z - 4, r: 12, h: hBase(FARM.x, FARM.z - 4) }]);
const FLAT_BOX = FLAT.reduce((b, f) => ({ x0: Math.min(b.x0, f.x - f.r - 4), x1: Math.max(b.x1, f.x + f.r + 4), z0: Math.min(b.z0, f.z - f.r - 4), z1: Math.max(b.z1, f.z + f.r + 4) }), { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 });
const riverLevel = (x, z) => Math.max(0.02, hBase(x, z) - 0.85);
export function H(x, z) {
  let h = hBase(x, z);
  if (x > FLAT_BOX.x0 && x < FLAT_BOX.x1 && z > FLAT_BOX.z0 && z < FLAT_BOX.z1) for (const f of FLAT) { const d = Math.hypot(x - f.x, z - f.z); if (d < f.r + 3) h += (f.h - h) * (1 - smooth(f.r, f.r + 3, d)); }
  if (riverDist(x, z, 6) < 4.4) { const n = nearest(x, z, RIVER), bed = riverLevel(n.x, n.z) - 0.7, w = 1 - smooth(1.7, 4.4, n.d); h = Math.min(h, h + (bed - h) * w); }
  return h;
}
// ---- cánh đồng lúa: các vạt màu mềm, liền mạch (không chia ô), vẽ thẳng lên mặt đất
// chỗ không có lúa: quanh làng, đình, chùa, nhà máy, công viên giải trí, chòi canh; bờ sông; ven biển; sườn núi
const FIELD_HOLES = LOTS.filter((l) => ['village', 'communalHouse', 'pagoda', 'factory', 'themePark', 'riceField'].includes(l.build))
  .map((l) => { const [x, z] = lotPos(l); return { x, z, r: l.build === 'riceField' ? 3 : Math.max(l.fp[0], l.fp[1]) / 2 + 2 }; })
  .concat([{ x: FARM.x, z: FARM.z, r: 32 }, { x: VIEW.x, z: VIEW.z, r: 18 }, { x: LAKE.x, z: LAKE.z, r: 34 }]);   // trang trại, đồi ngắm cảnh, hồ: cỏ, không vẽ ruộng
export function fieldMask(x, z, h = H(x, z)) {
  let k = plainK(x, z) * smooth(-178, -158, z); if (k <= 0) return 0;   // chân đồi phía bắc để cỏ và rừng, không vẽ ruộng
  if (z > shoreZ(x) - 9) return 0;
  k *= 1 - smooth(plainH(x, z) + 1.2, plainH(x, z) + 4, h);
  const rd = riverDist(x, z, 8); if (rd < 7) k *= smooth(3.8, 7, rd);
  for (const m of FIELD_HOLES) { const d = Math.hypot(x - m.x, z - m.z); if (d < m.r + 4) k *= smooth(m.r, m.r + 4, d); }
  return k;
}
const FIELD_COLORS = ['#A9D074', '#7DB458', '#D2B95A'].map((c) => new THREE.Color(c));   // mạ non, lúa xanh, lúa chín
function addFieldShader(material) {
  material.customProgramCacheKey = () => 'terrain-fields';
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uField = { value: FIELD_COLORS };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aField; varying float vField; varying vec2 vWXZ;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvField = aField; vWXZ = (modelMatrix * vec4(transformed, 1.0)).xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying float vField; varying vec2 vWXZ; uniform vec3 uField[3];
float fHash(vec2 i) { uvec2 q = uvec2(ivec2(i) + 8192); uint h = q.x * 374761393u + q.y * 668265263u; h = (h ^ (h >> 13u)) * 1274126177u; h ^= (h >> 16u); return float(h & 0xFFFFu) / 65535.0; }
float fNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(fHash(i), fHash(i + vec2(1.0, 0.0)), f.x), mix(fHash(i + vec2(0.0, 1.0)), fHash(i + vec2(1.0, 1.0)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  float px = length(fwidth(vWXZ));
  if (vField > 0.002) {
    vec2 p = vWXZ;
    float n1 = fNoise(p * 0.028) * 0.62 + fNoise(p * 0.071 + 3.1) * 0.38;
    float n2 = fNoise(p * 0.045 + 11.7) * 0.7 + fNoise(p * 0.12 + 5.3) * 0.3;
    vec3 c = mix(uField[0], uField[1], smoothstep(0.32, 0.68, n1));
    c = mix(c, uField[2], smoothstep(0.58, 0.78, n2) * 0.9);
    c *= 1.0 + (fNoise(p * 0.55) - 0.5) * 0.1 * (1.0 - smoothstep(0.25, 1.1, px));
    diffuseColor.rgb = mix(diffuseColor.rgb, c, vField);
  }
}`);
  };
}
const slopeAt = (x, z) => Math.max(Math.abs(H(x + 1, z) - H(x - 1, z)), Math.abs(H(x, z + 1) - H(x, z - 1))) / 2;

// ============================================================ vật liệu và hình khối
const matCache = new Map();
function mat(color, o = {}) { const k = color + JSON.stringify(o); if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true, ...o })); return matCache.get(k); }
function glowMat(color, base = '#cfcfcf') { const m = new THREE.MeshStandardMaterial({ color: base, emissive: color, emissiveIntensity: 0, roughness: 0.6 }); night.glow.push(m); return m; }
const BOX = new THREE.BoxGeometry(1, 1, 1);
const shadow = (m, cast = true) => { m.castShadow = cast; m.receiveShadow = true; return m; };
function box(p, w, h, d, color, x = 0, y = 0, z = 0, ry = 0) { const m = new THREE.Mesh(BOX, typeof color === 'string' ? mat(color) : color); m.scale.set(w, h, d); m.position.set(x, y + h / 2, z); m.rotation.y = ry; p.add(shadow(m)); return m; }
function cyl(p, r, h, color, x = 0, y = 0, z = 0, o = {}) { const m = new THREE.Mesh(new THREE.CylinderGeometry(o.top ?? r, r, h, o.seg || 18, 1, !!o.open), typeof color === 'string' ? mat(color, o.mat || {}) : color); m.position.set(x, y + h / 2, z); p.add(shadow(m)); return m; }
function cone(p, r, h, color, x, y, z, seg = 16, ry = 0) { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), typeof color === 'string' ? mat(color) : color); m.position.set(x, y + h / 2, z); m.rotation.y = ry; p.add(shadow(m)); return m; }
const ROOF = (() => { const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0, 0.5); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -0.5); return g; })();
// mái hai dốc: đỉnh mái chạy theo trục z cục bộ (xoay ry = PI/2 để đỉnh chạy theo x)
function gable(p, w, h, d, color, x, y, z, ry = 0) { const m = new THREE.Mesh(ROOF, mat(color)); m.scale.set(w, h / 0.5, d); m.position.set(x, y, z); m.rotation.y = ry; p.add(shadow(m)); return m; }
function disc(p, r, color, x, y, z, rx = Math.PI / 2) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.08, 24), typeof color === 'string' ? mat(color, { flatShading: false }) : color); m.rotation.x = rx; m.position.set(x, y, z); p.add(m); return m; }
function rod(p, a, b, r, color) { const v = new THREE.Vector3().subVectors(b, a), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, v.length(), 6), mat(color)); m.position.copy(a).addScaledVector(v, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); p.add(shadow(m)); return m; }

// ---- mặt tiền có cửa sổ (sáng đèn ban đêm)
function facadeTextures(kind) {
  const N = 8, C = 32, S = N * C, mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
  const day = mk(), nite = mk(), d = day.getContext('2d'), n = nite.getContext('2d'); const r = rng(kind.length * 7);
  d.fillStyle = '#fff'; d.fillRect(0, 0, S, S); n.fillStyle = '#000'; n.fillRect(0, 0, S, S);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = i * C, y = j * C, lit = r() < 0.4, warm = ['#FFD58A', '#FFE3A6', '#FFC66B'][Math.floor(r() * 3)];
    if (kind === 'bands') { d.fillStyle = '#7391B3'; d.fillRect(x, y + 3, C, C * 0.66); d.fillStyle = '#fff'; d.fillRect(x + C - 2, y + 3, 2, C * 0.66); if (lit) { n.fillStyle = warm; n.fillRect(x, y + 3, C - 2, C * 0.66); } }
    else if (kind === 'euro') {
      // cửa sổ cao, khung trắng, hai cánh chớp sẫm (bị nhuộm theo màu tường)
      d.fillStyle = '#8a8a8a'; d.fillRect(x + 6, y + 6, 4, C - 10); d.fillRect(x + C - 10, y + 6, 4, C - 10);
      d.fillStyle = '#F4F4F2'; d.fillRect(x + 10, y + 5, C - 20, C - 8);
      d.fillStyle = '#56657A'; d.fillRect(x + 11, y + 6, C - 22, C - 10);
      d.fillStyle = '#F4F4F2'; d.fillRect(x + 15, y + 6, 1, C - 10);
      if (lit) { n.fillStyle = warm; n.fillRect(x + 11, y + 6, C - 22, C - 10); }
    } else { d.fillStyle = '#6F7E93'; d.fillRect(x + 7, y + 6, C - 14, C - 13); if (lit) { n.fillStyle = warm; n.fillRect(x + 7, y + 6, C - 14, C - 13); } }
  }
  const tex = (c) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  return { day: tex(day), night: tex(nite) };
}
const FACADE = { grid: facadeTextures('grid'), bands: facadeTextures('bands'), euro: facadeTextures('euro') };
const CELL = { grid: [1.1, 1.3], bands: [1.0, 1.0], euro: [1.2, 1.45] };
const facadeCache = new Map();
function facadeMat(kind, color) {
  const k = kind + color;
  if (!facadeCache.has(k)) { const t = FACADE[kind]; const m = new THREE.MeshStandardMaterial({ color, map: t.day, emissive: '#fff', emissiveMap: t.night, emissiveIntensity: 0, roughness: kind === 'bands' ? 0.45 : 0.85, metalness: kind === 'bands' ? 0.15 : 0 }); night.windows.push(m); facadeCache.set(k, m); }
  return facadeCache.get(k);
}
function facadeGeo(w, h, d, kind, groundOffset = 0.25) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, [cw, ch] = CELL[kind], faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  const ou = Math.floor(R() * 8) / 8, ov = Math.floor(R() * 8) / 8;
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; const cells = faces[f][0] / cw; uv.setXY(i, (uv.getX(i) * cells + (Math.round(cells) - cells) / 2) / 8 + ou, (uv.getY(i) * faces[f][1] - groundOffset) / ch / 8 + ov); }
  return g;
}
// khối nhà có cửa sổ; mái phẳng
function tower(p, w, h, d, color, x, z, kind = 'grid', y = 0, roof = '#8C9099') {
  const side = facadeMat(kind, color), top = mat(roof);
  const m = new THREE.Mesh(facadeGeo(w, h, d, kind), [side, side, top, top, side, side]); m.position.set(x, y + h / 2, z); p.add(shadow(m)); return m;
}

// ---- vật thể lặp lại số lượng lớn
const buckets = new Map();
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
function inst(key, geo, material, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, color = null, cast = true, rx = 0) { if (!buckets.has(key)) buckets.set(key, { geo, material, items: [], cast }); buckets.get(key).items.push({ x, y, z, ry, rx, sx, sy, sz, color }); }
const INST_MESHES = new Map();
// mật độ rừng xa theo mức chất lượng (main.js gọi khi đổi mức; mức Thấp vẽ một nửa số cây xa). Thứ tự cây xa đã xáo trộn nên bớt đi đều khắp nơi
const FOREST_LOW = new Map();   // nhóm cây rừng -> số cây giữ lại ở mức Thấp (những cây đầu nhóm, đã xáo trộn)
export function forestDetail(low) {
  for (const [key, n] of FOREST_LOW) { const im = INST_MESHES.get(key); if (!im) continue; im.count = low ? n : im.instanceMatrix.count; if (!key.startsWith('far')) im.castShadow = !low; }
}
async function flushInst(scene) {
  for (const [key, b] of buckets) {
    if (tired()) await rest();
    const im = new THREE.InstancedMesh(b.geo, b.material, b.items.length); im.name = key; INST_MESHES.set(key, im);
    b.items.forEach((it, i) => { _m.compose(_v.set(it.x, it.y, it.z), it.q ? _q.copy(it.q) : _q.setFromEuler(_e.set(it.rx, it.ry, 0)), _s.set(it.sx, it.sy, it.sz)); im.setMatrixAt(i, _m); if (it.color) im.setColorAt(i, new THREE.Color(it.color)); });
    im.castShadow = b.cast; im.receiveShadow = true; if (b.material === WHITE) im.customDepthMaterial = SWAY_DEPTH; scene.add(im);
  }
  buckets.clear();
}
const WHITE = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.85, flatShading: true });
// cây đung đưa theo gió: dịch đỉnh tán trong shader (cả ở lượt vẽ bóng, để bóng khớp với cây)
function addSway(material) {
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uSwayTime = SWAY.time; sh.uniforms.uSwayWind = SWAY.wind;
    sh.vertexShader = 'uniform float uSwayTime;\nuniform float uSwayWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
  float swPh = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
  float swH = max(position.y + 1.0, 0.0);
  float swA = (sin(uSwayTime * (1.1 + uSwayWind * 1.6) + swPh) * 0.65 + sin(uSwayTime * 2.9 + swPh * 1.7) * 0.35) * uSwayWind * 0.07 * swH;
  transformed.x += swA; transformed.z += swA * 0.45;
#endif`);
  };
  material.customProgramCacheKey = () => 'sway-v1';
}
addSway(WHITE);
const SWAY_DEPTH = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); addSway(SWAY_DEPTH);
const TRUNK = new THREE.CylinderGeometry(0.12, 0.17, 1, 6); TRUNK.translate(0, 0.5, 0);
const CROWN = new THREE.IcosahedronGeometry(1, 0);
const PINE = new THREE.ConeGeometry(1, 1, 7); PINE.translate(0, 0.5, 0);
const CYPRESS = new THREE.SphereGeometry(1, 7, 6); CYPRESS.translate(0, 1, 0);
const GREENS = ['#5FA84A', '#4E9A3F', '#6DB656', '#3F8A3A', '#7FBF5A', '#8CC063'];
function tree(x, z, s = 1, kind = 'round', y = H(x, z)) {
  y -= 0.05;
  if (kind === 'cypress') { inst('trunk', TRUNK, mat('#7A5A3A'), x, y, z, 0, s * 0.8, s * 0.5, s * 0.8); inst('cypress', CYPRESS, WHITE, x, y + s * 0.3, z, 0, s * 0.42, s * 1.7, s * 0.42, pick(['#2F6B3A', '#356F3B', '#2B5E36'])); return; }
  inst('trunk', TRUNK, mat('#8A6440'), x, y, z, 0, s, s * (kind === 'pine' ? 0.7 : 1.1), s);
  if (kind === 'pine') inst('pine', PINE, WHITE, x, y + s * 0.5, z, R() * 6, s * 0.95, s * 2.6, s * 0.95, pick(['#3F7F45', '#4A8C4C', '#356E3E']));
  else inst('crown', CROWN, WHITE, x, y + s * 1.55, z, R() * 6, s * 0.95, s * 0.85, s * 0.95, pick(GREENS));
}
// cây đặt trong nhóm công trình (toạ độ cục bộ)
function ltree(g, x, z, s = 0.8, kind = 'round', y = 0) { const p = g.localToWorld(new THREE.Vector3(x, y, z)); tree(p.x, p.z, s, kind, p.y + 0.05); }
function bench(p, x, z, ry = 0) { box(p, 1.0, 0.12, 0.35, '#9C6B3F', x, 0.35, z, ry); box(p, 0.9, 0.35, 0.08, '#4B4F57', x, 0, z, ry); }
function flag(p, x, z, color, h = 4, y = 0) { cyl(p, 0.05, h, '#D8DBE0', x, y, z); box(p, 0.9, 0.55, 0.04, color, x + 0.48, y + h - 0.7, z); }
function umbrella(p, x, z, color, y = 0) { cyl(p, 0.03, 1.3, '#9AA1AB', x, y, z); cone(p, 0.95, 0.4, color, x, y + 1.25, z, 8); }
function plinth(g, w, d) { box(g, w, 5, d, '#B3A894', 0, -5, 0); }

// ---- đường cong
function sampleCurve(pts, step = 0.8) {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  const n = Math.max(2, Math.ceil(c.getLength() / step)); return c.getSpacedPoints(n).map((p) => ({ x: p.x, z: p.z }));
}
function ribbon(samples, w, material, yOff = 0.07) {
  const pos = [], idx = [], uv = []; let run = 0;
  samples.forEach((s, i) => {
    if (i > 0) run += Math.hypot(s.x - samples[i - 1].x, s.z - samples[i - 1].z); uv.push(0, run / 6, 1, run / 6);
    const a = samples[Math.max(0, i - 1)], b = samples[Math.min(samples.length - 1, i + 1)];
    let tx = b.x - a.x, tz = b.z - a.z; const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L; s.nx = -tz; s.nz = tx; s.tx = tx; s.tz = tz;
    const y = s.y + yOff; pos.push(s.x + s.nx * w / 2, y, s.z + s.nz * w / 2, s.x - s.nx * w / 2, y, s.z - s.nz * w / 2);
    if (i > 0) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  material.side = THREE.DoubleSide; const m = new THREE.Mesh(g, material); m.receiveShadow = true; return m;
}

// ---- ô lưới đánh dấu đất đã dùng
const OCC = { x0: -300, z0: -360, W: 1200, D: 1040, k: 2, a: new Uint8Array(1200 * 1040) };
const occIdx = (x, z) => { const i = Math.floor((x - OCC.x0) * OCC.k), j = Math.floor((z - OCC.z0) * OCC.k); return i < 0 || j < 0 || i >= OCC.W || j >= OCC.D ? -1 : j * OCC.W + i; };
const occ = (x, z) => { const k = occIdx(x, z); return k < 0 ? 1 : OCC.a[k]; };
const mark = (x, z) => { const k = occIdx(x, z); if (k >= 0) OCC.a[k] = 1; };
function markRect(cx, cz, w, d, ry = 0, pad = 0) { const c = Math.cos(ry), s = Math.sin(ry); for (let u = -w / 2 - pad; u <= w / 2 + pad; u += 0.3) for (let v = -d / 2 - pad; v <= d / 2 + pad; v += 0.3) mark(cx + u * c + v * s, cz - u * s + v * c); }
function rectFree(cx, cz, w, d, ry) { const c = Math.cos(ry), s = Math.sin(ry), W = w / 2 - 0.3, Dd = d / 2 - 0.3; for (let u = -W; u <= W + 0.01; u += W / 2) for (let v = -Dd; v <= Dd + 0.01; v += Dd / 2) if (occ(cx + u * c + v * s, cz - u * s + v * c)) return false; return true; }

// ---- biển tên trên tòa nhà (chữ vẽ bằng canvas, sáng nhẹ ban đêm)
function sign(p, text, w, h, x, y, z, ry = 0, bg = '#23324A', fg = '#FFFFFF') {
  const c = document.createElement('canvas'), H0 = 128, W0 = Math.round(H0 * w / h); c.width = W0; c.height = H0;
  const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, W0, H0);
  let fs = 78; g.font = `700 ${fs}px "Be Vietnam Pro", system-ui, sans-serif`; while (g.measureText(text).width > W0 * 0.9 && fs > 20) { fs -= 4; g.font = `700 ${fs}px "Be Vietnam Pro", system-ui, sans-serif`; }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W0 / 2, H0 / 2 + fs * 0.06);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0, roughness: 0.6 }); night.windows.push(m);
  const side = mat(bg);
  const mesh = new THREE.Mesh(BOX, [side, side, side, side, m, side]); mesh.scale.set(w, h, 0.12); mesh.position.set(x, y, z); mesh.rotation.y = ry; p.add(mesh); return mesh;
}
// ============================================================ CÔNG TRÌNH
const B = {};
B.mall = (g, wx, wz, l) => {
  box(g, 18, 0.06, 12, '#DADDE2');
  tower(g, 17, 3.8, 9.4, '#E9ECEF', 0, -1.2, 'bands', 0, '#C9CED6');
  tower(g, 13, 5.6, 7.0, '#CFDAE5', -1.5, -2.0, 'bands', 3.8, '#B9C0C9');
  box(g, 13.2, 0.3, 7.2, '#9AA3AE', -1.5, 9.4, -2.0);
  for (const [x, z] of [[-5, -3], [-1, -4], [2.5, -2.5]]) box(g, 1.6, 0.8, 1.2, '#B7BCC4', x, 9.7, z);
  const glassM = new THREE.MeshStandardMaterial({ color: '#9ECBEA', transparent: true, opacity: 0.72, roughness: 0.08, metalness: 0.3 });
  const at = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 2.9, 8.6, 28), glassM); at.position.set(5.6, 4.3, 2.2); g.add(shadow(at));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2.9, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat('#BFD8EA', { flatShading: false, roughness: 0.15, metalness: 0.35 })); dome.position.set(5.6, 8.6, 2.2); g.add(shadow(dome));
  for (let k = 0; k < 4; k++) cyl(g, 2.95, 0.12, '#E9ECEF', 5.6, 1.9 + k * 2.1, 2.2);
  sign(g, l.sign, 8.8, 1.3, -3.5, 7.3, 1.57, 0, '#14897A');
  box(g, 7, 0.25, 2.2, '#14897A', -3.5, 3.1, 4.6); for (const x of [-6.6, -0.4]) cyl(g, 0.1, 3.1, '#D9DCE1', x, 0, 5.5);
  const cols = ['#E8453C', '#F2A93B', '#2F6FD6', '#A54BC2'];
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(BOX, glowMat(cols[i], cols[i])); m.scale.set(0.7, 2.6, 0.1); m.position.set(-7.6 + i * 1.0, 2.2, 3.58); g.add(m); }
  for (const x of [-7.6, -4.4, 0.2, 7.6]) ltree(g, x, 5.4, 0.6);
};
B.hospital = (g, wx, wz, l) => {
  box(g, 16, 0.06, 14, '#E6E9ED'); box(g, 15, 0.07, 4.2, '#9ACB78', 0, 0, 4.6);
  tower(g, 12, 9.2, 6, '#FAFBFC', -1.5, -3.6, 'grid', 0, '#CED3DA');
  tower(g, 4.6, 5.2, 6.4, '#F1F4F7', -5.6, 1.6, 'grid', 0, '#CED3DA');
  tower(g, 6.4, 4.2, 7.2, '#F1F4F7', 4.6, -0.2, 'grid', 0, '#CED3DA');
  box(g, 12.1, 0.5, 6.1, '#2E9E8F', -1.5, 5.0, -3.6);
  const red = glowMat('#FF4D45', '#E0342C');
  for (const [w, d] of [[4.2, 1.3], [1.3, 4.2]]) { const c = new THREE.Mesh(BOX, red); c.scale.set(w, 0.22, d); c.position.set(-1.5, 9.3, -3.6); g.add(c); }
  for (const [w, h] of [[1.9, 0.55], [0.55, 1.9]]) { const c = new THREE.Mesh(BOX, red); c.scale.set(w, h, 0.14); c.position.set(-5.2, 7.6, -0.55); g.add(c); }
  sign(g, l.sign, 6.6, 1.35, 1.6, 7.5, -0.52, 0, '#FFFFFF', '#E0342C');
  cyl(g, 2.1, 0.14, '#4A4F57', 4.6, 4.2, -0.2); cyl(g, 1.75, 0.15, '#F2C14E', 4.6, 4.2, -0.2, { seg: 32 });
  cyl(g, 1.55, 0.17, '#4A4F57', 4.6, 4.2, -0.2, { seg: 32 }); for (const x of [4.1, 5.1]) box(g, 0.22, 0.05, 1.5, '#FFFFFF', x, 4.37, -0.2); box(g, 1.0, 0.05, 0.22, '#FFFFFF', 4.6, 4.37, -0.2);
  box(g, 4.4, 0.3, 2.4, '#E0342C', -1.5, 2.6, 1.0); for (const x of [-3.4, 0.4]) cyl(g, 0.1, 2.6, '#D9DCE1', x, 0, 2.0);
  for (const x of [-6.6, -4.6, 2.6, 4.6, 6.6]) ltree(g, x, 5.4, 0.7);
};
B.square = (g) => {
  box(g, 13, 0.06, 11, '#D9CCB3'); box(g, 9, 0.065, 7, '#CDBEA2');
  cyl(g, 1.9, 0.55, '#CFC3AC', 0, 0, 0); const w = cyl(g, 1.65, 0.06, '#5DB4E3', 0, 0.52, 0, { mat: { roughness: 0.2 } }); w.castShadow = false;
  cyl(g, 0.28, 1.3, '#CFC3AC', 0, 0.4, 0); cyl(g, 0.75, 0.15, '#CFC3AC', 0, 1.6, 0); cyl(g, 0.15, 0.8, '#B9AD96', 0, 1.75, 0); cone(g, 0.3, 0.5, '#B9AD96', 0, 2.55, 0, 8);
  const cols = ['#2E7D5B', '#F4EFE6', '#B23A30', '#2E7D5B', '#F4EFE6'];
  for (let i = 0; i < 5; i++) for (const z of [2.6, 4.3]) {
    const x = -4.6 + i * 2.3; umbrella(g, x, z, cols[i]); cyl(g, 0.3, 0.55, '#F4F4F2', x, 0, z);
    for (const a of [0.3, 2.4, 4.4]) box(g, 0.24, 0.32, 0.24, '#5B4636', x + Math.cos(a) * 0.62, 0, z + Math.sin(a) * 0.62);
  }
  for (const [x, z] of [[-5.6, -4.3], [5.6, -4.3], [-5.6, 0.8], [5.6, 0.8]]) { box(g, 1.2, 0.45, 1.2, '#BFB19A', x, 0, z); ltree(g, x, z, 0.85, 'round', 0.45); }
  bench(g, -3, -3.6); bench(g, 3, -3.6);
};
B.townHall = (g, wx, wz, l) => {
  tower(g, 11, 6.8, 5.6, '#EBD3A4', 0, -0.6, 'euro', 0, '#C9B48E');
  gable(g, 6.2, 2.4, 11.5, '#A9482F', 0, 6.8, -0.6, Math.PI / 2);
  for (let i = 0; i < 5; i++) { box(g, 1.3, 2.1, 0.08, '#5A4A3E', -4 + i * 2, 0, 2.22); cyl(g, 0.65, 0.08, '#5A4A3E', -4 + i * 2, 2.05, 2.22).rotation.x = Math.PI / 2; }
  box(g, 2.8, 13, 2.8, '#E2C894', 0, 0, 2.0); box(g, 3.1, 0.35, 3.1, '#C9B48E', 0, 13, 2.0);
  for (const [x, z] of [[0, 3.42], [0, 0.58], [1.42, 2], [-1.42, 2]]) box(g, x ? 0.06 : 1.0, 1.6, x ? 1.0 : 0.06, '#4C4038', x, 10.9, z);
  disc(g, 0.85, '#FBFAF6', 0, 8.6, 3.42); box(g, 0.08, 0.6, 0.04, '#2E2A26', 0, 8.6, 3.48); box(g, 0.45, 0.07, 0.04, '#2E2A26', 0.2, 8.6, 3.48);
  cone(g, 2.1, 4.6, '#4F5B6B', 0, 13.35, 2.0, 4, Math.PI / 4); flag(g, 0, 2.0, '#3E6FD6', 2.2, 17.9);
  for (let s = 0; s < 3; s++) box(g, 4 - s * 0.4, 0.15, 0.6, '#D6C6A8', 0, s * 0.15, 4.0 - s * 0.35);
  sign(g, l.sign, 3.6, 0.6, -3.8, 4.4, 2.26, 0, '#2B3A55'); 
};
B.market = (g, wx, wz, l) => {
  box(g, 11, 2.4, 6, '#B5654A', 0, 0, 0);
  for (let i = 0; i < 5; i++) for (const z of [3.02, -3.02]) box(g, 1.3, 1.7, 0.06, '#4A3A30', -4 + i * 2, 0, z);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(3.05, 3.05, 11, 20, 1, true, -Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ color: '#BFDCEB', transparent: true, opacity: 0.7, roughness: 0.1, metalness: 0.2, side: THREE.DoubleSide }));
  glass.rotation.z = Math.PI / 2; glass.position.y = 2.4; g.add(shadow(glass));
  for (let i = 0; i < 6; i++) { const rib = new THREE.Mesh(new THREE.TorusGeometry(3.08, 0.07, 6, 20, Math.PI), mat('#3E5B4A')); rib.rotation.y = Math.PI / 2; rib.position.set(-5.4 + i * 2.16, 2.4, 0); g.add(rib); }
  sign(g, l.sign, 2.4, 0.8, 0, 1.95, 3.08, 0, '#7A3524');
  for (let i = 0; i < 4; i++) { const x = -4 + i * 2.6, aw = box(g, 2.0, 0.08, 1.2, pick(['#B23A30', '#2E7D5B', '#D9A23A', '#2F5DA8']), x, 1.6, 3.7); aw.rotation.x = 0.3; box(g, 1.8, 0.8, 0.8, '#A0784F', x, 0, 3.8); for (let k = 0; k < 3; k++) box(g, 0.45, 0.25, 0.45, pick(['#E8453C', '#F2A93B', '#7FBF5A', '#F4D35E']), x - 0.55 + k * 0.55, 0.8, 3.8); }
};
B.offices = (g) => {
  tower(g, 4.6, 9, 4.6, '#DCE3EA', -3, -1.8, 'bands', 0, '#7FAF5E');
  tower(g, 4.2, 6.6, 4.0, '#C9D6E2', 2.6, -2.2, 'bands', 0, '#7FAF5E');
  tower(g, 5.0, 11.5, 3.4, '#E8E4DC', 2.2, 2.4, 'grid', 0, '#7FAF5E');
  ltree(g, -3.5, 3, 0.75); ltree(g, -1.6, 3.6, 0.6);
};
B.school = (g, wx, wz, l) => {
  tower(g, 9.6, 4.4, 3.0, '#C96E4D', 0, -3.4, 'euro', 0, '#9E4630'); gable(g, 3.6, 1.8, 9.9, '#9E4630', 0, 4.4, -3.4, Math.PI / 2);
  tower(g, 3.0, 4.4, 4.0, '#C96E4D', -3.3, 0.1, 'euro', 0, '#9E4630'); gable(g, 3.5, 1.8, 4.2, '#9E4630', -3.3, 4.4, 0.3);
  box(g, 5.8, 0.05, 4.0, '#6FB55A', 1.8, 0, 2.6);
  for (const x of [-1.1, 4.7]) box(g, 0.07, 0.06, 4, '#FFFFFF', x, 0.01, 2.6); for (const z of [0.6, 4.6]) box(g, 5.8, 0.06, 0.07, '#FFFFFF', 1.8, 0.01, z); box(g, 0.07, 0.06, 4, '#FFFFFF', 1.8, 0.01, 2.6);
  for (const x of [-1.1, 4.7]) box(g, 0.07, 0.8, 0.9, '#FFFFFF', x, 0, 2.6);
  flag(g, -1.6, -0.9, '#D8463F', 4);
  sign(g, l.sign, 4.2, 0.7, 0, 3.3, -1.86, 0, '#7A3524');
};
B.university = (g, wx, wz, l) => {
  tower(g, 12, 5.4, 4.0, '#E0CBA6', 0, -3.4, 'euro', 0, '#5E6672'); gable(g, 4.6, 2.0, 12.3, '#5E6672', 0, 5.4, -3.4, Math.PI / 2);
  box(g, 2.8, 7.6, 2.8, '#E6D3B0', 0, 0, -1.8); cyl(g, 1.35, 1.0, '#E6D3B0', 0, 7.6, -1.8);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.4, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('#5FA894')); dome.position.set(0, 8.6, -1.8); g.add(shadow(dome)); cone(g, 0.25, 0.8, '#5FA894', 0, 9.9, -1.8, 8);
  for (const x of [-4.9, 4.9]) { tower(g, 3.2, 4.6, 6.0, '#DCC59D', x, 1.6, 'euro', 0, '#5E6672'); gable(g, 3.7, 1.7, 6.3, '#5E6672', x, 4.6, 1.6); }
  sign(g, l.sign, 2.4, 0.55, 0, 4.4, -0.37, 0, '#2B3A55');
  box(g, 6, 0.05, 5, '#8FC86D', 0, 0, 2.2); box(g, 0.9, 0.06, 5, '#E3D6B9', 0, 0, 2.2); box(g, 6, 0.06, 0.9, '#E3D6B9', 0, 0, 2.2);
  for (const [x, z] of [[-2, 0.9], [2, 0.9], [-2, 3.6], [2, 3.6]]) ltree(g, x, z, 0.65);
};
B.library = (g, wx, wz, l) => {
  box(g, 8.2, 0.45, 5.8, '#DCD3C1', 0, 0, -0.6); box(g, 7.6, 3.2, 4.2, '#F0E8D6', 0, 0.45, -1.0);
  for (let i = 0; i < 7; i++) cyl(g, 0.17, 2.7, '#FFFFFF', -3.0 + i, 0.45, 1.5);
  box(g, 7.6, 0.35, 0.9, '#E4DBC6', 0, 3.15, 1.5); gable(g, 7.8, 1.1, 0.5, '#ECE4D1', 0, 3.5, 1.6);
  gable(g, 7.9, 1.4, 4.5, '#5E6672', 0, 3.65, -1.1);
  sign(g, l.sign, 3.4, 0.32, 0, 3.33, 1.97, 0, '#E4DBC6', '#3A3F46');
  for (let s = 0; s < 3; s++) box(g, 7 - s * 0.4, 0.15, 0.45, '#E4DBC6', 0, s * 0.15, 2.4 - s * 0.32);
  ltree(g, -4.0, 3.0, 0.6, 'cypress'); ltree(g, 4.0, 3.0, 0.6, 'cypress');
};
B.museum = (g, wx, wz, l) => {
  box(g, 6.4, 3.2, 5.6, '#ECECEE', -1.4, 0, -0.8);
  box(g, 5.0, 2.2, 3.8, '#2F3A4A', 1.0, 3.2, -1.2);
  sign(g, l.sign, 3.4, 0.6, -1.4, 2.5, 2.02, 0, '#2F3A4A');
  const glass = new THREE.Mesh(BOX, new THREE.MeshStandardMaterial({ color: '#A9D3EE', transparent: true, opacity: 0.55, roughness: 0.1, metalness: 0.2 })); glass.scale.set(2.8, 2.8, 2.8); glass.position.set(3.0, 1.4, 1.8); g.add(glass);
  const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.6, 0.2, 64, 8), mat('#E86A33', { flatShading: false, roughness: 0.4 })); knot.position.set(-2.8, 1.5, 3.0); g.add(shadow(knot)); cyl(g, 0.8, 0.45, '#CFCBC3', -2.8, 0, 3.0);
};
B.castle = (g) => {
  const S = '#BDB2A0', T = '#8E3B2E';
  for (const [x, z, w, d] of [[0, -4.6, 9.2, 0.8], [0, 4.6, 9.2, 0.8], [-4.6, 0, 0.8, 9.2], [4.6, 0, 0.8, 9.2]]) {
    box(g, w, 3.2, d, S, x, 0, z);
    const n = Math.round(Math.max(w, d) / 0.8); for (let i = 0; i < n; i += 2) { const t = -Math.max(w, d) / 2 + (i + 0.5) * 0.8; box(g, w > d ? 0.5 : 0.85, 0.5, w > d ? 0.85 : 0.5, S, w > d ? x + t : x, 3.2, w > d ? z : z + t); }
  }
  for (const [x, z] of [[-4.6, -4.6], [4.6, -4.6], [-4.6, 4.6], [4.6, 4.6]]) { cyl(g, 1.25, 5.4, '#C6BCAB', x, 0, z, { seg: 12 }); cone(g, 1.6, 2.4, T, x, 5.4, z, 12); }
  box(g, 4.2, 8.5, 4.2, '#C9BFAE', -0.6, 0, -0.6); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) box(g, 0.6, 0.6, 0.6, '#C9BFAE', -0.6 + s * 1.8, 8.5, -0.6 + (i - 1.5) * 1.2);
  cyl(g, 0.8, 3.2, '#CFC5B4', 1.2, 8.5, 1.2, { seg: 10 }); cone(g, 1.05, 1.8, T, 1.2, 11.7, 1.2, 10);
  box(g, 0.1, 1.6, 1.4, '#3F342C', 5.0, 0, 0); flag(g, -0.6, -0.6, '#D8463F', 2.4, 8.5);
};
B.park = (g) => {
  box(g, 14, 0.05, 10, '#8DC86D');
  const sand = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.3, 0.06, 40), mat('#E2D4AE', { flatShading: false })); sand.scale.set(1.35, 1, 0.9); sand.position.set(-0.5, 0.06, 0); g.add(shadow(sand, false));
  const water = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.0, 0.06, 40), new THREE.MeshStandardMaterial({ color: '#4FA6DD', roughness: 0.15, metalness: 0.1 })); water.scale.set(1.35, 1, 0.9); water.position.set(-0.5, 0.1, 0); water.receiveShadow = true; g.add(water);
  const path = new THREE.Mesh(new THREE.RingGeometry(3.9, 4.5, 48), mat('#E6D8B6', { side: THREE.DoubleSide, flatShading: false })); path.rotation.x = -Math.PI / 2; path.scale.set(1.3, 0.92, 1); path.position.set(-0.4, 0.08, 0); g.add(shadow(path, false));
  box(g, 0.8, 0.12, 2.2, '#A9824F', 2.8, 0.1, 1.0);
  const gz = new THREE.Group(); gz.position.set(-0.8, 0, -0.2); cyl(gz, 1.0, 0.3, '#B8865A', 0, 0.1, 0, { seg: 6 }); for (let i = 0; i < 6; i++) cyl(gz, 0.06, 1.3, '#FFFFFF', Math.cos(i * Math.PI / 3) * 0.85, 0.4, Math.sin(i * Math.PI / 3) * 0.85); cone(gz, 1.3, 0.9, '#B3473A', 0, 1.7, 0, 6); g.add(gz);
  for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; ltree(g, -0.4 + Math.cos(a) * 6.1, Math.sin(a) * 4.3, between(0.55, 0.9), R() < 0.2 ? 'cypress' : 'round'); }
  for (const [x, z, c] of [[-5.4, -3.6, '#E86A9A'], [5.2, 3.4, '#F2C14E'], [5.0, -3.5, '#B57FD6']]) box(g, 1.6, 0.25, 0.8, c, x, 0, z);
  bench(g, 4.2, -2.4, 0.6); bench(g, -5.0, 2.6, -0.5);
};
B.sports = (g) => {
  box(g, 12, 0.05, 8, '#9ACB78'); box(g, 10.4, 0.06, 5.6, '#5FAE4E', 0, 0, 0.8);
  for (const x of [-5.2, 5.2, 0]) box(g, 0.07, 0.04, 5.6, '#FFFFFF', x, 0.07, 0.8); for (const z of [-2.0, 3.6]) box(g, 10.4, 0.04, 0.07, '#FFFFFF', 0, 0.07, z);
  for (const x of [-5.2, 5.2]) box(g, 0.08, 0.9, 1.3, '#FFFFFF', x, 0, 0.8);
  for (let s = 0; s < 3; s++) box(g, 9, 0.5 + s * 0.5, 0.7, s % 2 ? '#3E6FD6' : '#3460C2', 0, 0, -2.8 - s * 0.7);
  box(g, 9.4, 0.15, 2.6, '#E4E6EA', 0, 2.6, -3.5); for (const x of [-4.4, 4.4]) cyl(g, 0.07, 2.6, '#9AA1AB', x, 0, -2.4);
  const lamp = glowMat('#FFF6D8', '#E8EAEE');
  for (const [x, z] of [[-5.8, -3.6], [5.8, -3.6], [-5.8, 3.8], [5.8, 3.8]]) { cyl(g, 0.08, 5.5, '#9AA1AB', x, 0, z); const L = new THREE.Mesh(BOX, lamp); L.scale.set(0.9, 0.5, 0.18); L.position.set(x, 5.7, z); L.lookAt(0, 0, 0.8); g.add(L); }
};
B.station = (g, wx, wz, l) => {
  tower(g, 10, 4.8, 4.0, '#E7D3AE', 0, -0.2, 'euro', 0, '#5E6672'); gable(g, 4.5, 1.8, 10.3, '#5E6672', 0, 4.8, -0.2, Math.PI / 2);
  box(g, 3.2, 6.6, 1.0, '#EBDDBE', 0, 0, 2.1); gable(g, 3.4, 1.4, 1.1, '#5E6672', 0, 6.6, 2.1); disc(g, 0.75, '#FBFAF6', 0, 5.2, 2.62); box(g, 0.07, 0.55, 0.04, '#2E2A26', 0, 5.2, 2.68); box(g, 0.4, 0.07, 0.04, '#2E2A26', 0.17, 5.2, 2.68);
  box(g, 1.4, 2.4, 0.08, '#4A3A30', 0, 0, 2.62);
  sign(g, l.sign, 2.6, 0.55, 0, 3.25, 2.66, 0, '#2B3A55');
  box(g, 15, 0.45, 3.0, '#CFC6B5', 0, 0, -6.4); box(g, 15, 0.15, 3.2, '#8E3B2E', 0, 3.1, -6.4); for (let i = 0; i < 6; i++) cyl(g, 0.07, 2.7, '#3E4A57', -6.5 + i * 2.6, 0.45, -5.4);
};
B.vineyard = (g, wx, wz) => {
  for (let r = -5; r <= 4; r++) for (let t = -6.4; t <= 6.4; t += 0.45) { const x = wx + t, z = wz + r * 1.15; inst('vine', BOX, mat('#5E8F3A'), x, H(x, z) + 0.28, z, 0, 0.42, 0.55, 0.3); }
  for (let t = -6.4; t <= 6.4; t += 1.6) tree(wx + t, wz + 6, 0.75, 'cypress');
  const fx = wx + 4.5, fz = wz - 6.2, fy = H(fx, fz), farm = new THREE.Group(); farm.position.set(fx - wx, fy - g.position.y, fz - wz); g.add(farm);
  box(farm, 4.2, 4, 3.2, '#B3A894', 0, -4, 0); tower(farm, 4.0, 3.0, 3.0, '#EAD9B8', 0, 0, 'euro', 0, '#B9563A'); gable(farm, 3.5, 1.5, 4.3, '#B9563A', 0, 3.0, 0, Math.PI / 2);
  return farm;
};
B.beach = (g, wx, wz) => {
  const cols = ['#E8453C', '#F2C14E', '#2F6FD6', '#F4F1EA', '#2E9E6A'];
  for (let i = -3; i <= 3; i++) for (const r of [0, 1.7]) { const x = wx + i * 2.0 + (r ? 1 : 0), z = wz + r - 0.6, y = H(x, z); if (y < 0.12) continue; umbrella(g, x - wx, z - wz, pick(cols), y); box(g, 0.6, 0.03, 1.2, pick(cols), x - wx + 0.6, y, z - wz + 0.2); }
  for (let i = 0; i < 6; i++) { const x = wx - 5 + i * 1.6, z = wz - 3.6, y = H(x, z); box(g, 1.1, 1.6, 1.0, i % 2 ? '#F4F1EA' : pick(['#2F6FD6', '#E8453C', '#2E9E6A', '#F2C14E']), x - wx, y - 0.1, z - wz); gable(g, 1.3, 0.5, 1.2, '#F4F1EA', x - wx, y + 1.5, z - wz); }
  const lx = wx + 7, lz = wz, ly = H(lx, lz); for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) cyl(g, 0.06, 2.0, '#F4F1EA', lx - wx + a, ly, lz - wz + b); box(g, 1.4, 0.9, 1.4, '#E8453C', lx - wx, ly + 2.0, lz - wz); box(g, 1.6, 0.1, 1.6, '#F4F1EA', lx - wx, ly + 2.9, lz - wz);
};
function ferrisWheel(g, x, y, z, R0 = 3.2) {
  for (const zz of [-0.7, 0.7]) for (const s of [-1, 1]) { const leg = box(g, 0.18, R0 + 1.6, 0.18, '#C9CDD3', x + s * 0.7, y, z + zz); leg.rotation.z = s * 0.3; }
  const fw = new THREE.Group(); fw.position.set(x, y + R0 + 1.2, z); g.add(fw); const wheel = new THREE.Group(); fw.add(wheel);
  const rimM = glowMat('#FFD86B', '#E8453C'); for (const zz of [-0.45, 0.45]) { const rim = new THREE.Mesh(new THREE.TorusGeometry(R0, 0.08, 6, 40), rimM); rim.position.z = zz; wheel.add(shadow(rim)); }
  const cabins = [], cc = ['#F2A93B', '#2E6FD6', '#2E9E6A', '#D8463F', '#A54BC2', '#F4D35E'];
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const sp = new THREE.Mesh(BOX, mat('#E6E8EB')); sp.scale.set(0.06, R0, 0.06); sp.position.set(Math.cos(a) * R0 / 2, Math.sin(a) * R0 / 2, 0); sp.rotation.z = a - Math.PI / 2; wheel.add(sp);
    const c = new THREE.Mesh(BOX, mat(cc[i % 6])); c.scale.set(0.6, 0.55, 0.6); c.position.set(Math.cos(a) * R0, Math.sin(a) * R0 - 0.32, 0); c.castShadow = true; wheel.add(c); cabins.push(c); }
  ambient.push((t, dt) => { wheel.rotation.z += dt * 0.22; for (const c of cabins) c.rotation.z = -wheel.rotation.z; });
}
B.pier = (g) => {
  const wood = '#A98A63';
  box(g, 3.4, 0.35, 17, wood, 0, 1.0, -3.0);
  for (let z = -11; z <= 5; z += 2.4) for (const x of [-1.5, 1.5]) cyl(g, 0.16, 2.6, '#7A5B37', x, -1.4, z);
  for (const x of [-1.65, 1.65]) box(g, 0.08, 0.6, 17, '#F4F1EA', x, 1.35, -3.0);
  box(g, 12, 0.45, 8.4, wood, 0, 0.95, 9.2);
  for (let x = -5.5; x <= 5.5; x += 2.2) for (const z of [5.5, 12.9]) cyl(g, 0.18, 2.6, '#7A5B37', x, -1.4, z);
  ferrisWheel(g, -2.6, 1.4, 9.6, 3.4);
  const car = new THREE.Group(); car.position.set(3.2, 1.4, 8.0); g.add(car); cyl(car, 1.35, 0.3, '#F4F1EC', 0, 0, 0); cyl(car, 0.15, 1.8, '#F2C14E', 0, 0.3, 0);
  const spin = new THREE.Group(); car.add(spin); const top = new THREE.Mesh(new THREE.ConeGeometry(1.55, 0.9, 12), mat('#D8463F')); top.position.y = 2.5; spin.add(shadow(top));
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const h = new THREE.Mesh(BOX, mat(pick(['#F2A93B', '#2E6FD6', '#F4D35E', '#F4F1EA']))); h.scale.set(0.35, 0.3, 0.18); h.position.set(Math.cos(a) * 0.95, 0.9, Math.sin(a) * 0.95); spin.add(h); }
  ambient.push((t, dt) => { spin.rotation.y += dt * 0.8; });
  for (const [x, z, c] of [[3.8, 11.8, '#2F6FD6'], [-0.6, 5.9, '#E8453C']]) { box(g, 1.5, 1.4, 1.2, '#F4F1EA', x, 1.4, z); gable(g, 1.8, 0.7, 1.5, c, x, 2.8, z, Math.PI / 2); }
};
B.harbor = (g) => {
  const S = '#9E968A', arm = [[9, -6], [10, 0], [9, 5], [5, 8.5], [0, 9.5], [-3, 9.2]];
  for (let i = 0; i < arm.length - 1; i++) { const [ax, az] = arm[i], [bx, bz] = arm[i + 1], L = Math.hypot(bx - ax, bz - az); box(g, 2.2, 2.4, L + 1.0, S, (ax + bx) / 2, -1.2, (az + bz) / 2, Math.atan2(bx - ax, bz - az)); }
  const lh = new THREE.Group(); lh.position.set(-3, 1.2, 9.2); g.add(lh);
  cyl(lh, 1.2, 0.8, '#F4F1EA', 0, 0, 0); for (let i = 0; i < 6; i++) cyl(lh, 0.92 - i * 0.05, 1.15, i % 2 ? '#F4F1EA' : '#D8463F', 0, 0.8 + i * 1.15, 0, { top: 0.92 - (i + 1) * 0.05, seg: 14 });
  cyl(lh, 0.95, 0.15, '#3A3F46', 0, 7.7, 0); cyl(lh, 0.48, 0.9, glowMat('#FFE7A0', '#F4F1EA'), 0, 7.85, 0, { seg: 12 }); cone(lh, 0.62, 0.7, '#D8463F', 0, 8.75, 0, 12);
  for (const x of [-5, 1]) { box(g, 1.2, 0.3, 9, '#A98A63', x, 0.35, -1.0); for (let z = -5; z <= 3; z += 2) cyl(g, 0.12, 1.6, '#7A5B37', x + 0.5, -1.0, z); }
  const boats = [[-6.8, -0.5, 0], [-3.2, 1.6, 1], [-0.6, -2.4, 0], [2.6, 0.6, 1], [5.6, -1.6, 0], [3.6, 4.6, 1]];
  for (const [x, z, s] of boats) { const b = boat(pick(['#FFFFFF', '#F6F2E6', '#2F6FD6', '#D8463F']), !!s); b.position.set(x, 0, z); b.rotation.y = Math.PI / 2; g.add(b); const ph = R() * 6; ambient.push((t) => { b.position.y = Math.sin(t * 1.3 + ph) * 0.06; b.rotation.z = Math.sin(t * 1.1 + ph) * 0.03; }); }
  for (let i = 0; i < 4; i++) box(g, 0.7, 0.5, 0.7, '#8A6A45', -8.5 + i * 0.8, 0.3, -5.2);
};
function boat(color = '#ffffff', sail = true) {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.35, 2.6, 8, 1), mat(color)); hull.rotation.z = Math.PI / 2; hull.scale.set(1, 1, 0.75); hull.position.y = 0.2; g.add(shadow(hull));
  box(g, 1.0, 0.35, 0.6, '#F3F4F6', -0.2, 0.4, 0);
  if (sail) { cyl(g, 0.04, 3.2, '#D9DCE1', 0.2, 0.4, 0); const s = new THREE.Mesh(ROOF, mat('#FAFAF7', { side: THREE.DoubleSide })); s.scale.set(1.7, 5.2, 0.03); s.position.set(-0.6, 0.9, 0); g.add(shadow(s)); }
  return g;
}

// ============================================================ LÀNG QUÊ, BIỂN ĐẢO, NGOẠI Ô
export const WIND = { yaw: 0 };       // tua-bin điện gió quay mặt về phía gió thổi tới (main.js cập nhật)
export const islands = [];            // { x, z, r } để vẽ đảo trên bản đồ nhỏ

// đặt vật lặp lại với một phép xoay bất kỳ (cây nghiêng, tàu lá dừa)
const _up = new THREE.Vector3(0, 1, 0);
function instDir(key, geo, material, x, y, z, dir, sx, sy, sz, color, cast = true) {
  if (!buckets.has(key)) buckets.set(key, { geo, material, items: [], cast });
  buckets.get(key).items.push({ x, y, z, sx, sy, sz, color, q: new THREE.Quaternion().setFromUnitVectors(_up, dir.clone().normalize()) });
}

// mái đình, chùa: bốn mái dốc, đường nóc chạy theo trục x, bốn góc mái cong vểnh lên
function hipRoofGeo(w, d, h, curl) {
  const hw = w / 2, hd = d / 2, rl = Math.max(0.05, hw - hd * 0.95);
  const A = [-hw, curl, -hd], Bq = [hw, curl, -hd], Cq = [hw, curl, hd], D = [-hw, curl, hd];
  const MA = [0, 0, -hd], MB = [hw, 0, 0], MC = [0, 0, hd], MD = [-hw, 0, 0], R0 = [-rl, h, 0], R1 = [rl, h, 0];
  const tris = [D, MC, R0, MC, R1, R0, MC, Cq, R1, Bq, MA, R1, MA, R0, R1, MA, A, R0, Cq, MB, R1, MB, Bq, R1, A, MD, R0, MD, D, R0];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3)); g.computeVertexNormals(); return g;
}
function hipRoof(p, w, d, h, color, x, y, z, ry = 0, curl = 0.5, ridge = '#4A3A33') {
  const m = new THREE.Mesh(hipRoofGeo(w, d, h, curl), mat(color, { side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.y = ry; p.add(shadow(m));
  const rl = Math.max(0.05, w / 2 - d / 2 * 0.95), c = Math.cos(ry), s = Math.sin(ry);
  box(p, rl * 2 + 0.4, 0.2, 0.26, ridge, x, y + h - 0.06, z, ry);
  for (const sd of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.7, 5), mat(ridge)); e.position.set(x + c * sd * (rl + 0.25), y + h + 0.3, z - s * sd * (rl + 0.25)); e.rotation.z = -sd * 0.5; e.rotation.y = ry; p.add(shadow(e)); }
  return m;
}

// người: chân, thân trên (cúi được khi cấy lúa), đầu, nón lá
const HEAD_GEO = new THREE.SphereGeometry(0.14, 8, 6), HAT_GEO = new THREE.ConeGeometry(0.4, 0.24, 10);
const SHIRTS = ['#2F5D8C', '#8C3B2F', '#F1ECE0', '#4E6E3A', '#6B4A8C', '#C9A64A', '#2E7D7A'];
function person(p, x, y, z, ry = 0, o = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g);
  box(g, 0.34, 0.52, 0.2, o.pants || '#3A3530', 0, 0, 0);
  const up = new THREE.Group(); up.position.y = 0.52; g.add(up);
  box(up, 0.42, 0.52, 0.25, o.shirt || pick(SHIRTS), 0, 0, 0);
  const head = new THREE.Mesh(HEAD_GEO, mat('#C99A73')); head.position.y = 0.7; up.add(shadow(head));
  if (o.hat !== false) { const hat = new THREE.Mesh(HAT_GEO, mat('#E6D6A6')); hat.position.y = 0.86; up.add(shadow(hat)); }
  if (o.pole) { const pole = new THREE.Mesh(BOX, mat('#8A6A45')); pole.scale.set(1.9, 0.06, 0.06); pole.position.set(0, 0.48, 0); up.add(pole);
    for (const sd of [-1, 1]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.3, 8), mat('#B58A4A')); b.position.set(sd * 0.9, -0.05, 0); up.add(shadow(b)); } }
  return { g, up };
}
// người cúi cấy lúa
function farmer(p, x, y, z, ry) { const f = person(p, x, y, z, ry), ph = R() * 6; ambient.push((t) => { f.up.rotation.x = 0.75 + 0.2 * Math.sin(t * 1.3 + ph); }); return f; }
// người đi qua đi lại giữa hai điểm (toạ độ cục bộ trong nhóm p)
function walker(p, ax, az, bx, bz, yAt, o = {}) {
  const f = person(p, ax, yAt(ax, az), az, 0, o), L = Math.hypot(bx - ax, bz - az), sp = 0.55 + R() * 0.25, ph = R() * L;
  ambient.push((t) => { const u = ((t * sp + ph) % (2 * L)), k = u < L ? u / L : 2 - u / L, x = ax + (bx - ax) * k, z = az + (bz - az) * k;
    f.g.position.set(x, yAt(x, z) + Math.abs(Math.sin(t * 7)) * 0.04, z); f.g.rotation.y = Math.atan2((bx - ax) * (u < L ? 1 : -1), (bz - az) * (u < L ? 1 : -1)); });
  return f;
}
const HORN_GEO = new THREE.TorusGeometry(0.22, 0.035, 4, 8, Math.PI * 0.9);
function buffalo(p, x, y, z, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g); const C = '#3F3B3A';
  box(g, 0.78, 0.62, 1.55, C, 0, 0.5, 0);
  for (const [lx, lz] of [[-0.25, -0.55], [0.25, -0.55], [-0.25, 0.55], [0.25, 0.55]]) box(g, 0.16, 0.52, 0.16, C, lx, 0, lz);
  const head = new THREE.Group(); head.position.set(0, 0.95, 0.85); g.add(head);
  box(head, 0.42, 0.38, 0.55, '#4A4544', 0, -0.25, 0.18);
  for (const sd of [-1, 1]) { const h = new THREE.Mesh(HORN_GEO, mat('#D8CDB4')); h.position.set(sd * 0.2, 0.12, 0.05); h.rotation.set(0, 0, sd * 0.9); head.add(h); }
  const ph = R() * 6; ambient.push((t) => { head.rotation.x = 0.35 + 0.3 * Math.sin(t * 0.7 + ph); });
  return g;
}

// tre (lũy tre làng), cau, dừa
const CULM = new THREE.CylinderGeometry(0.05, 0.07, 1, 5); CULM.translate(0, 0.5, 0);
function bamboo(x, z, s = 1, y = H(x, z)) {
  const n = 7, a0 = R() * 6.28, leaf = ['#9DBB54', '#8FB04A', '#A9C565', '#86A845'];
  for (let i = 0; i < n; i++) {
    const a = a0 + i / n * 6.28 + R() * 0.4, lean = between(0.1, 0.32), h = s * between(5.5, 7.8), d = new THREE.Vector3(Math.sin(lean) * Math.cos(a), Math.cos(lean), Math.sin(lean) * Math.sin(a));
    instDir('culm', CULM, mat('#8FA244'), x, y, z, d, 1, h, 1);
    inst('bambooLeaf', CROWN, WHITE, x + d.x * h + Math.cos(a) * 0.4, y + d.y * h - 0.5, z + d.z * h + Math.sin(a) * 0.4, R() * 6, s * 0.95, s * 0.5, s * 0.95, pick(leaf));
    inst('bambooLeaf', CROWN, WHITE, x + d.x * h * 0.72, y + d.y * h * 0.72 - 0.2, z + d.z * h * 0.72, R() * 6, s * 0.7, s * 0.42, s * 0.7, pick(leaf));
  }
}
const PALM_SEG = new THREE.CylinderGeometry(0.1, 0.13, 1, 5); PALM_SEG.translate(0, 0.5, 0);
const FROND = new THREE.ConeGeometry(0.3, 1, 4); FROND.scale(1, 1, 0.22); FROND.translate(0, 0.5, 0);
function palm(x, z, s = 1, kind = 'coco', y = H(x, z)) {
  const a = R() * 6.28, lean = kind === 'coco' ? between(0.15, 0.45) : 0.04, n = 4, segH = s * (kind === 'coco' ? 1.5 : 1.8), p = new THREE.Vector3(x, y, z);
  for (let i = 0; i < n; i++) { const tl = lean * (i + 1) / n, d = new THREE.Vector3(Math.sin(tl) * Math.cos(a), Math.cos(tl), Math.sin(tl) * Math.sin(a)); instDir('palmTrunk', PALM_SEG, mat(kind === 'coco' ? '#9C8463' : '#A39A86'), p.x, p.y, p.z, d, s, segH, s); p.addScaledVector(d, segH); }
  const nf = kind === 'coco' ? 8 : 6;
  for (let i = 0; i < nf; i++) { const th = i / nf * 6.28 + R() * 0.3, ph = kind === 'coco' ? between(-0.55, -0.15) : between(-0.2, 0.25); instDir('frond', FROND, WHITE, p.x, p.y - 0.05, p.z, new THREE.Vector3(Math.cos(th) * Math.cos(ph), Math.sin(ph), Math.sin(th) * Math.cos(ph)), s * 1.1, s * (kind === 'coco' ? 2.4 : 1.6), s * 1.1, pick(['#4F8F3A', '#5FA046', '#4A8434'])); }
}

// đá vôi dựng đứng kiểu vịnh Hạ Long: trụ đá méo, chân bị sóng khoét, đỉnh và gờ phủ cây
// ---- ĐẢO ĐÁ VÔI. Tham chiếu: Piaynemo, Wayag (Raja Ampat, Indonesia) và Hạ Long, Lan Hạ (Việt Nam).
// Lấy theo các đặc điểm: chân đảo bị sóng khoét lõm vào nên đảo nhỏ trông như cây nấm; vách đá vôi dựng đứng có rãnh dọc
// và vệt nước chảy; đỉnh phủ rừng dày, nhìn gần thấy từng vòm cây; nước nông quanh chân đảo màu xanh ngọc.
// Bốn dáng đảo: vòm thấp (dome), tổ ong (hive), tháp (tower), trụ đá nhỏ (rock).
const KTYPE = {
  dome:  { sh: 0.3,  tp: 0.05, e: 2.2, cov: 1.0,  hr: 1.1 },
  hive:  { sh: 0.5,  tp: 0.14, e: 1.8, cov: 0.92, hr: 1.7 },
  tower: { sh: 0.7,  tp: 0.12, e: 1.6, cov: 0.7,  hr: 2.4 },
  rock:  { sh: 0.66, tp: 0.2,  e: 1.5, cov: 0.45, hr: 2.2 },
};
const KC = {
  lime1: new THREE.Color('#C9C4B9'), lime2: new THREE.Color('#A6A094'), ochre: new THREE.Color('#B9A07E'), notch: new THREE.Color('#9A948A'), wet: new THREE.Color('#555C4F'),
  v1: new THREE.Color('#33622F'), v2: new THREE.Color('#4C8239'), v3: new THREE.Color('#6E9F46'),
};
// bán kính tương đối theo độ cao: vách gần thẳng đứng tới "vai" rồi vòm tròn lên đỉnh
function kProfile(u, T) {
  if (u <= T.sh) return 1 - T.tp * (u / T.sh);
  const v = Math.min(1, (u - T.sh) / (1 - T.sh));
  return (1 - T.tp) * Math.pow(Math.max(0, 1 - Math.pow(v, T.e)), 1 / T.e);
}
// k = { t: dáng, r: bán kính chân, h: cao, st: độ thuôn, rot: hướng, lean: độ nghiêng, seed }
function karstGeo(k, detail = 'high') {
  const T = KTYPE[k.t], rnd = rng(k.seed), ph = rnd() * 60, NS = detail === 'high' ? 44 : 26, NB = detail === 'high' ? 20 : 11;
  const nTop = Math.min(1.2, k.h * 0.42), nd = Math.min(0.5, 0.24 * k.r);   // chiều cao và độ sâu của vết sóng khoét
  const ys = [-2.2, -0.8, 0]; for (let j = 1; j <= 4; j++) ys.push(nTop * j / 4);
  for (let j = 1; j <= NB; j++) ys.push(nTop + (k.h * 0.975 - nTop) * j / NB);
  const NR = ys.length, n = NR * NS + 1, pos = new Float32Array(n * 3), rel = new Float32Array(n);
  const lean = (k.lean || 0) * k.r, cr = Math.cos(k.rot), sr = Math.sin(k.rot), sdir = rnd() * Math.PI * 2, samt = rnd() * 0.3 * k.r;
  let p = 0;
  for (let j = 0; j < NR; j++) {
    const y = ys[j], u = Math.max(0, y / k.h), base = y < 0 ? 1 + 0.05 * -y : kProfile(u, T);
    const nb = smooth(-0.05, 0.25 * nTop, y) * (1 - smooth(0.62 * nTop, 1.05 * nTop, y));
    const domeW = smooth(T.sh - 0.06, T.sh + 0.12, u), cliffW = (1 - domeW) * smooth(nTop, nTop + 0.8, y);
    for (let i = 0; i < NS; i++) {
      const a = i / NS * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const lob = vnoise(ca * 1.15 + ph, sa * 1.15 + y * 0.025) - 0.5;            // dáng chân đảo không tròn đều
      const flu = vnoise(ca * 3.4 + ph * 2.3, sa * 3.4 + y * 0.11) - 0.5;          // rãnh dọc trên vách
      const lum = vnoise(ca * 2.6 + ph * 1.7 + y * 0.31, sa * 2.6 - y * 0.27) - 0.5; // tán rừng gồ ghề trên vòm
      const ledge = vnoise(y * 0.8 + ph * 0.5, (ca * 1.3 + sa * 0.9) * 1.5 + ph) - 0.5;  // gờ ngang trên vách
      const kk = base * (1 + 0.34 * lob + 0.12 * flu * cliffW + 0.08 * ledge * cliffW + 0.14 * lum * domeW);
      const rr = Math.max(0.05, k.r * kk - nd * nb), sh = samt * smooth(T.sh * 0.5, 1, u);
      const x = ca * rr * k.st + lean * u * u, z = sa * rr;
      pos[p * 3] = cr * x - sr * z + Math.cos(sdir) * sh; pos[p * 3 + 1] = y; pos[p * 3 + 2] = sr * x + cr * z + Math.sin(sdir) * sh;
      rel[p] = flu * cliffW + lum * domeW + lob * 0.5 + ledge * cliffW * 0.5; p++;
    }
  }
  pos[p * 3] = cr * lean + Math.cos(sdir) * samt; pos[p * 3 + 1] = k.h + (vnoise(ph, ph * 0.7) - 0.5) * k.r * 0.25; pos[p * 3 + 2] = sr * lean + Math.sin(sdir) * samt;
  const idx = [];
  for (let j = 0; j < NR - 1; j++) for (let i = 0; i < NS; i++) { const a0 = j * NS + i, a1 = j * NS + (i + 1) % NS; idx.push(a0, a0 + NS, a1, a1, a0 + NS, a1 + NS); }
  const apex = NR * NS, last = (NR - 1) * NS; for (let i = 0; i < NS; i++) idx.push(last + i, apex, last + (i + 1) % NS);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  // màu từng đỉnh: rừng phủ chỗ thoải, đá vôi lộ ở vách, sát nước sẫm rêu; aVeg báo cho shader biết chỗ nào là rừng
  const nrm = geo.attributes.normal, col = new Float32Array(n * 3), veg = new Float32Array(n), c = new THREE.Color(), gv = new THREE.Color();
  for (let q = 0; q < n; q++) {
    const x = pos[q * 3], y = pos[q * 3 + 1], z = pos[q * 3 + 2], ny = nrm.getY(q), u = y / k.h;
    const patch = vnoise(x * 0.5 + ph, z * 0.5 + y * 0.34) * 0.7 + vnoise(x * 1.3 - ph, z * 1.3 + y * 0.9) * 0.3;
    const vCliff = smooth(0.38, 0.62, patch + (T.cov - 0.6) * 0.6) * smooth(-0.4, 0.05, ny);
    const yv = nTop - 0.1 + (vnoise(x * 0.6 + ph, z * 0.6) - 0.5) * 0.7;
    const v = Math.max(smooth(0.2, 0.55, ny), vCliff) * smooth(yv, yv + 0.45, y);
    veg[q] = v;
    c.copy(KC.lime1).lerp(KC.lime2, vnoise(y * 0.55 + ph, (x + z) * 0.07)).lerp(KC.ochre, smooth(0.6, 0.82, vnoise(x * 0.3 + 3, y * 0.18 + z * 0.3)) * 0.55);
    c.lerp(KC.notch, smooth(nTop * 1.1, nTop * 0.5, y) * 0.6).lerp(KC.wet, smooth(0.55, 0.05, y));
    gv.copy(KC.v1).lerp(KC.v2, vnoise(x * 0.35 + 7, z * 0.35 + y * 0.2)).lerp(KC.v3, smooth(0.55, 0.95, ny) * 0.45);
    c.lerp(gv, v);
    const ao = 0.88 + 0.24 * Math.max(-0.5, Math.min(0.5, rel[q]));   // rãnh lõm tối hơn, gờ nổi sáng hơn
    col[q * 3] = c.r * ao; col[q * 3 + 1] = c.g * ao; col[q * 3 + 2] = c.b * ao;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('aVeg', new THREE.BufferAttribute(veg, 1));
  return geo;
}
// Chi tiết nhỏ vẽ trong shader theo toạ độ thế giới: vòm cây (ô Worley) có đổ sáng tối, vệt nước chảy dọc trên đá.
// Ở xa thì tắt dần để không bị nhiễu hạt khi thu nhỏ.
const KARST_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93 });
KARST_MAT.onBeforeCompile = (s) => {
  s.uniforms.uKBump = { value: 0.3 };
  s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float aVeg;\nvarying float vVeg;\nvarying vec3 vKW;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvVeg = aVeg;\nvKW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', `#include <common>
uniform float uKBump;
varying float vVeg;
varying vec3 vKW;
float kh1(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 kh3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float kn(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(kh1(i), kh1(i + vec3(1.0, 0.0, 0.0)), f.x), mix(kh1(i + vec3(0.0, 1.0, 0.0)), kh1(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
             mix(mix(kh1(i + vec3(0.0, 0.0, 1.0)), kh1(i + vec3(1.0, 0.0, 1.0)), f.x), mix(kh1(i + vec3(0.0, 1.0, 1.0)), kh1(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
}
float kCrown(vec3 p) {
  vec3 b = floor(p - 0.5); float d = 9.0;
  for (int z = 0; z < 2; z++) for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) {
    vec3 c = b + vec3(float(x), float(y), float(z)); vec3 q = c + 0.5 + (kh3(c) - 0.5) * 0.8 - p; d = min(d, dot(q, q));
  }
  return 1.0 - clamp(sqrt(d) * 1.25, 0.0, 1.0);
}`)
    .replace('#include <color_fragment>', `#include <color_fragment>
float kFade = 1.0 - smoothstep(110.0, 300.0, length(vViewPosition));
float kCr = 0.5, kSt = 0.5, kSt2 = 0.5, kStr = 0.5;
if (kFade > 0.0) {
  kSt = kn(vec3(vKW.x * 1.6, vKW.y * 0.42, vKW.z * 1.6));
  kSt2 = kn(vec3(vKW.x * 4.2, vKW.y * 1.1, vKW.z * 4.2));
  kStr = kn(vec3(vKW.x * 0.35, vKW.y * 2.4, vKW.z * 0.35));
  if (vVeg > 0.02) kCr = kCrown(vKW * 1.45) * 0.75 + kn(vKW * 3.1) * 0.25;
}
vec3 kVegC = diffuseColor.rgb * mix(1.0, 0.7 + 0.6 * kCr, kFade);
vec3 kRockC = diffuseColor.rgb * mix(1.0, (0.66 + 0.48 * kSt) * (0.88 + 0.2 * kSt2) * (0.92 + 0.12 * kStr), kFade);
diffuseColor.rgb = mix(kRockC, kVegC, vVeg);`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  float kHt = (kCr * vVeg + (kSt2 * 0.4 + kStr * 0.25) * (1.0 - vVeg)) * uKBump * kFade;
  vec3 kSx = dFdx(-vViewPosition), kSy = dFdy(-vViewPosition);
  vec2 kDH = vec2(dFdx(kHt), dFdy(kHt));
  vec3 kR1 = cross(kSy, normal), kR2 = cross(normal, kSx);
  float kDet = dot(kSx, kR1) * faceDirection;
  vec3 kN = abs(kDet) * normal - sign(kDet) * (kDH.x * kR1 + kDH.y * kR2);
  normal = dot(kN, kN) > 1e-20 ? normalize(kN) : normal;
}`);
};
// Một đảo gồm thân chính và 0–2 khối phụ thấp hơn nằm lệch theo chiều dài đảo, nên bóng dáng có nhiều đỉnh, không đều như đảo thật.
// k.e là bán kính phủ ngoài cùng của cả đảo (dùng để giữ lạch nước giữa các đảo).
function isletParts(k) {
  const parts = [{ dx: 0, dz: 0, t: k.t, r: k.r, h: k.h, st: k.st, rot: k.rot, lean: k.lean || 0, seed: k.seed }];
  if (k.t !== 'rock' && k.r >= 1.6) {
    const rnd = rng(k.seed + 17), n = k.r >= 3 ? 2 : 1, dd = 1 + (k.st - 1) * 0.8;
    for (let i = 0; i < n; i++) {
      const a = k.rot + (i ? Math.PI : 0) + (rnd() - 0.5) * 1.4, d = k.r * (0.5 + 0.3 * rnd()) * dd;
      parts.push({ dx: Math.cos(a) * d, dz: Math.sin(a) * d, t: k.t === 'tower' ? 'hive' : k.t, r: k.r * (0.48 + 0.2 * rnd()), h: k.h * (0.45 + 0.3 * rnd()), st: 1 + 0.35 * rnd(), rot: rnd() * Math.PI, lean: 0, seed: k.seed + 101 * (i + 1) });
    }
  }
  k.parts = parts; k.e = Math.max(...parts.map((q) => Math.hypot(q.dx, q.dz) + q.r * q.st * 1.12));
  return k;
}
// gộp nhiều đảo vào một khối (một lần vẽ). Toạ độ đảo là toạ độ thế giới; (ox, oz) là gốc của nhóm chứa khối.
function karstMesh(list, detail, ox = 0, oz = 0) {
  const geos = [];
  for (const k of list) {
    for (const q of k.parts) { const ge = karstGeo(q, detail); ge.translate(k.x + q.dx - ox, 0, k.z + q.dz - oz); geos.push(ge); }
    islands.push({ x: k.x, z: k.z, r: k.e * 0.9 }); halo(k.x, k.z, k.e * 3.6 + 2, k.e * 3.6 + 2, 0, k.t === 'rock' ? 0.6 : 1);
  }
  const m = new THREE.Mesh(mergeGeometries(geos), KARST_MAT); m.castShadow = true; m.receiveShadow = true; m.userData.noMerge = true; return m;
}
// rải đảo ngẫu nhiên trong một hình elip (cho các cụm đảo xa), đủ bốn dáng, đảo nhỏ nhiều hơn đảo lớn
function karstField(cx, cz, rx, rz, n, rMin, rMax, seed, avoid = [], detail = 'low') {
  const rnd = rng(seed), list = [], placed = [...avoid];
  for (let tries = 0; tries < n * 60 && list.length < n; tries++) {
    const a = rnd() * 6.283, d = Math.sqrt(rnd()), x = cx + Math.cos(a) * rx * d, z = cz + Math.sin(a) * rz * d;
    const q = rnd(), t = q < 0.36 ? 'dome' : q < 0.7 ? 'hive' : q < 0.86 ? 'tower' : 'rock';
    let r = rMin + (rMax - rMin) * Math.pow(rnd(), 1.5); if (t === 'rock') r *= 0.45;
    const k = isletParts({ x, z, t, r, h: r * KTYPE[t].hr * (0.8 + 0.4 * rnd()), st: 1 + rnd() * 0.5, rot: rnd() * Math.PI, lean: t === 'tower' || t === 'rock' ? (rnd() - 0.5) * 0.3 : 0, seed: Math.floor(rnd() * 1e6) });
    if (placed.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + k.e + 1.4)) continue;
    list.push(k); placed.push({ x, z, r: k.e });
  }
  return { mesh: karstMesh(list, detail), placed };
}
// đẩy các đảo đặt tay ra xa nhau cho tới khi giữa hai đảo luôn còn một lạch nước rộng ít nhất `gap`
function relaxIslets(list, gap, iters = 60) {
  for (let it = 0; it < iters; it++) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1e-3, need = a.e + b.e + gap;
    if (d < need) { const m = (need - d) / 2, ux = dx / d, uz = dz / d; a.x -= ux * m; a.z -= uz * m; b.x += ux * m; b.z += uz * m; }
  }
  return list;
}
// ---- đảo cát: bãi biển thoai thoải, đồi cỏ ở giữa, viền bờ uốn lượn tự nhiên; trả về hình và hàm độ cao (toạ độ cục bộ)
function islandGeo(rx, rz, seed, hill = 2.2) {
  const rnd = rng(seed), ph = rnd() * 40, SEG = 56, T = [0, 0.12, 0.24, 0.36, 0.48, 0.58, 0.66, 0.72, 0.78, 0.84, 0.9, 0.95, 1.0, 1.06, 1.14, 1.25];
  const edge = (a) => 1 + 0.2 * (vnoise(Math.cos(a) * 1.3 + ph, Math.sin(a) * 1.3 + ph) - 0.5) + 0.07 * Math.sin(a * 3 + ph);
  const prof = (t) => (t < 0.7 ? 0.62 + hill * Math.pow(1 - (t / 0.7) ** 2, 2) : t < 1 ? 0.06 + 0.56 * smooth(1, 0.7, t) : 0.06 - 1.7 * smooth(1, 1.25, t));
  const pos = [], col = [], idx = [], c = new THREE.Color();
  const sandC = new THREE.Color('#EFE1B6'), sand2 = new THREE.Color('#E4D3A2'), wetC = new THREE.Color('#C7B387'), g1 = new THREE.Color('#78B456'), g2 = new THREE.Color('#5E9C46');
  for (let k = 0; k < T.length; k++) for (let j = 0; j < (k ? SEG : 1); j++) {
    const t = T[k], a = j / SEG * Math.PI * 2, e = edge(a), x = Math.cos(a) * rx * t * e, z = Math.sin(a) * rz * t * e;
    const y = prof(t) + (t < 0.7 ? (vnoise(x * 0.25 + ph, z * 0.25) - 0.5) * hill * 0.35 : 0);
    pos.push(x, y, z);
    if (t < 0.66) c.copy(g1).lerp(g2, vnoise(x * 0.3 + 5, z * 0.3)); else if (t < 0.8) c.copy(g1).lerp(sandC, smooth(0.66, 0.8, t)); else if (t <= 1) c.copy(sandC).lerp(sand2, smooth(0.85, 1, t)); else c.copy(wetC);
    col.push(c.r, c.g, c.b);
  }
  const ring = (k) => (k === 0 ? 0 : 1 + (k - 1) * SEG);
  for (let j = 0; j < SEG; j++) idx.push(0, ring(1) + (j + 1) % SEG, ring(1) + j);
  for (let k = 1; k < T.length - 1; k++) for (let j = 0; j < SEG; j++) { const a0 = ring(k) + j, a1 = ring(k) + (j + 1) % SEG, b0 = ring(k + 1) + j, b1 = ring(k + 1) + (j + 1) % SEG; idx.push(a0, a1, b1, a0, b1, b0); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const heightAt = (x, z) => { const a = Math.atan2(z / rz, x / rx), t = Math.hypot(x / rx, z / rz) / edge(a); return prof(t); };
  return { geo, heightAt };
}
const ISLAND_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });

// ---- nước nông xanh ngọc quanh chân đảo (như các lagoon ở Raja Ampat): tất cả vẽ trong một lần
const halos = [];   // { x, z, sx, sz, ry, a }
function halo(x, z, sx, sz, ry = 0, a = 1) { halos.push({ x, z, sx, sz, ry, a }); }
function buildHalos(scene) {
  const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d'), img = c.createImageData(N, N), e3 = Math.exp(-3);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const r = Math.hypot(x - N / 2 + 0.5, y - N / 2 + 0.5) / (N / 2), a = r >= 1 ? 0 : (Math.exp(-3 * r * r) - e3) / (1 - e3), i = (y * N + x) * 4;
    img.data[i] = 122; img.data[i + 1] = 218; img.data[i + 2] = 207; img.data[i + 3] = Math.round(a * 0.8 * 255);
  }
  c.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
  const mtl = new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.35, metalness: 0 });
  mtl.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aA;\nvarying float vHA;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHA = aA;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHA;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= vHA;');
  };
  const im = new THREE.InstancedMesh(geo, mtl, halos.length), aA = new Float32Array(halos.length);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), P = new THREE.Vector3();
  halos.forEach((f, i) => { im.setMatrixAt(i, M.compose(P.set(f.x, 0.06, f.z), Q.setFromEuler(E.set(0, f.ry, 0)), S.set(f.sx, 1, f.sz))); aA[i] = f.a; });
  im.geometry.setAttribute('aA', new THREE.InstancedBufferAttribute(aA, 1));
  im.receiveShadow = true; im.userData.noAO = true; im.renderOrder = 1; scene.add(im);
}

// ---- THUYỀN. Thân thuyền dựng từ các mặt cắt chữ U dọc theo chiều dài: giữa rộng, hai đầu thon nhọn và cong vểnh lên.
const HULL_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
function hullGeo(L, B, D, keel, sheer, body, band, bandH) {
  const S = 18, M = 8, pos = [], col = [], idx = [], cb = new THREE.Color(body), cd = new THREE.Color(band || body);
  for (let s = 0; s <= S; s++) {
    const t = s / S, e = Math.abs(2 * t - 1), x = (t - 0.5) * L;
    const w = B / 2 * Math.pow(Math.max(0, 1 - Math.pow(e, 2.4)), 0.6), top = D * (1 + sheer * Math.pow(e, 2.5)), bot = -D * keel * Math.pow(Math.max(0, 1 - e * e), 0.8);
    for (let m = 0; m <= M; m++) {
      const a = m / M * Math.PI, y = bot + (top - bot) * Math.pow(1 - Math.sin(a), 0.55), c = y > top - bandH ? cd : cb;
      pos.push(x, y, -Math.cos(a) * w); col.push(c.r, c.g, c.b);
    }
  }
  for (let s = 0; s < S; s++) for (let m = 0; m < M; m++) { const a = s * (M + 1) + m, b = a + M + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function hull(p, geo, inside) { p.add(shadow(new THREE.Mesh(geo, HULL_MAT))); p.add(new THREE.Mesh(geo, mat(inside, { side: THREE.BackSide, flatShading: false }))); }
// người ngồi (chỉ phần trên, chân khuất trong lòng thuyền)
function seated(p, x, y, z, ry, shirt, hat) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g);
  box(g, 0.42, 0.5, 0.25, shirt, 0, 0, 0);
  const head = new THREE.Mesh(HEAD_GEO, mat('#C99A73')); head.position.y = 0.68; g.add(shadow(head));
  if (hat) { const h = new THREE.Mesh(HAT_GEO, mat('#E6D6A6')); h.position.y = 0.84; g.add(shadow(h)); }
  return g;
}
// thuyền gỗ chèo tay ở làng chài: một người đứng ở đuôi chèo một mái
function sampan(o = {}) {
  const g = new THREE.Group(), L = o.L || 3.3, Bm = o.B || 0.95, D = o.D || 0.42;
  hull(g, hullGeo(L, Bm, D, 0.5, 0.55, o.hull || '#5E4A36', o.band || '#3E6D93', 0.14), o.inside || '#8A6B4A');
  for (const x of [-L * 0.2, L * 0.14]) box(g, 0.16, 0.05, Bm * 0.84, '#7A5C3E', x, D * 0.55, 0);
  if (o.cargo) for (const [x, z] of [[0.35, -0.16], [0.62, 0.14]]) cyl(g, 0.2, 0.22, '#B08A52', x, 0.0, z, { seg: 10 });
  if (o.rower !== false) {
    person(g, -L * 0.34, -0.05, 0, Math.PI / 2, { shirt: o.shirt || pick(SHIRTS) });
    rod(g, new THREE.Vector3(-L * 0.34 + 0.12, 1.02, 0.12), new THREE.Vector3(-L * 0.64, -0.3, 0.42), 0.028, '#7A5C3E');
  }
  return g;
}
// thuyền thúng: thân đan tre quét hắc ín, vành tre
const BASKET_GEO = new THREE.LatheGeometry([[0, -0.17], [0.32, -0.16], [0.54, -0.11], [0.68, -0.01], [0.75, 0.11], [0.78, 0.2]].map(([x, y]) => new THREE.Vector2(x, y)), 22);
const BASKET_RIM = (() => { const g = new THREE.TorusGeometry(0.78, 0.045, 6, 26); g.rotateX(Math.PI / 2); g.translate(0, 0.2, 0); return g; })();
function basketBoat(who) {
  const g = new THREE.Group();
  g.add(shadow(new THREE.Mesh(BASKET_GEO, mat('#3B3229', { flatShading: false }))));
  g.add(new THREE.Mesh(BASKET_GEO, mat('#76614A', { side: THREE.BackSide, flatShading: false })));
  g.add(shadow(new THREE.Mesh(BASKET_RIM, mat('#8E7754', { flatShading: false }))));
  if (who) { person(g, 0.12, -0.16, 0, R() * 6, { shirt: pick(SHIRTS) }); rod(g, new THREE.Vector3(-0.05, 1.0, 0.28), new THREE.Vector3(0.95, -0.3, 0.6), 0.025, '#7A5C3E'); }
  return g;
}
// thuyền kayak cho khách ở vịnh
function kayak(color) {
  const g = new THREE.Group();
  hull(g, hullGeo(2.1, 0.46, 0.17, 0.6, 0.4, color, '#2E3338', 0.03), '#3C4146');
  seated(g, 0, 0.02, 0, Math.PI / 2, pick(['#F4F1EA', '#2F5D8C', '#E8B931', '#2E7D7A']), false);
  rod(g, new THREE.Vector3(0.18, 0.42, -0.85), new THREE.Vector3(0.05, 0.3, 0.85), 0.022, '#2E3338');
  for (const s of [-1, 1]) box(g, 0.1, 0.03, 0.26, color, 0.18 - (s + 1) * 0.065, s > 0 ? 0.27 : 0.4, s * 0.92, 0);
  return g;
}
// thuyền buồm gỗ chở khách thăm vịnh: buồm nâu đỏ có nẹp ngang, cabin có cửa sổ sáng đèn ban đêm
let _battenTex = null;
function battenTex() {
  if (_battenTex) return _battenTex;
  const cv = document.createElement('canvas'); cv.width = 16; cv.height = 64; const c = cv.getContext('2d');
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, 16, 64); c.fillStyle = 'rgba(70,40,25,0.75)'; c.fillRect(0, 0, 16, 5);
  _battenTex = new THREE.CanvasTexture(cv); _battenTex.colorSpace = THREE.SRGBColorSpace; _battenTex.wrapS = _battenTex.wrapT = THREE.RepeatWrapping; _battenTex.repeat.set(1, 1.7);
  return _battenTex;
}
function junkBoat() {
  const g = new THREE.Group(), L = 6.4, Bm = 1.75, D = 0.85;
  hull(g, hullGeo(L, Bm, D, 0.5, 0.45, '#4B3426', '#2E2119', 0.16), '#6E5038');
  box(g, L * 0.72, 0.08, Bm * 0.8, '#8D6E4E', -0.1, D * 0.78, 0);
  const win = glowMat('#FFC877', '#39424C');
  box(g, 2.7, 0.78, 1.2, '#EDE4D0', -0.5, D * 0.85, 0); box(g, 2.5, 0.26, 1.23, win, -0.5, D * 0.85 + 0.34, 0);
  box(g, 3.0, 0.08, 1.42, '#6B4A33', -0.5, D * 0.85 + 0.78, 0);
  for (const zs of [-0.66, 0.66]) { for (const x of [-1.8, -0.9, 0, 0.8]) box(g, 0.05, 0.36, 0.05, '#6B4A33', x, D * 0.85 + 0.86, zs); box(g, 2.9, 0.05, 0.05, '#6B4A33', -0.5, D * 0.85 + 1.2, zs); }
  const sh = new THREE.Shape([new THREE.Vector2(0.35, 0), new THREE.Vector2(-2.0, 0.15), new THREE.Vector2(-2.45, 1.6), new THREE.Vector2(-2.05, 3.1), new THREE.Vector2(-0.6, 3.6), new THREE.Vector2(0.4, 3.3)]);
  const sail = new THREE.ShapeGeometry(sh), sm = new THREE.MeshStandardMaterial({ color: '#B4552F', map: battenTex(), side: THREE.DoubleSide, roughness: 0.9 });
  for (const [x, sc, zo] of [[2.3, 0.78, 0.07], [0.6, 1.0, 0], [-1.6, 0.72, -0.07]]) {
    cyl(g, 0.05, 3.9 * sc + 0.9, '#3E2C1F', x, D * 0.8, 0, { seg: 6 });
    const m = new THREE.Mesh(sail, sm); m.scale.setScalar(sc); m.position.set(x + 0.05, D * 0.8 + 0.95, zo); g.add(shadow(m));
  }
  return g;
}

// ---- nhà bè làng chài (tham chiếu làng chài Cửa Vạn, Vung Viêng trên vịnh Hạ Long):
// sàn ván đặt trên hàng phao thùng phuy, vách ván sơn màu nhạt đã bạc nắng, mái tôn hai dốc, cửa sổ có cánh chớp.
let _plankTex = null, _tinTex = null;
function plankTex() {
  if (_plankTex) return _plankTex;
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128; const c = cv.getContext('2d'), r = rng(77);
  for (let i = 0; i < 8; i++) { const v = 226 + Math.floor((r() - 0.5) * 24); c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(0, i * 16, 64, 16); c.fillStyle = 'rgba(70,58,46,0.5)'; c.fillRect(0, i * 16 + 14, 64, 2); }
  _plankTex = new THREE.CanvasTexture(cv); _plankTex.colorSpace = THREE.SRGBColorSpace; _plankTex.wrapS = _plankTex.wrapT = THREE.RepeatWrapping;
  return _plankTex;
}
function tinTex() {
  if (_tinTex) return _tinTex;
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 4; const c = cv.getContext('2d');
  for (let x = 0; x < 64; x++) { const v = Math.round(255 * (0.8 + 0.2 * (0.5 + 0.5 * Math.cos((x / 8) * Math.PI * 2)))); c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(x, 0, 1, 4); }
  _tinTex = new THREE.CanvasTexture(cv); _tinTex.colorSpace = THREE.SRGBColorSpace; _tinTex.wrapS = _tinTex.wrapT = THREE.RepeatWrapping; _tinTex.repeat.set(2, 1);
  return _tinTex;
}
const texMats = new Map();
function texMat(kind, color) {
  const k = kind + color;
  if (!texMats.has(k)) texMats.set(k, new THREE.MeshStandardMaterial(kind === 'plank' ? { color, map: plankTex(), roughness: 0.85 } : { color, map: tinTex(), roughness: 0.55, metalness: 0.12 }));
  return texMats.get(k);
}
const BARREL = (() => { const g = new THREE.CylinderGeometry(0.2, 0.2, 0.72, 10); g.rotateZ(Math.PI / 2); return g; })();
const LEAF_BALL = new THREE.SphereGeometry(0.22, 8, 6);
const WOODS = ['#A88B66', '#9A7D58', '#B39673'];
let VWIN = null;
function floatHouse(p, x, z, ry, o) {
  VWIN = VWIN || glowMat('#FFC877', '#33414D');
  const h = new THREE.Group(); h.position.set(x, 0, z); h.rotation.y = ry; p.add(h);
  const { w, d } = o, hw = o.hw || 1.45, dy = 0.3, dw = w + 0.9, front = d / 2 + (o.porch ?? 1.15), back = d / 2 + 0.35;
  // phao thùng phuy dưới mép sàn trước và sau, dầm gỗ, ván sàn có khe
  for (const zz of [-back + 0.2, front - 0.2]) for (let xx = -dw / 2 + 0.42; xx <= dw / 2 - 0.36; xx += 0.8) { const m = new THREE.Mesh(BARREL, mat(pick(['#3F72A3', '#3F72A3', '#E6E2D7', '#2F3438']), { flatShading: false })); m.position.set(xx, 0.07, zz); h.add(shadow(m, false)); }
  for (const zz of [-back + 0.2, 0, front - 0.2]) box(h, dw, 0.1, 0.16, '#6E5640', 0, 0.1, zz);
  const np = Math.round((front + back) / 0.31), stp = (front + back) / np;
  for (let i = 0; i < np; i++) box(h, dw, 0.08, stp - 0.04, pick(WOODS), 0, 0.2, -back + stp * (i + 0.5));
  // vách ván, chân vách
  const wm = texMat('plank', o.wall);
  box(h, w, hw, d, wm, 0, dy, 0); box(h, w + 0.06, 0.1, d + 0.06, '#7C6650', 0, dy, 0);
  // cửa ra vào, cửa sổ có cánh chớp (kính sáng đèn ban đêm)
  const fz = d / 2 + 0.02, dx = o.door ?? -w * 0.2;
  box(h, 0.74, 1.12, 0.04, '#EDE8DC', dx, dy, fz - 0.005); box(h, 0.6, 1.02, 0.05, '#4A3F36', dx, dy, fz);
  for (const wx2 of o.wins || [w * 0.22]) {
    box(h, 0.62, 0.52, 0.03, '#EDE8DC', wx2, dy + 0.56, fz - 0.005); box(h, 0.5, 0.42, 0.04, VWIN, wx2, dy + 0.61, fz);
    for (const s2 of [-1, 1]) box(h, 0.22, 0.46, 0.04, o.shutter, wx2 + s2 * 0.37, dy + 0.59, fz + 0.005);
  }
  for (const sx of [-1, 1]) box(h, 0.04, 0.4, 0.46, VWIN, sx * (w / 2 + 0.02), dy + 0.63, -d * 0.1);
  // mái tôn hai dốc, đầu hồi bịt ván, có nóc
  const th = 0.42, ov = 0.3, half = d / 2 + ov, s = half / Math.cos(th), rh = (d / 2) * Math.tan(th), top = dy + hw + rh, rm = texMat('tin', o.roof);
  const gab = new THREE.Mesh(ROOF, wm); gab.scale.set(d, rh / 0.5, w); gab.position.set(0, dy + hw, 0); gab.rotation.y = Math.PI / 2; h.add(shadow(gab));
  for (const sd of [-1, 1]) { const m = new THREE.Mesh(BOX, rm); m.scale.set(w + 2 * ov, 0.05, s); m.position.set(0, top - (half / 2) * Math.tan(th) + 0.03, sd * half / 2); m.rotation.x = sd * th; h.add(shadow(m)); }
  box(h, w + 2 * ov + 0.04, 0.07, 0.2, '#4E5A63', 0, top - 0.03, 0);
  // hiên: lan can, mái hắt
  if (o.rail) { for (let xx = -dw / 2 + 0.1; xx <= dw / 2 - 0.05; xx += 0.55) box(h, 0.06, 0.55, 0.06, '#7C6650', xx, dy, front - 0.08); box(h, dw, 0.06, 0.08, '#8C7458', 0, dy + 0.55, front - 0.08); }
  if (o.awning) {
    const m = new THREE.Mesh(BOX, rm); m.scale.set(w * 0.9, 0.04, 1.0); m.position.set(0, dy + hw - 0.14, d / 2 + 0.48); m.rotation.x = 0.3; h.add(shadow(m));
    for (const s2 of [-1, 1]) box(h, 0.06, hw - 0.3, 0.06, '#7C6650', s2 * w * 0.42, dy, d / 2 + 0.92);
  }
  // đồ đạc trên sàn
  for (const [kind, px, pz, a = 0] of o.props || []) {
    if (kind === 'plant') { cyl(h, 0.13, 0.2, '#A0553A', px, dy, pz, { seg: 8 }); const b = new THREE.Mesh(LEAF_BALL, mat('#5E9444')); b.position.set(px, dy + 0.38, pz); h.add(shadow(b)); }
    else if (kind === 'tank') { cyl(h, 0.27, 0.55, '#3E78B6', px, dy, pz, { seg: 12 }); cyl(h, 0.1, 0.06, '#2F5F92', px, dy + 0.55, pz, { seg: 8 }); }
    else if (kind === 'crate') { box(h, 0.42, 0.3, 0.42, '#8C6A45', px, dy, pz, a); box(h, 0.36, 0.26, 0.36, '#9C7A52', px + 0.05, dy + 0.3, pz, a + 0.3); }
    else if (kind === 'net') { const m = new THREE.Mesh(LEAF_BALL, mat('#3F5F52')); m.scale.set(2.2, 0.7, 1.6); m.position.set(px, dy + 0.1, pz); h.add(shadow(m)); for (const q of [-0.3, 0.1, 0.35]) { const b = new THREE.Mesh(HEAD_GEO, mat('#E36B3A')); b.scale.setScalar(0.6); b.position.set(px + q, dy + 0.22, pz + q * 0.4); h.add(b); } }
    else if (kind === 'line') {
      for (const s2 of [-1, 1]) box(h, 0.05, 1.15, 0.05, '#7C6650', px + s2 * 0.75, dy, pz);
      box(h, 1.5, 0.015, 0.015, '#E8E4DA', px, dy + 1.08, pz);
      [['#E9E4D8', -0.45], ['#C65B4A', -0.1], ['#4F7FB0', 0.22], ['#E3B341', 0.5]].forEach(([cc, ox]) => box(h, 0.26, 0.34, 0.015, cc, px + ox, dy + 0.74, pz));
    }
  }
  for (const [px, pz, a, shirt] of o.people || []) person(h, px, dy, pz, a, { shirt });
  return h;
}
// lồng bè nuôi cá: khung ván trên phao, mặt lưới sẫm màu trong từng ô
function fishCages(p, x0, z0, nx, nz, cell) {
  const W = nx * cell, Dd = nz * cell;
  for (let i = 0; i <= nx; i++) box(p, 0.34, 0.12, Dd + 0.34, '#7D6347', x0 + i * cell, 0.14, z0 + Dd / 2);
  for (let j = 0; j <= nz; j++) box(p, W + 0.34, 0.12, 0.34, '#7D6347', x0 + W / 2, 0.14, z0 + j * cell);
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
    const m = new THREE.Mesh(BARREL, mat('#3F72A3', { flatShading: false })); m.position.set(x0 + i * cell, 0.04, z0 + j * cell); m.rotation.y = (i + j) % 2 ? Math.PI / 2 : 0; p.add(shadow(m, false));
    box(p, 0.06, 0.5, 0.06, '#5C4A38', x0 + i * cell, 0.26, z0 + j * cell);
  }
  const geos = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const ge = new THREE.PlaneGeometry(cell - 0.4, cell - 0.4); ge.rotateX(-Math.PI / 2); ge.translate(x0 + (i + 0.5) * cell, 0.045, z0 + (j + 0.5) * cell); geos.push(ge); }
  const net = new THREE.Mesh(mergeGeometries(geos), new THREE.MeshStandardMaterial({ color: '#1F4A47', transparent: true, opacity: 0.5, roughness: 0.9, depthWrite: false })); net.renderOrder = 2; net.userData.noAO = true; p.add(net);
}
// cầu ván nổi theo một đường gấp khúc
function boardwalk(p, pts, w = 0.75) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), ry = Math.atan2(bx - ax, bz - az), n = Math.max(1, Math.round(L / 0.31));
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; box(p, w, 0.07, L / n - 0.04, pick(WOODS), ax + (bx - ax) * t, 0.2, az + (bz - az) * t, ry); }
    for (const s2 of [-1, 1]) box(p, 0.08, 0.1, L, '#6E5640', ax + (bx - ax) / 2 + Math.cos(ry) * s2 * w * 0.4, 0.1, az + (bz - az) / 2 - Math.sin(ry) * s2 * w * 0.4, ry);
    for (let k = 0; k <= Math.floor(L / 1.6); k++) { const t = Math.min(1, k * 1.6 / L), m = new THREE.Mesh(BARREL, mat(pick(['#3F72A3', '#E6E2D7']), { flatShading: false })); m.position.set(ax + (bx - ax) * t, 0.04, az + (bz - az) * t); m.rotation.y = ry; p.add(shadow(m, false)); }
  }
}

function softTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// màu ruộng tại một điểm: cùng công thức với shader mặt đất để cây lúa hoà vào nền, không lộ đường ranh
function fHash(ix, iy) { let h = (Math.imul((ix + 8192) >>> 0, 374761393) + Math.imul((iy + 8192) >>> 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return ((h >>> 0) & 0xFFFF) / 65535; }
function fNoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = fHash(ix, iy), b = fHash(ix + 1, iy), c = fHash(ix, iy + 1), d = fHash(ix + 1, iy + 1), top = a + (b - a) * fx; return top + (c + (d - c) * fx - top) * fy;
}
const smoothF = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function fieldColorAt(x, z, out) {
  const n1 = fNoise(x * 0.028, z * 0.028) * 0.62 + fNoise(x * 0.071 + 3.1, z * 0.071 + 3.1) * 0.38, n2 = fNoise(x * 0.045 + 11.7, z * 0.045 + 11.7) * 0.7 + fNoise(x * 0.12 + 5.3, z * 0.12 + 5.3) * 0.3;
  return out.copy(FIELD_COLORS[0]).lerp(FIELD_COLORS[1], smoothF(0.32, 0.68, n1)).lerp(FIELD_COLORS[2], smoothF(0.58, 0.78, n2) * 0.9);
}

// ---- cánh đồng lúa: lúa mọc tự nhiên (không theo hàng lối), chòi canh, người làm đồng, trâu, bù nhìn
B.riceField = (g, wx, wz) => {
  const inLot = (x, z) => Math.abs(x - wx) < 8.9 && Math.abs(z - wz) < 6.9;
  const blocked = (x, z) => Math.hypot(x - wx, z - wz) < 3.6 || (occ(x, z) && !inLot(x, z)) || riverDist(x, z, 8) < 5;
  const RICE = new THREE.ConeGeometry(0.2, 0.6, 5); RICE.translate(0, 0.3, 0);
  const col = new THREE.Color(), lift = new THREE.Color('#FFFFFF');
  for (let x = wx - 32; x <= wx + 32; x += 0.85) for (let z = wz - 32; z <= wz + 32; z += 0.85) {
    const px = x + between(-0.42, 0.42), pz = z + between(-0.42, 0.42), d = Math.hypot(px - wx, pz - wz);
    if (d > 30 + fNoise(px * 0.2, pz * 0.2) * 4 || fNoise(px * 0.09 + 40, pz * 0.09) < 0.2 || fieldMask(px, pz) < 0.85 || blocked(px, pz)) continue;
    fieldColorAt(px, pz, col).lerp(lift, between(0, 0.12));
    inst('rice', RICE, WHITE, px, H(px, pz) - 0.03, pz, R() * 6, between(0.85, 1.2), between(0.8, 1.25), between(0.85, 1.2), '#' + col.getHexString(), false);
  }
  // chòi canh trên cọc
  const hy = H(wx, wz), hut = new THREE.Group(); hut.position.set(0, hy, 0); g.add(hut);
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cyl(hut, 0.09, 1.7, '#7A5B37', a * 0.95, 0, b * 0.95);
  box(hut, 2.4, 0.16, 2.4, '#A98A63', 0, 1.7, 0); box(hut, 2.2, 0.8, 0.08, '#C2A26A', 0, 1.86, -1.08); box(hut, 0.08, 0.8, 2.2, '#C2A26A', -1.08, 1.86, 0);
  hipRoof(hut, 3.4, 3.4, 1.5, '#C8A45A', 0, 2.7, 0, 0, 0.15, '#A9883F');
  for (let k = 0; k < 6; k++) box(hut, 0.5, 0.05, 0.08, '#7A5B37', 1.35, 0.25 + k * 0.28, 0.4, 0);
  // người làm đồng, trâu, người đi trên bờ, bù nhìn
  for (const [dx, dz, ry] of [[-9, 6, 0.4], [-6.5, 7.5, 2.8], [8, -6, 1.2], [10.5, -4.5, -1.9], [-12, -8, 0.9]]) { const x = wx + dx, z = wz + dz; if (fieldMask(x, z) > 0.8) farmer(g, dx, H(x, z), dz, ry); }
  for (const [dx, dz, ry] of [[14, 8, -0.6], [17, 10.5, 2.4]]) buffalo(g, dx, H(wx + dx, wz + dz), dz, ry);
  walker(g, -4, 12, 6, 12, (x, z) => H(wx + x, wz + z) + 0.05, { shirt: '#F1ECE0' });
  const sx = wx - 3, sz = wz - 12, sy = H(sx, sz); cyl(g, 0.05, 1.8, '#7A5B37', -3, sy, -12); box(g, 1.3, 0.07, 0.07, '#7A5B37', -3, sy + 1.3, -12); person(g, -3, sy + 0.55, -12, 0.3, { shirt: '#B5452F', pants: '#5A4A3A' });
  markRect(wx, wz, 58, 58);   // để cây trồng sau không mọc giữa ruộng lúa này
};

// ---- làng quê: nhà ngói, nhà ống mấy tầng, ao làng, lũy tre, cổng làng, đống rơm, cây cau
B.village = (g, wx, wz) => {
  const yAt = (x, z) => H(wx + x, wz + z);
  // ao làng
  const pond = new THREE.Mesh(new THREE.CircleGeometry(1, 28), new THREE.MeshStandardMaterial({ color: '#3F7F8C', roughness: 0.08, metalness: 0 }));
  pond.rotation.x = -Math.PI / 2; pond.scale.set(5.2, 3.6, 1); pond.position.set(-3, yAt(-3, 1) + 0.12, 1); g.add(pond); markRect(wx - 3, wz + 1, 11, 8);
  disc(g, 1, '#8A9A5B', -3, yAt(-3, 1) + 0.03, 1, 0).scale.set(5.9, 1, 4.3);
  const roofC = ['#B5513A', '#A8462F', '#9C4A35', '#B85C3C'], wallC = ['#EBD9A7', '#F1ECE0', '#E9D3A0', '#DCE6E4', '#F2E2B8'];
  const houses = [[-11, -7, 0, 'a'], [-5, -8, 0.05, 'b'], [1, -7.5, -0.04, 'a'], [7, -7, 0.06, 'b'], [12, -5.5, -0.1, 'a'], [-12.5, 3, 0.1, 'a'], [11.5, 2.5, -0.08, 'b'],
    [-9, 8, 0, 'a'], [-3.5, 8.5, 0.04, 'b'], [5, 8, -0.05, 'a'], [10, 8.5, 0.08, 'a'], [3, 1.5, 0.02, 'b']];
  for (const [x, z, ry, kind] of houses) {
    const y = yAt(x, z), hg = new THREE.Group(); hg.position.set(x, y, z); hg.rotation.y = ry; g.add(hg); markRect(wx + x, wz + z, 5, 4, ry, 0.5);
    if (kind === 'a') {   // nhà ngói một tầng, hiên cột trước
      box(hg, 4.6, 0.3, 3.4, '#BDB4A2', 0, -0.2, 0); box(hg, 4.2, 2.0, 2.6, pick(wallC), 0, 0, -0.2);
      for (const cx of [-1.8, -0.6, 0.6, 1.8]) cyl(hg, 0.08, 2.0, '#7A4A30', cx, 0, 1.25);
      gable(hg, 5.0, 1.5, 3.6, pick(roofC), 0, 2.0, 0, Math.PI / 2); box(hg, 0.7, 1.3, 0.06, '#6B4A2E', 0, 0.1, 1.12);
    } else {              // nhà ống hai, ba tầng, mặt tiền nhiều màu, sáng đèn ban đêm
      const fl = 2 + Math.floor(R() * 2); tower(hg, 3.0, fl * 1.45, 3.8, pick(['#F2C14E', '#7FC8A9', '#F49A9A', '#8FB8E8', '#F7B267', '#B5D98A']), 0, 0, 'euro', 0, '#C9C3B8');
      for (let f = 1; f < fl; f++) box(hg, 3.2, 0.12, 0.7, '#F4F1EA', 0, f * 1.45, 2.2);
      gable(hg, 3.3, 1.0, 4.0, pick(roofC), 0, fl * 1.45, 0, 0);
    }
  }
  // lũy tre bao quanh, chừa cổng ở phía nam
  for (let a = 0; a < Math.PI * 2; a += 0.25) {
    const x = Math.cos(a) * 16.5, z = Math.sin(a) * 12.2 + 0.5; if (z > 8 && Math.abs(x - 2) < 3.6) continue;
    bamboo(wx + x + between(-0.5, 0.5), wz + z + between(-0.5, 0.5), between(0.85, 1.1)); mark(wx + x, wz + z);
  }
  // cổng làng
  const gy = yAt(2, 12.8), gate = new THREE.Group(); gate.position.set(2, gy, 12.8); g.add(gate);
  for (const sd of [-1, 1]) box(gate, 0.9, 4.2, 0.9, '#D9CBA8', sd * 2.1, 0, 0);
  box(gate, 5.2, 0.7, 1.0, '#D9CBA8', 0, 3.5, 0); hipRoof(gate, 6.0, 1.8, 0.9, '#7C3B2C', 0, 4.2, 0, 0, 0.35);
  // đống rơm, cây cau, cây ăn quả
  for (const [x, z] of [[-14, -1], [14.5, -1.5], [8, 4.5]]) { const s0 = between(0.9, 1.2), m = new THREE.Mesh(new THREE.SphereGeometry(1, 9, 7, 0, Math.PI * 2, 0, Math.PI / 2), mat('#D7B45A')); m.scale.set(1.2 * s0, 1.7 * s0, 1.2 * s0); m.position.set(x, yAt(x, z), z); g.add(shadow(m)); }
  for (const [x, z] of [[-7, -3], [6, -3], [-8, 4], [9.5, 4], [-1, 5.5], [13, 6]]) palm(wx + x, wz + z, 0.9, 'areca');
  for (const [x, z] of [[-13, -9.5], [0, -10.5], [14, -9]]) tree(wx + x, wz + z, 1.0, 'round');
  // người trong làng
  walker(g, -6, 11, 9, 11, (x, z) => yAt(x, z), { pole: true, shirt: '#2F5D8C' });
  walker(g, -11, -2, -11, 6, (x, z) => yAt(x, z));
  person(g, 1.5, yAt(1.5, 4.6), 4.6, 2.9, { shirt: '#F1ECE0', hat: false });
};

// ---- đình làng: nền đá, đình mái cong, sân gạch, cây đa, giếng, cờ hội, trống đình
B.communalHouse = (g) => {
  box(g, 14, 0.8, 8.4, '#B9B2A2', 0, 0, -2.2);
  box(g, 11, 2.4, 5.4, '#6E3B28', 0, 0.8, -2.6);
  for (let i = 0; i < 6; i++) cyl(g, 0.17, 2.6, '#7A3324', -5 + i * 2, 0.8, 0.5);
  hipRoof(g, 15.6, 9.2, 3.8, '#6A4A3E', 0, 3.2, -2.2, 0, 0.95);
  box(g, 13, 0.12, 5.2, '#B3603F', 0, 0, 4.4);   // sân gạch
  for (let i = 0; i < 6; i++) { const x = -6 + i * 2.4; cyl(g, 0.05, 4.2, '#D8DBE0', x, 0, 7.1); box(g, 0.9, 0.62, 0.04, ['#D8463F', '#F2C14E', '#2F6FD6', '#2E9E6A', '#F4F1EA', '#D8463F'][i], x + 0.48, 3.4, 7.1); }
  const dr = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.6, 16), mat('#8E2F22')); dr.rotation.x = Math.PI / 2; dr.position.set(3.8, 1.75, 1.2); g.add(shadow(dr));
  box(g, 0.1, 1.2, 0.1, '#5A3A28', 3.3, 0.8, 1.2); box(g, 0.1, 1.2, 0.1, '#5A3A28', 4.3, 0.8, 1.2);
  // cây đa: thân to, tán xoè rộng, rễ phụ thả xuống
  const ban = new THREE.Group(); ban.position.set(-8.2, 0, 4.6); g.add(ban);
  cyl(ban, 0.75, 3.4, '#6E5B47', 0, 0, 0, { top: 0.55, seg: 9 });
  for (const [x, y, z, s0] of [[0, 4.6, 0, 3.6], [1.8, 4.1, 0.8, 2.4], [-1.6, 4.0, -0.9, 2.5], [0.4, 5.6, -0.3, 2.2]]) { const c = new THREE.Mesh(CROWN, mat(pick(['#3E7A3A', '#457F3C', '#3A7034']))); c.scale.set(s0, s0 * 0.62, s0); c.position.set(x, y, z); ban.add(shadow(c)); }
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; cyl(ban, 0.05, 2.9, '#7D6A55', Math.cos(a) * 2.2, 0.3, Math.sin(a) * 1.8); }
  // giếng làng
  cyl(g, 0.95, 0.75, '#A9A08E', 7.4, 0, 4.8, { seg: 14 }); disc(g, 0.78, '#2F5160', 7.4, 0.62, 4.8, 0);
  person(g, 6.3, 0, 4.4, 1.2, { shirt: '#F1ECE0' }); person(g, -1.5, 0, 5.2, 2.6);
};

// ---- chùa: chính điện hai tầng mái, tháp bảy tầng, gác chuông, hồ sen, cổng tam quan
B.pagoda = (g) => {
  box(g, 16, 0.6, 14, '#C9C1AE', 0, 0, 0);
  box(g, 9, 2.6, 5, '#E6D2A8', 0, 0.6, -3.2);
  hipRoof(g, 11.4, 7.2, 1.3, '#8E3A2A', 0, 3.1, -3.2, 0, 0.55); box(g, 7.4, 0.9, 3.6, '#E6D2A8', 0, 4.1, -3.2); hipRoof(g, 9.6, 5.4, 2.2, '#8E3A2A', 0, 4.9, -3.2, 0, 0.7);
  for (let i = 0; i < 4; i++) cyl(g, 0.16, 2.6, '#8C2F20', -3 + i * 2, 0.6, -0.8);
  // tháp bảy tầng
  const tw = new THREE.Group(); tw.position.set(-5.4, 0.6, 3.2); g.add(tw); let y = 0;
  for (let i = 0; i < 7; i++) { const sz = 2.5 - i * 0.24; box(tw, sz, 1.15, sz, i % 2 ? '#EFE4CC' : '#E8DABA', 0, y, 0); hipRoof(tw, sz + 1.1, sz + 1.1, 0.5, '#8E3A2A', 0, y + 1.15, 0, 0, 0.32); y += 1.6; }
  cone(tw, 0.32, 1.3, '#C9A64A', 0, y, 0, 8); 
  // gác chuông
  const bt = new THREE.Group(); bt.position.set(5.4, 0.6, 3.2); g.add(bt);
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cyl(bt, 0.12, 2.6, '#8C2F20', a * 1.05, 0, b * 1.05);
  hipRoof(bt, 3.6, 3.6, 0.8, '#8E3A2A', 0, 2.6, 0, 0, 0.4); hipRoof(bt, 2.6, 2.6, 0.9, '#8E3A2A', 0, 3.5, 0, 0, 0.35);
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.55, 0.9, 12), mat('#7C6A3A', { metalness: 0.5, roughness: 0.4 })); bell.position.set(0, 1.9, 0); bt.add(shadow(bell));
  // hồ sen
  box(g, 6.4, 0.2, 3.2, '#B9B2A2', 0, 0.6, 3.6);
  const lot = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 2.6), new THREE.MeshStandardMaterial({ color: '#3F7F8C', roughness: 0.08 })); lot.rotation.x = -Math.PI / 2; lot.position.set(0, 0.84, 3.6); g.add(lot);
  for (let i = 0; i < 18; i++) { const x = between(-2.6, 2.6), z = 3.6 + between(-1.1, 1.1); disc(g, between(0.2, 0.32), '#4F8F3A', x, 0.86, z, 0); if (i % 3 === 0) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 5), mat('#F28DB2')); f.position.set(x, 1.0, z); g.add(f); } }
  // cổng tam quan
  const gt = new THREE.Group(); gt.position.set(0, 0.6, 6.6); g.add(gt);
  for (const x of [-3, -1, 1, 3]) box(gt, 0.6, 2.4, 0.6, '#E6D2A8', x, 0, 0);
  hipRoof(gt, 2.8, 1.5, 0.7, '#8E3A2A', 0, 2.4, 0, 0, 0.3); for (const x of [-2, 2]) hipRoof(gt, 2.2, 1.3, 0.55, '#8E3A2A', x, 2.1, 0, 0, 0.25);
  person(g, -1.2, 0.6, 0.9, 3.0, { shirt: '#C98A2E', hat: false });
};

// ---- nhà máy: xưởng mái răng cưa, văn phòng, ống khói nhả hơi nước, kho, bãi container, tháp nước
B.factory = (g, wx, wz, l) => {
  box(g, 27, 0.14, 19, '#B8B3AA', 0, 0, 0);
  box(g, 17, 4.6, 11, '#AFC0CC', -4, 0, -2.5);
  const tooth = (() => { const sh = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(2.2, 0), new THREE.Vector2(0, 1.4)]); const ge = new THREE.ExtrudeGeometry(sh, { depth: 17, bevelEnabled: false }); ge.rotateY(Math.PI / 2); ge.translate(-8.5, 0, 0); return ge; })();
  for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(tooth, mat('#8E99A4')); m.position.set(-4, 4.6, -8 + i * 2.2 + 2.2); g.add(shadow(m)); }
  tower(g, 6.5, 7.2, 5.6, '#E8ECEF', 8.5, 4.2, 'bands', 0, '#8C9099');
  if (l.sign) sign(g, l.sign, 5.4, 1.1, 8.5, 6.3, 7.06, 0, '#1F4E79');
  box(g, 7.5, 3.4, 5.2, '#C9B79C', 8, 0, -5.5); gable(g, 7.9, 1.2, 5.6, '#7E8A96', 8, 3.4, -5.5, Math.PI / 2);
  // ống khói sọc đỏ trắng
  const cx = -11, cz = -6; for (let i = 0; i < 5; i++) cyl(g, 0.85 - i * 0.05, 3.2, i % 2 ? '#F4F1EA' : '#C8423A', cx, i * 3.2, cz, { top: 0.8 - i * 0.05, seg: 14 });
  const steamTex = softTexture(), steam = [];
  for (let i = 0; i < 9; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex, color: '#F4F6F8', transparent: true, depthWrite: false, opacity: 0 })); sp.userData.noAO = true; g.add(sp); steam.push({ sp, ph: i / 9 }); }
  ambient.push((t) => { for (const s0 of steam) { const k = (t * 0.12 + s0.ph) % 1, sz = 1.2 + k * 5.5; s0.sp.position.set(cx + k * 6 * (0.4 + SWAY.wind.value), 16.5 + k * 9, cz + k * 2.5); s0.sp.scale.set(sz, sz, 1); s0.sp.material.opacity = 0.75 * Math.sin(Math.PI * Math.min(1, k * 1.3)) * (1 - k * 0.3); } });
  // bãi container
  const cc = ['#C8423A', '#2F6FD6', '#E3902E', '#2E8A5E', '#8A939C', '#D8B13A'];
  for (let i = 0; i < 6; i++) for (let lv = 0; lv < (i % 3 === 1 ? 2 : 1); lv++) for (let r = 0; r < 2; r++) box(g, 2.6, 1.15, 1.1, pick(cc), -9 + i * 2.9, lv * 1.15, 6.4 + r * 1.3);
  // tháp nước
  const tw = new THREE.Group(); tw.position.set(1.5, 0, 6.8); g.add(tw);
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(tw, 0.14, 5, 0.14, '#8A939C', a * 0.8, 0, b * 0.8);
  cyl(tw, 1.3, 2.2, '#D7DEE5', 0, 5, 0, { seg: 16 }); cone(tw, 1.4, 0.7, '#8A939C', 0, 7.2, 0, 16);
  for (const [x, z] of [[-12.5, 8.5], [12.5, 8.5], [-12.5, -8.5]]) ltree(g, x, z, 0.9, 'round');
};

// ---- điện gió ngoài khơi: tua-bin trắng, cánh quay theo sức gió, đèn đỏ trên nóc nhấp nháy ban đêm
B.windFarm = (g, wx, wz) => {
  const red = glowMat('#FF3B30', '#A8322B'), heads = [];
  for (let u = -24; u <= 24; u += 8) {
    const z = shoreZ(wx + u) + 9 - wz, t = new THREE.Group(); t.position.set(u, 0, z); g.add(t);
    cyl(t, 0.95, 3, '#8D949C', 0, -2, 0, { seg: 12 }); cyl(t, 0.98, 0.6, '#E2B93B', 0, 0.6, 0, { seg: 12 });
    cyl(t, 0.42, 17, '#F2F4F6', 0, 1.2, 0, { top: 0.26, seg: 12 });
    const head = new THREE.Group(); head.position.y = 18.4; t.add(head);
    box(head, 0.8, 0.75, 2.0, '#F2F4F6', 0, -0.35, -0.2); const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 4), red); lamp.position.set(0, 0.5, -0.6); head.add(lamp);
    const rotor = new THREE.Group(); rotor.position.set(0, 0, 0.95); head.add(rotor);
    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), mat('#E9ECEF')); rotor.add(shadow(hub));
    for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(BOX, mat('#F4F6F8')); b.scale.set(0.42, 7.6, 0.08); b.position.set(0, 3.9, 0); const arm = new THREE.Group(); arm.rotation.z = k * Math.PI * 2 / 3; arm.add(shadow(b)); rotor.add(arm); }
    heads.push({ head, rotor, ph: R() * 6 });
    islands.push({ x: wx + u, z: wz + z, r: 1.2 });
  }
  ambient.push((t, dt) => { for (const h of heads) { h.head.rotation.y += (WIND.yaw - h.head.rotation.y) * Math.min(1, dt * 0.4); h.rotor.rotation.z -= dt * (0.5 + 3.2 * SWAY.wind.value); } });
};

// ---- công viên giải trí: tàu lượn, tháp rơi tự do, đu quay dây văng, quầy quà, cổng
B.themePark = (g) => {
  box(g, 29, 0.12, 23, '#D8CDB8', 0, 0, 0);
  const pts = [[-12, 1.6, -8], [-6, 1.6, -10], [0, 7.5, -9], [3, 2.6, -5], [2, 5.6, 0], [-1, 2.8, 4], [-4, 8.2, 8.5], [-9, 2.4, 9.2], [-12.8, 4.6, 5], [-13.4, 2, -2]].map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
  const track = new THREE.Mesh(new THREE.TubeGeometry(curve, 260, 0.2, 6, true), mat('#D8463F', { flatShading: false })); g.add(shadow(track));
  const rail2 = new THREE.Mesh(new THREE.TubeGeometry(curve, 260, 0.09, 5, true), mat('#F4F1EA', { flatShading: false })); rail2.position.y = -0.42; g.add(shadow(rail2));
  for (let i = 0; i < 40; i++) { const p = curve.getPointAt(i / 40); cyl(g, 0.07, p.y - 0.15, '#E6E8EB', p.x, 0, p.z, { seg: 6 }); }
  const cars = []; for (let i = 0; i < 4; i++) { const c = new THREE.Group(); box(c, 0.85, 0.5, 1.0, ['#2F6FD6', '#F2C14E', '#2E9E6A', '#A54BC2'][i], 0, -0.1, 0); g.add(c); cars.push(c); }
  let u = 0; const L = curve.getLength(), tmp = new THREE.Vector3();
  ambient.push((t, dt) => { const y = curve.getPointAt(u).y; u = (u + dt * (5 + 9 * (1 - Math.min(1, (y - 1.5) / 7))) / L) % 1;
    cars.forEach((c, i) => { const uu = (u - i * 1.25 / L + 1) % 1; c.position.copy(curve.getPointAt(uu)); c.position.y += 0.35; c.lookAt(tmp.copy(curve.getPointAt((uu + 0.004) % 1)).add(new THREE.Vector3(0, 0.35, 0))); }); });
  // tháp rơi tự do
  cyl(g, 0.45, 17, '#2F6FD6', 10, 0, -6, { seg: 12 }); cone(g, 0.6, 1.0, '#F4F1EA', 10, 17, -6, 12);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.6, 16, 1, true), mat('#F2C14E', { side: THREE.DoubleSide })); ring.position.set(10, 2, -6); g.add(shadow(ring));
  ambient.push((t) => { const k = (t % 12) / 12, y = k < 0.55 ? 1.5 + 13 * (k / 0.55) : k < 0.7 ? 14.5 : k < 0.78 ? 14.5 - 13 * ((k - 0.7) / 0.08) ** 2 : 1.5; ring.position.y = y; });
  // đu quay dây văng
  const sw = new THREE.Group(); sw.position.set(9, 0, 5.5); g.add(sw); cyl(sw, 0.3, 5.2, '#F4F1EA', 0, 0, 0);
  const top = new THREE.Group(); top.position.y = 5.2; sw.add(top); cone(top, 2.6, 1.3, '#A54BC2', 0, 0, 0, 12);
  const seats = []; for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28, arm = new THREE.Group(); arm.position.set(Math.cos(a) * 2.2, 0, Math.sin(a) * 2.2); arm.rotation.y = -a; top.add(arm); const rope = new THREE.Mesh(BOX, mat('#D8DBE0')); rope.scale.set(0.03, 2.4, 0.03); rope.position.y = -1.2; arm.add(rope); const seat = new THREE.Mesh(BOX, mat(pick(['#F2C14E', '#2F6FD6', '#D8463F', '#2E9E6A']))); seat.scale.set(0.4, 0.15, 0.4); seat.position.y = -2.4; arm.add(seat); seats.push(arm); }
  ambient.push((t, dt) => { top.rotation.y += dt * 1.6; for (const a of seats) a.rotation.x = -0.55; });
  // quầy quà và cổng
  for (const [x, c] of [[2, '#D8463F'], [5.5, '#2F6FD6'], [-2, '#2E9E6A']]) { box(g, 2.2, 1.6, 1.6, '#F4F1EA', x, 0, 9.6); box(g, 2.5, 0.12, 1.9, c, x, 1.6, 9.9); }
  for (const sd of [-1, 1]) box(g, 0.7, 4, 0.7, '#F4F1EA', 10 + sd * 2.4, 0, 11.2);
  box(g, 5.6, 0.9, 0.8, '#A54BC2', 10, 4, 11.2); sign(g, 'CÔNG VIÊN', 4.6, 0.75, 10, 4.45, 11.62, 0, '#A54BC2');
  for (const [x, z] of [[13, 1], [-1, -1.5], [13, -11], [-13.5, 10.5]]) ltree(g, x, z, 0.85, 'round');
  person(g, 4, 0, 7.5, 0.4, { hat: false }); person(g, 4.7, 0, 7.8, 3.6, { hat: false, shirt: '#F2C14E' });
};

// ---- đài ngắm cảnh trên gò đất sát biển
B.lookout = (g) => {
  disc(g, 4.7, '#D8CDB8', 0, 0.05, 0, 0);
  cyl(g, 0.95, 14, '#E9ECEF', 0, 0, 0, { top: 0.6, seg: 14 });
  cyl(g, 2.9, 0.35, '#F4F6F8', 0, 13.7, 0, { seg: 24 });
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 1.5, 24, 1, true), new THREE.MeshStandardMaterial({ color: '#9FD3EA', roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.55, emissive: '#FFE7A0', emissiveIntensity: 0, side: THREE.DoubleSide }));
  night.windows.push(glass.material); glass.position.y = 14.8; g.add(glass);
  cyl(g, 3.1, 0.3, '#2F6FD6', 0, 15.55, 0, { seg: 24 }); cyl(g, 0.06, 3, '#D8DBE0', 0, 15.85, 0, { seg: 6 });
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 4), glowMat('#FF3B30', '#A8322B')); tip.position.y = 18.9; g.add(tip);
  for (const a of [0.6, 2.4, 4.2]) { const x = Math.cos(a) * 3.6, z = Math.sin(a) * 3.6; cyl(g, 0.06, 1.0, '#3A3F46', x, 0, z, { seg: 6 }); box(g, 0.5, 0.2, 0.22, '#3A3F46', x, 1.0, z, a); }
  bench(g, -2.2, 3.4, 0.4); bench(g, 2.4, 3.2, -0.4);
  person(g, 1.2, 0.05, 3.8, 3.4, { hat: false }); person(g, 0, 14.05, 2.3, 0, { hat: false, shirt: '#F2C14E' });
};

// ---- vịnh đảo đá (tham chiếu Piaynemo, Wayag và Lan Hạ): cụm đảo nhiều cỡ, lạch nước hẹp xanh ngọc giữa các đảo,
// tháp đá cao ở phía sau, đảo vòm và trụ đá nhỏ ở phía trước; thuyền buồm chạy vòng ngoài, kayak dọc lạch phía nam.
const BAY = [
  // x, z, dáng, bán kính chân, cao, độ thuôn, hướng, độ nghiêng
  [-14, -8.5, 'hive', 3.4, 10.0, 1.3, 0.4, 0.05], [-5.5, -10.5, 'tower', 2.6, 11.5, 1.25, 1.1, -0.06], [3, -9.5, 'hive', 4.2, 9.5, 1.35, 2.3, 0],
  [12.5, -9.5, 'dome', 3.8, 7.2, 1.4, 0.2, 0], [19, -6, 'tower', 1.8, 8.5, 1.2, 1.7, 0.1],
  [-18, 0, 'dome', 3.0, 5.0, 1.35, 0.9, 0], [-10.5, -0.5, 'hive', 2.6, 6.5, 1.2, 2.6, 0], [-2.5, -1, 'dome', 3.4, 5.6, 1.4, 0.3, 0],
  [5.5, -0.5, 'hive', 2.3, 6.8, 1.25, 1.4, 0.04], [12, -0.5, 'dome', 2.8, 4.8, 1.3, 2.0, 0],
  [-13.5, 6.5, 'dome', 2.0, 3.4, 1.3, 1.9, 0], [-7, 6, 'rock', 1.0, 3.6, 1.2, 0.5, 0.12], [-1, 5.5, 'dome', 1.8, 3.2, 1.4, 2.8, 0],
  [4.5, 6.5, 'rock', 0.85, 4.4, 1.1, 1.2, -0.14], [10, 6, 'dome', 2.1, 3.8, 1.3, 0.1, 0], [16.5, 6.5, 'hive', 1.5, 3.6, 1.2, 2.2, 0],
  [-18.5, 8.5, 'rock', 0.7, 1.6, 1.2, 0.3, 0], [1.5, 10, 'rock', 0.6, 1.2, 1.1, 1.0, 0], [13.5, 10.5, 'rock', 0.75, 1.9, 1.2, 2.5, 0],
  [-10, 10, 'rock', 0.55, 1.0, 1.1, 0.8, 0], [7.5, 11, 'rock', 0.5, 0.9, 1.1, 0.4, 0],
];
B.karstBay = (g, wx, wz) => {
  const list = relaxIslets(BAY.map(([x, z, t, r, h, st, rot, lean], i) => isletParts({ x, z, t, r, h, st, rot, lean, seed: 7700 + i * 37 })), 1.1);
  g.add(karstMesh(list.map((k) => ({ ...k, x: k.x + wx, z: k.z + wz })), 'high', wx, wz));
  halo(wx, wz - 1, 66, 44, 0, 0.55);   // cả vịnh ngả màu xanh ngọc
  // thuyền buồm chạy vòng ngoài cụm đảo; vòng chạy tự nới rộng để luôn cách chân đảo ít nhất ~2.6 đơn vị
  let s = 1; for (const k of list) s = Math.max(s, Math.hypot((Math.abs(k.x) + k.e + 2.6) / 27, (Math.abs(k.z) + k.e + 2.6) / 18.5));
  const ax = 27 * s, az = 18.5 * s, junk = junkBoat(); junk.scale.setScalar(1.15); mergeStatic(junk, []); g.parent.add(junk);
  ambient.push((t) => { const a = t * 0.03, ca = Math.cos(a), sa = Math.sin(a); junk.position.set(wx + ca * ax, Math.sin(t * 1.1) * 0.05, wz + sa * az); junk.rotation.y = Math.atan2(-ca * az, -sa * ax); });
  // kayak đi vòng trong lạch phía nam: nằm ngoài mọi đảo và bên trong vòng chạy của thuyền buồm
  let south = 0; for (const k of list) south = Math.max(south, k.z + k.e);
  const kz = south + 2.0, krz = 0.9, inside = (x, z) => (x / ax) ** 2 + ((Math.abs(z) + 1.6) / az) ** 2 < 1;
  let krx = 11; while (krx > 4 && ![...Array(13).keys()].every((i) => inside(Math.cos(i * 0.5) * (krx + 1.2), kz + krz + Math.sin(i * 0.5) * krz))) krx -= 0.5;
  const ks = [['#E8B931', 0], ['#D9573F', 2.1], ['#E07B39', 4.2]].map(([c, ph]) => { const k = kayak(c); mergeStatic(k, []); g.add(k); return { k, ph }; });
  ambient.push((t) => { for (const q of ks) { const a = t * 0.06 + q.ph, ca = Math.cos(a), sa = Math.sin(a); q.k.position.set(ca * krx, Math.sin(t * 1.7 + q.ph) * 0.02, kz + krz + sa * krz); q.k.rotation.y = Math.atan2(-ca * krz, -sa * krx); } });
};

// ---- làng chài (tham chiếu Cửa Vạn, Vung Viêng): nhà bè dưới chân vách đá, cầu ván nối các nhà, lồng bè nuôi cá,
// thuyền thúng và thuyền gỗ chèo tay. Nhà đứng yên nên được gộp còn vài lần vẽ; chỉ thuyền chuyển động.
const VILLAGE = [
  // x, z, hướng, rộng, sâu, màu vách, màu mái tôn, cánh chớp, tuỳ chọn
  [-12.6, -6.4, 0.1, 2.6, 2.0, '#A3C6D4', '#5F86A6', '#F0ECE2', { rail: true, props: [['plant', -1.2, 1.4], ['tank', 1.25, -0.5]] }],
  [-8.6, -7.1, -0.07, 2.9, 2.2, '#E6DAB9', '#9C6A4F', '#4F7EA3', { awning: true, people: [[-0.9, 1.5, 0.4, '#C65B4A']] }],
  [-4.5, -6.5, 0.05, 2.4, 2.0, '#B2CFAB', '#6E9590', '#F0ECE2', { props: [['crate', 1.0, 1.4], ['plant', -1.1, 1.5]] }],
  [-0.4, -7.3, -0.13, 3.0, 2.3, '#98B9C0', '#56789A', '#F0ECE2', { rail: true, props: [['tank', -1.45, -0.6], ['net', 0.6, 1.6]] }],
  [3.8, -6.6, 0.09, 2.5, 2.0, '#DDB8A8', '#8E989D', '#5F8F6B', { awning: true, props: [['plant', 1.1, 1.5]], people: [[0.6, 1.6, -0.3]] }],
  [7.7, -7.4, -0.04, 2.7, 2.1, '#CDB590', '#5F86A6', '#4F7EA3', { props: [['line', -0.1, 1.7]] }],
  [-11.0, 1.6, -0.06, 2.5, 2.0, '#B2CFAB', '#9C6A4F', '#F0ECE2', { rail: true, props: [['net', 0.7, 1.5]] }],
  [-6.6, 2.4, 0.1, 2.8, 2.1, '#A3C6D4', '#6E9590', '#F0ECE2', { awning: true, props: [['tank', 1.3, -0.4]], people: [[0.2, 1.4, 0.2, '#2F5D8C']] }],
  [-2.2, 1.4, -0.12, 2.4, 1.9, '#E6DAB9', '#56789A', '#4F7EA3', { door: 0.45, wins: [-0.55], props: [['crate', -1.0, 1.4]] }],
  [2.4, 2.2, 0.07, 2.9, 2.2, '#98B9C0', '#9C6A4F', '#F0ECE2', { rail: true, props: [['line', -0.3, 1.75]] }],
];
B.fishingVillage = (g, wx, wz) => {
  // vách đá vôi phía sau làng (kiểu Hạ Long)
  const back = [[-11.5, -17, 'hive', 3.4, 8.0, 1.45, 0.15, 0.04], [-3, -18.5, 'dome', 4.2, 6.6, 1.5, -0.1, 0], [6, -17.5, 'hive', 3.6, 9.2, 1.4, 0.2, -0.05], [14, -15.5, 'dome', 2.8, 5.6, 1.4, 0.5, 0]]
    .map(([x, z, t, r, h, st, rot, lean], i) => isletParts({ x: x + wx, z: z + wz, t, r, h, st, rot, lean, seed: 913 + i * 71 }));
  g.add(karstMesh(back, 'high', wx, wz));
  for (const [x, z, ry, w, d, wall, roof, shutter, o] of VILLAGE) floatHouse(g, x, z, ry, { w, d, wall, roof, shutter, ...o });
  // cầu ván chính giữa hai dãy nhà, nhánh rẽ vào từng nhà và ra lồng cá
  const walkZ = (x) => -2.6 + Math.sin(x * 0.35) * 0.25;
  boardwalk(g, [-14.6, -11, -7.5, -4, -0.5, 3, 6.5, 9].map((x) => [x, walkZ(x)]));
  for (const [x, z, , , d] of VILLAGE) { const zz = walkZ(x + 0.35), edge = z < 0 ? z + d / 2 + 1.05 : z - d / 2 - 0.25; boardwalk(g, [[x + 0.35, zz + (z < 0 ? -0.3 : 0.3)], [x + 0.35, edge]], 0.6); }
  boardwalk(g, [[8.5, walkZ(8.5) + 0.3], [8.5, -0.5]], 0.6);
  fishCages(g, 6.0, -0.4, 3, 2, 2.5);
  floatHouse(g, 15.0, 1.8, 0, { w: 1.6, d: 1.4, hw: 1.25, porch: 0.5, wall: '#CDB590', roof: '#8E989D', shutter: '#F0ECE2', door: -0.3, wins: [] });
  person(g, 8.5, 0.26, 2.1, 0.6, { shirt: '#4E6E3A' });
  // thuyền neo bên nhà và thuyền đang chèo
  for (const [x, z, ry] of [[-15.6, -4.8, 1.35], [4.9, 5.4, 0.15]]) { const b = sampan({ rower: false, cargo: true }); b.position.set(x, 0, z); b.rotation.y = ry; g.add(b); }
  for (const [x, z] of [[-6.6, -3.85], [-14.4, 4.2]]) { const b = basketBoat(false); b.position.set(x, 0, z); b.rotation.y = R() * 6; g.add(b); }
  const sp = sampan({ shirt: '#2F5D8C' }); mergeStatic(sp, []); g.add(sp);
  const drift = [[-9.2, 5.9, 0.4], [11.6, 6.2, 2.2]].map(([x, z, ph]) => { const b = basketBoat(true); mergeStatic(b, []); g.add(b); return { b, x, z, ph }; });
  ambient.push((t) => {
    const a = t * 0.045, ca = Math.cos(a), sa = Math.sin(a);
    sp.position.set(-2 + ca * 11.5, Math.sin(t * 1.3) * 0.03, 9.0 + sa * 1.6); sp.rotation.y = Math.atan2(-ca * 1.6, -sa * 11.5);
    for (const q of drift) { const u = t * 0.12 + q.ph; q.b.position.set(q.x + Math.cos(u) * 0.35, Math.sin(t * 1.4 + q.ph) * 0.03, q.z + Math.sin(u) * 0.35); q.b.rotation.y = u * 0.8; }
  });
};

// ---- đảo nghỉ dưỡng: bãi cát, hàng dừa, nhà gỗ trên mặt nước, cầu tàu
B.resortIsland = (g, wx, wz) => {
  const isl = islandGeo(11, 8.5, 4242, 1.9), land = new THREE.Mesh(isl.geo, ISLAND_MAT); g.add(shadow(land));
  islands.push({ x: wx, z: wz, r: 10 }); halo(wx, wz, 11 * 2.6 + 6, 8.5 * 2.6 + 6);
  for (let i = 0; i < 13; i++) { const a = i / 13 * 6.28 + 0.2, t = i % 3 ? 0.78 : 0.5, x = Math.cos(a) * 11 * t, z = Math.sin(a) * 8.5 * t; palm(wx + x, wz + z, between(0.85, 1.1), 'coco', isl.heightAt(x, z) - 0.05); }
  // nhà gỗ trên mặt nước nối bằng cầu ván
  const walk = [[9.5, -2], [13, -3.5], [16, -1.5], [17, 2], [15, 5.2]];
  for (let i = 0; i < walk.length - 1; i++) { const [ax, az] = walk[i], [bx, bz] = walk[i + 1]; box(g, 0.9, 0.16, Math.hypot(bx - ax, bz - az) + 0.6, '#A98A63', (ax + bx) / 2, 0.7, (az + bz) / 2, Math.atan2(bx - ax, bz - az)); }
  for (const [x, z] of walk.slice(1)) {
    const h = new THREE.Group(); h.position.set(x + 1.7, 0, z); g.add(h);
    for (const [a, b] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) cyl(h, 0.08, 1.6, '#7A5B37', a, -0.8, b, { seg: 5 });
    box(h, 2.4, 0.2, 2.4, '#A98A63', 0, 0.75, 0); box(h, 1.8, 1.3, 1.8, '#E8D9B5', 0, 0.95, 0); hipRoof(h, 2.8, 2.8, 1.3, '#C8A45A', 0, 2.25, 0, 0, 0.12, '#A9883F');
  }
  // ô dù, ghế nằm, quầy bar, cầu tàu và ca nô
  for (const [x, z, c] of [[-4, 7.0, '#E8453C'], [-1, 7.4, '#F2C14E'], [2.2, 7.2, '#2F6FD6'], [-7, 5.6, '#2E9E6A']]) { const y = isl.heightAt(x, z); umbrella(g, x, z, c, y); box(g, 0.6, 0.06, 1.2, '#F4F1EA', x + 0.7, y + 0.05, z + 0.2); }
  { const y = isl.heightAt(-2, -1.2) - 0.1; box(g, 2.6, 1.3, 1.8, '#E8D9B5', -2, y, -1.2); hipRoof(g, 3.4, 2.6, 1.2, '#C8A45A', -2, y + 1.3, -1.2, 0, 0.12, '#A9883F'); }
  box(g, 1.2, 0.2, 8, '#A98A63', -9.5, 0.55, 5.5, 0.5); for (let k = 0; k < 4; k++) cyl(g, 0.09, 1.6, '#7A5B37', -9.5 + Math.sin(0.5) * (k * 2.2 - 3), -1.0, 5.5 + Math.cos(0.5) * (k * 2.2 - 3), { seg: 5 });
  const sb = boat('#FFFFFF', false); sb.position.set(-11.5, 0, 9.5); sb.rotation.y = 0.5 + Math.PI / 2; sb.scale.setScalar(0.9); g.add(sb);
  person(g, -0.2, isl.heightAt(-0.2, 6.2), 6.2, 2.8, { hat: false, shirt: '#F28D8D' }); person(g, 0.6, isl.heightAt(0.6, 6.6), 6.6, 3.5, { hat: false });
};

// ---- biển: thêm các đảo đá và đảo xanh rải rác ra xa (chỉ để làm cảnh, không bấm được)
// ---- rừng thưa trên sườn núi thấp sau lưng các làng
// ============================================================ rừng, trang trại, hồ, đồi ngắm cảnh (chân núi và núi)
// Dùng chuỗi ngẫu nhiên riêng (RF) để cây cối, nhà cửa đã có trong thành phố không bị xê dịch.
const RF = rng(4242);
function forestDens(x, z) { return smooth(0.38, 0.6, fbm(x * 0.017 + 31, z * 0.017 + 7)); }
const fr = (a, b) => a + (b - a) * RF(), fpick = (a) => a[Math.floor(RF() * a.length)];
const icoAt = (r, x, y, z) => { const g = new THREE.IcosahedronGeometry(r, 0); g.translate(x, y, z); return g; };
const coneAt = (r, h, y) => { const g = new THREE.ConeGeometry(r, h, 7); g.translate(0, y + h / 2, 0); return g; };
// tán lá rộng nhiều khối (trông thật hơn một khối tròn), tùng hai tầng; cây xa: nón và khối tròn rẻ, không thân, không bóng
const CLUSTER = mergeGeometries([icoAt(0.95, 0, 0, 0), icoAt(0.72, 0.62, -0.22, 0.18), icoAt(0.66, -0.52, -0.14, -0.3), icoAt(0.58, 0.05, 0.42, -0.42)]);
const TALL_PINE = mergeGeometries([coneAt(1, 1, 0), coneAt(0.72, 0.8, 0.55)]);
const FAR_PINE = new THREE.ConeGeometry(1, 1, 6); FAR_PINE.translate(0, 0.5, 0);
const FTRUNK = new THREE.CylinderGeometry(0.12, 0.17, 1, 5, 1, true); FTRUNK.translate(0, 0.5, 0);   // thân cây rừng: ống 5 cạnh không nắp (phần lớn bị tán che)
const FAR_ROUND = new THREE.IcosahedronGeometry(1, 0);
const FAR_MAT = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.92, flatShading: true });
const REED = new THREE.ConeGeometry(0.07, 1.3, 4); REED.translate(0, 0.65, 0);
const BROAD = ['#3E7A39', '#4A8840', '#5A9B48', '#37703A', '#518E46', '#66A24E'], NEEDLE = ['#2E6437', '#3A7040', '#2A5A34', '#44703F', '#336B3B'];

// rừng: rải cây theo độ cao, độ dốc và một mặt nạ mật độ (cây mọc thành từng đám), như ForestGenerator của three.js nhưng dùng inst() sẵn có
async function wildForest(gridH) {
  const nearItems = [], farItems = [];
  const cells = []; for (let gz = -1150; gz < 60; gz += 6) for (let gx = -1150; gx < 1150; gx += 6) if (Math.hypot(gx - 10, gz + 40) >= 380) cells.push([gx, gz, 2.6]);
  for (let gz = -430; gz < 60; gz += 5) for (let gx = -390; gx < 400; gx += 5) if (Math.hypot(gx - 10, gz + 40) < 380) cells.push([gx, gz, 2.2]);
  for (const [gx, gz, jit] of cells) {
    if (tired()) await rest();
    if (gz > -70 && Math.abs(gx) < 150) continue;   // thành phố và đồng bằng: cây đã trồng riêng
    const x = gx + fr(-jit, jit), z = gz + fr(-jit, jit), mk = mountainK(x, z); if (mk < 0.05) continue;
    const dens = forestDens(x, z); if (RF() > dens * 0.9) continue;
    if (z > shoreZ(x) - 8) continue;
    const h = gridH(x, z), rel = h - plainH(x, z); if (rel < 1.2) continue;
    if (RF() > smooth(1.2, 7, rel) * (1 - smooth(100, 160, rel))) continue;   // không mọc trên đỉnh cao
    const sl = Math.max(Math.abs(gridH(x + 1.5, z) - gridH(x - 1.5, z)), Math.abs(gridH(x, z + 1.5) - gridH(x, z - 1.5))) / 3; if (sl > 1.05) continue;
    if (riverDist(x, z, 14) < 9 || Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) < 1.4 || Math.hypot(x - VIEW.x, z - VIEW.z) < 12) continue;
    if (Math.abs(x - FARM.x) < 42 && Math.abs(z - FARM.z) < 30) continue;
    if (fieldMask(x, z, h) > 0.25) continue;
    const pine = RF() < 0.25 + smooth(12, 70, rel) * 0.65, s = fr(0.95, 1.55) * (1 + smooth(400, 900, Math.hypot(x, z)) * 0.8);
    if (Math.hypot(x - 10, z + 40) < 380) {   // gần: cây có thân, đổ bóng, đung đưa theo gió
      const o = occIdx(x, z); if (o >= 0 && OCC.a[o]) continue;
      nearItems.push([pine, RF() < (pine ? 0.5 : 0.55), x, h - 0.15, z, s, fr(0, 6), fpick(pine ? NEEDLE : BROAD)]); if (o >= 0) mark(x, z);
    } else farItems.push([pine, x, h - 0.3, z, s, fr(0, 6), fpick(pine ? NEEDLE : BROAD)]);   // xa: cây rẻ, không bóng (thêm sau, theo thứ tự xáo trộn)
  }
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(RF() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const keep = (key, kept) => { if (!FOREST_LOW.has(key)) FOREST_LOW.set(key, 0); if (kept) FOREST_LOW.set(key, FOREST_LOW.get(key) + 1); };
  shuffle(nearItems).forEach(([pine, alt, x, y, z, s, ry, col], i) => {   // gần: cây có thân, đổ bóng, đung đưa; mức Thấp giữ 60%, không đổ bóng
    const kept = i < nearItems.length * 0.6;
    inst('ftrunk', FTRUNK, mat('#8A6440'), x, y, z, 0, s, s * (pine ? 0.7 : 1.1), s); keep('ftrunk', kept);
    if (pine && alt) { inst('fpine', PINE, WHITE, x, y + s * 0.5, z, ry, s * 0.95, s * 2.6, s * 0.95, col); keep('fpine', kept); }
    else if (pine) { inst('ftallpine', TALL_PINE, WHITE, x, y + s * 0.45, z, ry, s * 1.05, s * 2.7, s * 1.05, col); keep('ftallpine', kept); }
    else if (alt) { inst('fcluster', CLUSTER, WHITE, x, y + s * 1.6, z, ry, s, s * 0.85, s, col); keep('fcluster', kept); }
    else { inst('fcrown', CROWN, WHITE, x, y + s * 1.55, z, ry, s * 0.95, s * 0.85, s * 0.95, col); keep('fcrown', kept); }
  });
  shuffle(farItems).forEach(([pine, x, y, z, s, ry, col], i) => {   // xa: cây rẻ, không bóng; mức Thấp giữ 50%
    const kept = i < farItems.length * 0.5;
    if (pine) { inst('farpine', FAR_PINE, FAR_MAT, x, y, z, ry, s * 1.1, s * 3.2, s * 1.1, col, false); keep('farpine', kept); }
    else { inst('farround', FAR_ROUND, FAR_MAT, x, y + s * 1.3, z, ry, s * 1.2, s * 1.1, s * 1.2, col, false); keep('farround', kept); }
  });
  return { near: nearItems.length, far: farItems.length };
}

// ---- động vật: mỗi loài một khối gộp sẵn (màu ghi vào đỉnh), vẽ chung một lần bằng InstancedMesh; đi lại bằng cách đổi ma trận từng con
const ANIMAL_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, flatShading: true });
function animalGeo(parts) {
  const geos = parts.map(([w, h, d, x, y, z, color, shape, rx]) => {
    let g = shape === 'ball' ? new THREE.IcosahedronGeometry(0.5, 1) : new THREE.BoxGeometry(1, 1, 1);
    if (g.index) g = g.toNonIndexed(); g.scale(w, h, d); if (rx) g.rotateX(rx); g.translate(x, y, z);
    const c = new THREE.Color(color), n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv'); return g;
  });
  const m = mergeGeometries(geos); m.computeVertexNormals(); return m;
}
const legs4 = (w, h, dx, dz, c) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => [w, h, w, sx * dx, h / 2, sz * dz, c]);
const SPECIES = {
  // bò sữa (trắng đốm đen), bò vàng, trâu, ngựa, cừu, dê, lợn, gà, vịt; mặt quay về phía +z
  dairy: [...legs4(0.2, 0.8, 0.32, 0.66, '#F3F0E9'), [1, 0.85, 1.9, 0, 1.2, 0, '#F3F0E9'], [1.04, 0.5, 0.6, 0, 1.25, 0.35, '#2C2A29'], [1.04, 0.42, 0.45, 0, 1.3, -0.55, '#2C2A29'],
    [0.5, 0.5, 0.62, 0, 1.45, 1.15, '#F3F0E9'], [0.44, 0.28, 0.2, 0, 1.3, 1.5, '#E7B5A8'], [0.75, 0.1, 0.14, 0, 1.62, 1.05, '#2C2A29'], [0.5, 0.07, 0.07, 0, 1.74, 1.1, '#E6DDC8'],
    [0.34, 0.2, 0.38, 0, 0.72, -0.35, '#E8A8A0'], [0.07, 0.7, 0.07, 0, 1.0, -0.98, '#2C2A29']],
  cow: [...legs4(0.2, 0.8, 0.32, 0.66, '#A8692F'), [1, 0.85, 1.9, 0, 1.2, 0, '#C2803F'], [0.5, 0.5, 0.62, 0, 1.45, 1.15, '#C2803F'], [0.44, 0.28, 0.2, 0, 1.3, 1.5, '#3B2A20'],
    [0.75, 0.1, 0.14, 0, 1.62, 1.05, '#A8692F'], [0.5, 0.07, 0.07, 0, 1.74, 1.1, '#E6DDC8'], [0.07, 0.7, 0.07, 0, 1.0, -0.98, '#3B2A20']],
  buffalo: [...legs4(0.24, 0.78, 0.34, 0.68, '#36332F'), [1.1, 0.95, 2, 0, 1.24, 0, '#3D3A39'], [0.55, 0.5, 0.75, 0, 1.35, 1.2, '#45403E'],
    [1.45, 0.12, 0.14, 0, 1.62, 1.05, '#D9CEB6'], [0.12, 0.35, 0.12, -0.72, 1.62, 1.0, '#D9CEB6'], [0.12, 0.35, 0.12, 0.72, 1.62, 1.0, '#D9CEB6'], [0.07, 0.6, 0.07, 0, 1.05, -1.02, '#36332F']],
  horse: [...legs4(0.18, 1.05, 0.26, 0.62, '#6E4426'), [0.72, 0.8, 1.75, 0, 1.45, 0, '#7C4C2A'], [0.36, 0.9, 0.5, 0, 2.0, 0.85, '#7C4C2A', 'box', -0.5],
    [0.32, 0.38, 0.75, 0, 2.4, 1.25, '#7C4C2A'], [0.12, 0.7, 0.5, 0, 2.15, 0.75, '#3A2A1E', 'box', -0.5], [0.12, 0.8, 0.12, 0, 1.3, -0.95, '#3A2A1E']],
  sheep: [...legs4(0.12, 0.45, 0.22, 0.36, '#2E2A28'), [0.95, 0.8, 1.15, 0, 0.85, 0, '#F4F1EA', 'ball'], [0.3, 0.34, 0.4, 0, 1.0, 0.66, '#2E2A28'], [0.6, 0.08, 0.12, 0, 1.08, 0.6, '#2E2A28']],
  goat: [...legs4(0.1, 0.55, 0.16, 0.34, '#D9D0C0'), [0.42, 0.45, 0.9, 0, 0.75, 0, '#ECE6DA'], [0.24, 0.3, 0.4, 0, 1.05, 0.55, '#ECE6DA'],
    [0.05, 0.28, 0.05, -0.07, 1.3, 0.48, '#B9AE98'], [0.05, 0.28, 0.05, 0.07, 1.3, 0.48, '#B9AE98'], [0.06, 0.14, 0.06, 0, 0.86, 0.72, '#F4F0E6'], [0.06, 0.18, 0.06, 0, 0.98, -0.46, '#ECE6DA']],
  pig: [...legs4(0.14, 0.32, 0.22, 0.38, '#E8A6A0'), [0.7, 0.62, 1.15, 0, 0.6, 0, '#F0B7B0'], [0.5, 0.46, 0.4, 0, 0.68, 0.72, '#F0B7B0'], [0.24, 0.18, 0.14, 0, 0.62, 0.97, '#E39B95'], [0.5, 0.08, 0.18, 0, 0.94, 0.66, '#E8A6A0']],
  chicken: [[0.04, 0.18, 0.04, -0.05, 0.09, 0, '#E3A33A'], [0.04, 0.18, 0.04, 0.05, 0.09, 0, '#E3A33A'], [0.28, 0.28, 0.36, 0, 0.32, 0, '#F6F2E8'], [0.16, 0.22, 0.12, 0, 0.42, -0.2, '#F6F2E8'],
    [0.15, 0.18, 0.15, 0, 0.52, 0.17, '#F6F2E8'], [0.04, 0.08, 0.12, 0, 0.64, 0.17, '#D8322B'], [0.06, 0.05, 0.08, 0, 0.5, 0.28, '#E3A33A']],
  duck: [[0.34, 0.24, 0.52, 0, 0.12, 0, '#F7F4EC'], [0.18, 0.32, 0.18, 0, 0.32, 0.22, '#F7F4EC'], [0.1, 0.06, 0.14, 0, 0.4, 0.36, '#F0A030']],
};
// đàn: loài, số con, vùng đi lại [x0, x1, z0, z1]; tốc độ đi, thời gian đứng gặm cỏ, có đổ bóng không; tint: màu pha cho từng con (gà, dê nâu trắng xen kẽ)
const HERDS = [
  { kind: 'dairy', n: 5, area: [96, 118, -186, -165], speed: 0.45, rest: [4, 10] },
  { kind: 'cow', n: 4, area: [96, 118, -186, -165], speed: 0.45, rest: [4, 10] },
  { kind: 'horse', n: 3, area: [98, 117, -184, -168], speed: 0.7, rest: [3, 7] },
  { kind: 'buffalo', n: 3, area: [84, 97, -214, -205], speed: 0.35, rest: [6, 12] },
  { kind: 'sheep', n: 7, area: [128, 150, -183, -165], speed: 0.4, rest: [3, 8] },
  { kind: 'goat', n: 5, area: [128, 150, -183, -165], speed: 0.55, rest: [2, 6], tint: ['#FFFFFF', '#9C7A5E'] },
  { kind: 'pig', n: 5, area: [129, 139, -207, -199], speed: 0.3, rest: [5, 12] },
  { kind: 'chicken', n: 14, area: [112, 132, -190, -185], speed: 1.1, rest: [0.6, 2.2], tint: ['#FFFFFF', '#C98A4E'], small: true },
  { kind: 'duck', n: 6, pond: true, small: true },
];
function farmAnimals(scene) {
  const herds = HERDS.map((hd, hi) => {
    const im = new THREE.InstancedMesh(animalGeo(SPECIES[hd.kind]), ANIMAL_MAT, hd.n); im.castShadow = !hd.small; im.receiveShadow = true; im.userData.noAO = !!hd.small; scene.add(im);
    const r = rng(900 + hi), [x0, x1, z0, z1] = hd.area || [0, 0, 0, 0];
    const pick = () => [x0 + (x1 - x0) * r(), z0 + (z1 - z0) * r()];
    const herd = Array.from({ length: hd.n }, (_, i) => { const [x, z] = hd.pond ? [POND.x, POND.z] : pick(); return { x, z, tx: x, tz: z, yaw: r() * 6.28, rest: r() * 4, ph: r() * 6.28, dir: r() < 0.5 ? -1 : 1 }; });
    if (hd.tint) herd.forEach((a, i) => im.setColorAt(i, new THREE.Color(hd.tint[i % hd.tint.length])));
    return { hd, im, herd, pick };
  });
  // mỗi khung: con nào đang đứng thì gặm cỏ (cúi người nhẹ), hết giờ thì chọn chỗ mới trong vùng và đi tới; vịt bơi vòng trên ao
  const step = (t, dt) => {
    for (const { hd, im, herd, pick } of herds) {
      herd.forEach((a, i) => {
        let pitch = 0, y;
        if (hd.pond) {
          const ang = a.ph + t * 0.12 * a.dir, k = 0.55 + 0.15 * Math.sin(a.ph * 3);
          a.x = POND.x + Math.cos(ang) * POND.rx * k; a.z = POND.z + Math.sin(ang) * POND.rz * k; a.yaw = Math.atan2(-Math.sin(ang) * a.dir * POND.rx, Math.cos(ang) * a.dir * POND.rz);
          y = POND.y - 0.04 + Math.sin(t * 1.7 + a.ph) * 0.02;
        } else {
          const dx = a.tx - a.x, dz = a.tz - a.z, d = Math.hypot(dx, dz);
          if (a.rest > 0) { a.rest -= dt; pitch = (hd.small ? 0.5 : 0.16) * (0.6 + 0.4 * Math.sin(t * (hd.small ? 9 : 1.3) + a.ph)); if (a.rest <= 0) [a.tx, a.tz] = pick(); }
          else if (d < 0.3) a.rest = hd.rest[0] + (hd.rest[1] - hd.rest[0]) * ((Math.sin(a.ph * 7 + t) + 1) / 2);
          else {
            const want = Math.atan2(dx, dz); let dy = want - a.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); a.yaw += Math.max(-dt * 1.5, Math.min(dt * 1.5, dy));
            if (Math.abs(dy) < 0.8) { const st = Math.min(d, hd.speed * dt); a.x += Math.sin(a.yaw) * st; a.z += Math.cos(a.yaw) * st; }
          }
          y = H(a.x, a.z) - 0.02;
        }
        _m.compose(_v.set(a.x, y, a.z), _q.setFromEuler(_e.set(pitch, a.yaw, 0)), _s.set(1, 1, 1)); im.setMatrixAt(i, _m);
      });
      im.instanceMatrix.needsUpdate = true;
    }
  };
  step(0, 0); ambient.push(step);
}

// ---- cảnh chân núi: trang trại, đồi ngắm cảnh, cầu gỗ và lau sậy ở hồ, rào và động vật
function buildCountryside(scene, cityStatic) {
  // trang trại: chuồng đỏ, tháp chứa thóc, nhà, đống rơm, cuộn rơm, máng ăn (gộp chung với khối đứng yên của thành phố)
  const fy = H(FARM.x, FARM.z - 4), g = new THREE.Group(); g.position.set(FARM.x, fy, FARM.z - 4); scene.add(g);
  box(g, 10, 5.2, 7, '#A8432F', 0, 0, -2); hipRoof(g, 10.8, 7.8, 3, '#5B3A2E', 0, 5.2, -2);
  box(g, 3.6, 3.6, 0.15, '#F1EDE4', 0, 0, 1.55); box(g, 3, 3.2, 0.2, '#6A2C22', 0, 0, 1.6); box(g, 1.4, 1.2, 0.2, '#F1EDE4', 0, 3.7, 1.56);
  cyl(g, 1.7, 9, '#CFC8BB', 7.6, 0, -3); cone(g, 1.85, 1.7, '#8E9AA3', 7.6, 9, -3);
  box(g, 6, 3.3, 5, '#EFE4CF', -11, 0, -1); hipRoof(g, 6.8, 5.8, 2.2, '#B65A3C', -11, 3.3, -1); box(g, 1.1, 2.1, 0.15, '#6B4A32', -11, 0, 1.55);
  for (const sx of [-13, -9]) box(g, 1, 1, 0.15, '#9CC6E0', sx, 1.4, 1.55);
  for (const [hx, hz] of [[-4, 5], [-6, 6.5], [9, 3]]) cone(g, 1.4, 2.3, '#D8B35A', hx, 0, hz, 9);
  for (const [hx, hz] of [[5, 5.5], [6.6, 6.2]]) { const b = cyl(g, 0.75, 1.3, '#D9B55C', hx, 0.75, hz); b.rotation.z = Math.PI / 2; b.position.y = 0.75; }
  box(g, 3, 0.55, 0.8, '#7B5A3C', -14, 0, 8); box(g, 3, 0.55, 0.8, '#7B5A3C', 20, 0, -6);
  mergeStatic(g, [], cityStatic);
  // rào gỗ quanh các bãi chăn thả (cột theo mặt đất, hai thanh ngang)
  const fence = (x0, x1, z0, z1, gate) => {
    const pts = [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]];
    for (let e = 0; e < 4; e++) {
      const [ax, az] = pts[e], [bx, bz] = pts[e + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 2.4)), ry = Math.atan2(bx - ax, bz - az);
      for (let i = 0; i <= n; i++) {
        const u = i / n, x = ax + (bx - ax) * u, z = az + (bz - az) * u; if (gate && e === gate[0] && Math.abs(u - gate[1]) < 0.06) continue;
        inst('fpost', BOX, mat('#8B6B4A'), x, H(x, z) + 0.55, z, ry, 0.16, 1.1, 0.16);
        if (i < n && !(gate && e === gate[0] && Math.abs((i + 0.5) / n - gate[1]) < 0.08)) {
          const mx = ax + (bx - ax) * (i + 0.5) / n, mz = az + (bz - az) * (i + 0.5) / n, my = (H(x, z) + H(ax + (bx - ax) * (i + 1) / n, az + (bz - az) * (i + 1) / n)) / 2;
          for (const ry0 of [0.45, 0.9]) inst('frail', BOX, mat('#9C7A55'), mx, my + ry0, mz, ry, 0.07, 0.09, L / n);
        }
      }
    }
  };
  fence(95, 119, -187, -164, [2, 0.5]); fence(127, 151, -184, -164, [0, 0.5]); fence(128, 140, -208, -198, [0, 0.5]);
  farmAnimals(scene);
  // đồi ngắm cảnh: chòi gỗ, ghế, cây cổ thụ, nhìn ra hồ và thung lũng
  const vy = H(VIEW.x, VIEW.z), v = new THREE.Group(); v.position.set(VIEW.x, vy - 0.1, VIEW.z); v.rotation.y = 0.6; scene.add(v);
  box(v, 4.2, 0.3, 4.2, '#8A6A4C', 0, 0, 0);
  for (const [px, pz] of [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]]) box(v, 0.24, 2.6, 0.24, '#6B4A32', px, 0.3, pz);
  hipRoof(v, 5, 5, 1.7, '#8E4B32', 0, 2.9, 0); box(v, 2.4, 0.12, 0.55, '#7B5A3C', 0, 0.75, 3.4);
  for (const lx of [-1, 1]) box(v, 0.12, 0.75, 0.45, '#5F4430', lx, 0, 3.4);
  mergeStatic(v, [], cityStatic);
  { const tx = VIEW.x + 5, tz = VIEW.z - 3, ty = H(tx, tz) - 0.1, s = 2.3; inst('trunk', TRUNK, mat('#8A6440'), tx, ty, tz, 0, s, s * 1.2, s); inst('cluster', CLUSTER, WHITE, tx, ty + s * 1.75, tz, 0.4, s, s * 0.9, s, '#4C8A42'); }
  // hồ: cầu gỗ nhỏ, thuyền chèo, lau sậy quanh bờ
  const j = new THREE.Group(); j.position.set(LAKE.x - 6, LAKE.y, LAKE.z + LAKE.rz * 0.92); j.rotation.y = 0.1; scene.add(j);
  box(j, 1.8, 0.22, 9, '#8A6A4C', 0, 0.25, -3.5); for (const [px, pz] of [[-0.8, -7.6], [0.8, -7.6], [-0.8, -3.5], [0.8, -3.5]]) box(j, 0.2, 1.2, 0.2, '#5F4430', px, -0.8, pz);
  box(j, 1.1, 0.4, 3, '#9C5B34', 2.2, 0.02, -6.5, 0.4); mergeStatic(j, [], cityStatic);
  for (let k = 0; k < 160; k++) {
    const a = fr(0, 6.283), e = fr(0.96, 1.16), x = LAKE.x + Math.cos(a) * LAKE.rx * e, z = LAKE.z + Math.sin(a) * LAKE.rz * e;
    if (fbm(x * 0.2, z * 0.2) < 0.42 || Math.abs(x - (LAKE.x - 6)) < 3 && z > LAKE.z) continue;
    inst('reed', REED, mat('#6E8F3E'), x, LAKE.y - 0.2, z, fr(0, 6), fr(0.8, 1.3), fr(0.8, 1.4), fr(0.8, 1.3), null, false);
  }
}
async function seaDecor(scene) {
  const avoid = LOTS.filter((l) => SEA_LOTS.has(l.build)).map((l) => { const [x, z] = lotPos(l); return { x, z, r: Math.max(l.fp[0], l.fp[1]) / 2 + 4 }; });
  scene.add(karstField(40, 210, 260, 80, 34, 1.6, 5.2, 3301, avoid).mesh);
  if (tired()) await rest();
  scene.add(karstField(-200, 96, 40, 22, 9, 1.4, 4.2, 3302, avoid).mesh);
  if (tired()) await rest();
  scene.add(karstField(240, 100, 50, 26, 10, 1.4, 4.6, 3303, avoid).mesh);
  for (const [x, z, rx, rz, sd] of [[-150, 165, 16, 11, 51], [170, 175, 20, 13, 52], [10, 300, 26, 16, 53]]) {
    if (tired()) await rest();
    const isl = islandGeo(rx, rz, sd, 3.2 + rx * 0.08), m = new THREE.Mesh(isl.geo, ISLAND_MAT); m.position.set(x, 0, z); scene.add(shadow(m));
    for (let i = 0; i < Math.round(rx * 0.9); i++) { const a = R() * 6.28, d = 0.2 + Math.sqrt(R()) * 0.55, lx = Math.cos(a) * rx * d, lz = Math.sin(a) * rz * d; palm(x + lx, z + lz, between(0.9, 1.2), 'coco', isl.heightAt(lx, lz) - 0.05); }
    islands.push({ x, z, r: (rx + rz) / 2 }); halo(x, z, rx * 2.6 + 6, rz * 2.6 + 6);
  }
}

// ---- gộp các khối đứng yên của một công trình theo vật liệu để giảm số lần vẽ (chạy mượt hơn khi thu nhỏ)
// Khối nào bị hoạt ảnh di chuyển thì tự phát hiện bằng cách chạy thử hoạt ảnh ở vài thời điểm, rồi giữ nguyên khối đó.
// Có defer: chưa gộp ngay mà ghi các khối đứng yên vào defer, để mergeCity gộp chung cho cả thành phố.
function mergeStatic(g, fns, defer = null) {
  g.updateMatrixWorld(true);
  const all = []; g.traverse((o) => all.push(o));
  // moving: khối đổi vị trí trong thế giới khi chạy thử hoạt ảnh; self: khối tự đổi vị trí so với nhóm cha (gốc chuyển động)
  const snap = new Map(all.map((o) => [o, o.matrixWorld.clone()])), local = new Map(all.map((o) => [o, o.matrix.clone()])), moving = new Set(), self = new Set();
  if (fns.length) {
    const saved = { yaw: WIND.yaw, wind: SWAY.wind.value };
    for (const [tt, yaw, wind] of [[1.37, 0.9, 0.7], [6.11, -1.3, 0.2], [13.9, 2.2, 1.0]]) {
      WIND.yaw = yaw; SWAY.wind.value = wind; for (const f of fns) f(tt, 0.37); g.updateMatrixWorld(true);
      for (const o of all) { const a = snap.get(o).elements, b2 = o.matrixWorld.elements; for (let i = 0; i < 16; i++) if (Math.abs(a[i] - b2[i]) > 1e-5) { moving.add(o); break; } }
      for (const o of all) { const a = local.get(o).elements, b2 = o.matrix.elements; for (let i = 0; i < 16; i++) if (Math.abs(a[i] - b2[i]) > 1e-5) { self.add(o); break; } }
    }
    WIND.yaw = saved.yaw; SWAY.wind.value = saved.wind;
    for (const f of fns) f(0, 0); g.updateMatrixWorld(true);
  }
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert(), groups = new Map(), glowing = new Set([...night.windows, ...night.lamps, ...night.glow]);
  // vật liệu trơn (không ảnh, không sáng đèn ban đêm): gộp chung, màu ghi vào từng đỉnh, nên nhiều màu vẫn chỉ một lần vẽ
  const keyOf = (o) => { const m = o.material, geo = o.geometry, plain = m.isMeshStandardMaterial && !m.map && !m.emissiveMap && !m.normalMap && !m.roughnessMap && !glowing.has(m) && m.emissive.getHex() === 0;
    return plain ? ['B', m.roughness.toFixed(2), m.metalness.toFixed(2), m.flatShading, m.side, o.castShadow, o.receiveShadow].join('|')
      : ['M', m.uuid, o.castShadow, o.receiveShadow, !!geo.index, Object.keys(geo.attributes).sort().join(',')].join('|'); };
  const list = all.flatMap((o) => o.isMesh && !o.isInstancedMesh && !moving.has(o) && Array.isArray(o.material) && !o.userData.noMerge && o.visible ? splitByMaterial(o) : [o]);
  for (const o of list) {
    if (!o.isMesh || o.isInstancedMesh || moving.has(o) || Array.isArray(o.material) || o.material.transparent || o.userData.noMerge || !o.visible) continue;
    let anc = o.parent, skip = false; while (anc && anc !== g) { if (moving.has(anc)) { skip = true; break; } anc = anc.parent; } if (skip) continue;
    const key = keyOf(o); if (!groups.has(key)) groups.set(key, []); groups.get(key).push(o);
  }
  // khối con đứng yên so với gốc chuyển động gần nhất (ba cánh trên một tua bin, cabin trên vòng quay): gộp theo vật liệu ngay trong gốc đó,
  // nên vẫn chuyển động theo gốc như cũ; khối tự chuyển động, trong suốt, nhiều vật liệu thì để riêng
  const rel = new Map();
  for (const o of list) {
    if (!o.isMesh || o.isInstancedMesh || !moving.has(o) || self.has(o) || Array.isArray(o.material) || o.material.transparent || o.userData.noMerge || !o.visible) continue;
    let a = o.parent; while (a && a !== g && !self.has(a)) a = a.parent; if (!a || a === g) continue;
    const key = keyOf(o); if (!rel.has(a)) rel.set(a, new Map()); const gr = rel.get(a); if (!gr.has(key)) gr.set(key, []); gr.get(key).push(o);
  }
  for (const [a, gr] of rel) mergeGroups(gr, new THREE.Matrix4().copy(a.matrixWorld).invert(), a);
  if (defer) { for (const [key, list] of groups) for (const o of list) defer.push([key, o]); return; }
  mergeGroups(groups, inv, g);
}
// khối nhiều vật liệu (nhà có cửa sổ, biển tên): mỗi mặt là một lần vẽ riêng. Tách thành mỗi vật liệu một khối để gộp được.
function splitByMaterial(o) {
  const src = o.geometry, idx = src.index; if (!idx || !src.groups.length) return [o];
  const byMat = new Map();
  for (const gr of src.groups) { const m = o.material[gr.materialIndex]; if (!byMat.has(m)) byMat.set(m, []); const ids = byMat.get(m); for (let i = gr.start; i < gr.start + gr.count; i++) ids.push(idx.getX(i)); }
  const parts = [...byMat].map(([m, ids]) => {
    const ge = new THREE.BufferGeometry(); for (const k of Object.keys(src.attributes)) ge.setAttribute(k, src.attributes[k]); ge.setIndex(ids);
    const part = new THREE.Mesh(ge, m); part.position.copy(o.position); part.quaternion.copy(o.quaternion); part.scale.copy(o.scale);
    part.castShadow = o.castShadow; part.receiveShadow = o.receiveShadow; o.parent.add(part); part.updateMatrixWorld(true); return part;
  });
  o.parent.remove(o); return parts;
}
// ---- gộp tiếp các khối đứng yên của mọi công trình và cây cầu: cùng vật liệu thì cả thành phố chỉ một lần vẽ
// Chạy sau khi đã tính vùng bấm và điểm neo nhãn từ khung bao của từng công trình.
async function mergeCity(scene, list) {
  scene.updateMatrixWorld(true);
  const groups = new Map(); for (const [key, o] of list) { if (!groups.has(key)) groups.set(key, []); groups.get(key).push(o); }
  const inv = new THREE.Matrix4().copy(scene.matrixWorld).invert(); for (const one of groups) { if (tired()) await rest(); mergeGroups([one], inv, scene); }
}
function mergeGroups(groups, inv, g) {
  const m4 = new THREE.Matrix4(), col = new THREE.Color();
  for (const [key, list] of groups) {
    if (list.length < 2) continue;
    const baked = key[0] === 'B', geos = list.map((o) => {
      m4.multiplyMatrices(inv, o.matrixWorld);
      if (!baked) return o.geometry.clone().applyMatrix4(m4);
      const src = o.geometry, ge = src.index ? src.toNonIndexed() : src.clone();
      if (!ge.attributes.normal) ge.computeVertexNormals();
      const n = ge.attributes.position.count, c = new Float32Array(n * 3), vc = o.material.vertexColors && src.attributes.color ? ge.attributes.color : null; col.copy(o.material.color);
      for (let i = 0; i < n; i++) { c[i * 3] = col.r * (vc ? vc.getX(i) : 1); c[i * 3 + 1] = col.g * (vc ? vc.getY(i) : 1); c[i * 3 + 2] = col.b * (vc ? vc.getZ(i) : 1); }
      for (const k of Object.keys(ge.attributes)) if (k !== 'position' && k !== 'normal') ge.deleteAttribute(k);
      ge.setAttribute('color', new THREE.BufferAttribute(c, 3)); ge.morphAttributes = {}; ge.clearGroups();
      return ge.applyMatrix4(m4);
    });
    const merged = mergeGeometries(geos); if (!merged) continue;
    const m0 = list[0].material, mesh = new THREE.Mesh(merged, baked ? bakedMat(key, m0) : m0); mesh.castShadow = list[0].castShadow; mesh.receiveShadow = list[0].receiveShadow; g.add(mesh);
    for (const o of list) o.parent.remove(o);
  }
}
const BAKED = new Map();
function bakedMat(key, m) { if (!BAKED.has(key)) BAKED.set(key, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: m.roughness, metalness: m.metalness, flatShading: m.flatShading, side: m.side })); return BAKED.get(key); }

// ============================================================ DỰNG THẾ GIỚI
// lưới không đều: dày 1 đơn vị trong thành phố, giãn dần ra tới chân trời (đỡ nặng máy)
function axis(min, max, c0, c1, step, growth, maxStep) {
  const mid = []; for (let v = c0; v <= c1 + 1e-6; v += step) mid.push(v);
  const right = []; let s = step, v = c1; while (v < max) { s = Math.min(maxStep, s * growth); v = Math.min(max, v + s); right.push(v); }
  const left = []; s = step; v = c0; while (v > min) { s = Math.min(maxStep, s * growth); v = Math.max(min, v - s); left.push(v); }
  return left.reverse().concat(mid, right);
}
// bản đồ pháp tuyến cho mặt nước: tổng các sóng sin có tần số nguyên nên lặp liền mạch
function waterNormalTexture(size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), img = g.createImageData(size, size);
  const waves = [[3, 1, 0.5], [-2, 3, 1.3], [4, -3, 2.1], [5, 4, 0.7], [-6, 5, 2.9], [7, -2, 4.2], [9, 7, 1.1], [-11, 5, 3.3], [13, -9, 0.4], [-8, -12, 5.1], [15, 6, 2.2], [-17, 11, 0.9]];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size; let du = 0, dv = 0;
    for (const [kx, ky, ph] of waves) { const a = 1 / Math.hypot(kx, ky), c2 = Math.cos(2 * Math.PI * (kx * u + ky * v) + ph) * a * 2 * Math.PI; du += c2 * kx; dv += c2 * ky; }
    const n = new THREE.Vector3(-du * 0.035, -dv * 0.035, 1).normalize(), k = (y * size + x) * 4;
    img.data[k] = (n.x * 0.5 + 0.5) * 255; img.data[k + 1] = (n.y * 0.5 + 0.5) * 255; img.data[k + 2] = (n.z * 0.5 + 0.5) * 255; img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

// dựng thành phố mất vài giây trên máy yếu: đã chạy liền quá 40 ms thì nghỉ một nhịp cho trình duyệt vẽ màn chờ và nhận cú bấm, rồi dựng tiếp đúng thứ tự cũ
let restAt = 0;
const tired = () => performance.now() - restAt > 40, rest = () => new Promise((r) => setTimeout(() => { restAt = performance.now(); r(); }, 0));
export { rest };
export async function buildWorld(scene, progress = () => {}) {
  const step = (p, label) => { progress(p, label); return new Promise((r) => requestAnimationFrame(() => r())); };
  await step(0.06, 'Dựng địa hình');

  // ---- địa hình liền một khối tới chân trời
  const xs = axis(-2600, 2600, -170, 170, 1, 1.09, 55), zs = axis(-2600, 2200, -142, 66, 1, 1.09, 55), NX = xs.length, NZ = zs.length;
  const hs = new Float32Array(NX * NZ), pos = new Float32Array(NX * NZ * 3), col = new Float32Array(NX * NZ * 3), pad = new Float32Array(NX * NZ);
  for (let j = 0; j < NZ; j++) { if (tired()) await rest(); for (let i = 0; i < NX; i++) { const k = j * NX + i, h = H(xs[i], zs[j]); hs[k] = h; pos[k * 3] = xs[i]; pos[k * 3 + 1] = h; pos[k * 3 + 2] = zs[j]; } }
  const C = { sand: new THREE.Color('#E6D3A3'), wet: new THREE.Color('#B9A57A'), g1: new THREE.Color('#A9CE7C'), g2: new THREE.Color('#93C26B'), g3: new THREE.Color('#7DAE5C'),
    plain: new THREE.Color('#A4C978'), rock: new THREE.Color('#9A968C'), forest: new THREE.Color('#6F9B56'), forest2: new THREE.Color('#5A8848'), high: new THREE.Color('#8D9886'), haze: new THREE.Color('#93A6B9'),
    meadow: new THREE.Color('#9CC873'), meadow2: new THREE.Color('#B7D47F'), wood: new THREE.Color('#4F8245'), wood2: new THREE.Color('#5E9150'), alpine: new THREE.Color('#90A374'), cliff: new THREE.Color('#8A8479') }, c = new THREE.Color();
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    if (i === 0 && tired()) await rest();
    const k = j * NX + i, x = xs[i], z = zs[j], h = hs[k];
    const i0 = Math.max(0, i - 1), i1 = Math.min(NX - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(NZ - 1, j + 1);
    const sl = Math.max(Math.abs(hs[j * NX + i1] - hs[j * NX + i0]) / (xs[i1] - xs[i0]), Math.abs(hs[j1 * NX + i] - hs[j0 * NX + i]) / (zs[j1] - zs[j0]));
    const n = fbm(x * 0.12, z * 0.12), mk = mountainK(x, z);
    if (h < 0.95 && z > shoreZ(x) - 9) c.copy(h < 0 ? C.wet : C.sand).lerp(C.wet, Math.min(1, Math.max(0, -h / 2)));
    else if (mk > 0.04 && h > plainH(x, z) + 1.6) {   // núi: đồng cỏ loang ở chân, rừng đậm ở sườn, cỏ ô-liu trên cao, đá ở vách dốc; càng xa càng ngả lam
      const rel = h - plainH(x, z), wn = fbm(x * 0.05 + 11, z * 0.05 + 3);
      c.copy(C.meadow).lerp(C.meadow2, wn).lerp(n > 0.45 ? C.wood : C.wood2, smooth(7, 24, rel) * (0.6 + 0.4 * wn));
      c.lerp(C.wood, forestDens(x, z) * smooth(1.2, 7, rel) * (1 - smooth(100, 160, rel)) * 0.8);   // chỗ rừng dày thì nền đất sẫm, nhìn xa vẫn thấy cả khoảng rừng
      c.lerp(C.alpine, smooth(60, 120, rel)).lerp(C.cliff, Math.min(0.85, smooth(0.8, 1.4, sl) * (0.55 + 0.45 * wn) + smooth(130, 190, rel) * 0.45));
      c.lerp(C.haze, Math.min(0.65, (smooth(-260, -700, z) + smooth(330, 800, Math.abs(x))) * 0.65));
    }
    else if (h > 11 || sl > 1.1) c.copy(C.g3).lerp(C.rock, Math.min(1, Math.max(0, (h - 11) / 16) + (sl > 1.1 ? 0.45 : 0)));
    else c.copy(C.g1).lerp(C.g2, n).lerp(C.g3, Math.min(1, Math.max(0, (h - 4) / 6))).lerp(C.plain, plainK(x, z) * 0.6);
    col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
    pad[k] = fieldMask(x, z, h);
  }
  const idx = new Uint32Array((NX - 1) * (NZ - 1) * 6); let q = 0;
  for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = j * NX + i, b = a + 1, cc = a + NX, d = cc + 1; idx[q++] = a; idx[q++] = cc; idx[q++] = b; idx[q++] = b; idx[q++] = cc; idx[q++] = d; }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); tg.setAttribute('color', new THREE.BufferAttribute(col, 3)); tg.setAttribute('aField', new THREE.BufferAttribute(pad, 1)); tg.setIndex(new THREE.BufferAttribute(idx, 1)); tg.computeVertexNormals();
  const terrainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }); addFieldShader(terrainMat);
  const terrain = new THREE.Mesh(tg, terrainMat); terrain.receiveShadow = true; scene.add(terrain); surfaces.terrain = terrainMat;
  // độ cao đọc thẳng từ lưới địa hình vừa dựng (nhanh, khớp với mặt đất đang vẽ): dùng để rải rừng
  const gIdx = (v, a) => { let lo = 0, hi = a.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (a[m] <= v) lo = m; else hi = m; } return lo; };
  const gridH = (x, z) => { const i = gIdx(x, xs), j = gIdx(z, zs), fx = (x - xs[i]) / (xs[i + 1] - xs[i]), fz = (z - zs[j]) / (zs[j + 1] - zs[j]), k = j * NX + i;
    return (hs[k] * (1 - fx) + hs[k + 1] * fx) * (1 - fz) + (hs[k + NX] * (1 - fx) + hs[k + NX + 1] * fx) * fz; };

  await step(0.22, 'Đổ nước biển và sông');
  // ---- biển tới chân trời, sông
  const wn = waterNormalTexture();
  const seaMat = new THREE.MeshStandardMaterial({ color: '#1C6E9E', roughness: 0.07, metalness: 0, transparent: true, opacity: 0.86, normalMap: wn, normalScale: new THREE.Vector2(0.2, 0.2) });
  seaMat.normalMap.repeat.set(1100, 550);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(8000, 4000), seaMat); sea.rotation.x = -Math.PI / 2; sea.position.set(0, 0, 15 + 2000); sea.receiveShadow = true; scene.add(sea);
  const riverMat = seaMat.clone(); riverMat.color.set('#2A86B8'); riverMat.opacity = 0.9; riverMat.normalMap = wn.clone(); riverMat.normalMap.repeat.set(1, 1); riverMat.normalScale.set(0.22, 0.22); riverMat.side = THREE.DoubleSide;
  surfaces.water.push(seaMat, riverMat);
  // mặt hồ, mặt ao: phẳng, đúng mực nước đã đào trong hBase
  const lakeMat = riverMat.clone(); lakeMat.normalMap = wn.clone(); lakeMat.normalMap.repeat.set(7, 4); lakeMat.color.set('#2F8AB8'); surfaces.water.push(lakeMat);
  for (const b of [LAKE, POND]) { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 40), lakeMat); m.rotation.x = -Math.PI / 2; m.scale.set(b.rx * 1.06, b.rz * 1.06, 1); m.position.set(b.x, b.y, b.z); m.receiveShadow = true; scene.add(m); markRect(b.x, b.z, b.rx * 2.5, b.rz * 2.5); }
  ambient.push((t) => { lakeMat.normalMap.offset.set(t * 0.006, t * 0.004); });
  const rs = sampleCurve(RIVER, 1.0).map((r) => ({ ...r, y: riverLevel(r.x, r.z) - 0.05 }));
  const riverMesh = ribbon(rs, 3.6, riverMat, 0); riverMesh.receiveShadow = true; scene.add(riverMesh);
  for (const r of rs) for (let u = -3.4; u <= 3.4; u += 0.4) mark(r.x + r.nx * u, r.z + r.nz * u);
  ambient.push((t) => { const w = 0.6 + SWAY.wind.value; seaMat.normalMap.offset.set(t * 0.0035 * w, t * 0.0021 * w); riverMat.normalMap.offset.set(0, -t * 0.08); });

  await step(0.34, 'Trải đường và cầu');
  const pickables = [], cityStatic = [];
  for (const l of LOTS) { const [x, z] = lotPos(l); markRect(x, z, l.fp[0], l.fp[1], 0, 0.8); }
  const rm = (cl) => { const m = new THREE.MeshStandardMaterial({ color: cl, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); surfaces.roads.push(m); return m; };
  const roadMat = { street: rm('#BDB2A0'), avenue: rm('#B3A894'), promenade: rm('#E4D8C0'), lane: rm('#CFCAC0') };
  for (const r of ROADS) {
    if (tired()) await rest();
    const ss = sampleCurve(r.pts, 0.8); ss.forEach((p) => { p.y = H(p.x, p.z); p.wet = riverDist(p.x, p.z, 6) < 3.8; });
    for (let i = 0; i < ss.length;) {
      if (!ss[i].wet) { i++; continue; }
      let j = i; while (j < ss.length && ss[j].wet) j++;
      const a = ss[Math.max(0, i - 1)], b = ss[Math.min(ss.length - 1, j)], deck = Math.max(a.y, b.y, riverLevel((a.x + b.x) / 2, (a.z + b.z) / 2) + 1.1);
      for (let k = Math.max(0, i - 2); k < Math.min(ss.length, j + 2); k++) ss[k].y = deck;
      const len = Math.hypot(b.x - a.x, b.z - a.z) + 1.5, bg = new THREE.Group(); bg.position.set((a.x + b.x) / 2, deck, (a.z + b.z) / 2); bg.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); scene.add(bg);
      box(bg, r.w + 0.7, 0.6, len, '#C8BCA6', 0, -0.55, 0); for (const e of [-1, 1]) box(bg, r.w + 0.7, 3, 1.2, '#B5A992', 0, -3.4, e * (len / 2 - 0.4));
      for (const sd of [-1, 1]) { box(bg, 0.3, 0.55, len, '#D4C9B4', sd * (r.w / 2 + 0.25), 0, 0); const arch = new THREE.Mesh(new THREE.TorusGeometry(len / 2 - 0.9, 0.35, 6, 18, Math.PI), mat('#B5A992')); arch.rotation.y = Math.PI / 2; arch.rotation.x = Math.PI; arch.position.set(sd * (r.w / 2 + 0.2), -0.35, 0); bg.add(shadow(arch)); }
      mergeStatic(bg, [], cityStatic);
      i = j;
    }
    scene.add(ribbon(ss, r.w, roadMat[r.kind]));
    for (const p of ss) for (let u = -r.w / 2 - 0.3; u <= r.w / 2 + 0.3; u += 0.25) mark(p.x + p.nx * u, p.z + p.nz * u);
    ss.forEach((p, i) => {
      const inTown = Math.abs(p.x) < 100;
      if (i % (inTown ? 10 : 18) === 5 && !p.wet) { const sd = (Math.floor(i / 10) % 2) ? 1 : -1, lx = p.x + p.nx * sd * (r.w / 2 + 0.25), lz = p.z + p.nz * sd * (r.w / 2 + 0.25); inst('pole', BOX, mat('#3A3F46'), lx, p.y + 1.3, lz, 0, 0.1, 2.6, 0.1); inst('lamp', BOX, LAMP, lx, p.y + 2.65, lz, 0, 0.3, 0.38, 0.3); }
      if (r.kind === 'lane' && i % 16 === 8 && !p.wet) { const sd = (Math.floor(i / 16) % 2) ? 1 : -1, tx = p.x + p.nx * sd * (r.w / 2 + 1.0), tz = p.z + p.nz * sd * (r.w / 2 + 1.0); if (!occ(tx, tz)) { tree(tx, tz, 0.7, 'round'); mark(tx, tz); } }
      if (r.kind !== 'lane' && (r.kind === 'avenue' ? i % 7 === 0 : i % 10 === 0) && !p.wet && inTown) for (const sd of [-1, 1]) { const tx = p.x + p.nx * sd * (r.w / 2 + 1.1), tz = p.z + p.nz * sd * (r.w / 2 + 1.1); if (!occ(tx, tz)) { tree(tx, tz, 0.75, 'round'); mark(tx, tz); } }
    });
  }
  const ts = sampleCurve(TRACK, 0.8); ts.forEach((p) => { p.y = H(p.x, p.z); });
  // phía đông, đường ray chui vào chân núi qua một cửa hầm thay vì leo lên sườn đồi
  const tCut = ts.findIndex((p) => p.x > 150 && p.y > ts[0].y + 4.5); if (tCut > 0) ts.length = tCut + 1;
  { const tm = rm('#8A8275'); tm.polygonOffsetFactor = -1; tm.polygonOffsetUnits = -1; scene.add(ribbon(ts, 2.6, tm)); }
  ts.forEach((p, i) => { const ry = Math.atan2(p.tx, p.tz); inst('sleeper', BOX, mat('#6B5140'), p.x, p.y + 0.1, p.z, ry, 2.0, 0.08, 0.25, null, false); if (i % 2 === 0) for (const o of [-0.55, 0.55]) inst('rail', BOX, mat('#7C838C', { metalness: 0.5, roughness: 0.4 }), p.x + p.nx * o, p.y + 0.18, p.z + p.nz * o, ry, 0.1, 0.1, 1.7, null, false); for (let u = -2; u <= 2; u += 0.5) mark(p.x + p.nx * u, p.z + p.nz * u); });
  { const p = ts[0], g = new THREE.Group(); g.position.set(p.x, p.y, p.z); g.rotation.y = Math.atan2(p.tx, p.tz); scene.add(g); box(g, 2.4, 0.9, 0.6, '#8E3B2E', 0, 0, -0.2); }   // trụ chắn cuối ray
  if (tCut > 0) {   // cửa hầm đá: khung đá, lòng hầm tối, hai cánh tường chắn đất
    const p = ts[ts.length - 1], g = new THREE.Group(); g.position.set(p.x, p.y, p.z); g.rotation.y = Math.atan2(p.tx, p.tz); scene.add(g);
    box(g, 6.2, 5.6, 2.2, '#8C8478', 0, -0.3, 0.8); box(g, 3.2, 3.9, 2.4, '#1E2227', 0, -0.3, 0.6); box(g, 6.8, 0.7, 2.6, '#7A7267', 0, 5.3, 0.8);
    for (const sd of [-1, 1]) box(g, 5, 3.6, 1, '#8C8478', sd * 5, -0.3, 2.4, sd * 0.5);
    mergeStatic(g, [], cityStatic);
  }

  await step(0.5, 'Dựng công trình');
  for (const l of LOTS) {
    if (tired()) await rest();
    const [x, z] = lotPos(l), g = new THREE.Group(), free = FREE_LOTS.has(l.build), y = free ? 0 : H(x, z);
    g.position.set(x, y, z); g.rotation.y = l.ry || 0; scene.add(g); g.updateMatrixWorld(true);
    if (!free) plinth(g, l.fp[0] + 0.3, l.fp[1] + 0.3);
    const before = ambient.length, focus = B[l.build](g, x, z, l) || g;
    mergeStatic(g, ambient.slice(before), cityStatic);
    if (l.click !== false) pickables.push({ lot: l, group: g, focus });
  }

  await step(0.68, 'Trồng cây');
  // trong thành phố: chỉ điểm xuyết trên bãi cỏ, dày hơn một chút trên các đồi
  for (let k = 0; k < 6000; k++) {
    if (tired()) await rest();
    const x = between(CORE.x0, CORE.x1), z = between(CORE.z0, CORE.z1); if (occ(x, z)) continue;
    const h = H(x, z); if (h < 0.9 || h > 14.5 || plainK(x, z) > 0.3) continue;
    const p = h > 8 ? 0.24 : h > 4.6 ? 0.16 : 0.035; if (R() > p) continue;
    const kind = h > 7 ? (R() < 0.7 ? 'pine' : 'round') : R() < 0.2 ? 'cypress' : 'round';
    tree(x, z, between(0.8, 1.25), kind, h); markRect(x, z, 1.4, 1.4, 0, 0);
  }
  // ngoài đồng: vài lùm cây nhỏ dọc bờ mương, không trồng tràn lan
  for (let k = 0; k < 70; k++) {
    const cx = between(-200, 220), cz = between(-135, 20); if (fieldMask(cx, cz) < 0.9 || occ(cx, cz)) continue;
    const n = 2 + Math.floor(R() * 4);
    for (let q = 0; q < n; q++) { const x = cx + between(-3, 3), z = cz + between(-3, 3); if (occ(x, z) || fieldMask(x, z) < 0.5) continue; tree(x, z, between(0.8, 1.2), R() < 0.3 ? 'cypress' : 'round'); mark(x, z); }
  }

  buildCountryside(scene, cityStatic);

  await step(0.82, 'Thả thuyền');
  for (let k = 0; k < 3; k++) {
    const b = boat('#FFFFFF', true), x0b = [-150, 40, 200][k], zb = 128 + k * 14, sp = (k % 2 ? -1 : 1) * 1.1;
    b.position.set(x0b, 0, zb); b.rotation.y = sp > 0 ? 0 : Math.PI; b.scale.setScalar(1.4); scene.add(b);
    ambient.push((t) => { let x = x0b + t * sp; x = ((x + 260) % 520 + 520) % 520 - 260; b.position.x = x; b.position.y = Math.sin(t * 1.4 + k) * 0.06; });
  }
  await seaDecor(scene); await wildForest(gridH); buildHalos(scene);

  await flushInst(scene);

  // ---- vùng bấm chọn và điểm neo nhãn cho mỗi công trình
  const hitMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  for (const p of pickables) {
    if (tired()) await rest();
    const bb = new THREE.Box3().setFromObject(p.focus), size = bb.getSize(new THREE.Vector3()), ctr = bb.getCenter(new THREE.Vector3());
    if (p.focus === p.group && !FREE_LOTS.has(p.lot.build)) bb.min.y = Math.max(bb.min.y, p.group.position.y - 0.2);
    // hộp sát của từng khối (cắt gọn trong hộp lớn): hộp lớn bao cả khoảng trống (cầu tàu bao luôn vòng quay), khi tia trúng nhiều hộp lớn chồng nhau thì dựa vào đây để chọn
    p.parts = []; p.focus.traverse((o) => { if (o.isMesh) { const k = new THREE.Box3().setFromObject(o).intersect(bb); if (!k.isEmpty()) p.parts.push([k, o]); } });
    const hs2 = new THREE.Vector3(Math.max(size.x, 4), Math.max(bb.max.y - bb.min.y, 2), Math.max(size.z, 4)), hc = new THREE.Vector3(ctr.x, (bb.max.y + bb.min.y) / 2, ctr.z);
    const hit = new THREE.Mesh(BOX, hitMat); hit.scale.copy(hs2); hit.position.copy(hc); hit.userData.lot = p.lot; hit.userData.noAO = true; hit.visible = false; scene.add(hit);   // ẩn: không tốn lần vẽ, tia bấm chọn vẫn trúng
    const [lx, lz] = lotPos(p.lot);
    p.hit = hit; p.top = new THREE.Vector3(ctr.x, bb.max.y + 0.6, ctr.z); p.center = new THREE.Vector3(lx, p.group.position.y, lz);
    p.radius = Math.max(p.lot.fp[0], p.lot.fp[1]) / 2; p.height = bb.max.y - p.group.position.y;
  }
  await mergeCity(scene, cityStatic);
  // khối đã gộp chung (đứng yên) giữ hộp sát; khối còn ở lại trong công trình (đang chuyển động hoặc không gộp được) thì lúc bấm bắn tia thẳng vào hình thật
  for (const p of pickables) { p.live = []; p.parts = p.parts.filter(([, o]) => { for (let q = o; q; q = q.parent) if (q === p.focus) { p.live.push(o); return false; } return true; }).map(([k]) => k); }
  await step(0.92, 'Thắp đèn');
  return { pickables, sea: seaMat };
}
const LAMP = new THREE.MeshStandardMaterial({ color: '#E8E2D0', emissive: '#FFD58A', emissiveIntensity: 0 }); night.lamps.push(LAMP);
