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
// MOUNTAIN ROAD (origin)
// =====================================================================================
export const curve = new THREE.CatmullRomCurve3([[-90, 0, 9], [-55, 0, 8], [-30, 0, 6], [-13, 0, 3.5], [-4, 0, -0.5], [0.5, 0, -7], [1.5, 0, -18], [0, 0, -34], [-6, 0, -60], [-16, 0, -95]].map((p) => new THREE.Vector3(...p)), false, 'centripetal');
export const LEN = curve.getLength();
const _p = new THREE.Vector3(), _t = new THREE.Vector3();
export const roadAt = (s, lane = 0, y = 0) => { const u = Math.max(0, Math.min(1, (s || 0) / LEN)); curve.getPointAt(u, _p); curve.getTangentAt(u, _t); const rx = -_t.z, rz = _t.x; return { p: [_p.x + rx * lane, y, _p.z + rz * lane], yaw: Math.atan2(-_t.z, _t.x), t: [_t.x, _t.z], r: [rx, rz] }; };
export let S_BEND = 0; { let best = 0; for (let s = 20; s < LEN - 20; s += 0.5) { const a = roadAt(s - 3), b = roadAt(s + 3); const d = Math.abs(Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw))); if (d > best) { best = d; S_BEND = s; } } }
export const ROAD_W = 7.2;
export const G0 = S_BEND - 34, G1 = S_BEND - 8;
const ribbon = (s0, s1, offA, offB, y, step = 0.5, vScale = 1) => { const pos = [], uv = [], idx = []; let n = 0; for (let s = s0; s <= s1 + 1e-6; s += step) { const a = roadAt(s, offA, y), b = roadAt(s, offB, y); pos.push(...a.p, ...b.p); const v = (s - s0) * vScale; uv.push(0, v, 1, v); if (n) { const k = (n - 1) * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } n++; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
add(ribbon(0, LEN, -ROAD_W / 2, ROAD_W / 2, 0.0, 0.5, 1 / 6), C.asphalt, 0, 0, 0, scene, { cast: false });
const gM = C.gravel.clone(); gM.map = TX.gravel.clone(); gM.map.repeat.set(1, 1); gM.map.needsUpdate = true;
add(ribbon(0, LEN, ROAD_W / 2, ROAD_W / 2 + 2.2, -0.012, 0.5, 1 / 2), gM, 0, 0, 0, scene, { cast: false });
add(ribbon(0, LEN, -ROAD_W / 2 - 1.6, -ROAD_W / 2, -0.012, 0.5, 1 / 2), gM, 0, 0, 0, scene, { cast: false });
// grass ground on the inner side (slightly undulating)
{ const sh = new THREE.Shape(); const pts = []; for (let s = 0; s <= LEN; s += 1) { const a = roadAt(s, -ROAD_W / 2 - 1.5); pts.push([a.p[0], -a.p[2]]); }
  const e = roadAt(LEN, -ROAD_W / 2 - 1.5); pts.push([e.p[0] - 40, -(e.p[2] - 120)]); pts.push([-300, 200]); pts.push([-300, -9]);
  sh.moveTo(...pts[0]); pts.slice(1).forEach((p) => sh.lineTo(...p));
  const g = new THREE.ShapeGeometry(sh, 2); g.rotateX(-Math.PI / 2); const uv = g.attributes.uv, pp = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, pp.getX(i) / 7, pp.getZ(i) / 7); const gm = C.grass.clone(); add(g, gm, 0, -0.03, 0, scene, { cast: false }); }
// cliff: displaced rock face from road shoulder down to the valley
export const VALLEY_Y = -28;
{ const rows = 14, pos = [], uv = [], idx = []; let n = 0; const cols = []; for (let s = 0; s <= LEN; s += 0.8) cols.push(s);
  cols.forEach((s, ci) => { for (let k = 0; k <= rows; k++) { const t = k / rows; const out = ROAD_W / 2 + 2.2 + t * (3.5 + Math.sin(s * 0.3) * 1.5) + (k > 0 ? (fbm(s * 0.25, k * 0.6, 3) - 0.5) * 3.2 : 0); const y = -0.012 + t * (VALLEY_Y + 0.012) + (k > 0 && k < rows ? (fbm(s * 0.4 + 9, k, 2) - 0.5) * 1.2 : 0); const a = roadAt(s, out, y); pos.push(...a.p); uv.push(s / 5, t * 6); } });
  for (let c = 0; c < cols.length - 1; c++) for (let k = 0; k < rows; k++) { const a = c * (rows + 1) + k, b = a + rows + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const rm = C.rock.clone(); rm.side = THREE.DoubleSide; add(g, rm, 0, 0, 0, scene, { cast: true }); }
{ const vg = C.grass.clone(); vg.map = TX.grass.clone(); vg.map.repeat.set(120, 120); vg.map.needsUpdate = true; vg.normalMap = TX.grassN.clone(); vg.normalMap.repeat.set(120, 120); vg.normalMap.needsUpdate = true; vg.color = new THREE.Color('#d8f0c8'); add(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), vg, 100, VALLEY_Y - 0.05, 100, scene, { cast: false }); }
// W-beam guardrail swept along the right edge (gap at the bend) + steel posts with reflectors
export const S_GAP0 = S_BEND - 1.5, S_GAP1 = S_BEND + 4;
const WPROF = [[0, 0.46], [0.05, 0.5], [0.05, 0.56], [0.0, 0.6], [0.0, 0.64], [0.05, 0.68], [0.05, 0.74], [0, 0.78]];
const sweep = (s0, s1, lane, prof, step = 0.5) => { const pos = [], idx = []; let n = 0; const np = prof.length; for (let s = s0; s <= s1 + 1e-6; s += step) { for (const [d, h] of prof) { const a = roadAt(s, lane + d, h); pos.push(...a.p); } if (n) for (let k = 0; k < np - 1; k++) { const a = (n - 1) * np + k, b = n * np + k; idx.push(a, b, a + 1, a + 1, b, b + 1); } n++; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
{ const rm = C.galv.clone(); rm.side = THREE.DoubleSide; for (const [s0, s1] of [[2, S_GAP0], [S_GAP1, LEN - 2]]) add(sweep(s0, s1, ROAD_W / 2 + 0.55, WPROF), rm, 0, 0, 0);
  const posts = new Batch(), refl = new Batch(); for (let s = 2; s < LEN - 2; s += 2.5) { if (s > S_GAP0 - 1 && s < S_GAP1 + 1) continue; const a = roadAt(s, ROAD_W / 2 + 0.72); posts.add(box(0.1, 0.82, 0.16), a.p[0], 0.41, a.p[2], 0, a.yaw, 0); posts.add(box(0.12, 0.2, 0.12), a.p[0], 0.62, a.p[2], 0, a.yaw, 0); const r = roadAt(s, ROAD_W / 2 + 0.5); refl.add(box(0.03, 0.08, 0.06), r.p[0], 0.62, r.p[2], 0, a.yaw, 0); }
  posts.build(C.galv.clone()); refl.build(C.amber.clone(), scene, { cast: false }); }
for (const [s, rz, ry] of [[S_GAP0 + 0.3, 0.8, 0.4], [S_GAP1 - 0.3, -0.6, -0.5]]) { const a = roadAt(s, ROAD_W / 2 + 0.9); const g = new THREE.Group(); g.position.set(a.p[0], 0.25, a.p[2]); g.rotation.set(0, a.yaw + ry, rz); scene.add(g); const rm = C.galv.clone(); rm.side = THREE.DoubleSide; const pr = WPROF.map(([d, h]) => [d, h - 0.6]); const pos = [], idx = []; for (let i = 0; i <= 6; i++) { for (const [d, h] of pr) pos.push(-0.9 + i * 0.3, h + Math.sin(i) * 0.02, d + (i > 3 ? (i - 3) * 0.08 : 0)); if (i) for (let k = 0; k < pr.length - 1; k++) { const a1 = (i - 1) * pr.length + k, b1 = i * pr.length + k; idx.push(a1, b1, a1 + 1, a1 + 1, b1, b1 + 1); } } const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gg.setIndex(idx); gg.computeVertexNormals(); add(gg, rm, 0, 0, 0, g); }
// skid marks
{ const skT = cv(64, 512, (g, w, h) => { g.clearRect(0, 0, w, h); for (let y = 0; y < h; y++) { const a = 0.4 + 0.25 * vnoise(1, y * 0.05); g.fillStyle = `rgba(12,12,14,${a})`; g.fillRect(6, y, 16, 1); g.fillRect(w - 22, y, 16, 1); } }); const sm = new THREE.MeshStandardMaterial({ map: ctex(skT), transparent: true, depthWrite: false, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const [s0, l0, l1] of [[S_BEND - 16, 0.5, 4.6], [S_BEND - 12, -1, 3.8]]) { const pos = [], uv = [], idx = []; let n = 0; for (let k = 0; k <= 20; k++) { const s = s0 + k * 0.8, lane = l0 + (l1 - l0) * (k / 20) ** 2; const a = roadAt(s, lane - 0.9, 0.006), b = roadAt(s, lane + 0.9, 0.006); pos.push(...a.p, ...b.p); uv.push(0, k / 20, 1, k / 20); if (n) { const q = (n - 1) * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } n++; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const m = add(g, sm, 0, 0, 0, scene, { cast: false }); m.userData.ndSkip = true; m.renderOrder = 1; } }

// ---------- the grooves (melody road) ----------
export const GROOVES = []; { const notes = [0, 2, 4, 5, 7, 5, 4, 2, 4, 7, 9, 7, 5, 4, 2, 0, 2, 4, 2, 0]; let s = 0.4; const segL = (G1 - G0 - 0.8) / notes.length; notes.forEach((n) => { const d = 0.22 * Math.pow(2, -n / 12); const e = s + segL - 0.12; while (s < e) { GROOVES.push(s); s += d; } s = e + 0.12; }); }
const grooveCv = cv(32, 4096, (g, w, h) => { g.clearRect(0, 0, w, h); const L = G1 - G0; g.fillStyle = '#ffffff'; for (const s of GROOVES) { const y = s / L * h; g.fillRect(0, y - 1.8, w, 3.6); } });
const grooveTex = new THREE.CanvasTexture(grooveCv); grooveTex.minFilter = THREE.LinearFilter;
export const grooveU = { map: { value: grooveTex }, prog: { value: 1 }, glowS: { value: -99 }, glowK: { value: 0 }, bad: { value: 0 }, L: { value: G1 - G0 }, t: { value: 0 }, night: { value: 0 } };
const grooveMat = new THREE.ShaderMaterial({ uniforms: grooveU, transparent: true, depthWrite: false, toneMapped: false,
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D map; uniform float prog, glowS, glowK, bad, L, t, night; varying vec2 vUv;
    void main(){ float s = vUv.y; if (s > prog*L) discard; float L1 = texture2D(map, vec2(.5, s/L)).r; float L2 = texture2D(map, vec2(.5, (s-.012)/L)).r; float edge = smoothstep(0.,.03,vUv.x)*smoothstep(1.,.97,vUv.x);
      float gl = glowK * exp(-pow((s-glowS)/1.8, 2.)); vec3 base = vec3(.035,.035,.04) + vec3(.12)*max(L2-L1,0.); vec3 hot = mix(vec3(.3,.9,1.), vec3(1.,.22,.15), bad);
      vec3 c = mix(base, hot*1.3, clamp(gl,0.,1.)); float aa = max(L1, L2*.5)*edge*(.85+.15*gl); aa = max(aa, gl*.18*edge);
      if (night > .5) c = mix(c, hot, .2);
      gl_FragColor = vec4(c, aa); }` });
export const grooveMesh = add(ribbon(G0, G1, -ROAD_W / 2 + 0.35, ROAD_W / 2 - 0.35, 0.008, 0.25), grooveMat, 0, 0, 0, scene, { cast: false }); grooveMesh.userData.ndSkip = true; grooveMesh.renderOrder = 2;
const paintNotes = cv(512, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(242,240,232,0.9)'; g.font = `200px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('♪ ♫ ♪', w / 2, h / 2); });
export const notePaint = add(new THREE.PlaneGeometry(5, 2.4).rotateX(-Math.PI / 2), std({ map: ctex(paintNotes), transparent: true, depthWrite: false, roughness: 0.7 }), 0, 0.01, 0, scene, { cast: false });
{ const a = roadAt(G0 - 2.5); notePaint.position.set(a.p[0], 0.01, a.p[2]); notePaint.rotation.y = a.yaw - Math.PI / 2; notePaint.userData.ndSkip = true; }

// ---------- signs (reflective sheeting on aluminium, galvanised posts) ----------
const signTex = (fn, w = 512, h = 512) => ctex(cv(w, h, fn));
const signAt = (s, lane, tex, w, h, ht, shape = 'rect') => { const g = new THREE.Group(); const a = roadAt(s, lane); g.position.set(a.p[0], 0, a.p[2]); g.rotation.y = a.yaw - Math.PI / 2; scene.add(g);
  add(cyl(0.035, 0.035, ht + 0.2, 10), C.galv, 0, (ht + 0.2) / 2, -0.06, g); add(cyl(0.05, 0.05, 0.1, 10), C.galv, 0, 0.05, -0.06, g);
  const geo = shape === 'diamond' ? new THREE.PlaneGeometry(w, h).rotateZ(Math.PI / 4) : new THREE.PlaneGeometry(w, h);
  const face = add(geo, phys({ map: tex, roughness: 0.35, clearcoat: 0.6, transparent: true, alphaTest: 0.5 }), 0, ht, 0, g, { cast: true }); face.userData.ndSkip = false;
  add(geo.clone().rotateY(Math.PI), C.galv, 0, 0, -0.012, face); for (const dy of [-0.25, 0.25]) add(cyl(0.02, 0.02, 0.05, 8).rotateX(Math.PI / 2), C.steel, 0, dy * h, 0.01, face); g.userData.face = face; return g; };
const warnT = signTex((g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#1a1a1a'; g.fillRect(0, 0, w, h); g.fillStyle = '#f7c21a'; g.fillRect(16, 16, w - 32, h - 32); g.save(); g.translate(w / 2, h / 2); g.rotate(Math.PI / 4); g.fillStyle = '#1a1a1a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `150px ${FONT}`; g.fillText('SLOW', 0, -40); g.font = `110px ${FONT}`; g.fillText('DOWN!', 0, 90); g.restore(); });
export const warnSign = signAt(S_BEND - 22, -ROAD_W / 2 - 0.8, warnT, 1.5, 1.5, 2.2, 'diamond');
export const warnSign2 = signAt(S_BEND - 52, -ROAD_W / 2 - 0.8, warnT, 1.5, 1.5, 2.2, 'diamond');
const limitT = signTex((g, w, h) => { g.fillStyle = '#1a1a1a'; g.fillRect(0, 0, w, h); g.fillStyle = '#f8f8f4'; g.fillRect(14, 14, w - 28, h - 28); g.fillStyle = '#1a1a1a'; g.textAlign = 'center'; g.font = `92px ${FONT}`; g.fillText('SPEED', w / 2, 120); g.fillText('LIMIT', w / 2, 215); g.font = `260px ${FONT}`; g.fillText('40', w / 2, 460); }, 512, 640);
export const limitSign = signAt(G0 - 6, -ROAD_W / 2 - 0.8, limitT, 1.0, 1.25, 2.1);
const melodyT = signTex((g, w, h) => { g.fillStyle = '#16673a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffffff'; g.lineWidth = 14; g.strokeRect(14, 14, w - 28, h - 28); g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `120px ${FONT}`; g.fillText('♪ MELODY ROAD ♪', w / 2, h * 0.4); g.font = `70px ${FONT}`; g.fillText('drive 40 to hear it', w / 2, h * 0.75); }, 1024, 400);
export const melodySign = signAt(G0 - 10, -ROAD_W / 2 - 1.0, melodyT, 2.6, 1.0, 2.3);
// crash counter: marquee board with bulbs and flip number tiles
const crashCv = cv(1024, 640, () => {}); const crashTex = ctex(crashCv);
export const drawCrash = (n, flash = 0) => { const g = crashCv.getContext('2d'), w = 1024, h = 640; const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1d7a4a'); gr.addColorStop(1, '#125c36'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `92px ${FONT}`; g.fillText('CRASHES THIS YEAR', w / 2, 96);
  const s = String(n).padStart(2, '0'); for (let i = 0; i < 2; i++) { const x = w / 2 - 230 + i * 240; g.fillStyle = '#16161a'; g.fillRect(x, 170, 220, 380); g.fillStyle = '#26262c'; g.fillRect(x, 170, 220, 190); g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(x, 358, 220, 4); g.fillStyle = flash ? '#7cff9c' : (n > 9 ? '#ffffff' : '#9cffb6'); g.font = `330px ${FONT}`; g.fillText(s[i], x + 110, 380); }
  crashTex.needsUpdate = true; };
drawCrash(40);
export const crashBoard = new THREE.Group(); scene.add(crashBoard); export const crashBulbs = [];
{ const a = roadAt(S_BEND + 9, -ROAD_W / 2 - 3.2); crashBoard.position.set(a.p[0], 0, a.p[2]); crashBoard.rotation.y = a.yaw - Math.PI / 2 - 0.5;
  for (const dx of [-1.3, 1.3]) add(box(0.16, 3.2, 0.16), C.galv, dx, 1.6, -0.12, crashBoard); add(box(3.7, 2.45, 0.16), C.blackGloss, 0, 3.0, -0.1, crashBoard); add(box(3.55, 2.3, 0.04), std({ color: '#1a6a40', roughness: 0.4 }), 0, 3.0, -0.01, crashBoard);
  add(new THREE.PlaneGeometry(3.3, 2.06), std({ map: crashTex, roughness: 0.45, emissive: '#ffffff', emissiveMap: crashTex, emissiveIntensity: 0.15 }), 0, 3.0, 0.015, crashBoard, { cast: false });
  const bm = new THREE.MeshBasicMaterial({ color: '#fff0b0' }); for (let i = 0; i < 26; i++) { const t = i / 26 * 2 * (3.55 + 2.3); let x, y; if (t < 3.55) { x = -1.775 + t; y = 1.15; } else if (t < 3.55 + 2.3) { x = 1.775; y = 1.15 - (t - 3.55); } else if (t < 7.1 + 2.3) { x = 1.775 - (t - 5.85); y = -1.15; } else { x = -1.775; y = -1.15 + (t - 9.4); } const b = add(new THREE.SphereGeometry(0.05, 10, 8), bm, x, 3.0 + y, 0.06, crashBoard, { cast: false }); crashBulbs.push(b); } }
// speed bumps (painted rubber)
export const bumps = new THREE.Group(); scene.add(bumps); { const bt = cv(256, 32, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#141414' : '#f2b51c'; g.fillRect(i * 32, 0, 32, h); } }); const bm = std({ map: ctex(bt), roughness: 0.7 });
  for (const s of [S_BEND - 46, S_BEND - 42, S_BEND - 38]) { const a = roadAt(s); const m = add(new THREE.CylinderGeometry(0.35, 0.35, ROAD_W - 0.4, 24, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), bm, a.p[0], -0.22, a.p[2], bumps); m.rotation.y = a.yaw + Math.PI / 2; } }
bumps.visible = false;
export const S_BUMPS = [S_BEND - 46, S_BEND - 42, S_BEND - 38];

// ---------- terrain mountains (displaced heightfields, snow by height) ----------
const mountainMesh = (cx, cz, size, height, seed) => { const seg = 90; const g = new THREE.PlaneGeometry(size, size, seg, seg); g.rotateX(-Math.PI / 2); const p = g.attributes.position; const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); const r = Math.hypot(x, z) / (size / 2); const fall = Math.max(0, 1 - r) ** 1.6; let h = fall * height * (0.55 + 0.75 * fbm(x / 40 + seed, z / 40 - seed, 5)); const ridge = 1 - Math.abs(fbm(x / 22 + seed * 2, z / 22, 3) * 2 - 1); h += fall * ridge * height * 0.25; p.setY(i, h);
    const tH = h / height; let c = tH > 0.62 ? [0.95, 0.96, 1] : tH > 0.4 ? [0.48, 0.47, 0.5] : [0.3, 0.42, 0.25]; const nn = fbm(x / 6, z / 6, 2) * 0.2; col[i * 3] = c[0] * (0.9 + nn); col[i * 3 + 1] = c[1] * (0.9 + nn); col[i * 3 + 2] = c[2] * (0.9 + nn); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); const m = add(g, std({ vertexColors: true, roughness: 0.95 }), cx, VALLEY_Y + 1, cz, scene, { cast: false }); return m; };
[[-150, -170, 260, 150, 1], [20, -250, 300, 190, 2], [200, -140, 240, 130, 3], [-230, 20, 220, 120, 4], [230, 120, 260, 140, 5], [60, 280, 300, 160, 6], [-150, 230, 220, 110, 7]].forEach(([x, z, s, h, sd]) => mountainMesh(x, z, s, h, sd));
// inner-side hills
{ const hm = C.grass.clone(); hm.map = TX.grass.clone(); hm.map.repeat.set(8, 8); hm.map.needsUpdate = true; for (const [x, z, r, h] of [[-40, -40, 26, 18], [-75, -20, 30, 24], [-30, -80, 30, 26], [-90, -70, 36, 34], [-20, -130, 40, 32]]) { const g = new THREE.SphereGeometry(r, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + (fbm(p.getX(i) / 8 + x, p.getZ(i) / 8, 3) - 0.5) * 0.25; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); const m = add(g, hm, x, -0.1, z, scene, { cast: false }); m.scale.y = h / r; } }
// ---------- trees (instanced, detailed pines + round trees) ----------
const pineGeo = (() => { const parts = []; for (let i = 0; i < 6; i++) { const r = 1.25 - i * 0.18, y = 1.0 + i * 0.62; const c = new THREE.ConeGeometry(r, 1.3, 14, 3, true); const p = c.attributes.position; for (let k = 0; k < p.count; k++) { const yy = p.getY(k); if (yy < 0.6) { const a = Math.atan2(p.getZ(k), p.getX(k)); const j = 1 + 0.18 * Math.sin(a * 7 + i) + (hash2(k, i) - 0.5) * 0.12; p.setX(k, p.getX(k) * j); p.setZ(k, p.getZ(k) * j); p.setY(k, yy - (j - 1) * 0.4); } } c.translate(0, y, 0); parts.push(c.toNonIndexed()); } let g = mergeGeometries(parts.map((p) => { p.deleteAttribute('uv'); p.deleteAttribute('normal'); return p; })); g = mergeVertices(g, 0.01); g.computeVertexNormals(); const col = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < g.attributes.position.count; i++) { const y = g.attributes.position.getY(i); const t = 0.75 + 0.35 * (y / 4.5) + (hash2(i, 3) - 0.5) * 0.1; col[i * 3] = 0.16 * t; col[i * 3 + 1] = 0.36 * t; col[i * 3 + 2] = 0.2 * t; } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g; })();
const trunkGeo = cyl(0.12, 0.2, 1.4, 8).translate(0, 0.7, 0);
const roundGeo = (() => { const parts = []; for (let i = 0; i < 7; i++) { const s = new THREE.IcosahedronGeometry(0.8 + hash2(i, 1) * 0.5, 3); const p = s.attributes.position; for (let k = 0; k < p.count; k++) { const j = 1 + (fbm(p.getX(k) * 2.2 + i, p.getY(k) * 2.2 + p.getZ(k) * 1.7, 2) - 0.5) * 0.35; p.setXYZ(k, p.getX(k) * j, p.getY(k) * j, p.getZ(k) * j); } s.translate(Math.cos(i * 1.7) * 0.7 * (i ? 1 : 0), 2.4 + (i % 3) * 0.45, Math.sin(i * 1.7) * 0.7 * (i ? 1 : 0)); parts.push(s.toNonIndexed()); } let g = mergeGeometries(parts.map((p) => { p.deleteAttribute('uv'); p.deleteAttribute('normal'); return p; })); g = mergeVertices(g, 0.01); g.computeVertexNormals(); const col = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < g.attributes.position.count; i++) { const t = 0.8 + 0.3 * (g.attributes.position.getY(i) - 1.6) / 2 + (hash2(i, 9) - 0.5) * 0.1; col[i * 3] = 0.28 * t; col[i * 3 + 1] = 0.5 * t; col[i * 3 + 2] = 0.2 * t; } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g; })();
const TREES = []; { for (let i = 0; i < 600 && TREES.length < 170; i++) { const s = R() * LEN, lane = -(ROAD_W / 2 + 4 + R() * 45); const a = roadAt(s, lane); if (Math.hypot(a.p[0] + 4, a.p[2] + 1) < 8) continue; if (s > 15 && s < 115 && lane > -16) continue; TREES.push([a.p[0], 0, a.p[2], 0.9 + R() * 1.1, R() > 0.75]); }
  for (let i = 0; i < 110; i++) { const x = -40 + R() * 170, z = -30 + R() * 170; if (Math.hypot(x - 30, z - 26) < 30 && R() < 0.6) continue; TREES.push([x, VALLEY_Y, z, 1.1 + R() * 0.9, R() > 0.5]); } }
{ const fol = std({ vertexColors: true, roughness: 0.85 }), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const mk = (geo, mat, list) => { const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach(([x, y, z, s], i) => { q.setFromEuler(e.set(0, hash2(i, 5) * 6.28, 0)); m4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s * (0.9 + hash2(i, 2) * 0.3), s)); im.setMatrixAt(i, m4); }); im.castShadow = true; im.receiveShadow = true; scene.add(im); return im; };
  const pines = TREES.filter((t) => !t[4]), rounds = TREES.filter((t) => t[4]); mk(pineGeo, fol, pines); mk(trunkGeo, C.bark, TREES); mk(roundGeo, fol, rounds); }
// grass tufts + wild flowers near the road (instanced, alpha cards)
{ const gt = cv(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 26; i++) { const x = 10 + R() * 108, hh = 50 + R() * 70; const c = 90 + R() * 60; g.strokeStyle = `rgb(${c * 0.55},${c},${c * 0.35})`; g.lineWidth = 3; g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + (R() - 0.5) * 20, h - hh * 0.6, x + (R() - 0.5) * 30, h - hh); g.stroke(); } for (let i = 0; i < 4; i++) { g.fillStyle = ['#fff6a0', '#ffffff', '#f7a8c8', '#b8a0ff'][i]; g.beginPath(); g.arc(20 + R() * 88, 30 + R() * 40, 5, 0, 7); g.fill(); } });
  const gm = std({ map: ctex(gt), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 }); const geo = mergeGeometries([new THREE.PlaneGeometry(0.7, 0.6).translate(0, 0.3, 0), new THREE.PlaneGeometry(0.7, 0.6).translate(0, 0.3, 0).rotateY(Math.PI / 2)]);
  const N = 2600, im = new THREE.InstancedMesh(geo, gm, N); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(); for (let i = 0; i < N; i++) { const s = R() * LEN, lane = -(ROAD_W / 2 + 1.7 + Math.pow(R(), 1.6) * 14); const a = roadAt(s, lane); const sc = 0.6 + R() * 0.9; q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), R() * 6.28); m4.compose(new THREE.Vector3(a.p[0], -0.02, a.p[2]), q, new THREE.Vector3(sc, sc, sc)); im.setMatrixAt(i, m4); } im.userData.ndSkip = true; im.receiveShadow = true; scene.add(im); }
// rocks
{ const rb = new Batch(); for (let i = 0; i < 60; i++) { const a = roadAt(R() * LEN, -(ROAD_W / 2 + 2.5 + R() * 12)); const g = new THREE.DodecahedronGeometry(0.3 + R() * 0.8, 1); const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const j = 1 + (hash2(k, i) - 0.5) * 0.35; p.setXYZ(k, p.getX(k) * j, p.getY(k) * j, p.getZ(k) * j); } g.computeVertexNormals(); rb.add(g, a.p[0], 0.05, a.p[2], R(), R() * 6, R(), 1, 0.55, 1, '#d0c8c0'); } const rm = C.rock.clone(); rm.map = TX.rock.clone(); rm.map.repeat.set(0.5, 0.5); rm.map.needsUpdate = true; rb.build(rm); }

// ---------- valley town (merged by material) ----------
export const TOWN = new THREE.Vector3(30, VALLEY_Y, 26);
const townGlassDay = phys({ color: '#2c3e50', roughness: 0.05, metalness: 0.4, envMapIntensity: 1.6 }), townGlassNight = std({ color: '#ffd27a', emissive: '#ffb84a', emissiveIntensity: 1.8 });
export const townWindows = []; export const streetLamps = [];
{ const walls = new Batch(), bricks = new Batch(), roofs = new Batch(), trim = new Batch(), glassA = new Batch(), glassB = new Batch(), doors = new Batch(), dark = new Batch();
  const wallCols = ['#f3e2c4', '#e8c8a0', '#cfe0f0', '#f0d0c8', '#e0f0c8', '#fff4dc', '#d8d0e8'], roofCols = ['#a8342a', '#6e4030', '#3a4e6e', '#7c2a30', '#4a5a40', '#5a5a60'];
  const gable = (w, d, h) => { const s = new THREE.Shape(); s.moveTo(-w / 2 - 0.35, 0); s.lineTo(0, h); s.lineTo(w / 2 + 0.35, 0); s.lineTo(w / 2 + 0.2, -0.12); s.lineTo(0, h - 0.18); s.lineTo(-w / 2 - 0.2, -0.12); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: d + 0.6, bevelEnabled: false }); g.translate(0, 0, -(d + 0.6) / 2); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getZ(i) + p.getX(i) * 0.3) / 1.2, (p.getY(i) + Math.abs(p.getX(i))) / 1.2); return g; };
  const house = (x, z, w, d, h, k, ry) => { const M = (lx, ly, lz) => { const c = Math.cos(ry), s = Math.sin(ry); return [x + lx * c + lz * s, VALLEY_Y + ly, z - lx * s + lz * c]; };
    const brick = k % 4 === 1; const body = tbox(w, h, d, 2.5); const [bx, by, bz] = M(0, h / 2, 0); (brick ? bricks : walls).add(body, bx, by, bz, 0, ry, 0, 1, 1, 1, brick ? '#ffffff' : wallCols[k % wallCols.length]);
    const [gx, gy, gz] = M(0, h, 0); roofs.add(gable(w, d, h * 0.55), gx, gy, gz, 0, ry, 0, 1, 1, 1, roofCols[k % roofCols.length]); // gable walls fill
    const tri = new THREE.Shape(); tri.moveTo(-w / 2, 0); tri.lineTo(0, h * 0.55 - 0.2); tri.lineTo(w / 2, 0); tri.closePath(); const tg = new THREE.ExtrudeGeometry(tri, { depth: d - 0.02, bevelEnabled: false }); tg.translate(0, 0, -(d - 0.02) / 2); (brick ? bricks : walls).add(tg, gx, gy, gz, 0, ry, 0, 1, 1, 1, brick ? '#ffffff' : wallCols[k % wallCols.length]);
    const [cx, cy, cz] = M(w * 0.25, h + h * 0.45, d * 0.15); bricks.add(tbox(0.5, 1.4, 0.5, 1), cx, cy, cz, 0, ry, 0); trim.add(box(0.62, 0.1, 0.62), cx, cy + 0.72, cz, 0, ry, 0, 1, 1, 1, '#ddd');
    const floors = h > 4.2 ? [0.3, 0.68] : [0.36]; for (const fy of floors) for (const sx of [-1, 1]) for (const face of [1, -1]) { const ww = Math.min(1.1, w * 0.2), wh = Math.min(1.3, h * 0.24); const [wx, wy, wz] = M(sx * w * 0.27, h * fy + 0.4, face * (d / 2 + 0.02));
      (townWindows.length % 3 ? glassA : glassB).add(box(ww, wh, 0.04), wx, wy, wz, 0, ry, 0); townWindows.push(1); trim.add(box(ww + 0.16, 0.08, 0.1), ...M(sx * w * 0.27, h * fy + 0.4 + wh / 2 + 0.04, face * (d / 2 + 0.04)), 0, ry, 0, 1, 1, 1, '#f4f2ec'); trim.add(box(ww + 0.22, 0.08, 0.16), ...M(sx * w * 0.27, h * fy + 0.4 - wh / 2 - 0.04, face * (d / 2 + 0.06)), 0, ry, 0, 1, 1, 1, '#f4f2ec');
      for (const ex of [-1, 1]) trim.add(box(0.07, wh, 0.08), ...M(sx * w * 0.27 + ex * (ww / 2 + 0.03), h * fy + 0.4, face * (d / 2 + 0.04)), 0, ry, 0, 1, 1, 1, '#f4f2ec'); trim.add(box(ww, 0.04, 0.06), ...M(sx * w * 0.27, h * fy + 0.4, face * (d / 2 + 0.04)), 0, ry, 0, 1, 1, 1, '#f4f2ec');
      if (k % 3 === 0) for (const ex of [-1, 1]) dark.add(box(ww * 0.45, wh + 0.1, 0.04), ...M(sx * w * 0.27 + ex * (ww * 0.75 + 0.05), h * fy + 0.4, face * (d / 2 + 0.05)), 0, ry, 0, 1, 1, 1, ['#2f5a3a', '#3a3f6a', '#7a2a2a'][k % 3]); }
    const [dx, dy, dz] = M(0, 1.05, d / 2 + 0.04); doors.add(box(0.95, 2.1, 0.06), dx, dy, dz, 0, ry, 0, 1, 1, 1, ['#6a3a20', '#2a4a6a', '#7a2a2a', '#2a5a3a'][k % 4]); trim.add(box(1.15, 0.12, 0.12), ...M(0, 2.15, d / 2 + 0.06), 0, ry, 0, 1, 1, 1, '#eee'); trim.add(box(1.6, 0.18, 0.9), ...M(0, 0.09, d / 2 + 0.45), 0, ry, 0, 1, 1, 1, '#b8b0a4');
    trim.add(box(w + 0.1, 0.25, d + 0.1), ...M(0, 0.12, 0), 0, ry, 0, 1, 1, 1, '#9a948a'); };
  let k = 0; const placed = []; for (let i = 0; i < 400 && k < 48; i++) { const a = R() * Math.PI * 2, r = 6 + Math.sqrt(R()) * 28; const x = TOWN.x + Math.cos(a) * r, z = TOWN.z + Math.sin(a) * r * 0.8; if (placed.some(([px, pz]) => Math.hypot(px - x, pz - z) < 7)) continue; if (x > TOWN.x - 15 && x < TOWN.x - 1 && z > TOWN.z + 3 && z < TOWN.z + 22) continue; placed.push([x, z]); house(x, z, 4 + R() * 2.5, 4 + R() * 2.5, 3.2 + R() * 2.6, k++, (Math.round(R() * 4)) * Math.PI / 2 + (R() - 0.5) * 0.2); }
  // church
  const ch = (lx, ly, lz) => [TOWN.x + lx, VALLEY_Y + ly, TOWN.z + lz]; walls.add(tbox(6, 5.5, 11, 2.5), ...ch(0, 2.75, 0), 0, 0, 0, 1, 1, 1, '#f6f0e4'); roofs.add(gable(6, 11, 3.2), ...ch(0, 5.5, 0), 0, 0, 0, 1, 1, 1, '#7c2630');
  walls.add(tbox(3.2, 13, 3.2, 2.5), ...ch(0, 6.5, -6.6), 0, 0, 0, 1, 1, 1, '#f6f0e4'); roofs.add(new THREE.ConeGeometry(2.5, 5.5, 4).rotateY(Math.PI / 4), ...ch(0, 15.75, -6.6), 0, 0, 0, 1, 1, 1, '#3a4e6e'); trim.add(new THREE.CircleGeometry(0.9, 24), ...ch(0, 10, -4.98), 0, 0, 0, 1, 1, 1, '#ffffff'); dark.add(box(0.06, 0.7, 0.02), ...ch(0, 10.2, -4.95), 0, 0, 0, 1, 1, 1, '#111'); dark.add(box(0.5, 0.06, 0.02), ...ch(0.18, 10, -4.95), 0, 0, 0, 1, 1, 1, '#111');
  for (let i = 0; i < 4; i++) { glassA.add(box(0.05, 1.8, 0.9), ...ch(3.02, 2.8, -3.5 + i * 2.3)); glassA.add(box(0.05, 1.8, 0.9), ...ch(-3.02, 2.8, -3.5 + i * 2.3)); }
  walls.build(std({ map: TX.siding, normalMap: TX.sidingN, roughness: 0.75 })); bricks.build(std({ map: TX.brick, normalMap: TX.brickN, roughness: 0.85 })); roofs.build(std({ map: TX.tiles, normalMap: TX.tilesN, roughness: 0.7 })); trim.build(std({ roughness: 0.55 })); doors.build(std({ roughness: 0.45 })); dark.build(std({ roughness: 0.6 }));
  const gA = glassA.build(townGlassDay.clone(), scene, { cast: false }), gB = glassB.build(townGlassDay.clone(), scene, { cast: false }); townWindows.length = 0; townWindows.push(gA, gB);
  // streets, sidewalks, lamps, fences
  const st = new Batch(), sw = new Batch(); for (let i = 0; i < 4; i++) { const ang = i * Math.PI / 4; st.add(box(80, 0.04, 4), TOWN.x, VALLEY_Y + 0.02, TOWN.z, 0, ang, 0, 1, 1, 1, '#5a5a60'); for (const o of [-2.6, 2.6]) sw.add(box(80, 0.16, 1.2), TOWN.x - Math.sin(ang) * o * 0, VALLEY_Y + 0.08, TOWN.z, 0, ang, 0, 1, 1, 1, '#b8b4ac'); }
  const sa = std({ map: TX.asphalt, roughness: 0.9 }); st.build(sa, scene, { cast: false }); sw.build(std({ roughness: 0.8 }), scene, { cast: false });
  const lp = new Batch(); for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, r = 9 + (i % 2) * 10; const x = TOWN.x + Math.cos(a) * r, z = TOWN.z + Math.sin(a) * r * 0.8; lp.add(cyl(0.07, 0.1, 3.6, 8), x, VALLEY_Y + 1.8, z, 0, 0, 0, 1, 1, 1, '#1d2420'); lp.add(box(0.5, 0.06, 0.06), x + 0.2, VALLEY_Y + 3.6, z, 0, 0, 0, 1, 1, 1, '#1d2420'); const b = add(new THREE.SphereGeometry(0.22, 12, 10), C.winDay, x + 0.4, VALLEY_Y + 3.45, z, scene, { cast: false }); streetLamps.push(b); } lp.build(std({ metalness: 0.6, roughness: 0.4 })); }
export const wreckPile = new THREE.Group(); scene.add(wreckPile);

// =====================================================================================
// CARS — detailed procedural sedans / coupe / box truck (clearcoat paint, glass, chrome, alloy wheels)
// =====================================================================================
const wheelParts = (() => { const tireProf = [[0.2, -0.13], [0.3, -0.135], [0.345, -0.12], [0.36, -0.08], [0.362, 0], [0.36, 0.08], [0.345, 0.12], [0.3, 0.135], [0.2, 0.13]].map(([r, y]) => new THREE.Vector2(r, y)); const tire = new THREE.LatheGeometry(tireProf, 36); tire.rotateX(Math.PI / 2);
  const treadT = cv(64, 512, (g, w, h) => { g.fillStyle = '#888'; g.fillRect(0, 0, w, h); g.fillStyle = '#222'; for (let y = 0; y < h; y += 16) { g.fillRect(0, y, w * 0.4, 5); g.fillRect(w * 0.6, y + 8, w * 0.4, 5); } g.fillRect(w * 0.47, 0, w * 0.06, h); });
  const tireM = std({ color: '#1a1a1d', roughness: 0.88, normalMap: ctex(normalFrom(treadT, 3), 1, 1, false) });
  const sp = new THREE.Shape(); sp.absarc(0, 0, 0.23, 0, Math.PI * 2); const hole = (a) => { const h = new THREE.Path(); const r0 = 0.07, r1 = 0.205, da = 0.32; h.moveTo(Math.cos(a - da * 0.6) * r0, Math.sin(a - da * 0.6) * r0); h.lineTo(Math.cos(a - da) * r1, Math.sin(a - da) * r1); h.absarc(0, 0, r1, a - da, a + da); h.lineTo(Math.cos(a + da * 0.6) * r0, Math.sin(a + da * 0.6) * r0); h.closePath(); return h; };
  for (let i = 0; i < 5; i++) sp.holes.push(hole(i / 5 * Math.PI * 2 + Math.PI / 5)); const rim = new THREE.ExtrudeGeometry(sp, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.01, bevelSegments: 2, curveSegments: 24 });
  const barrel = cyl(0.235, 0.235, 0.2, 32, 1, true).rotateX(Math.PI / 2); const disc = cyl(0.17, 0.17, 0.025, 28).rotateX(Math.PI / 2); const cap = cyl(0.055, 0.06, 0.04, 16).rotateX(Math.PI / 2);
  return { tire, tireM, rim, barrel, disc, cap }; })();
const rimM = std({ color: '#d8dce0', metalness: 1, roughness: 0.22 }), discM = std({ color: '#8a8e94', metalness: 0.9, roughness: 0.5 }), calM = std({ color: '#c62828', roughness: 0.4 });
const makeWheel = (parent, x, z, r = 0.36, side = 1) => { const w = new THREE.Group(); w.position.set(x, r, z); parent.add(w); const s = r / 0.362; const inner = new THREE.Group(); inner.scale.setScalar(s); w.add(inner);
  add(wheelParts.tire, wheelParts.tireM, 0, 0, 0, inner); const rm = add(wheelParts.rim, rimM, 0, 0, side * 0.075 - 0.02, inner); if (side < 0) { rm.rotation.y = Math.PI; rm.position.z = side * 0.075 + 0.02; } add(wheelParts.barrel, std({ color: '#9aa0a6', metalness: 1, roughness: 0.4 }), 0, 0, 0, inner); add(wheelParts.disc, discM, 0, 0, -side * 0.02, inner); add(wheelParts.cap, C.chrome, 0, 0, side * 0.1, inner);
  const cal = add(box(0.12, 0.14, 0.06), calM, 0.12, 0.08, -side * 0.0, w); cal.scale.setScalar(s); return w; };
const extrudeProfile = (pts, depth, bevel = 0.06, seg = 3) => { const s = new THREE.Shape(); s.moveTo(...pts[0]); for (let i = 1; i < pts.length; i++) { const p = pts[i]; if (p.length === 5) s.absarc(p[0], p[1], p[2], p[3], p[4], false); else s.lineTo(p[0], p[1]); } s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: seg, curveSegments: 18 }); g.translate(0, 0, -(depth - bevel * 2) / 2); g.computeVertexNormals(); return g; };
const taper = (g, y0, y1, k) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = Math.max(0, Math.min(1, (p.getY(i) - y0) / (y1 - y0))); p.setZ(i, p.getZ(i) * (1 - k * t)); } g.computeVertexNormals(); return g; };
const plateTex = (txt) => ctex(cv(256, 128, (g, w, h) => { g.fillStyle = '#f4f4ee'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1a3a6a'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8); g.fillStyle = '#1a3a6a'; g.font = `70px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 6); }));
const dashTex = ctex(cv(512, 256, (g, w, h) => { g.fillStyle = '#0c0d10'; g.fillRect(0, 0, w, h); for (const [x, r] of [[150, 90], [362, 90]]) { const gr = g.createRadialGradient(x, 128, 10, x, 128, r); gr.addColorStop(0, '#16303a'); gr.addColorStop(1, '#0a1418'); g.fillStyle = gr; g.beginPath(); g.arc(x, 128, r, 0, 7); g.fill(); g.strokeStyle = '#3ad8ff'; g.lineWidth = 4; g.beginPath(); g.arc(x, 128, r - 8, Math.PI * 0.75, Math.PI * 2.25); g.stroke(); g.fillStyle = '#ffffff'; for (let k = 0; k <= 8; k++) { const a = Math.PI * 0.75 + k / 8 * Math.PI * 1.5; g.fillRect(x + Math.cos(a) * (r - 22) - 2, 128 + Math.sin(a) * (r - 22) - 2, 4, 4); } g.strokeStyle = '#ff5a3a'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, 128); g.lineTo(x + Math.cos(Math.PI * 1.1) * (r - 26), 128 + Math.sin(Math.PI * 1.1) * (r - 26)); g.stroke(); } g.fillStyle = '#3ad8ff'; g.font = `30px ${FONT}`; g.textAlign = 'center'; g.fillText('40', 150, 200); g.fillText('D', 362, 200); }), 1, 1);
const interior = (g, x0, x1, W, floorY, dashX) => { const seatM = std({ color: '#2a2a30', roughness: 0.8 }), dashM = std({ color: '#1a1a1e', roughness: 0.6 });
  for (const z of [-0.42, 0.42]) { add(box(0.55, 0.14, 0.52), seatM, -0.15, floorY + 0.22, z, g); const back = add(box(0.14, 0.62, 0.5), seatM, -0.47, floorY + 0.55, z, g); back.rotation.z = 0.15; add(box(0.12, 0.2, 0.3), seatM, -0.56, floorY + 0.95, z, g); }
  add(box(0.6, 0.14, W - 0.3), seatM, x0 + 0.55, floorY + 0.22, 0, g); add(box(0.15, 0.55, W - 0.3), seatM, x0 + 0.25, floorY + 0.52, 0, g);
  const dy = (g.userData.belt ?? floorY + 0.62) - 0.14; add(box(0.42, 0.2, W - 0.3), dashM, dashX - 0.05, dy, 0, g); add(new THREE.PlaneGeometry(0.3, 0.13).rotateY(-Math.PI / 2), std({ map: dashTex, emissive: '#ffffff', emissiveMap: dashTex, emissiveIntensity: 0.6 }), dashX - 0.27, dy + 0.02, -0.42, g, { cast: false });
  const sw = add(new THREE.TorusGeometry(0.16, 0.022, 10, 28), C.blackGloss, dashX - 0.36, dy + 0.04, -0.42, g); sw.rotation.y = Math.PI / 2; sw.rotation.x = 0.3; };
// smooth lofted body: sections along x (superellipse), material groups by zone
const spow = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
const loft = (x0, x1, N, M, F, groupOf, caps = true) => { const pos = [], uv = [], gidx = [[], [], []]; for (let i = 0; i <= N; i++) { const x = x0 + (x1 - x0) * i / N; const { yb, yt, w, e = 0.5, tk = 0.08 } = F(x); const yc = (yb + yt) / 2, hh = Math.max(0.0005, (yt - yb) / 2);
    for (let j = 0; j <= M; j++) { const th = j / M * Math.PI * 2 - Math.PI / 2; const sy = spow(Math.sin(th), e), sz = spow(Math.cos(th), e); const y = yc + hh * sy; const z = w * sz * (1 - tk * Math.max(0, sy)); pos.push(x, y, z); uv.push(i / N, j / M); } }
  const id = (i, j) => i * (M + 1) + j; for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const xm = x0 + (x1 - x0) * (i + 0.5) / N, th = (j + 0.5) / M * Math.PI * 2 - Math.PI / 2; const gI = groupOf ? groupOf(xm, th) : 0; gidx[gI].push(id(i, j), id(i + 1, j), id(i, j + 1), id(i, j + 1), id(i + 1, j), id(i + 1, j + 1)); }
  if (caps) for (const i of [0, N]) { const c = pos.length / 3; const x = x0 + (x1 - x0) * i / N, { yb, yt } = F(x); pos.push(x, (yb + yt) / 2, 0); uv.push(0.5, 0.5); for (let j = 0; j < M; j++) { if (i === 0) gidx[0].push(c, id(i, j + 1), id(i, j)); else gidx[0].push(c, id(i, j), id(i, j + 1)); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); const all = []; gidx.forEach((a, k) => { g.addGroup(all.length, a.length, k); all.push(...a); }); g.setIndex(all); g.computeVertexNormals(); return g; };
const spline = (pts) => (x) => { if (x <= pts[0][0]) return pts[0][1]; for (let i = 0; i < pts.length - 1; i++) { const [xa, ya] = pts[i], [xb, yb] = pts[i + 1]; if (x <= xb) { const t = (x - xa) / (xb - xa), s = t * t * (3 - 2 * t); return ya + (yb - ya) * s; } } return pts[pts.length - 1][1]; };
export const makeCar = (opt = {}) => { const g = new THREE.Group(); scene.add(g); const k = opt.kind || 'car'; const pm = paint(opt.col || '#d8343a', opt.rough ?? 0.3); g.userData.paint = pm;
  if (k === 'truck') return makeTruck(g, opt, pm);
  const L = opt.L || 4.4, W = opt.W || 1.82, sport = k === 'sport', lux = k === 'lux', S = L / 4.4, H2 = L / 2;
  const wb = (sport ? 1.36 : 1.4) * S, wr = 0.36, ar = 0.43;
  const belt = sport ? 0.86 : 0.95;
  const topF = spline(sport ? [[-H2, 0.62], [-H2 + 0.1, 0.8], [-H2 + 0.45, belt], [0.6 * S, belt - 0.02], [1.6 * S, belt - 0.12], [H2 - 0.12, 0.62], [H2, 0.5]] : [[-H2, 0.66], [-H2 + 0.12, 0.88], [-H2 + 0.5, belt + 0.02], [0.75 * S, belt], [1.7 * S, belt - 0.12], [H2 - 0.1, 0.72], [H2, 0.56]]);
  const botF = (x) => { let y = 0.3 + 0.12 * Math.pow(Math.max(0, (Math.abs(x) - (H2 - 0.45)) / 0.45), 2); for (const xw of [wb, -wb]) { const d = Math.abs(x - xw); if (d < ar) y = Math.max(y, wr + Math.sqrt(ar * ar - d * d) * 0.98); } return y; };
  const wF = (x) => W / 2 * (1 - 0.13 * Math.pow(Math.max(0, (Math.abs(x) - (H2 - 0.7)) / 0.7), 2));
  const body = loft(-H2, H2, 110, 36, (x) => ({ yb: botF(x), yt: topF(x), w: wF(x), e: 0.42, tk: 0.1 }), null, true); add(body, pm, 0, 0, 0, g);
  // greenhouse: glass + roof + pillars from one loft
  const xr0 = (sport ? -1.55 : -1.45) * S, xr1 = (sport ? -0.5 : -0.85) * S, xf1 = (sport ? 0.25 : 0.4) * S, xf0 = (sport ? 1.05 : 1.08) * S, roofY = sport ? 1.26 : 1.44;
  const ghTop = (x) => x < xr1 ? belt + (roofY - belt) * Math.sin(Math.min(1, (x - xr0) / (xr1 - xr0)) * Math.PI / 2) : x < xf1 ? roofY + 0.01 * Math.sin((x - xr1) / (xf1 - xr1) * Math.PI) : belt + (roofY - belt) * Math.cos(Math.min(1, (x - xf1) / (xf0 - xf1)) * Math.PI / 2);
  const ghW = (x) => wF(x) - 0.07; const bp = (xr1 + xf1) / 2 - 0.12 * S;
  const ghGroup = (x, th) => { const sn = Math.sin(th); const top = sn > 0.72; if (sn < -0.2) return 1; if (x < xr1 + 0.04) return top ? 0 : (sn > 0.35 || x < xr0 + 0.25 ? 1 : 0); if (x > xf1 - 0.02) return top ? 0 : (sn > 0.5 ? 1 : 0); if (top) return 1; if (Math.abs(x - bp) < 0.06) return 2; return 0; };
  const gh = loft(xr0, xf0, 70, 40, (x) => ({ yb: belt - 0.04, yt: Math.max(belt - 0.03, ghTop(x)), w: ghW(x), e: 0.35, tk: 0.2 }), ghGroup, false);
  const ghm = new THREE.Mesh(gh, [C.glass, pm, C.blackGloss]); ghm.castShadow = true; ghm.receiveShadow = true; g.add(ghm);
  // trim on surface helpers
  const sideZ = (x, y) => { const yt = topF(x), yb = botF(x), yc = (yb + yt) / 2, hh = (yt - yb) / 2; const sy = Math.max(-1, Math.min(1, (y - yc) / hh)); const th = Math.asin(Math.sign(sy) * Math.pow(Math.abs(sy), 1 / 0.42)); return wF(x) * spow(Math.cos(th), 0.42) * (1 - 0.1 * Math.max(0, sy)); };
  const seamM = std({ color: '#08080a', roughness: 0.6 });
  for (const sz of [-1, 1]) { for (const xs of (sport ? [0.95 * S, -0.55 * S] : [1.02 * S, -0.18 * S, -1.32 * S])) { for (let y = Math.max(0.36, botF(xs) + 0.03); y < topF(xs) - 0.04; y += 0.025) add(box(0.012, 0.04, 0.006), seamM, xs, y + 0.02, sz * (sideZ(xs, y + 0.02) + 0.001), g, { cast: false }); }
    for (const xs of (sport ? [0.35 * S] : [0.55 * S, -0.7 * S])) { const y = belt - 0.12; const h = add(box(0.22, 0.035, 0.03), C.chrome, xs, y, sz * (sideZ(xs, y) + 0.012), g, { cast: false }); }
    const mx = xf0 - 0.12, mir = new THREE.Group(); mir.position.set(mx, belt + 0.06, sz * (wF(mx) + 0.1)); g.add(mir); add(box(0.15, 0.12, 0.16), pm, 0, 0, 0, mir); add(box(0.02, 0.09, 0.12), C.chrome, -0.08, 0, 0, mir); add(box(0.06, 0.03, 0.1), C.blackGloss, 0.02, -0.05, -sz * 0.09, mir); }
  // lights, grille, bumpers, plates, exhaust
  const fr = H2, rr = -H2;
  for (const sz of [-1, 1]) { const hx = fr - 0.16, hy = topF(fr - 0.16) - 0.06; const hl = add(new THREE.SphereGeometry(0.16, 20, 12), C.head, hx, hy, sz * (wF(hx) - 0.3), g, { cast: false }); hl.scale.set(0.5, 0.38, 1.15); add(box(0.03, 0.02, 0.3), std({ color: '#ffffff', emissive: '#cfeeff', emissiveIntensity: 1.4 }), hx + 0.06, hy - 0.08, sz * (wF(hx) - 0.27), g, { cast: false });
    const tx = rr + 0.12, ty = topF(rr + 0.12) - 0.08; const tl = add(new THREE.SphereGeometry(0.15, 20, 12), C.tail, tx, ty, sz * (wF(tx) - 0.3), g, { cast: false }); tl.scale.set(0.42, 0.4, 1.4); }
  add(box(0.05, 0.035, W - 0.85), C.tail, rr + 0.02, topF(rr + 0.1) - 0.1, 0, g, { cast: false });
  const grilleT = cv(128, 64, (q, w, h) => { q.fillStyle = '#0e0e10'; q.fillRect(0, 0, w, h); q.strokeStyle = lux ? '#d8dce0' : '#33333a'; q.lineWidth = lux ? 5 : 3; for (let x = 0; x < w; x += lux ? 12 : 8) { q.beginPath(); q.moveTo(x, 0); q.lineTo(x, h); q.stroke(); } if (!lux) for (let y = 0; y < h; y += 8) { q.beginPath(); q.moveTo(0, y); q.lineTo(w, y); q.stroke(); } });
  const gy = (topF(fr) + botF(fr)) / 2; add(new THREE.PlaneGeometry(W * 0.5, lux ? 0.22 : 0.14).rotateY(Math.PI / 2), std({ map: ctex(grilleT), metalness: 0.5, roughness: 0.4 }), fr + 0.006, gy, 0, g, { cast: false }); if (lux) add(box(0.04, 0.26, W * 0.54), C.chrome, fr - 0.005, gy, 0, g);
  const plate = std({ map: plateTex(opt.plate || 'MTN 40'), roughness: 0.4 }); add(new THREE.PlaneGeometry(0.42, 0.13).rotateY(Math.PI / 2), plate, fr + 0.04, botF(fr) + 0.1, 0, g, { cast: false }); add(new THREE.PlaneGeometry(0.42, 0.13).rotateY(-Math.PI / 2), plate, rr - 0.035, (topF(rr) + botF(rr)) / 2, 0, g, { cast: false });
  add(cyl(0.04, 0.04, 0.16, 12).rotateZ(Math.PI / 2), C.chrome, rr - 0.02, 0.32, W * 0.28, g);
  if (sport) { add(box(0.32, 0.03, W * 0.86), pm, rr + 0.22, belt + 0.16, 0, g); for (const sz of [-0.55, 0.55]) add(box(0.05, 0.16, 0.04), C.blackGloss, rr + 0.24, belt + 0.07, sz, g); for (const sz of [-0.15, 0.15]) { const st = loft(-H2 + 0.05, H2 - 0.05, 60, 4, (x) => ({ yb: topF(x) - 0.002, yt: topF(x) + 0.004, w: 0.06, e: 1, tk: 0 }), null, false); add(st, std({ color: '#f4f4f0', roughness: 0.3 }), 0, 0, sz, g, { cast: false }); } }
  if (lux) { for (const sz of [-1, 1]) for (let x = -H2 + 0.4; x < H2 - 0.4; x += 0.2) add(box(0.21, 0.02, 0.01), C.chrome, x, belt - 0.3, sz * (sideZ(x, belt - 0.3) + 0.004), g, { cast: false }); add(box(0.06, 0.16, 0.05), C.chrome, fr - 0.25, topF(fr - 0.25) + 0.07, 0, g); const fl = ctex(cv(128, 96, (q, w, h) => { q.fillStyle = '#c0392b'; q.fillRect(0, 0, w, h); q.fillStyle = '#f5c02e'; q.font = `60px ${FONT}`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('★', w / 2, h / 2 + 4); }));
    for (const sz of [-1, 1]) { const fx2 = fr - 0.3; add(cyl(0.012, 0.012, 0.5, 6), C.chrome, fx2, topF(fx2) + 0.25, sz * (wF(fx2) - 0.15), g); const f = add(new THREE.PlaneGeometry(0.34, 0.24), std({ map: fl, side: THREE.DoubleSide, roughness: 0.8 }), fx2 - 0.17, topF(fx2) + 0.4, sz * (wF(fx2) - 0.15), g, { cast: false }); f.userData.flag = true; } }
  if (k === 'police') { const dp = ctex(cv(1024, 256, (q, w, h) => { q.clearRect(0, 0, w, h); q.fillStyle = '#f6f6f2'; q.fillRect(w * 0.28, 0, w * 0.44, h); q.fillStyle = '#1e2a44'; q.font = `130px ${FONT}`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('POLICE', w / 2, h / 2 + 8); }));
    for (const sz of [-1, 1]) { const pl = new THREE.PlaneGeometry(L * 0.86, 0.36, 40, 6); const p = pl.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = belt - 0.26 + p.getY(i); p.setXYZ(i, sz > 0 ? x : -x, y, sz * (sideZ(x, y) + 0.005)); } pl.computeVertexNormals(); add(pl, std({ map: dp, transparent: true, roughness: 0.35, side: THREE.DoubleSide }), 0, 0, 0, g, { cast: false }); }
    const lb = new THREE.Group(); lb.position.set((xr1 + xf1) / 2, roofY + 0.06, 0); g.add(lb); add(box(0.32, 0.1, 1.15), C.blackGloss, 0, 0, 0, lb); const r = add(box(0.3, 0.12, 0.48), phys({ color: '#ff2a2a', emissive: '#ff2020', emissiveIntensity: 1, transparent: true, opacity: 0.9, roughness: 0.1 }), 0, 0.06, 0.29, lb, { cast: false }), b = add(box(0.3, 0.12, 0.48), phys({ color: '#2a5aff', emissive: '#2050ff', emissiveIntensity: 1, transparent: true, opacity: 0.9, roughness: 0.1 }), 0, 0.06, -0.29, lb, { cast: false }); g.userData.lightbar = [r, b]; add(box(0.1, 0.2, W * 0.55), C.black, fr + 0.04, botF(fr) + 0.12, 0, g); }
  g.userData.belt = belt; interior(g, xr0, xf0, W, 0.34, xf0 - 0.12);
  const wheels = []; for (const x of [wb, -wb]) for (const sz of [-1, 1]) wheels.push(makeWheel(g, x, sz * (W / 2 - 0.14), wr, sz));
  g.userData.wheels = wheels; g.userData.L = L; g.userData.kind = k; g.userData.seat = [-0.15, sport ? 0.6 : 0.68, -0.42];
  const beamM = new THREE.MeshBasicMaterial({ color: '#fff3c0', transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }); const bm = add(new THREE.ConeGeometry(1.8, 10, 20, 1, true), beamM, L / 2 + 5, 0.6, 0, g, { cast: false }); bm.rotation.z = Math.PI / 2; bm.userData.ndSkip = true; bm.visible = false; g.userData.beam = bm;
  const spot = new THREE.SpotLight('#fff0d0', 0, 40, 0.5, 0.6, 1.2); spot.position.set(L / 2, 0.7, 0); spot.target.position.set(L / 2 + 10, 0, 0); g.add(spot); g.add(spot.target); g.userData.spot = spot;
  g.visible = false; return g; };
function makeTruck(g, opt, pm) { const L = opt.L || 6.2, W = opt.W || 2.1; const cx = L / 2 - 0.95;
  // cab with rounded nose
  const cabProf = [[-0.9, 0.55], [-0.9, 2.55], [0.55, 2.55], [0.85, 2.2], [0.98, 1.3], [1.0, 0.55]]; add(extrudeProfile(cabProf, W + 0.1, 0.1, 4), pm, cx, 0, 0, g);
  const gl = [[-0.55, 1.75], [-0.55, 2.4], [0.5, 2.4], [0.8, 2.12], [0.92, 1.75]]; add(extrudeProfile(gl, W + 0.16, 0.04, 2), C.glass, cx, 0, 0, g, { cast: false });
  add(box(0.08, 0.06, W + 0.18), C.chrome, cx + 0.96, 1.72, 0, g); const grille = ctex(cv(128, 128, (q, w, h) => { q.fillStyle = '#101012'; q.fillRect(0, 0, w, h); q.strokeStyle = '#c8ccd0'; q.lineWidth = 6; for (let y = 6; y < h; y += 16) { q.beginPath(); q.moveTo(0, y); q.lineTo(w, y); q.stroke(); } }));
  add(new THREE.PlaneGeometry(W * 0.6, 0.6).rotateY(Math.PI / 2), std({ map: grille, metalness: 0.6, roughness: 0.3 }), cx + 1.06, 1.0, 0, g, { cast: false }); add(box(0.2, 0.3, W + 0.2), C.chrome, cx + 1.05, 0.55, 0, g);
  for (const sz of [-1, 1]) { add(box(0.1, 0.22, 0.32), C.head, cx + 1.04, 0.95, sz * (W / 2 - 0.25), g, { cast: false }); const arm = add(box(0.04, 0.04, 0.35), C.black, cx + 0.75, 2.0, sz * (W / 2 + 0.2), g); add(box(0.06, 0.42, 0.2), C.blackGloss, cx + 0.75, 1.9, sz * (W / 2 + 0.38), g); add(box(0.5, 0.06, 0.25), C.steel, cx + 0.1, 0.5, sz * (W / 2 + 0.1), g); add(box(1.2, 0.01, 0.005), std({ color: '#0a0a0a' }), cx + 0.1, 1.3, sz * (W / 2 + 0.105), g, { cast: false }); }
  add(cyl(0.07, 0.07, 1.6, 12), C.chrome, cx - 0.98, 2.1, W / 2 - 0.05, g);
  // box body with ribs + livery
  const bL = L - 2.05, bx = -L / 2 + bL / 2; add(box(bL, 2.6, W + 0.3), std({ color: '#f2f2ee', roughness: 0.5, metalness: 0.2 }), bx, 2.0, 0, g); const ribs = new Batch(); for (let i = 0; i <= 10; i++) for (const sz of [-1, 1]) ribs.add(box(0.05, 2.6, 0.03), bx - bL / 2 + i * bL / 10, 2.0, sz * (W / 2 + 0.165)); ribs.add(box(bL + 0.05, 0.08, W + 0.36), bx, 0.72, 0); ribs.add(box(bL + 0.05, 0.08, W + 0.36), bx, 3.28, 0); ribs.build(C.steel.clone(), g);
  const logo = ctex(cv(1024, 512, (q, w, h) => { q.clearRect(0, 0, w, h); q.fillStyle = '#2f6fb0'; q.font = `220px ${FONT}`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('DONUTS', w * 0.45, h * 0.42); q.fillStyle = '#f08fb0'; q.beginPath(); q.arc(w * 0.86, h * 0.68, 90, 0, 7); q.fill(); q.fillStyle = '#d9934a'; q.lineWidth = 0; q.fillStyle = '#ffffff'; q.beginPath(); q.arc(w * 0.86, h * 0.68, 32, 0, 7); q.fill(); q.fillStyle = '#c62828'; q.font = `90px ${FONT}`; q.fillText('fresh daily', w * 0.42, h * 0.8); }));
  for (const sz of [-1, 1]) add(new THREE.PlaneGeometry(bL - 0.4, 2.0).rotateY(sz > 0 ? 0 : Math.PI), std({ map: logo, transparent: true, roughness: 0.4 }), bx, 2.05, sz * (W / 2 + 0.17), g, { cast: false });
  add(box(L, 0.28, W - 0.3), C.black, -0.1, 0.62, 0, g); for (const sz of [-1, 1]) add(box(0.06, 0.12, 0.3), C.tail, -L / 2 - 0.03, 0.9, sz * (W / 2 - 0.1), g, { cast: false });
  const wheels = []; const r = 0.48; for (const x of [cx + 0.15, -L / 2 + 1.1, -L / 2 + 2.15]) for (const sz of [-1, 1]) wheels.push(makeWheel(g, x, sz * (W / 2 - 0.15), r, sz));
  for (const x of [cx + 0.15, -L / 2 + 1.1, -L / 2 + 2.15]) { const fg = add(box(1.15, 0.05, W + 0.2), C.black, x, r * 2 + 0.1, 0, g); }
  g.userData.belt = 1.72; interior(g, cx - 0.85, cx + 0.8, W, 0.85, cx + 0.62);
  g.userData.wheels = wheels; g.userData.L = L; g.userData.kind = 'truck'; g.userData.seat = [cx - 0.05, 1.15, -0.45]; g.userData.horn = [cx - 0.98, 2.95, W / 2];
  const beamM = new THREE.MeshBasicMaterial({ color: '#fff3c0', transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }); const bm = add(new THREE.ConeGeometry(1.8, 10, 20, 1, true), beamM, L / 2 + 5, 0.9, 0, g, { cast: false }); bm.rotation.z = Math.PI / 2; bm.userData.ndSkip = true; bm.visible = false; g.userData.beam = bm;
  g.visible = false; return g; }
export const cars = {
  speeder: makeCar({ col: '#c8141e', kind: 'sport', L: 4.4, plate: 'FAST 1' }), truck: makeCar({ col: '#2a64b0', kind: 'truck', L: 6.2, W: 2.1 }), granny: makeCar({ col: '#86c0e0', L: 4.0, W: 1.76, plate: 'NANA' }),
  police: makeCar({ col: '#1a2440', kind: 'police', L: 4.5, plate: 'COP 01' }), mayor: makeCar({ col: '#6e1a26', kind: 'lux', L: 5.0, W: 1.9, plate: 'MAYOR', rough: 0.22 }), c1: makeCar({ col: '#f0b820', L: 4.2 }), c2: makeCar({ col: '#2e9a5a', L: 4.3 }), c3: makeCar({ col: '#e07a2a', L: 4.2 }),
};
// crashed cars at the foot of the cliff (dull, crumpled)
for (let i = 0; i < 6; i++) { const w = makeCar({ col: ['#8a6a5a', '#6a7a8a', '#9a8a6a', '#7a5a6a', '#5a6a5a', '#8a8a8a'][i], rough: 0.7 }); w.visible = true; const a = roadAt(S_BEND + 1 + i * 0.6, ROAD_W / 2 + 8 + i * 1.3, VALLEY_Y + 0.5 + (i % 3) * 0.7); w.position.set(...a.p); w.rotation.set((R() - 0.5) * 0.8, R() * 6, (R() - 0.5) * 1.4 + (i % 2 ? Math.PI : 0)); w.scale.set(1, 0.72, 1); w.userData.wreck = true; }
export const bricks = new THREE.Group(); scene.add(bricks); { const bm = std({ map: TX.brick, normalMap: TX.brickN, roughness: 0.9 }); for (const [x, z] of [[1.4, 0.75], [1.4, -0.75], [-1.4, 0.75], [-1.4, -0.75]]) for (let k = 0; k < 2; k++) add(tbox(0.4, 0.14, 0.2, 0.4), bm, x, 0.07 + k * 0.145, z + (k ? 0.03 : 0), bricks); } bricks.visible = false;

// ---------- night work kit ----------
export const saw = new THREE.Group(); scene.add(saw); { const yM = phys({ color: '#f2b51c', roughness: 0.35, clearcoat: 0.6 }); add(extrudeProfile([[-0.6, 0.3], [-0.6, 0.85], [0.4, 0.85], [0.6, 0.6], [0.6, 0.3]], 0.8, 0.05, 2), yM, 0, 0, 0, saw); add(box(0.55, 0.35, 0.55), C.black, -0.2, 1.05, 0, saw); add(cyl(0.12, 0.12, 0.3, 16), C.steel, -0.2, 1.3, 0, saw);
  for (const [x, z] of [[0.42, 0.42], [0.42, -0.42], [-0.45, 0.42], [-0.45, -0.42]]) { const w = add(cyl(0.16, 0.16, 0.1, 18), C.rubber, x, 0.16, z, saw); w.rotation.x = Math.PI / 2; add(cyl(0.08, 0.08, 0.11, 12).rotateX(Math.PI / 2), C.steel, x, 0.16, z, saw); }
  for (const z of [-0.33, 0.33]) add(cyl(0.022, 0.022, 1.3, 8), C.steel, -0.92, 1.0, z, saw).rotation.z = 0.9; add(cyl(0.035, 0.035, 0.8, 8), C.rubber, -1.36, 1.38, 0, saw).rotation.x = Math.PI / 2;
  const bl = add(cyl(0.38, 0.38, 0.02, 40), std({ color: '#d0d4d8', metalness: 1, roughness: 0.25 }), 0.55, 0.32, 0.45, saw); bl.rotation.x = Math.PI / 2; saw.userData.blade = bl; add(box(0.92, 0.42, 0.05), yM, 0.55, 0.52, 0.5, saw); add(cyl(0.05, 0.05, 0.4, 10), C.chrome, -0.5, 0.5, -0.3, saw).rotation.z = Math.PI / 2; }
saw.visible = false;
export const workLamps = []; for (const [s, lane] of [[G0 + 6, -ROAD_W / 2 - 1.2], [G0 + 18, ROAD_W / 2 + 1.4]]) { const g = new THREE.Group(); const a = roadAt(s, lane); g.position.set(...a.p); scene.add(g); for (const r of [0, 2.1, 4.2]) { const l = add(cyl(0.025, 0.025, 3.2, 8), C.galv, Math.cos(r) * 0.5, 1.5, Math.sin(r) * 0.5, g); l.rotation.set(Math.sin(r) * 0.3, 0, -Math.cos(r) * 0.3); }
  add(box(0.6, 0.45, 0.25), C.yellow, 0, 3.2, 0, g); add(box(0.52, 0.36, 0.04), new THREE.MeshBasicMaterial({ color: '#fff8e0', toneMapped: false }), 0, 3.2, 0.14, g, { cast: false }); g.lookAt(roadAt(s).p[0], 3, roadAt(s).p[2]); const pl = new THREE.SpotLight('#ffe8b0', 0, 30, 0.9, 0.5, 1.3); pl.position.set(0, 3.0, 0.3); pl.target.position.set(0, -3, 6); g.add(pl); g.add(pl.target); g.userData.pl = pl; g.visible = false; workLamps.push(g); }
export const cones = new THREE.Group(); scene.add(cones); { const prof = [[0.2, 0], [0.2, 0.04], [0.15, 0.06], [0.03, 0.72], [0, 0.73]].map(([r, y]) => new THREE.Vector2(r, y)); const cg = new THREE.LatheGeometry(prof, 24); const ct = cv(64, 256, (g, w, h) => { g.fillStyle = '#ff6a10'; g.fillRect(0, 0, w, h); g.fillStyle = '#f4f4f0'; g.fillRect(0, h * 0.35, w, h * 0.12); g.fillRect(0, h * 0.6, w, h * 0.08); }); const cm = phys({ map: ctex(ct), roughness: 0.4, clearcoat: 0.4 });
  for (let i = 0; i < 10; i++) { const a = roadAt(G0 - 2 + i * 3, i % 2 ? ROAD_W / 2 - 0.3 : -ROAD_W / 2 + 0.3); add(cg, cm, a.p[0], 0.0, a.p[2], cones); add(box(0.46, 0.04, 0.46), std({ color: '#1a1a1a', roughness: 0.8 }), a.p[0], 0.02, a.p[2], cones); } } cones.visible = false;
const tapeCv = cv(2048, 128, (g, w, h) => { g.fillStyle = '#f5c02e'; g.fillRect(0, 0, w, h); g.fillStyle = '#1d1a20'; for (let i = 0; i <= 200; i++) { const x = i * w / 200, L = i % 10 === 0 ? 70 : i % 5 === 0 ? 50 : 30; g.fillRect(x - 1.5, 0, 3, L); if (i % 10 === 0) { g.font = `40px ${FONT}`; g.textAlign = 'center'; g.fillText(String(i / 10), x + 14, 110); } } });
export const tape = add(new THREE.PlaneGeometry(3.0, 0.16).rotateX(-Math.PI / 2), phys({ map: ctex(tapeCv), roughness: 0.3, clearcoat: 1 }), 0, 0.02, 0, scene, { cast: false }); tape.visible = false; tape.userData.ndSkip = true;
{ const a = roadAt(G0 + 4.2, 0.6); tape.position.set(a.p[0], 0.02, a.p[2]); tape.rotation.y = a.yaw; }

// =====================================================================================
// TOWN HALL (x = 200)
// =====================================================================================
export const HALL = new THREE.Vector3(200, 0, 0);
const hall = new THREE.Group(); hall.position.copy(HALL); scene.add(hall);
{ const fm = C.wood.clone(); fm.map = TX.planks.clone(); fm.map.repeat.set(5, 5); fm.map.needsUpdate = true; fm.normalMap = TX.planksN.clone(); fm.normalMap.repeat.set(5, 5); fm.normalMap.needsUpdate = true; fm.roughness = 0.45; add(new THREE.PlaneGeometry(18, 18).rotateX(-Math.PI / 2), fm, 0, 0, 0, hall, { cast: false }); }
add(new THREE.PlaneGeometry(18, 18).rotateX(Math.PI / 2), std({ color: '#efe6d4', roughness: 0.9 }), 0, 6, 0, hall, { cast: false });
const hallWall = cv(512, 512, (g, w) => { g.fillStyle = '#e9dcc0'; g.fillRect(0, 0, w, w); for (let x = 0; x < w; x += 4) { g.fillStyle = `rgba(150,110,70,${0.05 + 0.04 * Math.sin(x)})`; g.fillRect(x, 0, 2, w * 0.6); } g.fillStyle = '#6e4a2c'; g.fillRect(0, w * 0.62, w, w * 0.38); g.fillStyle = '#4a2e18'; g.fillRect(0, w * 0.6, w, 10); for (let x = 0; x < w; x += 128) { g.fillStyle = '#5e3e22'; g.fillRect(x + 10, w * 0.67, 108, w * 0.28); g.strokeStyle = '#8a6040'; g.lineWidth = 3; g.strokeRect(x + 16, w * 0.69, 96, w * 0.24); } g.fillStyle = '#4a2e18'; g.fillRect(0, w - 14, w, 14); });
const hwM = std({ map: ctex(hallWall), roughness: 0.75 });
for (const [w, x, z, ry] of [[18, 0, -7, 0], [18, -8, 0, Math.PI / 2], [18, 8, 0, Math.PI / 2], [18, 0, 8, 0]]) { const m = add(tbox(w, 6, 0.3, 6), hwM, x, 3, z, hall, { cast: false }); m.rotation.y = ry; }
add(box(18, 0.25, 0.25), C.woodDk, 0, 5.88, -6.85, hall); for (const x of [-7.85, 7.85]) add(box(0.25, 0.25, 18), C.woodDk, x, 5.88, 0, hall);
for (const z of [-3, 1.5, 5.5]) for (const sx of [-1, 1]) { add(box(0.24, 2.4, 1.8), C.white, sx * 7.85, 3.2, z, hall); const gl = add(new THREE.PlaneGeometry(1.5, 2.1), new THREE.MeshBasicMaterial({ color: '#dff0ff', toneMapped: false }), sx * 7.72, 3.2, z, hall, { cast: false }); gl.rotation.y = -sx * Math.PI / 2; add(box(0.26, 0.06, 1.6), C.white, sx * 7.85, 3.2, z, hall); add(box(0.26, 2.2, 0.06), C.white, sx * 7.85, 3.2, z, hall); add(box(0.4, 0.08, 1.9), C.white, sx * 7.75, 1.95, z, hall);
  const sl = new THREE.SpotLight('#fff4e0', 0, 16, 0.7, 0.8, 1.2); sl.position.set(sx * 7.6, 4.0, z); sl.target.position.set(sx * 3, 0, z + 0.5); hall.add(sl); hall.add(sl.target); lamps.push(sl); }
const banT = cv(1024, 256, (g, w, h) => { g.fillStyle = '#1f3a6a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f3cf63'; g.lineWidth = 12; g.strokeRect(10, 10, w - 20, h - 20); g.fillStyle = '#f3cf63'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `130px ${FONT}`; g.fillText('TOWN MEETING', w / 2, h / 2 + 6); });
add(new THREE.PlaneGeometry(6, 1.5), std({ map: ctex(banT), roughness: 0.85 }), 0, 4.7, -6.83, hall, { cast: false });
const agendaT = cv(512, 640, (g, w, h) => { g.fillStyle = '#fbf7ea'; g.fillRect(0, 0, w, h); g.fillStyle = '#1d1a20'; g.textAlign = 'left'; g.font = `56px ${FONT}`; g.fillText('TONIGHT:', 40, 90); g.font = `44px ${FONT}`; ['1. THE BEND', '2. MORE CRASHES', '3. STILL THE BEND', '4. SNACKS'].forEach((t, i) => g.fillText(t, 40, 190 + i * 100)); g.strokeStyle = '#c0392b'; g.lineWidth = 6; g.beginPath(); g.moveTo(40, 330); g.lineTo(460, 300); g.stroke(); });
add(box(1.75, 2.15, 0.08), C.woodDk, 4.6, 2.4, -6.8, hall); add(new THREE.PlaneGeometry(1.5, 1.9), std({ map: ctex(agendaT), roughness: 0.9 }), 4.6, 2.4, -6.75, hall, { cast: false });
{ const sm = C.wood.clone(); sm.map = TX.planks.clone(); sm.map.repeat.set(3, 1); sm.map.needsUpdate = true; add(box(9, 0.4, 3.2), C.woodDk, 0, 0.2, -5.4, hall); add(box(9.1, 0.06, 3.3), sm, 0, 0.42, -5.4, hall); add(box(9.1, 0.08, 0.08), C.brass, 0, 0.4, -3.78, hall); }
export const podium = new THREE.Group(); podium.position.set(0, 0.4, -4.6); hall.add(podium); add(box(1.2, 1.25, 0.7), C.woodDk, 0, 0.62, 0, podium); add(box(1.35, 0.08, 0.85), std({ color: '#8a5a32', roughness: 0.35 }), 0, 1.28, -0.02, podium); { const st = cv(256, 256, (g, w) => { g.fillStyle = '#5a3820'; g.fillRect(0, 0, w, w); g.fillStyle = '#e8c060'; g.beginPath(); g.arc(w / 2, w / 2, 80, 0, 7); g.fill(); g.fillStyle = '#7c2630'; g.font = `110px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('★', w / 2, w / 2 + 6); }); add(new THREE.PlaneGeometry(0.7, 0.7), std({ map: ctex(st), metalness: 0.3, roughness: 0.4 }), 0, 0.7, 0.36, podium, { cast: false }); }
add(cyl(0.01, 0.01, 0.45, 8), C.chrome, 0.25, 1.5, 0.1, podium).rotation.x = -0.4; add(new THREE.SphereGeometry(0.055, 14, 10), std({ color: '#222', metalness: 0.6, roughness: 0.5 }), 0.25, 1.72, 0.2, podium);
{ add(cyl(0.035, 0.035, 3.2, 10), C.brass, -3.6, 2.0, -6.2, hall); add(new THREE.SphereGeometry(0.08, 10, 8), C.brass, -3.6, 3.65, -6.2, hall); const fl = cv(256, 160, (g, w, h) => { g.fillStyle = '#1f6a3a'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(40, h - 30); g.lineTo(110, 40); g.lineTo(160, 90); g.lineTo(220, 30); g.lineTo(240, h - 30); g.fill(); g.fillStyle = '#f5c02e'; g.beginPath(); g.arc(200, 40, 18, 0, 7); g.fill(); }); const pg = new THREE.PlaneGeometry(1.4, 0.9, 12, 4); const f = add(pg, std({ map: ctex(fl), side: THREE.DoubleSide, roughness: 0.9 }), -3.6 + 0.72, 3.1, -6.2, hall); hall.userData.flag = f; }
export const CHAIRS = []; { const cb = new Batch(), cm = new Batch(); for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) { if ((i === 2 || i === 3) && r === 2) continue; const x = -3.5 + i * 1.4 + (i > 2 ? 0.6 : 0) - 0.3, z = -0.6 + r * 1.7; cb.add(box(0.6, 0.06, 0.56), x, 0.48, z, 0, 0, 0, 1, 1, 1, '#a8743f'); cb.add(box(0.6, 0.5, 0.05), x, 0.85, z + 0.27, -0.08, 0, 0, 1, 1, 1, '#a8743f'); for (const [dx, dz] of [[-0.26, -0.24], [0.26, -0.24], [-0.26, 0.26], [0.26, 0.26]]) cm.add(cyl(0.02, 0.02, 0.48 + (dz > 0 ? 0.62 : 0), 8), x + dx, (0.48 + (dz > 0 ? 0.62 : 0)) / 2, z + dz); CHAIRS.push([200 + x, z]); } cb.build(std({ roughness: 0.5 }), hall); cm.build(std({ color: '#2a2a2e', metalness: 0.7, roughness: 0.4 }), hall); }
add(box(1.9, 3.1, 0.12), C.woodDk, 0, 1.55, 7.84, hall); add(new THREE.SphereGeometry(0.06, 10, 8), C.brass, 0.7, 1.5, 7.72, hall);
export const hallDoor = add(box(0.9, 2.9, 0.08), std({ color: '#8a5a32', roughness: 0.5 }), -0.45, 1.45, 7.72, hall); hallDoor.geometry.translate(0.45, 0, 0); hallDoor.position.x = -0.9;
for (const z of [-3, 3]) { add(cyl(0.01, 0.01, 1.2, 4), C.black, 0, 5.4, z, hall); add(new THREE.TorusGeometry(0.7, 0.04, 8, 32).rotateX(Math.PI / 2), C.brass, 0, 4.8, z, hall); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; add(cyl(0.03, 0.03, 0.12, 8), C.white, Math.cos(a) * 0.7, 4.88, z + Math.sin(a) * 0.7, hall); add(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff4d0', toneMapped: false }), Math.cos(a) * 0.7, 4.99, z + Math.sin(a) * 0.7, hall, { cast: false }); } const pl = new THREE.PointLight('#ffd9a0', 3, 14, 1.5); pl.position.set(0, 4.5, z); hall.add(pl); lamps.push(pl); }
add(box(1.6, 0.8, 0.7), std({ color: '#8a2a2a', roughness: 0.8 }), -6.4, 0.4, -2.5, hall); add(box(1.7, 0.04, 0.8), C.white, -6.4, 0.82, -2.5, hall); for (let i = 0; i < 4; i++) add(new THREE.TorusGeometry(0.09, 0.05, 10, 18).rotateX(Math.PI / 2), std({ color: i % 2 ? '#f08fb0' : '#d9934a', roughness: 0.7 }), -6.9 + i * 0.3, 0.88, -2.5, hall); add(cyl(0.14, 0.14, 0.4, 16), C.steel, -5.9, 1.04, -2.5, hall);

// =====================================================================================
// MUSIC BOX STAGE (x = -200)
// =====================================================================================
export const BOXS = new THREE.Vector3(-200, 0, 0);
const stage = new THREE.Group(); stage.position.copy(BOXS); scene.add(stage);
{ const vm = std({ map: TX.velvet, roughness: 1 }); vm.map.repeat.set(10, 1); const cg = new THREE.PlaneGeometry(40, 30, 160, 1); const p = cg.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 2.2) * 0.25); cg.computeVertexNormals(); add(cg, vm, 0, 8, -9, stage, { cast: false }); }
add(new THREE.PlaneGeometry(40, 30).rotateX(-Math.PI / 2), std({ color: '#241a3a', roughness: 0.6 }), 0, 0, 0, stage, { cast: false });
const polWood = phys({ map: TX.woodPol, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08 }); polWood.map.repeat.set(2, 2);
add(new THREE.CylinderGeometry(4.2, 4.2, 0.25, 64), polWood, 0, 1.0, 0, stage); add(cyl(0.3, 0.6, 1.0, 20), C.woodDk, 0, 0.45, 0, stage);
export const mbox = new THREE.Group(); mbox.position.set(0, 1.12, 0); stage.add(mbox);
const caseM = phys({ map: TX.woodPol, color: '#e0b080', roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 });
add(box(3.6, 0.15, 1.8), caseM, 0, 0.075, 0, mbox); add(box(3.6, 1.0, 0.12), caseM, 0, 0.6, -0.84, mbox); for (const sx of [-1, 1]) add(box(0.12, 1.0, 1.8), caseM, sx * 1.74, 0.6, 0, mbox); add(box(3.6, 0.35, 0.12), caseM, 0, 0.32, 0.84, mbox);
for (const [x, z] of [[-1.74, -0.84], [1.74, -0.84], [-1.74, 0.84], [1.74, 0.84]]) add(box(0.16, 1.04, 0.16), C.brass, x, 0.6, z, mbox);
const lid = new THREE.Group(); lid.position.set(0, 1.1, -0.9); mbox.add(lid); add(box(3.7, 0.12, 1.9), caseM, 0, 0, 0.95, lid); lid.rotation.x = -1.95; { const inl = cv(512, 256, (g, w, h) => { g.fillStyle = '#c48850'; g.fillRect(0, 0, w, h); g.strokeStyle = '#7a4a22'; g.lineWidth = 8; g.strokeRect(20, 20, w - 40, h - 40); g.fillStyle = '#7a4a22'; g.font = `140px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('♪ ♫ ♪', w / 2, h / 2 + 6); }); add(new THREE.PlaneGeometry(3.4, 1.7).rotateX(Math.PI / 2), phys({ map: ctex(inl), side: THREE.DoubleSide, roughness: 0.3, clearcoat: 1 }), 0, -0.065, 0.95, lid, { cast: false }); }
export const drum = new THREE.Group(); drum.position.set(0, 0.62, -0.15); mbox.add(drum); { const d = add(cyl(0.34, 0.34, 2.6, 48), C.brass, 0, 0, 0, drum); d.rotation.z = Math.PI / 2; for (const sx of [-1, 1]) { const c = add(cyl(0.38, 0.38, 0.06, 48), std({ color: '#c9963e', metalness: 1, roughness: 0.3 }), sx * 1.32, 0, 0, drum); c.rotation.z = Math.PI / 2; }
  const pins = new Batch(); const PR = P.rng(4); for (let i = 0; i < 90; i++) { const tooth = Math.floor(PR() * 14), a = PR() * Math.PI * 2; const x = -1.17 + tooth * 0.18; pins.add(cyl(0.018, 0.018, 0.08, 8), x, Math.cos(a) * 0.37, Math.sin(a) * 0.37, a, 0, 0); } pins.build(std({ color: '#f0f0f4', metalness: 1, roughness: 0.2 }), drum, { cast: false }); }
add(cyl(0.05, 0.05, 2.9, 12), C.steel, 0, 0.62, -0.15, mbox).rotation.z = Math.PI / 2;
export const comb = []; { add(box(2.8, 0.14, 0.3), C.steel, 0, 0.5, 0.62, mbox); const tm = std({ color: '#e8ecf0', metalness: 1, roughness: 0.15 }); for (let i = 0; i < 14; i++) { const t = new THREE.Group(); t.position.set(-1.17 + i * 0.18, 0.56, 0.5); mbox.add(t); const L = 0.6 - i * 0.022; add(box(0.12, 0.025, L), tm, 0, 0, -L / 2, t); comb.push(t); } }
export const crank = new THREE.Group(); crank.position.set(1.85, 0.62, -0.15); mbox.add(crank); add(box(0.06, 0.7, 0.06), C.brass, 0.05, 0.3, 0, crank); add(cyl(0.07, 0.07, 0.3, 14), C.woodDk, 0.18, 0.62, 0, crank).rotation.z = Math.PI / 2;
export const mini = new THREE.Group(); mini.position.set(0, 1.13, 2.2); stage.add(mini); { const mt = cv(1024, 128, (g, w, h) => { g.drawImage(TX.asphalt.image, 0, 0, 128, 256, 0, 0, w, h); g.fillStyle = '#0c0c0e'; let x = 30; [14, 14, 10, 10, 7, 7, 10, 14, 20, 20, 14, 10, 7, 10, 14, 20].forEach((d) => { for (let k = 0; k < 4; k++) { g.fillRect(x, 10, 5, h - 20); x += d; } x += 14; }); g.fillStyle = '#f5c02e'; g.fillRect(0, 0, w, 6); g.fillRect(0, h - 6, w, 6); });
  add(box(6.4, 0.08, 0.8), std({ map: ctex(mt), roughness: 0.85 }), 0, 0, 0, mini, { cast: true }); }
export const toyCar = makeCar({ col: '#86c0e0', L: 4.0, W: 1.76 }); toyCar.scale.setScalar(0.16);
{ const pl = new THREE.PointLight('#ffe0b0', 4, 16, 1.4); pl.position.set(0, 5, 3); stage.add(pl); lamps.push(pl); const sl = new THREE.SpotLight('#fff0d8', 0, 20, 0.5, 0.6, 1); sl.position.set(1, 9, 4); sl.target.position.set(0, 1, 0); stage.add(sl); stage.add(sl.target); lamps.push(sl); }
export const boxSpot = add(new THREE.ConeGeometry(4.5, 10, 32, 1, true), new THREE.MeshBasicMaterial({ color: '#fff0c0', transparent: true, opacity: 0.05, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), 0, 6, 0, stage, { cast: false }); boxSpot.userData.ndSkip = true;

// =====================================================================================
// 3D FX pools (unchanged look: notes are drawn like the characters)
// =====================================================================================
const pool = (n, make) => { const arr = []; for (let i = 0; i < n; i++) { const m = make(i); m.visible = false; scene.add(m); arr.push(m); } return arr; };
const faceCam = (m) => { m.onBeforeRender = (r, s, cam) => { const rz = m.userData.rz || 0; m.quaternion.copy(cam.quaternion); m.rotateZ(rz); m.updateMatrixWorld(); }; };
const noteTex = (col, kind) => ctex(cv(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.lineJoin = 'round'; g.lineCap = 'round';
  const draw = (fill) => { g.beginPath(); if (kind === 0) { g.ellipse(90, 190, 48, 36, -0.4, 0, 7); g.moveTo(132, 180); g.lineTo(132, 40); g.quadraticCurveTo(170, 70, 200, 110); } else { g.ellipse(70, 200, 40, 30, -0.4, 0, 7); g.ellipse(180, 175, 40, 30, -0.4, 0, 7); g.moveTo(106, 190); g.lineTo(106, 50); g.lineTo(216, 26); g.lineTo(216, 165); } if (fill) { g.fillStyle = col; g.fill(); g.fillRect(124, 40, 16, 140); } };
  g.strokeStyle = '#241726'; g.lineWidth = 26; draw(false); g.stroke(); g.fillStyle = col; g.strokeStyle = col; g.lineWidth = 12; draw(true); g.stroke(); g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.ellipse(76, 180, 14, 8, -0.4, 0, 7); g.fill(); }));
const noteCols = ['#ff5a8a', '#4ac0ff', '#ffd23a', '#5ae07a', '#b07aff', '#ff9a3a'];
const noteMats = []; noteCols.forEach((c) => { noteMats.push(new THREE.MeshBasicMaterial({ map: noteTex(c, 0), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, fog: false, toneMapped: false })); noteMats.push(new THREE.MeshBasicMaterial({ map: noteTex(c, 1), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, fog: false, toneMapped: false })); });
const badTex = ctex(cv(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); const pts = [[40, 30], [150, 20], [110, 100], [200, 90], [70, 236], [110, 140], [30, 150]]; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.strokeStyle = '#241726'; g.lineWidth = 22; g.stroke(); g.fillStyle = '#ff3a2a'; g.fill(); g.fillStyle = '#ffd23a'; g.beginPath(); g.arc(120, 70, 10, 0, 7); g.fill(); }));
const badMat = new THREE.MeshBasicMaterial({ map: badTex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, fog: false, toneMapped: false });
const planeNote = new THREE.PlaneGeometry(0.7, 0.7);
export const FXP = {
  note: pool(90, (i) => { const m = new THREE.Mesh(planeNote, noteMats[i % noteMats.length]); m.userData.ndSkip = true; m.castShadow = false; faceCam(m); return m; }),
  bad: pool(50, () => { const m = new THREE.Mesh(planeNote, badMat); m.userData.ndSkip = true; faceCam(m); return m; }),
  spark: pool(30, () => { const g = new THREE.Group(); const m1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.1), new THREE.MeshBasicMaterial({ color: '#fff3a0', toneMapped: false })); m1.scale.set(0.35, 1.4, 0.35); const m2 = m1.clone(); m2.scale.set(1.4, 0.35, 0.35); g.add(m1, m2); return g; }),
  puff: pool(40, () => new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 2), std({ color: '#e8e2d8', roughness: 1, transparent: true, opacity: 0.85 }))),
  dust: pool(30, () => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 2), new THREE.MeshStandardMaterial({ color: '#c8bca8', transparent: true, opacity: 0.45, depthWrite: false, roughness: 1 })); m.userData.ndSkip = true; return m; }),
  chip: pool(40, () => new THREE.Mesh(new THREE.TetrahedronGeometry(0.04), std({ color: '#3a3a42', roughness: 0.9 }))),
  ring: pool(12, () => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.035, 8, 40), new THREE.MeshBasicMaterial({ color: '#7ae8ff', transparent: true, opacity: 0.7, depthWrite: false, toneMapped: false })); m.userData.ndSkip = true; return m; }),
  conf: pool(70, (i) => new THREE.Mesh(box(0.08, 0.005, 0.04), std({ color: ['#e84a3a', '#f2c230', '#3a8ae0', '#3ab86a', '#b04ad0'][i % 5], roughness: 0.5, side: THREE.DoubleSide }))),
};

// =====================================================================================
// per-frame state
// =====================================================================================
const placeCar = (car, st) => { if (!st) { car.visible = false; return; } car.visible = true; const a = roadAt(st.s, st.lane ?? 1.75, 0); car.position.set(a.p[0], (st.y || 0), a.p[2]); car.rotation.set(st.rx || 0, a.yaw + (st.yaw || 0), st.rz || 0);
  if (st.pos) { car.position.set(...st.pos); car.rotation.set(st.rx || 0, st.ryaw ?? 0, st.rz || 0); }
  car.userData.wheels.forEach((w) => { w.visible = !st.noWheels; w.rotation.z = -(st.s || 0) / 0.36; }); car.userData.beam.visible = !!st.beam; if (car.userData.spot) car.userData.spot.intensity = st.beam ? 60 : 0;
  if (car.userData.lightbar) { const on = st.lights ? (Math.floor(st.f / 4) % 2) : -1; car.userData.lightbar[0].material.emissiveIntensity = on === 1 ? 4 : 0.3; car.userData.lightbar[1].material.emissiveIntensity = on === 0 ? 4 : 0.3; }
  car.traverse((o) => { if (o.userData.flag) o.rotation.y = Math.sin(st.f * 0.9 + o.position.z) * 0.35; }); };
export const applyWorld = (S, f) => {
  const t = f / 30;
  for (const k in cars) placeCar(cars[k], S.cars && S.cars[k] ? { f, ...S.cars[k] } : null);
  bricks.visible = !!S.bricks || !!(S.cars && S.cars.police && S.cars.police.noWheels); if (bricks.visible) { const p = cars.police; bricks.position.copy(p.position); bricks.position.y = 0; bricks.rotation.y = p.rotation.y; }
  bumps.visible = !!S.bumps; warnSign.visible = S.warn !== 0; warnSign2.visible = S.warn !== 0; { const k = S.warnPop ?? 1; warnSign.scale.set(1, Math.max(0.01, k), 1); warnSign.userData.face.rotation.y = S.warnSpin || 0; }
  limitSign.visible = !!S.limit; melodySign.visible = !!S.melodySign; cones.visible = !!S.cones; tape.visible = !!S.tape;
  grooveMesh.visible = (S.grooves ?? 0) > 0; grooveU.prog.value = S.grooves ?? 0; grooveU.glowS.value = S.glowS ?? -99; grooveU.glowK.value = S.glowK ?? 0; grooveU.bad.value = S.bad ?? 0; grooveU.t.value = t; grooveU.night.value = NIGHT; notePaint.visible = (S.grooves ?? 0) >= 1;
  if (S.crash !== undefined) { const k = S.crash + '|' + (S.crashFlash ? 1 : 0); if (k !== applyWorld.ck) { drawCrash(S.crash, S.crashFlash); applyWorld.ck = k; } } crashBulbs.forEach((b, i) => (b.visible = (i + Math.floor(t * 6)) % 3 !== 0));
  saw.visible = !!S.saw; if (S.saw) { const a = roadAt(S.saw.s, S.saw.lane); saw.position.set(...a.p); saw.rotation.y = a.yaw + Math.PI / 2; saw.userData.blade.rotation.y = t * 40; }
  workLamps.forEach((l) => { l.visible = !!S.work; l.userData.pl.intensity = S.work ? 120 : 0; });
  const lit = NIGHT ? (S.lit ?? 0.6) : 0; townWindows.forEach((w, i) => { if (w) w.material = lit > (i === 0 ? 0.15 : 0.55) ? townGlassNight : townGlassDay; }); streetLamps.forEach((b) => (b.material = NIGHT ? C.winNight : C.winDay));
  if (hall.userData.flag) { const p = hall.userData.flag.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 0.7; p.setZ(i, Math.sin(x * 4 - t * 5) * 0.06 * x); } p.needsUpdate = true; } hallDoor.rotation.y = -(S.door ?? 0) * 1.4;
  const da = S.drumA ?? t * 0.8; drum.rotation.x = -da; crank.rotation.x = -da;
  comb.forEach((c, i) => { const ph = Math.sin(da * 7 + i * 1.9); c.rotation.x = ph > 0.92 ? -0.12 * (S.drumFast ? 2 : 1) : 0; });
  toyCar.visible = !!S.toy; if (S.toy) { toyCar.position.set(BOXS.x + S.toy.x, 1.17 + (S.toy.y || 0), 2.2); toyCar.rotation.set(0, 0, S.toy.rz || 0); toyCar.userData.wheels.forEach((w) => (w.rotation.z = -S.toy.x * 10)); }
  lid.rotation.x = -1.95 + (S.lidBounce || 0);
};
