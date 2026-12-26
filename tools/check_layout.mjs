import { LOTS } from '../src/lots.js';
import { ROADS, RIVER, TRACK, shoreZ } from '../src/layout.js';
const segDist = (px, pz, a, b) => { const [ax, az] = a, [bx, bz] = b, dx = bx - ax, dz = bz - az; const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(px - (ax + t * dx), pz - (az + t * dz)); };
const polyDist = (px, pz, pts) => { let m = 1e9; for (let i = 0; i < pts.length - 1; i++) m = Math.min(m, segDist(px, pz, pts[i], pts[i + 1])); return m; };
const rect = (l) => { const x = l.at[0], z = l.coast !== undefined ? shoreZ(x) + l.coast : l.at[1]; let [w, d] = l.fp; return { x, z, w, d }; };
const R = LOTS.map((l) => ({ l, ...rect(l) }));
const sea = new Set(['pier', 'harbor', 'beach', 'karstBay', 'fishingVillage', 'resortIsland', 'windFarm']);
// năm chỗ chạm cố ý: bốn con đường chạm mép quảng trường, đường lên lâu đài. Chỗ nào khác thì lệnh dừng với mã lỗi (CI đỏ)
const KNOWN = ['ROAD quang-truong dai-lo-tay', 'ROAD quang-truong dai-lo-dong', 'ROAD quang-truong bac', 'ROAD quang-truong nam', 'ROAD lau-dai tay'];
let bad = 0, fresh = 0;
const say = (...a) => { console.log(...a); bad++; if (!KNOWN.includes(a.slice(0, 3).join(' '))) fresh++; };
for (const r of R) {
  // sample rect boundary and interior
  const pts = []; for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) pts.push([r.x - r.w / 2 + r.w * i / 8, r.z - r.d / 2 + r.d * j / 8]);
  for (const road of ROADS) { const m = Math.min(...pts.map(([x, z]) => polyDist(x, z, road.pts))); if (m < road.w / 2 + 0.2 && !(sea.has(r.l.build) && road.id === 'promenade')) say('ROAD', r.l.id, road.id, m.toFixed(2)); }
  const rv = Math.min(...pts.map(([x, z]) => polyDist(x, z, RIVER))); if (rv < 2.2) say('RIVER', r.l.id, rv.toFixed(2));
  const tr = Math.min(...pts.map(([x, z]) => polyDist(x, z, TRACK))); if (tr < 1.5) say('TRACK', r.l.id, tr.toFixed(2));
  if (!sea.has(r.l.build)) { const s = Math.max(...pts.map(([x, z]) => z - (shoreZ(x) - 1.5))); if (s > 0) say('SEA', r.l.id, s.toFixed(2)); }
  for (const o of R) if (o !== r && o.l.id < r.l.id) { if (Math.abs(o.x - r.x) < (o.w + r.w) / 2 && Math.abs(o.z - r.z) < (o.d + r.d) / 2) say('OVERLAP', r.l.id, o.l.id); }
}
console.log('issues:', bad);
if (fresh) { console.error(`${fresh} chỗ không nằm trong danh sách cố ý ở đầu file`); process.exit(1); }
