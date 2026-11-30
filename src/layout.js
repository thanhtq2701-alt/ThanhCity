// Bố cục thành phố: bờ biển, sông, đường, đường ray. Chỉ là dữ liệu, không phụ thuộc three.js.
// Trục: x hướng đông, z hướng nam. Biển và quần đảo ở phía nam, đồng lúa và làng quê ở phía bắc, núi mờ ở rất xa.
// Thế giới kéo dài tới chân trời; CORE là vùng thành phố chính (giới hạn camera, bản đồ nhỏ).

export const CORE = { x0: -95, x1: 95, z0: -62, z1: 52 };
const sstep = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };

// bờ biển: giữ nguyên trong thành phố, ra xa thì có vịnh và mũi đất
export const shoreZ = (x) => 33 + 2.2 * Math.sin(x * 0.07 + 0.6) + 1.2 * Math.sin(x * 0.19 + 2)
  + sstep(95, 220, Math.abs(x)) * (9 * Math.sin(x * 0.013 + 1.1) + 4);

// sông: từ dãy núi xa phía bắc, chảy qua đồng lúa, qua thành phố rồi ra biển
export const RIVER = [[-52, -420], [-44, -340], [-34, -262], [-26, -180], [-21, -125], [-19, -92], [-18, -62], [-16, -38], [-12, -22], [-14, -6], [-13, 8], [-11, 22], [-10, 44]];

const promenade = []; for (let x = -260; x <= 260; x += 6) promenade.push([x, shoreZ(x) - 3.6]);
export const ROADS = [
  { id: 'promenade',  w: 4.0, kind: 'promenade', pts: promenade },
  { id: 'dai-lo-tay', w: 3.6, kind: 'avenue', pts: [[-260, 8], [-150, 7], [-80, 6], [-50, 6], [-30, 5], [-14, 4], [-7, 3.5]] },
  { id: 'dai-lo-dong', w: 3.6, kind: 'avenue', pts: [[7, 3.5], [20, 7], [40, 8], [60, 8], [80, 9], [150, 10], [260, 11]] },
  { id: 'bac',        w: 3.0, kind: 'street', pts: [[7, -5], [12, -18], [12, -32], [10, -45.5], [11, -58], [14, -72], [20, -90], [30, -104], [44, -116], [53, -126], [58, -129.6]] },
  // đường làng (bê tông, hẹp) ở vùng đồng lúa phía bắc
  { id: 'lang',       w: 2.4, kind: 'lane',   pts: [[14, -72], [0, -80], [-14, -88], [-30, -96], [-50, -100], [-72, -101], [-96, -97], [-120, -92]] },
  { id: 'dinh',       w: 2.4, kind: 'lane',   pts: [[-46, -100], [-44, -108], [-42, -115]] },
  // lối vào nhà máy và công viên giải trí từ hai đại lộ
  { id: 'nha-may',    w: 3.0, kind: 'street', pts: [[146, 10.2], [146, -1], [146, -9.6]] },
  { id: 'giai-tri',   w: 3.0, kind: 'street', pts: [[-138, 6.9], [-138, -2], [-138, -5.6]] },
  { id: 'ga',         w: 3.0, kind: 'street', pts: [[12, -31], [24, -31], [44, -31]] },
  { id: 'dong',       w: 3.0, kind: 'street', pts: [[44, 8], [44.5, -6], [44, -18], [44, -31]] },
  { id: 'tay',        w: 3.0, kind: 'street', pts: [[-22, 4.5], [-22, -12], [-22, -26], [-36, -27], [-43, -33]] },
  { id: 'nam',        w: 3.0, kind: 'street', pts: [[5, 6], [10, 14], [12, 22], [13, shoreZ(13) - 3.6]] },
];
// đường ray chạy dọc chân núi phía bắc, ra khỏi thành phố về phía đông
export const TRACK = [[0, -48.5], [40, -48], [82, -47.5], [160, -46.5], [300, -45]];
