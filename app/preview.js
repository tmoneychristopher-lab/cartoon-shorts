// Three.js scene preview: loads a GLB/GLTF character (keeps its materials, textures, rig and animation clips),
// reports what the file contains, plays its animation, and moves the camera the way each scene asks.
import * as THREE from 'three'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'; import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
export class Stage {
  constructor(el) { this.el = el; this.r = new THREE.WebGLRenderer({ antialias: true }); this.r.setPixelRatio(Math.min(2, devicePixelRatio)); this.r.outputColorSpace = THREE.SRGBColorSpace; this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.shadowMap.enabled = true;
    el.prepend(this.r.domElement); this.scene = new THREE.Scene(); this.scene.background = new THREE.Color('#1b2140'); this.scene.fog = new THREE.Fog('#1b2140', 18, 60);
    this.cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 200); this.cam.position.set(0, 1.6, 6); this.ctl = new OrbitControls(this.cam, this.r.domElement); this.ctl.target.set(0, 1, 0); this.ctl.enableDamping = true;
    this.scene.add(new THREE.HemisphereLight('#cfe0ff', '#3a2f28', 1.2)); const sun = new THREE.DirectionalLight('#fff1dc', 2.2); sun.position.set(4, 8, 5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); this.scene.add(sun);
    const g = new THREE.Mesh(new THREE.CircleGeometry(30, 64), new THREE.MeshStandardMaterial({ color: '#3a4166', roughness: 0.95 })); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; this.scene.add(g);
    this.clock = new THREE.Clock(); this.mixer = null; this.root = null; this.shot = null; this.t0 = 0;
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(el); this.resize(); this.r.setAnimationLoop(() => this.frame()); }
  resize() { const w = this.el.clientWidth, h = this.el.clientHeight || w * 9 / 16; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  clear() { if (this.root) { this.scene.remove(this.root); this.root.traverse((o) => { o.geometry?.dispose?.(); }); } this.root = null; this.mixer = null; }
  frame() { const dt = this.clock.getDelta(); this.mixer?.update(dt); if (this.idle) this.idle(this.clock.elapsedTime);
    if (this.shot) { const u = Math.min(1, (performance.now() - this.t0) / (this.shot.seconds * 1000)); const e = u * u * (3 - 2 * u); const a = this.shot.from, b = this.shot.to; this.cam.position.set(a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e); this.ctl.target.set(0, this.shot.look, 0); if (u >= 1) this.shot = null; }
    this.ctl.update(); this.r.render(this.scene, this.cam); }
  // camera moves per scene type, framed on the character's height
  playCamera(kind = 'medium', seconds = 4) { const h = this.height || 1.8; const M = { wide: [[-2, h * 1.2, 9], [2, h * 1.1, 8], h * 0.5], medium: [[-0.8, h * 0.8, 4.2], [0.8, h * 0.8, 3.8], h * 0.6], close: [[0.3, h * 0.9, 2.2], [-0.2, h * 0.9, 1.8], h * 0.85],
      low: [[0.5, h * 0.15, 3.2], [-0.5, h * 0.2, 2.9], h * 0.75], high: [[0, h * 2.4, 4.5], [0.6, h * 2.1, 4], h * 0.4], orbit: [[-3.5, h * 0.9, 3], [3.5, h * 0.9, 3], h * 0.6] }; const m = M[kind] || M.medium;
    this.shot = { from: m[0], to: m[1], look: m[2], seconds }; this.t0 = performance.now(); }
  async loadGlb(url) { this.clear(); this.idle = null; const gltf = await new GLTFLoader().loadAsync(url); const root = gltf.scene; const info = { meshes: 0, skinned: 0, bones: 0, materials: new Set(), textures: 0, animations: gltf.animations.map((a) => ({ name: a.name || 'clip', seconds: +a.duration.toFixed(2) })) };
    root.traverse((o) => { if (o.isMesh) { info.meshes++; o.castShadow = true; const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach((m) => { info.materials.add(m.name || m.uuid); ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap'].forEach((k) => { if (m[k]) info.textures++; }); }); } if (o.isSkinnedMesh) info.skinned++; if (o.isBone) info.bones++; });
    const box = new THREE.Box3().setFromObject(root); const size = box.getSize(new THREE.Vector3()); const s = size.y > 0 ? 1.8 / size.y : 1; root.scale.setScalar(s); box.setFromObject(root); root.position.y -= box.min.y; root.position.x -= (box.min.x + box.max.x) / 2; root.position.z -= (box.min.z + box.max.z) / 2;
    this.scene.add(root); this.root = root; this.height = 1.8; if (gltf.animations.length) { this.mixer = new THREE.AnimationMixer(root); this.mixer.clipAction(gltf.animations[0]).play(); }
    const problems = []; if (!info.meshes) problems.push('no visible meshes'); if (!info.skinned) problems.push('not rigged (no skinned mesh) — it can be posed only as a whole'); if (!info.animations.length) problems.push('no animation clips');
    return { ...info, materials: info.materials.size, heightOriginal: +size.y.toFixed(2), problems }; }
  playClip(i) { if (!this.mixer || !this.root) return; this.mixer.stopAllAction(); const clips = this.mixer._root ? this.lastClips : null; }
  // an original stand-in character built from shapes, with a simple idle/walk-in-place animation (until a GLB is uploaded)
  placeholder(colors = { body: '#22c55e', skin: '#f1c9a0' }) { this.clear(); const g = new THREE.Group(); const mat = (c, r = 0.6) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.6, 8, 16), mat(colors.body)); body.position.y = 0.95; const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 32, 16), mat(colors.skin, 0.5)); head.position.y = 1.62;
    const eyeM = mat('#141414', 0.2); const eL = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), eyeM), eR = eL.clone(); eL.position.set(-0.09, 1.66, 0.25); eR.position.set(0.09, 1.66, 0.25);
    const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.45, 6, 12), mat('#2c3446')), legR = legL.clone(); legL.position.set(-0.13, 0.33, 0); legR.position.set(0.13, 0.33, 0);
    const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.45, 6, 12), mat(colors.body)), armR = armL.clone(); armL.position.set(-0.42, 1.05, 0); armR.position.set(0.42, 1.05, 0);
    [body, head, legL, legR, armL, armR].forEach((m) => (m.castShadow = true)); g.add(body, head, eL, eR, legL, legR, armL, armR); this.scene.add(g); this.root = g; this.height = 1.8;
    this.idle = (t) => { const s = Math.sin(t * 4); legL.rotation.x = s * 0.5; legR.rotation.x = -s * 0.5; armL.rotation.x = -s * 0.6; armR.rotation.x = s * 0.6; g.position.y = Math.abs(Math.sin(t * 4)) * 0.04; head.rotation.y = Math.sin(t * 0.8) * 0.3; }; }
  dispose() { this.r.setAnimationLoop(null); this.ro.disconnect(); this.r.dispose(); }
}
