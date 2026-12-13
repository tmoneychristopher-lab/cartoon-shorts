// World for "The Samurai Who Lost on Purpose" — detailed PBR Japan. Characters are cards drawn by main.js.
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
// DOJO (origin) — interior 16 x 12, open toward +z (camera) and +x (garden)
// =====================================================================================
export const DOJO = { x0: -8, x1: 8, z0: -6, z1: 6, H: 4.4 };
export const dojo = new THREE.Group(); scene.add(dojo);
export const shojiPanels = [];
{ const { x0, x1, z0, z1, H } = DOJO;
  add(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), matR(M.floor, 3, 2.2), 0, 0.001, 0, dojo, { cast: false });
  add(box(x1 - x0 + 1.4, 0.5, z1 - z0 + 1.4), M.dark, 0, -0.25, 0, dojo); // raised base
  // tatami strip along the back for spectators
  for (let i = 0; i < 8; i++) add(new THREE.PlaneGeometry(1.9, 0.95).rotateX(-Math.PI / 2), M.tatami, x0 + 1.05 + i * 1.95, 0.006, z0 + 0.6, dojo, { cast: false }).rotation.z = Math.PI / 2;
  // pillars
  for (const x of [x0, -2.7, 2.7, x1]) for (const z of [z0, z1]) add(box(0.32, H, 0.32), M.dark, x, H / 2, z, dojo);
  for (const z of [-2, 2]) { add(box(0.32, H, 0.32), M.dark, x0, H / 2, z, dojo); add(box(0.32, H, 0.32), M.dark, x1, H / 2, z, dojo); }
  // back wall: wood panels low, shoji high
  add(new THREE.PlaneGeometry(x1 - x0, 1.2), matR(M.cedar, 4, 1), 0, 0.6, z0 + 0.02, dojo, { cast: false });
  for (let i = 0; i < 6; i++) { const w = (x1 - x0) / 6; const p = add(new THREE.PlaneGeometry(w - 0.1, H - 1.6), M.shoji, x0 + w / 2 + i * w, 1.2 + (H - 1.6) / 2, z0 + 0.03, dojo, { cast: false }); shojiPanels.push(p); }
  // left wall shoji (x0)
  for (let i = 0; i < 4; i++) { const w = (z1 - z0) / 4; const p = add(new THREE.PlaneGeometry(w - 0.1, H - 0.4), M.shoji, x0 + 0.03, (H - 0.4) / 2 + 0.2, z0 + w / 2 + i * w, dojo, { cast: false }); p.rotation.y = Math.PI / 2; shojiPanels.push(p); }
  // right wall: shoji slid open (two panels at the ends), view to the garden
  for (const z of [z0 + 1.2, z1 - 1.2]) { const p = add(new THREE.PlaneGeometry(1.4, H - 0.4), M.shoji, x1 - 0.03, (H - 0.4) / 2 + 0.2, z, dojo, { cast: false }); p.rotation.y = -Math.PI / 2; shojiPanels.push(p); }
  // ceiling + beams
  add(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(Math.PI / 2), matR(M.cedar, 6, 4), 0, H, 0, dojo, { cast: false });
  for (let i = 0; i <= 6; i++) add(box(x1 - x0, 0.28, 0.22), M.dark, 0, H - 0.14, z0 + i * (z1 - z0) / 6, dojo);
  for (const z of [z0, z1]) add(box(x1 - x0 + 0.4, 0.36, 0.34), M.dark, 0, H - 0.4, z, dojo);
  // kamidana shelf + calligraphy scroll + taiko + weapon rack
  add(box(2.4, 0.12, 0.5), M.dark, 0, 3.0, z0 + 0.25, dojo); add(box(0.9, 0.5, 0.4), M.cedar, 0, 3.3, z0 + 0.3, dojo); add(new THREE.ConeGeometry(0.5, 0.3, 4).rotateY(Math.PI / 4), M.dark, 0, 3.68, z0 + 0.3, dojo);
  for (const s of [-1, 1]) { add(cyl(0.05, 0.05, 0.35, 8), M.white, s * 0.8, 3.24, z0 + 0.3, dojo); add(new THREE.SphereGeometry(0.1, 8, 6), M.red, s * 0.8, 3.45, z0 + 0.3, dojo); }
  add(new THREE.PlaneGeometry(0.9, 2.6), M.scroll, -4.6, 2.5, z0 + 0.05, dojo, { cast: false }); add(cyl(0.04, 0.04, 1.0, 8), M.dark, -4.6, 3.82, z0 + 0.08, dojo).rotation.z = Math.PI / 2;
  add(new THREE.PlaneGeometry(0.9, 2.6), M.scroll, 4.6, 2.5, z0 + 0.05, dojo, { cast: false }); add(cyl(0.04, 0.04, 1.0, 8), M.dark, 4.6, 3.82, z0 + 0.08, dojo).rotation.z = Math.PI / 2;
  const taiko = new THREE.Group(); taiko.position.set(-6.4, 0, z0 + 1.4); dojo.add(taiko); add(lathe([[0.62, -0.42], [0.72, -0.2], [0.76, 0], [0.72, 0.2], [0.62, 0.42]], 28), M.red, 0, 1.1, 0, taiko).rotation.x = Math.PI / 2; for (const s of [-1, 1]) add(cyl(0.63, 0.63, 0.02, 28), std({ color: '#efe4c8', roughness: 0.7 }), 0, 1.1, s * 0.43, taiko).rotation.x = Math.PI / 2; for (const s of [-1, 1]) add(box(0.1, 0.9, 0.9), M.dark, s * 0.7, 0.45, 0, taiko);
  const rack = new THREE.Group(); rack.position.set(x0 + 0.25, 0, 2.6); rack.rotation.y = Math.PI / 2; dojo.add(rack); for (const s of [-1, 1]) add(box(0.12, 2.0, 0.2), M.dark, s * 1.1, 1.0, 0, rack); for (const y of [0.4, 1.9]) add(box(2.3, 0.1, 0.25), M.dark, 0, y, 0, rack); for (let i = 0; i < 7; i++) { const bk = add(cyl(0.025, 0.03, 1.6, 6), M.cedar, -0.9 + i * 0.3, 1.15, 0.12, rack); bk.rotation.z = 0.05; }
  // paper lanterns hanging
  for (const x of [-4.5, 0, 4.5]) { add(cyl(0.01, 0.01, 0.6, 4), M.dark, x, H - 0.3, 0, dojo); add(lathe([[0.001, -0.35], [0.25, -0.28], [0.32, 0], [0.25, 0.28], [0.001, 0.35]], 20), M.paper, x, H - 0.95, 0, dojo, { cast: false }); }
}
// dojo exterior shell: veranda, roof, walls seen from outside
{ const { x0, x1, z0, z1, H } = DOJO; add(box(x1 - x0 + 3, 0.18, 1.4), M.dark, 0, 0.05, z1 + 0.9, dojo); add(box(1.4, 0.18, z1 - z0 + 3), M.dark, x1 + 0.9, 0.05, 0, dojo);
  for (const x of [x0 - 1.4, x1 + 1.6]) for (const z of [z0 - 1.4, z1 + 1.6]) add(box(0.26, H, 0.26), M.dark, x, H / 2, z, dojo);
  add(box(x1 - x0 + 3.4, 0.5, 0.4), M.dark, 0, H + 0.1, z1 + 1.6, dojo); add(box(0.4, 0.5, z1 - z0 + 3.4), M.dark, x1 + 1.6, H + 0.1, 0, dojo);
  add(new THREE.PlaneGeometry(x1 - x0 + 3, 1.0), M.plaster, 0, H + 0.6, z0 - 0.02, dojo).rotation.y = Math.PI;
  roof(dojo, 0, H + 0.3, 0, x1 - x0 + 1.5, z1 - z0 + 1.5, 4.2, 2.0, 0.9);
  // back wall from outside
  const bw = add(new THREE.PlaneGeometry(x1 - x0, H), M.plaster, 0, H / 2, z0 - 0.05, dojo); bw.rotation.y = Math.PI; const lw = add(new THREE.PlaneGeometry(z1 - z0, H), M.plaster, x0 - 0.05, H / 2, 0, dojo); lw.rotation.y = -Math.PI / 2; }

// =====================================================================================
// GARDEN + LANDSCAPE around the dojo
// =====================================================================================
const ground = new THREE.PlaneGeometry(700, 700, 200, 200); ground.rotateX(-Math.PI / 2); { const p = ground.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); const r = Math.hypot(x - 100, z); let y = (fbm(x / 60, z / 60, 3) - 0.45) * Math.max(0, Math.min(1, (r - 120) / 80)) * 30; y += (fbm(x / 8, z / 8, 2) - 0.5) * 0.06; p.setY(i, y); } ground.computeVertexNormals(); }
add(ground, matR(M.grass, 140, 140), 100, -0.02, 0, scene, { cast: false });
add(new THREE.CircleGeometry(16, 48).rotateX(-Math.PI / 2), matR(M.gravel, 5, 5), 14, 0.0, 2, scene, { cast: false }); // raked gravel garden
// koi pond
{ const pond = new THREE.Shape(); for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, r = 2.6 + Math.sin(a * 3) * 0.5 + Math.cos(a * 2) * 0.3; const x = Math.cos(a) * r * 1.4, y = Math.sin(a) * r; i ? pond.lineTo(x, y) : pond.moveTo(x, y); } const pg = new THREE.ShapeGeometry(pond, 40); pg.rotateX(-Math.PI / 2); add(pg, M.water, 17, 0.03, -3, scene, { cast: false });
  for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, r = 2.75 + Math.sin(a * 3) * 0.5 + Math.cos(a * 2) * 0.3; const rk = add(new THREE.DodecahedronGeometry(0.28 + hash2(i, 1) * 0.2, 0), M.stone, 17 + Math.cos(a) * r * 1.4, 0.1, -3 + Math.sin(a) * r); rk.scale.y = 0.6; rk.rotation.set(i, i * 2, 0); } }
export const koi = []; for (let i = 0; i < 5; i++) { const k = new THREE.Group(); scene.add(k); add(new THREE.SphereGeometry(0.12, 10, 8), std({ color: i % 2 ? '#f07020' : '#f4f0e8', roughness: 0.4 }), 0, 0, 0, k, { cast: false }).scale.set(2.4, 0.6, 1); if (i % 2 === 0) add(new THREE.SphereGeometry(0.07, 8, 6), std({ color: '#d8301a', roughness: 0.4 }), 0.08, 0.04, 0, k, { cast: false }); koi.push(k); }
// stepping stones, lanterns, bridge, torii, sakura, pines, fence
for (let i = 0; i < 9; i++) { const s = add(cyl(0.38, 0.42, 0.12, 12), M.stone, 9.8 + i * 1.05, 0.04, 4 + Math.sin(i * 0.8) * 0.8); s.scale.z = 0.8; }
lantern(scene, 12.5, -1, 1.1); lantern(scene, 21, 1.5, 1.0); lantern(scene, 9.6, 8.2, 0.9); lantern(scene, -11, 9, 1.0);
{ const t = new THREE.Group(); t.position.set(22, 0, 12); t.rotation.y = -0.6; scene.add(t); for (const s of [-1, 1]) add(cyl(0.22, 0.26, 4.6, 16), M.red, s * 1.9, 2.3, 0, t); add(box(5.6, 0.3, 0.36), M.black, 0, 4.7, 0, t).scale.set(1, 1, 1); const kasagi = new THREE.BoxGeometry(6.4, 0.32, 0.5, 20, 1, 1); const kp = kasagi.attributes.position; for (let i = 0; i < kp.count; i++) kp.setY(i, kp.getY(i) + Math.pow(Math.abs(kp.getX(i)) / 3.2, 3) * 0.35); kasagi.computeVertexNormals(); add(kasagi, M.black, 0, 4.98, 0, t); add(box(5.0, 0.24, 0.3), M.red, 0, 4.1, 0, t); add(box(0.3, 0.6, 0.12), M.dark, 0, 4.4, 0.2, t); }
const SAK = [[11, -7, 1.0, 1], [20, 6, 1.1, 2], [-11.5, -8, 0.95, 3], [-12, 5, 1.05, 4], [25, -6, 1.0, 5], [6, 13, 0.9, 6], [-4, 14, 1.0, 7], [30, 16, 1.2, 8]];
for (const [x, z, s, seed] of SAK) sakura(x, z, s * 1.25, seed);
for (const [x, z, s, seed] of [[-14, -2, 1.1, 11], [27, 2, 1.2, 12], [-18, 12, 1.0, 13], [16, -12, 0.9, 14]]) pine(x, z, s, seed);
{ const fb = new Batch(); for (let i = 0; i < 70; i++) { const a = i / 70 * Math.PI * 2; const x = 8 + Math.cos(a) * 26, z = 2 + Math.sin(a) * 20; fb.add(box(0.12, 1.4, 0.12), x, 0.7, z, 0, -a, 0, 1, 1, 1, '#6a4a2e'); } fb.build(std({ roughness: 0.8 }), scene); }
// castle (tenshu) on stone base + Mt Fuji + hills
const castle = (x, z, s) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); scene.add(g); const base = new THREE.CylinderGeometry(9 / Math.SQRT2, 12 / Math.SQRT2, 6, 4, 1); base.rotateY(Math.PI / 4); add(base, matR(M.stone, 4, 2), 0, 3, 0, g); let y = 6, w = 11, d = 9;
  for (let k = 0; k < 4; k++) { const h = 2.6 - k * 0.2; add(box(w, h, d), M.plaster, 0, y + h / 2, 0, g); for (let i = -2; i <= 2; i++) add(box(0.5, 0.6, 0.05), M.black, i * w / 6, y + h * 0.55, d / 2 + 0.03, g); add(box(w + 0.1, 0.25, d + 0.1), M.dark, 0, y + 0.2, 0, g); roof(g, 0, y + h, 0, w, d, k === 3 ? 3.2 : 1.6, 1.4, 0.7); y += h + (k === 3 ? 0 : 1.4); w *= 0.78; d *= 0.78; }
  for (const s2 of [-1, 1]) { const f = add(new THREE.ConeGeometry(0.3, 1.2, 6), M.gold, s2 * 1.0, y + 3.2, 0, g); f.rotation.z = s2 * 0.6; } return g; };
castle(70, -110, 1.6);
{ const fg = new THREE.ConeGeometry(160, 120, 64, 8, true); const p = fg.attributes.position; const cols = []; for (let i = 0; i < p.count; i++) { const y = p.getY(i); const r = Math.hypot(p.getX(i), p.getZ(i)); const k = 1 + (fbm(p.getX(i) / 30, p.getZ(i) / 30, 3) - 0.5) * 0.12; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); if (y > 40) p.setY(i, Math.min(y, 52)); const snow = y > 22 + Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 9) * 6 ? 1 : 0; const c = snow ? [0.95, 0.96, 1.0] : [0.36, 0.42, 0.55]; cols.push(...c); } fg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); fg.computeVertexNormals(); const fuji = add(fg, std({ vertexColors: true, roughness: 0.9 }), -120, 50, -520, scene, { cast: false }); }
for (const [x, z, s] of [[-200, -300, 60], [150, -320, 70], [300, -200, 50], [-300, -150, 40]]) { const hg = new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2); add(hg, std({ color: '#5a7a5a', roughness: 0.95 }), x, -2, z, scene, { cast: false }).scale.set(s * 1.6, s * 0.5, s); }

// =====================================================================================
// ARENA (x=200): sand square, maku curtains, stands, emperor pavilion, banners
// =====================================================================================
export const AR = new THREE.Vector3(200, 0, 0);
export const arena = new THREE.Group(); arena.position.copy(AR); scene.add(arena);
export const banners = [];
{ add(new THREE.PlaneGeometry(30, 30).rotateX(-Math.PI / 2), matR(M.sand, 6, 6), 0, 0.01, 0, arena, { cast: false });
  add(box(12.4, 0.16, 12.4), std({ map: matR(M.sand, 3, 3).map, roughness: 0.97, color: '#f0e2c0' }), 0, 0.08, 0, arena);
  for (const [x, z, w, d] of [[0, -6.1, 12.4, 0.1], [0, 6.1, 12.4, 0.1], [-6.1, 0, 0.1, 12.4], [6.1, 0, 0.1, 12.4]]) add(box(w, 0.06, d), M.rope, x, 0.19, z, arena, { cast: false });
  for (const s of [-1, 1]) add(box(0.9, 0.02, 0.12), M.white, s * 1.2, 0.17, 0, arena, { cast: false }).rotation.y = Math.PI / 2;
  // maku curtains on posts around (gap at front for the camera)
  const mk = (x, z, ry, L) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; arena.add(g); const cg = new THREE.PlaneGeometry(L, 2.2, Math.ceil(L * 3), 4); const cp = cg.attributes.position; for (let i = 0; i < cp.count; i++) cp.setZ(i, Math.sin(cp.getX(i) * 2.4) * 0.12); cg.computeVertexNormals(); const m = matR(M.cloth, L / 3, 1); add(cg, m, 0, 1.9, 0, g, { cast: false }); for (let k = 0; k <= Math.round(L / 3); k++) add(cyl(0.05, 0.05, 3.2, 8), M.dark, -L / 2 + k * L / Math.round(L / 3), 1.6, 0.05, g); return g; };
  mk(0, -14.5, 0, 28); mk(-14, 0, Math.PI / 2, 28); mk(14, 0, -Math.PI / 2, 28);
  // stands (3 tiers) left and right
  for (const s of [-1, 1]) for (let t = 0; t < 3; t++) add(box(1.4, 0.45, 18), matR(M.cedar, 1, 6), s * (8.6 + t * 1.4), 0.22 + t * 0.45, -1, arena);
  // emperor pavilion
  const pv = new THREE.Group(); pv.position.set(0, 0, -11); arena.add(pv); add(box(7, 1.2, 4.2), M.dark, 0, 0.6, 0, pv); for (let i = 0; i < 5; i++) add(box(2.4, 0.2, 0.6 + i * 0.0), M.dark, 0, 0.1 + i * 0.22, 2.3 + (4 - i) * 0.28, pv);
  add(new THREE.PlaneGeometry(6.6, 4).rotateX(-Math.PI / 2), M.tatami, 0, 1.21, 0, pv, { cast: false }); for (const x of [-3.3, 3.3]) for (const z of [-2, 2]) add(cyl(0.12, 0.12, 3.6, 10), M.red, x, 3.0, z, pv);
  roof(pv, 0, 4.8, 0, 7, 4.4, 2.0, 1.2, 0.6); const scr = add(new THREE.PlaneGeometry(6.4, 2.8), std({ map: (() => { const t = ctex(cv(512, 256, (g, w, h) => { g.fillStyle = '#d8b050'; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,240,180,${0.2 + hash2(i, 1) * 0.3})`; g.fillRect(hash2(i, 2) * w, hash2(i, 3) * h, 30, 20); } g.fillStyle = '#5a7a4a'; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 32) g.lineTo(x, h * 0.6 - Math.sin(x / 50) * 40 - hash2(x, 1) * 20); g.lineTo(w, h); g.fill(); g.fillStyle = '#f2f2f2'; g.beginPath(); g.moveTo(w * 0.3, h * 0.62); g.lineTo(w * 0.45, h * 0.25); g.lineTo(w * 0.6, h * 0.62); g.fill(); }), 1, 1); return t; })(), roughness: 0.6, metalness: 0.2 }), 0, 2.6, -1.95, pv, { cast: false });
  // golden sword on a stand
  const gs = new THREE.Group(); gs.position.set(2.2, 1.2, 0.8); pv.add(gs); add(box(1.4, 0.5, 0.4), M.black, 0, 0.25, 0, gs); for (const s of [-1, 1]) add(box(0.08, 0.4, 0.3), M.black, s * 0.5, 0.65, 0, gs); const blade = add(box(1.6, 0.05, 0.06), M.gold, 0.1, 0.9, 0, gs); add(box(0.34, 0.06, 0.08), std({ color: '#7a2a2a', roughness: 0.6 }), -0.82, 0.9, 0, gs); add(cyl(0.08, 0.08, 0.04, 12), M.gold, -0.62, 0.9, 0, gs).rotation.z = Math.PI / 2; arena.userData.goldSword = gs;
  // nobori banners
  for (const [x, z, c1, c2] of [[-12, -12, '#1f3f8a', '#f2efe6'], [12, -12, '#b8262c', '#f2efe6'], [-12.5, 5, '#2a2a2a', '#e5c158'], [12.5, 5, '#2a6a4a', '#f2efe6'], [-12.5, -4, '#b8262c', '#f2efe6'], [12.5, -4, '#1f3f8a', '#f2efe6']]) { add(cyl(0.06, 0.06, 6, 8), M.dark, x, 3, z, arena); const bg = new THREE.PlaneGeometry(0.9, 3.6, 4, 12); bg.translate(0.5, 0, 0); const bm = add(bg, std({ map: monTex(c1, c2), roughness: 0.85, side: THREE.DoubleSide }), x, 3.8, z, arena, { cast: false }); bm.rotation.y = Math.atan2(-x, -z) + Math.PI / 2; bm.userData.base = bg.attributes.position.array.slice(); banners.push(bm); add(box(1.0, 0.05, 0.05), M.dark, x + 0.5, 5.6, z, arena).rotation.y = bm.rotation.y; }
  // taiko drums by the pavilion + braziers
  for (const s of [-1, 1]) { const tg = new THREE.Group(); tg.position.set(s * 5.2, 0, -9.8); arena.add(tg); add(lathe([[0.55, -0.4], [0.65, 0], [0.55, 0.4]], 24), M.red, 0, 1.0, 0, tg).rotation.x = Math.PI / 2; for (const k of [-1, 1]) add(cyl(0.56, 0.56, 0.02, 24), std({ color: '#efe4c8', roughness: 0.7 }), 0, 1.0, k * 0.41, tg).rotation.x = Math.PI / 2; add(box(1.2, 0.5, 0.8), M.dark, 0, 0.25, 0, tg); }
  for (const [x, z] of [[-7.6, 7.6], [7.6, 7.6]]) lantern(arena, x, z, 1.2);
}
for (const [x, z, s, seed] of [[AR.x - 18, -16, 1.2, 21], [AR.x + 18, -16, 1.2, 22], [AR.x - 20, 6, 1.1, 23], [AR.x + 20, 6, 1.1, 24], [AR.x - 10, -20, 1.0, 25], [AR.x + 10, -20, 1.0, 26]]) sakura(x, z, s * 1.25, seed);
castle(AR.x + 30, -95, 1.4);
add(new THREE.CircleGeometry(24, 48).rotateX(-Math.PI / 2), matR(M.gravel, 6, 6), AR.x, 0.0, 0, scene, { cast: false });
finishTrees();
// distant sakura-colored hills band for depth
for (let i = 0; i < 30; i++) { const a = i / 30 * Math.PI * 2; const x = 100 + Math.cos(a) * 230, z = Math.sin(a) * 200; if (z > 60) continue; const b = add(new THREE.SphereGeometry(1, 12, 8), std({ color: i % 3 ? '#4a6a44' : '#e8b8c8', roughness: 0.95 }), x, 0, z, scene, { cast: false }); b.scale.set(14 + hash2(i, 1) * 10, 8 + hash2(i, 2) * 6, 12); }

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
  koi.forEach((k, i) => { const a = t * (0.25 + i * 0.05) + i * 1.3; k.position.set(17 + Math.cos(a) * (1.4 + i * 0.25) * 1.3, 0.02, -3 + Math.sin(a) * (1.0 + i * 0.15)); k.rotation.y = -a - Math.PI / 2 + Math.sin(t * 6 + i) * 0.15; });
  banners.forEach((b, i) => { const p = b.geometry.attributes.position, B = b.userData.base; for (let k = 0; k < p.count; k++) { const x = B[k * 3], y = B[k * 3 + 1]; p.setZ(k, Math.sin(x * 3 + t * 3 + i + y * 0.8) * 0.12 * x); } p.needsUpdate = true; b.geometry.computeVertexNormals(); });
  M.shoji.emissiveIntensity = S.shojiGlow ?? 0.25; M.paper.emissiveIntensity = S.paperGlow ?? 0.4;
  arena.userData.goldSword.visible = S.goldSword !== false;
};
