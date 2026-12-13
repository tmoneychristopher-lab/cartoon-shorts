// World for "The Pharaoh's Cat Guards" — detailed PBR Egypt. Characters are cards drawn by main.js.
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
// EGYPT: Nile bank with granaries (origin), granary interior (x=200), palace hall (x=300)
// =====================================================================================
// ---------- textures ----------
const SANDC = [214, 184, 132];
TX.sand = ctex(noiseCanvas(512, 512, 40, 5, (n, x, y) => { const r = hash2(x, y); const v = 0.82 + n * 0.3 + (r > 0.93 ? 0.06 : r < 0.05 ? -0.06 : 0); return SANDC.map((c) => c * v); }), 1, 1);
TX.sandN = ctex(normalFrom(noiseCanvas(256, 256, 6, 3, (n, x, y) => [Math.min(255, n * 255 + Math.sin(x * 0.15 + n * 8) * 40), 0, 0]), 3), 1, 1, false);
const brickC = (base, wash) => cv(512, 512, (g, w) => { g.fillStyle = wash; g.fillRect(0, 0, w, w); for (let r = 0; r < 16; r++) for (let c = 0; c < 9; c++) { const x = c * 64 - (r % 2) * 32, y = r * 32; const t = 0.85 + hash2(r, c) * 0.25; g.fillStyle = `rgb(${base[0] * t},${base[1] * t},${base[2] * t})`; g.fillRect(x + 3, y + 3, 58, 26); }
  const img = g.getImageData(0, 0, w, w), d = img.data; for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, n = 0.86 + fbm(x / 30, y / 30, 4) * 0.28, pl = fbm(x / 90 + 5, y / 90, 3); const k = pl > 0.55 ? (pl - 0.55) * 2.2 : 0; for (let j = 0; j < 3; j++) d[i + j] = (d[i + j] * (1 - k) + [226, 206, 168][j] * k) * n; } g.putImageData(img, 0, 0); });
TX.mud = ctex(brickC([168, 122, 82], '#9a7652'), 1, 1); TX.mudN = ctex(normalFrom(cv(256, 256, (g, w) => { g.fillStyle = '#333'; g.fillRect(0, 0, w, w); g.fillStyle = '#cfcfcf'; for (let r = 0; r < 16; r++) for (let c = 0; c < 9; c++) g.fillRect(c * 32 - (r % 2) * 16 + 2, r * 16 + 2, 28, 12); }), 2.5), 1, 1, false);
TX.plaster = ctex(noiseCanvas(512, 512, 50, 5, (n, x, y) => { const v = 0.84 + n * 0.24; return [222 * v, 200 * v, 160 * v]; }), 1, 1);
TX.plasterN = ctex(normalFrom(noiseCanvas(256, 256, 12, 4, (n) => [n * 255, 0, 0]), 2.5), 1, 1, false);
TX.lime = ctex(cv(512, 512, (g, w) => { const base = noiseCanvas(256, 256, 30, 4, (n) => { const v = 0.86 + n * 0.2; return [236 * v, 224 * v, 196 * v]; }); g.drawImage(base, 0, 0, w, w); g.strokeStyle = 'rgba(120,100,70,0.5)'; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(0, i * 128); g.lineTo(w, i * 128); g.stroke(); for (let k = 0; k < 4; k++) { const x = (k * 128 + (i % 2) * 64); g.beginPath(); g.moveTo(x, i * 128); g.lineTo(x, i * 128 + 128); g.stroke(); } } }), 1, 1);
TX.limeN = ctex(normalFrom(cv(256, 256, (g, w) => { g.fillStyle = '#bbb'; g.fillRect(0, 0, w, w); g.fillStyle = '#222'; for (let i = 0; i <= 4; i++) { g.fillRect(0, i * 64, w, 3); for (let k = 0; k < 4; k++) g.fillRect(k * 64 + (i % 2) * 32, i * 64, 3, 64); } }), 2), 1, 1, false);
TX.crack = ctex(cv(512, 512, (g, w) => { const N = 9, P2 = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) P2.push([(i + 0.15 + hash2(i, j) * 0.7) / N * w, (j + 0.15 + hash2(j + 7, i + 3) * 0.7) / N * w]); const img = g.createImageData(w, w), d = img.data;
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { let a = 1e9, b = 1e9; for (const [px, py] of P2) for (const ox of [-w, 0, w]) for (const oy of [-w, 0, w]) { const dd = Math.hypot(x - px - ox, y - py - oy); if (dd < a) { b = a; a = dd; } else if (dd < b) b = dd; } const e = b - a; const n = 0.85 + fbm(x / 20, y / 20, 3) * 0.3; const k = e < 3 ? 0.25 : e < 7 ? 0.6 : 1; const i = (y * w + x) * 4; d[i] = 176 * n * k; d[i + 1] = 136 * n * k; d[i + 2] = 92 * n * k; d[i + 3] = 255; } g.putImageData(img, 0, 0); }), 6, 6);
TX.crackN = ctex(normalFrom(cv(256, 256, (g, w) => { g.drawImage(TX.crack.image, 0, 0, w, w); }), 3), 6, 6, false);
TX.frieze = ctex(cv(1024, 256, (g, w, h) => { g.fillStyle = '#e8d8b0'; g.fillRect(0, 0, w, h); g.fillStyle = '#2f6fb0'; g.fillRect(0, 0, w, 18); g.fillRect(0, h - 18, w, 18); g.fillStyle = '#c0392b'; g.fillRect(0, 18, w, 8); g.fillRect(0, h - 26, w, 8);
  for (let i = 0; i < 8; i++) { const x = i * 128 + 64; g.save(); g.translate(x, 140); g.fillStyle = ['#1f3f8a', '#b0522a', '#2a8a6a', '#e5b84a'][i % 4]; if (i % 2 === 0) { // seated cat glyph
      g.beginPath(); g.ellipse(0, 20, 26, 46, 0, 0, 7); g.fill(); g.beginPath(); g.arc(0, -36, 20, 0, 7); g.fill(); g.beginPath(); g.moveTo(-16, -48); g.lineTo(-12, -72); g.lineTo(-2, -52); g.moveTo(16, -48); g.lineTo(12, -72); g.lineTo(2, -52); g.fill(); g.lineWidth = 7; g.strokeStyle = g.fillStyle; g.beginPath(); g.moveTo(22, 56); g.quadraticCurveTo(50, 60, 44, 20); g.stroke(); }
    else { g.beginPath(); g.ellipse(0, -30, 18, 22, 0, 0, 7); g.fill(); g.fillRect(-6, -10, 12, 60); g.fillRect(-30, 0, 60, 10); g.beginPath(); g.moveTo(-30, 50); g.lineTo(30, 50); g.lineTo(20, 70); g.lineTo(-20, 70); g.fill(); }
    g.restore(); g.fillStyle = 'rgba(40,30,20,0.6)'; for (let k = 0; k < 3; k++) g.fillRect(i * 128 + 18, 40 + k * 22, 10, 14); }
  const img = g.getImageData(0, 0, w, h), d = img.data; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, n = 0.86 + fbm(x / 25, y / 25, 3) * 0.24; for (let j = 0; j < 3; j++) d[i + j] *= n; } g.putImageData(img, 0, 0); }), 1, 1);
TX.ceil = ctex(cv(256, 256, (g, w) => { g.fillStyle = '#1b2f6a'; g.fillRect(0, 0, w, w); g.fillStyle = '#e5c158'; for (let i = 0; i < 16; i++) { const x = (i % 4) * 64 + 32, y = Math.floor(i / 4) * 64 + 32; g.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 - Math.PI / 2, r = k % 2 ? 6 : 16; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.fill(); } }), 4, 4);
TX.leaf = ctex(cv(512, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#5a6a2a'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke(); for (let i = 0; i < 46; i++) { const x = 10 + i * 10.6, L = (1 - Math.abs(i / 46 - 0.35) * 1.1) * 56; for (const s of [-1, 1]) { g.fillStyle = `rgb(${70 + hash2(i, s) * 30},${110 + hash2(s, i) * 40},${40})`; g.beginPath(); g.moveTo(x, h / 2); g.quadraticCurveTo(x + 10, h / 2 + s * L * 0.6, x + 22, h / 2 + s * L); g.lineTo(x + 26, h / 2 + s * L * 0.9); g.quadraticCurveTo(x + 14, h / 2 + s * L * 0.4, x + 6, h / 2); g.fill(); } } }), 1, 1);
const waterN = ctex(normalFrom(noiseCanvas(256, 256, 18, 4, (n) => [n * 255, 0, 0]), 2.2), 12, 12, false);
const M = {
  sand: std({ map: TX.sand, normalMap: TX.sandN, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.96 }),
  mud: std({ map: TX.mud, normalMap: TX.mudN, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.95 }),
  plaster: std({ map: TX.plaster, normalMap: TX.plasterN, roughness: 0.92 }), lime: std({ map: TX.lime, normalMap: TX.limeN, roughness: 0.55 }),
  limePol: phys({ map: TX.lime, normalMap: TX.limeN, normalScale: new THREE.Vector2(0.4, 0.4), roughness: 0.22, clearcoat: 0.5, clearcoatRoughness: 0.2 }),
  crack: std({ map: TX.crack, normalMap: TX.crackN, normalScale: new THREE.Vector2(1.2, 1.2), roughness: 0.95 }),
  frieze: std({ map: TX.frieze, roughness: 0.8 }), ceil: std({ map: TX.ceil, roughness: 0.8 }),
  wood: std({ map: TX.planks, normalMap: TX.planksN, roughness: 0.8, color: '#b08860' }), woodDk: std({ color: '#5a3a20', roughness: 0.75, map: TX.bark }),
  grain: std({ color: '#e2b860', roughness: 0.9, map: ctex(noiseCanvas(256, 256, 2, 2, (n, x, y) => { const v = 0.75 + n * 0.4 + (hash2(x, y) > 0.8 ? 0.12 : 0); return [226 * v, 182 * v, 96 * v]; }), 3, 3), normalMap: ctex(normalFrom(noiseCanvas(256, 256, 1.2, 2, (n) => [n * 255, 0, 0]), 3), 3, 3, false) }),
  clay: std({ color: '#b8643a', roughness: 0.8 }), basket: std({ color: '#c8a060', roughness: 0.9, map: TX.bark }), cloth: std({ color: '#d8c49a', roughness: 0.95 }),
  gold: std({ color: '#e2b445', metalness: 1, roughness: 0.28 }), blackStone: phys({ color: '#111014', roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 }),
  paintB: std({ color: '#2f6fb0', roughness: 0.6 }), paintR: std({ color: '#b03a2a', roughness: 0.6 }), trunk: std({ map: ctex(cv(64, 256, (g, w, h) => { for (let y = 0; y < h; y++) { const k = (y % 16) / 16; const v = 0.6 + (k < 0.25 ? -0.2 : 0.1 * Math.sin(k * 6)) + hash2(1, y) * 0.1; g.fillStyle = `rgb(${130 * v},${100 * v},${66 * v})`; g.fillRect(0, y, w, 1); } }), 1, 6), roughness: 0.95 }),
  leaf: std({ map: TX.leaf, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.75 }), reed: std({ color: '#7a9a3a', roughness: 0.8 }),
  fire: new THREE.MeshBasicMaterial({ color: '#ffb040', toneMapped: false }), glowDoor: new THREE.MeshBasicMaterial({ color: '#fff2d0', toneMapped: false }),
};
for (const k of ['sand', 'mud', 'plaster', 'lime']) { M[k].map = M[k].map.clone(); M[k].normalMap = M[k].normalMap.clone(); }
const setRep = (m, rx, ry) => { m.map.repeat.set(rx, ry); if (m.normalMap) m.normalMap.repeat.set(rx, ry); return m; };
const matR = (m, rx, ry) => { const c = m.clone(); c.map = m.map.clone(); c.map.repeat.set(rx, ry); c.map.needsUpdate = true; if (m.normalMap) { c.normalMap = m.normalMap.clone(); c.normalMap.repeat.set(rx, ry); c.normalMap.needsUpdate = true; } return c; };

// ---------- builders ----------
const lathe = (pts, n = 40) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
const silo = (parent, x, z, r = 2.1, h = 4.2, mat) => { const pts = []; for (let i = 0; i <= 8; i++) pts.push([r * (1 - i * 0.008), i / 8 * h]); for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI / 2; pts.push([r * 0.94 * Math.cos(a) + 0.001, h + r * 1.15 * Math.sin(a)]); } const m = add(lathe(pts, 48), mat || matR(M.mud, 3, 2), x, 0, z, parent); const top = add(cyl(0.45, 0.5, 0.35, 20), M.plaster, x, h + r * 1.15 - 0.05, z, parent); add(cyl(0.38, 0.38, 0.06, 20), M.woodDk, x, h + r * 1.15 + 0.14, z, parent);
  const d = add(box(0.8, 0.9, 0.12), M.woodDk, x, 0.75, z + r - 0.02, parent); d.rotation.y = 0; return m; };
const ladder = (parent, x, y, z, h, ry = 0, rx = 0.2) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(-rx, ry, 0); parent.add(g); for (const s of [-0.25, 0.25]) add(box(0.07, h, 0.07), M.woodDk, s, h / 2, 0, g); for (let i = 0.3; i < h; i += 0.35) add(box(0.5, 0.05, 0.05), M.woodDk, 0, i, 0, g); return g; };
const sackG = (() => { const g = new THREE.SphereGeometry(0.32, 16, 12); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setY(i, y * (y > 0 ? 1.5 : 0.9)); p.setX(i, p.getX(i) * (1 + (y < 0 ? 0.2 : -0.15 * y / 0.32))); p.setZ(i, p.getZ(i) * (1 + (y < 0 ? 0.2 : -0.15 * y / 0.32))); } g.computeVertexNormals(); g.translate(0, 0.29, 0); return g; })();
const jarG = lathe([[0.001, 0], [0.16, 0.02], [0.3, 0.25], [0.32, 0.45], [0.22, 0.7], [0.12, 0.78], [0.15, 0.84], [0.001, 0.84]], 24);
const basketG = lathe([[0.001, 0], [0.32, 0.02], [0.4, 0.3], [0.42, 0.34], [0.38, 0.34], [0.36, 0.08], [0.001, 0.08]], 24);
const props = (parent, list) => list.forEach(([k, x, z, s = 1, ry = 0]) => { const m = add(k === 'sack' ? sackG : k === 'jar' ? jarG : basketG, k === 'sack' ? M.cloth : k === 'jar' ? M.clay : M.basket, x, 0, z, parent); m.scale.setScalar(s); m.rotation.y = ry; });
const palm = (x, z, h = 8, lean = 0.15, seed = 1, parent = scene) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = seed * 2.1; parent.add(g); const segs = 10; let p = new THREE.Vector3(0, 0, 0); const pts = [];
  for (let i = 0; i <= segs; i++) { const t = i / segs; pts.push(new THREE.Vector3(Math.sin(t * 1.6) * lean * h, t * h, 0)); }
  const curve = new THREE.CatmullRomCurve3(pts); const tube = new THREE.TubeGeometry(curve, 24, 0.2, 10, false); const pa = tube.attributes.position; for (let i = 0; i < pa.count; i++) { const y = pa.getY(i) / h; const k = 1.25 - y * 0.35; const c = curve.getPoint(Math.min(1, Math.max(0, y))); pa.setX(i, c.x + (pa.getX(i) - c.x) * k); pa.setZ(i, c.z + (pa.getZ(i) - c.z) * k); } tube.computeVertexNormals(); add(tube, M.trunk, 0, 0, 0, g);
  const top = curve.getPoint(1); add(new THREE.SphereGeometry(0.32, 12, 8), M.trunk, top.x, top.y, top.z, g);
  for (let i = 0; i < 11; i++) { const L = 3.2 + hash2(seed, i) * 1.2; const fg = new THREE.PlaneGeometry(L, 0.95, 12, 1); fg.translate(L / 2, 0, 0); const fp = fg.attributes.position; for (let k = 0; k < fp.count; k++) { const u = fp.getX(k) / L; fp.setY(k, -u * u * 1.6 + fp.getY(k) * 0.2 * (1 - u)); fp.setZ(k, fp.getY(k) * 0 + (fp.getZ(k))); } fg.computeVertexNormals();
    const f = add(fg, M.leaf, top.x, top.y, top.z, g, { cast: true }); f.rotation.set(Math.PI / 2 * 0 + 0.2 * Math.sin(i), i / 11 * Math.PI * 2, 0.35 + hash2(i, seed) * 0.35); f.rotation.order = 'YZX'; f.userData.base = f.rotation.z; fronds.push(f); }
  return g; };
const fronds = [];
const house = (x, z, w, d, h, parent = scene, ry = 0) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; parent.add(g); const m = matR(M.mud, w / 2.5, h / 2.5); add(tbox(w, h, d, 2.5), m, 0, h / 2, 0, g);
  add(box(w + 0.2, 0.2, d + 0.2), M.plaster, 0, h + 0.1, 0, g); for (let i = -1; i <= 1; i += 2) add(box(0.5, 0.5, 0.1), M.woodDk, i * w * 0.25, h * 0.65, d / 2 + 0.01, g); add(box(0.9, 1.7, 0.1), M.woodDk, 0, 0.85, d / 2 + 0.01, g);
  const aw = add(box(w * 0.7, 0.05, 1.2), M.cloth, 0, h * 0.82, d / 2 + 0.6, g); aw.rotation.x = 0.18; for (const s of [-1, 1]) add(cyl(0.04, 0.04, h * 0.8, 6), M.woodDk, s * w * 0.33, h * 0.4, d / 2 + 1.15, g); return g; };

// =====================================================================================
// THE NILE BANK (origin). River along x at z<-8.
// =====================================================================================
export const BANK = { river: -16 };
const ground = new THREE.PlaneGeometry(600, 400, 300, 200); ground.rotateX(-Math.PI / 2); { const p = ground.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); let y = 0; if (z < -7) y = -(Math.min(1, (-7 - z) / 4) ** 1.5) * 1.6; if (z > 30) y += (fbm(x / 40, z / 40, 3) - 0.4) * Math.min(1, (z - 30) / 60) * 14; if (z < -26) y = -1.6 + Math.min(1, (-26 - z) / 6) * 1.7; y += (fbm(x / 6, z / 6, 2) - 0.5) * 0.08; p.setY(i, y); } ground.computeVertexNormals(); }
const groundM = matR(M.sand, 60, 40); const gnd = add(ground, groundM, 0, 0, 50, scene, { cast: false }); gnd.position.z = 0;
const bed = add(new THREE.PlaneGeometry(600, 26, 1, 1).rotateX(-Math.PI / 2), matR(M.crack, 60, 3), 0, -1.55, -18, scene, { cast: false });
const RIVER_SEG = [160, 60];
const riverGeo = new THREE.PlaneGeometry(240, 30, ...RIVER_SEG); riverGeo.rotateX(-Math.PI / 2);
const river = add(riverGeo, phys({ color: '#17383c', roughness: 0.14, metalness: 0.0, normalMap: waterN, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 0.55, clearcoat: 0.3 }), 0, -0.35, -18, scene, { cast: false });
const farRiver = add(new THREE.PlaneGeometry(2000, 30).rotateX(-Math.PI / 2), river.material, 0, -0.36, -18, scene, { cast: false });
const riverBase = riverGeo.attributes.position.array.slice();
export const waveH = (x, z, t) => 0.04 * Math.sin(x * 0.4 + t * 1.3) + 0.03 * Math.sin(x * 0.17 - z * 0.5 + t * 0.9) + 0.015 * Math.sin(x * 1.1 + z * 0.7 + t * 2.3);
const far = new THREE.Group(); scene.add(far);
// far bank + dunes + pyramids (north and across the river)
{ const fb = new THREE.PlaneGeometry(800, 120, 160, 30); fb.rotateX(-Math.PI / 2); const p = fb.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, Math.max(0, (-z - 30)) * 0.12 * fbm(x / 30, z / 30, 3) * 2 + (z > 50 ? -3 : 0)); } fb.computeVertexNormals(); add(fb, matR(M.sand, 80, 12), 0, -0.2, -90, far, { cast: false });
  const pyr = (x, z, s) => { const g = new THREE.ConeGeometry(s, s * 1.25, 4, 1); g.rotateY(Math.PI / 4); const m = add(g, matR(M.lime, 6, 6), x, s * 0.62 - 0.5, z, far, { cast: false }); return m; };
  pyr(-60, -170, 34); pyr(-5, -200, 44); pyr(40, -175, 22); pyr(-110, -160, 14);
  for (let i = 0; i < 30; i++) palm(-150 + i * 11 + hash2(i, 2) * 6, -38 - hash2(i, 5) * 8, 7 + hash2(i, 1) * 3, 0.1 + hash2(i, 3) * 0.15, i + 50, far); }
// reeds along both banks
{ const b = new Batch(); const umb = new Batch(); for (let i = 0; i < 1600; i++) { const x = -120 + hash2(i, 31) * 240, z = -9.3 - hash2(i, 32) * 2.6; const h = 1.4 + hash2(i, 33) * 1.6; const yb = -0.6 - (z + 9.5) * 0.3; const lx = (hash2(i, 34) - 0.5) * 0.25, lz = (hash2(i, 35) - 0.5) * 0.25; b.add(cyl(0.012, 0.025, h, 5), x, yb + h / 2, z, lx, 0, lz, 1, 1, 1, hash2(i, 36) > 0.5 ? '#5a7a2a' : '#6f8f34'); if (i % 2 === 0) for (let k = 0; k < 7; k++) { const a = k / 7 * 6.28; umb.add(new THREE.ConeGeometry(0.008, 0.32, 3), x + lz * h * 0 + Math.cos(a) * 0.1, yb + h + 0.08, z + Math.sin(a) * 0.1, Math.sin(a) * 1.0, 0, -Math.cos(a) * 1.0, 1, 1, 1, '#7a9a3a'); } } umb.build(std({ roughness: 0.8 }), scene, { cast: false }); for (let i = 0; i < 0; i++) { const x = -120 + hash2(i, 1) * 240, z = -9.5 - hash2(i, 2) * 3.2; const h = 1.2 + hash2(i, 3) * 1.4; b.add(cyl(0.015, 0.03, h, 4), x, h / 2 - 0.6 - (z + 9.5) * 0.3, z, (hash2(i, 4) - 0.5) * 0.3, 0, (hash2(i, 5) - 0.5) * 0.3, 1, 1, 1, '#7a9a3a'); if (i % 3 === 0) b.add(new THREE.ConeGeometry(0.16, 0.3, 7, 1, true), x, h - 0.48 - (z + 9.5) * 0.3, z, Math.PI, 0, 0, 1, 1, 1, '#6a8a2a'); } b.build(std({ roughness: 0.8 })); }
export const reeds = null;
// GRANARY COMPLEXES: Kafi's at x=0, priest's at x=34, more along the bank
export const STORE = [{ x: 0, z: 0 }, { x: 34, z: 0 }];
export const doors = [];
const granary = (x, z, withYard = true) => { const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  // storehouse front block with big wooden double doors (faces +z)
  const sm = matR(M.mud, 3.4, 2.2); add(tbox(8.5, 5.2, 4.5, 2.5), sm, 0, 2.6, 0, g); add(box(8.9, 0.3, 4.9), M.plaster, 0, 5.3, 0, g);
  for (let i = -3; i <= 3; i++) add(cyl(0.12, 0.12, 0.6, 8), M.woodDk, i * 1.3, 4.6, 2.35, g).rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) add(box(0.3, 4.1, 0.34), M.plaster, s * 1.65, 2.05, 2.2, g); add(box(3.6, 0.4, 0.34), M.plaster, 0, 3.9, 2.2, g); // door frame
  const dl = new THREE.Group(), dr = new THREE.Group(); dl.position.set(-1.5, 0.05, 2.36); dr.position.set(1.5, 0.05, 2.36); g.add(dl, dr);
  for (const [grp, s] of [[dl, 1], [dr, -1]]) { add(box(1.5, 3.7, 0.12), M.wood, s * 0.75, 1.85, 0, grp); for (const yy of [0.6, 1.85, 3.1]) add(box(1.4, 0.16, 0.06), M.woodDk, s * 0.75, yy, 0.08, grp); add(new THREE.TorusGeometry(0.1, 0.025, 6, 16), M.gold, s * 1.3, 1.9, 0.12, grp); }
  const inside = add(new THREE.PlaneGeometry(3, 3.7), new THREE.MeshBasicMaterial({ color: '#1a120b' }), 0, 1.9, 2.29, g, { cast: false }); inside.receiveShadow = false;
  doors.push({ dl, dr, inside, grp: g });
  // silos behind
  for (const [sx, sz, r, h] of [[-3.1, -4.2, 2.0, 4.3], [0.4, -5.2, 2.3, 4.9], [3.6, -4.0, 1.9, 4.0]]) silo(g, sx, sz, r, h);
  ladder(g, 0.4, 0, -2.7, 6.6, 0, 0.12);
  if (withYard) { const ym = matR(M.mud, 3, 0.6); for (const s of [-1, 1]) add(tbox(0.5, 1.4, 9, 2.5), ym, s * 7.5, 0.7, -2.5, g); add(tbox(15.5, 1.4, 0.5, 2.5), ym, 0, 0.7, -7, g); }
  props(g, [['sack', 3.4, 3.2, 1, 0.3], ['sack', 3.9, 3.0, 0.9, 1], ['sack', 3.6, 3.7, 0.85, 2], ['jar', -3.6, 3.0], ['jar', -4.1, 3.4, 0.8], ['basket', -3.0, 3.6]]);
  return g; };
granary(0, 0); granary(34, 0);
for (let i = 0; i < 5; i++) { const g = granary(70 + i * 30, -1 + hash2(i, 9) * 2, false); g.rotation.y = (hash2(i, 3) - 0.5) * 0.2; }
for (let i = 0; i < 4; i++) granary(-36 - i * 32, -1, false);
// houses + palms + street
const H_ = [[-12, 9, 5, 4, 3.2, 0.1], [-19, 12, 6, 5, 3.6, -0.2], [12, 10, 5, 4.5, 3.0, 0.15], [20, 13, 6, 4, 3.8, -0.1], [-6, 17, 4.5, 4, 3.2, 0], [7, 19, 5, 4, 3.4, 0.2], [44, 11, 5, 4, 3, -0.1], [28, 16, 6, 5, 3.6, 0.2], [-28, 16, 5, 4, 3.2, 0.1], [52, 16, 5, 4, 3, 0]];
for (const [x, z, w, d, h, ry] of H_) house(x, z, w, d, h, scene, Math.PI + ry);
for (const [x, z, h, l, s] of [[-8.5, 3, 8.5, 0.18, 1], [9.5, 4, 9, 0.12, 2], [-15, -5, 7.5, 0.2, 3], [16, -6, 8, 0.15, 4], [26, 4, 8.5, 0.2, 5], [42, 4.5, 7.6, 0.14, 6], [-24, 5, 9, 0.16, 7], [55, -5, 8, 0.2, 8], [-40, 6, 8, 0.15, 9], [64, 6, 9, 0.12, 10], [3, 26, 9, 0.1, 11], [-14, 24, 8, 0.2, 12]]) palm(x, z, h, l, s);
// wheat fields (instanced) — green/gold, famine -> dry stubble
const WN = 5200; const wheatG = new THREE.ConeGeometry(0.03, 1, 4, 1); wheatG.translate(0, 0.5, 0); const ear = new THREE.CylinderGeometry(0.035, 0.02, 0.22, 5); ear.translate(0, 1.0, 0);
const wheat = new THREE.InstancedMesh(mergeGeometries([wheatG.toNonIndexed(), ear.toNonIndexed()]), std({ roughness: 0.8 }), WN); wheat.castShadow = true; wheat.receiveShadow = true; scene.add(wheat);
const WP = []; for (let i = 0; i < WN; i++) { const f = i % 2; const x = (f ? -60 : 30) + hash2(i, 1) * 40, z = 30 + hash2(i, 2) * 26; WP.push([x, z, 0.7 + hash2(i, 3) * 0.5, hash2(i, 4) * 6, (hash2(i, 5) - 0.5) * 0.3]); }
let wheatK = -1; const wM = new THREE.Matrix4(), wQ = new THREE.Quaternion(), wC = new THREE.Color();
const setWheat = (dry) => { if (dry === wheatK) return; wheatK = dry; WP.forEach(([x, z, h, ry, lean], i) => { wQ.setFromEuler(new THREE.Euler(lean + dry * 0.5 * Math.sign(lean), ry, lean * 0.6)); wM.compose(new THREE.Vector3(x, 0, z), wQ, new THREE.Vector3(1, h * (1 - dry * 0.55), 1)); wheat.setMatrixAt(i, wM); wC.set(dry ? '#9a7a48' : hash2(i, 7) > 0.5 ? '#8aa83a' : '#c8b04a').multiplyScalar(0.8 + hash2(i, 8) * 0.3); wheat.setColorAt(i, wC); }); wheat.instanceMatrix.needsUpdate = true; wheat.instanceColor.needsUpdate = true; };
setWheat(0);
// boats on the river
const boats = []; for (const [x, z, s] of [[-20, -20, 1], [30, -23, 0.8], [70, -19, 1.1]]) { const g = new THREE.Group(); g.position.set(x, -0.35, z); scene.add(g); const hull = lathe([[0.001, -0.3], [0.5, -0.25], [0.8, 0.1], [0.85, 0.3]], 24); hull.scale(1, 1, 4.2); const hm = add(hull, M.wood, 0, 0, 0, g); hm.rotation.y = Math.PI / 2; add(cyl(0.05, 0.06, 4.5, 6), M.woodDk, 0, 2.2, 0, g); const sail = add(new THREE.PlaneGeometry(2.4, 3.2, 6, 6), std({ color: '#f2ead8', side: THREE.DoubleSide, roughness: 0.9 }), 0, 2.6, 0.15, g); g.scale.setScalar(s); boats.push(g); }
// lamps/torches by Kafi's door (night)
export const torches = []; for (const s of [-1, 1]) { add(cyl(0.05, 0.07, 2.2, 6), M.woodDk, s * 2.4, 1.1, 2.9); add(cyl(0.16, 0.1, 0.25, 10), M.clay, s * 2.4, 2.3, 2.9); const fl = add(new THREE.ConeGeometry(0.13, 0.4, 8), M.fire, s * 2.4, 2.6, 2.9, scene, { cast: false }); fl.userData.ndSkip = true; const l = new THREE.PointLight('#ff9a40', 0, 12, 1.6); l.position.set(s * 2.4, 2.8, 3.1); scene.add(l); torches.push({ l, fl }); }

// =====================================================================================
// GRANARY INTERIOR (x=200): round mud room, grain heap, light shaft
// =====================================================================================
export const GR = new THREE.Vector3(200, 0, 0);
const gr = new THREE.Group(); gr.position.copy(GR); scene.add(gr);
{ const R0 = 4.6, Hh = 4.2; const wp = []; for (let i = 0; i <= 6; i++) wp.push([R0, i / 6 * Hh]); for (let i = 1; i <= 14; i++) { const a = i / 14 * Math.PI / 2; wp.push([R0 * Math.cos(a) + 0.6 * (i === 14 ? 0 : 0), Hh + 3.2 * Math.sin(a)]); }
  const wg = lathe(wp, 64); const wall = add(wg, matR(M.plaster, 6, 3), 0, 0, 0, gr, { cast: false }); wall.material.side = THREE.BackSide;
  add(new THREE.CircleGeometry(R0, 48).rotateX(-Math.PI / 2), matR(M.mud, 4, 4), 0, 0.01, 0, gr, { cast: false });
  add(new THREE.CircleGeometry(0.6, 24).rotateX(Math.PI / 2), M.glowDoor, 0, Hh + 3.15, 0, gr, { cast: false }).userData.ndSkip = true;
  const dl = add(new THREE.PlaneGeometry(2.6, 3.4), M.glowDoor, 0, 1.7, R0 - 0.08, gr, { cast: false }); dl.rotation.y = Math.PI; gr.userData.doorGlow = dl;
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; const b2 = add(box(0.25, 0.25, 9.2), M.woodDk, 0, Hh + 0.2, 0, gr, { cast: false }); b2.rotation.y = a; b2.scale.z = 0.98; if (i > 2) b2.visible = false; }
  const sp = new THREE.SpotLight('#fff0d0', 0, 14, 0.45, 0.6, 1.0); sp.position.set(0, Hh + 3, 0); sp.target.position.set(0.4, 0, 0.6); sp.castShadow = true; gr.add(sp, sp.target); gr.userData.shaft = sp;
  const dlight = new THREE.SpotLight('#fff0d8', 0, 16, 0.9, 0.7, 1.0); dlight.position.set(0, 2.2, R0 + 2); dlight.target.position.set(0, 0.5, -1); gr.add(dlight, dlight.target); gr.userData.doorL = dlight;
  const moon = new THREE.SpotLight('#9ab4ff', 0, 14, 0.5, 0.6, 1.0); moon.position.set(0, Hh + 3, 0); moon.target.position.set(0.3, 0, 0.2); moon.castShadow = true; gr.add(moon, moon.target); gr.userData.moon = moon;
  // shaft beam (volumetric fake)
  const beam = add(new THREE.CylinderGeometry(0.55, 1.6, Hh + 3, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#fff4d8', transparent: true, opacity: 0.08, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), 0, (Hh + 3) / 2, 0, gr, { cast: false }); beam.userData.ndSkip = true; gr.userData.beam = beam;
  ladder(gr, -3.2, 0, -2.6, 6.2, 0.9, 0.25); props(gr, [['sack', 3.4, -1.2, 1.1], ['sack', 3.8, -0.4, 1, 1], ['sack', 3.2, 0.4, 0.95, 2], ['sack', 3.6, -2.0, 1.05, 0.5], ['jar', -3.6, 1.4, 1.2], ['jar', -3.9, 0.5, 1.1, 0.7], ['basket', -2.8, 2.6, 1.2], ['basket', 3.3, 1.6, 1.1]]);
  // trap (box trap with propped lid)
  const trap = new THREE.Group(); trap.position.set(1.7, 0, 2.6); gr.add(trap); add(box(0.7, 0.04, 0.5), M.woodDk, 0, 0.02, 0, trap); const lid = new THREE.Group(); lid.position.set(-0.35, 0.04, 0); trap.add(lid); add(box(0.7, 0.04, 0.5), M.wood, 0.35, 0, 0, lid); for (const s of [-1, 1]) add(box(0.7, 0.3, 0.03), M.wood, 0.35, -0.15, s * 0.24, lid); add(box(0.7, 0.3, 0.03), M.wood, 0.7, -0.15, 0, lid).rotation.y = Math.PI / 2; const stick = add(cyl(0.015, 0.015, 0.5, 5), M.woodDk, 0.4, 0.25, 0, trap); trap.userData = { lid, stick }; gr.userData.trap = trap; add(new THREE.SphereGeometry(0.06, 8, 6), std({ color: '#f2d890', roughness: 0.7 }), 0.1, 0.07, 0, trap); }
// grain heap: displaced dome whose height follows the state
const heapG = new THREE.CircleGeometry(3.9, 64, 0, Math.PI * 2); heapG.rotateX(-Math.PI / 2); { const sub = new THREE.PlaneGeometry(8, 8, 90, 90); sub.rotateX(-Math.PI / 2); heapG.copy(sub); }
const heapBase = heapG.attributes.position.array.slice(); const heap = add(heapG, M.grain, 0, 0, 0, gr); heap.receiveShadow = true;
let heapK = -1; const setHeap = (lv) => { if (lv === heapK) return; heapK = lv; const p = heapG.attributes.position; for (let i = 0; i < p.count; i++) { const x = heapBase[i * 3], z = heapBase[i * 3 + 2]; const r = Math.hypot(x + 0.3, z + 0.8); const R0 = 3.4; let y = 0; if (r < R0) { const t = r / R0; y = lv * (1 - t * t) * (0.8 + 0.2 * Math.cos(t * 3)) + (fbm(x * 1.5, z * 1.5, 2) - 0.5) * 0.12 * Math.min(1, lv); } y = Math.max(y, 0.005); if (Math.hypot(x, z) > 4.55) y = -0.2; p.setY(i, y); } heapG.computeVertexNormals(); p.needsUpdate = true; };
setHeap(1.4);
// scattered grains on floor (for the empty store)
const grainsI = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 5, 4), M.grain, 260); { const m = new THREE.Matrix4(); for (let i = 0; i < 260; i++) { m.makeTranslation((hash2(i, 1) - 0.5) * 6, 0.02, (hash2(i, 2) - 0.5) * 6); grainsI.setMatrixAt(i, m); } } gr.add(grainsI);

// =====================================================================================
// PALACE HALL (x=300)
// =====================================================================================
export const PAL = new THREE.Vector3(300, 0, 0); let CATSTATUE = null;
const pal = new THREE.Group(); pal.position.copy(PAL); scene.add(pal);
export const braziers = [];
{ add(new THREE.PlaneGeometry(20, 30).rotateX(-Math.PI / 2), matR(M.limePol, 5, 7.5), 0, 0, -3, pal, { cast: false });
  const wl = matR(M.lime, 5, 2); for (const s of [-1, 1]) { add(tbox(0.6, 8, 30, 3), wl, s * 10, 4, -3, pal); const fr = add(new THREE.PlaneGeometry(29, 2.2), matR(M.frieze, 4, 1), s * 9.69, 4.6, -3, pal, { cast: false }); fr.rotation.y = -s * Math.PI / 2; }
  add(tbox(20, 8, 0.6, 3), wl, 0, 4, -15, pal); const bf = add(new THREE.PlaneGeometry(19, 2.2), matR(M.frieze, 3, 1), 0, 5.6, -14.69, pal, { cast: false });
  add(new THREE.PlaneGeometry(20, 30).rotateX(Math.PI / 2), M.ceil, 0, 8, -3, pal, { cast: false });
  const colG = lathe([[0.001, 0], [0.75, 0], [0.75, 0.3], [0.6, 0.35], [0.58, 5.6], [0.62, 5.8], [1.05, 6.6], [1.15, 6.9], [0.9, 7.1], [0.95, 7.4], [1.1, 7.4], [1.1, 8], [0.001, 8]], 32);
  const colM = matR(M.lime, 2, 3); const bandM = M.paintB;
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const z = 8 - i * 5; add(colG, colM, s * 5.2, 0, z, pal); add(cyl(0.6, 0.6, 0.18, 24), bandM, s * 5.2, 5.0, z, pal); add(cyl(0.6, 0.6, 0.12, 24), M.paintR, s * 5.2, 5.25, z, pal); add(cyl(0.6, 0.6, 0.18, 24), M.gold, s * 5.2, 5.45, z, pal); }
  // dais + throne
  add(box(8, 0.4, 4), M.lime, 0, 0.2, -11.5, pal); add(box(6, 0.4, 3), M.lime, 0, 0.6, -12, pal);
  const th = new THREE.Group(); th.position.set(0, 0.8, -12.4); pal.add(th); add(box(1.6, 0.6, 1.2), M.gold, 0, 0.3, 0, th); add(box(1.6, 2.2, 0.2), M.gold, 0, 1.1, -0.55, th); add(box(1.4, 1.8, 0.05), M.paintB, 0, 1.15, -0.43, th); for (const s of [-1, 1]) add(box(0.15, 0.7, 1.1), M.gold, s * 0.8, 0.6, 0, th);
  // cat statues (black stone, gold earrings)
  const catStatue = (x, z, s, ry, par = pal) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; g.scale.setScalar(s); par.add(g); add(box(1.0, 0.5, 1.4), M.lime, 0, 0.25, 0, g); const body = lathe([[0.001, 0], [0.42, 0.02], [0.5, 0.4], [0.42, 1.0], [0.3, 1.4], [0.24, 1.6], [0.001, 1.62]], 28); add(body, M.blackStone, 0, 0.5, -0.05, g); add(new THREE.SphereGeometry(0.3, 24, 16), M.blackStone, 0, 2.3, 0.05, g).scale.set(1, 0.95, 1.05); add(new THREE.SphereGeometry(0.14, 16, 10), M.blackStone, 0, 2.2, 0.28, g).scale.set(1, 0.7, 1);
    for (const k of [-1, 1]) { const e = add(new THREE.ConeGeometry(0.11, 0.3, 4), M.blackStone, k * 0.16, 2.6, 0.02, g); e.rotation.z = -k * 0.2; add(new THREE.TorusGeometry(0.05, 0.015, 6, 12), M.gold, k * 0.27, 2.4, 0.08, g); add(cyl(0.09, 0.07, 0.9, 12), M.blackStone, k * 0.18, 0.95, 0.3, g); }
    add(new THREE.TorusGeometry(0.22, 0.03, 8, 24), M.gold, 0, 2.02, 0.05, g).rotation.x = Math.PI / 2 - 0.2; const tl = new THREE.TorusGeometry(0.35, 0.06, 8, 20, Math.PI); add(tl, M.blackStone, 0.35, 0.6, -0.05, g).rotation.set(Math.PI / 2, 0, 0.3); };
  CATSTATUE = catStatue; catStatue(-3.2, -10.6, 1.0, 0.2); catStatue(3.2, -10.6, 1.0, -0.2); catStatue(-8.2, 6, 1.2, Math.PI / 2); catStatue(8.2, 6, 1.2, -Math.PI / 2);
  // braziers
  for (const [x, z] of [[-2.6, -8.8], [2.6, -8.8], [-7.2, 0], [7.2, 0], [-7.2, 9], [7.2, 9]]) { add(cyl(0.12, 0.2, 1.2, 10), M.gold, x, 0.6, z, pal); add(lathe([[0.001, 0], [0.4, 0.05], [0.5, 0.3], [0.001, 0.3]], 20), M.gold, x, 1.2, z, pal); const fl = add(new THREE.ConeGeometry(0.32, 0.8, 10), M.fire, x, 1.85, z, pal, { cast: false }); fl.userData.ndSkip = true; const l = new THREE.PointLight('#ffa040', 0, 14, 1.5); l.position.set(x, 2.3, z); pal.add(l); braziers.push({ l, fl }); }
  // stele (decree) by the throne
  const st = new THREE.Group(); st.position.set(-6.4, 0, -6); st.rotation.y = 0.6; pal.add(st); add(box(1.6, 2.4, 0.4), M.lime, 0, 1.2, 0, st); add(new THREE.CylinderGeometry(0.8, 0.8, 0.4, 24, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), M.lime, 0, 2.4, 0, st);
  const stTex = ctex(cv(256, 384, (g, w, h) => { g.fillStyle = '#e8dcc0'; g.fillRect(0, 0, w, h); g.fillStyle = '#1f3f8a'; g.save(); g.translate(w / 2, 150); g.beginPath(); g.ellipse(0, 30, 38, 66, 0, 0, 7); g.fill(); g.beginPath(); g.arc(0, -50, 30, 0, 7); g.fill(); g.beginPath(); g.moveTo(-24, -66); g.lineTo(-18, -104); g.lineTo(-4, -74); g.moveTo(24, -66); g.lineTo(18, -104); g.lineTo(4, -74); g.fill(); g.restore(); g.fillStyle = '#e5b84a'; g.beginPath(); g.arc(w / 2, 40, 26, 0, 7); g.fill(); g.strokeStyle = '#e5b84a'; g.lineWidth = 8; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(w / 2 + s * 86, 120, 14, 18, 0, 0, 7); g.stroke(); g.fillRect(w / 2 + s * 86 - 4, 136, 8, 60); g.fillRect(w / 2 + s * 86 - 22, 150, 44, 8); } g.fillStyle = 'rgba(60,40,20,0.7)'; for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) g.fillRect(30 + c * 34, 290 + r * 22, 20, 12); }), 1, 1);
  add(new THREE.PlaneGeometry(1.4, 2.1), std({ map: stTex, roughness: 0.7 }), 0, 1.35, 0.21, st, { cast: false }); pal.userData.stele = st;
  // food bowls for the ending
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add(lathe([[0.001, 0], [0.22, 0.01], [0.28, 0.12], [0.24, 0.12], [0.001, 0.03]], 20), M.clay, Math.cos(a) * 1.8, 0, 4 + Math.sin(a) * 1.4, pal); }
  const dl = new THREE.SpotLight('#ffe8c0', 0, 40, 0.5, 0.7, 1.0); dl.position.set(0, 7.6, 10); dl.target.position.set(0, 0, -6); dl.castShadow = true; pal.add(dl, dl.target); pal.userData.key = dl; }

// =====================================================================================
// DETAIL PASS
// =====================================================================================
const stripeTex = (a, b2, n = 8) => ctex(cv(256, 256, (g, w) => { for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? a : b2; g.fillRect(i * w / n, 0, w / n, w); } const img = g.getImageData(0, 0, w, w), d = img.data; for (let i = 0; i < d.length; i += 4) { const n2 = 0.88 + hash2(i, 3) * 0.12; d[i] *= n2; d[i + 1] *= n2; d[i + 2] *= n2; } g.putImageData(img, 0, 0); }), 1, 1);
const clothA = std({ map: stripeTex('#f2ead8', '#2f6fb0'), roughness: 0.9, side: THREE.DoubleSide }), clothB = std({ map: stripeTex('#f2ead8', '#b03a2a'), roughness: 0.9, side: THREE.DoubleSide }), clothC = std({ map: stripeTex('#e8c860', '#2a8a6a', 6), roughness: 0.9, side: THREE.DoubleSide });
const fruitM = [std({ color: '#d84a2a', roughness: 0.5 }), std({ color: '#e8b020', roughness: 0.5 }), std({ color: '#6a2a6a', roughness: 0.45 }), std({ color: '#5a9a2a', roughness: 0.5 })];
const reliefTex = ctex(cv(256, 384, (g, w, h) => { g.fillStyle = '#e2cfa4'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8a6a3a'; g.lineWidth = 5; g.strokeRect(10, 10, w - 20, h - 20); const fig = (x, y, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y - 70, 16, 0, 7); g.fill(); g.fillRect(x - 12, y - 52, 24, 60); g.fillRect(x - 9, y + 8, 7, 50); g.fillRect(x + 2, y + 8, 7, 50); g.fillRect(x + 10, y - 46, 30, 7); };
  fig(80, 200, '#1f3f8a'); g.fillStyle = '#b0522a'; g.beginPath(); g.ellipse(170, 230, 22, 36, 0, 0, 7); g.fill(); g.beginPath(); g.arc(170, 180, 18, 0, 7); g.fill(); g.beginPath(); g.moveTo(158, 170); g.lineTo(160, 150); g.lineTo(168, 166); g.moveTo(182, 170); g.lineTo(180, 150); g.lineTo(172, 166); g.fill();
  g.fillStyle = 'rgba(60,40,20,0.65)'; for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) g.fillRect(34 + c * 34, 300 + r * 22, 20, 12); g.fillStyle = '#e5b84a'; g.beginPath(); g.arc(w / 2, 70, 24, 0, 7); g.fill();
  const img = g.getImageData(0, 0, w, h), d = img.data; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, n = 0.84 + fbm(x / 20, y / 20, 3) * 0.28; for (let j = 0; j < 3; j++) d[i + j] *= n; } g.putImageData(img, 0, 0); }), 1, 1);
const reliefM = std({ map: reliefTex, roughness: 0.85 });
// --- Kafi's storehouse facade: relief panels + bastet statues + grain baskets
for (const s of [-1, 1]) { add(new THREE.PlaneGeometry(1.7, 2.6), reliefM, s * 3.0, 2.3, 2.27, scene, { cast: false }); add(box(1.9, 0.12, 0.18), M.plaster, s * 3.0, 0.95, 2.3); add(box(1.9, 0.12, 0.18), M.plaster, s * 3.0, 3.65, 2.3); }
CATSTATUE(-3.5, 3.4, 0.55, 0.3, scene); CATSTATUE(3.5, 3.4, 0.55, -0.3, scene);
// --- market stalls along the street
const stall = (x, z, ry, cloth, seed) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  for (const [px, pz] of [[-1.3, -0.8], [1.3, -0.8], [-1.3, 0.8], [1.3, 0.8]]) add(cyl(0.05, 0.06, 2.3, 8), M.woodDk, px, 1.15, pz, g);
  const cg = new THREE.PlaneGeometry(3.0, 2.0, 12, 8); cg.rotateX(-Math.PI / 2); const cp = cg.attributes.position; for (let i = 0; i < cp.count; i++) cp.setY(i, -0.12 * Math.sin((cp.getX(i) + 1.5) / 3 * Math.PI) * (1 - Math.abs(cp.getZ(i))) - cp.getZ(i) * 0.15); cg.computeVertexNormals(); add(cg, cloth, 0, 2.3, 0, g);
  add(tbox(2.6, 0.1, 1.2, 1), M.wood, 0, 0.85, 0.2, g); for (const s of [-1, 1]) add(box(0.08, 0.85, 1.1), M.woodDk, s * 1.2, 0.42, 0.2, g);
  for (let i = 0; i < 14; i++) { const fx = -1.1 + (i % 7) * 0.36, fz = 0.0 + Math.floor(i / 7) * 0.35; add(new THREE.SphereGeometry(0.09 + hash2(i, seed) * 0.04, 12, 8), fruitM[(i + seed) % 4], fx, 0.98, fz, g); }
  for (let i = 0; i < 3; i++) { const j = add(jarG, M.clay, -1.4 + i * 0.4, 0, 1.2 + (i % 2) * 0.2, g); j.scale.setScalar(0.8 + hash2(i, seed) * 0.3); }
  add(basketG, M.basket, 1.5, 0, 1.0, g); add(new THREE.SphereGeometry(0.3, 16, 8, 0, 6.3, 0, 1.2), M.grain, 1.5, 0.1, 1.0, g); return g; };
stall(5.6, 11.2, Math.PI + 0.25, clothB, 1); stall(-5.4, 11.6, Math.PI - 0.3, clothA, 2); stall(14, 21, Math.PI, clothC, 3); stall(-12, 22, Math.PI, clothB, 4);
// --- obelisks
for (const s of [-1, 1]) { const ob = new THREE.ConeGeometry(0.7, 9, 4, 1); ob.rotateY(Math.PI / 4); const pos = ob.attributes.position; for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); if (y < 4.4) { const k = 0.45 + (y + 4.5) / 9 * 0.05; pos.setX(i, pos.getX(i) * (y < -4 ? 1 : 1)); } } add(box(1.0, 0.8, 1.0), M.lime, s * 14, 0.4, 2.5); const o2 = add(new THREE.CylinderGeometry(0.28, 0.45, 8, 4, 1), matR(M.lime, 1, 4), s * 14, 4.8, 2.5); o2.rotation.y = Math.PI / 4; const tip = add(new THREE.ConeGeometry(0.4, 0.9, 4), M.gold, s * 14, 9.25, 2.5); tip.rotation.y = Math.PI / 4; }
// --- pebbles + dry grass tufts on the ground (instanced)
{ const N = 2600, peb = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.06, 0), std({ color: '#a8906a', roughness: 0.9 }), N); const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), c4 = new THREE.Color();
  for (let i = 0; i < N; i++) { const x = (hash2(i, 11) - 0.5) * 80, z = -6 + hash2(i, 12) * 40; const s = 0.5 + hash2(i, 13) * 1.6; q4.setFromEuler(new THREE.Euler(hash2(i, 1) * 3, hash2(i, 2) * 3, 0)); m4.compose(new THREE.Vector3(x, 0.01, z), q4, new THREE.Vector3(s, s * 0.6, s)); peb.setMatrixAt(i, m4); c4.set('#b09a72').multiplyScalar(0.75 + hash2(i, 14) * 0.4); peb.setColorAt(i, c4); } peb.receiveShadow = true; scene.add(peb);
  const tb = new Batch(); for (let i = 0; i < 500; i++) { const x = (hash2(i, 21) - 0.5) * 90, z = -8 + hash2(i, 22) * 4 + (i % 3 === 0 ? 20 + hash2(i, 23) * 15 : 0); for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28; tb.add(new THREE.ConeGeometry(0.015, 0.35, 3), x + Math.cos(a) * 0.05, 0.15, z + Math.sin(a) * 0.05, Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4, 1, 1, 1, hash2(i, 24) > 0.5 ? '#9a9a4a' : '#b8a060'); } } tb.build(std({ roughness: 0.9 }), scene, { cast: false }); }
// --- carts and stacked pots near houses
for (const [x, z, ry] of [[-9, 6.5, 0.4], [10.5, 6.8, -0.5]]) { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); add(tbox(1.6, 0.12, 1.0, 1), M.wood, 0, 0.6, 0, g); for (const s of [-1, 1]) { add(box(1.6, 0.3, 0.06), M.wood, 0, 0.78, s * 0.5, g); const wh = add(new THREE.TorusGeometry(0.38, 0.06, 8, 20), M.woodDk, 0.2, 0.4, s * 0.58, g); add(cyl(0.05, 0.05, 0.1, 8), M.woodDk, 0.2, 0.4, s * 0.58, g).rotation.x = Math.PI / 2; } const sh2 = add(cyl(0.04, 0.04, 1.8, 6), M.woodDk, -1.3, 0.55, 0, g); sh2.rotation.z = Math.PI / 2 - 0.2; for (let i = 0; i < 3; i++) add(sackG, M.cloth, -0.4 + i * 0.4, 0.66, 0, g).scale.setScalar(0.7); }
for (const [x, z] of [[-10.5, 8.2], [9.6, 8.4], [-3.8, 6.0], [13.5, 0.5]]) for (let i = 0; i < 4; i++) { const j = add(jarG, M.clay, x + (i % 2) * 0.5, i > 1 ? 0.78 : 0, z + (i % 2) * 0.1, scene); j.scale.setScalar(0.9); }
// --- birds (ibis) flying over exterior
export const birds = []; { const bm = std({ color: '#f4f0e8', roughness: 0.8, side: THREE.DoubleSide }), bk = std({ color: '#1a1a1e', roughness: 0.6 }); for (let i = 0; i < 9; i++) { const g = new THREE.Group(); scene.add(g); add(new THREE.SphereGeometry(0.16, 10, 8), bm, 0, 0, 0, g).scale.set(2.2, 0.8, 0.8); add(new THREE.ConeGeometry(0.03, 0.5, 6), bk, 0.55, -0.05, 0, g).rotation.z = -Math.PI / 2 - 0.4; const wl = new THREE.Group(), wr = new THREE.Group(); g.add(wl, wr); add(new THREE.PlaneGeometry(0.4, 0.8).translate(0, 0, 0.4), bm, 0, 0, 0, wl, { cast: false }); add(new THREE.PlaneGeometry(0.4, 0.8).translate(0, 0, -0.4), bm, 0, 0, 0, wr, { cast: false }); wl.rotation.x = -Math.PI / 2; wr.rotation.x = -Math.PI / 2; g.userData = { wl, wr }; birds.push(g); } }
// --- granary interior extras: painted band, niches with oil lamps, hanging baskets, ropes
export const grLamps = []; { const band = new THREE.CylinderGeometry(4.55, 4.55, 0.55, 64, 1, true); const bm2 = std({ map: matR(M.frieze, 6, 1).map, roughness: 0.85, side: THREE.BackSide }); add(band, bm2, 0, 3.7, 0, gr, { cast: false });
  for (const a of [0.9, 2.3, 3.7, 5.1]) { const x = Math.cos(a) * 4.45, z = Math.sin(a) * 4.45; if (z > 3.8) continue; const n = add(box(0.6, 0.7, 0.3), std({ color: '#3a2a1a', roughness: 1 }), x, 2.2, z, gr, { cast: false }); n.lookAt(GR.x, 2.2, 0); add(lathe([[0.001, 0], [0.12, 0.02], [0.14, 0.07], [0.04, 0.1], [0.001, 0.1]], 14), M.clay, x * 0.985, 1.9, z * 0.985, gr); const fl = add(new THREE.ConeGeometry(0.035, 0.12, 8), M.fire, x * 0.985, 2.05, z * 0.985, gr, { cast: false }); fl.userData.ndSkip = true; const l = new THREE.PointLight('#ffa850', 0, 5, 1.6); l.position.set(x * 0.93, 2.2, z * 0.93); gr.add(l); grLamps.push({ l, fl }); }
  for (const [x, z, L] of [[-1.8, 1.4, 1.2], [2.2, -1.6, 1.6], [-2.4, -2.0, 1.0]]) { add(cyl(0.01, 0.01, L, 4), M.woodDk, x, 4.3 - L / 2, z, gr); add(basketG, M.basket, x, 4.3 - L - 0.34, z, gr).scale.setScalar(0.8); }
  for (let i = 0; i < 3; i++) add(new THREE.TorusGeometry(0.28 - i * 0.04, 0.035, 6, 24), std({ color: '#a8885a', roughness: 0.9 }), 3.6, 0.04 + i * 0.07, 1.1, gr).rotation.x = Math.PI / 2;
  const sc = add(cyl(0.02, 0.02, 1.0, 6), M.woodDk, 2.9, 0.5, 2.0, gr); sc.rotation.z = 0.6; }
// --- palace extras: rugs, potted palms, vases, fans, back curtains
{ const rugTex = ctex(cv(512, 1024, (g, w, h) => { g.fillStyle = '#8a1e24'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e5b84a'; g.lineWidth = 18; g.strokeRect(24, 24, w - 48, h - 48); g.fillStyle = '#1f3f8a'; for (let y = 120; y < h - 100; y += 140) { g.beginPath(); g.moveTo(w / 2, y - 50); g.lineTo(w / 2 + 60, y); g.lineTo(w / 2, y + 50); g.lineTo(w / 2 - 60, y); g.fill(); } g.fillStyle = '#e5b84a'; for (let x = 60; x < w - 40; x += 40) { g.fillRect(x, 50, 14, 14); g.fillRect(x, h - 64, 14, 14); } const img = g.getImageData(0, 0, w, h), d = img.data; for (let i = 0; i < d.length; i += 4) { const n2 = 0.85 + hash2(i, 9) * 0.15; d[i] *= n2; d[i + 1] *= n2; d[i + 2] *= n2; } g.putImageData(img, 0, 0); }), 1, 1);
  add(new THREE.PlaneGeometry(3.2, 13).rotateX(-Math.PI / 2), std({ map: rugTex, roughness: 0.95 }), 0, 0.012, 1.5, pal, { cast: false });
  for (const [x, z] of [[-8.6, -12.5], [8.6, -12.5], [-8.6, 2.5], [8.6, 2.5]]) { add(lathe([[0.001, 0], [0.4, 0], [0.55, 0.5], [0.5, 0.75], [0.001, 0.75]], 20), M.clay, x, 0, z, pal); palm(PAL.x + x, z, 2.4, 0.05, Math.abs(x * z) | 0, scene).position.y = 0.6; }
  for (const [x, z] of [[-4.4, -11.8], [4.4, -11.8], [-8.4, -6], [8.4, -6]]) add(lathe([[0.001, 0], [0.22, 0.02], [0.35, 0.4], [0.2, 0.8], [0.14, 0.95], [0.22, 1.05], [0.001, 1.05]], 24), M.gold, x, 0, z, pal);
  for (const s of [-1, 1]) { add(cyl(0.03, 0.03, 2.4, 6), M.gold, s * 1.6, 1.2 + 0.8, -12.0, pal); const fan = add(new THREE.CircleGeometry(0.55, 20, 0, Math.PI), std({ color: '#f4efe2', roughness: 0.9, side: THREE.DoubleSide }), s * 1.6, 3.2, -12.0, pal, { cast: false }); }
  const cur = new THREE.PlaneGeometry(18, 7.6, 60, 4); const cp2 = cur.attributes.position; for (let i = 0; i < cp2.count; i++) cp2.setZ(i, Math.sin(cp2.getX(i) * 3.2) * 0.12); cur.computeVertexNormals(); const curT = ctex(cv(512, 256, (g, w2, h2) => { g.fillStyle = '#1b2c58'; g.fillRect(0, 0, w2, h2); for (let x = 0; x < w2; x += 32) { const gr2 = g.createLinearGradient(x, 0, x + 32, 0); gr2.addColorStop(0, 'rgba(0,0,0,0.35)'); gr2.addColorStop(0.5, 'rgba(255,255,255,0.08)'); gr2.addColorStop(1, 'rgba(0,0,0,0.35)'); g.fillStyle = gr2; g.fillRect(x, 0, 32, h2); } g.fillStyle = '#e5b84a'; g.fillRect(0, h2 - 22, w2, 10); g.fillRect(0, 12, w2, 8); }), 2, 1); cur.scale(0.62, 0.8, 1); for (const s of [-1, 1]) add(cur, std({ map: curT, roughness: 0.85, side: THREE.DoubleSide }), s * 6.6, 3.4, -14.5, pal, { cast: false }); }

// =====================================================================================
// 3D FX pools
// =====================================================================================
const pool = (n, make) => { const arr = []; for (let i = 0; i < n; i++) { const m = make(i); m.visible = false; scene.add(m); arr.push(m); } return arr; };
const faceCam = (m) => { m.onBeforeRender = (r, s, cam) => { const rz = m.userData.rz || 0; m.quaternion.copy(cam.quaternion); m.rotateZ(rz); m.updateMatrixWorld(); }; };
const starTex = ctex(cv(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 50 : 115; g.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); } g.closePath(); g.lineJoin = 'round'; g.strokeStyle = '#241726'; g.lineWidth = 20; g.stroke(); g.fillStyle = '#ffd23a'; g.fill(); }));
const bonkTex = ctex(cv(512, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.font = `170px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = '#241726'; g.lineWidth = 26; g.strokeText('SNAP!', w / 2, h / 2); g.fillStyle = '#ffd23a'; g.fillText('SNAP!', w / 2, h / 2); }));
export const FXP = {
  spark: pool(30, () => { const g = new THREE.Group(); const m1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.1), new THREE.MeshBasicMaterial({ color: '#fff3a0', toneMapped: false })); m1.scale.set(0.35, 1.6, 0.35); const m2 = m1.clone(); m2.scale.set(1.6, 0.35, 0.35); g.add(m1, m2); return g; }),
  puff: pool(40, () => new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 2), std({ color: '#e8e2d8', roughness: 1, transparent: true, opacity: 0.85 }))),
  splash: pool(60, () => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.08, 1), phys({ color: '#e8f8ff', roughness: 0.05, transparent: true, opacity: 0.9 })); m.userData.ndSkip = true; return m; }),
  coin: pool(160, () => new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), std({ color: '#e2b860', roughness: 0.7 }))),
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
  const wl = S.water ?? -0.35; river.visible = farRiver.visible = wl > -1.5; river.position.y = wl; farRiver.position.y = wl - 0.01;
  if (river.visible) { const p = riverGeo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, waveH(riverBase[i * 3], riverBase[i * 3 + 2], t)); p.needsUpdate = true; riverGeo.computeVertexNormals(); waterN.offset.set(t * 0.02, t * 0.005); }
  boats.forEach((b, i) => { b.visible = wl > -1; b.position.y = wl + Math.sin(t * 1.2 + i) * 0.03; b.position.x += 0; b.rotation.z = Math.sin(t + i) * 0.02; });
  setWheat(S.dry ? 1 : 0); groundM.color.set(S.dry ? '#f0dcc0' : '#ffffff');
  for (const fr of fronds) fr.rotation.z = fr.userData.base + Math.sin(t * 1.3 + fr.id) * 0.04;
  STORE.forEach((st, i) => { const d = doors[i]; const k = (S.doors && S.doors[i]) || 0; d.dl.rotation.y = -k * 1.9; d.dr.rotation.y = k * 1.9; });
  torches.forEach((o, i) => { o.l.intensity = S.torch ? 14 * (0.85 + 0.15 * Math.sin(t * 13 + i * 2)) : 0; o.fl.visible = !!S.torch; o.fl.scale.set(1, 0.9 + 0.2 * Math.sin(t * 17 + i), 1); });
  setHeap(S.heap ?? 1.4); grainsI.visible = (S.heap ?? 1.4) < 0.2;
  gr.userData.shaft.intensity = S.shaft ?? 0; gr.userData.moon.intensity = S.moon ?? 0; gr.userData.doorL.intensity = S.doorL ?? 0; gr.userData.doorGlow.visible = (S.doorL ?? 0) > 0; gr.userData.beam.visible = (S.shaft ?? 0) > 0 || (S.moon ?? 0) > 0; gr.userData.beam.material.color.set((S.moon ?? 0) > 0 ? '#a8c0ff' : '#fff4d8');
  const tr = gr.userData.trap; const snap = S.trap ?? 0; tr.userData.lid.rotation.z = -(1 - snap) * 0.9; tr.userData.stick.visible = snap < 0.5;
  braziers.forEach((o, i) => { o.l.intensity = (S.brazier ?? 0) * (0.85 + 0.15 * Math.sin(t * 11 + i * 1.7)); o.fl.scale.set(1, 0.85 + 0.25 * Math.sin(t * 15 + i), 1); });
  pal.userData.key.intensity = S.palKey ?? 0;
  grLamps.forEach((o, i) => { o.l.intensity = (S.grLamp ?? 0) * (0.85 + 0.15 * Math.sin(t * 12 + i * 2)); o.fl.visible = (S.grLamp ?? 0) > 0; });
  birds.forEach((b, i) => { b.visible = !!S.birds; if (!S.birds) return; const k = i; const ph = t * 0.08 + k * 0.03; b.position.set(-60 + ((t * 3.2 + k * 3.1) % 120), 14 + Math.sin(k * 1.7) * 2 + Math.sin(t + k) * 0.3, -20 + (k % 3) * 2.2 - Math.floor(k / 3) * 1.6 + (k % 3) * 0.8); b.rotation.y = 0; const fl = Math.sin(t * 7 + k) * 0.7; b.userData.wl.rotation.x = -Math.PI / 2 + fl; b.userData.wr.rotation.x = -Math.PI / 2 - fl; b.scale.setScalar(1.4); });
};
