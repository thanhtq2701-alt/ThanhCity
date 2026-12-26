// Thời tiết: mây (có bóng đổ), mưa, chớp, sương, gió, mặt đường ướt. Chuyển giữa các kiểu thời tiết thật mượt.
import * as THREE from 'three';
import { tr } from './en.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SWAY, surfaces } from './world.js';

export const PRESETS = {
  clear:  { label: 'Nắng',      night: 'Trời quang', icon: 'sun', iconNight: 'moon', cover: 0.08,  overcast: 0,    dark: 0,    rain: 0,   wind: 0.25, fog: 1,   sunDim: 0,    wet: 0,   lightning: 0 },
  cloudy: { label: 'Nhiều mây', night: 'Nhiều mây', icon: 'cloud-sun', iconNight: 'cloud', cover: 0.62, overcast: 0.38, dark: 0.12, rain: 0, wind: 0.45, fog: 1.35, sunDim: 0.35, wet: 0, lightning: 0 },
  rain:   { label: 'Mưa',       night: 'Mưa',        icon: 'cloud-rain', iconNight: 'cloud-rain', cover: 0.88, overcast: 0.72, dark: 0.42, rain: 0.72, wind: 0.6, fog: 2.1, sunDim: 0.72, wet: 1, lightning: 0 },
  storm:  { label: 'Giông',     night: 'Giông',      icon: 'cloud-lightning', iconNight: 'cloud-lightning', cover: 1, overcast: 0.9, dark: 0.72, rain: 1, wind: 1, fog: 2.5, sunDim: 0.86, wet: 1, lightning: 1 },
  fog:    { label: 'Sương mù',  night: 'Sương mù',   icon: 'cloud-fog', iconNight: 'cloud-fog', cover: 0.3, overcast: 0.55, dark: 0.08, rain: 0, wind: 0.1, fog: 4.2, sunDim: 0.55, wet: 0.3, lightning: 0 },
};
export const ORDER = ['clear', 'cloudy', 'rain', 'storm', 'fog'];
for (const p of Object.values(PRESETS)) { p.label = tr(p.label); p.night = tr(p.night); }
export const windLabel = (w) => tr(w < 0.32 ? 'Gió nhẹ' : w < 0.72 ? 'Gió vừa' : 'Gió mạnh');
const KEYS = ['cover', 'overcast', 'dark', 'rain', 'wind', 'fog', 'sunDim', 'wet', 'lightning'];

function rng(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const RAIN_VERT = `
attribute vec3 aSeed; attribute float aEnd;
uniform float uTime; uniform float uSpeed; uniform float uHeight; uniform float uLen; uniform float uRadius; uniform vec3 uCenter; uniform vec2 uWind;
varying float vA;
void main(){
  float y = mod(aSeed.z * uHeight - uTime * uSpeed, uHeight);
  float span = uRadius * 2.0;
  float x = uCenter.x + mod(aSeed.x * span - uCenter.x + uRadius, span) - uRadius;
  float z = uCenter.z + mod(aSeed.y * span - uCenter.z + uRadius, span) - uRadius;
  vec3 dir = normalize(vec3(uWind.x * 0.28, -1.0, uWind.y * 0.28));
  vec3 p = vec3(x, y, z) + vec3(uWind.x, 0.0, uWind.y) * (uHeight - y) * 0.28;
  p += dir * uLen * aEnd;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  vA = aEnd * smoothstep(520.0, 40.0, -mv.z);
}`;
const RAIN_FRAG = `uniform vec3 uColor; uniform float uOpacity; varying float vA; void main(){ gl_FragColor = vec4(uColor, uOpacity * vA); }`;

export class Weather {
  constructor(scene, { reduceMotion = false } = {}) {
    this.scene = scene; this.reduceMotion = reduceMotion; this.flashesEnabled = !reduceMotion;
    this.target = { ...PRESETS.clear }; this.state = { ...PRESETS.clear, flash: 0 }; this.preset = 'clear';
    this.windDir = new THREE.Vector2(1, 0.22).normalize();
    this.rand = rng(42);
    this._buildClouds(); this._buildMist(); this._buildRain(); this._buildBolt();
    this.nextFlash = 6; this.flashT = -1; this.rainScale = 1;
  }
  set(name, instant = false) { this.preset = name; this.target = { ...PRESETS[name] }; if (instant) for (const k of KEYS) this.state[k] = this.target[k]; }
  // thời tiết thật: thông số do live.js tính từ dữ liệu Open-Meteo
  setParams(p, instant = false) { this.preset = 'live'; this.target = { ...PRESETS.clear, ...p }; if (instant) for (const k of KEYS) this.state[k] = this.target[k]; }
  // hướng gió thổi tới theo độ khí tượng (0 = gió từ phía bắc); trục x hướng đông, z hướng nam
  setWindFrom(deg) { const to = (deg + 180) * Math.PI / 180; this.windDir.set(Math.sin(to), -Math.cos(to)).normalize(); }

  _buildClouds() {
    const r = this.rand;
    // một cụm mây mềm: vẽ nhiều đốm tròn mờ chồng lên nhau
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    for (let i = 0; i < 26; i++) {
      const x = 64 + (r() - 0.5) * 50, y = 64 + (r() - 0.5) * 36, rad = 18 + r() * 26, gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    }
    const img = g.getImageData(0, 0, 128, 128);   // mép tắt hẳn để không lộ ô vuông
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const d = Math.hypot(x - 63.5, y - 63.5) / 64, k = (y * 128 + x) * 4 + 3; img.data[k] *= Math.max(0, Math.min(1, (1 - d) * 3)); }
    g.putImageData(img, 0, 0);
    const puff = new THREE.CanvasTexture(c); puff.colorSpace = THREE.SRGBColorSpace;
    const proxyGeo = new THREE.IcosahedronGeometry(1, 1); proxyGeo.scale(2.8, 0.7, 1.7);
    this.clouds = []; const puffs = [];
    for (let i = 0; i < 26; i++) {
      const s0 = 4.6 + r() * 4.2, n = 9 + Math.floor(r() * 6), list = [];
      for (let k = 0; k < n; k++) { const y = (r() - 0.35) * 1.1, sc = (2.6 + r() * 2.2) * s0 / 5 * 2.2; list.push({ x: (r() - 0.5) * 6.0 * s0 / 5, y: y * s0 / 5 * 2, z: (r() - 0.5) * 3.4 * s0 / 5, sc, shade: y < 0 ? 1 : 0 }); }
      const c = { pos: new THREE.Vector3(-180 + r() * 360, 44 + r() * 18, -150 + r() * 270), rank: (i + r()) / 26, op: 0, s0, start: puffs.length, puffs: list, visible: false };
      puffs.push(...list); this.clouds.push(c);
    }
    const quad = new THREE.PlaneGeometry(1, 1), N = puffs.length;
    this.cloudU = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null }, uTop: { value: new THREE.Color() }, uBot: { value: new THREE.Color() } }]);
    this.cloudU.map.value = puff;
    const cm = new THREE.ShaderMaterial({ uniforms: this.cloudU, transparent: true, depthWrite: false, fog: true,
      vertexShader: `attribute float aAlpha; attribute float aShade; varying vec2 vUv; varying float vA; varying float vShade;
#include <fog_pars_vertex>
void main() {
  vUv = uv; vA = aAlpha; vShade = aShade;
  vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  mvPosition.xy += position.xy * vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
  gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
      fragmentShader: `uniform sampler2D map; uniform vec3 uTop; uniform vec3 uBot; varying vec2 vUv; varying float vA; varying float vShade;
#include <fog_pars_fragment>
void main() {
  vec4 t = texture2D(map, vUv); if (t.a * vA < 0.004) discard;
  gl_FragColor = vec4(mix(uTop, uBot, vShade) * t.rgb, t.a * vA);
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
}` });
    const im = this.cloudMesh = new THREE.InstancedMesh(quad, cm, N); im.frustumCulled = false; im.userData.noAO = true; im.renderOrder = 2;
    this.cloudAlpha = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); this.cloudAlpha.setUsage(THREE.DynamicDrawUsage);
    im.geometry.setAttribute('aAlpha', this.cloudAlpha); im.geometry.setAttribute('aShade', new THREE.InstancedBufferAttribute(new Float32Array(puffs.map((q) => q.shade)), 1));
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.scene.add(im);
    const sh = this.cloudShadow = new THREE.InstancedMesh(proxyGeo, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), this.clouds.length);
    sh.castShadow = true; sh.frustumCulled = false; sh.userData.noAO = true; sh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.scene.add(sh);
  }
  _buildMist() {
    const r = this.rand, c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    for (let i = 0; i < 70; i++) {          // đốm sương lặp liền mạch (vẽ cả bản sao ở mép)
      const x = r() * 256, y = r() * 256, rad = 20 + r() * 46;
      for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) { const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, rad); gr.addColorStop(0, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); }
    }
    const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(5, 4);
    this.mist = [1.6, 3.4, 5.6].map((y, i) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(420, 300), new THREE.MeshBasicMaterial({ map: tex.clone(), color: '#E9EEF3', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
      m.material.map.repeat.set(5 + i, 4 + i); m.rotation.x = -Math.PI / 2; m.position.set(0, y, -6); m.renderOrder = 1; m.userData.noAO = true; m.visible = false; this.scene.add(m); return m;
    });
  }
  _buildRain() {
    const N = 16000, seed = new Float32Array(N * 2 * 3), end = new Float32Array(N * 2), r = this.rand;
    for (let i = 0; i < N; i++) { const a = r(), b = r(), c = r(); for (let k = 0; k < 2; k++) { seed.set([a, b, c], (i * 2 + k) * 3); end[i * 2 + k] = k; } }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 2 * 3), 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3)); g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    this.rainU = { uTime: { value: 0 }, uSpeed: { value: 46 }, uHeight: { value: 70 }, uLen: { value: 1.7 }, uRadius: { value: 120 }, uCenter: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector2() },
      uColor: { value: new THREE.Color('#B9CADB') }, uOpacity: { value: 0 } };
    this.rainMat = new THREE.ShaderMaterial({ uniforms: this.rainU, vertexShader: RAIN_VERT, fragmentShader: RAIN_FRAG, transparent: true, depthWrite: false });
    this.rain = new THREE.LineSegments(g, this.rainMat); this.rain.frustumCulled = false; this.rain.visible = false; this.rain.renderOrder = 3; this.N = N;
    this.scene.add(this.rain);
  }
  _buildBolt() {
    this.boltMat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(4.2, 4.5, 5.6), fog: false, transparent: true, opacity: 0 });
    this.bolt = null;
  }
  _makeBolt(x, z, groundY) {
    if (this.bolt) { this.bolt.geometry.dispose(); this.scene.remove(this.bolt); }
    const r = this.rand, pts = [], top = 52; let cx = x, cz = z;
    for (let i = 0; i <= 14; i++) { const t = i / 14, y = top - (top - groundY) * t; cx += (r() - 0.5) * 4.5 * (1 - t * 0.5); cz += (r() - 0.5) * 4.5 * (1 - t * 0.5); pts.push(new THREE.Vector3(cx, y, cz)); }
    const path = new THREE.CurvePath(); for (let i = 0; i < pts.length - 1; i++) path.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
    this.bolt = new THREE.Mesh(new THREE.TubeGeometry(path, 60, 0.22, 4, false), this.boltMat); this.bolt.userData.noAO = true; this.bolt.renderOrder = 4; this.scene.add(this.bolt);
  }

  // dt: giây; t: thời gian; camera + focus: để mây không che chỗ đang xem, mưa đi theo camera; heightAt: độ cao mặt đất
  update(dt, t, camera, focus, heightAt, nightFactor, sunElev = 0.5) {
    const s = this.state, tg = this.target, k = 1 - Math.exp(-dt / 0.9);
    for (const key of KEYS) s[key] += (tg[key] - s[key]) * k;
    SWAY.time.value = t; SWAY.wind.value = this.reduceMotion ? 0 : s.wind;

    // mây: hiện dần theo độ phủ; mờ đi khi ở sát camera hoặc chắn giữa camera và chỗ đang xem
    const wv = this.windDir, speed = (1.2 + s.wind * 5) * (this.reduceMotion ? 0 : 1);
    const golden = smooth(0.42, 0.04, sunElev) * (1 - nightFactor) * (1 - s.dark);
    const light = THREE.MathUtils.lerp(1, 0.2, nightFactor) * (1 - 0.15 * s.dark) * (0.72 + 0.28 * smooth(-0.04, 0.22, sunElev));   // chiều tối mây sẫm lại theo trời
    const cTop = new THREE.Color('#F4F6F9').lerp(new THREE.Color('#6B727D'), s.dark).lerp(new THREE.Color('#FFB27A'), golden * 0.55).multiplyScalar(light);
    const cBot = cTop.clone().multiplyScalar(0.72 + 0.1 * golden);
    const v = new THREE.Vector3(), camDist = camera.position.distanceTo(focus);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), im = this.cloudMesh, al = this.cloudAlpha.array;
    this.cloudU.uTop.value.copy(cTop); this.cloudU.uBot.value.copy(cBot);
    this.clouds.forEach((c, ci) => {
      c.pos.x += wv.x * speed * dt; c.pos.z += wv.y * speed * dt;
      // mây trôi vòng quanh chỗ đang xem, ra khỏi vùng thì quay lại phía bên kia
      if (c.pos.x - focus.x > 230) c.pos.x -= 460; if (c.pos.x - focus.x < -230) c.pos.x += 460;
      if (c.pos.z - focus.z > 170) c.pos.z -= 340; if (c.pos.z - focus.z < -170) c.pos.z += 340;
      const active = c.rank < s.cover, dCam = c.pos.distanceTo(camera.position);
      v.copy(c.pos).project(camera);
      const centre = Math.hypot(v.x, v.y * 0.85), inFront = v.z < 1 && dCam < camDist + 40;
      const block = inFront ? 1 - smooth(0.25, 0.7, centre) : 0, near = 1 - smooth(60, 150, dCam);
      const want = active ? (1 - 0.7 * block) * (1 - 0.95 * near) * (0.85 + 0.15 * s.dark) : 0;
      c.op += (want - c.op) * (1 - Math.exp(-dt / 0.6)); c.visible = c.op > 0.01;
      c.puffs.forEach((q, k) => { const vis = c.visible ? 1 : 0; M.compose(P.set(c.pos.x + q.x, c.pos.y + q.y, c.pos.z + q.z), Q, S.set(q.sc * vis, q.sc * 0.8 * vis, 1)); im.setMatrixAt(c.start + k, M); al[c.start + k] = c.op; });
      const cast = active && s.cover > 0.5 && c.op > 0.2 ? c.s0 : 0; M.compose(c.pos, Q, S.set(cast, cast, cast)); this.cloudShadow.setMatrixAt(ci, M);
    });
    im.instanceMatrix.needsUpdate = true; this.cloudAlpha.needsUpdate = true; this.cloudShadow.instanceMatrix.needsUpdate = true;
    // sương mù: các lớp mỏng trôi sát mặt đất
    const mistA = smooth(1.6, 4.2, s.fog);
    for (const [i, m] of this.mist.entries()) {
      m.visible = mistA > 0.01; m.material.opacity = mistA * (0.42 - i * 0.08);
      m.material.color.copy(this.scene.fog ? this.scene.fog.color : new THREE.Color('#E9EEF3')).multiplyScalar(1.08);
      m.position.x = focus.x; m.position.z = focus.z - 6;
      m.material.map.offset.set((t * 0.004 * (i + 1) + focus.x / 420 * (5 + i)) % 1, (t * 0.002 + -focus.z / 300 * (4 + i)) % 1);
    }

    // mưa
    const rainA = s.rain * this.rainScale;
    this.rain.visible = rainA > 0.02;
    if (this.rain.visible) {
      const U = this.rainU; U.uTime.value = t; U.uCenter.value.copy(focus); U.uWind.value.set(wv.x * s.wind, wv.y * s.wind);
      U.uOpacity.value = 0.62 * Math.min(1, s.rain * 1.3); U.uColor.value.set('#C4D3E2').lerp(new THREE.Color('#5E6C7E'), nightFactor);
      U.uSpeed.value = this.reduceMotion ? 12 : 46;
      this.rain.geometry.setDrawRange(0, Math.floor(this.N * rainA) * 2);
    }
    // mặt đường ướt bóng lên, đất sẫm lại
    for (const m of surfaces.roads) m.roughness = 0.95 - 0.6 * s.wet;
    if (surfaces.terrain) surfaces.terrain.color.setScalar(1 - 0.2 * s.wet);

    // chớp: tối đa 2 lần lóe trong 0,3 giây, cách nhau ít nhất 4,5 giây (dưới ngưỡng 3 lần mỗi giây)
    s.flash = 0;
    if (s.lightning > 0.6 && this.flashesEnabled) {
      this.nextFlash -= dt;
      if (this.nextFlash <= 0) {
        this.flashT = 0; this.nextFlash = 4.5 + this.rand() * 5;
        const a = this.rand() * Math.PI * 2, d = 25 + this.rand() * 70, bx = focus.x + Math.cos(a) * d, bz = focus.z + Math.sin(a) * d;
        this._makeBolt(bx, bz, heightAt(bx, bz));
      }
    }
    if (this.flashT >= 0) {
      this.flashT += dt; const f = this.flashT;
      const pulse = (c, w, amp) => Math.max(0, 1 - Math.abs(f - c) / w) * amp;
      s.flash = Math.max(pulse(0.05, 0.06, 1), pulse(0.2, 0.08, 0.7));
      this.boltMat.opacity = f < 0.3 ? 1 : 0; if (this.bolt) this.bolt.visible = f < 0.3;
      if (f > 0.35) { this.flashT = -1; this.boltMat.opacity = 0; if (this.bolt) this.bolt.visible = false; }
    }
    return s;
  }
}
const smooth = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
