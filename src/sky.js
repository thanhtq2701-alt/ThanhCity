// Bầu trời, mặt trời, mặt trăng, sao, ánh sáng và sương theo giờ trong ngày và theo thời tiết.
// Bầu trời được vẽ vào một hình lập phương môi trường: vừa làm nền, vừa làm nguồn phản chiếu (nước, kính).
import * as THREE from 'three';

const smooth = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
const lerp = (a, b, t) => a + (b - a) * t;
const C = (hex) => new THREE.Color(hex);

// màu đỉnh trời và chân trời theo giờ (khung chính, nội suy ở giữa)
const KEYS = [
  [0, '#050A1C', '#16203D'], [4.6, '#060B20', '#1A2542'], [5.5, '#1A2A58', '#6E5F86'], [6.25, '#3A5EA3', '#F2A06C'],
  [7.4, '#4A86D0', '#D2E3F1'], [12, '#3D7DD0', '#D8E9F6'], [16.3, '#4580C9', '#E6E0CC'], [17.6, '#4766A6', '#F7A65C'],
  [18.4, '#2A3866', '#CF7563'], [19.3, '#0D1634', '#2A375A'], [24, '#050A1C', '#16203D'],
].map(([h, z, hz]) => ({ h, zen: C(z), hor: C(hz) }));

function sampleKeys(hour, outZen, outHor) {
  let a = KEYS[0], b = KEYS[KEYS.length - 1];
  for (let i = 0; i < KEYS.length - 1; i++) if (hour >= KEYS[i].h && hour <= KEYS[i + 1].h) { a = KEYS[i]; b = KEYS[i + 1]; break; }
  const t = smooth(0, 1, (hour - a.h) / Math.max(1e-6, b.h - a.h));
  outZen.copy(a.zen).lerp(b.zen, t); outHor.copy(a.hor).lerp(b.hor, t);
}

// hướng mặt trời: mọc ở đông (6:00), lên cao ở phía nam lúc trưa, lặn ở tây (18:00)
export function sunDirection(hour, out = new THREE.Vector3(), noonElev = 62) {
  const th = (hour - 6) / 12 * Math.PI, el = THREE.MathUtils.degToRad(noonElev) * Math.sin(th);
  return out.set(Math.cos(el) * Math.cos(th), Math.sin(el), Math.cos(el) * Math.sin(th));
}
function moonDirection(hour, out) {
  const th = (hour - 18) / 12 * Math.PI, el = THREE.MathUtils.degToRad(48) * Math.sin(th);
  return out.set(Math.cos(el) * Math.cos(th), Math.sin(el), Math.cos(el) * Math.sin(th));
}
export function dayPhase(hour) {
  if (hour < 5) return 'Ban đêm'; if (hour < 7) return 'Bình minh'; if (hour < 11) return 'Buổi sáng'; if (hour < 13.5) return 'Buổi trưa';
  if (hour < 17) return 'Buổi chiều'; if (hour < 19) return 'Hoàng hôn'; return 'Ban đêm';
}

const SKY_VERT = `varying vec3 vDir; void main(){ vDir = normalize((modelMatrix * vec4(position, 1.0)).xyz); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SKY_FRAG = `
uniform vec3 uZenith; uniform vec3 uHorizon; uniform vec3 uGround; uniform vec3 uSunDir; uniform vec3 uSunColor; uniform vec3 uMoonDir;
uniform float uSunVis; uniform float uMoonVis; uniform float uFlash;
varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir); float y = d.y; vec3 col;
  if (y >= 0.0) col = mix(uHorizon, uZenith, pow(smoothstep(0.0, 1.0, y), 0.5));
  else col = mix(uHorizon, uGround, smoothstep(0.0, 0.2, -y));
  float cs = max(dot(d, uSunDir), 0.0);
  float disc = smoothstep(0.99955, 0.99978, cs);
  float glow = pow(cs, 6.0) * 0.32 + pow(cs, 90.0) * 0.9;
  col += uSunColor * (disc * 22.0 + glow) * uSunVis * smoothstep(-0.1, 0.02, y);
  float cm = max(dot(d, uMoonDir), 0.0);
  col += vec3(0.82, 0.88, 1.0) * (smoothstep(0.99935, 0.9996, cm) * 2.6 + pow(cm, 220.0) * 0.22) * uMoonVis * smoothstep(-0.05, 0.03, y);
  col += vec3(0.55, 0.6, 0.78) * uFlash * (0.35 + 0.65 * max(y, 0.0));
  gl_FragColor = vec4(col, 1.0);
}`;

export class SkySystem {
  constructor(renderer, scene) {
    this.renderer = renderer; this.scene = scene;
    this.uniforms = { uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uGround: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3() },
      uSunColor: { value: new THREE.Color() }, uMoonDir: { value: new THREE.Vector3() }, uSunVis: { value: 1 }, uMoonVis: { value: 0 }, uFlash: { value: 0 } };
    this.envScene = new THREE.Scene();
    const dome = new THREE.Mesh(new THREE.SphereGeometry(100, 64, 32), new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false }));
    this.envScene.add(dome);
    this.cubeRT = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType, generateMipmaps: false });
    this.cubeCam = new THREE.CubeCamera(1, 1000, this.cubeRT);
    this.pmrem = new THREE.PMREMGenerator(renderer); this.envRT = null;
    scene.background = this.cubeRT.texture;
    scene.fog = new THREE.FogExp2('#D8E9F6', 0.0011);

    // ánh sáng: một nguồn có bóng (mặt trời ban ngày, mặt trăng ban đêm), ánh sáng trời, tia chớp
    this.sun = new THREE.DirectionalLight('#FFF2DE', 3);
    this.sun.castShadow = true; const sc = this.sun.shadow.camera; sc.left = -110; sc.right = 110; sc.top = 110; sc.bottom = -110; sc.near = 1; sc.far = 700;
    this.sun.shadow.bias = -0.00035; this.sun.shadow.normalBias = 0.035; this.sun.shadow.mapSize.set(4096, 4096);
    this.sun.target.position.set(0, 0, -4); scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight('#D7E7F7', '#6E8559', 0.7); scene.add(this.hemi);
    this.flash = new THREE.DirectionalLight('#D7E2FF', 0); this.flash.position.set(20, 120, 40); scene.add(this.flash);

    // sao: điểm sắc nét ở rất xa (không bị sương che)
    const N = 2600, sp = new Float32Array(N * 3), r = mulberry(7);
    for (let i = 0; i < N; i++) { const u = r() * 2 - 1, a = r() * Math.PI * 2, y = Math.abs(u) * 0.98 + 0.02, rr = Math.sqrt(1 - y * y); sp.set([Math.cos(a) * rr * 3000, y * 3000, Math.sin(a) * rr * 3000], i * 3); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.starMat = new THREE.PointsMaterial({ color: '#E8EEFF', size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
    this.stars = new THREE.Points(sg, this.starMat); this.stars.frustumCulled = false; this.stars.renderOrder = -1; scene.add(this.stars);

    this.out = { nightFactor: 0, windows: 0, lamps: 0, glow: 0, exposure: 1, bloomStrength: 0.2, bloomThreshold: 2.6, sunElev: 0 };
    this._tmp = { zen: new THREE.Color(), hor: new THREE.Color(), grey: new THREE.Color(), v: new THREE.Vector3(), m: new THREE.Vector3() };
    this._last = { key: '', envKey: '', envAt: -1e9 };
  }
  // hour: 0..24; w: trạng thái thời tiết (cover, overcast, dark, fog, sunDim, flash); focus: điểm camera đang nhìn
  update(hour, w, focus, now) {
    const { zen, hor, grey, v, m } = this._tmp, U = this.uniforms;
    sampleKeys(hour, zen, hor);
    const sd = sunDirection(hour, v, this.noonElev), md = moonDirection(hour, m), sunE = sd.y, moonE = md.y;
    const n = 1 - smooth(-0.16, 0.06, sunE);                         // 1 = đêm
    // trời nhiều mây: kéo màu về xám; sương mù: chân trời sáng đục
    const desat = (c, k, dark) => { const L = c.r * 0.3 + c.g * 0.59 + c.b * 0.11; grey.setRGB(L * 0.95, L, L * 1.07).multiplyScalar(1 - 0.45 * dark); c.lerp(grey, k); };
    desat(zen, w.overcast, w.dark); desat(hor, w.overcast * 0.85, w.dark);
    const fogTint = C('#C7CED6').lerp(C('#2A313C'), n); hor.lerp(fogTint, smooth(1.5, 4.2, w.fog) * 0.75); zen.lerp(fogTint, smooth(2.2, 4.2, w.fog) * 0.45);
    U.uZenith.value.copy(zen); U.uHorizon.value.copy(hor);
    U.uGround.value.copy(hor).multiplyScalar(0.42).lerp(C('#2F3A2C'), 0.35);
    U.uSunDir.value.copy(sd); U.uMoonDir.value.copy(md);
    const golden = smooth(0.42, 0.04, sunE) * (1 - 0.75 * w.sunDim);   // trời nhiều mây thì hoàng hôn xám dịu, không vàng cam
    U.uSunColor.value.copy(C('#FFF1DA')).lerp(C('#FF9450'), golden);
    U.uSunVis.value = (1 - w.overcast) * smooth(-0.12, 0.0, sunE);
    U.uMoonVis.value = (1 - w.overcast) * n * smooth(-0.05, 0.1, moonE);
    U.uFlash.value = w.flash;

    // ánh sáng có bóng: mặt trời khi còn trên chân trời, mặt trăng khi đã tối (đổi nguồn lúc cả hai gần tắt)
    const sunI = 3.1 * smooth(-0.035, 0.13, sunE) * (1 - 0.82 * w.sunDim);
    const moonI = 0.45 * smooth(0.0, 0.25, moonE) * n * (1 - 0.7 * w.sunDim);
    const useSun = sunE > -0.03, dir = useSun ? sd : md;
    this.sun.intensity = useSun ? sunI : moonI;
    this.sun.color.copy(useSun ? U.uSunColor.value : C('#A8BCFF'));
    const f = focus || this.sun.target.position;
    this.sun.target.position.set(Math.round(f.x / 8) * 8, 0, Math.round(f.z / 8) * 8); this.sun.position.copy(this.sun.target.position).addScaledVector(dir, 320);   // bám theo chỗ đang xem, nhảy theo bước 8 để bóng không rung
    // ánh sáng trời
    const hemiDay = C('#D3E4F6').lerp(C('#F6C08A'), golden), hemiNight = C('#3A4C82');
    this.hemi.color.copy(hemiDay).lerp(hemiNight, n).lerp(grey.setRGB(0.62, 0.66, 0.72), w.overcast * 0.6 * (1 - n));
    this.hemi.groundColor.copy(C('#6E8559').lerp(C('#5E4C45'), golden)).lerp(C('#141B29'), n);
    this.hemi.intensity = lerp(0.75, 0.42, n) * (1 + 0.35 * w.overcast * (1 - n));
    this.flash.intensity = w.flash * 6;
    this.scene.environmentIntensity = lerp(0.85, 0.55, n);

    // sương: cùng màu chân trời để xa xa tan vào trời
    this.scene.fog.color.copy(hor); this.scene.fog.density = 0.0011 * w.fog;
    this.starMat.opacity = n * (1 - w.overcast) * (1 - smooth(1.5, 4, w.fog)) * 0.9;
    this.stars.position.set(f.x, 0, f.z);

    const o = this.out; o.nightFactor = n; o.sunElev = sunE;
    o.windows = smooth(0.12, -0.04, sunE) * 1.35 + 0.45 * w.dark * (1 - n);
    o.lamps = smooth(0.08, -0.06, sunE) * 2.2 + 1.2 * w.dark * (1 - n);
    o.glow = smooth(0.1, -0.05, sunE) * 1.6 + 0.6 * w.dark * (1 - n);
    o.exposure = lerp(0.96, 1.3, n) * (1 + 0.12 * w.overcast * (1 - n));
    o.bloomStrength = lerp(0.2, 0.85, n) + w.flash * 0.6;
    o.bloomThreshold = lerp(2.6, 0.75, Math.max(n, w.dark * 0.6));

    // vẽ lại nền khi có thay đổi; cập nhật phản chiếu thưa hơn
    const key = [hour.toFixed(3), w.overcast.toFixed(3), w.dark.toFixed(3), w.fog.toFixed(2), w.flash.toFixed(2)].join('|');
    if (key !== this._last.key) { this._last.key = key; this.cubeCam.update(this.renderer, this.envScene); }
    const envKey = [(Math.round(hour * 6) / 6).toFixed(2), w.overcast.toFixed(2), w.dark.toFixed(2), w.fog.toFixed(1)].join('|');
    if (envKey !== this._last.envKey && now - this._last.envAt > 250 && w.flash < 0.01) {
      this._last.envKey = envKey; this._last.envAt = now;
      const rt = this.pmrem.fromCubemap(this.cubeRT.texture);
      this.scene.environment = rt.texture; if (this.envRT) this.envRT.dispose(); this.envRT = rt;
    }
    return o;
  }
  // độ cao mặt trời lúc trưa theo vĩ độ và mùa (mùa đông bóng dài hơn); giới hạn để ánh sáng vẫn đẹp
  setSunPath(deg) { this.noonElev = Math.min(80, Math.max(38, deg)); }
  // vùng bóng đổ rộng theo khoảng cách camera, đổi theo bậc để bóng không nhấp nháy khi phóng to thu nhỏ
  setShadowExtent(half) {
    const h = half <= 80 ? 80 : half <= 120 ? 120 : half <= 170 ? 170 : 240; if (this._shExt === h) return; this._shExt = h;
    const sc = this.sun.shadow.camera; sc.left = -h; sc.right = h; sc.top = h; sc.bottom = -h; sc.far = Math.max(700, 320 + h * 1.5); sc.updateProjectionMatrix();
  }
  setShadowSize(n) { if (this.sun.shadow.mapSize.x === n) return; this.sun.shadow.mapSize.set(n, n); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } }
}
function mulberry(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// dải màu bầu trời trong 24 giờ, dùng cho thanh thời gian
export function skyGradientStops(n = 48, map = (h) => h) {
  const z = new THREE.Color(), h = new THREE.Color(), out = [];
  for (let i = 0; i <= n; i++) { const hr = map(i / n * 24); sampleKeys(hr, z, h); const c = z.clone().lerp(h, 0.45); out.push([i / n, '#' + c.getHexString()]); }
  return out;
}
