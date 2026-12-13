// Taowak Studio world: Medieval castle — detailed PBR. Characters are cards drawn by main.js.
import './font.js';
import * as THREE from './lib/three.module.js';
import * as P from './paint.js';
import { mergeGeometries, mergeVertices } from './jsm/BufferGeometryUtils.js';
import { RoomEnvironment } from './jsm/RoomEnvironment.js';
import { EXRLoader } from './jsm/EXRLoader.js';

export const scene = new THREE.Scene();
const cv = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); fn(g, w, h); return c; };
const ctex = (c, rx = 1, ry = 1, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t; };
const R = P.rng(11);
const FONT = 'Lilita';
// value noise / fbm for textures + displacement
const hash2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vnoise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
const fbm = (x, y, o = 4) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= 0.5; } return s; };
// height canvas -> normal map texture
const normalFrom = (hc, k = 2) => { const w = hc.width, h = hc.height, src = hc.getContext('2d').getImageData(0, 0, w, h).data; return cv(w, h, (g) => { const img = g.createImageData(w, h), d = img.data; const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = (H(x + 1, y) - H(x - 1, y)) * k, dy = (H(x, y + 1) - H(x, y - 1)) * k; const l = Math.hypot(dx, dy, 1); const i = (y * w + x) * 4; d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255; } g.putImageData(img, 0, 0); }); };
const noiseCanvas = (w, h, sc, oct, fn) => cv(w, h, (g) => { const img = g.createImageData(w, h), d = img.data; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const n = fbm(x / sc, y / sc, oct); const [r, gg, b] = fn(n, x, y); const i = (y * w + x) * 4; d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = 255; } g.putImageData(img, 0, 0); });
const std = (o) => new THREE.MeshStandardMaterial(o);
const phys = (o) => new THREE.MeshPhysicalMaterial(o);
export const toon = (o) => std({ roughness: 0.7, ...o }); // compatibility name
export const add = (geo, mat, x = 0, y = 0, z = 0, parent = scene, opts = {}) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = opts.cast ?? true; m.receiveShadow = opts.recv ?? true; parent.add(m); return m; };
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (r0, r1, h, n = 16) => new THREE.CylinderGeometry(r0, r1, h, n);
const tbox = (w, h, d, t = 2) => { const g = box(w, h, d), uv = g.attributes.uv; const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / t, uv.getY(i) * dims[f][1] / t); } return g; };
const fitText = (g, text, maxW, size) => { let fs = size; g.font = `${fs}px ${FONT}`; while (g.measureText(text).width > maxW) { fs *= 0.94; g.font = `${fs}px ${FONT}`; } return fs; };
// batch: merge many static parts into one mesh per material
class Batch { constructor() { this.g = []; } add(geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, col = null) { let g = geo.index ? geo.toNonIndexed() : geo.clone(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz)); g.applyMatrix4(m); const c = new THREE.Color(col ?? '#ffffff'); const n = g.attributes.position.count, ca = new Float32Array(n * 3); for (let i = 0; i < n; i++) { ca[i * 3] = c.r; ca[i * 3 + 1] = c.g; ca[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(ca, 3)); this.g.push(g); return this; }
  addM(geo, matrix, col) { let g = geo.index ? geo.toNonIndexed() : geo.clone(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); g.applyMatrix4(matrix); const c = new THREE.Color(col ?? '#ffffff'); const n = g.attributes.position.count, ca = new Float32Array(n * 3); for (let i = 0; i < n; i++) { ca[i * 3] = c.r; ca[i * 3 + 1] = c.g; ca[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(ca, 3)); this.g.push(g); return this; }
  build(mat, parent = scene, opts = {}) { if (!this.g.length) return null; mat.vertexColors = true; const m = new THREE.Mesh(mergeGeometries(this.g), mat); m.castShadow = opts.cast ?? true; m.receiveShadow = true; parent.add(m); return m; } }

// ---------- textures ----------
const TX = {};
{ // asphalt (u across road, v along; one tile = 6 m of road)
  const hc = noiseCanvas(256, 512, 3, 3, (n, x, y) => { const s = hash2(x, y) > 0.82 ? 60 : 0; const v = n * 150 + s; return [v, v, v]; });
  TX.asphaltN = ctex(normalFrom(hc, 3), 1, 1, false);
  TX.asphalt = ctex(cv(512, 1024, (g, w, h) => { const base = noiseCanvas(256, 512, 40, 4, (n, x, y) => { const s = hash2(x * 1.3, y * 0.7); const v = 58 + n * 26 + (s > 0.9 ? 22 : s < 0.05 ? -14 : 0); return [v, v, v + 3]; }); g.drawImage(base, 0, 0, w, h);
    // tyre-polished lanes + oil
    for (const lx of [0.27, 0.73]) { const gr = g.createLinearGradient(w * (lx - 0.12), 0, w * (lx + 0.12), 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, 'rgba(20,20,24,0.28)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
    g.fillStyle = 'rgba(15,15,18,0.35)'; for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(w * (0.25 + R() * 0.5), R() * h, 10 + R() * 16, 30 + R() * 50, 0, 0, 7); g.fill(); }
    // cracks + patch
    g.strokeStyle = 'rgba(18,18,22,0.75)'; g.lineWidth = 2; for (let i = 0; i < 6; i++) { g.beginPath(); let x = R() * w, y = R() * h; g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (R() - 0.5) * 30; y += R() * 26; g.lineTo(x, y); } g.stroke(); }
    g.fillStyle = 'rgba(30,30,34,0.6)'; g.fillRect(w * 0.55, h * 0.62, w * 0.2, h * 0.12);
    // markings (slightly worn)
    const worn = (x0, wd, col, dash) => { for (let y = 0; y < h; y += 2) { if (dash && (y % 340) > 200) continue; const a = 0.75 + 0.25 * vnoise(x0 * 0.1, y * 0.05); g.fillStyle = col.replace('A', a.toFixed(2)); g.fillRect(x0, y, wd, 2); } };
    worn(14, 12, 'rgba(240,238,228,A)', false); worn(w - 26, 12, 'rgba(240,238,228,A)', false); worn(w / 2 - 15, 10, 'rgba(242,190,40,A)', false); worn(w / 2 + 5, 10, 'rgba(242,190,40,A)', false); }), 1, 1);
  TX.gravel = ctex(noiseCanvas(256, 256, 6, 3, (n, x, y) => { const s = hash2(x, y); const v = 120 + n * 60 + (s > 0.7 ? 40 : -20); return [v, v * 0.94, v * 0.85]; }), 1, 1);
  TX.gravelN = ctex(normalFrom(noiseCanvas(256, 256, 2, 2, (n) => [n * 255, 0, 0]), 4), 1, 1, false);
  TX.grass = ctex(noiseCanvas(512, 512, 30, 5, (n, x, y) => { const b = hash2(x, y); const g2 = 105 + n * 70 + (b > 0.6 ? 16 : -8); return [g2 * 0.62 + (n > 0.62 ? 26 : 0), g2 * 0.92, g2 * 0.42]; }), 1, 1);
  TX.grassN = ctex(normalFrom(noiseCanvas(256, 256, 1.6, 2, (n) => [n * 255, 0, 0]), 2), 1, 1, false);
  TX.rock = ctex(cv(512, 512, (g, w, h) => { g.drawImage(noiseCanvas(256, 256, 22, 5, (n, x, y) => { const st = Math.sin(y * 0.18 + n * 6) * 0.5 + 0.5; const v = 105 + n * 70 + st * 18; return [v * 1.02, v * 0.95, v * 0.86]; }), 0, 0, w, h); g.strokeStyle = 'rgba(40,32,28,0.55)'; g.lineWidth = 2.5; for (let i = 0; i < 18; i++) { g.beginPath(); let x = R() * w, y = 0; g.moveTo(x, y); while (y < h) { x += (R() - 0.5) * 34; y += 14 + R() * 30; g.lineTo(x, y); } g.stroke(); } }), 1, 1);
  TX.rockN = ctex(normalFrom(noiseCanvas(256, 256, 10, 5, (n, x, y) => [Math.min(255, n * 255 + Math.sin(y * 0.2) * 30), 0, 0]), 5), 1, 1, false);
  TX.planks = ctex(cv(512, 512, (g, w) => { for (let i = 0; i < 8; i++) { const base = [[150, 98, 56], [138, 88, 50], [160, 108, 62], [128, 82, 46]][i % 4]; for (let x = 0; x < w; x += 2) { const n = vnoise(x * 0.02, i * 7) * 0.5 + vnoise(x * 0.3, i * 3) * 0.15; g.fillStyle = `rgb(${base[0] * (0.8 + n)},${base[1] * (0.8 + n)},${base[2] * (0.8 + n)})`; g.fillRect(x, i * 64, 2, 64); } g.fillStyle = 'rgba(40,20,8,0.7)'; g.fillRect(0, i * 64, w, 3); g.fillRect(((i * 197) % w), i * 64, 3, 64); } }), 1, 1);
  TX.planksN = ctex(normalFrom(cv(256, 256, (g, w) => { g.fillStyle = '#888'; g.fillRect(0, 0, w, w); g.fillStyle = '#222'; for (let i = 0; i < 8; i++) { g.fillRect(0, i * 32, w, 2); g.fillRect(((i * 97) % w), i * 32, 2, 32); } }), 3), 1, 1, false);
  TX.siding = ctex(cv(256, 256, (g, w) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, w); for (let y = 0; y < w; y += 32) { const gr = g.createLinearGradient(0, y, 0, y + 32); gr.addColorStop(0, '#d8d8d8'); gr.addColorStop(0.15, '#ffffff'); gr.addColorStop(1, '#e8e8e8'); g.fillStyle = gr; g.fillRect(0, y, w, 32); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, y + 30, w, 2); } }), 1, 1);
  TX.sidingN = ctex(normalFrom(cv(64, 64, (g, w) => { for (let y = 0; y < w; y += 8) { const gr = g.createLinearGradient(0, y, 0, y + 8); gr.addColorStop(0, '#202020'); gr.addColorStop(1, '#f0f0f0'); g.fillStyle = gr; g.fillRect(0, y, w, 8); } }), 2), 1, 1, false);
  TX.brick = ctex(cv(256, 256, (g, w) => { g.fillStyle = '#c9bfb0'; g.fillRect(0, 0, w, w); for (let r = 0; r < 16; r++) for (let c = 0; c < 9; c++) { const x = c * 32 - (r % 2) * 16, y = r * 16; const t = 0.85 + hash2(r, c) * 0.3; g.fillStyle = `rgb(${168 * t},${86 * t},${62 * t})`; g.fillRect(x + 1, y + 1, 30, 14); } }), 1, 1);
  TX.brickN = ctex(normalFrom(cv(256, 256, (g, w) => { g.fillStyle = '#333'; g.fillRect(0, 0, w, w); g.fillStyle = '#ddd'; for (let r = 0; r < 16; r++) for (let c = 0; c < 9; c++) g.fillRect(c * 32 - (r % 2) * 16 + 2, r * 16 + 2, 28, 12); }), 2), 1, 1, false);
  TX.tiles = ctex(cv(256, 256, (g, w) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, w); for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { const x = c * 32 + (r % 2) * 16, y = r * 32; const gr = g.createLinearGradient(0, y, 0, y + 32); gr.addColorStop(0, '#c8c8c8'); gr.addColorStop(1, '#ffffff'); g.fillStyle = gr; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 32, y); g.lineTo(x + 32, y + 26); g.quadraticCurveTo(x + 16, y + 36, x, y + 26); g.fill(); } }), 1, 1);
  TX.tilesN = ctex(normalFrom(cv(128, 128, (g, w) => { for (let r = 0; r < 8; r++) { const gr = g.createLinearGradient(0, r * 16, 0, r * 16 + 16); gr.addColorStop(0, '#202020'); gr.addColorStop(1, '#ffffff'); g.fillStyle = gr; g.fillRect(0, r * 16, w, 16); } }), 3), 1, 1, false);
  TX.metalN = ctex(normalFrom(noiseCanvas(128, 128, 1.2, 1, (n) => [n * 255, 0, 0]), 0.6), 1, 1, false);
  TX.bark = ctex(noiseCanvas(128, 256, 4, 4, (n, x) => { const v = 70 + n * 60 + Math.sin(x * 0.5) * 12; return [v, v * 0.72, v * 0.5]; }), 1, 1);
  TX.velvet = ctex(cv(256, 256, (g, w) => { for (let x = 0; x < w; x += 2) { const t = 0.5 + 0.5 * Math.sin(x * 0.12); g.fillStyle = `rgb(${60 + t * 40},${30 + t * 20},${100 + t * 60})`; g.fillRect(x, 0, 2, w); } }), 1, 1);
  TX.woodPol = ctex(noiseCanvas(256, 256, 30, 4, (n, x, y) => { const r = Math.sin((x + n * 90) * 0.12) * 0.5 + 0.5; const v = 0.7 + r * 0.25; return [128 * v, 80 * v, 50 * v]; }), 1, 1);
}

// ---------- materials ----------
const C = {
  asphalt: std({ map: TX.asphalt, normalMap: TX.asphaltN, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.92 }),
  gravel: std({ map: TX.gravel, normalMap: TX.gravelN, roughness: 1 }), grass: std({ map: TX.grass, normalMap: TX.grassN, roughness: 0.95 }),
  rock: std({ map: TX.rock, normalMap: TX.rockN, normalScale: new THREE.Vector2(1.4, 1.4), roughness: 0.95 }),
  steel: std({ color: '#c9ced4', metalness: 0.85, roughness: 0.38, normalMap: TX.metalN }), galv: std({ color: '#b8bec4', metalness: 0.75, roughness: 0.5, normalMap: TX.metalN }),
  chrome: std({ color: '#ffffff', metalness: 1, roughness: 0.08 }), black: std({ color: '#141416', roughness: 0.55 }), blackGloss: phys({ color: '#0c0c0e', roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 }),
  rubber: std({ color: '#1c1c1f', roughness: 0.9 }), plastic: std({ color: '#26272b', roughness: 0.75 }), white: std({ color: '#f2f0ea', roughness: 0.6 }),
  wood: std({ map: TX.planks, normalMap: TX.planksN, roughness: 0.75, color: '#c89a70' }), woodDk: std({ color: '#5a3820', roughness: 0.7 }), bark: std({ map: TX.bark, roughness: 0.95 }),
  glass: phys({ color: '#d4dde3', roughness: 0.03, metalness: 0.05, transparent: true, opacity: 0.26, depthWrite: false, envMapIntensity: 0.9, side: THREE.FrontSide }),
  head: phys({ color: '#ffffff', emissive: '#fff4d8', emissiveIntensity: 0.6, roughness: 0.05, clearcoat: 1 }), tail: phys({ color: '#9a1010', emissive: '#ff2a1a', emissiveIntensity: 0.5, roughness: 0.15, clearcoat: 1 }),
  amber: std({ color: '#ffb020', emissive: '#ff9000', emissiveIntensity: 0.4, roughness: 0.3 }),
  glow: new THREE.MeshBasicMaterial({ color: '#fff3c0' }), yellow: std({ color: '#f2b51c', roughness: 0.55 }), red: std({ color: '#c62828', roughness: 0.5 }),
  winDay: phys({ color: '#33475a', roughness: 0.06, metalness: 0.3, envMapIntensity: 1.4 }), winNight: std({ color: '#ffcf70', emissive: '#ffbf50', emissiveIntensity: 1.6 }),
  brass: std({ color: '#e0b050', metalness: 1, roughness: 0.25 }),
};
const paint = (col, rough = 0.32) => phys({ color: col, metalness: 0.35, roughness: rough, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.2 });

// ---------- lights, sky, environment maps ----------
export const hemi = new THREE.HemisphereLight('#ffffff', '#ffffff', 1); scene.add(hemi);
export const sun = new THREE.DirectionalLight('#ffffff', 2); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3; scene.add(sun); scene.add(sun.target);
scene.fog = new THREE.Fog('#ffffff', 30, 300);
export const skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, night: { value: 0 }, sunDir: { value: new THREE.Vector3(0.5, 0.6, 0.3).normalize() } };
export const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({ uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform vec3 top, hor, sunDir; uniform float night; varying vec3 vP;
    float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
    float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
    float fb(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*vn(p); p*=2.03; a*=.5; } return s; }
    void main(){ float h = clamp(vP.y,0.,1.); vec3 c = mix(hor, top, pow(h,.55));
      float sd = max(dot(vP, normalize(sunDir)), 0.); if (night < .5) c += vec3(1.,.85,.6)*(pow(sd,600.)*4. + pow(sd,8.)*.25);
      vec2 q = vP.xz/(vP.y+.12)*1.6; float cl = smoothstep(.52,.78, fb(q*1.3 + vec2(3.,7.))) * smoothstep(.0,.25,vP.y);
      vec3 cc = night > .5 ? vec3(.12,.16,.3) : mix(vec3(1.), vec3(.78,.82,.9), smoothstep(.6,.9,fb(q*2.6)));
      c = mix(c, cc, cl*.85);
      if (night > .5) { vec2 qq = vec2(atan(vP.z, vP.x)*90., vP.y*90.); vec2 id = floor(qq); float s = step(.986, h21(id)) * smoothstep(.0,.15,h) * (1.-cl); vec2 f = fract(qq)-.5; c += s*smoothstep(.2,.0,length(f))*vec3(1.,.95,.85);
        float md = max(dot(vP, normalize(vec3(-.4,.45,-.6))),0.); c += vec3(.9,.92,1.)*smoothstep(.9994,.9997,md) + vec3(.2,.25,.4)*pow(md,40.); }
      gl_FragColor = vec4(c,1.); }` }));
sky.userData.sky = true; scene.add(sky);
export const lamps = [];
export let NIGHT = 0;
export let renderer = null; const ENV = {}; let envName = ''; let PM = null;
const envScene = (top, hor, ground, sunDir, night) => { const sc = new THREE.Scene(); const u = { top: { value: new THREE.Color(top) }, hor: { value: new THREE.Color(hor) }, gnd: { value: new THREE.Color(ground) }, sd: { value: sunDir.clone() }, night: { value: night } };
  sc.add(new THREE.Mesh(new THREE.SphereGeometry(50, 64, 32), new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 top, hor, gnd, sd; uniform float night; varying vec3 vP; void main(){ float h = vP.y; vec3 c = h > 0. ? mix(hor, top, pow(h,.5)) : mix(hor*.6, gnd, smoothstep(0.,.25,-h)); float s = max(dot(vP, normalize(sd)),0.); if (night < .5) c += vec3(1.,.9,.7)*(pow(s,300.)*60. + pow(s,6.)*.6); else { c += vec3(1.,.8,.5)*step(.985, fract(sin(dot(floor(vP.xz*30.), vec2(12.9,78.2)))*43758.5))*step(-.05,-abs(h+.02))*6.; } gl_FragColor = vec4(c,1.); }` }))); return sc; };
export const setRenderer = (r) => { renderer = r; PM = new THREE.PMREMGenerator(r); ENV.room = PM.fromScene(new RoomEnvironment(), 0.04).texture; return Promise.resolve(); };
export const lightHook = (L) => { NIGHT = L.night ? 1 : 0; skyU.night.value = NIGHT; lamps.forEach((l) => (l.intensity = (L.lamp ?? 3) * (l.isSpotLight ? 3 : 1.1)));
  const e = L.env || (L.night ? 'night' : 'park'); if (e !== envName && PM) { if (!ENV[e]) { if (e === 'lobby' || e === 'studio') ENV[e] = ENV.room; else { const az = (L.az ?? 35) * Math.PI / 180, el = (L.el ?? 55) * Math.PI / 180; ENV[e] = PM.fromScene(envScene(L.skyTop, L.skyHor, L.night ? '#101418' : '#5a6048', new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)), L.night ? 1 : 0), 0.02).texture; } } scene.environment = ENV[e]; envName = e; }
  setEnvI(L.envI ?? 1); hemi.intensity = L.hemi * 0.45; sun.intensity = L.sunI * 2.6;
  const az = (L.az ?? 35) * Math.PI / 180, el = (L.el ?? 55) * Math.PI / 180; skyU.sunDir.value.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
  headMat(L.night); };
const headMat = (n) => { C.head.emissiveIntensity = n ? 3.5 : 0.6; C.tail.emissiveIntensity = n ? 2.2 : 0.5; };
let envI = -1; const setEnvI = (v) => { if (v === envI) return; envI = v; scene.traverse((o) => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; ms.forEach((m) => { if (m && m.isMeshStandardMaterial) { if (m.userData.envI0 === undefined) m.userData.envI0 = m.envMapIntensity; m.envMapIntensity = m.userData.envI0 * v; } }); }); };
// =====================================================================================
// JAPAN: dojo + garden (origin), tournament arena (x=200). Castle + Mt Fuji in the distance.
// =====================================================================================
const lathe = (pts, n = 40) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
const matR = (m, rx, ry) => { const c = m.clone(); if (m.map) { c.map = m.map.clone(); c.map.repeat.set(rx, ry); c.map.needsUpdate = true; } if (m.normalMap) { c.normalMap = m.normalMap.clone(); c.normalMap.repeat.set(rx, ry); c.normalMap.needsUpdate = true; } return c; };
// ---------- textures ----------
const woodC = (base, n = 8, w = 512) => cv(w, w, (g) => { const img = g.createImageData(w, w), d = img.data; for (let y = 0; y < w; y++) { const pl = Math.floor(y / (w / n)); const tone = 0.82 + hash2(pl, 3) * 0.3; for (let x = 0; x < w; x++) { const gr = 0.9 + 0.1 * Math.sin((x * 0.05 + fbm(x / 60 + pl * 7, y / 9, 3) * 6) * 3); const k = tone * gr * ((y % (w / n)) < 2 ? 0.55 : 1) * (((x + pl * 97) % w) < 2 ? 0.6 : 1); const i = (y * w + x) * 4; d[i] = base[0] * k; d[i + 1] = base[1] * k; d[i + 2] = base[2] * k; d[i + 3] = 255; } } g.putImageData(img, 0, 0); });
TX.floor = ctex(woodC([196, 150, 98], 10), 3, 3); TX.floorN = ctex(normalFrom(cv(256, 256, (g, w) => { g.fillStyle = '#888'; g.fillRect(0, 0, w, w); g.fillStyle = '#222'; for (let i = 0; i < 10; i++) g.fillRect(0, i * w / 10, w, 2); }), 1.5), 3, 3, false);
TX.darkwood = ctex(woodC([98, 64, 40], 6), 1, 1); TX.cedar = ctex(woodC([150, 104, 66], 6), 1, 1);
TX.shoji = ctex(cv(512, 512, (g, w) => { const pg = g.createLinearGradient(0, 0, 0, w); pg.addColorStop(0, '#f7f1e3'); pg.addColorStop(1, '#efe4cc'); g.fillStyle = pg; g.fillRect(0, 0, w, w); const img = g.getImageData(0, 0, w, w), d = img.data; for (let i = 0; i < d.length; i += 4) { const n = 0.95 + hash2(i, 5) * 0.05; d[i] *= n; d[i + 1] *= n; d[i + 2] *= n; } g.putImageData(img, 0, 0); g.fillStyle = '#5a3a22'; for (let i = 0; i <= 4; i++) g.fillRect(i * w / 4 - 6, 0, 12, w); for (let j = 0; j <= 6; j++) g.fillRect(0, j * w / 6 - 5, w, 10); }), 1, 1);
TX.tatami = ctex(cv(256, 512, (g, w, h) => { g.fillStyle = '#c8c08a'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 3) { g.fillStyle = `rgba(${90 + hash2(y, 1) * 40},${100 + hash2(y, 2) * 30},40,0.25)`; g.fillRect(0, y, w, 1); } g.fillStyle = '#2a2a3a'; g.fillRect(0, 0, 14, h); g.fillRect(w - 14, 0, 14, h); }), 1, 1);
TX.roof = ctex(cv(256, 256, (g, w) => { g.fillStyle = '#4a4e58'; g.fillRect(0, 0, w, w); for (let x = 0; x < w; x += 16) { const gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, 'rgba(0,0,0,0.45)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.15)'); gr.addColorStop(1, 'rgba(0,0,0,0.45)'); g.fillStyle = gr; g.fillRect(x, 0, 16, w); } for (let y = 0; y < w; y += 32) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, y, w, 3); } }), 8, 4);
TX.roofN = ctex(normalFrom(cv(128, 128, (g, w) => { for (let x = 0; x < w; x++) { const v = 128 + 120 * Math.sin(x / 8 * Math.PI); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 1, w); } }), 3), 8, 4, false);
TX.plasterW = ctex(noiseCanvas(256, 256, 40, 4, (n) => { const v = 0.9 + n * 0.12; return [242 * v, 238 * v, 228 * v]; }), 2, 2);
TX.stone = ctex(cv(512, 512, (g, w) => { g.fillStyle = '#7a756c'; g.fillRect(0, 0, w, w); for (let r = 0; r < 8; r++) for (let c = 0; c < 6; c++) { const x = c * 86 + (r % 2) * 43 + hash2(r, c) * 10, y = r * 64; const t = 0.75 + hash2(c, r) * 0.4; g.fillStyle = `rgb(${130 * t},${124 * t},${112 * t})`; g.beginPath(); g.roundRect(x + 3, y + 3, 80, 58, 10); g.fill(); } }), 2, 2);
TX.stoneN = ctex(normalFrom(cv(256, 256, (g, w) => { g.fillStyle = '#222'; g.fillRect(0, 0, w, w); g.fillStyle = '#ccc'; for (let r = 0; r < 8; r++) for (let c = 0; c < 6; c++) { g.beginPath(); g.roundRect(c * 43 + (r % 2) * 21 + 2, r * 32 + 2, 39, 28, 6); g.fill(); } }), 3), 2, 2, false);
TX.sand2 = ctex(noiseCanvas(512, 512, 30, 5, (n, x, y) => { const r = hash2(x, y); const v = 0.86 + n * 0.22 + (r > 0.95 ? 0.05 : 0) + Math.sin(x * 0.12 + n * 3) * 0.02; return [222 * v, 204 * v, 168 * v]; }), 4, 4);
TX.gravel2 = ctex(cv(512, 512, (g, w) => { g.fillStyle = '#cfcac0'; g.fillRect(0, 0, w, w); for (let i = 0; i < 9000; i++) { const t = 0.7 + hash2(i, 1) * 0.4; g.fillStyle = `rgb(${200 * t},${196 * t},${186 * t})`; g.beginPath(); g.arc(hash2(i, 2) * w, hash2(i, 3) * w, 1.5 + hash2(i, 4) * 2.5, 0, 7); g.fill(); } g.strokeStyle = 'rgba(90,85,75,0.35)'; g.lineWidth = 3; for (let y = 0; y < w; y += 18) { g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x / 40) * 3); g.stroke(); } }), 6, 6);
TX.scroll = ctex(cv(256, 768, (g, w, h) => { g.fillStyle = '#3a5a4a'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2ead6'; g.fillRect(24, 40, w - 48, h - 90); g.strokeStyle = '#1a1414'; g.lineCap = 'round'; const br = (pts, lw) => { g.lineWidth = lw; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
  br([[80, 120], [180, 110]], 22); br([[130, 90], [125, 250]], 20); br([[70, 190], [190, 180]], 16); br([[90, 300], [170, 380]], 22); br([[170, 300], [90, 400]], 18); br([[128, 450], [128, 600]], 24); br([[80, 520], [180, 510]], 18); br([[90, 600], [128, 640], [170, 600]], 16); g.fillStyle = '#c0392b'; g.fillRect(150, 640, 34, 34); }), 1, 1);
TX.maku = ctex(cv(512, 256, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f4f0e8' : '#c8202a'; g.fillRect(i * w / 8, 0, w / 8, h); } g.fillStyle = '#1a1a22'; g.fillRect(0, 0, w, 16); const img = g.getImageData(0, 0, w, h), d = img.data; for (let i = 0; i < d.length; i += 4) { const n = 0.9 + hash2(i, 7) * 0.1; d[i] *= n; d[i + 1] *= n; d[i + 2] *= n; } g.putImageData(img, 0, 0); }), 4, 1);
const monTex = (bg, fg) => ctex(cv(256, 768, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.beginPath(); g.arc(w / 2, 160, 80, 0, 7); g.fill(); g.fillStyle = bg; for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 - Math.PI / 2; g.beginPath(); g.arc(w / 2 + Math.cos(a) * 40, 160 + Math.sin(a) * 40, 26, 0, 7); g.fill(); } g.fillStyle = fg; g.beginPath(); g.arc(w / 2, 160, 18, 0, 7); g.fill(); g.fillRect(w / 2 - 14, 300, 28, 360); g.fillRect(w / 2 - 60, 360, 120, 20); g.fillRect(w / 2 - 50, 470, 100, 20); }), 1, 1);
const M = {
  floor: phys({ map: TX.floor, normalMap: TX.floorN, normalScale: new THREE.Vector2(0.4, 0.4), roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25 }),
  dark: std({ map: TX.darkwood, roughness: 0.6 }), cedar: std({ map: TX.cedar, roughness: 0.7 }), shoji: std({ map: TX.shoji, roughness: 0.9, emissive: '#ffe8c0', emissiveIntensity: 0.0, emissiveMap: TX.shoji }),
  tatami: std({ map: TX.tatami, roughness: 0.95 }), roof: std({ map: TX.roof, normalMap: TX.roofN, roughness: 0.55, metalness: 0.1, side: THREE.DoubleSide }), plaster: std({ map: TX.plasterW, roughness: 0.9 }),
  stone: std({ map: TX.stone, normalMap: TX.stoneN, roughness: 0.92 }), sand: std({ map: TX.sand2, roughness: 0.97 }), gravel: std({ map: TX.gravel2, roughness: 0.95 }), grass: std({ map: TX.grass, normalMap: TX.grassN, roughness: 0.95, color: '#a8c070' }),
  bark: std({ map: TX.bark, color: '#5a4436', roughness: 0.95 }), red: std({ color: '#b8262c', roughness: 0.5 }), black: std({ color: '#1a1a20', roughness: 0.4 }), gold: std({ color: '#e2b445', metalness: 1, roughness: 0.25 }),
  white: std({ color: '#f2efe8', roughness: 0.8 }), cloth: std({ map: TX.maku, roughness: 0.9, side: THREE.DoubleSide }), paper: std({ color: '#fff4dc', roughness: 0.9, emissive: '#ffcf80', emissiveIntensity: 0.0, side: THREE.DoubleSide }),
  scroll: std({ map: TX.scroll, roughness: 0.85 }), water: phys({ color: '#1d3a40', roughness: 0.08, envMapIntensity: 0.7, clearcoat: 0.4 }), rope: std({ color: '#f4f2ea', roughness: 0.9 }), skin: std({ color: '#d8a070', roughness: 0.7 }),
};
// ---------- builders ----------
// hip roof with upturned corners and a gentle sag
const roofGeo = (w, d, h, ov = 1.2, curl = 0.5) => { const nx = 40, nz = 24, W2 = w / 2 + ov, D2 = d / 2 + ov; const g = new THREE.PlaneGeometry(1, 1, nx, nz); g.rotateX(-Math.PI / 2); const p = g.attributes.position; const r = Math.max(0, (w - d) / (2 * W2));
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, v = p.getZ(i) * 2; const au = Math.abs(u), av = Math.abs(v); const eu = au <= r ? 0 : (au - r) / (1 - r); const t = Math.max(av, eu); let y = h * (1 - t); y -= h * 0.12 * Math.sin(Math.PI * Math.min(1, t)) ; y += curl * Math.pow(Math.max(0, t - 0.75) / 0.25, 2) * (0.5 + 0.5 * Math.pow(Math.min(au, av), 3) * 1.5); p.setXYZ(i, u * W2, y, v * D2); }
  g.computeVertexNormals(); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 2, uv.getY(i) * d / 2); return g; };
const roof = (parent, x, y, z, w, d, h, ov, curl) => { const m = add(roofGeo(w, d, h, ov, curl), M.roof, x, y, z, parent); const ridge = add(box(Math.max(0.2, w - d) + 0.4, 0.3, 0.3), M.black, x, y + h * 0.98, z, parent); for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.22, 10, 8), M.black, x + s * (Math.max(0.2, w - d) / 2 + 0.2), y + h * 0.98 + 0.1, z, parent); return m; };
const lantern = (parent, x, z, s = 1) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); parent.add(g); add(cyl(0.35, 0.45, 0.2, 8), M.stone, 0, 0.1, 0, g); add(cyl(0.12, 0.16, 0.9, 8), M.stone, 0, 0.65, 0, g); add(cyl(0.38, 0.3, 0.15, 6), M.stone, 0, 1.15, 0, g); add(box(0.44, 0.4, 0.44), M.stone, 0, 1.42, 0, g); const lt = add(box(0.26, 0.24, 0.46), M.paper, 0, 1.42, 0, g, { cast: false }); add(new THREE.ConeGeometry(0.55, 0.38, 6), M.stone, 0, 1.8, 0, g); add(new THREE.SphereGeometry(0.1, 8, 6), M.stone, 0, 2.03, 0, g); return g; };
const BLOSSOM = []; const blossomBatch = new Batch(), trunkBatch = new Batch();
const sakura = (x, z, s = 1, seed = 1) => { const rec = (p, dir, len, rad, depth) => { const end = p.clone().addScaledVector(dir, len); const mid = p.clone().lerp(end, 0.5); const geo = cyl(rad * 0.7, rad, len, 7); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); trunkBatch.addM(geo, new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1)), '#5a4436');
    if (depth === 0 || len < 0.4) { for (let k = 0; k < 7; k++) { const c = end.clone().add(new THREE.Vector3((hash2(seed, k + depth * 9 + p.x) - 0.5) * 1.4 * s, (hash2(k, seed + p.y) - 0.3) * 0.8 * s, (hash2(k + 3, seed + p.z) - 0.5) * 1.4 * s)); const r = (0.35 + hash2(k, seed * 3 + p.x) * 0.35) * s; BLOSSOM.push([c, r]); } return; }
    const nb = depth > 2 ? 2 : 3; for (let b = 0; b < nb; b++) { const a = b / nb * Math.PI * 2 + hash2(seed, depth + b) * 2; const nd = dir.clone().multiplyScalar(0.55).add(new THREE.Vector3(Math.cos(a), 0.35 + hash2(b, seed) * 0.5, Math.sin(a)).normalize().multiplyScalar(0.75)).normalize(); rec(end, nd, len * (0.66 + hash2(b, depth + seed) * 0.12), rad * 0.62, depth - 1); } };
  rec(new THREE.Vector3(x, 0, z), new THREE.Vector3(0.1 * (hash2(seed, 1) - 0.5), 1, 0.1 * (hash2(seed, 2) - 0.5)).normalize(), 2.2 * s, 0.24 * s, 4); };
const finishTrees = () => { trunkBatch.build(std({ map: TX.bark, roughness: 0.95 }), scene); const N = BLOSSOM.length * 7; const geo = new THREE.IcosahedronGeometry(1, 1); const im = new THREE.InstancedMesh(geo, std({ roughness: 0.75, color: '#ffffff' }), N); const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), c4 = new THREE.Color(); let i = 0;
  BLOSSOM.forEach(([c, r], j) => { for (let k = 0; k < 7; k++) { const o = new THREE.Vector3((hash2(j, k) - 0.5) * r * 1.6, (hash2(k, j) - 0.5) * r * 0.9, (hash2(j + k, 5) - 0.5) * r * 1.6); const s2 = r * (0.45 + hash2(j, k + 9) * 0.35); q4.setFromEuler(new THREE.Euler(hash2(j, k) * 3, hash2(k, j) * 3, 0)); m4.compose(c.clone().add(o), q4, new THREE.Vector3(s2, s2 * 0.8, s2)); im.setMatrixAt(i, m4); c4.set(hash2(j, k + 2) > 0.5 ? '#f7c4d4' : hash2(j, k + 3) > 0.5 ? '#f2a8c0' : '#fbe0ea').multiplyScalar(0.92 + hash2(k, j + 4) * 0.12); im.setColorAt(i, c4); i++; } });
  im.castShadow = true; im.receiveShadow = true; scene.add(im); };
const pine = (x, z, s = 1, seed = 1) => { add(cyl(0.12 * s, 0.2 * s, 3 * s, 8), M.bark, x, 1.5 * s, z); for (let k = 0; k < 5; k++) { const a = hash2(seed, k) * 6.28, y = (1.6 + k * 0.45) * s, r = (1.3 - k * 0.18) * s; const pad = add(new THREE.SphereGeometry(1, 14, 8), std({ color: '#3a5a2a', roughness: 0.9 }), x + Math.cos(a) * 0.6 * s, y, z + Math.sin(a) * 0.6 * s); pad.scale.set(r, 0.35 * s, r * 0.8); } };

// =====================================================================================
// MEDIEVAL CASTLE: courtyard (origin, open toward +z), great hall interior (x=200), village (x=-60)
// =====================================================================================
TX.cobble = ctex(cv(512, 512, (g, w) => { g.fillStyle = '#3a3632'; g.fillRect(0, 0, w, w); for (let r = 0; r < 18; r++) for (let c = 0; c < 14; c++) { const x = c * 37 + (r % 2) * 18 + (hash2(r, c) - 0.5) * 8, y = r * 29 + (hash2(c, r) - 0.5) * 6; const t = 0.72 + hash2(c * 3, r) * 0.42; g.fillStyle = `rgb(${150 * t},${140 * t},${124 * t})`; g.beginPath(); g.ellipse(x + 18, y + 14, 15 + hash2(r, c + 9) * 3, 11 + hash2(c, r + 4) * 2, hash2(r, c) * 0.6, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,0.08)'; g.beginPath(); g.ellipse(x + 14, y + 10, 8, 5, 0, 0, 7); g.fill(); } }), 12, 12);
TX.cobbleN = ctex(normalFrom(cv(256, 256, (g, w) => { g.fillStyle = '#202020'; g.fillRect(0, 0, w, w); for (let r = 0; r < 9; r++) for (let c = 0; c < 7; c++) { const gr = g.createRadialGradient(c * 37 + (r % 2) * 18 + 18, r * 29 + 14, 2, c * 37 + (r % 2) * 18 + 18, r * 29 + 14, 16); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#303030'); g.fillStyle = gr; g.beginPath(); g.ellipse(c * 37 + (r % 2) * 18 + 18, r * 29 + 14, 16, 12, 0, 0, 7); g.fill(); } }), 4), 12, 12, false);
TX.block = ctex(cv(512, 512, (g, w) => { g.fillStyle = '#5c574e'; g.fillRect(0, 0, w, w); for (let r = 0; r < 8; r++) for (let c = 0; c < 4; c++) { const x = c * 128 + (r % 2) * 64, y = r * 64; const t = 0.78 + hash2(c, r) * 0.32; const img = noiseCanvas(64, 32, 8, 3, (n) => { const v = (0.85 + n * 0.3) * t; return [176 * v, 166 * v, 148 * v]; }); g.drawImage(img, x + 3, y + 3, 122, 58); if (x + 128 > w) g.drawImage(img, x + 3 - w, y + 3, 122, 58); g.fillStyle = `rgba(60,70,40,${hash2(r, c + 7) * 0.25})`; g.fillRect(x + 3, y + 50, 122, 11); } }), 2, 2);
TX.blockN = ctex(normalFrom(cv(256, 256, (g, w) => { g.fillStyle = '#1a1a1a'; g.fillRect(0, 0, w, w); g.fillStyle = '#d0d0d0'; for (let r = 0; r < 8; r++) for (let c = 0; c < 4; c++) { g.beginPath(); g.roundRect(c * 64 + (r % 2) * 32 + 2, r * 32 + 2, 60, 28, 4); g.fill(); if (c * 64 + (r % 2) * 32 + 64 > w) { g.beginPath(); g.roundRect(c * 64 + (r % 2) * 32 + 2 - w, r * 32 + 2, 60, 28, 4); g.fill(); } } }), 4), 2, 2, false);
TX.slab = ctex(cv(512, 512, (g, w) => { for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const t = 0.8 + hash2(c, r + 3) * 0.28; g.drawImage(noiseCanvas(64, 64, 10, 4, (n) => { const v = (0.82 + n * 0.3) * t; return [168 * v, 160 * v, 148 * v]; }), c * 128 + 2, r * 128 + 2, 124, 124); } }), 3, 3);
TX.thatch = ctex(cv(256, 256, (g, w) => { g.fillStyle = '#8a6a32'; g.fillRect(0, 0, w, w); for (let i = 0; i < 2400; i++) { const x = hash2(i, 1) * w, y = hash2(i, 2) * w, t = 0.7 + hash2(i, 3) * 0.5; g.strokeStyle = `rgb(${200 * t},${160 * t},${80 * t})`; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (hash2(i, 4) - 0.5) * 4, y + 14 + hash2(i, 5) * 10); g.stroke(); } for (let y = 0; y < w; y += 32) { g.fillStyle = 'rgba(40,25,10,0.35)'; g.fillRect(0, y, w, 4); } }), 3, 2);
TX.timber = ctex(cv(512, 512, (g, w) => { g.drawImage(noiseCanvas(128, 128, 20, 4, (n) => { const v = 0.9 + n * 0.12; return [236 * v, 226 * v, 204 * v]; }), 0, 0, w, w); g.fillStyle = '#4a2e1c'; const beam = (x0, y0, x1, y1) => { g.save(); g.lineWidth = 26; g.strokeStyle = '#4a2e1c'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.restore(); };
  beam(0, 13, w, 13); beam(0, w - 13, w, w - 13); beam(0, w / 2, w, w / 2); beam(13, 0, 13, w); beam(w - 13, 0, w - 13, w); beam(w / 2, 0, w / 2, w / 2); beam(13, w / 2, w / 2, w - 13); beam(w - 13, w / 2, w / 2, w - 13); }), 1, 1);
TX.door = ctex(cv(256, 512, (g, w, h) => { for (let i = 0; i < 6; i++) { const t = 0.8 + hash2(i, 2) * 0.3; g.drawImage(noiseCanvas(16, 128, 4, 3, (n, x, y) => { const v = (0.75 + n * 0.35 + Math.sin(y * 0.4 + n * 4) * 0.05) * t; return [120 * v, 78 * v, 44 * v]; }), i * w / 6, 0, w / 6, h); g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(i * w / 6, 0, 2, h); }
  for (const y of [0.18, 0.5, 0.82]) { g.fillStyle = '#26242a'; g.fillRect(0, y * h - 12, w, 24); for (let x = 12; x < w; x += 28) { g.fillStyle = '#5a5a62'; g.beginPath(); g.arc(x, y * h, 5, 0, 7); g.fill(); } } }), 1, 1);
const bannerTex = (bg, fg, kind) => ctex(cv(256, 512, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, h - 70); g.fillStyle = fg; g.beginPath(); g.moveTo(0, h - 60); g.lineTo(w / 2, h); g.lineTo(w, h - 60); g.lineTo(w, h); g.lineTo(0, h); g.fill(); g.fillStyle = bg; g.beginPath(); g.moveTo(0, h - 60); g.lineTo(w / 2, h - 2); g.lineTo(w, h - 60); g.lineTo(w, h - 64); g.lineTo(0, h - 64); g.fill();
  g.fillStyle = fg; g.save(); g.translate(w / 2, 210); if (kind === 'crown') { g.beginPath(); g.moveTo(-70, 40); g.lineTo(-80, -50); g.lineTo(-38, -10); g.lineTo(0, -70); g.lineTo(38, -10); g.lineTo(80, -50); g.lineTo(70, 40); g.closePath(); g.fill(); g.fillRect(-72, 44, 144, 22); } else { g.beginPath(); g.moveTo(0, -90); g.lineTo(70, -60); g.lineTo(62, 40); g.quadraticCurveTo(40, 90, 0, 110); g.quadraticCurveTo(-40, 90, -62, 40); g.lineTo(-70, -60); g.closePath(); g.fill(); g.fillStyle = bg; g.fillRect(-12, -70, 24, 160); g.fillRect(-55, -10, 110, 24); } g.restore();
  const img = g.getImageData(0, 0, w, h), d = img.data; for (let i = 0; i < d.length; i += 4) { const n = 0.88 + hash2(i, 3) * 0.12; d[i] *= n; d[i + 1] *= n; d[i + 2] *= n; } g.putImageData(img, 0, 0); }), 1, 1);
TX.tapestry = ctex(cv(512, 256, (g, w, h) => { g.fillStyle = '#6a1e28'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a4a3a'; g.fillRect(20, 20, w - 40, h - 40); g.fillStyle = '#c8a050'; for (let i = 0; i < 5; i++) { const x = 70 + i * 92; g.beginPath(); g.arc(x, h / 2, 30, 0, 7); g.fill(); g.fillStyle = '#2a4a3a'; g.beginPath(); g.arc(x, h / 2, 18, 0, 7); g.fill(); g.fillStyle = '#c8a050'; } for (let y = 0; y < h; y += 3) { g.fillStyle = `rgba(0,0,0,${0.05 + hash2(y, 1) * 0.06})`; g.fillRect(0, y, w, 1); } }), 1, 1);
const K = {
  block: std({ map: TX.block, normalMap: TX.blockN, normalScale: new THREE.Vector2(1.2, 1.2), roughness: 0.93 }), cobble: std({ map: TX.cobble, normalMap: TX.cobbleN, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.9 }),
  slab: std({ map: TX.slab, normalMap: TX.stoneN, roughness: 0.8 }), thatch: std({ map: TX.thatch, roughness: 1, side: THREE.DoubleSide }), timber: std({ map: TX.timber, roughness: 0.92 }), door: std({ map: TX.door, roughness: 0.8 }),
  slate: std({ color: '#3e4656', roughness: 0.6, map: TX.roof, side: THREE.DoubleSide }), iron: std({ color: '#2a2a30', metalness: 0.7, roughness: 0.45 }), wood: std({ map: TX.cedar, roughness: 0.75 }), dark: std({ map: TX.darkwood, roughness: 0.65 }),
  gold: std({ color: '#e2b445', metalness: 1, roughness: 0.25 }), velvet: std({ color: '#8a1a2a', roughness: 0.85 }), straw: std({ color: '#d8b058', roughness: 1 }), dirt: std({ map: TX.sand2, color: '#a88a68', roughness: 1 }), grass: M.grass,
  flame: new THREE.MeshBasicMaterial({ color: '#ffb040', toneMapped: false }), window: std({ color: '#9ac0e8', emissive: '#bcd8ff', emissiveIntensity: 0.9, roughness: 0.3 }), tap: std({ map: TX.tapestry, roughness: 0.95, side: THREE.DoubleSide }),
  plate: std({ color: '#d8d4cc', metalness: 0.6, roughness: 0.35 }), bread: std({ color: '#c88a40', roughness: 0.8 }), apple: std({ color: '#c02a20', roughness: 0.4 }), meat: std({ color: '#8a4a22', roughness: 0.55 }), white: M.white,
};
export const flames = []; export const flags = [];
const torch = (parent, x, y, z, ry = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g); add(box(0.12, 0.3, 0.14), K.iron, 0, 0, -0.06, g); const st = add(cyl(0.05, 0.035, 0.6, 8), K.dark, 0, 0.2, 0.1, g); st.rotation.x = 0.35;
  add(cyl(0.09, 0.06, 0.14, 8), K.iron, 0, 0.48, 0.2, g); const fl = add(new THREE.ConeGeometry(0.1, 0.34, 10), K.flame, 0, 0.68, 0.2, g, { cast: false }); fl.userData.ndSkip = true; flames.push(fl);
  const l = new THREE.PointLight('#ffa040', 0, 9, 1.6); l.position.set(0, 0.8, 0.35); g.add(l); lamps.push(l); return g; };
const merlons = (parent, x0, x1, y, z, dz, axis = 'x') => { const b = new Batch(); const n = Math.floor(Math.abs(x1 - x0) / 1.6); for (let i = 0; i <= n; i++) { const u = x0 + (x1 - x0) * i / n; if (axis === 'x') b.add(tbox(0.95, 1.1, dz), u, y + 0.55, z); else b.add(tbox(dz, 1.1, 0.95), z, y + 0.55, u); } b.build(K.block.clone(), parent); };
const wallX = (x0, x1, z, h, t = 2) => { add(tbox(x1 - x0, h, t), K.block, (x0 + x1) / 2, h / 2, z); merlons(scene, x0 + 0.5, x1 - 0.5, h, z + t / 2 - 0.3, 0.6); merlons(scene, x0 + 0.5, x1 - 0.5, h, z - t / 2 + 0.3, 0.6); add(box(x1 - x0, 0.2, t - 1.2), K.slab, (x0 + x1) / 2, h + 0.1, z); };
const wallZ = (z0, z1, x, h, t = 2) => { add(tbox(t, h, z1 - z0), K.block, x, h / 2, (z0 + z1) / 2); merlons(scene, z0 + 0.5, z1 - 0.5, h, x + t / 2 - 0.3, 0.6, 'z'); merlons(scene, z0 + 0.5, z1 - 0.5, h, x - t / 2 + 0.3, 0.6, 'z'); };
const flagMesh = (parent, x, y, z, tex, w = 1.6, h = 1.0) => { const geo = new THREE.PlaneGeometry(w, h, 12, 6); geo.translate(w / 2, 0, 0); const m = add(geo, std({ map: tex, roughness: 0.85, side: THREE.DoubleSide }), x, y, z, parent); m.userData.base = Float32Array.from(geo.attributes.position.array); m.userData.wave = 0.18; flags.push(m); return m; };
const tower = (x, z, r = 2.6, h = 12, tex) => { add(cyl(r, r * 1.08, h, 28), K.block, x, h / 2, z); add(cyl(r + 0.35, r + 0.35, 0.5, 28), K.block, x, h + 0.25, z); const b = new Batch(); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; b.add(tbox(0.8, 1.1, 0.6), x + Math.cos(a) * (r + 0.1), h + 1.05, z + Math.sin(a) * (r + 0.1), 0, -a + Math.PI / 2, 0); } b.build(K.block.clone());
  add(new THREE.ConeGeometry(r + 0.6, 5.5, 28, 1, true), K.slate, x, h + 4.2, z); add(cyl(0.05, 0.05, 2.4, 6), K.iron, x, h + 7.9, z); flagMesh(scene, x, h + 8.6, z, tex, 1.7, 0.9);
  for (let k = 0; k < 3; k++) { const a = 0.6 + k * 2.1; add(box(0.25, 1.1, 0.2), K.iron, x + Math.cos(a) * (r + 0.02), h * (0.45 + k * 0.12), z + Math.sin(a) * (r + 0.02)).rotation.y = -a + Math.PI / 2; } };
const RED = bannerTex('#9a1f2a', '#e5c158', 'crown'), BLUE = bannerTex('#1f3a7a', '#e5c158', 'shield');
// ---------- courtyard ----------
export const CASTLE = { x0: -16, x1: 16, zb: -12 };
add(new THREE.PlaneGeometry(40, 34).rotateX(-Math.PI / 2), K.cobble, 0, 0.002, 0, scene, { cast: false });
add(new THREE.PlaneGeometry(900, 900, 1, 1).rotateX(-Math.PI / 2), std({ map: TX.grass, normalMap: TX.grassN, color: '#8aa860', roughness: 0.95 }), 0, -0.01, 0, scene, { cast: false }).material.map.repeat.set(120, 120);
wallX(-16, 16, -13, 8); wallZ(-13, 9, -17, 8); wallZ(-13, 9, 17, 8);
tower(-17, -13, 2.8, 12, RED); tower(17, -13, 2.8, 12, BLUE); tower(-17, 9, 2.4, 10, BLUE); tower(17, 9, 2.4, 10, RED);
// keep behind the back wall
add(tbox(14, 18, 10), K.block, 0, 9, -20); merlons(scene, -6.6, 6.6, 18, -15.3, 0.6); add(cyl(2.2, 2.2, 22, 24), K.block, -7, 11, -16); add(new THREE.ConeGeometry(2.8, 5, 24, 1, true), K.slate, -7, 24.5, -16); flagMesh(scene, -7, 28.2, -16, RED, 2.0, 1.1);
for (const [x, y] of [[-3, 11], [3, 11], [-3, 15], [3, 15]]) add(box(0.7, 1.6, 0.2), std({ color: '#141418', roughness: 0.6 }), x, y, -14.95);
// gate (big door) in the back wall
{ const arch = new THREE.Shape(); arch.moveTo(-2.2, 0); arch.lineTo(-2.2, 3.4); arch.absarc(0, 3.4, 2.2, Math.PI, 0, true); arch.lineTo(2.2, 0); arch.lineTo(-2.2, 0); const dg = new THREE.ShapeGeometry(arch, 24); const uv = dg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (dg.attributes.position.getX(i) + 2.2) / 4.4, dg.attributes.position.getY(i) / 5.6);
  add(dg, K.door, 0, 0, -11.97); const rim = new THREE.Shape(); rim.moveTo(-2.9, 0); rim.lineTo(-2.9, 3.4); rim.absarc(0, 3.4, 2.9, Math.PI, 0, true); rim.lineTo(2.9, 0); rim.lineTo(2.2, 0); rim.lineTo(2.2, 3.4); rim.absarc(0, 3.4, 2.2, 0, Math.PI, false); rim.lineTo(-2.2, 0); add(new THREE.ExtrudeGeometry(rim, { depth: 0.3, bevelEnabled: false, curveSegments: 24 }), K.slab, 0, 0, -12.1);
  for (const s of [-1, 1]) { add(cyl(0.12, 0.12, 0.05, 16), K.iron, s * 0.5, 2.2, -11.92).rotation.x = Math.PI / 2; add(new THREE.TorusGeometry(0.18, 0.035, 8, 20), K.iron, s * 0.5, 2.0, -11.88); } }
for (const [x, tex] of [[-5.5, RED], [5.5, BLUE], [-11, BLUE], [11, RED]]) { const geo = new THREE.PlaneGeometry(1.6, 3.4, 6, 12); const m = add(geo, std({ map: tex, roughness: 0.85, side: THREE.DoubleSide }), x, 5.6, -11.93); m.userData.base = Float32Array.from(geo.attributes.position.array); m.userData.hang = true; flags.push(m); add(cyl(0.05, 0.05, 2.0, 8), K.gold, x, 7.35, -11.85).rotation.z = Math.PI / 2; }
for (const x of [-3.2, 3.2, -9, 9]) torch(scene, x, 3.0, -11.95);
torch(scene, -15.95, 3.0, -4, Math.PI / 2); torch(scene, 15.95, 3.0, -4, -Math.PI / 2); torch(scene, -15.95, 3.0, 4, Math.PI / 2); torch(scene, 15.95, 3.0, 4, -Math.PI / 2);
// stairs up to the wall walk (left)
{ const b = new Batch(); for (let i = 0; i < 16; i++) b.add(tbox(1.6, 0.5, 0.5), -15.2, 0.25 + i * 0.5, -3 - i * 0.5, 0, 0, 0, 1, 1 + i * 0, 1); b.build(K.block.clone()); }
// well
export const WELL = [-7.5, -3.5];
{ const [x, z] = WELL; add(new THREE.CylinderGeometry(1.05, 1.1, 0.9, 24, 1, true), K.block, x, 0.45, z); add(new THREE.TorusGeometry(1.05, 0.13, 8, 28).rotateX(Math.PI / 2), K.slab, x, 0.92, z); add(new THREE.CircleGeometry(0.95, 24).rotateX(-Math.PI / 2), std({ color: '#10161a', roughness: 0.2 }), x, 0.5, z, scene, { cast: false });
  for (const s of [-1, 1]) add(box(0.14, 2.0, 0.14), K.dark, x + s * 0.95, 1.6, z); add(cyl(0.06, 0.06, 2.1, 8), K.dark, x, 2.2, z).rotation.z = Math.PI / 2;
  const rf = add(new THREE.ConeGeometry(1.5, 0.9, 4, 1, true), K.thatch, x, 3.0, z); rf.rotation.y = Math.PI / 4; add(cyl(0.18, 0.15, 0.3, 12), K.wood, x + 0.2, 1.5, z); }
// cart, hay, barrels, crates, weapon rack, training dummy
const wheel = (x, y, z, r = 0.45) => { const w = add(new THREE.TorusGeometry(r, 0.06, 8, 20), K.dark, x, y, z); for (let k = 0; k < 4; k++) { const s = add(box(0.05, r * 2, 0.04), K.dark, x, y, z); s.rotation.z = k * Math.PI / 4; } add(cyl(0.09, 0.09, 0.14, 10).rotateX(Math.PI / 2), K.iron, x, y, z); return w; };
{ const x = 9, z = -4.5; add(tbox(2.6, 0.18, 1.4), K.wood, x, 0.75, z); for (const s of [-1, 1]) add(tbox(2.6, 0.5, 0.08), K.wood, x, 1.05, z + s * 0.66); add(tbox(0.08, 0.5, 1.4), K.wood, x - 1.26, 1.05, z); add(box(1.6, 0.08, 0.08), K.dark, x - 2.0, 0.7, z - 0.3).rotation.z = 0.15; add(box(1.6, 0.08, 0.08), K.dark, x - 2.0, 0.7, z + 0.3).rotation.z = 0.15;
  for (const sx of [-0.8, 0.8]) for (const sz of [-0.76, 0.76]) wheel(x + sx, 0.46, z + sz); const hay = add(new THREE.SphereGeometry(1, 16, 10), K.straw, x, 1.25, z); hay.scale.set(1.1, 0.45, 0.6); }
const bale = (x, z, ry = 0, y = 0.35) => { const b = add(tbox(1.1, 0.7, 0.7), K.straw, x, y, z); b.rotation.y = ry; for (const s of [-0.3, 0.3]) { const r = add(box(0.04, 0.72, 0.72), K.dark, x + Math.cos(ry) * s, y, z - Math.sin(ry) * s); r.rotation.y = ry; } };
bale(12.5, -8.6, 0.1); bale(13.7, -8.4, -0.1); bale(13.1, -8.5, 0.05, 1.05); bale(11.6, -7.2, 1.4);
const barrel = (x, z, y = 0) => { add(new THREE.CylinderGeometry(0.36, 0.36, 0.95, 18), K.wood, x, y + 0.475, z); for (const h of [0.15, 0.8]) add(new THREE.TorusGeometry(0.37, 0.02, 6, 24).rotateX(Math.PI / 2), K.iron, x, y + h, z); };
barrel(-12.8, -9.5); barrel(-12.0, -10.2); barrel(-13.4, -10.4); barrel(-12.6, -10.0, 0.95);
for (const [x, z, s] of [[-10.6, -10.3, 0.8], [-9.8, -10.6, 0.6], [14.2, 3.4, 0.9]]) { add(tbox(s, s, s), K.wood, x, s / 2, z); add(box(s + 0.02, 0.06, s + 0.02), K.dark, x, s * 0.3, z); }
{ const x = 13.6, z = -2; add(tbox(0.12, 2.2, 0.12), K.dark, x - 1.1, 1.1, z); add(tbox(0.12, 2.2, 0.12), K.dark, x + 1.1, 1.1, z); add(tbox(2.4, 0.12, 0.12), K.dark, x, 2.0, z); add(tbox(2.4, 0.12, 0.12), K.dark, x, 0.4, z + 0.1);
  for (let i = 0; i < 5; i++) { const sp = add(cyl(0.025, 0.025, 2.4, 6), K.wood, x - 0.9 + i * 0.45, 1.3, z - 0.05); sp.rotation.x = 0.12; add(new THREE.ConeGeometry(0.06, 0.22, 6), K.plate, x - 0.9 + i * 0.45, 2.55, z - 0.2); } add(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 20).rotateX(Math.PI / 2), K.velvet, x + 1.7, 0.9, z + 0.3).rotation.y = -0.4; }
{ const x = 6.5, z = -9.2; add(cyl(0.07, 0.07, 1.9, 8), K.dark, x, 0.95, z); add(cyl(0.05, 0.05, 1.2, 8).rotateZ(Math.PI / 2), K.dark, x, 1.45, z); const sack = add(new THREE.CapsuleGeometry(0.3, 0.55, 6, 12), K.straw, x, 1.35, z); add(new THREE.SphereGeometry(0.24, 14, 10), K.straw, x, 2.0, z); }
// grass tufts and moss at wall feet
{ const b = new Batch(); for (let i = 0; i < 260; i++) { const side = i % 3; const x = side === 0 ? -15.8 + hash2(i, 1) * 31.6 : (side === 1 ? -15.8 : 15.8) + (hash2(i, 5) - 0.5) * 0.6, z = side === 0 ? -11.8 - hash2(i, 2) * 0.3 : -11 + hash2(i, 3) * 19; b.add(new THREE.ConeGeometry(0.06, 0.25 + hash2(i, 4) * 0.25, 4), x, 0.12, z, (hash2(i, 6) - 0.5) * 0.5, 0, (hash2(i, 7) - 0.5) * 0.5, 1, 1, 1, ['#5a7a30', '#6a8a38', '#4a6a2a'][i % 3]); } b.build(std({ roughness: 0.9 })); }
// countryside outside
for (let i = 0; i < 28; i++) { const a = hash2(i, 9) * Math.PI * 2, r = 32 + hash2(i, 8) * 40; pine(Math.cos(a) * r, Math.sin(a) * r - 10, 1.4 + hash2(i, 7) * 0.8, i); }
for (let i = 0; i < 7; i++) { const h = add(new THREE.SphereGeometry(1, 24, 12), std({ color: ['#6f8f4a', '#7a9a52', '#5f7f40'][i % 3], roughness: 1 }), -260 + i * 90, -20, -260 - hash2(i, 2) * 80, scene, { cast: false }); h.scale.set(110 + hash2(i, 3) * 60, 60 + hash2(i, 4) * 30, 70); }
// ---------- GREAT HALL (x=200) ----------
export const HALLC = new THREE.Vector3(200, 0, 0);
export const hall = new THREE.Group(); hall.position.copy(HALLC); scene.add(hall);
export const hearth = [];
{ const W2 = 9, D0 = -12, D1 = 12, H = 9;
  add(new THREE.PlaneGeometry(W2 * 2, D1 - D0).rotateX(-Math.PI / 2), K.slab, 0, 0.001, 0, hall, { cast: false });
  add(tbox(W2 * 2, H, 0.6), K.block, 0, H / 2, D0 - 0.3, hall); add(tbox(0.6, H, D1 - D0), K.block, -W2 - 0.3, H / 2, 0, hall); add(tbox(0.6, H, D1 - D0), K.block, W2 + 0.3, H / 2, 0, hall);
  add(box(W2 * 2 + 1, 0.4, D1 - D0 + 1), K.dark, 0, H + 0.2, 0, hall); for (let z = D0 + 2; z < D1; z += 4) { add(tbox(W2 * 2, 0.5, 0.5), K.dark, 0, H - 0.6, z, hall); for (const s of [-1, 1]) { const br = add(box(0.4, 2.2, 0.4), K.dark, s * (W2 - 0.9), H - 1.6, z, hall); br.rotation.z = s * 0.75; } }
  // dais + throne
  add(tbox(7, 0.5, 4), K.slab, 0, 0.25, D0 + 2.2, hall); add(tbox(6.2, 0.25, 0.6), K.slab, 0, 0.125, D0 + 4.4, hall);
  { const t = new THREE.Group(); t.position.set(0, 0.5, D0 + 1.6); hall.add(t); add(tbox(1.5, 0.5, 1.2), K.gold, 0, 0.45, 0, t); add(tbox(1.2, 0.18, 1.0), K.velvet, 0, 0.78, 0.05, t); add(tbox(1.5, 2.6, 0.25), K.gold, 0, 1.6, -0.5, t); add(tbox(1.1, 2.0, 0.1), K.velvet, 0, 1.6, -0.36, t);
    for (const s of [-1, 1]) { add(tbox(0.2, 0.5, 1.1), K.gold, s * 0.75, 1.0, 0, t); add(new THREE.SphereGeometry(0.16, 12, 8), K.gold, s * 0.75, 3.0, -0.5, t); } add(new THREE.ConeGeometry(0.3, 0.5, 5), K.gold, 0, 3.15, -0.5, t); }
  // banners + tapestries
  for (const [x, tex] of [[-3.4, RED], [3.4, BLUE], [-6.8, BLUE], [6.8, RED]]) { const geo = new THREE.PlaneGeometry(1.8, 4.6, 6, 12); const m = add(geo, std({ map: tex, roughness: 0.85, side: THREE.DoubleSide }), x, 5.2, D0 + 0.05, hall); m.userData.base = Float32Array.from(geo.attributes.position.array); m.userData.hang = true; flags.push(m); }
  add(new THREE.PlaneGeometry(6, 3), K.tap, W2 - 0.02, 4.4, -2, hall).rotation.y = -Math.PI / 2;
  // tall windows (right) with light
  for (const z of [-6, 2, 8]) { add(box(0.1, 3.4, 1.1), K.window, W2 - 0.02, 5.0, z, hall, { cast: false }); add(new THREE.CylinderGeometry(0.55, 0.55, 0.1, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), K.window, W2 - 0.02, 6.7, z, hall, { cast: false }).rotation.y = Math.PI / 2; }
  // fireplace (left wall)
  { const z = 0; add(tbox(0.8, 3.2, 4.0), K.block, -W2 + 0.4, 1.6, z, hall); add(box(0.9, 1.7, 2.4), std({ color: '#0e0a08', roughness: 1 }), -W2 + 0.4, 0.85, z, hall); add(tbox(1.2, 0.35, 4.4), K.slab, -W2 + 0.55, 3.25, z, hall); add(tbox(1.0, 5.8, 2.8), K.block, -W2 + 0.3, 6.1, z, hall);
    for (let k = 0; k < 3; k++) { const l = add(cyl(0.12, 0.12, 1.3, 8).rotateX(Math.PI / 2), K.dark, -W2 + 0.5, 0.18, z - 0.3 + k * 0.3, hall); l.rotation.y = 0.3 * (k - 1); }
    for (let k = 0; k < 5; k++) { const f = add(new THREE.ConeGeometry(0.22 - k * 0.02, 0.7 + hash2(k, 3) * 0.4, 10), K.flame, -W2 + 0.55, 0.6, z - 0.6 + k * 0.3, hall, { cast: false }); f.userData.ndSkip = true; flames.push(f); hearth.push(f); }
    const fl = new THREE.PointLight('#ff9a40', 0, 14, 1.4); fl.position.set(-W2 + 1.6, 1.2, z); hall.add(fl); lamps.push(fl); }
  // long tables with food
  for (const tx of [-4.6, 4.6]) { add(tbox(1.6, 0.12, 9), K.wood, tx, 0.82, 1.5, hall); for (const z of [-2.6, 5.6]) for (const s of [-1, 1]) add(tbox(0.12, 0.8, 0.12), K.dark, tx + s * 0.6, 0.4, z, hall);
    for (const s of [-1, 1]) { add(tbox(0.4, 0.08, 9), K.wood, tx + s * 1.25, 0.48, 1.5, hall); add(tbox(0.08, 0.46, 0.08), K.dark, tx + s * 1.25, 0.23, -2.6, hall); add(tbox(0.08, 0.46, 0.08), K.dark, tx + s * 1.25, 0.23, 5.6, hall); }
    for (let k = 0; k < 7; k++) { const z = -2.2 + k * 1.2; add(cyl(0.2, 0.18, 0.03, 18), K.plate, tx - 0.4, 0.895, z, hall); add(cyl(0.2, 0.18, 0.03, 18), K.plate, tx + 0.4, 0.895, z + 0.3, hall); add(cyl(0.05, 0.035, 0.16, 10), K.gold, tx - 0.1, 0.96, z + 0.5, hall); }
    for (let k = 0; k < 3; k++) { const z = -1.4 + k * 3; const mt = add(new THREE.SphereGeometry(0.28, 16, 12), K.meat, tx, 1.05, z, hall); mt.scale.set(1.3, 0.75, 0.9); add(cyl(0.38, 0.34, 0.05, 20), K.plate, tx, 0.9, z, hall); for (let a = 0; a < 4; a++) add(new THREE.SphereGeometry(0.07, 10, 8), K.apple, tx + 0.35 + (a % 2) * 0.12, 0.95, z + 1.0 + Math.floor(a / 2) * 0.12, hall); const br = add(new THREE.CapsuleGeometry(0.08, 0.2, 4, 10), K.bread, tx - 0.25, 0.95, z + 1.2, hall); br.rotation.z = Math.PI / 2; } }
  // red carpet
  add(new THREE.PlaneGeometry(2.6, 18).rotateX(-Math.PI / 2), std({ color: '#8a1a2a', roughness: 0.95 }), 0, 0.006, 2, hall, { cast: false }); for (const s of [-1, 1]) add(new THREE.PlaneGeometry(0.14, 18).rotateX(-Math.PI / 2), K.gold, s * 1.2, 0.008, 2, hall, { cast: false });
  // chandeliers
  for (const z of [-4, 4]) { const c = new THREE.Group(); c.position.set(0, 6.6, z); hall.add(c); add(new THREE.TorusGeometry(1.1, 0.06, 8, 32).rotateX(Math.PI / 2), K.iron, 0, 0, 0, c); add(cyl(0.02, 0.02, 2.2, 6), K.iron, 0, 1.1, 0, c);
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; add(cyl(0.04, 0.04, 0.22, 8), K.white, Math.cos(a) * 1.1, 0.14, Math.sin(a) * 1.1, c); const f = add(new THREE.ConeGeometry(0.035, 0.1, 8), K.flame, Math.cos(a) * 1.1, 0.3, Math.sin(a) * 1.1, c, { cast: false }); f.userData.ndSkip = true; flames.push(f); }
    const l = new THREE.PointLight('#ffc070', 0, 16, 1.3); l.position.set(0, -0.4, 0); c.add(l); lamps.push(l); }
  for (const [x, z] of [[-W2 + 0.05, -8], [W2 - 0.05, -9.5], [-W2 + 0.05, 7], [W2 - 0.05, 5]]) torch(hall, x, 3.0, z, x < 0 ? Math.PI / 2 : -Math.PI / 2); }
// ---------- VILLAGE (x=-60) ----------
export const VIL = new THREE.Vector3(-60, 0, 0);
{ const v = new THREE.Group(); v.position.copy(VIL); scene.add(v);
  add(new THREE.PlaneGeometry(70, 10).rotateX(-Math.PI / 2), K.dirt, 0, 0.004, 1.5, v, { cast: false }).material.map.repeat.set(14, 2);
  const house = (x, z, w, d, h, ry = 0, seed = 1) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; v.add(g); add(tbox(w, 0.5, d), K.block, 0, 0.25, 0, g); const wm = K.timber.clone(); wm.map = TX.timber.clone(); wm.map.repeat.set(Math.round(w / 2.6), 1); wm.map.needsUpdate = true; add(box(w, h, d), wm, 0, 0.5 + h / 2, 0, g);
    const sh = new THREE.Shape(); sh.moveTo(-d / 2 - 0.6, 0); sh.lineTo(0, h * 0.85); sh.lineTo(d / 2 + 0.6, 0); const rg = new THREE.ExtrudeGeometry(sh, { depth: w + 1.0, bevelEnabled: false }); rg.translate(0, 0, -(w + 1.0) / 2); rg.rotateY(Math.PI / 2); const r = add(rg, K.thatch, 0, 0.5 + h - 0.05, 0, g); const uv = rg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.4, uv.getY(i) * 0.4);
    add(box(0.9, 1.7, 0.08), K.door, (hash2(seed, 1) - 0.5) * (w - 2), 1.35, d / 2 + 0.01, g); for (const s of [-1, 1]) { add(box(0.7, 0.6, 0.06), std({ color: '#2a3038', roughness: 0.3 }), s * w * 0.3, 2.0, d / 2 + 0.02, g); add(box(0.8, 0.08, 0.1), K.dark, s * w * 0.3, 1.66, d / 2 + 0.05, g); }
    add(tbox(0.6, 1.6, 0.6), K.block, w * 0.3, 0.5 + h + h * 0.6, -d * 0.15, g); };
  house(-12, -7, 6, 4.5, 3.2, 0, 1); house(-3, -7.5, 5, 4.2, 3.0, 0, 2); house(6, -7, 6.5, 4.6, 3.4, 0, 3); house(15, -7.4, 5, 4, 3.0, 0, 4); house(-8, 9, 5.5, 4.4, 3.2, Math.PI, 5); house(9, 9.5, 6, 4.2, 3.2, Math.PI, 6);
  // fence, stall, cart, chickens' pen
  { const b = new Batch(); for (let i = 0; i < 26; i++) { const x = -22 + i * 1.6; b.add(tbox(0.1, 1.0, 0.1), x, 0.5, -3.6); if (i < 25) { b.add(tbox(1.6, 0.08, 0.06), x + 0.8, 0.75, -3.6); b.add(tbox(1.6, 0.08, 0.06), x + 0.8, 0.4, -3.6); } } b.build(K.dark.clone(), v); }
  { const x = 2, z = -4.8; add(tbox(2.8, 0.1, 1.2), K.wood, x, 0.95, z, v); for (const sx of [-1.3, 1.3]) for (const sz of [-0.5, 0.5]) add(tbox(0.1, sz < 0 ? 2.6 : 2.2, 0.1), K.dark, x + sx, (sz < 0 ? 2.6 : 2.2) / 2, z + sz, v); const aw = add(new THREE.PlaneGeometry(3.0, 1.4, 1, 1), std({ map: ctex(cv(256, 128, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f2ead8' : '#2f6fb0'; g.fillRect(i * w / 8, 0, w / 8, h); } }), 1, 1), side: THREE.DoubleSide, roughness: 0.9 }), x, 2.45, z, v); aw.rotation.x = -Math.PI / 2 + 0.35;
    for (let k = 0; k < 9; k++) add(new THREE.SphereGeometry(0.1, 10, 8), [K.apple, K.bread, std({ color: '#e8a030', roughness: 0.5 })][k % 3], x - 1 + (k % 5) * 0.45, 1.08, z - 0.2 + Math.floor(k / 5) * 0.3, v); }
  for (let i = 0; i < 16; i++) pine(VIL.x - 30 + hash2(i, 3) * 60, -18 - hash2(i, 4) * 20, 1.2 + hash2(i, 5) * 0.8, i + 40);
  barrel(VIL.x - 6, -4.6); barrel(VIL.x - 5.3, -4.9); bale(VIL.x + 10, -4.5, 0.2);
  for (const x of [-16, -4.5, 16]) { add(cyl(0.08, 0.1, 3.2, 8), K.dark, x, 1.6, -3.0, v); const l = add(new THREE.SphereGeometry(0.16, 12, 8), std({ color: '#ffe0a0', emissive: '#ffb040', emissiveIntensity: 0.6 }), x, 3.1, -3.0, v); const pl = new THREE.PointLight('#ffa040', 0, 10, 1.6); pl.position.set(x, 3.0, -2.9); v.add(pl); lamps.push(pl); } }
finishTrees && BLOSSOM.length && finishTrees();

// =====================================================================================
// 3D FX pools
// =====================================================================================
const pool = (n, make) => { const arr = []; for (let i = 0; i < n; i++) { const m = make(i); m.visible = false; scene.add(m); arr.push(m); } return arr; };
const faceCam = (m) => { m.onBeforeRender = (r, s, cam) => { const rz = m.userData.rz || 0; m.quaternion.copy(cam.quaternion); m.rotateZ(rz); m.updateMatrixWorld(); }; };
const starTex = ctex(cv(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 50 : 115; g.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); } g.closePath(); g.lineJoin = 'round'; g.strokeStyle = '#241726'; g.lineWidth = 20; g.stroke(); g.fillStyle = '#ffd23a'; g.fill(); }));
const bonkTex = ctex(cv(512, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.font = `170px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = '#241726'; g.lineWidth = 26; g.strokeText('TAP!', w / 2, h / 2); g.fillStyle = '#ffd23a'; g.fillText('TAP!', w / 2, h / 2); }));
export const FXP = {
  spark: pool(30, () => { const g = new THREE.Group(); const m1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.1), new THREE.MeshBasicMaterial({ color: '#fff3a0', toneMapped: false })); m1.scale.set(0.35, 1.6, 0.35); const m2 = m1.clone(); m2.scale.set(1.6, 0.35, 0.35); g.add(m1, m2); return g; }),
  puff: pool(40, () => new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 2), std({ color: '#efe8dc', roughness: 1, transparent: true, opacity: 0.5, depthWrite: false }))),
  splash: pool(60, () => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.08, 1), phys({ color: '#e8f8ff', roughness: 0.05, transparent: true, opacity: 0.9 })); m.userData.ndSkip = true; return m; }),
  coin: pool(160, () => new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), std({ color: '#e2b860', roughness: 0.7 }))),
  petal: pool(160, (i) => { const g = new THREE.PlaneGeometry(0.09, 0.07); const m = new THREE.Mesh(g, std({ color: ['#f7c4d4', '#fbe0ea', '#f2a8c0'][i % 3], roughness: 0.6, side: THREE.DoubleSide })); m.castShadow = false; return m; }),
  conf: pool(70, (i) => new THREE.Mesh(box(0.08, 0.005, 0.04), std({ color: ['#e84a3a', '#f2c230', '#3a8ae0', '#3ab86a', '#b04ad0'][i % 5], roughness: 0.5, side: THREE.DoubleSide }))),
  ring: pool(12, () => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.035, 8, 40), new THREE.MeshBasicMaterial({ color: '#fff3c0', transparent: true, opacity: 0.7, depthWrite: false, toneMapped: false })); m.userData.ndSkip = true; return m; }),
  star: pool(16, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.4), new THREE.MeshBasicMaterial({ map: starTex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, toneMapped: false })); m.userData.ndSkip = true; faceCam(m); return m; }),
  bonk: pool(2, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), new THREE.MeshBasicMaterial({ map: bonkTex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, toneMapped: false })); m.userData.ndSkip = true; faceCam(m); return m; }),
  dust: pool(30, () => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 2), new THREE.MeshStandardMaterial({ color: '#c8bca8', transparent: true, opacity: 0.45, depthWrite: false, roughness: 1 })); m.userData.ndSkip = true; return m; }),
};

// =====================================================================================
// per-frame state
// =====================================================================================
export const applyWorld = (S, f) => {
  const t = f / 30;
  flags.forEach((m, i) => { const p = m.geometry.attributes.position, B = m.userData.base; for (let k = 0; k < p.count; k++) { const x = B[k * 3], y = B[k * 3 + 1]; if (m.userData.hang) p.setZ(k, Math.sin(y * 1.6 + t * 1.6 + i) * 0.05 * (1.7 - y) * 0.5); else p.setZ(k, Math.sin(x * 3 + t * 4 + i + y) * 0.14 * x); } p.needsUpdate = true; m.geometry.computeVertexNormals(); });
  flames.forEach((fl, i) => { const k = 1 + Math.sin(t * 13 + i * 1.7) * 0.12 + Math.sin(t * 21 + i) * 0.06; fl.scale.set(1 / Math.sqrt(k), k, 1 / Math.sqrt(k)); });
};
