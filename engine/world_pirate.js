// World for "The Road That Sings" — detailed PBR version (cars + environment). Characters are unchanged cards drawn by main.js.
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
// PIRATES: ocean, two sailing ships, the dark hold (x=200), captain's cabin (x=300), eye stage (x=-200)
// =====================================================================================
export const DECK = 2.4;
const W_ = (n) => n; // keep linter quiet
// ---------- textures ----------
const hullTex = (cols) => ctex(cv(512, 1024, (g, w, h) => { const Y = (y) => h - (y + 2.2) / 7.2 * h; // v maps world y -2.2..5
  for (let y = 0; y < h; y += 2) { const wy = -2.2 + (h - y) / h * 7.2; let c; if (wy < 0.25) c = cols.bottom; else if (wy > 1.5 && wy < 1.8) c = cols.wale; else if (wy > 2.75 && wy < 2.95) c = cols.stripe; else if (wy > 3.0) c = cols.top; else c = cols.wood; const n = 0.88 + vnoise(1, y * 0.08) * 0.2; const cc = new THREE.Color(c).multiplyScalar(n); g.fillStyle = '#' + cc.getHexString(); g.fillRect(0, y, w, 2); }
  g.fillStyle = 'rgba(20,10,4,0.45)'; for (let y = 0; y < h; y += 22) g.fillRect(0, y, w, 2); for (let r = 0; r < h / 22; r++) for (let k = 0; k < 3; k++) g.fillRect(((r * 137 + k * 170) % w), r * 22, 2, 22);
  g.fillStyle = 'rgba(255,255,255,0.05)'; for (let i = 0; i < 400; i++) g.fillRect(R() * w, R() * h, 18, 1); }), 1, 1);
const deckTex = ctex(cv(512, 512, (g, w) => { for (let i = 0; i < 16; i++) { const base = [[176, 128, 82], [160, 114, 72], [186, 138, 90], [150, 104, 64]][i % 4]; for (let x = 0; x < w; x += 2) { const n = 0.85 + vnoise(x * 0.03, i * 5) * 0.25; g.fillStyle = `rgb(${base[0] * n},${base[1] * n},${base[2] * n})`; g.fillRect(x, i * 32, 2, 32); } g.fillStyle = 'rgba(30,16,6,0.75)'; g.fillRect(0, i * 32, w, 2); g.fillRect(((i * 211) % w), i * 32, 2, 32); g.fillStyle = 'rgba(20,10,4,0.5)'; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(((i * 97 + k * 128) % w), i * 32 + 16, 1.6, 0, 7); g.fill(); } } }), 1, 1);
const deckN = ctex(normalFrom(cv(256, 256, (g, w) => { g.fillStyle = '#999'; g.fillRect(0, 0, w, w); g.fillStyle = '#222'; for (let i = 0; i < 16; i++) { g.fillRect(0, i * 16, w, 2); g.fillRect(((i * 105) % w), i * 16, 2, 16); } }), 3), 1, 1, false);
const sailTex = (col, mark) => ctex(cv(512, 512, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 64) { g.fillStyle = 'rgba(80,60,40,0.18)'; g.fillRect(x, 0, 3, h); } for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(90,70,40,${R() * 0.06})`; g.fillRect(R() * w, R() * h, 3, 3); } g.strokeStyle = 'rgba(80,60,40,0.4)'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
  if (mark === 'skull') { g.fillStyle = 'rgba(30,24,22,0.85)'; g.beginPath(); g.arc(w / 2, h * 0.45, 70, 0, 7); g.fill(); g.fillRect(w / 2 - 45, h * 0.5, 90, 60); g.fillStyle = col; g.beginPath(); g.arc(w / 2 - 26, h * 0.44, 18, 0, 7); g.arc(w / 2 + 26, h * 0.44, 18, 0, 7); g.fill(); g.strokeStyle = 'rgba(30,24,22,0.85)'; g.lineWidth = 26; g.beginPath(); g.moveTo(w / 2 - 120, h * 0.66); g.lineTo(w / 2 + 120, h * 0.86); g.moveTo(w / 2 + 120, h * 0.66); g.lineTo(w / 2 - 120, h * 0.86); g.stroke(); }
  if (mark === 'crown') { g.fillStyle = 'rgba(200,40,40,0.85)'; g.fillRect(w / 2 - 22, 40, 44, h - 80); g.fillRect(40, h / 2 - 22, w - 80, 44); } }), 1, 1, true);
const flagTex = (kind) => ctex(cv(512, 320, (g, w, h) => { if (kind === 'pirate') { g.fillStyle = '#121014'; g.fillRect(0, 0, w, h); g.fillStyle = '#f4f0e6'; g.beginPath(); g.arc(w / 2, h * 0.4, 62, 0, 7); g.fill(); g.fillRect(w / 2 - 36, h * 0.44, 72, 50); g.fillStyle = '#121014'; g.beginPath(); g.arc(w / 2 - 24, h * 0.4, 16, 0, 7); g.arc(w / 2 + 24, h * 0.4, 16, 0, 7); g.fill(); g.fillRect(w / 2 - 4, h * 0.5, 8, 16); g.strokeStyle = '#f4f0e6'; g.lineWidth = 22; g.lineCap = 'round'; g.beginPath(); g.moveTo(w / 2 - 110, h * 0.68); g.lineTo(w / 2 + 110, h * 0.92); g.moveTo(w / 2 + 110, h * 0.68); g.lineTo(w / 2 - 110, h * 0.92); g.stroke(); }
  else { g.fillStyle = '#1f4a8a'; g.fillRect(0, 0, w, h); g.fillStyle = '#f3cf63'; g.beginPath(); g.moveTo(w / 2 - 90, h * 0.7); g.lineTo(w / 2 - 90, h * 0.35); g.lineTo(w / 2 - 45, h * 0.5); g.lineTo(w / 2, h * 0.28); g.lineTo(w / 2 + 45, h * 0.5); g.lineTo(w / 2 + 90, h * 0.35); g.lineTo(w / 2 + 90, h * 0.7); g.fill(); } }), 1, 1);
const ropeM = std({ color: '#8a6a44', roughness: 0.9 }), mastM = std({ color: '#6a4426', roughness: 0.7, map: TX.bark }), ironM = std({ color: '#26262a', metalness: 0.7, roughness: 0.45 }), goldM = std({ color: '#e2b445', metalness: 1, roughness: 0.25 });
const deckM = std({ map: deckTex, normalMap: deckN, roughness: 0.75 }); deckM.map.repeat.set(3, 1);
// ---------- ship builder ----------
const flags = [], sails = [];
const makeShip = (o) => { const g = new THREE.Group(); scene.add(g); const L = o.L || 24, B = o.B || 6.4, H2 = L / 2;
  const Wx = (x) => { const u = x / H2; return u >= 0 ? B / 2 * Math.pow(Math.max(0, 1 - Math.pow(u, 2.1)), 0.75) : B / 2 * (1 - 0.32 * Math.pow(-u, 3)); };
  const top = (x) => DECK + 1.0 + 0.7 * Math.pow(x / H2, 2) + (x < -H2 + 6.2 ? 1.5 * Math.min(1, (-H2 + 6.2 - x) / 0.6) : 0);
  const bot = (x) => -1.7 + 0.9 * Math.pow(Math.abs(x / H2), 3);
  // hull shell
  const N = 90, M = 32, pos = [], uv = [], idx = []; for (let i = 0; i <= N; i++) { const x = -H2 + L * i / N; const w = Wx(x) + 0.02, t = top(x), b = bot(x); for (let j = 0; j <= M; j++) { const s = 1 - Math.abs(1 - 2 * j / M), sg = j < M / 2 ? 1 : -1; const y = t - (t - b) * s; const z = sg * w * Math.sqrt(Math.max(0, 1 - Math.pow(s, 3.2))) * (1 + 0.05 * Math.sin(s * Math.PI)); pos.push(x, y, z); uv.push(x / 3, (y + 2.2) / 7.2); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); hg.setIndex(idx); hg.computeVertexNormals();
  add(hg, std({ map: hullTex(o.cols), roughness: 0.65, side: THREE.DoubleSide }), 0, 0, 0, g);
  // transom (stern plate) + windows
  { const x0 = -H2, w = Wx(x0), t = top(x0); const sh = new THREE.Shape(); sh.moveTo(-w, t); sh.lineTo(w, t); sh.lineTo(w * 0.7, bot(x0) + 1.2); sh.lineTo(-w * 0.7, bot(x0) + 1.2); sh.closePath(); const tg = new THREE.ShapeGeometry(sh); tg.rotateY(-Math.PI / 2); add(tg, std({ color: o.cols.top, roughness: 0.6, side: THREE.DoubleSide }), x0 - 0.01, 0, 0, g);
    for (let k = -2; k <= 2; k++) { add(box(0.06, 0.7, 0.55), goldM, x0 - 0.05, DECK + 1.6, k * 0.8, g); add(box(0.04, 0.58, 0.44), o.night ? C.winNight : std({ color: '#ffd77a', emissive: '#ffb84a', emissiveIntensity: 0.5 }), x0 - 0.07, DECK + 1.6, k * 0.8, g, { cast: false }); }
    add(box(0.12, 0.12, w * 2), goldM, x0 - 0.05, t - 0.1, 0, g); add(box(0.1, 0.1, w * 1.8), goldM, x0 - 0.05, DECK + 0.9, 0, g); }
  // decks
  const deckShape = (y, x0, x1, inset) => { const sh = new THREE.Shape(); const pts = []; for (let i = 0; i <= 40; i++) { const x = x0 + (x1 - x0) * i / 40; pts.push([x, Wx(x) - inset]); } for (let i = 40; i >= 0; i--) { const x = x0 + (x1 - x0) * i / 40; pts.push([x, -(Wx(x) - inset)]); } sh.moveTo(...pts[0]); pts.slice(1).forEach((p) => sh.lineTo(...p)); const dg = new THREE.ShapeGeometry(sh); dg.rotateX(-Math.PI / 2); const p = dg.attributes.position, u = dg.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / 4, p.getZ(i) / 4); return dg; };
  add(deckShape(0, -H2 + 0.2, H2 - 0.4, 0.18), deckM, 0, DECK, 0, g, { cast: false });
  const qd = -H2 + 6.2; add(deckShape(0, -H2 + 0.2, qd, 0.2), deckM, 0, DECK + 1.6, 0, g, { cast: false });
  add(box(0.25, 1.6, Wx(qd) * 2 - 0.4), std({ color: o.cols.wood, roughness: 0.7 }), qd, DECK + 0.8, 0, g); for (const z of [-1.1, 1.1]) { add(box(0.07, 1.2, 0.07), goldM, qd + 0.12, DECK + 2.2, z * 1.6, g); } add(box(0.1, 0.08, Wx(qd) * 2 - 0.6), goldM, qd + 0.12, DECK + 2.75, 0, g);
  for (let k = 0; k < 6; k++) add(box(0.3, 0.12, 1.1), deckM, qd + 0.4 + k * 0.28, DECK + 0.2 + k * 0.27, Wx(qd) - 1.3, g); // stairs
  add(box(0.5, 1.0, 0.7), std({ color: '#5a3a22', roughness: 0.6 }), qd + 0.3, DECK + 0.5, -1.0, g); // cabin door
  add(box(0.06, 0.8, 0.5), std({ color: '#2a1a10' }), qd + 0.12, DECK + 0.5, -1.0, g);
  // ship's wheel on the quarterdeck
  { const wh = new THREE.Group(); wh.position.set(-H2 + 3.5, DECK + 1.6 + 1.25, 0); wh.rotation.y = Math.PI / 2; g.add(wh); add(new THREE.TorusGeometry(0.55, 0.05, 10, 32), std({ color: '#7a4a26', roughness: 0.5 }), 0, 0, 0, wh); for (let k = 0; k < 8; k++) { const sp = add(cyl(0.025, 0.025, 1.5, 8), std({ color: '#7a4a26', roughness: 0.5 }), 0, 0, 0, wh); sp.rotation.z = k * Math.PI / 8; } add(cyl(0.1, 0.1, 0.15, 12).rotateX(Math.PI / 2), goldM, 0, 0, 0, wh); add(box(0.2, 1.25, 0.2), std({ color: '#5a3a22' }), 0, -0.62, -0.15, wh); g.userData.wheel = wh; }
  // hatch grate
  { const hb = new Batch(); for (let k = 0; k < 7; k++) { hb.add(box(1.6, 0.08, 0.08), 0, 0.06, -0.72 + k * 0.24); hb.add(box(0.08, 0.08, 1.6), -0.72 + k * 0.24, 0.1, 0); } hb.add(box(1.8, 0.12, 0.12), 0, 0.06, 0.86).add(box(1.8, 0.12, 0.12), 0, 0.06, -0.86).add(box(0.12, 0.12, 1.8), 0.86, 0.06, 0).add(box(0.12, 0.12, 1.8), -0.86, 0.06, 0); const hm = hb.build(std({ color: '#6a4426', roughness: 0.7 }), g); hm.position.set(-2.5, DECK, 0); add(box(1.6, 0.02, 1.6), std({ color: '#050403' }), -2.5, DECK + 0.01, 0, g, { cast: false }); }
  // cannons through the bulwark
  { const cb = new Batch(), wb = new Batch(); for (const sz of [-1, 1]) for (let k = 0; k < 5; k++) { const x = -4 + k * 2.6, w = Wx(x); const br = cyl(0.12, 0.17, 1.7, 16); br.rotateX(Math.PI / 2); cb.add(br, x, DECK + 0.62, sz * (w - 0.5)); cb.add(cyl(0.2, 0.2, 0.1, 16).rotateX(Math.PI / 2), x, DECK + 0.62, sz * (w + 0.32)); wb.add(box(0.7, 0.35, 0.9), x, DECK + 0.3, sz * (w - 0.9)); for (const dx of [-0.25, 0.25]) for (const dz of [-0.3, 0.3]) wb.add(cyl(0.11, 0.11, 0.08, 12).rotateX(Math.PI / 2), x + dx, DECK + 0.11, sz * (w - 0.9) + dz); } cb.build(ironM.clone(), g); wb.build(std({ color: '#5a3a22', roughness: 0.75 }), g); }
  // masts, yards, sails, crow's nest, flag, rigging
  const masts = o.masts || [[7, 17], [0, 20], [-7.5, 15]]; const rig = new Batch();
  masts.forEach(([mx, mh], mi) => { const by = mi === 2 ? DECK + 1.6 : DECK; add(cyl(0.2, 0.28, mh, 16), mastM, mx, by + mh / 2, 0, g); for (let k = 0; k < 3; k++) add(cyl(0.3, 0.3, 0.12, 16), ironM, mx, by + 1 + k * mh * 0.3, 0, g);
    const yards = mi === 2 ? [[0.42, 5.6], [0.75, 4.4]] : [[0.36, 8.2], [0.62, 7.0], [0.86, 5.2]];
    for (let k = 0; k < yards.length; k++) { const [hy, len] = yards[k]; const y = by + mh * hy; add(cyl(0.09, 0.09, len, 10).rotateX(Math.PI / 2), mastM, mx + 0.25, y, 0, g); const nxt = k < yards.length - 1 ? by + mh * yards[k + 1][0] : y + 2.5; const sh = (nxt - y) * 0.92;
      const sg = new THREE.PlaneGeometry(len * 0.94, sh, 14, 12); sg.rotateY(Math.PI / 2); const sp = add(sg, std({ map: sailTex(o.sail, (mi === 1 && k === 1) ? o.mark : null), side: THREE.DoubleSide, roughness: 0.85 }), mx + 0.35, y + sh / 2 + 0.05, 0, g); sp.userData.base = sg.attributes.position.array.slice(); sp.userData.len = len; sp.userData.h = sh; sails.push(sp);
    }
    if (mi === 1) { add(cyl(0.9, 0.7, 0.55, 20, 1, true), std({ color: '#5a3a22', roughness: 0.7, side: THREE.DoubleSide }), mx, by + mh * 0.74, 0, g); add(cyl(0.9, 0.9, 0.06, 20), deckM, mx, by + mh * 0.74 - 0.27, 0, g); }
    // shrouds: lines from 0.8 mast height to the hull side
    for (const sz of [-1, 1]) for (let k = -2; k <= 2; k++) { const a = new THREE.Vector3(mx, by + mh * 0.8, 0), b = new THREE.Vector3(mx + k * 0.45, top(mx) - 0.05, sz * (Wx(mx) + 0.05)); const d = b.clone().sub(a), l = d.length(); const c = cyl(0.016, 0.016, l, 5); c.translate(0, l / 2, 0); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); c.translate(a.x, a.y, a.z); rig.add(c); }
    for (const sz of [-1, 1]) for (let k = 1; k < 10; k++) { const t = k / 10; const y = top(mx) + (by + mh * 0.8 - top(mx)) * t, z = sz * (Wx(mx) + 0.05) * (1 - t); rig.add(cyl(0.01, 0.01, 1.8 * (1 - t) + 0.1, 4).rotateZ(Math.PI / 2), mx, y, z); }
    // flag on top
    if (mi === 1 || o.flagAll) { const fg = new THREE.PlaneGeometry(2.4, 1.5, 14, 6); fg.translate(1.2, 0, 0); const f = add(fg, std({ map: flagTex(o.flag), side: THREE.DoubleSide, roughness: 0.9 }), mx, by + mh + 0.4, 0, g, { cast: false }); f.userData.base = fg.attributes.position.array.slice(); flags.push(f); add(cyl(0.03, 0.03, 1.6, 6), mastM, mx, by + mh + 0.3, 0, g); } });
  // stays bow↔masts, bowsprit
  { const bs = add(cyl(0.12, 0.18, 6, 12), mastM, H2 + 1.6, DECK + 1.9, 0, g); bs.rotation.z = -1.25; const bt = new THREE.Vector3(H2 + 4.3, DECK + 3.0, 0); masts.forEach(([mx, mh], mi) => { const by = mi === 2 ? DECK + 1.6 : DECK; const a = new THREE.Vector3(mx, by + mh * 0.95, 0); const b = mi === 0 ? bt : new THREE.Vector3(masts[mi - 1][0], (mi - 1 === 2 ? DECK + 1.6 : DECK) + masts[mi - 1][1] * 0.5, 0); const d = b.clone().sub(a), l = d.length(); const c = cyl(0.02, 0.02, l, 5); c.translate(0, l / 2, 0); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); c.translate(a.x, a.y, a.z); rig.add(c); });
    const jib = new THREE.BufferGeometry(); jib.setAttribute('position', new THREE.Float32BufferAttribute([H2 + 3.8, DECK + 2.8, 0, masts[0][0] + 0.3, DECK + masts[0][1] * 0.9, 0, masts[0][0] + 0.6, DECK + 1.6, 0], 3)); jib.setAttribute('uv', new THREE.Float32BufferAttribute([1, 0, 0, 1, 0, 0], 2)); jib.computeVertexNormals(); add(jib, std({ map: sailTex(o.sail), side: THREE.DoubleSide, roughness: 0.85 }), 0, 0, 0.02, g); }
  rig.build(ropeM.clone(), g, { cast: false });
  // deck clutter: barrels, crates, rope coils, lanterns
  const barrelGeo = new THREE.LatheGeometry([[0.0, 0], [0.32, 0], [0.38, 0.2], [0.41, 0.45], [0.38, 0.7], [0.32, 0.9], [0, 0.9]].map(([r, y]) => new THREE.Vector2(r, y)), 20);
  const bM = std({ map: TX.planks, color: '#c08a58', roughness: 0.7 }); for (const [x, z, s] of o.barrels || [[3.5, 2.0, 1], [4.2, 2.1, 1], [3.8, 1.3, 1], [-4.8, -2.0, 1]]) { add(barrelGeo, bM, x, DECK, z, g).scale.setScalar(s); for (const yy of [0.18, 0.72]) add(new THREE.TorusGeometry(0.4, 0.025, 6, 24).rotateX(Math.PI / 2), ironM, x, DECK + yy, z, g); }
  for (const [x, z] of o.crates || [[5.6, -1.8], [6.3, -1.6]]) add(tbox(0.8, 0.7, 0.8, 0.8), std({ map: TX.planks, color: '#d0a070', roughness: 0.75 }), x, DECK + 0.35, z, g);
  for (const [x, z] of [[1.8, -2.1], [-1.4, 2.2]]) { add(new THREE.TorusGeometry(0.34, 0.09, 8, 20).rotateX(Math.PI / 2), ropeM, x, DECK + 0.09, z, g); add(new THREE.TorusGeometry(0.22, 0.08, 8, 18).rotateX(Math.PI / 2), ropeM, x, DECK + 0.24, z, g); }
  for (const z of [-2.0, 2.0]) { add(box(0.18, 0.28, 0.18), std({ color: '#ffd77a', emissive: '#ffb84a', emissiveIntensity: 1.2 }), -H2 + 0.3, top(-H2) + 0.35, z, g, { cast: false }); add(box(0.24, 0.05, 0.24), ironM, -H2 + 0.3, top(-H2) + 0.52, z, g); }
  g.userData.top = top; g.userData.W = Wx; g.userData.L = L; return g; };
export const pship = makeShip({ cols: { bottom: '#5a2a1e', wale: '#141012', stripe: '#c9a23e', top: '#1e1612', wood: '#5e3a22' }, sail: '#efe4cc', mark: 'skull', flag: 'pirate' });
export const tship = makeShip({ cols: { bottom: '#7a3a22', wale: '#141012', stripe: '#e2b445', top: '#1f3a6a', wood: '#2a4a7a' }, sail: '#fbf8f0', mark: 'crown', flag: 'crown', barrels: [[2.5, -2.0, 1], [3.2, -2.1, 1]], crates: [[5.5, 1.8], [6.2, 1.6], [5.8, 1.2]] });
tship.position.set(0, 0, -9.6);
// grappling ropes between the ships (shown when boarding)
export const grapples = new THREE.Group(); scene.add(grapples); for (let k = 0; k < 4; k++) { const x = -3 + k * 3; const a = new THREE.Vector3(x, DECK + 1.0, -2.9), b = new THREE.Vector3(x + 0.3, DECK + 1.0, -9.6 + 2.9); const d = b.clone().sub(a), l = d.length(); const c = cyl(0.02, 0.02, l, 5); c.translate(0, l / 2, 0); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); c.translate(a.x, a.y, a.z); add(c, ropeM, 0, 0, 0, grapples); add(new THREE.TorusGeometry(0.12, 0.025, 6, 12, Math.PI * 1.4), ironM, b.x, b.y + 0.05, b.z, grapples); } grapples.visible = false;
// swing ropes from the yard (pirates swinging aboard)
export const swingRopes = []; for (let k = 0; k < 3; k++) { const r = add(cyl(0.02, 0.02, 1, 5).translate(0, -0.5, 0), ropeM, 0, 0, 0, scene); r.visible = false; swingRopes.push(r); }

// ---------- ocean (animated displaced grid) ----------
const waterN = ctex(normalFrom(noiseCanvas(256, 256, 18, 4, (n) => [n * 255, 0, 0]), 2.2), 30, 30, false);
export const oceanU = { t: 0 };
const OCEAN_SEG = 150, OCEAN_SIZE = 240;
const oceanGeo = new THREE.PlaneGeometry(OCEAN_SIZE, OCEAN_SIZE, OCEAN_SEG, OCEAN_SEG); oceanGeo.rotateX(-Math.PI / 2);
const oceanMat = phys({ color: '#14506e', roughness: 0.12, metalness: 0.05, normalMap: waterN, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 1.25, clearcoat: 0.6, clearcoatRoughness: 0.15 });
export const ocean = add(oceanGeo, oceanMat, 0, 0, 0, scene, { cast: false });
const farSea = add(new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), phys({ color: '#14506e', roughness: 0.15, envMapIntensity: 1.2, normalMap: waterN, normalScale: new THREE.Vector2(0.2, 0.2) }), 0, -0.25, 0, scene, { cast: false });
export const waveH = (x, z, t) => 0.28 * Math.sin(x * 0.11 + z * 0.05 + t * 1.1) + 0.16 * Math.sin(x * 0.05 - z * 0.13 + t * 0.8) + 0.08 * Math.sin(x * 0.31 + z * 0.22 + t * 1.9) + 0.05 * Math.sin(-x * 0.45 + z * 0.37 + t * 2.4);
const oceanBase = oceanGeo.attributes.position.array.slice();
const updateOcean = (t, cx, cz) => { const p = oceanGeo.attributes.position; ocean.position.set(Math.round(cx / 4) * 4, 0, Math.round(cz / 4) * 4); for (let i = 0; i < p.count; i++) { const x = oceanBase[i * 3] + ocean.position.x, z = oceanBase[i * 3 + 2] + ocean.position.z; const hullDist = Math.min(Math.abs(z), Math.abs(z + 9.6)); p.setY(i, waveH(x, z, t)); } p.needsUpdate = true; oceanGeo.computeVertexNormals(); waterN.offset.set(t * 0.01, t * 0.006); };
// distant islands
{ const isl = (x, z, r, h) => { const gg = new THREE.SphereGeometry(r, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2); const p = gg.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + (fbm(p.getX(i) / 10 + x, p.getZ(i) / 10, 3) - 0.5) * 0.5; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } gg.computeVertexNormals(); const col = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const y = p.getY(i) / r; const c = y < 0.08 ? [0.86, 0.8, 0.6] : [0.22, 0.45, 0.2]; col.set(c, i * 3); } gg.setAttribute('color', new THREE.BufferAttribute(col, 3)); const m = add(gg, std({ vertexColors: true, roughness: 0.9 }), x, -0.5, z, scene, { cast: false }); m.scale.y = h / r; };
  isl(-260, -420, 70, 40); isl(320, -520, 90, 60); isl(520, 160, 60, 30); isl(-480, 260, 80, 45); }

// =====================================================================================
// THE DARK HOLD (x = 200)
// =====================================================================================
export const HOLD = new THREE.Vector3(200, 0, 0);
const hold = new THREE.Group(); hold.position.copy(HOLD); scene.add(hold);
{ const fm = std({ map: deckTex.clone(), normalMap: deckN, roughness: 0.8 }); fm.map.repeat.set(4, 2); fm.map.needsUpdate = true; add(new THREE.PlaneGeometry(16, 8).rotateX(-Math.PI / 2), fm, 0, 0, 0, hold, { cast: false });
  const wall = std({ map: hullTex({ bottom: '#4a3020', wale: '#3a2416', stripe: '#4a3020', top: '#4a3020', wood: '#5a3a24' }), roughness: 0.85, side: THREE.BackSide }); const cg = new THREE.CylinderGeometry(4.2, 4.2, 16, 40, 1, true, Math.PI * 0.5, Math.PI); cg.rotateZ(Math.PI / 2); const cw = add(cg, wall, 0, 1.3, 0, hold, { cast: false }); cw.scale.set(1, 1, 1);
  add(new THREE.PlaneGeometry(16, 8).rotateX(Math.PI / 2), std({ map: deckTex, roughness: 0.85 }), 0, 3.3, 0, hold, { cast: false });
  const bb = new Batch(); for (let k = -7; k <= 7; k += 2) { bb.add(box(0.28, 0.32, 8), k, 3.12, 0); for (const sz of [-1, 1]) bb.add(box(0.22, 3.2, 0.25), k, 1.6, sz * 3.7, 0, 0, sz * 0.08); } bb.build(std({ color: '#4a2e1a', roughness: 0.8 }), hold);
  for (const sx of [-1, 1]) add(box(0.3, 3.4, 8), std({ color: '#3a2416', roughness: 0.9 }), sx * 7.9, 1.6, 0, hold, { cast: false }); }
// hatch light shaft + ladder at x=-5
{ add(box(1.6, 0.05, 1.6), new THREE.MeshBasicMaterial({ color: '#fff4d8', toneMapped: false }), -5, 3.28, 0, hold, { cast: false }); const sh = add(new THREE.CylinderGeometry(0.8, 1.6, 3.3, 4, 1, true).rotateY(Math.PI / 4), new THREE.MeshBasicMaterial({ color: '#fff0c0', transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), -5, 1.65, 0, hold, { cast: false }); sh.userData.ndSkip = true;
  for (const sz of [-0.4, 0.4]) { const r = add(box(0.08, 3.6, 0.08), std({ color: '#6a4426' }), -4.6, 1.6, sz, hold); r.rotation.z = -0.35; } for (let k = 0; k < 8; k++) add(box(0.06, 0.06, 0.8), std({ color: '#6a4426' }), -4.6 + (k * 0.4 - 1.6) * Math.sin(0.35) * -1 + 0.0, 0.2 + k * 0.4, 0, hold);
  const sp = new THREE.SpotLight('#fff0d0', 0, 12, 0.6, 0.5, 1.2); sp.position.set(-5, 3.2, 0); sp.target.position.set(-5, 0, 0.3); hold.add(sp); hold.add(sp.target); hold.userData.hatch = sp; }
// barrels, crates, sacks, chest
export const HOLD_HIDE = [[1.5, -2.6], [3.2, 2.4], [5.6, -2.2], [0.2, 2.6]]; // enemy hiding spots (behind crates)
{ const barrelGeo = new THREE.LatheGeometry([[0.0, 0], [0.34, 0], [0.4, 0.22], [0.44, 0.5], [0.4, 0.78], [0.34, 1.0], [0, 1.0]].map(([r, y]) => new THREE.Vector2(r, y)), 22); const bM = std({ map: TX.planks, color: '#b88454', roughness: 0.7 });
  for (const [x, z] of [[-2.5, -2.8], [-1.6, -3.0], [-2.1, -2.2], [4.4, 3.0], [6.6, 2.8], [-6.4, 2.6]]) { add(barrelGeo, bM, x, 0, z, hold); for (const yy of [0.2, 0.8]) add(new THREE.TorusGeometry(0.43, 0.025, 6, 24).rotateX(Math.PI / 2), ironM, x, yy, z, hold); }
  const cM = std({ map: TX.planks, color: '#c89a68', roughness: 0.75 }); for (const [x, z, s] of [[1.5, -2.0, 1.1], [3.2, 1.8, 1.0], [5.6, -1.6, 1.15], [0.2, 2.0, 0.9], [-0.6, -2.8, 0.8], [6.8, -2.8, 0.8]]) { const c = add(tbox(s, s, s, 0.8), cM, x, s / 2 + (s < 0.8 ? 1.1 : 0), z, hold); add(box(s + 0.02, 0.08, 0.1), std({ color: '#5a3820' }), x, s * 0.5 + (s < 0.8 ? 1.1 : 0), z + s / 2, hold); }
  for (const [x, z] of [[-3.6, 2.8], [-3.0, 3.0], [7.0, 0.8]]) { const sk = new THREE.SphereGeometry(0.42, 16, 12); sk.scale(1, 0.75, 0.8); add(sk, std({ color: '#c8b08a', roughness: 1 }), x, 0.3, z, hold); }
  // treasure chest
  const ch = new THREE.Group(); ch.position.set(6.2, 0, 0.2); hold.add(ch); const wM = std({ color: '#6a3a1e', roughness: 0.6 }); add(box(1.2, 0.65, 0.75), wM, 0, 0.33, 0, ch); const lidG = new THREE.CylinderGeometry(0.375, 0.375, 1.2, 20, 1, false, 0, Math.PI); lidG.rotateZ(Math.PI / 2); const lid = new THREE.Group(); lid.position.set(0, 0.65, -0.375); ch.add(lid); add(lidG, wM, 0, 0, 0.375, lid); for (const x of [-0.45, 0, 0.45]) add(box(0.08, 0.67, 0.78), goldM, x, 0.33, 0, ch);
  add(box(0.18, 0.2, 0.06), goldM, 0, 0.55, 0.4, ch); const coins = new Batch(); for (let i = 0; i < 60; i++) coins.add(cyl(0.06, 0.06, 0.015, 12), (R() - 0.5) * 1.0, 0.62 + R() * 0.14, (R() - 0.5) * 0.6, R() * 0.6, 0, R() * 0.6); coins.build(goldM.clone(), ch, { cast: false }); hold.userData.lid = lid; hold.userData.chest = ch; }
export const holdLanterns = []; for (const x of [-2, 3]) { const l = new THREE.PointLight('#ffb060', 0, 9, 1.4); l.position.set(x, 2.6, 0); hold.add(l); holdLanterns.push(l); add(box(0.2, 0.3, 0.2), std({ color: '#ffd77a', emissive: '#ff9a3a', emissiveIntensity: 0 }), x, 2.7, 0, hold, { cast: false }).userData.lantern = true; }

// =====================================================================================
// CAPTAIN'S CABIN (x = 300): table + food, hammock, bath tub
// =====================================================================================
export const CABIN = new THREE.Vector3(300, 0, 0);
const cabin = new THREE.Group(); cabin.position.copy(CABIN); scene.add(cabin);
{ const fm = std({ map: deckTex.clone(), normalMap: deckN, roughness: 0.7 }); fm.map.repeat.set(3, 2); fm.map.needsUpdate = true; add(new THREE.PlaneGeometry(12, 8).rotateX(-Math.PI / 2), fm, 0, 0, 0, cabin, { cast: false });
  const wm = std({ color: '#6a4428', map: TX.planks, roughness: 0.75 }); for (const [w, x, z, ry] of [[12, 0, -4, 0], [8, -6, 0, Math.PI / 2], [8, 6, 0, Math.PI / 2], [12, 0, 4, 0]]) { const m = add(tbox(w, 3.4, 0.2, 2), wm, x, 1.7, z, cabin, { cast: false }); m.rotation.y = ry; }
  add(new THREE.PlaneGeometry(12, 8).rotateX(Math.PI / 2), std({ color: '#4a2e1a', roughness: 0.8 }), 0, 3.4, 0, cabin, { cast: false }); const bb = new Batch(); for (let k = -5; k <= 5; k += 1.5) bb.add(box(0.2, 0.25, 8), k, 3.25, 0); bb.build(std({ color: '#3a2214' }), cabin);
  // stern windows (back wall) with sunlight
  for (let k = -2; k <= 2; k++) { add(box(1.0, 1.3, 0.12), goldM, k * 1.4, 1.9, -3.92, cabin); add(new THREE.PlaneGeometry(0.86, 1.16), new THREE.MeshBasicMaterial({ color: '#cfeaff', toneMapped: false }), k * 1.4, 1.9, -3.85, cabin, { cast: false }); add(box(0.04, 1.16, 0.06), goldM, k * 1.4, 1.9, -3.84, cabin); add(box(0.86, 0.04, 0.06), goldM, k * 1.4, 1.9, -3.84, cabin); }
  const sl = new THREE.SpotLight('#fff2d8', 0, 14, 0.8, 0.6, 1.1); sl.position.set(0, 2.6, -3.5); sl.target.position.set(0, 0, 1); cabin.add(sl); cabin.add(sl.target); lamps.push(sl);
  // map on the wall
  const mapT = ctex(cv(512, 384, (g, w, h) => { g.fillStyle = '#e8d4a4'; g.fillRect(0, 0, w, h); g.strokeStyle = '#7a5a2a'; g.lineWidth = 3; for (let i = 0; i < 3; i++) { g.beginPath(); let x = 60 + i * 150, y = 80 + i * 60; g.moveTo(x, y); for (let k = 0; k < 10; k++) { x += (R() - 0.3) * 30; y += (R() - 0.5) * 30; g.lineTo(x, y); } g.closePath(); g.stroke(); } g.strokeStyle = '#c0392b'; g.setLineDash([10, 8]); g.lineWidth = 4; g.beginPath(); g.moveTo(80, 300); g.quadraticCurveTo(250, 120, 420, 260); g.stroke(); g.setLineDash([]); g.fillStyle = '#c0392b'; g.font = `70px ${FONT}`; g.fillText('X', 400, 290); }));
  add(new THREE.PlaneGeometry(1.8, 1.35), std({ map: mapT, roughness: 0.9 }), -5.88, 2.0, 0.5, cabin, { cast: false }).rotation.y = Math.PI / 2;
  // table + food
  const tb = new THREE.Group(); tb.position.set(-2.5, 0, 0.5); cabin.add(tb); add(box(2.2, 0.08, 1.2), std({ color: '#7a4a26', roughness: 0.45 }), 0, 0.82, 0, tb); for (const [x, z] of [[-0.95, -0.5], [0.95, -0.5], [-0.95, 0.5], [0.95, 0.5]]) add(cyl(0.05, 0.05, 0.82, 8), std({ color: '#5a3820' }), x, 0.41, z, tb);
  add(cyl(0.3, 0.26, 0.04, 24), C.white, 0.2, 0.88, 0.1, tb); const leg = new THREE.Group(); leg.position.set(0.2, 0.95, 0.1); tb.add(leg); add(new THREE.SphereGeometry(0.16, 16, 12).scale(1.3, 0.9, 1), std({ color: '#a8642a', roughness: 0.5 }), 0, 0, 0, leg); add(cyl(0.03, 0.03, 0.22, 8).rotateZ(1.1), C.white, 0.2, 0.06, 0, leg);
  add(cyl(0.08, 0.07, 0.18, 12), std({ color: '#8a8a90', metalness: 0.8, roughness: 0.3 }), -0.5, 0.95, 0.2, tb); add(cyl(0.05, 0.05, 0.25, 10), C.white, 0.7, 0.98, -0.3, tb); add(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffcf60', toneMapped: false }), 0.7, 1.13, -0.3, tb, { cast: false });
  for (let i = 0; i < 3; i++) add(new THREE.SphereGeometry(0.07, 12, 10), std({ color: ['#c0392b', '#e8b030', '#3ab86a'][i], roughness: 0.4 }), -0.2 + i * 0.12, 0.92, -0.35, tb);
  // hammock between two posts
  { for (const x of [1.2, 4.6]) add(box(0.15, 3.3, 0.15), std({ color: '#4a2e1a' }), x, 1.65, -2.4, cabin); const hg = new THREE.PlaneGeometry(3.0, 0.9, 20, 4); const p = hg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setXYZ(i, x, -Math.pow(1 - Math.pow(x / 1.5, 2), 1) * 0.5 - Math.abs(y) * 0.3, y); } hg.rotateX(0); hg.computeVertexNormals(); const hm = add(hg, std({ color: '#d8c49a', roughness: 0.95, side: THREE.DoubleSide }), 2.9, 1.5, -2.4, cabin); cabin.userData.hammock = hm; for (const x of [1.25, 4.55]) { const r = add(cyl(0.015, 0.015, 0.4, 4), ropeM, x, 1.6, -2.4, cabin); } }
  // bath tub (half barrel) with water and bubbles
  { const tub = new THREE.Group(); tub.position.set(3.0, 0, 1.6); cabin.add(tub); const tg = new THREE.LatheGeometry([[0.9, 0], [1.0, 0.3], [1.02, 0.7], [0.96, 0.72], [0.9, 0.1], [0, 0.1]].map(([r, y]) => new THREE.Vector2(r, y)), 32); add(tg, std({ map: TX.planks, color: '#b88454', roughness: 0.6, side: THREE.DoubleSide }), 0, 0, 0, tub); for (const yy of [0.15, 0.55]) add(new THREE.TorusGeometry(1.0, 0.03, 6, 32).rotateX(Math.PI / 2), ironM, 0, yy, 0, tub);
    add(new THREE.CircleGeometry(0.93, 32).rotateX(-Math.PI / 2), phys({ color: '#9ad0e8', roughness: 0.05, transmission: 0, transparent: true, opacity: 0.8, envMapIntensity: 1.5 }), 0, 0.6, 0, tub, { cast: false }); const bub = new Batch(); for (let i = 0; i < 40; i++) { const a = R() * 6.28, r = R() * 0.85; bub.add(new THREE.SphereGeometry(0.03 + R() * 0.05, 10, 8), Math.cos(a) * r, 0.61, Math.sin(a) * r); } bub.build(phys({ color: '#ffffff', roughness: 0.1, transparent: true, opacity: 0.85 }), tub, { cast: false });
    const duck = new THREE.Group(); duck.position.set(0.4, 0.66, 0.2); tub.add(duck); add(new THREE.SphereGeometry(0.12, 14, 10).scale(1.3, 0.9, 1), std({ color: '#f5c02e', roughness: 0.4 }), 0, 0, 0, duck); add(new THREE.SphereGeometry(0.08, 12, 10), std({ color: '#f5c02e', roughness: 0.4 }), 0.1, 0.12, 0, duck); add(new THREE.ConeGeometry(0.03, 0.08, 8).rotateZ(-Math.PI / 2), std({ color: '#ff7a1a' }), 0.2, 0.12, 0, duck); cabin.userData.duck = duck; }
  const pl = new THREE.PointLight('#ffcf90', 2, 10, 1.4); pl.position.set(-2.5, 2.6, 0.5); cabin.add(pl); lamps.push(pl); }

// =====================================================================================
// EYE STAGE (x = -200): giant eye, pupil that widens, hourglass
// =====================================================================================
export const EYES = new THREE.Vector3(-200, 0, 0);
const eyeSt = new THREE.Group(); eyeSt.position.copy(EYES); scene.add(eyeSt);
{ const bg = ctex(cv(256, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0e1220'); gr.addColorStop(1, '#242a40'); g.fillStyle = gr; g.fillRect(0, 0, w, h); })); add(new THREE.PlaneGeometry(60, 40), new THREE.MeshBasicMaterial({ map: bg }), 0, 10, -10, eyeSt, { cast: false }); add(new THREE.PlaneGeometry(60, 40).rotateX(-Math.PI / 2), std({ color: '#1a1e2c', roughness: 0.5 }), 0, 0, 0, eyeSt, { cast: false });
  add(cyl(1.2, 1.4, 0.4, 32), std({ color: '#2a2e3e', metalness: 0.5, roughness: 0.4 }), 0, 0.2, 0, eyeSt); }
export const eyeball = new THREE.Group(); eyeball.position.set(0, 2.4, 0); eyeSt.add(eyeball);
{ const vein = ctex(cv(512, 256, (g, w, h) => { g.fillStyle = '#fbf6f0'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(200,60,60,0.45)'; g.lineWidth = 2; for (let i = 0; i < 16; i++) { g.beginPath(); let x = R() * w, y = R() < 0.5 ? 0 : h; g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (R() - 0.5) * 40; y += (y < h / 2 ? 1 : -1) * 12; g.lineTo(x, y); } g.stroke(); } }));
  add(new THREE.SphereGeometry(1.6, 48, 32), phys({ map: vein, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.03 }), 0, 0, 0, eyeball);
  const irisT = ctex(cv(512, 512, (g, w) => { const c = w / 2; const gr = g.createRadialGradient(c, c, 40, c, c, c); gr.addColorStop(0, '#3a2412'); gr.addColorStop(0.5, '#7a4a1e'); gr.addColorStop(0.9, '#5a3410'); gr.addColorStop(1, '#2a1808'); g.fillStyle = gr; g.beginPath(); g.arc(c, c, c, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,220,150,0.35)'; g.lineWidth = 3; for (let i = 0; i < 90; i++) { const a = i / 90 * Math.PI * 2; g.beginPath(); g.moveTo(c + Math.cos(a) * 60, c + Math.sin(a) * 60); g.lineTo(c + Math.cos(a + 0.05) * (c - 10), c + Math.sin(a + 0.05) * (c - 10)); g.stroke(); } }));
  const irisG = new THREE.SphereGeometry(1.612, 48, 16, 0, Math.PI * 2, 0, 0.5); irisG.rotateX(Math.PI / 2); const iuv = irisG.attributes.uv, ip = irisG.attributes.position; for (let i = 0; i < iuv.count; i++) iuv.setXY(i, 0.5 + ip.getX(i) / (2 * 0.77), 0.5 + ip.getY(i) / (2 * 0.77)); const iris = add(irisG, std({ map: irisT, roughness: 0.35 }), 0, 0, 0, eyeball, { cast: false }); iris.position.z = 0;
  const pupil = add(new THREE.CircleGeometry(0.3, 40), std({ color: '#050505', roughness: 0.3 }), 0, 0, 1.618, eyeball, { cast: false }); eyeball.userData.pupil = pupil;
  add(new THREE.SphereGeometry(1.64, 48, 32, 0, Math.PI * 2, 0, 0.5).rotateX(Math.PI / 2), phys({ color: '#ffffff', roughness: 0, transparent: true, opacity: 0.12, clearcoat: 1 }), 0, 0, 0, eyeball, { cast: false });
  for (const [x, y] of [[0.35, 0.35]]) add(new THREE.CircleGeometry(0.1, 16), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), x, y, 1.6, eyeball, { cast: false }); }
export const hourglass = new THREE.Group(); hourglass.position.set(2.6, 0, 1.0); eyeSt.add(hourglass);
{ const gm = phys({ color: '#e8f4ff', roughness: 0.02, transparent: true, opacity: 0.35, side: THREE.DoubleSide }); const prof = [[0.05, 0], [0.42, 0.05], [0.45, 0.4], [0.08, 0.8], [0.45, 1.2], [0.42, 1.55], [0.05, 1.6]].map(([r, y]) => new THREE.Vector2(r, y)); add(new THREE.LatheGeometry(prof, 32), gm, 0, 0.2, 0, hourglass, { cast: false });
  for (const y of [0.1, 1.9]) add(cyl(0.6, 0.6, 0.12, 24), std({ color: '#7a4a26', roughness: 0.4 }), 0, y, 0, hourglass); for (const a of [0, 2.1, 4.2]) add(cyl(0.035, 0.035, 1.8, 8), goldM, Math.cos(a) * 0.52, 1.0, Math.sin(a) * 0.52, hourglass);
  const sandM = std({ color: '#e8c070', roughness: 0.9 }); const top = add(new THREE.ConeGeometry(0.38, 0.5, 24).rotateX(Math.PI), sandM, 0, 1.45, 0, hourglass); const bot = add(new THREE.ConeGeometry(0.4, 0.4, 24), sandM, 0, 0.42, 0, hourglass); const stream = add(cyl(0.012, 0.012, 0.75, 6), sandM, 0, 0.82, 0, hourglass); hourglass.userData = { top, bot, stream }; }
const sunMoon = new THREE.Group(); sunMoon.position.set(-2.6, 3.8, 0); eyeSt.add(sunMoon); { add(new THREE.SphereGeometry(0.45, 24, 16), new THREE.MeshBasicMaterial({ color: '#ffd23a', toneMapped: false }), 0, 0, 0, sunMoon, { cast: false }); for (let k = 0; k < 10; k++) { const r = add(box(0.06, 0.3, 0.06), new THREE.MeshBasicMaterial({ color: '#ffd23a', toneMapped: false }), Math.cos(k * 0.628) * 0.7, Math.sin(k * 0.628) * 0.7, 0, sunMoon, { cast: false }); r.rotation.z = k * 0.628 - Math.PI / 2; } }

// =====================================================================================
// 3D FX pools
// =====================================================================================
const pool = (n, make) => { const arr = []; for (let i = 0; i < n; i++) { const m = make(i); m.visible = false; scene.add(m); arr.push(m); } return arr; };
const faceCam = (m) => { m.onBeforeRender = (r, s, cam) => { const rz = m.userData.rz || 0; m.quaternion.copy(cam.quaternion); m.rotateZ(rz); m.updateMatrixWorld(); }; };
const starTex = ctex(cv(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 50 : 115; g.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); } g.closePath(); g.lineJoin = 'round'; g.strokeStyle = '#241726'; g.lineWidth = 20; g.stroke(); g.fillStyle = '#ffd23a'; g.fill(); }));
const bonkTex = ctex(cv(512, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.font = `170px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = '#241726'; g.lineWidth = 26; g.strokeText('BONK!', w / 2, h / 2); g.fillStyle = '#ffd23a'; g.fillText('BONK!', w / 2, h / 2); }));
export const FXP = {
  spark: pool(30, () => { const g = new THREE.Group(); const m1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.1), new THREE.MeshBasicMaterial({ color: '#fff3a0', toneMapped: false })); m1.scale.set(0.35, 1.6, 0.35); const m2 = m1.clone(); m2.scale.set(1.6, 0.35, 0.35); g.add(m1, m2); return g; }),
  puff: pool(40, () => new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 2), std({ color: '#e8e2d8', roughness: 1, transparent: true, opacity: 0.85 }))),
  splash: pool(60, () => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.08, 1), phys({ color: '#e8f8ff', roughness: 0.05, transparent: true, opacity: 0.9 })); m.userData.ndSkip = true; return m; }),
  coin: pool(70, () => new THREE.Mesh(cyl(0.09, 0.09, 0.02, 16), std({ color: '#f0c050', metalness: 1, roughness: 0.2 }))),
  conf: pool(70, (i) => new THREE.Mesh(box(0.08, 0.005, 0.04), std({ color: ['#e84a3a', '#f2c230', '#3a8ae0', '#3ab86a', '#b04ad0'][i % 5], roughness: 0.5, side: THREE.DoubleSide }))),
  ring: pool(12, () => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.035, 8, 40), new THREE.MeshBasicMaterial({ color: '#fff3c0', transparent: true, opacity: 0.7, depthWrite: false, toneMapped: false })); m.userData.ndSkip = true; return m; }),
  star: pool(16, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.4), new THREE.MeshBasicMaterial({ map: starTex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, toneMapped: false })); m.userData.ndSkip = true; faceCam(m); return m; }),
  bonk: pool(2, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), new THREE.MeshBasicMaterial({ map: bonkTex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, toneMapped: false })); m.userData.ndSkip = true; faceCam(m); return m; }),
  dust: pool(30, () => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 2), new THREE.MeshStandardMaterial({ color: '#c8bca8', transparent: true, opacity: 0.45, depthWrite: false, roughness: 1 })); m.userData.ndSkip = true; return m; }),
};

// =====================================================================================
// per-frame state
// =====================================================================================
export const shipBob = (t) => 0.07 * Math.sin(t * 1.1);
const setLine = (m, a, b) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const l = d.length(); m.position.set(...a); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize()); };
export const applyWorld = (S, f) => {
  const t = f / 30;
  const sea = S.sea !== false; ocean.visible = sea; farSea.visible = sea; pship.visible = sea && S.pship !== false; tship.visible = sea && !!S.tship;
  if (sea) updateOcean(t, 0, 0);
  const bob = shipBob(t); pship.position.y = bob; pship.rotation.x = 0.012 * Math.sin(t * 0.9); if (S.tship) { tship.position.set(S.tship[0], shipBob(t + 1.3), S.tship[1]); tship.rotation.x = 0.012 * Math.sin(t * 0.9 + 1); }
  for (const sp of sails) { const p = sp.geometry.attributes.position, b = sp.userData.base, L = sp.userData.len, h = sp.userData.h; for (let i = 0; i < p.count; i++) { const y = b[i * 3 + 1], z = b[i * 3 + 2]; const u = 1 - Math.pow(z / (L * 0.47), 2), v = 1 - Math.pow(y / (h / 2), 2); p.setX(i, b[i * 3] + Math.max(0, u) * Math.max(0, v) * 0.75 * (1 + 0.06 * Math.sin(t * 3 + z * 0.8))); } p.needsUpdate = true; sp.geometry.computeVertexNormals(); }
  for (const fl of flags) { const p = fl.geometry.attributes.position, b = fl.userData.base; for (let i = 0; i < p.count; i++) { const x = b[i * 3]; p.setZ(i, Math.sin(x * 2.2 - t * 7) * 0.18 * (x / 2.4)); p.setY(i, b[i * 3 + 1] - x * 0.04 * (1 + Math.sin(t * 2))); } p.needsUpdate = true; fl.geometry.computeVertexNormals(); }
  grapples.visible = !!S.grapples; swingRopes.forEach((r, i) => { const rr = S.ropes && S.ropes[i]; r.visible = !!rr; if (rr) setLine(r, rr[0], rr[1]); });
  if (pship.userData.wheel) pship.userData.wheel.rotation.z = Math.sin(t * 0.6) * 0.4;
  hold.userData.hatch.intensity = S.hatchI ?? 40; holdLanterns.forEach((l) => (l.intensity = S.lantern ? 8 : 0)); hold.userData.lid.rotation.x = -(S.lid ?? 0) * 1.9;
  cabin.userData.hammock.rotation.x = Math.sin(t * 1.2) * 0.08; cabin.userData.duck.position.y = 0.66 + Math.sin(t * 3) * 0.02; cabin.userData.duck.rotation.y = t * 0.6;
  const pu = S.pupil ?? 1; eyeball.userData.pupil.scale.setScalar(pu); eyeball.rotation.y = Math.sin(t * 0.7) * 0.15; eyeball.rotation.x = Math.sin(t * 0.5) * 0.08;
  const sd = S.sand ?? 0.3; hourglass.userData.top.scale.set(Math.max(0.05, 1 - sd), Math.max(0.05, 1 - sd), Math.max(0.05, 1 - sd)); hourglass.userData.top.position.y = 1.45 + sd * 0.15; hourglass.userData.bot.scale.setScalar(Math.max(0.05, sd)); hourglass.userData.bot.position.y = 0.22 + 0.2 * Math.max(0.05, sd); hourglass.rotation.y = t * 0.3;
};
