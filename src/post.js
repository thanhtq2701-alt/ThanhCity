// Hậu kỳ hình ảnh: bóng tối tiếp xúc (AO), ánh sáng tỏa (bloom), chỉnh màu, khử răng cưa. Có 3 mức chất lượng.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';

// mức Vừa khử răng cưa bằng SMAA (sau bước chỉnh màu) thay cho MSAA 4 lớp: MSAA trên bộ đệm half-float quá nặng với card tích hợp,
// SMAA cho hình gần như y hệt mà nhanh hơn khoảng 30–45% (đo trên Intel Iris Xe, 07/12/2026)
export const QUALITY = {
  high:   { label: 'Cao',  pr: 2,   shadow: 4096, ao: true,  bloom: true,  msaa: 4, rain: 1 },
  medium: { label: 'Vừa',  pr: 1.5, shadow: 2048, ao: false, bloom: true,  msaa: 0, smaa: true, rain: 0.7 },
  low:    { label: 'Thấp', pr: 1,   shadow: 1024, ao: false, bloom: false, msaa: 0, rain: 0.45 },
};

export class Post {
  constructor(renderer, scene, camera) { this.renderer = renderer; this.scene = scene; this.camera = camera; this.composer = null; this.name = null; this.scale = 1; }
  setQuality(name, w, h) {
    this.dispose(); const q = QUALITY[name]; this.q = q; this.name = name; this.scale = 1;
    const pr = Math.min(window.devicePixelRatio || 1, q.pr); this.pr = pr;
    this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h, false);
    if (!q.ao && !q.bloom) return;
    const rt = new THREE.WebGLRenderTarget(Math.floor(w * pr), Math.floor(h * pr), { type: THREE.HalfFloatType, samples: q.msaa });
    const c = this.composer = new EffectComposer(this.renderer, rt); c.setPixelRatio(pr); c.setSize(w, h);
    c.addPass(new RenderPass(this.scene, this.camera));
    if (q.ao) {
      const ao = this.ao = new GTAOPass(this.scene, this.camera, w, h);
      ao.blendIntensity = 0.9;
      ao.updateGtaoMaterial({ radius: 1.8, distanceExponent: 1.5, thickness: 1.4, scale: 1.0, samples: 12, distanceFallOff: 1.0 });
      ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 12 });
      // mây, tia chớp, vùng bấm chọn không tạo bóng tối tiếp xúc
      const base = ao.overrideVisibility.bind(ao);
      ao.overrideVisibility = function () { base(); this.scene.traverse((o) => { if (o.userData && o.userData.noAO) o.visible = false; }); };
      c.addPass(ao);
    }
    if (q.bloom) { this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.25, 0.55, 2.6); c.addPass(this.bloom); }
    c.addPass(new OutputPass());
    if (q.smaa) c.addPass(new SMAAPass(w * pr, h * pr));
  }
  // độ phân giải 3D (1, 0,85, 0,75) khi máy chậm ở mức Thấp: chỉ đổi số điểm ảnh bên trong canvas, kích thước hiển thị và chữ, nút HTML giữ nguyên
  setScale(s, w, h) { this.scale = s; this.pr = Math.min(window.devicePixelRatio || 1, this.q.pr) * s; this.renderer.setPixelRatio(this.pr); this.renderer.setSize(w, h, false);
    if (this.composer) { this.composer.setPixelRatio(this.pr); this.composer.setSize(w, h); } }
  resize(w, h) { this.renderer.setSize(w, h, false); if (this.composer) this.composer.setSize(w, h); }
  render(dt, look) {
    if (this.bloom) { this.bloom.strength = look.bloomStrength; this.bloom.threshold = look.bloomThreshold; }
    if (this.composer) this.composer.render(dt); else this.renderer.render(this.scene, this.camera);
  }
  dispose() {
    if (this.composer) { for (const p of this.composer.passes) if (p.dispose) p.dispose(); this.composer.renderTarget1.dispose(); this.composer.renderTarget2.dispose(); }
    this.composer = null; this.ao = null; this.bloom = null;
  }
}
