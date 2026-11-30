// Camera điện ảnh: điều khiển bằng chuột/chạm, bay theo vòng cung giữa các góc quay, luôn ở trên mặt đất.
import * as THREE from 'three';
import { MapControls } from 'three/examples/jsm/controls/MapControls.js';

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class Rig {
  constructor(camera, dom, { heightAt, bounds, reduceMotion = false }) {
    this.camera = camera; this.heightAt = heightAt; this.bounds = bounds; this.reduceMotion = reduceMotion; this.dom = dom;
    this.zoom = null; this._ray = new THREE.Raycaster(); this._plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    // Cuộn chuột: thu phóng mượt về phía con trỏ. Gắn trước MapControls để chặn bước nhảy giật cục của nó
    // (MapControls vẫn lo kéo, xoay và chụm hai ngón trên màn hình cảm ứng).
    dom.addEventListener('wheel', (e) => {
      e.preventDefault(); e.stopImmediatePropagation();
      if (this.flight) this.stopFlight(); if (this.onUserInput) this.onUserInput();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1, dy = clamp(e.deltaY * unit, -260, 260);
      const c = this.controls, from = this.zoom ? this.zoom.goal : this.shot().dist;
      this.zoom = { goal: clamp(from * Math.exp(dy * 0.0017), c.minDistance, c.maxDistance), point: this._groundAt(e.clientX, e.clientY) };
    }, { passive: false });
    const c = this.controls = new MapControls(camera, dom);
    c.enableDamping = true; c.dampingFactor = 0.075; c.screenSpacePanning = false;
    c.minDistance = 16; c.maxDistance = 560; c.minPolarAngle = 0.12; c.maxPolarAngle = 1.36;
    c.zoomToCursor = true; c.rotateSpeed = 0.55; c.zoomSpeed = 0.9;
    this.flight = null; this.orbit = 0; this.onUserInput = null;
    const user = () => { this.zoom = null; if (this.flight) this.stopFlight(); if (this.onUserInput) this.onUserInput(); };
    dom.addEventListener('pointerdown', user);
  }
  // điểm trên mặt phẳng ngang qua tâm nhìn, nằm dưới con trỏ
  _groundAt(cx, cy) {
    const r = this.dom.getBoundingClientRect(); if (!r.width || !r.height) return null;
    this._ray.setFromCamera(new THREE.Vector2((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), this.camera);
    this._plane.constant = -this.controls.target.y; const p = new THREE.Vector3();
    return this._ray.ray.intersectPlane(this._plane, p) && p.distanceTo(this.controls.target) < 1500 ? p : null;
  }
  get target() { return this.controls.target; }
  shot() {
    const off = this.camera.position.clone().sub(this.controls.target), d = off.length();
    return { target: this.controls.target.clone(), dist: d, polar: Math.acos(clamp(off.y / d, -1, 1)), az: Math.atan2(off.x, off.z) };
  }
  apply(s) {
    const sp = Math.sin(s.polar);
    this.camera.position.set(s.target.x + s.dist * sp * Math.sin(s.az), s.target.y + s.dist * Math.cos(s.polar), s.target.z + s.dist * sp * Math.cos(s.az));
    this.controls.target.copy(s.target); this.camera.lookAt(s.target);
  }
  // bay tới góc quay mới; quãng xa thì vút lên cao giữa đường như cảnh quay trên truyền hình
  flyTo(to, { duration, onDone } = {}) {
    this.zoom = null; const from = this.shot(), d = from.target.distanceTo(to.target);
    const dur = this.reduceMotion ? 0 : (duration ?? clamp(1.25 + d / 75 + Math.abs(from.dist - to.dist) / 260, 1.25, 3.4));
    this.flight = { from, to: { ...to, target: to.target.clone() }, t: 0, dur, lift: Math.min(130, d * 0.55), dAz: wrap(to.az - from.az), onDone };
    this.controls.enabled = false;
    if (dur === 0) this._finish();
  }
  stopFlight() { this.flight = null; this.controls.enabled = true; }
  stopZoom() { this.zoom = null; }
  get flying() { return !!this.flight; }
  _finish() { const f = this.flight; this.apply(f.to); this.flight = null; this.controls.enabled = true; this.controls.update(); if (f.onDone) f.onDone(); }
  update(dt) {
    if (this.flight) {
      const f = this.flight; f.t += dt / f.dur;
      if (f.t >= 1) this._finish();
      else {
        const e = ease(f.t), arc = Math.sin(Math.PI * f.t);
        this.apply({ target: f.from.target.clone().lerp(f.to.target, e), dist: lerp(f.from.dist, f.to.dist, e) + f.lift * arc,
          polar: Math.max(0.15, lerp(f.from.polar, f.to.polar, e) - 0.2 * arc * Math.min(1, f.lift / 60)), az: f.from.az + f.dAz * e });
      }
    } else {
      if (this.zoom) {   // tiến dần tới khoảng cách mong muốn, giữ điểm dưới con trỏ đứng yên trên màn hình
        const z = this.zoom, d = this.camera.position.distanceTo(this.controls.target), nd = this.reduceMotion ? z.goal : d + (z.goal - d) * (1 - Math.exp(-dt / 0.12)), k = nd / d, P = z.point || this.controls.target.clone();
        this.camera.position.sub(P).multiplyScalar(k).add(P); this.controls.target.sub(P).multiplyScalar(k).add(P);
        if (Math.abs(nd - z.goal) < 0.02 * z.goal + 0.02) this.zoom = null;
      }
      if (this.orbit && !this.reduceMotion) { const s = this.shot(); s.az += this.orbit * dt; this.apply(s); }
      this.controls.update();
    }
    const t = this.controls.target, b = this.bounds, cx = clamp(t.x, b.x0, b.x1), cz = clamp(t.z, b.z0, b.z1);
    if (cx !== t.x || cz !== t.z) { this.camera.position.x += cx - t.x; this.camera.position.z += cz - t.z; t.x = cx; t.z = cz; }
    const g = this.heightAt(this.camera.position.x, this.camera.position.z) + 3.5;
    if (this.camera.position.y < g) { this.camera.position.y = g; this.camera.lookAt(t); }
  }
}
