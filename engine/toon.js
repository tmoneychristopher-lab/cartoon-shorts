export const INK = "#241726";
export const SKIN = "#ffe2c2";
const WHITE = "#ffffff";
const MOUTH = "#5a1e28";
const TONGUE = "#e86e78";
const SH_SKIN = [
    0.96,
    0.86,
    0.84
];
const SH_CLOTH = [
    0.64,
    0.66,
    0.74
];
const SH_FELT = [
    0.62,
    0.62,
    0.7
];
const rad = (d)=>d * Math.PI / 180;
const clamp = (x, a, b)=>Math.max(a, Math.min(b, x));
export const mul = (c, m)=>{
    const n = parseInt(c.slice(1), 16);
    const ch = (v, k)=>Math.min(255, Math.round(v * k)).toString(16).padStart(2, "0");
    return `#${ch(n >> 16 & 255, m[0])}${ch(n >> 8 & 255, m[1])}${ch(n & 255, m[2])}`;
};
export const shade = (c, k)=>mul(c, [
        k,
        k,
        k
    ]);
export const mix = (a, b, t)=>{
    const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
    const ch = (s)=>Math.round((A >> s & 255) * (1 - t) + (B >> s & 255) * t).toString(16).padStart(2, "0");
    return `#${ch(16)}${ch(8)}${ch(0)}`;
};
const rnd = (seed, k)=>{
    const x = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453;
    return x - Math.floor(x);
};
const rotPts = (pts, a, cx, cy)=>pts.map(([x, y])=>[
            cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a),
            cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)
        ]);
const rotAbout = (q, a, c)=>rotPts([
        q
    ], a, c[0], c[1])[0];
const lerp2 = (a, b, t)=>[
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t
    ];
const curve = (a, k, b, n = 10)=>{
    const c = [
        2 * k[0] - (a[0] + b[0]) / 2,
        2 * k[1] - (a[1] + b[1]) / 2
    ], out = [];
    for(let i = 0; i <= n; i++){
        const t = i / n, s = 1 - t;
        out.push([
            s * s * a[0] + 2 * s * t * c[0] + t * t * b[0],
            s * s * a[1] + 2 * s * t * c[1] + t * t * b[1]
        ]);
    }
    return out;
};
export const RIFLEMAN = {
    jacket: "#357650",
    pants: "#3d4440",
    boots: INK,
    hat: "shako",
    belt: "#f1efe6",
    buttons: "#d9dde0",
    rifle: true
};
export const OFFICER = {
    ...RIFLEMAN,
    hat: "shako_tall",
    buttons: "#e8c45a",
    sash: "#c0353a",
    sword: true,
    moustache: "#4a3020",
    rifle: false,
    belt: null,
    build: "stout"
};
export const KID = {
    jacket: "#f08a2c",
    pants: "#3b5b9a",
    boots: "#f4f1ea",
    hat: "cap",
    cap: "#e2453c",
    build: "kid"
};
export const PARENT = {
    jacket: "#7b5ac9",
    pants: "#3b3f52",
    boots: "#5a3b2a",
    hat: "hair",
    hair: "#5a3b2a"
};
export const SKINS = [
    SKIN,
    "#f5c9a0",
    "#ecd0b6",
    "#c99067"
];
export const soldier = (v = 0, extra = {})=>{
    const o = {
        ...RIFLEMAN,
        skin: SKINS[v % 4]
    };
    if (v % 4 === 1) o.moustache = "#4a3426";
    if (v % 4 === 3) o.moustache = "#2a201a";
    return {
        ...o,
        ...extra
    };
};
export const townsfolk = (v = 0)=>{
    const coats = [
        "#3f6fb5",
        "#8c3b4a",
        "#5d7a3a",
        "#b5653f",
        "#2f5f6a",
        "#7b5ac9"
    ];
    const o = {
        jacket: coats[v % 6],
        pants: "#3b3f52",
        boots: "#4a3426",
        skin: SKINS[v % 4]
    };
    return v % 2 ? {
        ...o,
        hat: "bonnet",
        dress: [
            "#d9a441",
            "#c25a7a",
            "#5a8fc2"
        ][v % 3]
    } : {
        ...o,
        hat: "tophat"
    };
};
export class Pen {
    g;
    ol = 12;
    rot = null;
    constructor(g){
        this.g = g;
    }
    P(x, y) {
        if (!this.rot) return [
            x,
            y
        ];
        const r = this.rot, a = r[0], cx = r[1], cy = r[2], dx = r.length > 3 ? r[3] : 0, dy = r.length > 4 ? r[4] : 0, c = Math.cos(a), s = Math.sin(a);
        return [
            cx + (x - cx) * c - (y - cy) * s + dx,
            cy + (x - cx) * s + (y - cy) * c + dy
        ];
    }
    path(pts, close) {
        const g = this.g;
        g.beginPath();
        pts.forEach((p, i)=>{
            const [x, y] = this.P(p[0], p[1]);
            if (i) g.lineTo(x, y);
            else g.moveTo(x, y);
        });
        if (close) g.closePath();
    }
    poly(pts, fill, ol) {
        const g = this.g, w = ol ?? this.ol;
        this.path(pts, true);
        if (fill) {
            g.fillStyle = fill;
            g.fill();
        }
        if (w) {
            g.lineWidth = w;
            g.strokeStyle = INK;
            g.lineJoin = "round";
            g.stroke();
        }
    }
    ell(cx, cy, rx, ry, fill, ol, a0 = 0, a1 = 360, rot = 0) {
        this.poly(ellPts(cx, cy, rx, ry, a0, a1, rot), fill, ol);
    }
    line(pts, fill, w, ink = true) {
        const g = this.g;
        g.lineCap = "round";
        g.lineJoin = "round";
        if (ink) {
            this.path(pts, false);
            g.strokeStyle = INK;
            g.lineWidth = w + 2 * this.ol * 0.9;
            g.stroke();
        }
        this.path(pts, false);
        g.strokeStyle = fill;
        g.lineWidth = w;
        g.stroke();
    }
    stroke(pts, w, fill = INK) {
        const g = this.g;
        g.lineCap = "round";
        g.lineJoin = "round";
        this.path(pts, false);
        g.strokeStyle = fill;
        g.lineWidth = w;
        g.stroke();
    }
    arc(cx, cy, rx, ry, a0, a1, w, fill = INK) {
        const pts = [];
        for(let i = 0; i <= 24; i++)pts.push([
            cx + rx * Math.cos(rad(a0 + (a1 - a0) * i / 24)),
            cy + ry * Math.sin(rad(a0 + (a1 - a0) * i / 24))
        ]);
        this.stroke(pts, w, fill);
    }
    dot(cx, cy, r, fill = INK) {
        const [x, y] = this.P(cx, cy);
        this.g.beginPath();
        this.g.arc(x, y, r, 0, Math.PI * 2);
        this.g.fillStyle = fill;
        this.g.fill();
    }
    clip(pts, fn) {
        const g = this.g;
        g.save();
        this.path(pts, true);
        g.clip();
        fn();
        g.restore();
    }
    shadedFill(pts, base, shadow, light, R, shift = 0.45, r0 = 1.05, r1 = 1.25) {
        const g = this.g, n = pts.length;
        let cx = 0, cy = 0;
        for (const [x, y] of pts){
            cx += x / n;
            cy += y / n;
        }
        const [gx, gy] = this.P(cx + Math.cos(light) * shift * R, cy + Math.sin(light) * shift * R);
        const gr = g.createRadialGradient(gx, gy, 0, gx, gy, r1 * R);
        gr.addColorStop(0, base);
        gr.addColorStop(r0 / r1, base);
        gr.addColorStop(1, shadow);
        this.path(pts, true);
        g.fillStyle = gr;
        g.fill();
    }
    gradFill(pts, base, shadow, light, flat = 0.22) {
        const g = this.g, dx = Math.cos(light), dy = Math.sin(light), n = pts.length;
        let cx = 0, cy = 0, lo = Infinity, hi = -Infinity;
        for (const [x, y] of pts){
            cx += x / n;
            cy += y / n;
            const d = x * dx + y * dy;
            lo = Math.min(lo, d);
            hi = Math.max(hi, d);
        }
        const dc = cx * dx + cy * dy;
        const [ax, ay] = this.P(cx + dx * (hi - dc), cy + dy * (hi - dc)), [bx, by] = this.P(cx + dx * (lo - dc), cy + dy * (lo - dc));
        const gr = g.createLinearGradient(ax, ay, bx, by);
        gr.addColorStop(0, base);
        gr.addColorStop(flat, base);
        gr.addColorStop(1, shadow);
        this.path(pts, true);
        g.fillStyle = gr;
        g.fill();
    }
    inkRing(pts, w0, thick, k = 0.45, col = INK) {
        const n = pts.length;
        let cx = 0, cy = 0;
        for (const [x, y] of pts){
            cx += x / n;
            cy += y / n;
        }
        const out = [], inn = [];
        pts.forEach((q, i)=>{
            const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
            let nx = b[1] - a[1], ny = a[0] - b[0];
            const l = Math.hypot(nx, ny) || 1;
            nx /= l;
            ny /= l;
            const h = 0.5 * w0 * (1 + k * Math.cos(Math.atan2(q[1] - cy, q[0] - cx) - thick));
            out.push([
                q[0] + nx * h,
                q[1] + ny * h
            ]);
            inn.push([
                q[0] - nx * h,
                q[1] - ny * h
            ]);
        });
        const g = this.g;
        const trace = (r)=>{
            r.forEach(([x0, y0], i)=>{
                const [x, y] = this.P(x0, y0);
                if (i) g.lineTo(x, y);
                else g.moveTo(x, y);
            });
            g.closePath();
        };
        g.beginPath();
        trace(out);
        trace(inn.reverse());
        g.fillStyle = col;
        g.fill("evenodd");
    }
    band(pts, fill, w, rim, cap = "butt") {
        const g = this.g;
        g.lineCap = cap;
        g.lineJoin = "round";
        this.path(pts, false);
        g.strokeStyle = INK;
        g.lineWidth = w + 2 * rim;
        g.stroke();
        this.path(pts, false);
        g.strokeStyle = fill;
        g.lineWidth = w;
        g.stroke();
        g.lineCap = "round";
    }
}
const ellPts = (cx, cy, rx, ry, a0 = 0, a1 = 360, rot = 0, n = 48)=>{
    const r = rad(rot), pts = [];
    for(let i = 0; i <= n; i++){
        const a = rad(a0 + (a1 - a0) * i / n), x = rx * Math.cos(a), y = ry * Math.sin(a);
        pts.push([
            cx + x * Math.cos(r) - y * Math.sin(r),
            cy + x * Math.sin(r) + y * Math.cos(r)
        ]);
    }
    return pts;
};
const rrect = (x0, y0, x1, y1, r, n = 8)=>{
    const pts = [];
    for (const [cx, cy, a] of [
        [
            x1 - r,
            y0 + r,
            -90
        ],
        [
            x1 - r,
            y1 - r,
            0
        ],
        [
            x0 + r,
            y1 - r,
            90
        ],
        [
            x0 + r,
            y0 + r,
            180
        ]
    ])for(let i = 0; i <= n; i++)pts.push([
        cx + r * Math.cos(rad(a + 90 * i / n)),
        cy + r * Math.sin(rad(a + 90 * i / n))
    ]);
    return pts;
};
const taper = (p, a, b, wa, wb, col = INK)=>{
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    p.poly([
        [
            a[0] + nx * wa / 2,
            a[1] + ny * wa / 2
        ],
        [
            b[0] + nx * wb / 2,
            b[1] + ny * wb / 2
        ],
        [
            b[0] - nx * wb / 2,
            b[1] - ny * wb / 2
        ],
        [
            a[0] - nx * wa / 2,
            a[1] - ny * wa / 2
        ]
    ], col, 0);
    p.dot(a[0], a[1], wa / 2, col);
    p.dot(b[0], b[1], wb / 2, col);
};
export const blobPts = (cx, cy, B, n = 72)=>{
    const ph = [
        rnd(B.seed, 11),
        rnd(B.seed, 12),
        rnd(B.seed, 13)
    ].map((v)=>v * Math.PI * 2);
    const pts = [];
    for(let i = 0; i < n; i++){
        const t = i / n * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), e = 2 / (s < 0 ? B.nTop : B.nBot);
        let X = Math.sign(c) * Math.abs(c) ** e;
        const Y = Math.sign(s) * Math.abs(s) ** e;
        X *= (1 + B.egg * Y) * (1 + B.asym * Math.sign(X));
        const r = 1 + B.noise * (Math.cos(2 * t + ph[0]) + 0.7 * Math.cos(3 * t + ph[1]) + 0.5 * Math.cos(4 * t + ph[2]));
        const x = B.a * X * r, y = B.b * Y * r;
        pts.push([
            cx + x * Math.cos(B.rot) - y * Math.sin(B.rot),
            cy + x * Math.sin(B.rot) + y * Math.cos(B.rot)
        ]);
    }
    return pts;
};
export const headBlob = (seed, a = 118, facing = 0)=>({
        a,
        b: a * (0.94 + 0.08 * (rnd(seed, 1) - 0.5)),
        nTop: 1.75 + 0.3 * (rnd(seed, 2) - 0.5),
        nBot: 2.3 + 0.3 * (rnd(seed, 3) - 0.5),
        egg: -0.12 + 0.06 * (rnd(seed, 4) - 0.5),
        asym: (0.06 + 0.04 * rnd(seed, 5)) * (facing || (rnd(seed, 6) < 0.5 ? -1 : 1)),
        rot: rad(8 * (rnd(seed, 7) - 0.5)),
        noise: 0.008,
        seed
    });
export const thickAngle = (light)=>Math.atan2(-Math.sin(light) + 0.8, -Math.cos(light));
const DEF_LIGHT = rad(-120);
const FACE = {
    neutral: {
        eye: [
            "lid",
            "lid"
        ],
        brow: [
            0,
            -1
        ],
        mouth: "dash"
    },
    stern: {
        eye: [
            "lid",
            "lid"
        ],
        brow: [
            3,
            -2
        ],
        mouth: "frown"
    },
    grin: {
        eye: [
            "happy",
            "happy"
        ],
        brow: [
            -3,
            -3
        ],
        mouth: "grin"
    },
    laugh: {
        eye: [
            "squeeze",
            "squeeze"
        ],
        brow: [
            -4,
            -4
        ],
        mouth: "laugh"
    },
    whistle: {
        eye: [
            "dash",
            "dash"
        ],
        brow: [
            -2,
            -4
        ],
        mouth: "o"
    },
    nervous: {
        eye: [
            "small",
            "small"
        ],
        brow: [
            -3,
            2
        ],
        mouth: "wave"
    },
    shock: {
        eye: [
            "shock",
            "shock"
        ],
        brow: [
            -7,
            -6
        ],
        mouth: "O"
    },
    relief: {
        eye: [
            "happy",
            "happy"
        ],
        brow: [
            -2,
            1
        ],
        mouth: "smileWide"
    },
    relief_open: {
        eye: [
            "happy",
            "happy"
        ],
        brow: [
            -2,
            1
        ],
        mouth: "grin"
    },
    dazed: {
        eye: [
            "spiral",
            "spiral"
        ],
        brow: [
            -3,
            2
        ],
        mouth: "wave"
    },
    pained: {
        eye: [
            "squeeze",
            "lid"
        ],
        brow: [
            -3,
            2
        ],
        mouth: "teeth"
    },
    smile: {
        eye: [
            "dot",
            "dot"
        ],
        brow: [
            0,
            -1
        ],
        mouth: "smirk"
    },
    smile_closed: {
        eye: [
            "happy",
            "happy"
        ],
        brow: [
            0,
            -1
        ],
        mouth: "smile"
    },
    lick: {
        eye: [
            "dot",
            "dot"
        ],
        brow: [
            0,
            -1
        ],
        mouth: "lick"
    }
};
const halfLid = (k)=>k === "dot" || k === "small" ? "lid" : k === "lid" ? "slit" : k === "shock" ? "shockHalf" : k;
const eyeKind = (k, lid)=>lid >= 1 && k !== "happy" && k !== "squeeze" && k !== "spiral" ? "dash" : lid > 0 ? halfLid(k) : k;
const lidOf = (b)=>b === true ? 1 : Number(b) || 0;
const eye = (p, kind, x, ey, u, side, look, skin)=>{
    const lx = x + look * 3 * u, lw = 3.8 * u;
    switch(kind){
        case "dot":
            p.ell(lx, ey, 3.8 * u, 5.5 * u, INK, 0);
            break;
        case "small":
            p.ell(lx, ey, 3 * u, 4.4 * u, INK, 0);
            break;
        case "lid":
            p.ell(lx, ey - u, 7 * u, 6 * u, INK, 0, 0, 180);
            p.stroke([
                [
                    x - 9 * u,
                    ey - u
                ],
                [
                    x + 9 * u,
                    ey - u
                ]
            ], lw);
            break;
        case "slit":
            p.ell(lx, ey, 7 * u, 2.6 * u, INK, 0, 0, 180);
            p.stroke([
                [
                    x - 9 * u,
                    ey
                ],
                [
                    x + 9 * u,
                    ey
                ]
            ], lw);
            break;
        case "happy":
            p.arc(x, ey + 3 * u, 8 * u, 6 * u, 200, 340, lw);
            break;
        case "dash":
            p.stroke([
                [
                    x - 8.5 * u,
                    ey
                ],
                [
                    x + 8.5 * u,
                    ey
                ]
            ], lw);
            break;
        case "squeeze":
            p.stroke([
                [
                    x + 6 * u * side,
                    ey - 5 * u
                ],
                [
                    x - 6 * u * side,
                    ey
                ],
                [
                    x + 6 * u * side,
                    ey + 5 * u
                ]
            ], lw);
            break;
        case "shock":
        case "shockHalf":
            p.ell(x, ey, 11 * u, 11 * u, WHITE, 2.6 * u);
            p.dot(lx - side * 1.5 * u, ey + 1.5 * u, 3 * u);
            if (kind === "shockHalf") {
                p.ell(x, ey, 11 * u, 11 * u, skin, 0, 180, 360);
                p.stroke([
                    [
                        x - 11 * u,
                        ey
                    ],
                    [
                        x + 11 * u,
                        ey
                    ]
                ], 2.6 * u);
            }
            break;
        default:
            {
                const s = [];
                for(let t = 1; t < 15; t++)s.push([
                    x + Math.cos(t * 0.9) * t * 0.55 * u,
                    ey + Math.sin(t * 0.9) * t * 0.55 * u
                ]);
                p.stroke(s, 2.4 * u);
            }
    }
};
const dmouth = (p, mx, y, rx, ry, u, tongue = false)=>{
    p.ell(mx, y, rx, ry, MOUTH, 0, 0, 180);
    p.clip([
        [
            mx - rx,
            y
        ],
        [
            mx + rx,
            y
        ],
        [
            mx + rx,
            y + 3 * u
        ],
        [
            mx - rx,
            y + 3 * u
        ]
    ], ()=>p.ell(mx, y, rx, ry, WHITE, 0, 0, 180));
    if (tongue) p.ell(mx + 2 * u, y + 0.62 * ry, 0.4 * rx, 0.28 * ry, TONGUE, 0);
    p.ell(mx, y, rx, ry, null, 3 * u, 0, 180);
};
const mouth = (p, kind, mx, my, u, k = 1)=>{
    const mw = 4 * u;
    switch(kind){
        case "dash":
            p.stroke([
                [
                    mx - 5.5 * u * k,
                    my
                ],
                [
                    mx + 5.5 * u * k,
                    my - 0.8 * u
                ]
            ], mw);
            break;
        case "frown":
            p.arc(mx, my + 3 * u, 6.5 * u * k, 3.5 * u, 200, 340, mw);
            break;
        case "smirk":
            p.arc(mx + u, my - 3 * u, 7 * u * k, 4 * u, 10, 150, mw);
            break;
        case "smile":
            p.arc(mx, my - 3 * u, 8 * u * k, 4.5 * u, 20, 160, mw);
            break;
        case "smileWide":
            p.arc(mx, my - 4 * u, 11 * u * k, 6 * u, 15, 165, mw);
            break;
        case "grin":
            dmouth(p, mx, my - u, 12 * u * k, 8 * u, u);
            break;
        case "laugh":
            dmouth(p, mx, my, 16 * u * k, 11 * u, u, true);
            break;
        case "o":
            p.ell(mx + 4 * u, my, 3.5 * u, 4 * u, MOUTH, 2.8 * u);
            break;
        case "O":
            p.ell(mx, my + 2 * u, 9 * u * k, 11 * u, MOUTH, 3.2 * u);
            break;
        case "wave":
            {
                const s = [];
                for(let i = 0; i <= 12; i++)s.push([
                    mx - 9 * u * k + i * 1.5 * u * k,
                    my + 1.5 * u * Math.sin(i * 1.3)
                ]);
                p.stroke(s, 3 * u);
                break;
            }
        case "teeth":
            p.poly([
                [
                    mx - 12 * u * k,
                    my - 4 * u
                ],
                [
                    mx + 12 * u * k,
                    my - 4 * u
                ],
                [
                    mx + 11 * u * k,
                    my + 4 * u
                ],
                [
                    mx - 11 * u * k,
                    my + 4 * u
                ]
            ], WHITE, 3 * u);
            for (const j of [
                -1,
                0,
                1
            ])p.stroke([
                [
                    mx + j * 6 * u * k,
                    my - 4 * u
                ],
                [
                    mx + j * 6 * u * k,
                    my + 4 * u
                ]
            ], 1.5 * u);
            break;
        case "lick":
            p.arc(mx, my - 3 * u, 8 * u * k, 4.5 * u, 20, 160, mw);
            p.ell(mx + 6 * u * k, my + 3 * u, 3.6 * u, 4.6 * u, TONGUE, 2.4 * u);
            break;
    }
};
const faceFront = (p, cx, cy, W, expr, facing, look, lid, brim, skin, moustache, stout = false)=>{
    const u = W / 100, F = FACE[expr], fx = cx + 7 * u * facing;
    const ex = (F.eye[0] === "shock" ? 12 : 13) * u, ey = cy;
    for (const side of [
        -1,
        1
    ]){
        const x = fx + side * ex;
        const kind = eyeKind(F.eye[(facing ? side === facing : side > 0) ? 1 : 0], lid);
        eye(p, kind, x, ey, u, side, look, skin);
        const [dI, dO] = F.brow, by = ey - (brim ? 17 : 20) * u;
        if (kind === "shock" || kind === "shockHalf") p.arc(x, by - 6 * u, 9 * u, 3 * u, 200, 340, 4 * u);
        else taper(p, [
            x - side * 8.5 * u,
            by + dI * u
        ], [
            x + side * 8.5 * u,
            by + dO * u
        ], 5 * u, 2.5 * u);
    }
    const mx = cx + 8 * u * facing, my = cy + 20 * u;
    mouth(p, F.mouth, mx, my, u);
    if (moustache) for (const s of [
        -1,
        1
    ])taper(p, [
        mx + s * 1.5 * u,
        cy + 12.5 * u
    ], [
        mx + s * (stout ? 19 : 15) * u,
        cy + (stout ? 10.5 : 15) * u
    ], stout ? 5.5 * u : 4.5 * u, 1.6 * u, moustache);
    if (expr === "nervous") p.ell(cx + 40 * u * (facing || 1), cy - 22 * u, 3 * u, 5 * u, "#9fd4ff", 2 * u);
};
const faceSide = (p, hx, hy, W, expr, lid, brim, skin, moustache, stout = false)=>{
    const u = W / 100, F = FACE[expr], ex = hx + 27 * u, ey = hy;
    const kind = eyeKind(F.eye[1], lid);
    eye(p, kind, ex, ey, u, 1, 0.6, skin);
    const by = ey - (brim ? 17 : 20) * u, [dI, dO] = F.brow;
    if (kind === "shock" || kind === "shockHalf") p.arc(ex, by - 6 * u, 9 * u, 3 * u, 200, 340, 4 * u);
    else taper(p, [
        ex + 8 * u,
        by + dI * u
    ], [
        ex - 7 * u,
        by - u + dO * u
    ], 5 * u, 2.5 * u);
    p.stroke([
        [
            hx + 44 * u,
            hy + 4 * u
        ],
        [
            hx + 47.5 * u,
            hy + 9 * u
        ],
        [
            hx + 43 * u,
            hy + 10 * u
        ]
    ], 3 * u);
    mouth(p, F.mouth, hx + 33 * u, hy + 21 * u, u, 0.62);
    if (moustache) taper(p, [
        hx + 41 * u,
        hy + 13.5 * u
    ], [
        hx + 25 * u,
        hy + (stout ? 11.5 : 16) * u
    ], stout ? 5.5 * u : 4.5 * u, 1.6 * u, moustache);
    if (expr === "nervous") p.ell(hx - 30 * u, hy - 24 * u, 3 * u, 5 * u, "#9fd4ff", 2 * u);
};
const BONNET = "#e9cf8f", BONNET_BRIM = "#d6b46a";
const hatBehind = (p, o, H, cx, hc, light, thick, ow, side)=>{
    if (o.hat !== "bonnet") return;
    const bb = blobPts(cx - (side ? 12 : 0) * (H.a / 50), hc - 0.07 * 2 * H.b, {
        ...H,
        a: H.a * 1.17,
        b: H.b * 1.13,
        asym: 0,
        egg: 0.04,
        seed: H.seed + 3
    });
    p.shadedFill(bb, BONNET, mul(BONNET, SH_CLOTH), light, H.a * 1.17);
    p.inkRing(bb, ow * 0.85, thick);
};
const hatOn = (p, o, hp, H, cx, hc, light, seed, facing, side)=>{
    const W = 2 * H.a, HH = 2 * H.b, u = W / 100, crown = hc - H.b, ow = 0.85 * 5 * u;
    const a = H.rot + rad(4 * (rnd(seed, 20) - 0.5));
    const R = (pts)=>rotPts(pts, a, cx, hc);
    const sag = (yb, wb)=>{
        const base = [];
        for(let i = 0; i <= 12; i++){
            const t = i / 12;
            base.push([
                cx + wb * (2 * t - 1),
                yb + 3 * u * (1 - (2 * t - 1) ** 2)
            ]);
        }
        return base;
    };
    if (o.hat === "shako" || o.hat === "shako_tall") {
        const tall = o.hat === "shako_tall", yb = crown + 0.25 * HH, ht = (tall ? 0.66 : 0.56) * HH, wb = 46 * u, wt = 52 * u;
        const body = R([
            ...sag(yb, wb).reverse(),
            [
                cx - wt,
                yb - ht
            ],
            [
                cx + wt,
                yb - ht
            ]
        ]);
        p.shadedFill(body, "#3a3d47", "#24262d", light, wt, 0.4);
        if (tall) p.clip(body, ()=>p.band(R([
                [
                    cx - wt - 5 * u,
                    yb - ht + 0.07 * HH
                ],
                [
                    cx + wt + 5 * u,
                    yb - ht + 0.07 * HH
                ]
            ]), "#e8c45a", 0.06 * HH, 1.5 * u));
        p.poly(body, null, ow);
        const deg = a * 180 / Math.PI;
        if (side) {
            p.poly(R([
                [
                    cx + 36 * u,
                    yb - 1 * u
                ],
                [
                    cx + 60 * u,
                    yb + 8 * u
                ],
                [
                    cx + 34 * u,
                    yb + 6 * u
                ]
            ]), "#16171b", 2.5 * u);
            const [tx, ty] = R([
                [
                    cx + 24 * u,
                    yb - ht - 6 * u
                ]
            ])[0];
            p.ell(tx, ty, 7 * u, 7 * u, "#2b7a4b", 2.5 * u);
        } else {
            const [px, py] = R([
                [
                    cx + 3 * u * facing,
                    yb + 3 * u
                ]
            ])[0];
            p.ell(px, py, 34 * u, 0.045 * HH, "#16171b", 2.5 * u, 0, 180, deg);
            const [bx, by] = R([
                [
                    cx,
                    yb - 0.45 * ht
                ]
            ])[0];
            p.ell(bx, by, 7 * u, 6 * u, tall ? "#e8c45a" : "#c9ccd2", 2 * u, 0, 360, deg);
            p.arc(bx, by, 3.5 * u, 2.8 * u, 200, 500, 1.6 * u);
            const [tx, ty] = R([
                [
                    cx,
                    yb - ht - 6 * u
                ]
            ])[0];
            p.ell(tx, ty, 7 * u, 7 * u, "#2b7a4b", 2.5 * u);
        }
    } else if (o.hat === "cap" || o.hat === "hair") {
        const cut = crown + (o.hat === "cap" ? 0.3 : 0.42) * HH;
        const keep = (x, y)=>y < cut || side && o.hat === "hair" && x < cx - 6 * u && y < hc + 0.42 * H.b;
        const n = hp.length, startIdx = Math.max(0, hp.findIndex(([x, y], i)=>keep(x, y) && !keep(hp[(i + n - 1) % n][0], hp[(i + n - 1) % n][1])));
        const arc = [
            ...hp.slice(startIdx),
            ...hp.slice(0, startIdx)
        ].filter(([x, y])=>keep(x, y)).map(([x, y])=>[
                cx + (x - cx) * 1.03,
                hc + (y - hc) * 1.03
            ]);
        if (arc.length < 3) return;
        if (o.hat === "hair") {
            const [x0, y0] = arc[arc.length - 1], [x1, y1] = arc[0];
            for(let i = 1; i < 6; i++)arc.push([
                x0 + (x1 - x0) * i / 6,
                y0 + (y1 - y0) * i / 6 + (i % 2 ? 4 * u : 0)
            ]);
        }
        const col = o.hat === "cap" ? o.cap : o.hair;
        p.shadedFill(arc, col, mul(col, SH_FELT), light, H.a, 0.35);
        p.poly(arc, null, ow);
        if (o.hat === "hair") {
            const s = side ? -1 : facing || 1;
            p.stroke([
                [
                    cx + s * 10 * u,
                    cut - 30 * u
                ],
                [
                    cx + s * 2 * u,
                    cut - 12 * u
                ]
            ], 1.2 * u);
        }
        if (o.hat === "cap") {
            const deg = a * 180 / Math.PI;
            if (side) p.poly(R([
                [
                    cx + 40 * u,
                    cut - 2 * u
                ],
                [
                    cx + 74 * u,
                    cut + 4 * u
                ],
                [
                    cx + 40 * u,
                    cut + 6 * u
                ]
            ]), shade(col, 0.8), ow);
            else {
                const s = facing || (rnd(seed, 21) < 0.5 ? -1 : 1), [px, py] = R([
                    [
                        cx + s * 4 * u,
                        cut + 1.5 * u
                    ]
                ])[0];
                p.ell(px, py, 32 * u, 0.06 * HH, shade(col, 0.8), ow, 0, 180, deg);
            }
        }
    } else if (o.hat === "tophat") {
        const yb = crown + 0.22 * HH, ht = 0.8 * HH, wb = 0.31 * W, wt = 0.33 * W, col = "#2e2a36";
        const body = R([
            ...sag(yb, wb).reverse(),
            [
                cx - wt,
                yb - ht
            ],
            [
                cx + wt,
                yb - ht
            ]
        ]);
        p.shadedFill(body, col, mul(col, SH_FELT), light, wt, 0.4);
        p.clip(body, ()=>p.band(R([
                [
                    cx - wt - 4 * u,
                    yb - 0.13 * HH
                ],
                [
                    cx + wt + 4 * u,
                    yb - 0.13 * HH
                ]
            ]), shade(o.jacket, 0.9), 0.14 * HH, 0.8 * u));
        p.poly(body, null, ow);
        const [bx, by] = R([
            [
                cx,
                yb + 1 * u
            ]
        ])[0];
        p.ell(bx, by, 0.45 * W, 0.05 * HH, "#1d1b22", ow, 0, 360, a * 180 / Math.PI);
    } else if (o.hat === "bonnet") {
        const [bx, by] = R([
            [
                cx + (side ? 6 * u : 0),
                crown + 0.16 * HH
            ]
        ])[0];
        p.arc(bx, by, 0.5 * W, 0.2 * HH, 200, 340, 7 * u, BONNET_BRIM);
        p.arc(bx, by, 0.5 * W + 3.5 * u, 0.2 * HH + 3.5 * u, 200, 340, 1.2 * u);
        const cy = hc + H.b * 0.98;
        p.stroke([
            [
                cx - 14 * u,
                cy - 4 * u
            ],
            [
                cx,
                cy + 2 * u
            ],
            [
                cx + 14 * u,
                cy - 4 * u
            ]
        ], 2 * u, BONNET_BRIM);
    }
};
const BUILD = {
    adult: {
        a: 118,
        torso: 1.1,
        legs: 1.4,
        tw: 0.8
    },
    stout: {
        a: 118,
        torso: 1.15,
        legs: 1.32,
        tw: 0.92
    },
    kid: {
        a: 112,
        torso: 0.85,
        legs: 1.0,
        tw: 0.72
    }
};
const footStroke = (p, a, b, w, col)=>{
    if (col !== INK) p.stroke([
        a,
        b
    ], w + 3, INK);
    p.stroke([
        a,
        b
    ], w, col);
};
export const bodyFront = (p, o, opts)=>{
    const { phase = 0, expr = "neutral", mode = "march", look = 0, blink = false, lift = 60, prop = null, tilt = 0, headTilt = 0, wave, light = DEF_LIGHT, facing = 0, seed = 1 } = opts;
    const Bd = BUILD[o.build ?? "adult"], skin = o.skin ?? SKIN, two = Math.PI * 2, lid = lidOf(blink);
    const H = headBlob(seed, Bd.a, facing), W = 2 * H.a, HH = 2 * H.b, u = W / 100;
    const tall = (1 + Bd.torso + Bd.legs) * HH, sole = 975;
    const bob = mode === "march" ? 0.025 * tall * Math.cos(2 * two * phase) : mode === "stroll" ? 0.015 * tall * Math.cos(2 * two * phase) : 0;
    const torsoBot = mode === "sit" ? sole - 0.2 * HH : sole - Bd.legs * HH + bob;
    const chin = torsoBot - Bd.torso * HH, hc = chin - H.b, crown = hc - H.b, hipY = torsoBot - 0.12 * HH;
    const thick = thickAngle(light), ow = 5 * u;
    const legCol = mix(o.pants, INK, 0.55), armCol = mix(o.jacket, INK, 0.5), footCol = o.boots;
    const legW = 5.8 * u, footW = 7.5 * u;
    p.rot = null;
    if (mode === "sit") {
        for (const side of [
            -1,
            1
        ]){
            const h = [
                300 + side * 15 * u,
                hipY
            ], k = [
                300 + side * 36 * u,
                hipY + 0.2 * HH
            ], f = [
                300 + side * 44 * u,
                sole - 8 * u
            ];
            p.stroke(curve(h, k, f), legW, legCol);
            footStroke(p, [
                f[0] - side * 2 * u,
                f[1]
            ], [
                f[0] + side * 12 * u,
                f[1] - 5 * u
            ], footW, footCol);
        }
    } else if (mode === "fall") {
        const legs = [
            [
                [
                    300 - 15 * u,
                    hipY
                ],
                [
                    300 - 46 * u,
                    hipY + 0.5 * HH
                ],
                [
                    300 - 70 * u,
                    hipY + 0.72 * HH
                ]
            ],
            [
                [
                    300 + 15 * u,
                    hipY
                ],
                [
                    300 + 50 * u,
                    hipY + 0.45 * HH
                ],
                [
                    300 + 76 * u,
                    hipY + 0.22 * HH
                ]
            ]
        ];
        legs.forEach(([h, k, f], i)=>{
            p.stroke(curve(h, k, f), legW, legCol);
            footStroke(p, f, [
                f[0] + (i ? 14 : -14) * u,
                f[1] + (i ? -6 : 4) * u
            ], footW, footCol);
        });
    } else if (o.dress) {
        for (const side of [
            -1,
            1
        ]){
            const fx = 300 + side * 12 * u, fy = sole - 4 * u;
            p.stroke([
                [
                    fx,
                    sole - 0.4 * HH
                ],
                [
                    fx + side * u,
                    fy
                ]
            ], legW, legCol);
            footStroke(p, [
                fx - side * 3 * u,
                fy
            ], [
                fx + side * 12 * u,
                fy + u
            ], footW, footCol);
        }
    } else {
        const L = mode === "march" ? lift * 1.25 : mode === "stroll" ? lift * 0.55 : 0;
        for (const [side, ph] of [
            [
                -1,
                0
            ],
            [
                1,
                0.5
            ]
        ]){
            const up = Math.max(0, Math.sin(two * (phase + ph))) * L;
            const hx = 300 + side * 15 * u, fx = 300 + side * 22 * u, fy = sole - 4 * u - up;
            const k = [
                (hx + fx) / 2 + side * (1.5 * u + up * 0.16),
                (hipY + fy) / 2 - up * 0.08
            ];
            p.stroke(curve([
                hx,
                hipY
            ], k, [
                fx,
                fy
            ]), legW, legCol);
            footStroke(p, [
                fx - side * 3 * u,
                fy
            ], [
                fx + side * 13 * u,
                fy + 0.5 * u
            ], footW, footCol);
        }
    }
    const sway = mode === "march" ? 1.6 * Math.sin(two * phase) : mode === "stroll" ? 1.0 * Math.sin(two * phase) : 0;
    const A = tilt + sway;
    p.rot = A ? [
        rad(A),
        300,
        hipY
    ] : null;
    const dress = !!o.dress && mode !== "sit" && mode !== "fall";
    const T = {
        a: Bd.tw / 2 * W / 1.06,
        b: 0.5 * (torsoBot - (chin - 0.25 * HH)),
        nTop: 2.2,
        nBot: 2.6,
        egg: o.build === "stout" ? 0.17 : 0.12,
        asym: 0.04 * facing,
        rot: 0,
        noise: 0.006,
        seed: seed + 7
    };
    const tcx = 300 + 3 * u * facing, tcy = torsoBot - T.b, tp = blobPts(tcx, tcy, T);
    const sh = (side)=>[
            tcx + side * 0.85 * T.a,
            chin + 0.12 * HH
        ];
    const hang = (side, fwd)=>{
        const S = sh(side), ex = tcx + side * (1.12 * T.a + 4 * u);
        const hx = ex + side * 3 * u - side * 6 * u * Math.max(0, fwd) + side * 4 * u * Math.max(0, -fwd);
        return [
            S,
            [
                ex,
                S[1] + 0.48 * HH
            ],
            [
                hx,
                chin + 1.04 * HH - Math.abs(fwd) * 9 * u
            ]
        ];
    };
    const sw = mode === "march" || mode === "stroll" ? Math.sin(two * phase) : 0;
    const R0 = [
        300 + 47 * u,
        torsoBot + 0.12 * HH
    ], R1 = [
        300 + 64 * u,
        crown - 0.32 * HH
    ];
    const rifle = !!o.rifle && (mode === "march" || mode === "stand" || mode === "stroll");
    const arms = [];
    if (mode === "sit") for (const side of [
        -1,
        1
    ])arms.push({
        pts: [
            sh(side),
            [
                tcx + side * (1.1 * T.a + 6 * u),
                sh(side)[1] + 0.4 * HH
            ],
            [
                tcx + side * (1.2 * T.a + 10 * u),
                torsoBot + 0.04 * HH
            ]
        ],
        front: false
    });
    else if (mode === "fall") for (const side of [
        -1,
        1
    ])arms.push({
        pts: [
            sh(side),
            [
                tcx + side * (1.15 * T.a + 12 * u),
                sh(side)[1] - 0.25 * HH
            ],
            [
                tcx + side * (1.3 * T.a + 24 * u),
                sh(side)[1] - 0.68 * HH
            ]
        ],
        front: false
    });
    else {
        arms.push({
            pts: prop === "shako" ? hang(-1, 0) : hang(-1, -sw),
            front: false
        });
        if (rifle) {
            const G = lerp2(R0, R1, 0.1);
            arms.push({
                pts: [
                    sh(1),
                    [
                        tcx + 1.12 * T.a + 5 * u,
                        sh(1)[1] + 0.45 * HH
                    ],
                    G
                ],
                front: false
            });
        } else if (wave !== undefined) {
            const S = sh(1);
            arms.push({
                pts: [
                    S,
                    [
                        tcx + 1.1 * T.a + 10 * u + 3 * u * wave,
                        S[1] - 0.22 * HH
                    ],
                    [
                        tcx + 1.18 * T.a + 16 * u + 12 * u * wave,
                        S[1] - 0.6 * HH
                    ]
                ],
                front: false
            });
        } else if (prop === "icecream") {
            const S = sh(1);
            arms.push({
                pts: [
                    S,
                    [
                        tcx + 1.05 * T.a + 4 * u,
                        S[1] + 0.45 * HH
                    ],
                    [
                        tcx + 0.5 * T.a,
                        S[1] + 0.4 * HH
                    ]
                ],
                front: true
            });
        } else if (Array.isArray(prop)) {
            const S = sh(1), k = clamp(prop[1], 0, 1);
            const E = lerp2([
                tcx + 1.1 * T.a + 10 * u,
                S[1] - 0.15 * HH
            ], [
                tcx + 1.2 * T.a + 10 * u,
                S[1] + 0.3 * HH
            ], k);
            const Hd = lerp2([
                tcx + 1.15 * T.a + 14 * u,
                S[1] - 0.55 * HH
            ], [
                tcx + 1.45 * T.a + 22 * u,
                S[1] + 0.35 * HH
            ], k);
            arms.push({
                pts: [
                    S,
                    E,
                    Hd
                ],
                front: true
            });
        } else arms.push({
            pts: hang(1, sw),
            front: false
        });
    }
    const drawArm = (a)=>{
        p.stroke(curve(a.pts[0], a.pts[1], a.pts[2]), 5.2 * u, armCol);
        p.dot(a.pts[2][0], a.pts[2][1], 5.5 * u);
    };
    if (rifle) {
        p.band([
            R0,
            R1
        ], "#7a4b2a", 5 * u, 1.5 * u, "round");
        p.band([
            lerp2(R0, R1, 0.6),
            R1
        ], "#8d949c", 2.4 * u, 1.2 * u, "round");
    }
    if (o.sword && mode !== "sit") {
        const s0 = [
            tcx - 0.75 * T.a,
            torsoBot - 0.2 * HH
        ];
        p.band([
            s0,
            [
                s0[0] - Math.sin(rad(25)) * 0.8 * HH,
                s0[1] + Math.cos(rad(25)) * 0.8 * HH
            ]
        ], "#c9ccd2", 3 * u, 1.2 * u, "round");
    }
    for (const a of arms)if (!a.front) drawArm(a);
    if (dress) {
        const D = {
            a: 0.5 * W * 0.98,
            b: 0.5 * (sole - 0.35 * HH - (chin - 0.2 * HH)),
            nTop: 2.0,
            nBot: 3.0,
            egg: 0.35,
            asym: 0.03 * facing,
            rot: 0,
            noise: 0.006,
            seed: seed + 9
        };
        const dp = blobPts(300, sole - 0.35 * HH - D.b, D);
        p.gradFill(dp, o.dress, mul(o.dress, SH_CLOTH), light);
        p.inkRing(dp, ow, thick);
        const Sw = {
            a: 0.37 * W,
            b: 0.3 * HH,
            nTop: 2.2,
            nBot: 2.4,
            egg: 0.1,
            asym: 0,
            rot: 0,
            noise: 0.006,
            seed: seed + 8
        };
        const sp = blobPts(300, chin + 0.12 * HH, Sw);
        p.gradFill(sp, o.jacket, mul(o.jacket, SH_CLOTH), light);
        p.inkRing(sp, ow * 0.9, thick);
    } else {
        p.gradFill(tp, o.jacket, mul(o.jacket, SH_CLOTH), light);
        p.clip(tp, ()=>{
            if (o.belt) {
                for (const s of [
                    -1,
                    1
                ])p.band([
                    [
                        tcx - s * 0.75 * T.a,
                        chin - 0.05 * HH
                    ],
                    [
                        tcx + s * 0.8 * T.a,
                        torsoBot - 0.1 * HH
                    ]
                ], o.belt, 5.5 * u, 1.8 * u);
                const xc = tcx + 0.025 * T.a, yc = chin - 0.05 * HH + (torsoBot - 0.1 * HH - (chin - 0.05 * HH)) * (0.75 / 1.55);
                p.poly([
                    [
                        xc - 3.5 * u,
                        yc - 3.5 * u
                    ],
                    [
                        xc + 3.5 * u,
                        yc - 3.5 * u
                    ],
                    [
                        xc + 3.5 * u,
                        yc + 3.5 * u
                    ],
                    [
                        xc - 3.5 * u,
                        yc + 3.5 * u
                    ]
                ], "#d9dde0", 1.5 * u);
            }
            if (o.sash) p.band([
                [
                    tcx - 1.3 * T.a,
                    torsoBot - 0.32 * HH
                ],
                [
                    tcx + 1.3 * T.a,
                    torsoBot - 0.32 * HH
                ]
            ], o.sash, 0.13 * HH, 1.8 * u);
            for(let i = 0; i < 4; i++){
                const y = chin + 0.12 * HH + i * 0.2 * HH;
                if (o.sash && Math.abs(y - (torsoBot - 0.32 * HH)) < 0.08 * HH) continue;
                p.dot(tcx + 2 * u * facing, y, 2.2 * u + 0.8 * u, INK);
                p.dot(tcx + 2 * u * facing, y, 2.2 * u, o.buttons ?? shade(o.jacket, 0.7));
            }
        });
        if (o.sash) {
            const s = facing || 1;
            p.poly([
                [
                    tcx + s * 0.55 * T.a,
                    torsoBot - 0.3 * HH
                ],
                [
                    tcx + s * 0.75 * T.a,
                    torsoBot + 0.05 * HH
                ],
                [
                    tcx + s * 0.45 * T.a,
                    torsoBot + 0.02 * HH
                ]
            ], o.sash, 1.6 * u);
        }
        p.inkRing(tp, ow, thick);
    }
    for (const a of arms)if (a.front) {
        drawArm(a);
        const [hx, hy] = a.pts[2];
        if (prop === "icecream") {
            p.poly([
                [
                    hx - 8 * u,
                    hy - 12 * u
                ],
                [
                    hx + 8 * u,
                    hy - 12 * u
                ],
                [
                    hx,
                    hy + 7 * u
                ]
            ], "#e0a35a", 1.8 * u);
            p.ell(hx, hy - 19 * u, 11 * u, 10 * u, "#f7c6d9", 2.2 * u);
            p.dot(hx, hy, 5.5 * u);
        } else if (Array.isArray(prop)) {
            const ang = rad(-70 + 105 * clamp(prop[1], 0, 1));
            const Rh = (pts)=>rotPts(pts, ang, hx, hy);
            p.band(Rh([
                [
                    hx,
                    hy + 12 * u
                ],
                [
                    hx,
                    hy - 44 * u
                ]
            ]), "#8a5a34", 5 * u, 1.5 * u, "round");
            p.poly(Rh([
                [
                    hx - 12 * u,
                    hy - 58 * u
                ],
                [
                    hx + 20 * u,
                    hy - 58 * u
                ],
                [
                    hx + 20 * u,
                    hy - 42 * u
                ],
                [
                    hx - 12 * u,
                    hy - 42 * u
                ]
            ]), "#7d848c", 2.2 * u);
            p.dot(hx, hy, 5.5 * u);
        }
    }
    if (prop === "shako") {
        const [hx, hy] = arms[0].pts[2];
        p.poly([
            [
                hx - 14 * u,
                hy + 3 * u
            ],
            [
                hx + 14 * u,
                hy + 3 * u
            ],
            [
                hx + 16 * u,
                hy + 30 * u
            ],
            [
                hx - 16 * u,
                hy + 30 * u
            ]
        ], "#3a3d47", 2.2 * u);
        p.ell(hx, hy + 31 * u, 3.5 * u, 3.5 * u, "#2b7a4b", 1.5 * u);
        p.dot(hx, hy, 5.5 * u);
    }
    const Ah = A + headTilt, [cpx, cpy] = rotAbout([
        300,
        chin
    ], rad(A), [
        300,
        hipY
    ]);
    p.rot = Ah ? [
        rad(Ah),
        300,
        chin,
        cpx - 300,
        cpy - chin
    ] : null;
    hatBehind(p, o, H, 300, hc, light, thick, ow, false);
    const hp = blobPts(300, hc, H);
    p.shadedFill(hp, skin, mul(skin, SH_SKIN), light, H.a);
    p.inkRing(hp, ow, thick);
    hatOn(p, o, hp, H, 300, hc, light, seed, facing, false);
    const brim = !!o.hat && o.hat !== "hair" && o.hat !== "bonnet" && o.hat !== "cap";
    faceFront(p, 300, hc, W, expr, facing, look, lid, brim, skin, o.moustache, o.build === "stout");
    p.rot = null;
};
const ik = (hip, ank, l1, l2)=>{
    const dx = ank[0] - hip[0], dy = ank[1] - hip[1], d = clamp(Math.hypot(dx, dy), 1, l1 + l2 - 0.01);
    const A = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), k = Math.atan2(dy, dx) - A;
    return [
        hip[0] + l1 * Math.cos(k),
        hip[1] + l1 * Math.sin(k)
    ];
};
const SWING_HIP = 733;
export const bodySide = (p, o, opts)=>{
    const { phase = 0, expr = "neutral", mode = "march", blink = false, stomp = 1, pose = 0, stride = 1, light = DEF_LIGHT, seed = 1 } = opts;
    const Bd = BUILD[o.build ?? "adult"], skin = o.skin ?? SKIN, two = Math.PI * 2, lid = lidOf(blink);
    const H = {
        ...headBlob(seed, Bd.a, 1),
        asym: 0.12,
        rot: rad(3 + 3 * (rnd(seed, 7) - 0.5))
    };
    const W = 2 * H.a, HH = 2 * H.b, u = W / 100, sole = 975, ankY = sole - 4 * u;
    const thick = thickAngle(light), ow = 5 * u;
    const legLen = (Bd.legs + 0.12) * HH - 4 * u, l1 = legLen / 2, l2 = legLen / 2;
    const nearCol = mix(o.pants, INK, 0.55), farCol = mix(o.pants, INK, 0.75), footCol = o.boots;
    const legs = [];
    let hipY = ankY - legLen * 0.995, lean = 0, nearFwd = 0;
    if (mode === "march") {
        const S = 370 * stride, liftH = Math.max(22, 40 + 70 * (stomp - 1));
        const st = (ph)=>{
            const c = ((phase + ph) % 1 + 1) % 1;
            if (c < 0.5) {
                const s = c / 0.5;
                return {
                    x: S / 2 - S * s,
                    h: 0,
                    stance: true,
                    s
                };
            }
            const s = (c - 0.5) / 0.5;
            return {
                x: -S / 2 + S * s - S / Math.PI * Math.sin(2 * Math.PI * s),
                h: liftH * Math.sin(Math.PI * s),
                stance: false,
                s
            };
        };
        const nL = st(0), fL = st(0.5), stance = nL.stance ? nL : fL;
        const Leff = legLen * (1 - 0.035 * Math.sin(Math.PI * stance.s));
        hipY = ankY - Math.sqrt(Math.max(1, Leff * Leff - stance.x * stance.x));
        for (const [L, near] of [
            [
                fL,
                false
            ],
            [
                nL,
                true
            ]
        ])legs.push({
            ank: [
                300 + L.x,
                ankY - L.h
            ],
            pitch: L.stance ? 0 : rad(35 * Math.sin(Math.PI * L.s) * (1 - 1.6 * L.s)),
            near
        });
        lean = 4 + 3 * Math.cos(2 * two * phase);
        nearFwd = nL.x / (S / 2);
    } else if (mode === "push") {
        hipY = ankY - 0.87 * legLen;
        legs.push({
            ank: [
                300 - 0.5 * legLen,
                ankY
            ],
            pitch: rad(-8),
            near: false
        }, {
            ank: [
                300 + 0.32 * legLen,
                ankY
            ],
            pitch: 0,
            near: true
        });
        lean = 14 * pose;
    } else if (mode === "swing") {
        hipY = SWING_HIP;
        const a = rad(60 * pose);
        for (const [dx, near] of [
            [
                -6,
                false
            ],
            [
                0,
                true
            ]
        ]){
            const knee = [
                300 + l1 * 0.98 + dx * u,
                hipY + 6 * u
            ];
            legs.push({
                ank: [
                    knee[0] + l2 * Math.sin(a),
                    knee[1] + l2 * Math.cos(a)
                ],
                pitch: -a * 0.5,
                near
            });
        }
    } else {
        legs.push({
            ank: [
                300 - 4 * u,
                ankY
            ],
            pitch: 0,
            near: false
        }, {
            ank: [
                300 + 4 * u,
                ankY
            ],
            pitch: 0,
            near: true
        });
    }
    const torsoBot = hipY + 0.12 * HH, chin = torsoBot - Bd.torso * HH, hc = chin - H.b, crown = hc - H.b, hip = [
        300,
        hipY
    ];
    p.rot = null;
    for (const L of legs){
        const knee = mode === "swing" ? [
            300 + l1 * 0.98 + (L.near ? 0 : -6 * u),
            hipY + 6 * u
        ] : ik(hip, L.ank, l1, l2);
        const hp0 = [
            300 + (L.near ? 0 : -5 * u),
            hipY
        ];
        p.stroke([
            hp0,
            knee,
            L.ank
        ], 5.8 * u, L.near ? nearCol : farCol);
        const c = Math.cos(L.pitch), s = Math.sin(L.pitch);
        footStroke(p, [
            L.ank[0] - 3 * u * c,
            L.ank[1] - 3 * u * s
        ], [
            L.ank[0] + 13 * u * c,
            L.ank[1] + 13 * u * s + 0.5 * u
        ], 7.5 * u, L.near ? footCol : footCol === INK ? INK : shade(footCol, 0.82));
    }
    p.rot = lean ? [
        rad(lean),
        300,
        hipY
    ] : null;
    const T = {
        a: (o.build === "stout" ? 0.36 : 0.31) * W,
        b: 0.5 * (torsoBot - (chin - 0.25 * HH)),
        nTop: 2.2,
        nBot: 2.5,
        egg: 0.1,
        asym: 0.06,
        rot: 0,
        noise: 0.006,
        seed: seed + 7
    };
    const tcx = 300 + 2 * u, tcy = torsoBot - T.b, tp = blobPts(tcx, tcy, T);
    const armCol = mix(o.jacket, INK, 0.5), farArm = mix(o.jacket, INK, 0.68);
    const S = [
        tcx + 0.05 * T.a,
        chin + 0.14 * HH
    ], aLen = 0.95 * HH;
    const swingArm = (ang)=>{
        const e = [
            S[0] + Math.sin(ang) * aLen * 0.5,
            S[1] + Math.cos(ang) * aLen * 0.5
        ], a2 = ang + rad(16) * Math.sign(ang || 1);
        return [
            S,
            e,
            [
                e[0] + Math.sin(a2) * aLen * 0.5,
                e[1] + Math.cos(a2) * aLen * 0.5
            ]
        ];
    };
    const rifle = !!o.rifle && (mode === "march" || mode === "stand");
    const B0 = [
        tcx + 0.72 * T.a,
        chin + 0.58 * HH
    ], B1 = [
        tcx - 0.95 * T.a - 22 * u,
        crown - 0.4 * HH
    ];
    let near, far;
    if (mode === "swing") {
        near = [
            S,
            [
                S[0] + 12 * u,
                S[1] - 0.16 * HH
            ],
            [
                300 + 6 * u,
                chin - 0.3 * HH
            ]
        ];
        far = [
            S,
            [
                S[0] + 8 * u,
                S[1] - 0.18 * HH
            ],
            [
                300 + 2 * u,
                chin - 0.36 * HH
            ]
        ];
    } else if (mode === "push") {
        const reach = 0.55 * HH + 0.45 * HH * pose;
        let hN = [
            S[0] + reach,
            S[1] + 0.06 * HH
        ];
        if (opts.hand) {
            const th = -rad(lean), dx = opts.hand[0] - 300, dy = opts.hand[1] - hipY;
            const tg = [
                300 + dx * Math.cos(th) - dy * Math.sin(th),
                hipY + dx * Math.sin(th) + dy * Math.cos(th)
            ];
            hN = [
                hN[0] + (tg[0] - hN[0]) * pose,
                hN[1] + (tg[1] - hN[1]) * pose
            ];
        }
        near = [
            S,
            [
                (S[0] + hN[0]) / 2,
                (S[1] + hN[1]) / 2 + 0.06 * HH
            ],
            hN
        ];
        far = [
            S,
            [
                (S[0] + hN[0]) / 2 - 4 * u,
                (S[1] + hN[1]) / 2 - 0.02 * HH
            ],
            [
                hN[0] - 6 * u,
                hN[1] - 0.08 * HH
            ]
        ];
    } else if (rifle) {
        near = [
            S,
            [
                S[0] - 4 * u,
                S[1] + 0.42 * HH
            ],
            B0
        ];
        far = mode === "march" ? swingArm(rad(30) * nearFwd) : swingArm(0);
    } else {
        near = swingArm(rad(-30) * nearFwd);
        far = mode === "march" ? swingArm(rad(30) * nearFwd) : null;
    }
    if (far) {
        p.stroke(curve(far[0], far[1], far[2]), 5.2 * u, farArm);
        p.dot(far[2][0], far[2][1], 5.5 * u);
    }
    p.gradFill(tp, o.jacket, mul(o.jacket, SH_CLOTH), light);
    p.clip(tp, ()=>{
        if (o.belt) p.band([
            [
                tcx - 0.65 * T.a,
                chin - 0.05 * HH
            ],
            [
                tcx + 0.75 * T.a,
                torsoBot - 0.1 * HH
            ]
        ], o.belt, 5.5 * u, 1.8 * u);
        if (o.sash) p.band([
            [
                tcx - 1.3 * T.a,
                torsoBot - 0.32 * HH
            ],
            [
                tcx + 1.3 * T.a,
                torsoBot - 0.32 * HH
            ]
        ], o.sash, 0.13 * HH, 1.8 * u);
        if (!o.dress) for(let i = 0; i < 3; i++){
            const y = chin + 0.16 * HH + i * 0.24 * HH;
            p.dot(tcx + 0.8 * T.a, y, 3 * u, INK);
            p.dot(tcx + 0.8 * T.a, y, 2.2 * u, o.buttons ?? shade(o.jacket, 0.7));
        }
    });
    p.inkRing(tp, ow, thick);
    if (rifle) {
        p.band([
            B0,
            B1
        ], "#7a4b2a", 5 * u, 1.5 * u, "round");
        p.band([
            lerp2(B0, B1, 0.6),
            B1
        ], "#8d949c", 2.4 * u, 1.2 * u, "round");
    }
    p.stroke(curve(near[0], near[1], near[2]), 5.2 * u, armCol);
    p.dot(near[2][0], near[2][1], 5.5 * u);
    const hx = 300 + 4 * u;
    hatBehind(p, o, H, hx, hc, light, thick, ow, true);
    const hp = blobPts(hx, hc, H);
    p.shadedFill(hp, skin, mul(skin, SH_SKIN), light, H.a);
    p.inkRing(hp, ow, thick);
    hatOn(p, o, hp, H, hx, hc, light, seed, 1, true);
    const brim = !!o.hat && o.hat !== "hair" && o.hat !== "bonnet" && o.hat !== "cap";
    faceSide(p, hx, hc, W, expr, lid, brim, skin, o.moustache, o.build === "stout");
    p.rot = null;
};
export const swingKid = (p, o, kick, expr, light = DEF_LIGHT, blink = 0)=>{
    const rope = 1830, k = 1.1, HH = 2 * headBlob(5, BUILD[o.build ?? "adult"].a, 1).b;
    const seat = rope + 18, x0 = 150, x1 = 550;
    p.line([
        [
            350,
            20
        ],
        [
            x0 + 16,
            seat + 4
        ]
    ], "#a07a4c", 10);
    p.poly(rrect(x0, seat, x1, seat + 36, 10), "#b5653f", 9);
    const g = p.g;
    g.save();
    g.translate(350 - 300 * k, rope + 18 - (SWING_HIP + 0.12 * HH) * k);
    g.scale(k, k);
    bodySide(new Pen(g), o, {
        expr,
        mode: "swing",
        pose: kick,
        light,
        seed: 5,
        blink
    });
    g.restore();
    p.line([
        [
            350,
            20
        ],
        [
            x1 - 16,
            seat + 4
        ]
    ], "#a07a4c", 10);
};
export const fxNote = (p, kind, col = "#1f2a44")=>{
    p.ell(70, 200, 46, 34, col, 8, 0, 360, -20);
    p.stroke([
        [
            110,
            190
        ],
        [
            110,
            40
        ]
    ], 14);
    if (kind === 0) p.poly([
        [
            110,
            40
        ],
        [
            170,
            70
        ],
        [
            170,
            110
        ],
        [
            110,
            82
        ]
    ], col, 8);
    else {
        p.ell(150, 170, 40, 30, col, 8, 0, 360, -20);
        p.stroke([
            [
                186,
                160
            ],
            [
                186,
                20
            ]
        ], 14);
        p.poly([
            [
                110,
                40
            ],
            [
                186,
                20
            ],
            [
                186,
                50
            ],
            [
                110,
                70
            ]
        ], col, 8);
    }
};
export const fxBurst = (p, t, col = "#fff3b0", rays = 10, r0 = 40, r1 = 230)=>{
    const c = 250, e = 1 - (1 - t) ** 3;
    for(let i = 0; i < rays; i++){
        const a = rad(i * 360 / rays + 7 * (i % 2)), ra = r0 + (r1 - r0) * e * (0.75 + 0.25 * (i % 2));
        p.poly([
            [
                c + r0 * 0.5 * Math.cos(a + 0.18),
                c + r0 * 0.5 * Math.sin(a + 0.18)
            ],
            [
                c + ra * Math.cos(a),
                c + ra * Math.sin(a)
            ],
            [
                c + r0 * 0.5 * Math.cos(a - 0.18),
                c + r0 * 0.5 * Math.sin(a - 0.18)
            ]
        ], col, Math.max(3, 8 * (1 - t)));
    }
    if (t < 0.5) p.ell(c, c, r0 * (1.4 - t), r0 * (1.4 - t), WHITE, 8);
};
export const fxSplash = (p, t)=>{
    const c = 400, size = 800, rise = Math.sin(Math.min(1, t * 1.3) * Math.PI);
    const blue = "#bfe8ff", deep = "#6cc0f0";
    if (rise > 0.02) {
        const pts = [];
        for(let i = 0; i < 19; i++){
            const h = (i % 2 ? 260 : 130) * rise * (0.7 + 0.3 * Math.sin(i * 1.7));
            pts.push([
                c - 330 + 660 * i / 18,
                size - 120 - h
            ]);
        }
        p.poly([
            ...pts,
            [
                c + 330,
                size - 90
            ],
            [
                c - 330,
                size - 90
            ]
        ], blue, 10);
        p.ell(c, size - 100, 360, 46, deep, 10);
    }
    for(let i = 0; i < 8; i++){
        const a = rad(200 + i * 18), d = 120 + 380 * t, y = size - 160 + d * Math.sin(a) + 520 * t * t, r = 26 * (1 - t) + 6;
        if (t > 0.08 && y < size - 40) p.ell(c + d * Math.cos(a), y, r, r * 1.25, blue, 7);
    }
};
export const fxPuff = (p, t)=>{
    for(let i = 0; i < 5; i++){
        const a = rad(160 + i * 55), d = 40 + 70 * t, r = (34 + 20 * (i % 2)) * (1 - 0.6 * t);
        p.ell(150 + d * Math.cos(a), 180 + d * 0.45 * Math.sin(a), r, r * 0.8, `rgba(238,225,205,${(1 - t).toFixed(3)})`, 0);
    }
};
export const fxStars = (p, t)=>{
    for(let i = 0; i < 4; i++){
        const a = t * Math.PI * 2 + i * Math.PI / 2, x = 210 + 150 * Math.cos(a), y = 110 + 40 * Math.sin(a), pts = [];
        for(let k = 0; k < 10; k++){
            const r = k % 2 ? 14 : 34, b = rad(k * 36 - 90);
            pts.push([
                x + r * Math.cos(b),
                y + r * Math.sin(b)
            ]);
        }
        p.poly(pts, "#ffd84a", 6);
    }
};
export const fxCreak = (p, t)=>{
    const j = 6 * Math.sin(t * 40);
    for (const a of [
        -30,
        0,
        30
    ]){
        const b = rad(a - 90);
        p.stroke([
            [
                150 + 70 * Math.cos(b) + j,
                230 + 70 * Math.sin(b)
            ],
            [
                150 + 100 * Math.cos(b) + 10 + j,
                230 + 100 * Math.sin(b)
            ],
            [
                150 + 130 * Math.cos(b) + j,
                230 + 130 * Math.sin(b)
            ]
        ], 10);
    }
};
export const fxRing = (p, t)=>{
    const g = p.g;
    for(let k = 0; k < 3; k++){
        const u = t - k * 0.22;
        if (u <= 0 || u >= 1) continue;
        g.beginPath();
        g.ellipse(300, 300, 60 + 230 * u, 60 + 230 * u, 0, 0, Math.PI * 2);
        g.strokeStyle = k === 0 ? "#f6fcff" : "#cfe8fa";
        g.lineWidth = 9 * (1 - u) + 3;
        g.stroke();
    }
};
export const fxSign = (p)=>{
    const g = p.g, RED = "#d42f2f";
    p.poly(rrect(14, 14, 686, 506, 40), "#f6ecd2", 0);
    p.poly(rrect(14, 14, 686, 506, 40), null, 14);
    p.poly(rrect(70, 352, 630, 384, 8), "#8a5a3a", 9);
    g.beginPath();
    g.moveTo(112, 470);
    g.quadraticCurveTo(350, 300, 588, 470);
    g.strokeStyle = INK;
    g.lineWidth = 16;
    g.lineCap = "round";
    g.stroke();
    for (const x of [
        88,
        612
    ])p.poly(rrect(x - 16, 384, x + 16, 470, 4), "#8a5a3a", 9);
    for (const x of [
        150,
        278,
        406,
        534
    ]){
        p.poly(rrect(x - 30, 150, x + 30, 214, 14), "#357650", 9);
        p.stroke([
            [
                x - 8,
                210
            ],
            [
                x + 34,
                262
            ],
            [
                x + 46,
                338
            ]
        ], 15, INK);
        p.stroke([
            [
                x + 6,
                210
            ],
            [
                x - 12,
                274
            ],
            [
                x - 36,
                336
            ]
        ], 15, INK);
        p.poly(rrect(x + 30, 330, x + 74, 350, 9), INK, 0);
        p.poly(rrect(x - 52, 328, x - 8, 348, 9), INK, 0);
    }
    for (const [a, b] of [
        [
            [
                96,
                70
            ],
            [
                604,
                452
            ]
        ],
        [
            [
                604,
                70
            ],
            [
                96,
                452
            ]
        ]
    ]){
        p.stroke([
            a,
            b
        ], 58, "#ffffff");
        p.stroke([
            a,
            b
        ], 42, RED);
    }
};
export const fxCloud = (p, seed)=>{
    const blobs = [
        [
            150,
            190,
            80
        ],
        [
            250,
            150,
            105
        ],
        [
            360,
            160,
            95
        ],
        [
            450,
            195,
            70
        ],
        [
            300,
            210,
            90
        ]
    ];
    for (const [x, y, r] of blobs)p.ell(x + seed * 37 % 20 - 10, y, r, r * 0.8, "#ffffff", 0);
    p.ell(300, 235, 230, 40, "#ffffff", 0);
};
export const fxShadow = (p, col)=>{
    const g = p.g;
    g.fillStyle = WHITE;
    g.fillRect(0, 0, 128, 256);
    g.save();
    g.filter = "blur(9px)";
    const lg = g.createLinearGradient(0, 205, 0, 22);
    lg.addColorStop(0, mix(col, WHITE, 0.08));
    lg.addColorStop(0.55, mix(col, WHITE, 0.3));
    lg.addColorStop(1, mix(col, WHITE, 0.85));
    g.fillStyle = lg;
    g.beginPath();
    g.moveTo(40, 205);
    g.bezierCurveTo(36, 120, 46, 50, 64, 30);
    g.bezierCurveTo(82, 50, 92, 120, 88, 205);
    g.closePath();
    g.fill();
    g.fillStyle = col;
    g.beginPath();
    g.ellipse(64, 205, 30, 17, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
};
export const fxContact = (p, col)=>{
    const g = p.g;
    g.fillStyle = WHITE;
    g.fillRect(0, 0, 128, 128);
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [r, k] of [
        [
            0,
            0
        ],
        [
            0.32,
            0.02
        ],
        [
            0.5,
            0.22
        ],
        [
            0.66,
            0.58
        ],
        [
            0.82,
            0.88
        ],
        [
            1,
            1
        ]
    ])gr.addColorStop(r, mix(col, WHITE, k));
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
};
export const fxPlank = (p)=>{
    p.poly(rrect(14, 30, 306, 78, 10), "#a8744a", 9);
    p.line([
        [
            40,
            46
        ],
        [
            150,
            44
        ],
        [
            270,
            50
        ]
    ], "#7d5234", 4);
    p.line([
        [
            60,
            62
        ],
        [
            200,
            64
        ],
        [
            284,
            60
        ]
    ], "#7d5234", 4);
    p.dot(36, 54, 5, INK);
    p.dot(284, 54, 5, INK);
};
export const fxDrum = (p)=>{
    p.poly(rrect(40, 70, 220, 190, 16), "#f1ece0", 9);
    p.poly(rrect(32, 58, 228, 86, 12), "#c9373a", 8);
    p.poly(rrect(32, 176, 228, 204, 12), "#c9373a", 8);
    p.line([
        [
            52,
            88
        ],
        [
            82,
            172
        ],
        [
            112,
            88
        ],
        [
            142,
            172
        ],
        [
            172,
            88
        ],
        [
            202,
            172
        ]
    ], INK, 6);
    p.ell(130, 58, 98, 18, "#f7f3ea", 8);
};
export const fxBlob = (p, col)=>{
    const g = p.g;
    g.fillStyle = WHITE;
    g.fillRect(0, 0, 128, 128);
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [r, k] of [
        [
            0,
            0
        ],
        [
            0.5,
            0.04
        ],
        [
            0.64,
            0.18
        ],
        [
            0.76,
            0.42
        ],
        [
            0.87,
            0.72
        ],
        [
            0.95,
            0.92
        ],
        [
            1,
            1
        ]
    ])gr.addColorStop(r, mix(col, WHITE, k));
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
};

// ---------------- Ricks Clips style character renderer — LOCKED STYLE (matched to Ricks Clips frames) ----------------
// White round head (slightly wider than tall), THICK near-black brown brush outline heavier at the bottom (~6% of head width),
// pear-shaped pill body with clothes painted on, chunky brown limbs with small dark hands, small dark shoe ovals,
// big expressive face: dark oval / dash / ring / half-lid / >< eyes, thick arched brows high on the forehead,
// wide dark D-grin with a white tooth row, heavy frowns. Hats sit on the crown so the brows always show.
// Units: head radius = 100. Origin = between the feet on the ground (0, 0); pose "sit" origin = the seat. Up is negative y.
// Usage: rick(ctx2d, outfitObject, { pose, expr, look, L, R, propL, propR, headTilt }) after ctx.translate(x, y) + ctx.scale(s, s).

const LINE = "#2e211d", HEAD = "#f8f6f2", HEAD_SH = "#d8d1c8", LW = 6;
const D2R = Math.PI / 180;
const mulc = (hex, k) => { const n = parseInt(hex.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v, i) => Math.max(0, Math.min(255, Math.round(v * (Array.isArray(k) ? k[i] : k))))); return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join(""); };

// path helpers
const P = (g, pts, close = true) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); };
const fillLine = (g, fill, lw = LW, col = LINE) => { if (fill) { g.fillStyle = fill; g.fill(); } if (lw) { g.lineWidth = lw; g.strokeStyle = col; g.lineJoin = "round"; g.lineCap = "round"; g.stroke(); } };
const ell = (g, x, y, rx, ry, fill, lw = LW, rot = 0) => { g.beginPath(); g.ellipse(x, y, Math.abs(rx), Math.abs(ry), rot, 0, Math.PI * 2); fillLine(g, fill, lw); };
const line = (g, pts, lw = LW, col = LINE) => { P(g, pts, false); g.lineWidth = lw; g.strokeStyle = col; g.lineCap = "round"; g.lineJoin = "round"; g.stroke(); };
const qc = (a, c, b, n = 14) => { const o = []; for (let i = 0; i <= n; i++) { const t = i / n, s = 1 - t; o.push([s * s * a[0] + 2 * s * t * c[0] + t * t * b[0], s * s * a[1] + 2 * s * t * c[1] + t * t * b[1]]); } return o; };
const sup = (cx, cy, rx, ry, nT = 2.6, nB = 2.6, n = 64) => { const o = []; for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), e = 2 / (s < 0 ? nT : nB); o.push([cx + rx * Math.sign(c) * Math.abs(c) ** e, cy + ry * Math.sign(s) * Math.abs(s) ** e]); } return o; };
const clip = (g, pts, fn) => { g.save(); P(g, pts); g.clip(); fn(); g.restore(); };
const softShade = (g, pts, cx, cy, r, base, sh) => { const gr = g.createRadialGradient(cx - 0.35 * r, cy - 0.4 * r, 0.1 * r, cx, cy, 1.25 * r); gr.addColorStop(0, base); gr.addColorStop(0.62, base); gr.addColorStop(1, sh); P(g, pts); g.fillStyle = gr; g.fill(); };


const inkRing = (g, pts, w0 = 7, k = 0.6, ang = Math.PI * 0.32, col = LINE) => {
  const n = pts.length; let cx = 0, cy = 0; for (const [x, y] of pts) { cx += x / n; cy += y / n; }
  const out = [], inn = [];
  pts.forEach((q, i) => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n]; let nx = b[1] - a[1], ny = a[0] - b[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    const h = 0.5 * w0 * (1 + k * Math.cos(Math.atan2(q[1] - cy, q[0] - cx) - ang)) * (1 + 0.08 * Math.sin(i * 1.7));
    out.push([q[0] + nx * h, q[1] + ny * h]); inn.push([q[0] - nx * h, q[1] - ny * h]); });
  g.beginPath(); out.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); inn.reverse().forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
  g.fillStyle = col; g.fill("evenodd");
};
// tapered brush stroke for limbs
const limbStroke = (g, pts, w0, w1, col = LINE) => { const n = pts.length; for (let i = 0; i < n - 1; i++) { const t = i / (n - 1); line(g, [pts[i], pts[i + 1]], w0 + (w1 - w0) * t, col); } };

// ---------- faces (measured from his close-ups; units: head radius 100) ----------
const FC = "#2b1f1c";
const EYES = {
  dot: (g, x, y) => ell(g, x, y, 8, 12.5, FC, 0),
  dash: (g, x, y) => line(g, [[x - 15, y], [x + 15, y]], 8, FC),
  ring: (g, x, y) => { ell(g, x, y, 18, 18, "#fff", 6); ell(g, x, y, 5, 5, FC, 0); },
  half: (g, x, y, s) => { g.save(); g.beginPath(); g.rect(x - 20, y - 2, 40, 30); g.clip(); ell(g, x, y - 1, 10, 11, FC, 0); g.restore(); line(g, [[x - 13, y - 2], [x + 13, y - 2]], 6, FC); },
  smug: (g, x, y, s) => { g.save(); g.beginPath(); g.rect(x - 20, y, 40, 30); g.clip(); ell(g, x + 2, y + 1, 10, 9, FC, 0); g.restore(); line(g, qc([x - 14, y + 2], [x, y - 3], [x + 14, y + 1]), 6, FC); },
  happy: (g, x, y) => line(g, qc([x - 15, y + 5], [x, y - 11], [x + 15, y + 5]), 7.5, FC),
  wink: (g, x, y) => line(g, qc([x - 14, y - 2], [x, y + 8], [x + 14, y - 2]), 7.5, FC),
  chev: (g, x, y, s) => line(g, [[x + 13 * s, y - 10], [x - 11 * s, y], [x + 13 * s, y + 10]], 7.5, FC),
};
// brow: [innerDy, outerDy, arch] ; arched thick strokes well above the eyes
const FACES = {
  neutral:   { eyes: ["dot", "dot"],   brows: [[0, 0, 6], [0, 0, 6]],       mouth: "small" },
  grin:      { eyes: ["dot", "dot"],   brows: [[-4, -2, 9], [-4, -2, 9]],   mouth: "grin" },
  beam:      { eyes: ["dash", "dash"], brows: [[-6, -4, 9], [-6, -4, 9]],   mouth: "grin" },
  smile:     { eyes: ["dot", "dot"],   brows: [[-3, -1, 7], [-3, -1, 7]],   mouth: "smile" },
  smugsmile: { eyes: ["happy", "happy"], brows: [[-4, -2, 7], [-4, -2, 7]], mouth: "smile" },
  smirk:     { eyes: ["smug", "smug"], brows: [[3, -1, 4], [-6, -10, 8]],   mouth: "smirk" },
  sly:       { eyes: ["smug", "dot"],  brows: [[6, 0, 3], [-8, -12, 9]],    mouth: "smirk" },
  bored:     { eyes: ["dash", "dash"], brows: [[-2, 0, 7], [-2, 0, 7]],     mouth: "flat" },
  sleepy:    { eyes: ["dash", "dash"], brows: [[2, 4, 3], [2, 4, 3]],       mouth: "tiny" },
  stern:     { eyes: ["half", "half"], brows: [[8, -3, 2], [8, -3, 2]],     mouth: "frown" },
  angry:     { eyes: ["half", "half"], brows: [[12, -6, 0], [12, -6, 0]],   mouth: "tinyfrown" },
  shock:     { eyes: ["ring", "ring"], brows: [[-10, -8, 8], [-10, -8, 8]], mouth: "o" },
  nervous:   { eyes: ["ring", "ring"], brows: [[-12, 2, 4], [-12, 2, 4]],   mouth: "squiggle", sweat: true },
  think:     { eyes: ["dot", "dot"],   brows: [[-8, 0, 6], [4, -6, 6]],     mouth: "tinyfrown" },
  laugh:     { eyes: ["chev", "chev"], brows: [[-6, -4, 8], [-6, -4, 8]],   mouth: "open" },
  wink:      { eyes: ["wink", "dot"],  brows: [[0, -2, 7], [-6, -8, 9]],    mouth: "grin" },
};
const RMOUTH = {
  small: (g, x, y) => line(g, [[x - 9, y + 2], [x + 9, y + 2]], 6.5, FC),
  tiny: (g, x, y) => line(g, [[x - 5, y + 4], [x + 6, y + 2]], 6, FC),
  flat: (g, x, y) => line(g, [[x - 14, y + 4], [x + 14, y + 3]], 6.5, FC),
  smile: (g, x, y) => line(g, qc([x - 30, y - 6], [x, y + 18], [x + 30, y - 6]), 7, FC),
  smirk: (g, x, y) => line(g, qc([x - 22, y + 6], [x + 4, y + 12], [x + 26, y - 6]), 7, FC),
  frown: (g, x, y) => line(g, qc([x - 30, y + 18], [x, y - 12], [x + 30, y + 18]), 7.5, FC),
  tinyfrown: (g, x, y) => { P(g, [...qc([x - 12, y + 8], [x, y - 2], [x + 12, y + 8]), ...qc([x + 12, y + 8], [x, y + 4], [x - 12, y + 8])]); fillLine(g, FC, 5, FC); },
  o: (g, x, y) => ell(g, x, y + 8, 11, 13, FC, 0),
  squiggle: (g, x, y) => { const p = []; for (let i = 0; i <= 10; i++) p.push([x - 10 + i * 2, y + 6 + 2.6 * Math.sin(i * 1.6)]); line(g, p, 4.5, FC); },
  grin: (g, x, y) => { const top = qc([x - 50, y - 8], [x, y + 4], [x + 50, y - 8], 18), bot = qc([x + 50, y - 8], [x, y + 60], [x - 50, y - 8], 18);
    P(g, [...top, ...bot]); fillLine(g, FC, 0);
    g.save(); P(g, [...top, ...bot]); g.clip(); g.fillStyle = "#ffffff"; for (let i = -3; i <= 3; i++) { const tx = x + i * 13; g.fillRect(tx - 5, y - 10, 10, 14); } g.restore();
    P(g, [...top, ...bot]); fillLine(g, null, 6, FC); },
  open: (g, x, y) => { const top = qc([x - 42, y - 6], [x, y + 2], [x + 42, y - 6], 18), bot = qc([x + 42, y - 6], [x, y + 80], [x - 42, y - 6], 18);
    P(g, [...top, ...bot]); fillLine(g, FC, 0); g.save(); P(g, [...top, ...bot]); g.clip(); g.fillStyle = "#fff"; for (let i = -2; i <= 2; i++) g.fillRect(x + i * 12 - 5, y - 10, 10, 13); ell(g, x + 4, y + 34, 18, 10, "#d8566a", 0); g.restore(); P(g, [...top, ...bot]); fillLine(g, null, 6, FC); },
};
const face = (g, cx, cy, expr, look = 0, o = {}) => {
  const F = FACES[expr] ?? FACES.neutral, ey = cy - 10, ex = 27, lx = look * 8;
  [-1, 1].forEach((s, i) => {
    const ek = o.blink && !['dash', 'happy', 'chev', 'wink'].includes(F.eyes[i]) ? 'dash' : F.eyes[i];
    EYES[ek](g, cx + s * ex + lx, ey, s);
    if (!o.noBrows) { const [di, dout, arch] = F.brows[i], by = ey - 38, a = [cx + s * 12 + lx, by + di], b = [cx + s * 46 + lx, by + dout];
      line(g, qc(a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - arch], b), 7.5, o.browCol ?? FC); }
  });
  if (o.kohl) for (const s of [-1, 1]) { const x = cx + s * ex + lx; line(g, [[x + s * 12, ey + 3], [x + s * 30, ey - 6]], 4.5, FC); line(g, [[x - s * 10, ey + 15], [x + s * 6, ey + 16]], 3, FC); }
  if (F.sweat) { P(g, [[cx + 62, cy - 52], [cx + 54, cy - 36], [cx + 62, cy - 28], [cx + 70, cy - 36]]); fillLine(g, "#8fd0f5", 3.5, FC); }
  const mx = cx + lx * 0.6, my = cy + 28;
  if (o.moustache) { for (const s of [-1, 1]) { P(g, [...qc([mx + s * 2, my - 12], [mx + s * 22, my - 18], [mx + s * 34, my - 2]), ...qc([mx + s * 34, my - 2], [mx + s * 38, my - 14], [mx + s * 30, my - 16]), [mx + s * 36, my - 12], ...qc([mx + s * 30, my - 6], [mx + s * 16, my - 4], [mx + s * 2, my - 4])]); fillLine(g, o.moustache, 3, FC); } }
  RMOUTH[o.talk ? (o.talk > 0.5 ? 'o' : 'small') : F.mouth](g, mx, my + (o.moustache ? 4 : 0));
  if (o.goatee) { P(g, [[mx - 9, my + 18], [mx + 9, my + 18], [mx + 5, my + 38], [mx, my + 44], [mx - 5, my + 38]]); fillLine(g, o.goatee, 3, FC); }
};

// ---------- hats & hair ----------
const HATS = {
  cap: (g, cx, cy, o) => { const c = o.hatCol ?? "#d9433a"; g.save(); g.translate(cx, cy); g.rotate(-7 * D2R);
    const dome = [[-80, -60], ...qc([-80, -60], [-88, -132], [0, -132]), ...qc([0, -132], [88, -132], [80, -60]), ...qc([80, -60], [0, -78], [-80, -60])];
    softShade(g, dome, 0, -100, 90, c, mulc(c, 0.7)); clip(g, dome, () => { for (const dx of [-38, 0, 38]) { g.setLineDash([6, 5]); line(g, qc([dx * 0.15, -128], [dx * 1.05, -112], [dx * 1.5, -66]), 2.6, mulc(c, 1.35)); g.setLineDash([]); line(g, qc([dx * 0.15, -128], [dx * 1.05, -112], [dx * 1.5, -66]), 2, mulc(c, 0.62)); } });
    inkRing(g, dome, 9, 0.3, Math.PI * 0.5, FC); ell(g, 0, -131, 9, 6, mulc(c, 0.85), 4);
    const vis = [...qc([-70, -70], [0, -82], [78, -70]), ...qc([78, -70], [10, -40], [-70, -70])];
    softShade(g, vis, 0, -64, 70, mulc(c, 0.9), mulc(c, 0.65)); g.setLineDash([6, 5]); line(g, qc([-56, -66], [8, -52], [64, -66]), 2.4, mulc(c, 1.35)); g.setLineDash([]); inkRing(g, vis, 8, 0.3, Math.PI * 0.5, FC); g.restore(); },
  hair: (g, cx, cy, o) => { const c = o.hair ?? "#3a2a22"; const pts = [...qc([cx - 99, cy - 10], [cx - 112, cy - 120], [cx - 10, cy - 116]), ...qc([cx - 10, cy - 116], [cx + 108, cy - 118], [cx + 99, cy - 20]), ...qc([cx + 99, cy - 20], [cx + 70, cy - 64], [cx + 20, cy - 66]), ...qc([cx + 20, cy - 66], [cx - 40, cy - 48], [cx - 58, cy - 74]), ...qc([cx - 58, cy - 74], [cx - 80, cy - 40], [cx - 99, cy - 10])]; softShade(g, pts, cx, cy - 70, 100, c, mulc(c, 0.7)); P(g, pts); fillLine(g, null); line(g, qc([cx - 30, cy - 100], [cx + 20, cy - 108], [cx + 60, cy - 90]), 4, mulc(c, 1.5)); },
  fedora: (g, cx, cy, o) => { const c = o.hatCol ?? "#3e3943", b = o.band ?? "#7c2630"; g.save(); g.translate(cx, cy - 18); g.rotate(-6 * D2R); const cr = [[-92, -48], ...qc([-92, -48], [-96, -150], [-60, -150]), ...qc([-60, -150], [0, -134], [60, -150]), ...qc([60, -150], [96, -150], [92, -48])]; softShade(g, cr, 0, -100, 100, c, mulc(c, 0.7)); clip(g, cr, () => { g.fillStyle = b; g.fillRect(-120, -82, 240, 30); line(g, [[-120, -82], [120, -82]], 2.5); }); P(g, cr); fillLine(g, null); line(g, qc([-40, -136], [0, -124], [40, -136]), 3, mulc(c, 0.6)); const br = [...qc([-150, -44], [0, -70], [150, -50]), ...qc([150, -50], [0, -14], [-150, -44])]; softShade(g, br, 0, -40, 150, mulc(c, 1.05), mulc(c, 0.72)); P(g, br); fillLine(g, null); g.restore(); },
  hardhat: (g, cx, cy, o) => { const c = o.hatCol ?? "#f5c02e"; const d = [[cx - 102, cy - 30], ...qc([cx - 102, cy - 30], [cx - 104, cy - 140], [cx, cy - 138]), ...qc([cx, cy - 138], [cx + 104, cy - 140], [cx + 102, cy - 30])]; softShade(g, d, cx, cy - 90, 100, c, mulc(c, [0.8, 0.7, 0.55])); clip(g, d, () => { g.fillStyle = mulc(c, [1.04, 1.02, 0.86]); g.fillRect(cx - 14, cy - 150, 28, 130); }); P(g, d); fillLine(g, null); P(g, [[cx - 122, cy - 32], [cx + 122, cy - 32], [cx + 116, cy - 16], [cx - 116, cy - 16]]); fillLine(g, mulc(c, 0.9)); },
  straw: (g, cx, cy, o) => { const c = "#e9c86f"; const br = sup(cx, cy - 40, 172, 30, 2, 2); softShade(g, br, cx, cy - 40, 170, c, mulc(c, [0.8, 0.72, 0.6])); clip(g, br, () => { for (let i = -10; i <= 10; i++) line(g, [[cx + i * 18, cy - 70], [cx + i * 22, cy - 10]], 1.6, "#c99b42"); }); P(g, br); fillLine(g, null); const cr = [[cx - 82, cy - 46], ...qc([cx - 82, cy - 46], [cx - 84, cy - 132], [cx, cy - 130]), ...qc([cx, cy - 130], [cx + 84, cy - 132], [cx + 82, cy - 46])]; softShade(g, cr, cx, cy - 90, 90, c, mulc(c, [0.8, 0.72, 0.6])); clip(g, cr, () => { g.fillStyle = "#c0392b"; g.fillRect(cx - 100, cy - 78, 200, 22); }); P(g, cr); fillLine(g, null); },
  pilot: (g, cx, cy, o) => { const c = "#28324f"; const top = [[cx - 92, cy - 40], [cx - 118, cy - 112], ...qc([cx - 118, cy - 112], [cx, cy - 140], [cx + 118, cy - 112]), [cx + 92, cy - 40]]; softShade(g, top, cx, cy - 90, 110, c, mulc(c, 0.7)); P(g, top); fillLine(g, null); P(g, [[cx - 94, cy - 64], [cx + 94, cy - 64], [cx + 92, cy - 40], [cx - 92, cy - 40]]); fillLine(g, "#1a2238"); line(g, [[cx - 90, cy - 58], [cx + 90, cy - 58]], 3.5, "#e5c158"); P(g, [...qc([cx - 80, cy - 42], [cx, cy - 52], [cx + 80, cy - 42]), ...qc([cx + 80, cy - 42], [cx, cy - 14], [cx - 80, cy - 42])]); fillLine(g, "#14182a"); ell(g, cx, cy - 92, 10, 10, "#e5c158", 3); for (const s of [-1, 1]) { P(g, [[cx + s * 8, cy - 96], [cx + s * 40, cy - 104], [cx + s * 34, cy - 88], [cx + s * 8, cy - 86]]); fillLine(g, "#e5c158", 2.5); } },
  beanie: (g, cx, cy, o) => { const c = o.hatCol ?? "#c0392b"; const d = [[cx - 101, cy - 34], ...qc([cx - 101, cy - 34], [cx - 104, cy - 150], [cx, cy - 146]), ...qc([cx, cy - 146], [cx + 104, cy - 150], [cx + 101, cy - 34])]; softShade(g, d, cx, cy - 90, 100, c, mulc(c, 0.7)); clip(g, d, () => { for (let i = -6; i <= 6; i++) line(g, [[cx + i * 16, cy - 40], [cx + i * 13, cy - 150]], 2, mulc(c, 0.8)); }); P(g, d); fillLine(g, null); P(g, sup(cx, cy - 40, 106, 20, 2.2, 2.2)); fillLine(g, mulc(c, 0.88)); ell(g, cx, cy - 152, 18, 16, mulc(c, 1.15)); },
  tophat: (g, cx, cy, o) => { const c = "#24222a"; P(g, [[cx - 68, cy - 70], [cx - 74, cy - 230], [cx + 74, cy - 230], [cx + 68, cy - 70]]); fillLine(g, c); g.fillStyle = "#7c2630"; g.fillRect(cx - 69, cy - 104, 138, 26); line(g, [[cx - 69, cy - 104], [cx + 69, cy - 104]], 2.5); line(g, [[cx - 69, cy - 78], [cx + 69, cy - 78]], 2.5); P(g, sup(cx, cy - 70, 112, 16, 2, 2)); fillLine(g, c); line(g, [[cx - 50, cy - 210], [cx - 46, cy - 120]], 5, "#4a4752"); },
  laurel: (g, cx, cy) => { for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const a = (205 + i * 20) * D2R, x = cx + s * -Math.cos(a) * 98, y = cy - 20 + Math.sin(a) * 92; ell(g, x, y, 15, 7, i % 2 ? "#79a53e" : "#5f8a30", 2.6, s * (0.7 + i * 0.3)); } },
  bald: (g, cx, cy, o) => { for (const s of [-1, 1]) ell(g, cx + s * 94, cy - 6, 20, 30, o.hair ?? "#f2f0ea", 3.5); },
  bun: (g, cx, cy, o) => { HATS.hair(g, cx, cy, o); },
  long: (g, cx, cy, o) => { HATS.hair(g, cx, cy, o); },
  pigtails: (g, cx, cy, o) => { HATS.hair(g, cx, cy, o); },
  curly: (g, cx, cy, o) => { const c = o.hair ?? "#1e1714"; for (let i = 0; i < 9; i++) { const a = (195 + i * 19) * D2R; ell(g, cx + Math.cos(a) * 92, cy - 30 + Math.sin(a) * 86, 30, 28, i % 2 ? c : mulc(c, 1.2), 3.5); } },
  spiky: (g, cx, cy, o) => { const c = o.hair ?? "#f2f0ea", pts = []; for (let i = 0; i <= 12; i++) { const a = (188 + i * 164 / 12) * D2R, r = i % 2 ? 100 : 140; pts.push([cx + Math.cos(a) * r, cy - 22 + Math.sin(a) * r * 0.95]); } softShade(g, pts, cx, cy - 80, 120, c, mulc(c, 0.8)); P(g, pts); fillLine(g, null); },
};
const HAIR_BEHIND = {
  bun: (g, cx, cy, o) => ell(g, cx + 10, cy - 116, 40, 34, o.hair ?? "#2b211c"),
  long: (g, cx, cy, o) => { const c = o.hair ?? "#6b4226", pts = sup(cx, cy + 40, 110, 128, 2.2, 3); softShade(g, pts, cx, cy, 130, c, mulc(c, 0.7)); P(g, pts); fillLine(g, null); },
  pigtails: (g, cx, cy, o) => { for (const s of [-1, 1]) { ell(g, cx + s * 118, cy + 6, 30, 46, o.hair ?? "#5a3b2a", LW, s * -0.4); ell(g, cx + s * 96, cy - 30, 9, 9, "#e2453c", 3); } },
  curly: (g, cx, cy, o) => { const c = o.hair ?? "#1e1714"; for (let i = 0; i < 12; i++) { const a = (150 + i * 22) * D2R; ell(g, cx + Math.cos(a) * 108, cy - 10 + Math.sin(a) * 100, 36, 34, c, 3.5); } },
};

// ---------- clothes painted on the pill body ----------
const OUTFIT = {
  overalls: (g, b, o) => { const sl = o.top ?? "#f2b733"; for (const sd of [-1, 1]) { P(g, sup(b.cx + sd * (b.w / 2 - 6), b.y0 + 44, 26, 40, 2, 2)); fillLine(g, mulc(sl, 0.92), 3); }
    OUTFIT._overalls(g, b, o);
    g.setLineDash([7, 6]); line(g, [[b.cx - 30, b.y0 + 72], [b.cx + 30, b.y0 + 72], [b.cx + 30, b.y0 + 116], [b.cx - 30, b.y0 + 116], [b.cx - 30, b.y0 + 72]], 2.2, "#f2c14e"); line(g, [[b.x0 - 10, b.y0 + 124], [b.x1 + 10, b.y0 + 128]], 2.2, "#f2c14e"); g.setLineDash([]);
    for (let i = 0; i < 3; i++) line(g, qc([b.cx - 40 + i * 30, b.y1 - 70], [b.cx - 36 + i * 30, b.y1 - 40], [b.cx - 42 + i * 30, b.y1 - 12]), 2.2, mulc(o.pants ?? "#5d86b8", 0.75)); },
  _overalls: (g, b, o) => { g.fillStyle = o.top ?? "#f2b733"; g.fillRect(b.x0 - 20, b.y0 - 20, b.w + 40, b.h + 40); const den = o.pants ?? "#5d86b8"; P(g, [[b.cx - 46, b.y0 + 62], [b.cx + 46, b.y0 + 62], [b.cx + 50, b.y0 + 116], [b.x1 + 20, b.y0 + 120], [b.x1 + 20, b.y1 + 20], [b.x0 - 20, b.y1 + 20], [b.x0 - 20, b.y0 + 120], [b.cx - 50, b.y0 + 116]]); fillLine(g, den, 3); for (const s of [-1, 1]) { line(g, [[b.cx + s * 40, b.y0 + 64], [b.cx + s * 52, b.y0 - 5]], 14, LINE); line(g, [[b.cx + s * 40, b.y0 + 64], [b.cx + s * 52, b.y0 - 5]], 9, den); ell(g, b.cx + s * 38, b.y0 + 70, 6, 6, "#e5c158", 2.5); } P(g, [[b.cx - 26, b.y0 + 80], [b.cx + 26, b.y0 + 80], [b.cx + 26, b.y0 + 112], [b.cx - 26, b.y0 + 112]]); fillLine(g, mulc(den, 0.92), 2.5); g.setLineDash([5, 5]); line(g, [[b.cx - 22, b.y0 + 84], [b.cx + 22, b.y0 + 84]], 1.6, "#e5c158"); g.setLineDash([]); if (o.patch) { P(g, [[b.cx - 12, b.y0 + 88], [b.cx + 12, b.y0 + 88], [b.cx + 12, b.y0 + 108], [b.cx - 12, b.y0 + 108]]); fillLine(g, o.patch, 2); } },
  suit: (g, b, o) => { const c = o.top ?? "#2b2f3d"; g.fillStyle = c; g.fillRect(b.x0 - 20, b.y0 - 20, b.w + 40, b.h + 40); P(g, [[b.cx - 30, b.y0 - 10], [b.cx + 30, b.y0 - 10], [b.cx, b.y0 + 96]]); fillLine(g, o.shirt ?? "#f6f3ee", 3); if (o.tie) { P(g, [[b.cx - 7, b.y0 + 8], [b.cx + 7, b.y0 + 8], [b.cx + 12, b.y0 + 74], [b.cx, b.y0 + 90], [b.cx - 12, b.y0 + 74]]); fillLine(g, o.tie, 3); } for (const s of [-1, 1]) { P(g, [[b.cx + s * 30, b.y0 - 10], [b.cx + s * 60, b.y0 + 4], [b.cx + s * 38, b.y0 + 44], [b.cx + s * 6, b.y0 + 110]]); fillLine(g, mulc(c, 1.15), 3); } if (o.trim) for (const s of [-1, 1]) line(g, [[b.cx + s * 31, b.y0 - 6], [b.cx + s * 5, b.y0 + 108]], 3, o.trim); ell(g, b.cx, b.y0 + 132, 4.5, 4.5, LINE, 0); ell(g, b.cx, b.y0 + 168, 4.5, 4.5, LINE, 0); },
  trench: (g, b, o) => { OUTFIT.suit(g, b, { ...o, top: o.top ?? "#c09257" }); g.fillStyle = mulc(o.top ?? "#c09257", 0.75); g.fillRect(b.x0 - 20, b.y0 + 150, b.w + 40, 16); line(g, [[b.x0 - 20, b.y0 + 150], [b.x1 + 20, b.y0 + 150]], 2.5); line(g, [[b.x0 - 20, b.y0 + 166], [b.x1 + 20, b.y0 + 166]], 2.5); for (const s of [-1, 1]) for (const k of [118, 186]) ell(g, b.cx + s * 26, b.y0 + k, 5, 5, "#4a3222", 2); },
  lab: (g, b, o) => { OUTFIT.suit(g, b, { ...o, top: "#f4f6f8", shirt: o.shirt ?? "#8dbbe4" }); P(g, [[b.cx + 22, b.y0 + 96], [b.cx + 52, b.y0 + 96], [b.cx + 52, b.y0 + 120], [b.cx + 22, b.y0 + 120]]); fillLine(g, "#e9edf1", 2.5); line(g, [[b.cx + 30, b.y0 + 86], [b.cx + 30, b.y0 + 104]], 4, "#3d6fb5"); line(g, [[b.cx + 41, b.y0 + 84], [b.cx + 41, b.y0 + 104]], 4, "#c0392b"); },
  toga: (g, b, o) => { g.fillStyle = "#f3eee2"; g.fillRect(b.x0 - 20, b.y0 - 20, b.w + 40, b.h + 40); P(g, [[b.x0 - 20, b.y0 + 4], [b.x0 + 10, b.y0 - 20], [b.x1 + 20, b.y1 - 40], [b.x1 + 20, b.y1 + 10]]); fillLine(g, o.sash ?? "#6b3c8f", 3); for (let i = 0; i < 3; i++) line(g, qc([b.x0, b.y0 + 70 + i * 40], [b.cx - 10, b.y0 + 84 + i * 40], [b.cx + 30, b.y0 + 110 + i * 40]), 2.2, "#cfc6b2"); },
  hoodie: (g, b, o) => { const c = o.top ?? "#3f8f6f"; g.fillStyle = c; g.fillRect(b.x0 - 20, b.y0 - 20, b.w + 40, b.h + 40); P(g, sup(b.cx, b.y0 + 4, 52, 20, 2, 2)); fillLine(g, mulc(c, 0.86), 3); for (const s of [-1, 1]) line(g, [[b.cx + s * 12, b.y0 + 18], [b.cx + s * 14, b.y0 + 62]], 3, "#f4f1ea"); P(g, [[b.cx - 44, b.y0 + 140], [b.cx + 44, b.y0 + 140], [b.cx + 52, b.y0 + 186], [b.cx - 52, b.y0 + 186]]); fillLine(g, mulc(c, 0.92), 3); if (o.print) ell(g, b.cx, b.y0 + 96, 20, 20, o.print, 3); },
  vest: (g, b, o) => { g.fillStyle = o.top ?? "#5c6b7a"; g.fillRect(b.x0 - 20, b.y0 - 20, b.w + 40, b.h + 40); for (const s of [-1, 1]) { P(g, [[b.cx + s * 12, b.y0 - 20], [b.cx + s * 90, b.y0 - 20], [b.cx + s * 90, b.y1 + 20], [b.cx + s * 10, b.y1 + 20]]); fillLine(g, "#ff8a1f", 3); } for (const y of [b.y0 + 100, b.y0 + 140]) { g.fillStyle = "#eef3f5"; g.fillRect(b.x0 - 20, y, b.w + 40, 12); line(g, [[b.x0 - 20, y], [b.x1 + 20, y]], 2); line(g, [[b.x0 - 20, y + 12], [b.x1 + 20, y + 12]], 2); } },
  pilot: (g, b, o) => { OUTFIT.suit(g, b, { ...o, top: "#28324f", tie: "#1a2238", trim: "#e5c158" }); for (const s of [-1, 1]) { P(g, [[b.cx + s * 40, b.y0 - 2], [b.cx + s * 74, b.y0 + 4], [b.cx + s * 72, b.y0 + 16], [b.cx + s * 40, b.y0 + 12]]); fillLine(g, "#e5c158", 2.5); } },
  school: (g, b, o) => { g.fillStyle = o.top ?? "#ffffff"; g.fillRect(b.x0 - 20, b.y0 - 20, b.w + 40, b.h + 40); for (const s of [-1, 1]) { P(g, [[b.cx, b.y0 + 4], [b.cx + s * 34, b.y0 - 6], [b.cx + s * 24, b.y0 + 22]]); fillLine(g, "#ffffff", 2.5); } if (o.tie) { P(g, [[b.cx - 7, b.y0 + 8], [b.cx + 7, b.y0 + 8], [b.cx + 11, b.y0 + 70], [b.cx, b.y0 + 84], [b.cx - 11, b.y0 + 70]]); fillLine(g, o.tie, 3); } g.fillStyle = o.pants ?? "#3b5b9a"; g.fillRect(b.x0 - 20, b.y1 - 46, b.w + 40, 80); line(g, [[b.x0 - 20, b.y1 - 46], [b.x1 + 20, b.y1 - 46]], 3); if (o.backpack) for (const s of [-1, 1]) line(g, [[b.cx + s * 50, b.y0 - 10], [b.cx + s * 56, b.y1 - 50]], 12, o.backpack); },
  tee: (g, b, o) => { g.fillStyle = o.top ?? "#4f7fb8"; g.fillRect(b.x0 - 20, b.y0 - 20, b.w + 40, b.h + 40); line(g, qc([b.cx - 26, b.y0 - 4], [b.cx, b.y0 + 20], [b.cx + 26, b.y0 - 4]), 3); g.fillStyle = o.pants ?? "#3b3f52"; g.fillRect(b.x0 - 20, b.y1 - 46, b.w + 40, 80); line(g, [[b.x0 - 20, b.y1 - 46], [b.x1 + 20, b.y1 - 46]], 3); },
};

// ---------- props (thin outline style) ----------
const PROPS = {
  pipe: (g, x, y) => { line(g, qc([x, y], [x + 22, y + 14], [x + 40, y + 14]), 9); line(g, qc([x, y], [x + 22, y + 14], [x + 40, y + 14]), 5, "#3a271c"); P(g, [[x + 34, y - 10], [x + 60, y - 10], [x + 57, y + 20], [x + 46, y + 26], [x + 37, y + 20]]); fillLine(g, "#6a3f22", 3.5); ell(g, x + 47, y - 10, 13, 4, "#ff8a3d", 3); },
  clipboard: (g, x, y) => { P(g, [[x - 28, y - 40], [x + 28, y - 40], [x + 28, y + 34], [x - 28, y + 34]]); fillLine(g, "#b07a45", 3.5); P(g, [[x - 21, y - 30], [x + 21, y - 30], [x + 21, y + 27], [x - 21, y + 27]]); fillLine(g, "#fff", 2); for (let i = 0; i < 4; i++) line(g, [[x - 14, y - 18 + i * 11], [x + 14, y - 18 + i * 11]], 2, "#8a8a9a"); },
  flask: (g, x, y) => { const f = [[x - 7, y - 40], [x + 7, y - 40], [x + 7, y - 18], [x + 26, y + 18], [x - 26, y + 18], [x - 7, y - 18]]; P(g, f); fillLine(g, "#e9f6ff", 0); clip(g, f, () => { g.fillStyle = "#55e08a"; g.fillRect(x - 30, y - 2, 60, 24); }); P(g, f); fillLine(g, null, 3.5); ell(g, x + 6, y - 54, 6, 6, "#9cf0b8", 2.5); ell(g, x - 4, y - 70, 4, 4, "#9cf0b8", 2.5); },
  pitchfork: (g, x, y) => { line(g, [[x, y + 150], [x, y - 140]], 9); line(g, [[x, y + 150], [x, y - 140]], 5, "#a8743f"); line(g, [[x - 22, y - 140], [x + 22, y - 140]], 6); for (const dx of [-22, 0, 22]) line(g, [[x + dx, y - 140], [x + dx, y - 186]], 4.5); },
  wrench: (g, x, y) => { line(g, [[x, y], [x + 10, y - 60]], 13); line(g, [[x, y], [x + 10, y - 60]], 8, "#b6bec7"); ell(g, x + 12, y - 70, 17, 17, "#b6bec7", 3.5); ell(g, x + 12, y - 82, 7, 9, "#7a4a12", 0); },
  briefcase: (g, x, y) => { P(g, [[x - 36, y + 8], [x + 36, y + 8], [x + 36, y + 56], [x - 36, y + 56]]); fillLine(g, "#5a3524", 3.5); line(g, qc([x - 12, y + 8], [x, y - 10], [x + 12, y + 8]), 4); P(g, [[x - 5, y + 20], [x + 5, y + 20], [x + 5, y + 30], [x - 5, y + 30]]); fillLine(g, "#e5c158", 2); },
  scroll: (g, x, y) => { P(g, sup(x, y, 11, 36, 4, 4)); fillLine(g, "#f2e2b8", 3); for (const s of [-1, 1]) ell(g, x, y + s * 36, 15, 6, "#d9c08a", 3); },
  phone: (g, x, y) => { P(g, sup(x, y, 12, 22, 4, 4)); fillLine(g, "#22232b", 3); P(g, sup(x, y - 1, 9, 17, 4, 4)); fillLine(g, "#7cc4ff", 0); },
  book: (g, x, y) => { P(g, [[x - 32, y - 22], [x, y - 16], [x + 32, y - 22], [x + 32, y + 22], [x, y + 28], [x - 32, y + 22]]); fillLine(g, "#fff", 3); line(g, [[x, y - 16], [x, y + 28]], 2.5); },
  magnifier: (g, x, y) => { line(g, [[x, y], [x + 20, y - 24]], 10); line(g, [[x, y], [x + 20, y - 24]], 6, "#5a3524"); ell(g, x + 34, y - 44, 22, 22, "rgba(200,235,255,0.6)", 4.5); },
  coffee: (g, x, y) => { P(g, [[x - 14, y - 20], [x + 14, y - 20], [x + 11, y + 20], [x - 11, y + 20]]); fillLine(g, "#fff", 3); g.fillStyle = "#b0784a"; g.fillRect(x - 12, y - 6, 24, 10); P(g, [[x - 17, y - 27], [x + 17, y - 27], [x + 17, y - 19], [x - 17, y - 19]]); fillLine(g, "#5a3524", 2.5); },
  coin: (g, x, y) => { ell(g, x, y, 22, 22, "#f2c14e", 3.5); ell(g, x, y, 15, 15, null, 2); },
};

// ---------- the character ----------
// o: { kid, top, pants, shoes, outfit, tie, shirt, trim, hat, hatCol, band, hair, hairStyle, glasses, beard, moustache, goatee, backpack, sash, print, patch, laurel }
// opts: { pose: "stand"|"sit", expr, look, L, R, propL, propR, lean, headTilt, flip }
const rickBody = (g, o, opts = {}) => {
  const { pose = "stand", expr = "neutral", look = 0, L = "hang", R = "hang", propL = null, propR = null, headTilt = 0, weight = 1 } = opts;
  const kid = !!o.kid, BW = kid ? 62 : 66, BH = kid ? 170 : 225, LL = kid ? 175 : 255;
  const bodyBot = pose === "sit" ? 0 : -LL, bodyTop = bodyBot - BH;
  const hcy = bodyTop - 92 + 30, hcx = 0;
  const legCol = FC, limb = 11.5 * weight;
  const b = { cx: 0, x0: -BW, x1: BW, y0: bodyTop, y1: bodyBot, w: 2 * BW, h: BH };
  // legs
  if (pose === "sit") {
    for (const s of [-1, 1]) { const hx = s * 22, kx = s * 30, ky = bodyBot + 8, fy = bodyBot + LL * 0.66; limbStroke(g, qc([hx, bodyBot - 10], [kx + s * 2, ky - 4], [kx, ky + 6], 6), limb, limb, legCol); limbStroke(g, qc([kx, ky + 6], [kx + s * 4, (ky + fy) / 2], [kx + s * 2, fy], 10), limb, limb * 0.92, legCol); ell(g, kx + s * 12, fy + 2, 19 * weight, 9.5 * weight, o.shoes ?? FC, 0); }
  } else {
    for (const s of [-1, 1]) { const ph = opts.walk == null ? 0 : Math.sin(2 * Math.PI * (opts.walk + (s > 0 ? 0.5 : 0))), up = Math.max(0, ph) * 34, sw = ph * 10;
      const hx = s * 24, fx = hx + s * 2 + sw + (s > 0 ? (opts.slide ?? 0) : 0), fy = -6 - up; limbStroke(g, qc([hx, bodyBot - 10], [hx + s * 4 + sw * 0.5 + up * 0.4 * s, bodyBot + LL * 0.5 - up * 0.3], [fx, fy], 12), limb, limb * 0.92, legCol); if (o.sandal) { ell(g, fx + s * 12, fy + 4, 22 * weight, 7 * weight, '#b8834a', 2.5); ell(g, fx + s * 12, fy - 1, 16 * weight, 8 * weight, HEAD, 0); line(g, [[fx + s * 2, fy - 6], [fx + s * 24, fy + 2]], 4, '#8a5a2a'); line(g, [[fx + s * 12, fy - 8], [fx + s * 12, fy + 4]], 3.5, '#8a5a2a'); } else ell(g, fx + s * 12, fy + 1, 19 * weight, 9.5 * weight, o.shoes ?? FC, 0); }
  }
  // backpack / long hair behind
  if (o.backpack) { P(g, sup(0, bodyTop + BH * 0.42, BW + 20, BH * 0.4, 3, 3)); fillLine(g, o.backpack, LW); }
  // arms (behind-the-body ones first)
  const sh = (s) => [s * (BW - 8), bodyTop + 52];
  const ARM = {
    hang: (s) => [sh(s), [s * (BW + 16), bodyTop + 120], [s * (BW + 12), bodyTop + 190]],
    hip: (s) => [sh(s), [s * (BW + 50), bodyTop + 110], [s * (BW - 2), bodyTop + 150]],
    wave: (s) => [sh(s), [s * (BW + 52), bodyTop + 20], [s * (BW + 62), bodyTop - 70]],
    up: (s) => [sh(s), [s * (BW + 40), bodyTop - 20], [s * (BW + 34), bodyTop - 110]],
    point: (s) => [sh(s), [s * (BW + 60), bodyTop + 50], [s * (BW + 120), bodyTop + 34]],
    hold: (s) => [sh(s), [s * (BW + 26), bodyTop + 130], [s * (BW - 30), bodyTop + 118]],
    holdUp: (s) => [sh(s), [s * (BW + 40), bodyTop + 120], [s * (BW + 34), bodyTop + 50]],
    staff: (s) => [sh(s), [s * (BW + 30), bodyTop + 120], [s * (BW + 34), bodyTop + 96]],
    chin: (s) => [sh(s), [s * (BW + 20), bodyTop + 110], [s * 20, hcy + 92]],
    mouth: (s) => [sh(s), [s * (BW + 34), bodyTop + 90], [s * 44, hcy + 56]],
    cross: (s) => [sh(s), [s * (BW + 10), bodyTop + 110], [-s * 26, bodyTop + 96]],
    thumb: (s) => [sh(s), [s * (BW + 44), bodyTop + 80], [s * (BW + 70), bodyTop + 34]],
  };
  const front = new Set(["hold", "chin", "mouth", "cross"]);
  const armPts = (s, pose) => { if (pose && typeof pose === 'object') { const A = (ARM[pose.a] ?? ARM.hang)(s), B = (ARM[pose.b] ?? ARM.hang)(s), t = pose.t; return A.map((p, i) => [p[0] + (B[i][0] - p[0]) * t, p[1] + (B[i][1] - p[1]) * t]); } return (ARM[pose] ?? ARM.hang)(s); };
  const pname = (p) => (p && typeof p === 'object' ? (p.t < 0.5 ? p.a : p.b) : p);
  const drawArm = (s, pose0, prop) => {
    const [a, k, h] = armPts(s, pose0), pose = pname(pose0);
    limbStroke(g, qc(a, k, h, 10), limb, limb * 0.9);
    if (o.armband) { const m1 = qc(a, k, h, 10)[3], m2 = qc(a, k, h, 10)[8]; for (const [mm, w] of [[m1, 16], [m2, 13]]) { ell(g, mm[0], mm[1], w * 0.5, w * 0.5, o.armband, 2.5); ell(g, mm[0] - 2, mm[1] - 2, 2.5, 2.5, '#fff6c8', 0); } }
    if (prop && PROPS[prop] && prop !== "pipe") PROPS[prop](g, h[0], h[1]);
    ell(g, h[0], h[1], 10.5 * weight, 10.5 * weight, FC, 0);
    if (pose === "point") line(g, [[h[0], h[1]], [h[0] + s * 22, h[1] - 3]], 7, FC);
    if (pose === "thumb") line(g, [[h[0], h[1]], [h[0] + s * 4, h[1] - 22]], 7, FC);
  };
  [[-1, L, propL], [1, R, propR]].forEach(([s, p, pr]) => { if (!front.has(pname(p))) drawArm(s, p, pr); });
  // body pill
  const bcy = (bodyTop + bodyBot) / 2, pill = sup(0, bcy, BW, BH / 2, 2.2, 2.5).map(([x, y]) => [x * (1 + 0.13 * (y - bcy) / (BH / 2)), y]);
  g.save(); P(g, pill); g.clip(); (OUTFIT[o.outfit ?? "tee"])(g, b, o);
  const shg = g.createLinearGradient(-BW, 0, BW, 0); shg.addColorStop(0, "rgba(255,255,255,0.10)"); shg.addColorStop(0.55, "rgba(0,0,0,0)"); shg.addColorStop(1, "rgba(30,15,40,0.22)"); g.fillStyle = shg; g.fillRect(-BW - 10, bodyTop - 10, 2 * BW + 20, BH + 20);
  g.restore();
  if (o.hakama && pose !== "sit") { const top = bodyBot - 46, bot = -14, sw = opts.walk == null ? 0 : Math.sin(2 * Math.PI * opts.walk) * 8; const hk = [[-BW * 1.12, top], [BW * 1.12, top], [BW + 26 + sw, bot], [6, bot - 6], [-6, bot - 6], [-BW - 26 + sw, bot]];
    P(g, hk); fillLine(g, o.hakama, LW); clip(g, hk, () => { const gr = g.createLinearGradient(-BW - 30, 0, BW + 30, 0); gr.addColorStop(0, 'rgba(255,255,255,0.10)'); gr.addColorStop(0.6, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(20,10,30,0.25)'); g.fillStyle = gr; g.fillRect(-BW - 40, top, 2 * BW + 80, bot - top + 10);
      for (const x of [-48, -24, 24, 48]) line(g, [[x * 0.9, top + 4], [x * 1.25 + sw * 0.5, bot]], 3, 'rgba(20,10,30,0.35)'); line(g, [[0, top + 30], [sw * 0.4, bot - 6]], 4, LINE); });
    P(g, hk); fillLine(g, null, LW);
    g.fillStyle = o.obi ?? '#e8dcc0'; g.fillRect(-BW * 1.12, top - 4, BW * 2.24, 22); line(g, [[-BW * 1.12, top - 4], [BW * 1.12, top - 4]], 3); line(g, [[-BW * 1.12, top + 18], [BW * 1.12, top + 18]], 3);
    if (o.katana) { const k = [[-BW * 1.2, top + 6], [-BW * 1.9, top + 70]]; line(g, [[k[0][0] + 30, k[0][1] - 26], k[1]], 15); line(g, [[k[0][0] + 30, k[0][1] - 26], k[1]], 9, '#1e1a22'); line(g, [[k[0][0] + 30, k[0][1] - 26], [k[0][0] + 60, k[0][1] - 52]], 13); line(g, [[k[0][0] + 30, k[0][1] - 26], [k[0][0] + 60, k[0][1] - 52]], 8, '#e8e0cc'); for (let i = 0; i < 3; i++) ell(g, k[0][0] + 38 + i * 8, k[0][1] - 33 - i * 7, 3, 3, '#3a2a4a', 0); ell(g, k[0][0] + 28, k[0][1] - 24, 10, 7, '#c9a24a', 3); } }
  inkRing(g, pill, 11 * weight, 0.35, Math.PI * 0.5, FC);
  [[-1, L, propL], [1, R, propR]].forEach(([s, p, pr]) => { if (front.has(pname(p))) drawArm(s, p, pr); });
  // head
  g.save(); if (headTilt) { g.translate(hcx, hcy + 90); g.rotate(headTilt * D2R); g.translate(-hcx, -(hcy + 90)); }
  if (HAIR_BEHIND[o.hairStyle] && !["hardhat", "pilot"].includes(o.hat)) HAIR_BEHIND[o.hairStyle](g, hcx, hcy, o);
  const hp = sup(hcx, hcy, 102, 95, 2.05, 2.25, 80);
  softShade(g, hp, hcx, hcy, 100, HEAD, HEAD_SH); inkRing(g, hp, 12 * weight, 0.35, Math.PI * 0.5, FC);
  if (o.beard) { const bc = o.beard, top = hcy + 62;
    const bp = [[hcx - 72, top - 18], ...qc([hcx - 72, top - 18], [hcx - 92, top + 70], [hcx - 40, top + 104]), ...qc([hcx - 40, top + 104], [hcx - 20, top + 92], [hcx, top + 118]), ...qc([hcx, top + 118], [hcx + 20, top + 92], [hcx + 40, top + 104]), ...qc([hcx + 40, top + 104], [hcx + 92, top + 70], [hcx + 72, top - 18]), ...qc([hcx + 72, top - 18], [hcx, top + 20], [hcx - 72, top - 18])];
    softShade(g, bp, hcx, top + 40, 90, bc, mulc(bc, 0.82)); inkRing(g, bp, 9 * weight, 0.3, Math.PI * 0.5, FC);
    for (const dx of [-36, -12, 12, 36]) line(g, qc([hcx + dx, top + 34], [hcx + dx * 1.15, top + 62], [hcx + dx * 0.9, top + 88]), 3, mulc(bc, 0.78)); }
  g.save(); g.translate(hcx, hcy - 8); g.scale(1.2, 1.2); g.translate(-hcx, -(hcy - 8));
  face(g, hcx, hcy, expr, look, { kohl: o.kohl, blink: opts.blink, talk: opts.talk, moustache: o.moustache, goatee: o.goatee, browCol: o.beard && o.hairStyle === "bald" ? "#9a958c" : LINE });
  g.restore();
  
  if (o.glasses === "goggles") { line(g, [[hcx - 100, hcy + 6], [hcx + 100, hcy + 6]], 9, "#3b3f52"); for (const s of [-1, 1]) ell(g, hcx + s * 30, hcy + 10, 22, 20, "rgba(190,232,255,0.55)", 5); }
  else if (o.glasses === "aviator") { for (const s of [-1, 1]) { P(g, [[hcx + s * 6, hcy - 4], [hcx + s * 54, hcy - 6], [hcx + s * 50, hcy + 20], [hcx + s * 30, hcy + 28], [hcx + s * 10, hcy + 16]]); fillLine(g, "#2a2f3a", 3.5); } line(g, [[hcx - 6, hcy - 2], [hcx + 6, hcy - 2]], 3.5); }
  else if (o.glasses === "patch2") { line(g, [[hcx - 104, hcy - 30], [hcx + 104, hcy - 30]], 7, "#141016"); for (const s of [-1, 1]) { P(g, [[hcx + s * 30 - 30, hcy - 8], [hcx + s * 30 + 30, hcy - 8], [hcx + s * 30 + 24, hcy + 30], [hcx + s * 30, hcy + 38], [hcx + s * 30 - 24, hcy + 30]]); fillLine(g, "#1a1418", 4); } }
  else if (o.glasses === "patchL" || o.glasses === "patchR") { const s = o.glasses === "patchL" ? -1 : 1; line(g, [[hcx - 104, hcy - 44 * s], [hcx + 104, hcy + 40 * s]], 7, "#141016"); P(g, [[hcx + s * 30 - 30, hcy - 8], [hcx + s * 30 + 30, hcy - 8], [hcx + s * 30 + 24, hcy + 30], [hcx + s * 30, hcy + 38], [hcx + s * 30 - 24, hcy + 30]]); fillLine(g, "#1a1418", 4); line(g, [[hcx + s * 30 - 16, hcy + 2], [hcx + s * 30 + 6, hcy - 2]], 3, "#4a4048"); }
  else if (o.glasses === "round") { for (const s of [-1, 1]) ell(g, hcx + s * 30, hcy + 10, 20, 18, "rgba(255,255,255,0.25)", 4); line(g, [[hcx - 10, hcy + 8], [hcx + 10, hcy + 8]], 4); }
  const hk = o.hat ?? o.hairStyle ?? (o.hair ? "hair" : null);
  const FIT = { crown: [4, 1], helmet: [0, 1], jester: [4, 1], hood: [0, 1], chonmage: [0, 1], eboshi: [0, 1], sensei: [0, 1], nemes: [4, 1], shaved: [0, 1], tricorne: [26, 0.95], bandana: [8, 1], cap: [14, 1], fedora: [30, 0.9], hardhat: [28, 0.84], straw: [30, 0.95], pilot: [16, 0.86], beanie: [26, 0.84], tophat: [24, 0.95], hair: [10, 1], bun: [10, 1], long: [10, 1], pigtails: [10, 1], spiky: [6, 1], curly: [10, 1] };
  if (hk && HATS[hk]) { const [dy, sx] = FIT[hk] ?? [0, 1]; g.save(); g.translate(hcx, hcy - dy); g.scale(sx, 1); HATS[hk](g, 0, 0, o); g.restore(); }
  if (o.laurel) HATS.laurel(g, hcx, hcy, o);
  if (o.earring) for (const s of [-1, 1]) { ell(g, hcx + s * 98, hcy + 46, 9, 12, null, 0); g.lineWidth = 4; g.strokeStyle = o.earring; g.beginPath(); g.ellipse(hcx + s * 98, hcy + 52, 9, 12, 0, 0, 7); g.stroke(); }
  if (propL === "pipe" || propR === "pipe") PROPS.pipe(g, hcx + 30, hcy + 30);
  g.restore();
};
export const SIT_LIFT = (kid) => 0; // in pose "sit" the origin is the seat (bottom of the body)

// squash & stretch around the feet; everything else lives in rickBody
export const rick = (g, o, opts = {}) => { const q = opts.squash || 0; if (!q) return rickBody(g, o, opts); g.save(); g.scale(1 + q, 1 - q); rickBody(g, o, opts); g.restore(); };


// ---------- story additions, same locked look (thick FC ink, soft shade, painted detail) ----------
OUTFIT.dress = (g, b, o) => {
  const c = o.top ?? "#8a4f7d"; g.fillStyle = c; g.fillRect(b.x0 - 20, b.y0 - 20, b.w + 40, b.h + 40);
  // white collar, buttons, belt, skirt pleats
  for (const s of [-1, 1]) { P(g, [[b.cx, b.y0 + 6], [b.cx + s * 40, b.y0 - 6], [b.cx + s * 30, b.y0 + 26]]); fillLine(g, "#f6f1e6", 3); }
  for (const k of [50, 80]) ell(g, b.cx, b.y0 + k, 5, 5, "#f6f1e6", 2.5);
  g.fillStyle = mulc(c, 0.7); g.fillRect(b.x0 - 20, b.y0 + 108, b.w + 40, 14); line(g, [[b.x0 - 20, b.y0 + 108], [b.x1 + 20, b.y0 + 108]], 2.5); line(g, [[b.x0 - 20, b.y0 + 122], [b.x1 + 20, b.y0 + 122]], 2.5);
  for (let i = -2; i <= 2; i++) line(g, [[b.cx + i * 22, b.y0 + 130], [b.cx + i * 30, b.y1 + 10]], 2.2, mulc(c, 0.72));
};
HATS.flatcap = (g, cx, cy, o) => { const c = o.hatCol ?? "#6b5a48"; g.save(); g.translate(cx, cy - 12); g.rotate(-5 * D2R);
  const top = [[-84, -62], ...qc([-84, -62], [-92, -128], [10, -126]), ...qc([10, -126], [104, -120], [96, -62]), ...qc([96, -62], [10, -74], [-84, -62])];
  softShade(g, top, 0, -100, 95, c, mulc(c, 0.7)); clip(g, top, () => { for (let i = -5; i <= 5; i++) line(g, [[i * 18, -130], [i * 20, -60]], 1.6, mulc(c, 0.8)); });
  inkRing(g, top, 9, 0.3, Math.PI * 0.5, FC); ell(g, 6, -124, 8, 5, mulc(c, 0.85), 3.5);
  const vis = [...qc([-66, -66], [10, -78], [86, -66]), ...qc([86, -66], [20, -46], [-66, -66])]; softShade(g, vis, 0, -60, 70, mulc(c, 0.9), mulc(c, 0.62)); inkRing(g, vis, 8, 0.3, Math.PI * 0.5, FC); g.restore(); };
HATS.bowler = (g, cx, cy, o) => { const c = o.hatCol ?? "#2a2428"; g.save(); g.translate(cx, cy - 14); g.rotate(-4 * D2R);
  const dome = [[-74, -70], ...qc([-74, -70], [-80, -170], [0, -168]), ...qc([0, -168], [80, -170], [74, -70])];
  softShade(g, dome, 0, -120, 85, c, mulc(c, 0.6)); clip(g, dome, () => { g.fillStyle = "#4a2a2e"; g.fillRect(-90, -96, 180, 22); line(g, [[-30, -150], [-20, -110]], 6, mulc(c, 1.8)); }); inkRing(g, dome, 9, 0.3, Math.PI * 0.5, FC);
  const br = sup(0, -70, 112, 15, 2, 2); softShade(g, br, 0, -70, 110, mulc(c, 1.1), mulc(c, 0.7)); inkRing(g, br, 8, 0.3, Math.PI * 0.5, FC); g.restore(); };
HATS.gendarme = (g, cx, cy, o) => { const c = "#26304d"; g.save(); g.translate(cx, cy - 10);
  const top = [[-82, -62], [-90, -146], ...qc([-90, -146], [0, -158], [90, -146]), [82, -62]]; softShade(g, top, 0, -110, 95, c, mulc(c, 0.65));
  clip(g, top, () => { g.fillStyle = "#b52a32"; g.fillRect(-100, -150, 200, 16); g.fillStyle = "#e5c158"; g.fillRect(-100, -86, 200, 8); }); inkRing(g, top, 9, 0.3, Math.PI * 0.5, FC);
  ell(g, 0, -114, 11, 13, "#e5c158", 4);
  const vis = [...qc([-70, -64], [0, -72], [70, -64]), ...qc([70, -64], [0, -40], [-70, -64])]; softShade(g, vis, 0, -58, 70, "#141826", "#0b0d16"); inkRing(g, vis, 8, 0.3, Math.PI * 0.5, FC); g.restore(); };
OUTFIT.uniform = (g, b, o) => { OUTFIT.suit(g, b, { ...o, top: "#26304d", tie: "#141826", trim: "#e5c158" }); for (const k of [120, 150, 180]) ell(g, b.cx, b.y0 + k, 5, 5, "#e5c158", 2.5); P(g, [[b.cx + 30, b.y0 + 40], [b.cx + 52, b.y0 + 40], [b.cx + 52, b.y0 + 62], [b.cx + 41, b.y0 + 70], [b.cx + 30, b.y0 + 62]]); fillLine(g, "#e5c158", 2.5); };
OUTFIT.apron = (g, b, o) => { OUTFIT.tee(g, b, o); P(g, [[b.cx - 46, b.y0 + 40], [b.cx + 46, b.y0 + 40], [b.cx + 56, b.y1 + 20], [b.cx - 56, b.y1 + 20]]); fillLine(g, "#f1ece0", 3); line(g, [[b.cx - 46, b.y0 + 40], [b.cx - 40, b.y0 - 10]], 3); line(g, [[b.cx + 46, b.y0 + 40], [b.cx + 40, b.y0 - 10]], 3); P(g, [[b.cx - 22, b.y0 + 110], [b.cx + 22, b.y0 + 110], [b.cx + 22, b.y0 + 140], [b.cx - 22, b.y0 + 140]]); fillLine(g, "#e6dfd0", 2.5); };
PROPS.envelope = (g, x, y) => { P(g, [[x - 34, y - 22], [x + 34, y - 22], [x + 34, y + 22], [x - 34, y + 22]]); fillLine(g, "#efe3c4", 4, FC); line(g, [[x - 34, y - 22], [x, y + 4], [x + 34, y - 22]], 3.5, FC); ell(g, x, y + 4, 7, 7, "#b52a32", 2.5); P(g, [[x - 20, y - 30], [x + 18, y - 30], [x + 18, y - 22], [x - 20, y - 22]]); fillLine(g, "#7fae5a", 2.5, FC); };
PROPS.bill = (g, x, y) => { P(g, [[x - 26, y - 30], [x + 26, y - 30], [x + 30, y + 190], [x - 22, y + 196]]); fillLine(g, "#fbf6e8", 4, FC); for (let i = 0; i < 12; i++) line(g, [[x - 16, y - 14 + i * 16], [x + 16 + (i % 3) * 3, y - 14 + i * 16]], 3, "#8a8a9a"); g.fillStyle = "#c0392b"; g.font = "bold 30px sans-serif"; g.fillText("$$$", x - 22, y + 184); ell(g, x, y - 32, 30, 8, "#e8dfc8", 3.5); };
PROPS.cash = (g, x, y) => { for (let i = 0; i < 3; i++) { P(g, [[x - 34, y - 14 + i * 7], [x + 34, y - 18 + i * 7], [x + 36, y + 10 + i * 7], [x - 32, y + 14 + i * 7]]); fillLine(g, "#8fbf6a", 3.5, FC); } ell(g, x, y + 4, 9, 9, "#5f8a3c", 2.5); };
PROPS.cigar = (g, x, y) => { line(g, [[x, y], [x + 34, y + 6]], 11, FC); line(g, [[x, y], [x + 34, y + 6]], 6.5, "#7a4a2a"); ell(g, x + 36, y + 6, 5, 5, "#ff8a3d", 0); };

// "The Road That Sings" — UPGRADED cast (tailored detail pass, same locked Ricks look).
const stripeTape = (g, x0, x1, y, h = 16) => { g.fillStyle = "#eef0f2"; g.fillRect(x0, y, x1 - x0, h); g.fillStyle = "#bfc6ce"; g.fillRect(x0, y + h * 0.35, x1 - x0, h * 0.3); g.save(); g.globalAlpha = 0.7; g.fillStyle = "#ffffff"; for (let x = x0 + 6; x < x1; x += 34) g.fillRect(x, y + 2, 10, 3); g.restore(); line(g, [[x0, y], [x1, y]], 2); line(g, [[x0, y + h], [x1, y + h]], 2); };
// hi-vis: collared work shirt, mesh vest, pocket with pens, radio clip, ID badge, tool belt, cargo pants
OUTFIT.hivis2 = (g, b, o) => {
  const sh = o.shirt ?? "#5f7a94", v = o.vest ?? "#ff7a1a", vd = mulc(v, 0.78);
  g.fillStyle = sh; g.fillRect(b.x0 - 20, b.y0 - 20, b.w + 40, b.h + 40);
  for (const s of [-1, 1]) { P(g, [[b.cx, b.y0 + 6], [b.cx + s * 26, b.y0 - 10], [b.cx + s * 20, b.y0 + 20]]); fillLine(g, mulc(sh, 1.15), 2.4); }
  for (const s of [-1, 1]) { const vx0 = b.cx + s * 12, vx1 = b.cx + s * (b.w / 2 + 22);
    P(g, [[vx0, b.y0 + 30], [b.cx + s * 34, b.y0 - 8], [vx1, b.y0 - 8], [vx1, b.y1 + 24], [vx0, b.y1 + 24]]); fillLine(g, v, 3);
    g.save(); g.globalAlpha = 0.22; for (let yy = b.y0; yy < b.y1 + 20; yy += 8) for (let xx = Math.min(vx0, vx1); xx < Math.max(vx0, vx1); xx += 8) ell(g, xx + (yy % 16 ? 4 : 0), yy, 1.6, 1.6, vd, 0); g.restore(); }
  for (const k of [0.47, 0.73]) stripeTape(g, b.x0 - 20, b.x1 + 20, b.y0 + b.h * k);
  line(g, [[b.cx - 12, b.y0 + 30], [b.cx - 12, b.y1 + 24]], 2.4); line(g, [[b.cx + 12, b.y0 + 30], [b.cx + 12, b.y1 + 24]], 2.4);
  for (let y = b.y0 + 40; y < b.y1; y += 14) line(g, [[b.cx - 6, y], [b.cx + 6, y]], 2, "#9aa3ab");
  P(g, [[b.cx + 30, b.y0 + 26], [b.cx + 62, b.y0 + 26], [b.cx + 62, b.y0 + 58], [b.cx + 30, b.y0 + 58]]); fillLine(g, vd, 2.4);
  for (const [dx, c] of [[38, "#c0392b"], [48, "#2f6fb0"]]) { line(g, [[b.cx + dx, b.y0 + 12], [b.cx + dx, b.y0 + 36]], 5, c); }
  P(g, [[b.cx - 66, b.y0 + 14], [b.cx - 44, b.y0 + 14], [b.cx - 44, b.y0 + 54], [b.cx - 66, b.y0 + 54]]); fillLine(g, "#2a2a33", 2.4); line(g, [[b.cx - 60, b.y0 + 14], [b.cx - 60, b.y0 - 6]], 3.5, "#2a2a33"); ell(g, b.cx - 55, b.y0 + 26, 3, 3, "#3ab86a", 0); for (let i = 0; i < 3; i++) line(g, [[b.cx - 62, b.y0 + 36 + i * 5], [b.cx - 48, b.y0 + 36 + i * 5]], 1.4, "#6a6a75");
  P(g, [[b.cx - 30, b.y0 + 70], [b.cx - 6, b.y0 + 70], [b.cx - 6, b.y0 + 100], [b.cx - 30, b.y0 + 100]]); fillLine(g, "#ffffff", 2); g.fillStyle = o.badge ?? "#2f6fb0"; g.fillRect(b.cx - 27, b.y0 + 73, 18, 7); ell(g, b.cx - 18, b.y0 + 89, 5, 5, "#e8c9a8", 1.2);
  const by = b.y1 - 14; g.fillStyle = "#6b4426"; g.fillRect(b.x0 - 20, by, b.w + 40, 18); line(g, [[b.x0 - 20, by], [b.x1 + 20, by]], 2.4); line(g, [[b.x0 - 20, by + 18], [b.x1 + 20, by + 18]], 2.4);
  P(g, [[b.cx - 12, by - 2], [b.cx + 12, by - 2], [b.cx + 12, by + 20], [b.cx - 12, by + 20]]); fillLine(g, "#d8b25a", 2.4);
  P(g, [[b.cx + 40, by - 4], [b.cx + 66, by - 4], [b.cx + 66, by + 30], [b.cx + 40, by + 30]]); fillLine(g, "#5a3a20", 2.4); line(g, [[b.cx + 46, by - 4], [b.cx + 46, by - 22]], 5, "#c0392b"); line(g, [[b.cx + 58, by - 4], [b.cx + 60, by - 18]], 4, "#9aa3ab");
  g.fillStyle = o.pants ?? "#3d5f8a"; g.fillRect(b.x0 - 20, by + 18, b.w + 40, 40);
};
// mayor: pinstripe three-piece, chain of office, fringed sash, pocket square, lapel pin
OUTFIT.mayor2 = (g, b, o) => {
  const c = "#262a3a", dk = "#191c28";
  g.fillStyle = c; g.fillRect(b.x0 - 20, b.y0 - 20, b.w + 40, b.h + 40);
  g.save(); g.globalAlpha = 0.22; for (let i = -10; i <= 10; i++) line(g, [[b.cx + i * 11, b.y0 - 20], [b.cx + i * 11, b.y1 + 20]], 1.2, "#c9cfe0"); g.restore();
  P(g, [[b.cx - 30, b.y0 - 10], [b.cx + 30, b.y0 - 10], [b.cx + 26, b.y0 + 150], [b.cx, b.y0 + 160], [b.cx - 26, b.y0 + 150]]); fillLine(g, "#7c2630", 3);
  for (const k of [76, 100, 124]) ell(g, b.cx, b.y0 + k, 4, 4, "#e5c158", 1.6);
  P(g, [[b.cx - 20, b.y0 - 10], [b.cx + 20, b.y0 - 10], [b.cx, b.y0 + 50]]); fillLine(g, "#ffffff", 2.4);
  for (const s of [-1, 1]) { P(g, [[b.cx, b.y0 + 2], [b.cx + s * 20, b.y0 - 8], [b.cx + s * 16, b.y0 + 14]]); fillLine(g, "#ffffff", 2.2); }
  P(g, [[b.cx - 8, b.y0 + 2], [b.cx + 8, b.y0 + 2], [b.cx + 8, b.y0 + 12], [b.cx - 8, b.y0 + 12]]); fillLine(g, "#c0392b", 2);
  for (const s of [-1, 1]) { P(g, [[b.cx + s * 30, b.y0 - 10], [b.cx + s * 62, b.y0 + 2], [b.cx + s * 54, b.y0 + 22], [b.cx + s * 64, b.y0 + 32], [b.cx + s * 38, b.y0 + 74], [b.cx + s * 28, b.y0 + 150]]); fillLine(g, dk, 3); }
  ell(g, b.cx + 50, b.y0 + 18, 5, 5, "#e5c158", 1.6);
  P(g, [[b.cx + 36, b.y0 + 58], [b.cx + 42, b.y0 + 44], [b.cx + 48, b.y0 + 56], [b.cx + 54, b.y0 + 44], [b.cx + 60, b.y0 + 58]]); fillLine(g, "#ffffff", 1.8); line(g, [[b.cx + 34, b.y0 + 60], [b.cx + 62, b.y0 + 60]], 3, dk);
  const sash = [[b.x0 - 20, b.y0 + 4], [b.x0 + 14, b.y0 - 14], [b.x1 + 20, b.y1 - 40], [b.x1 - 10, b.y1 - 6]]; P(g, sash); fillLine(g, "#c0392b", 2.6);
  line(g, [[b.x0 - 6, b.y0 + 2], [b.x1 + 6, b.y1 - 26]], 3, "#e5c158");
  for (let i = 0; i < 6; i++) line(g, [[b.x1 - 8 + i * 4, b.y1 - 6 - i * 5], [b.x1 - 6 + i * 4, b.y1 + 8 - i * 5]], 2.2, "#e5c158");
  for (let i = 0; i <= 10; i++) { const t = i / 10, x = b.cx - 50 + 100 * t, y = b.y0 - 2 + 68 * Math.sin(Math.PI * t); ell(g, x, y, 6, 4.5, "#e5c158", 1.8); }
  ell(g, b.cx, b.y0 + 84, 20, 20, "#e5c158", 3); ell(g, b.cx, b.y0 + 84, 12, 12, "#f3cf63", 1.8); g.fillStyle = "#7c2630"; g.font = "bold 13px sans-serif"; g.textAlign = "center"; g.fillText("★", b.cx, b.y0 + 89);
  for (const s of [-1, 1]) { P(g, [[b.cx + s * 34, b.y0 + 168], [b.cx + s * 66, b.y0 + 166], [b.cx + s * 66, b.y0 + 176], [b.cx + s * 34, b.y0 + 178]]); fillLine(g, dk, 2.2); }
  g.fillStyle = "#262a3a"; g.fillRect(b.x0 - 20, b.y1 - 8, b.w + 40, 40);
};
// speeder: leather racing jacket, twin stripes, zipper, collar, driving gloves look via cuffs
OUTFIT.racer = (g, b, o) => {
  const c = o.top ?? "#3a2a26", dk = mulc(c, 0.7);
  g.fillStyle = c; g.fillRect(b.x0 - 20, b.y0 - 20, b.w + 40, b.h + 40);
  P(g, [[b.cx - 22, b.y0 - 10], [b.cx + 22, b.y0 - 10], [b.cx + 8, b.y0 + 40], [b.cx - 8, b.y0 + 40]]); fillLine(g, "#f2f2ee", 2.4);
  for (const s of [-1, 1]) { line(g, [[b.cx + s * 34, b.y0 - 10], [b.cx + s * 34, b.y1 + 20]], 12, "#c0392b"); line(g, [[b.cx + s * 50, b.y0 - 10], [b.cx + s * 50, b.y1 + 20]], 6, "#f2f2ee"); }
  line(g, [[b.cx + 4, b.y0 + 34], [b.cx + 4, b.y1 + 10]], 3, "#c9cfd6"); for (let y = b.y0 + 40; y < b.y1; y += 8) line(g, [[b.cx, y], [b.cx + 8, y]], 1.4, "#9aa3ab"); ell(g, b.cx + 4, b.y0 + 62, 3, 5, "#e5c158", 1.4);
  for (const s of [-1, 1]) { P(g, [[b.cx + s * 18, b.y0 - 12], [b.cx + s * 46, b.y0 - 18], [b.cx + s * 38, b.y0 + 14]]); fillLine(g, dk, 2.6); }
  P(g, [[b.cx - 62, b.y0 + 66], [b.cx - 40, b.y0 + 66], [b.cx - 40, b.y0 + 88], [b.cx - 62, b.y0 + 88]]); fillLine(g, "#f5c02e", 2); g.fillStyle = "#241726"; g.font = "bold 14px sans-serif"; g.textAlign = "center"; g.fillText("1", b.cx - 51, b.y0 + 83);
  for (const s of [-1, 1]) line(g, [[b.cx + s * 60, b.y0 + 130], [b.cx + s * 40, b.y0 + 136]], 2.4, dk);
  g.fillStyle = mulc(c, 0.6); g.fillRect(b.x0 - 20, b.y1 - 16, b.w + 40, 12); line(g, [[b.x0 - 20, b.y1 - 16], [b.x1 + 20, b.y1 - 16]], 2.2);
  g.fillStyle = o.pants ?? "#2c3446"; g.fillRect(b.x0 - 20, b.y1 - 4, b.w + 40, 40);
};
// trucker: flannel shirt under denim overalls with stitched patch and a rag in the pocket
OUTFIT.trucker = (g, b, o) => {
  const f = "#c0392b"; g.fillStyle = f; g.fillRect(b.x0 - 20, b.y0 - 20, b.w + 40, b.h + 40);
  g.save(); for (let i = -10; i <= 10; i++) { g.globalAlpha = 0.35; line(g, [[b.cx + i * 18, b.y0 - 20], [b.cx + i * 18, b.y1 + 20]], 5, "#5a1a16"); line(g, [[b.x0 - 20, b.y0 + i * 18 + 90], [b.x1 + 20, b.y0 + i * 18 + 90]], 5, "#5a1a16"); g.globalAlpha = 0.25; line(g, [[b.cx + i * 18 + 9, b.y0 - 20], [b.cx + i * 18 + 9, b.y1 + 20]], 1.4, "#f5d36a"); } g.restore();
  for (const s of [-1, 1]) { P(g, [[b.cx, b.y0 + 6], [b.cx + s * 26, b.y0 - 10], [b.cx + s * 20, b.y0 + 20]]); fillLine(g, "#a83228", 2.4); }
  OUTFIT._overalls(g, b, { ...o, top: null, pants: o.pants ?? "#3d5f8a", patch: null });
  const den = o.pants ?? "#3d5f8a";
  g.save(); g.globalAlpha = 0.2; for (let i = -12; i <= 12; i++) line(g, [[b.cx + i * 8, b.y0 + 64], [b.cx + i * 8 + 30, b.y1 + 20]], 1.2, "#cfe0f2"); g.restore();
  ell(g, b.cx, b.y0 + 96, 15, 11, "#f5c02e", 2); g.fillStyle = "#241726"; g.font = "bold 10px sans-serif"; g.textAlign = "center"; g.fillText("18W", b.cx, b.y0 + 100);
  P(g, [[b.cx + 52, b.y0 + 130], [b.cx + 70, b.y0 + 124], [b.cx + 74, b.y0 + 160], [b.cx + 58, b.y0 + 166]]); fillLine(g, "#e8d8b0", 2); line(g, [[b.cx + 40, b.y0 + 140], [b.cx + 76, b.y0 + 140]], 2.4, mulc(den, 0.7));
  g.save(); g.setLineDash([5, 4]); line(g, [[b.x0 - 20, b.y1 - 30], [b.x1 + 20, b.y1 - 30]], 1.4, "#e5c158"); g.restore();
};
// granny: lavender cardigan over floral dress, pearls, brooch
OUTFIT.granny = (g, b, o) => {
  const d = "#f3e7d3"; g.fillStyle = d; g.fillRect(b.x0 - 20, b.y0 - 20, b.w + 40, b.h + 40);
  for (let i = 0; i < 26; i++) { const x = b.x0 - 10 + ((i * 37) % (b.w + 20)), y = b.y0 + ((i * 53) % (b.h + 10)); for (let k = 0; k < 5; k++) ell(g, x + 5 * Math.cos(k * 1.256), y + 5 * Math.sin(k * 1.256), 3, 3, i % 2 ? "#e57a9a" : "#6aa3d9", 0); ell(g, x, y, 2, 2, "#f5c02e", 0); }
  const c = "#8a5fb0", dk = mulc(c, 0.75);
  for (const s of [-1, 1]) { P(g, [[b.cx + s * 16, b.y0 - 10], [b.cx + s * (b.w / 2 + 22), b.y0 - 14], [b.cx + s * (b.w / 2 + 22), b.y1 + 24], [b.cx + s * 26, b.y1 + 24], [b.cx + s * 20, b.y0 + 60]]); fillLine(g, c, 3);
    g.save(); g.globalAlpha = 0.25; for (let y = b.y0; y < b.y1 + 20; y += 9) line(g, [[b.cx + s * 30, y], [b.cx + s * (b.w / 2 + 20), y]], 1.4, dk); g.restore(); }
  for (const k of [80, 110, 140, 170]) ell(g, b.cx - 24, b.y0 + k, 4.5, 4.5, "#f3eee2", 1.6);
  for (const s of [-1, 1]) { P(g, [[b.cx + s * 36, b.y0 + 130], [b.cx + s * 64, b.y0 + 130], [b.cx + s * 64, b.y0 + 160], [b.cx + s * 36, b.y0 + 160]]); fillLine(g, dk, 2.2); }
  for (let i = 0; i <= 12; i++) { const t = i / 12; ell(g, b.cx - 26 + 52 * t, b.y0 - 6 + 30 * Math.sin(Math.PI * t), 4.5, 4.5, "#fbf7ee", 1.4); }
  ell(g, b.cx + 46, b.y0 + 30, 9, 9, "#3ab86a", 2); ell(g, b.cx + 46, b.y0 + 30, 4, 4, "#e5c158", 1);
};
// cop: navy shirt, badge, shoulder radio, epaulettes, name tag, duty belt
OUTFIT.cop = (g, b, o) => {
  const c = "#2a3a5e", dk = mulc(c, 0.72);
  g.fillStyle = c; g.fillRect(b.x0 - 20, b.y0 - 20, b.w + 40, b.h + 40);
  for (const s of [-1, 1]) { P(g, [[b.cx, b.y0 + 6], [b.cx + s * 28, b.y0 - 10], [b.cx + s * 22, b.y0 + 22]]); fillLine(g, mulc(c, 1.15), 2.4); }
  P(g, [[b.cx - 7, b.y0 + 6], [b.cx + 7, b.y0 + 6], [b.cx + 10, b.y0 + 80], [b.cx, b.y0 + 92], [b.cx - 10, b.y0 + 80]]); fillLine(g, "#141826", 2.4); ell(g, b.cx, b.y0 + 54, 4, 2, "#e5c158", 1);
  line(g, [[b.cx + 2, b.y0 + 92], [b.cx + 2, b.y1]], 2, dk); for (const k of [110, 140]) ell(g, b.cx + 10, b.y0 + k, 3.5, 3.5, "#c9cfd6", 1.2);
  for (const s of [-1, 1]) { P(g, [[b.cx + s * 26, b.y0 + 30], [b.cx + s * 62, b.y0 + 30], [b.cx + s * 62, b.y0 + 64], [b.cx + s * 44, b.y0 + 70], [b.cx + s * 26, b.y0 + 64]]); fillLine(g, dk, 2.2); P(g, [[b.cx + s * 46, b.y0 - 18], [b.cx + s * 82, b.y0 - 6], [b.cx + s * 80, b.y0 + 4], [b.cx + s * 46, b.y0 - 6]]); fillLine(g, dk, 2.2); ell(g, b.cx + s * 52, b.y0 - 10, 3, 3, "#e5c158", 1); }
  const st = [[b.cx - 44, b.y0 + 14], [b.cx - 36, b.y0 + 18], [b.cx - 28, b.y0 + 14], [b.cx - 26, b.y0 + 30], [b.cx - 36, b.y0 + 44], [b.cx - 46, b.y0 + 30]]; P(g, st); fillLine(g, "#f3cf63", 2.4); ell(g, b.cx - 36, b.y0 + 29, 5, 5, "#c9a23e", 1.4);
  P(g, [[b.cx + 30, b.y0 + 72], [b.cx + 62, b.y0 + 72], [b.cx + 62, b.y0 + 82], [b.cx + 30, b.y0 + 82]]); fillLine(g, "#e5c158", 1.6);
  P(g, [[b.cx + 56, b.y0 - 4], [b.cx + 74, b.y0 - 4], [b.cx + 74, b.y0 + 24], [b.cx + 56, b.y0 + 24]]); fillLine(g, "#1d1a20", 2.2); line(g, [[b.cx + 70, b.y0 - 4], [b.cx + 72, b.y0 - 20]], 3, "#1d1a20"); line(g, qc([b.cx + 60, b.y0 + 24], [b.cx + 50, b.y0 + 60], [b.cx + 66, b.y0 + 90]), 2, "#1d1a20");
  const by = b.y1 - 16; g.fillStyle = "#16161c"; g.fillRect(b.x0 - 20, by, b.w + 40, 20); line(g, [[b.x0 - 20, by], [b.x1 + 20, by]], 2.4); line(g, [[b.x0 - 20, by + 20], [b.x1 + 20, by + 20]], 2.4);
  P(g, [[b.cx - 12, by - 1], [b.cx + 12, by - 1], [b.cx + 12, by + 21], [b.cx - 12, by + 21]]); fillLine(g, "#c9cfd6", 2.2);
  for (const dx of [-60, -36, 36, 58]) { P(g, [[b.cx + dx - 9, by - 4], [b.cx + dx + 9, by - 4], [b.cx + dx + 9, by + 26], [b.cx + dx - 9, by + 26]]); fillLine(g, "#22222a", 2); }
  g.fillStyle = "#1e2a44"; g.fillRect(b.x0 - 20, by + 20, b.w + 40, 40);
};
HATS.copcap = (g, cx, cy, o) => { const c = "#1e2a44"; g.save(); g.translate(cx, cy - 10);
  P(g, [[-96, -40], ...qc([-96, -40], [-110, -120], [0, -118]), ...qc([0, -118], [110, -120], [96, -40])]); fillLine(g, c, 3.5);
  g.fillStyle = "#141826"; g.fillRect(-96, -58, 192, 20); line(g, [[-96, -58], [96, -58]], 2.5); line(g, [[-96, -38], [96, -38]], 2.5);
  const st = [[0, -98], [8, -92], [16, -96], [14, -80], [0, -70], [-14, -80], [-16, -96], [-8, -92]]; P(g, st); fillLine(g, "#f3cf63", 2.4);
  P(g, [[-90, -36], ...qc([-90, -36], [0, -10], [90, -36]), [70, -40], ...qc([70, -40], [0, -26], [-70, -40])]); fillLine(g, "#0f121c", 2.5); line(g, qc([-50, -32], [0, -22], [50, -32]), 3, "#4a5470"); g.restore(); };
// upgraded props
PROPS.tuning_fork2 = (g, x, y) => { const m = "#c9d1d9", sh = "#ffffff"; line(g, [[x, y + 54], [x, y]], 10); line(g, [[x, y + 54], [x, y]], 6, m); ell(g, x, y + 58, 9, 9, m, 3);
  for (const s of [-1, 1]) { line(g, qc([x + s * 16, y - 78], [x + s * 16, y], [x, y]), 10); line(g, qc([x + s * 16, y - 78], [x + s * 16, y], [x, y]), 6, m); }
  line(g, [[x - 18, y - 70], [x - 18, y - 30]], 2, sh);
  for (const s of [-1, 1]) for (const k of [1, 2]) line(g, qc([x + s * (22 + k * 12), y - 74], [x + s * (32 + k * 12), y - 46], [x + s * (22 + k * 12), y - 18]), 3, "#241726");
  g.fillStyle = "#2f6fb0"; g.font = "28px sans-serif"; g.textAlign = "center"; g.fillText("♪", x + 58, y - 70); };
PROPS.saw2 = (g, x, y) => { const bl = [[x + 16, y - 16], [x + 160, y - 30], [x + 164, y - 2], [x + 16, y + 18]]; P(g, bl); fillLine(g, "#dfe4e9", 3);
  line(g, [[x + 30, y - 10], [x + 150, y - 22]], 2, "#ffffff"); for (let i = 0; i < 10; i++) { const xx = x + 22 + i * 14; P(g, [[xx, y + 17 - i * 0.2], [xx + 7, y + 26], [xx + 14, y + 16 - i * 0.2]]); fillLine(g, "#dfe4e9", 2); }
  const h = [[x - 24, y - 26], [x + 22, y - 26], [x + 22, y + 26], [x - 24, y + 26]]; P(g, h); fillLine(g, "#a8743f", 3); ell(g, x - 2, y, 12, 9, "#f6efe0", 2.4); for (const dy of [-16, 16]) ell(g, x + 16, y + dy, 3, 3, "#e5c158", 1); };
PROPS.donut2 = (g, x, y) => { ell(g, x, y, 32, 25, "#d9934a", 3); P(g, [[x - 28, y - 4], [x - 20, y - 18], [x, y - 24], [x + 22, y - 18], [x + 30, y - 2], [x + 18, y + 6], [x + 4, y + 2], [x - 12, y + 8]]); fillLine(g, "#f08fb0", 0); ell(g, x, y - 3, 9, 7, "#fff6e6", 2.5);
  for (const [dx, dy, c] of [[-16, -10, "#4aa3df"], [10, -14, "#f5c02e"], [16, -2, "#3ab86a"], [-6, -18, "#ffffff"], [-20, 0, "#c0392b"]]) line(g, [[x + dx, y + dy], [x + dx + 6, y + dy + 3]], 3.2, c); P(g, [[x + 18, y - 22], [x + 30, y - 10], [x + 26, y - 26]]); fillLine(g, "#f6efe0", 2); };
PROPS.car_keys2 = (g, x, y) => { ell(g, x, y - 14, 15, 15, null, 3.5); P(g, [[x - 13, y], [x + 13, y], [x + 13, y + 40], [x - 13, y + 40]]); fillLine(g, "#2a2a33", 2.5); ell(g, x, y + 12, 5, 5, "#c0392b", 1.2); ell(g, x, y + 28, 5, 5, "#3ab86a", 1.2);
  line(g, [[x + 4, y + 40], [x + 4, y + 76], [x + 12, y + 70], [x + 4, y + 62]], 4.5, "#c9cfd6"); P(g, [[x - 26, y - 20], [x - 10, y - 20], [x - 18, y - 2]]); fillLine(g, "#f08fb0", 2); };
PROPS.steering = (g, x, y) => { ell(g, x, y, 54, 54, null, 12); ell(g, x, y, 54, 54, null, 0); g.save(); g.strokeStyle = "#2a2a33"; g.lineWidth = 8; g.beginPath(); g.arc(x, y, 54, 0, 7); g.stroke(); g.restore();
  for (const a of [Math.PI / 2, Math.PI * 1.15, -Math.PI * 0.15]) { line(g, [[x, y], [x + 50 * Math.cos(a), y + 50 * Math.sin(a)]], 10); line(g, [[x, y], [x + 50 * Math.cos(a), y + 50 * Math.sin(a)]], 6, "#3a3a44"); }
  ell(g, x, y, 16, 16, "#3a3a44", 3); ell(g, x, y, 7, 7, "#c0392b", 1.4); };
PROPS.radar = (g, x, y) => { P(g, [[x - 20, y - 30], [x + 50, y - 30], [x + 56, y - 4], [x - 20, y - 4]]); fillLine(g, "#2a2a33", 3); ell(g, x + 56, y - 17, 10, 16, "#9aa3ab", 2.6); P(g, [[x - 14, y - 4], [x + 6, y - 4], [x + 2, y + 40], [x - 14, y + 40]]); fillLine(g, "#2a2a33", 3);
  P(g, [[x - 14, y - 26], [x + 22, y - 26], [x + 22, y - 10], [x - 14, y - 10]]); fillLine(g, "#1d2b1d", 1.6); g.fillStyle = "#6af06a"; g.font = "bold 13px monospace"; g.textAlign = "center"; g.fillText("88", x + 4, y - 13); };


// "Why Pirates Really Wore Eye Patches" — cast (same locked Ricks look, tailored detail)
HATS.tricorne = (g, cx, cy, o) => { const c = o.hatCol ?? "#1e1a20", tr = o.trim ?? "#e5c158"; g.save(); g.translate(cx, cy - 10);
  const crown = [[-88, -40], ...qc([-88, -40], [-92, -150], [0, -150]), ...qc([0, -150], [92, -150], [88, -40])]; softShade(g, crown, 0, -100, 100, c, mulc(c, 0.7)); P(g, crown); fillLine(g, null);
  const brim = [[-170, -30], ...qc([-170, -30], [-150, -120], [-80, -118]), ...qc([-80, -118], [0, -60], [80, -118]), ...qc([80, -118], [150, -120], [170, -30]), ...qc([170, -30], [0, 10], [-170, -30])]; softShade(g, brim, 0, -60, 170, c, mulc(c, 0.65)); P(g, brim); fillLine(g, null);
  line(g, [[-166, -32], ...qc([-166, -32], [-148, -114], [-82, -112]), ...qc([-82, -112], [0, -56], [82, -112]), ...qc([82, -112], [148, -114], [166, -32])], 6, tr);
  if (o.skull !== false) { ell(g, 0, -70, 20, 18, "#f2efe6", 3); ell(g, -7, -72, 5, 5, "#1a1418", 0); ell(g, 7, -72, 5, 5, "#1a1418", 0); for (const s of [-1, 1]) line(g, [[-26 * s, -48], [26 * s, -34]], 5, "#f2efe6"); }
  if (o.feather) { const f = [[90, -100], ...qc([90, -100], [170, -190], [230, -170]), ...qc([230, -170], [160, -140], [100, -90])]; P(g, f); fillLine(g, o.feather, 4); for (let i = 0; i < 6; i++) line(g, [[110 + i * 18, -110 - i * 10], [120 + i * 18, -130 - i * 12]], 2, mulc(o.feather, 0.7)); }
  g.restore(); };
HATS.bandana = (g, cx, cy, o) => { const c = o.hatCol ?? "#c0392b"; const d = [[cx - 104, cy - 20], ...qc([cx - 104, cy - 20], [cx - 108, cy - 140], [cx, cy - 136]), ...qc([cx, cy - 136], [cx + 108, cy - 140], [cx + 104, cy - 20]), ...qc([cx + 104, cy - 20], [cx, cy - 52], [cx - 104, cy - 20])]; softShade(g, d, cx, cy - 90, 100, c, mulc(c, 0.7)); clip(g, d, () => { for (let i = 0; i < 18; i++) ell(g, cx - 90 + (i % 6) * 36 + (Math.floor(i / 6) % 2) * 18, cy - 120 + Math.floor(i / 6) * 32, 6, 6, "#f6efe0", 0); }); P(g, d); fillLine(g, null);
  P(g, [[cx + 96, cy - 50], [cx + 150, cy - 30], [cx + 160, cy + 10], [cx + 112, cy - 20]]); fillLine(g, c, 6); P(g, [[cx + 96, cy - 50], [cx + 140, cy - 70], [cx + 170, cy - 50], [cx + 118, cy - 36]]); fillLine(g, mulc(c, 0.85), 6); };
OUTFIT.pirateCoat = (g, b, o) => { const c = o.top ?? "#8a1e24", dk = mulc(c, 0.7), tr = o.trim ?? "#e5c158";
  g.fillStyle = "#f4efe2"; g.fillRect(b.x0 - 20, b.y0 - 20, b.w + 40, b.h + 40); for (let i = 0; i < 5; i++) line(g, qc([b.cx - 26, b.y0 + 10 + i * 18], [b.cx, b.y0 + 22 + i * 18], [b.cx + 26, b.y0 + 10 + i * 18]), 2.5, "#cfc6b2");
  g.fillStyle = o.vest ?? "#2a3a5a"; g.fillRect(b.cx - 40, b.y0 + 90, 80, b.h - 60); for (let i = 0; i < 4; i++) ell(g, b.cx, b.y0 + 104 + i * 22, 4, 4, tr, 1.5);
  for (const s of [-1, 1]) { const pts = [[b.cx + s * 34, b.y0 - 14], [b.cx + s * (b.w / 2 + 24), b.y0 - 16], [b.cx + s * (b.w / 2 + 28), b.y1 + 30], [b.cx + s * 46, b.y1 + 30], [b.cx + s * 40, b.y0 + 110]]; P(g, pts); fillLine(g, c, 3.5);
    P(g, [[b.cx + s * 34, b.y0 - 14], [b.cx + s * 70, b.y0 - 10], [b.cx + s * 60, b.y0 + 60], [b.cx + s * 40, b.y0 + 110]]); fillLine(g, dk, 3); line(g, [[b.cx + s * 40, b.y0 + 110], [b.cx + s * 46, b.y1 + 30]], 5, tr); line(g, [[b.cx + s * 34, b.y0 - 14], [b.cx + s * 40, b.y0 + 110]], 5, tr);
    for (let i = 0; i < 3; i++) ell(g, b.cx + s * 58, b.y0 + 120 + i * 26, 6, 6, tr, 2); P(g, [[b.cx + s * 60, b.y0 + 190], [b.cx + s * 96, b.y0 + 188], [b.cx + s * 96, b.y0 + 212], [b.cx + s * 60, b.y0 + 214]]); fillLine(g, dk, 2.5); }
  const by = b.y1 - 30; P(g, [[b.x0 - 20, by], [b.x1 + 20, by - 6], [b.x1 + 20, by + 24], [b.x0 - 20, by + 30]]); fillLine(g, o.sash ?? "#c0392b", 3); line(g, qc([b.x1 - 10, by + 20], [b.x1 + 20, by + 60], [b.x1 + 4, by + 90]), 10, o.sash ?? "#c0392b");
  const bb = by + 34; g.fillStyle = "#3a2416"; g.fillRect(b.x0 - 20, bb, b.w + 40, 16); line(g, [[b.x0 - 20, bb], [b.x1 + 20, bb]], 2.5); line(g, [[b.x0 - 20, bb + 16], [b.x1 + 20, bb + 16]], 2.5); P(g, [[b.cx - 14, bb - 4], [b.cx + 14, bb - 4], [b.cx + 14, bb + 20], [b.cx - 14, bb + 20]]); fillLine(g, tr, 3);
  g.fillStyle = o.pants ?? "#3a2e28"; g.fillRect(b.x0 - 20, bb + 16, b.w + 40, 40); };
OUTFIT.striped = (g, b, o) => { const c = o.top ?? "#1f3a6a"; g.fillStyle = "#f4efe2"; g.fillRect(b.x0 - 20, b.y0 - 20, b.w + 40, b.h + 40); for (let y = b.y0 - 20; y < b.y1 + 20; y += 26) { g.fillStyle = c; g.fillRect(b.x0 - 20, y, b.w + 40, 13); }
  if (o.vest) for (const s of [-1, 1]) { P(g, [[b.cx + s * 20, b.y0 - 10], [b.cx + s * (b.w / 2 + 22), b.y0 - 14], [b.cx + s * (b.w / 2 + 22), b.y1 - 10], [b.cx + s * 24, b.y1 - 10]]); fillLine(g, o.vest, 3); line(g, [[b.cx + s * 22, b.y0 - 10], [b.cx + s * 24, b.y1 - 10]], 3); }
  P(g, sup(b.cx, b.y0 + 2, 46, 16, 2, 2)); fillLine(g, "#f4efe2", 3);
  const by = b.y1 - 24; g.fillStyle = "#3a2416"; g.fillRect(b.x0 - 20, by, b.w + 40, 18); line(g, [[b.x0 - 20, by], [b.x1 + 20, by]], 2.5); line(g, [[b.x0 - 20, by + 18], [b.x1 + 20, by + 18]], 2.5); P(g, [[b.cx - 12, by - 3], [b.cx + 12, by - 3], [b.cx + 12, by + 21], [b.cx - 12, by + 21]]); fillLine(g, "#b8bec4", 3);
  g.fillStyle = o.pants ?? "#6b5a48"; g.fillRect(b.x0 - 20, by + 18, b.w + 40, 40); if (o.patch) { P(g, [[b.cx + 30, by + 26], [b.cx + 54, by + 26], [b.cx + 54, by + 46], [b.cx + 30, by + 46]]); fillLine(g, o.patch, 2); } };
OUTFIT.merchant = (g, b, o) => { const c = o.top ?? "#2a4a7a", tr = o.trim ?? "#e5c158"; g.fillStyle = c; g.fillRect(b.x0 - 20, b.y0 - 20, b.w + 40, b.h + 40);
  P(g, [[b.cx - 30, b.y0 - 12], [b.cx + 30, b.y0 - 12], [b.cx, b.y0 + 60]]); fillLine(g, "#f4efe2", 3); P(g, [[b.cx - 14, b.y0 - 8], [b.cx + 14, b.y0 - 8], [b.cx + 18, b.y0 + 14], [b.cx, b.y0 + 4], [b.cx - 18, b.y0 + 14]]); fillLine(g, "#f4efe2", 2.5);
  for (const s of [-1, 1]) { line(g, [[b.cx + s * 30, b.y0 - 12], [b.cx + s * 8, b.y0 + 70]], 4, mulc(c, 0.7)); for (let i = 0; i < 4; i++) ell(g, b.cx + s * 24, b.y0 + 84 + i * 26, 5, 5, tr, 2); P(g, [[b.cx + s * 50, b.y0 - 18], [b.cx + s * 86, b.y0 - 8], [b.cx + s * 84, b.y0 + 4], [b.cx + s * 50, b.y0 - 6]]); fillLine(g, tr, 2.5); }
  g.fillStyle = "#f4efe2"; g.fillRect(b.x0 - 20, b.y1 - 6, b.w + 40, 40); };
PROPS.cutlass = (g, x, y) => { const bl = [[x - 6, y - 16], ...qc([x - 6, y - 16], [x - 70, y - 90], [x - 150, y - 150]), ...qc([x - 150, y - 150], [x - 60, y - 70], [x + 10, y - 22])]; P(g, bl); fillLine(g, "#dfe4e9", 3.5); line(g, qc([x - 12, y - 28], [x - 66, y - 88], [x - 128, y - 136]), 2.5, "#ffffff");
  P(g, [[x - 28, y - 30], [x + 22, y - 6], [x + 16, y + 4], [x - 34, y - 20]]); fillLine(g, "#e5c158", 3); line(g, qc([x + 18, y - 4], [x + 30, y + 30], [x - 4, y + 36]), 5, "#e5c158"); P(g, [[x - 8, y - 10], [x + 8, y - 6], [x + 6, y + 30], [x - 8, y + 28]]); fillLine(g, "#5a3220", 3); ell(g, x - 1, y + 34, 9, 7, "#e5c158", 2.5); };
PROPS.fryingpan = (g, x, y) => { ell(g, x + 4, y - 80, 52, 46, "#2a2a30", 4); ell(g, x + 4, y - 82, 40, 34, "#3a3a42", 0); line(g, qc([x - 18, y - 96], [x, y - 108], [x + 24, y - 104]), 3, "#6a6a74"); line(g, [[x, y - 34], [x - 2, y + 30]], 14, LINE); line(g, [[x, y - 34], [x - 2, y + 30]], 9, "#5a3220"); };
PROPS.spyglass = (g, x, y) => { for (const [a, b2, r, c] of [[0, 40, 14, "#e5c158"], [40, 80, 12, "#6a3a20"], [80, 120, 10, "#e5c158"]]) { P(g, [[x - r, y - a], [x + r, y - a], [x + r, y - b2], [x - r, y - b2]]); fillLine(g, c, 3); } ell(g, x, y - 122, 10, 5, "#bfe6f5", 2.5); };
PROPS.lantern = (g, x, y) => { line(g, qc([x - 18, y - 70], [x, y - 100], [x + 18, y - 70]), 4); P(g, [[x - 26, y - 70], [x + 26, y - 70], [x + 22, y - 60], [x - 22, y - 60]]); fillLine(g, "#2a2a30", 3); P(g, [[x - 22, y - 60], [x + 22, y - 60], [x + 22, y], [x - 22, y]]); fillLine(g, "#ffd77a", 3); ell(g, x, y - 30, 8, 14, "#ff9a2a", 0); for (const s of [-1, 1]) line(g, [[x + s * 22, y - 60], [x + s * 22, y]], 5, "#2a2a30"); P(g, [[x - 26, y], [x + 26, y], [x + 26, y + 10], [x - 26, y + 10]]); fillLine(g, "#2a2a30", 3); };
PROPS.coin = (g, x, y) => { ell(g, x, y - 20, 26, 26, "#f3cf63", 4); ell(g, x, y - 20, 17, 17, "#e5b84a", 2); g.fillStyle = "#b8902a"; g.font = "bold 22px sans-serif"; g.textAlign = "center"; g.fillText("$", x, y - 12); };
PROPS.parrot = (g, x, y) => { const R2 = "#e2302a"; P(g, [[x - 20, y - 10], ...qc([x - 20, y - 10], [x - 30, y - 70], [x, y - 90]), ...qc([x, y - 90], [x + 30, y - 70], [x + 20, y - 10])]); fillLine(g, R2, 4); ell(g, x + 2, y - 96, 24, 22, R2, 4); ell(g, x + 8, y - 100, 7, 7, "#ffffff", 2.5); ell(g, x + 10, y - 100, 3, 3, "#1a1418", 0); P(g, [[x + 20, y - 100], [x + 40, y - 94], [x + 26, y - 82]]); fillLine(g, "#f3cf63", 3); P(g, [[x - 24, y - 60], [x - 4, y - 70], [x - 10, y - 20], [x - 30, y - 24]]); fillLine(g, "#3a7ae0", 3); P(g, [[x - 6, y - 10], [x + 6, y - 10], [x + 10, y + 30], [x - 10, y + 30]]); fillLine(g, "#3ab86a", 3); };

PROPS.drumstick = (g, x, y) => { P(g, [[x - 6, y - 10], [x + 6, y - 10], [x + 8, y - 60], [x - 8, y - 60]]); fillLine(g, "#f4efe2", 3); ell(g, x - 8, y - 66, 10, 10, "#f4efe2", 3); ell(g, x + 8, y - 66, 10, 10, "#f4efe2", 3); P(g, [[x - 34, y - 10], ...qc([x - 34, y - 10], [x - 40, y + 60], [x, y + 70]), ...qc([x, y + 70], [x + 40, y + 60], [x + 34, y - 10]), ...qc([x + 34, y - 10], [x, y - 30], [x - 34, y - 10])]); fillLine(g, "#b8692a", 4); line(g, qc([x - 18, y + 10], [x - 6, y + 40], [x + 14, y + 44]), 4, "#d88a40"); };

// ===== EGYPT =====
HATS.nemes = (g, cx, cy, o) => { const c1 = o.hatCol ?? "#f2efe6", c2 = o.stripe ?? "#2f6fb0", gold = o.trim ?? null; g.save(); g.translate(cx, cy);
  for (const s of [-1, 1]) { const lp = [[s * 96, -40], [s * 138, 40], [s * 128, 170], [s * 92, 176], [s * 96, 40]]; P(g, lp); fillLine(g, c1, 0); clip(g, lp, () => { for (let y = -40; y < 180; y += 22) { g.fillStyle = c2; g.fillRect(-160, y, 320, 10); } }); P(g, lp); fillLine(g, null, 5); }
  const top = [[-100, -10], ...qc([-100, -10], [-112, -150], [0, -150]), ...qc([0, -150], [112, -150], [100, -10]), [86, -30], ...qc([86, -30], [0, -64], [-86, -30])]; P(g, top); fillLine(g, c1, 0);
  clip(g, top, () => { for (let x = -120; x < 120; x += 24) { g.fillStyle = c2; P(g, [[x, -160], [x + 11, -160], [x + 6 + x * 0.1, 0], [x - 5 + x * 0.1, 0]]); g.fill(); } }); P(g, top); fillLine(g, null, 6);
  clip(g, top, () => { const gr = g.createLinearGradient(-110, 0, 110, 0); gr.addColorStop(0, 'rgba(255,255,255,0.18)'); gr.addColorStop(0.5, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(20,10,30,0.25)'); g.fillStyle = gr; g.fillRect(-130, -170, 260, 180); for (const x of [-60, -20, 30, 70]) line(g, qc([x, -140], [x * 1.08, -90], [x * 1.12, -40]), 2.5, 'rgba(40,30,50,0.25)'); });
  line(g, qc([-92, -34], [0, -70], [92, -34]), 14, gold ?? '#e5c158'); line(g, qc([-92, -40], [0, -76], [92, -40]), 2.5, '#fff3b8'); line(g, qc([-92, -27], [0, -63], [92, -27]), 3, LINE);
  if (o.cobra) { P(g, [[-12, -62], ...qc([-12, -62], [-22, -110], [0, -124]), ...qc([0, -124], [22, -110], [12, -62])]); fillLine(g, "#e5c158", 4); ell(g, 0, -112, 6, 6, "#c0392b", 2); }
  g.restore(); };
HATS.shaved = (g, cx, cy, o) => { };
OUTFIT.kilt = (g, b, o) => { g.fillStyle = HEAD; g.fillRect(b.x0 - 20, b.y0 - 20, b.w + 40, b.h + 40); line(g, qc([b.cx - 24, b.y0 + 110], [b.cx, b.y0 + 120], [b.cx + 24, b.y0 + 110]), 3, HEAD_SH);
  const col = o.collar ?? ["#2f6fb0", "#e5c158", "#c0392b"]; for (let i = 2; i >= 0; i--) { P(g, sup(b.cx, b.y0 - 4, 76, 50 + i * 15, 2, 2)); fillLine(g, col[i], 3); }
  for (let i = 0; i < 3; i++) { const ry = 50 + i * 15 - 7; for (let k = 0; k < 15; k++) { const a = Math.PI * (0.12 + 0.76 * k / 14); ell(g, b.cx + Math.cos(a) * 68, b.y0 - 4 + Math.sin(a) * ry, 3.2, 3.2, 'rgba(255,255,255,0.55)', 0); } }
  P(g, sup(b.cx, b.y0 - 10, 44, 16, 2, 2)); fillLine(g, HEAD, 0);
  const ky = b.y1 - 70; P(g, [[b.x0 - 20, ky], [b.x1 + 20, ky], [b.x1 + 30, b.y1 + 40], [b.x0 - 30, b.y1 + 40]]); fillLine(g, o.kilt ?? "#f4efe2", 3);
  for (let i = -3; i <= 3; i++) line(g, [[b.cx + i * 16, ky + 18], [b.cx + i * 20, b.y1 + 40]], 2, "#d8d0bc");
  P(g, [[b.cx - 18, ky + 14], [b.cx + 18, ky + 14], [b.cx + 26, b.y1 + 40], [b.cx - 26, b.y1 + 40]]); fillLine(g, o.apron ?? "#e9dfc6", 2.5);
  for (let i = -4; i <= 4; i++) { const x = b.cx + i * 14; g.fillStyle = 'rgba(80,60,30,0.10)'; P(g, [[x, ky + 14], [x + 6, ky + 14], [x + 10, b.y1 + 40], [x + 3, b.y1 + 40]]); g.fill(); }
  g.fillStyle = o.belt ?? "#c88a3a"; g.fillRect(b.x0 - 20, ky - 4, b.w + 40, 18); line(g, [[b.x0 - 20, ky - 4], [b.x1 + 20, ky - 4]], 2.5); line(g, [[b.x0 - 20, ky + 14], [b.x1 + 20, ky + 14]], 2.5); for (let x = b.x0 - 10; x < b.x1 + 20; x += 16) ell(g, x, ky + 5, 3, 3, 'rgba(255,240,180,0.7)', 0); P(g, sup(b.cx + 10, ky + 5, 12, 12, 2, 2)); fillLine(g, o.belt ?? '#c88a3a', 2.5); };
OUTFIT.priest = (g, b, o) => { g.fillStyle = o.top ?? "#f4efe2"; g.fillRect(b.x0 - 20, b.y0 - 20, b.w + 40, b.h + 40); for (let i = -3; i <= 3; i++) line(g, [[b.cx + i * 18, b.y0 + 120], [b.cx + i * 22, b.y1 + 30]], 2, "#d8d0bc");
  const sash = [[b.x0 - 20, b.y0 + 10], [b.x0 + 30, b.y0 - 20], [b.x1 + 20, b.y1 - 60], [b.x1 + 20, b.y1 + 10], [b.x1 - 40, b.y1 + 10]]; P(g, sash); fillLine(g, "#e0a85a", 3);
  clip(g, sash, () => { for (let i = 0; i < 26; i++) { const x = b.x0 + (i * 37) % (b.w + 40) - 10, y = b.y0 + ((i * 53) % b.h); ell(g, x, y, 7, 5, "#5a3a1e", 0); ell(g, x + 2, y, 3, 2, "#e0a85a", 0); } }); P(g, sash); fillLine(g, null, 3);
  const col = ["#2f6fb0", "#e5c158", "#3ab0a0"]; for (let i = 2; i >= 0; i--) { P(g, sup(b.cx, b.y0 - 4, 76, 50 + i * 15, 2, 2)); fillLine(g, col[i], 3); } P(g, sup(b.cx, b.y0 - 10, 44, 16, 2, 2)); fillLine(g, HEAD, 0);
  { const lx = b.x0 + 22, ly = b.y0 + 58; ell(g, lx, ly, 22, 19, '#e0a85a', 3); for (const s of [-1, 1]) ell(g, lx + s * 14, ly - 16, 7, 7, '#e0a85a', 2.5); ell(g, lx - 7, ly - 3, 3, 3, LINE, 0); ell(g, lx + 7, ly - 3, 3, 3, LINE, 0); ell(g, lx, ly + 7, 6, 4, '#5a3a1e', 0); for (const [dx, dy] of [[-12, 8], [12, 8], [0, -12]]) ell(g, lx + dx, ly + dy, 3, 2, '#5a3a1e', 0); }
  for (const dx of [-20, -8, 4, 16]) { line(g, [[b.cx + dx, b.y1 - 16], [b.cx + dx + 2, b.y1 + 20]], 4, '#e5c158'); }
  g.fillStyle = "#e5c158"; g.fillRect(b.x0 - 20, b.y1 - 30, b.w + 40, 14); line(g, [[b.x0 - 20, b.y1 - 30], [b.x1 + 20, b.y1 - 30]], 2.5); };
OUTFIT.pharaoh = (g, b, o) => { OUTFIT.kilt(g, b, { ...o, collar: ["#1f3f8a", "#e5c158", "#3ab0a0"], belt: "#e5c158", apron: "#e5c158" }); for (let i = 0; i < 4; i++) line(g, [[b.cx - 18 + i * 12, b.y1 - 50], [b.cx - 22 + i * 15, b.y1 + 36]], 3, "#1f3f8a"); };
OUTFIT.robe = (g, b, o) => { const c = o.top ?? "#e9dfc6"; g.fillStyle = c; g.fillRect(b.x0 - 20, b.y0 - 20, b.w + 40, b.h + 40); P(g, sup(b.cx, b.y0 + 2, 40, 18, 2, 2)); fillLine(g, HEAD, 3);
  line(g, [[b.x0 - 20, b.y0 + 120], [b.x1 + 20, b.y0 + 130]], 10, o.sash ?? "#b0522a"); for (let i = -2; i <= 2; i++) line(g, [[b.cx + i * 20, b.y0 + 150], [b.cx + i * 24, b.y1 + 30]], 2, mulc(c, 0.85)); };
PROPS.staff = (g, x, y) => { line(g, [[x, y + 120], [x, y - 210]], 13); line(g, [[x, y + 120], [x, y - 210]], 8, "#b8862a"); P(g, [[x, y - 210], ...qc([x, y - 210], [x - 4, y - 260], [x + 30, y - 262]), [x + 34, y - 246], ...qc([x + 34, y - 246], [x + 10, y - 246], [x + 10, y - 210])]); fillLine(g, "#e5c158", 4); };
PROPS.bread = (g, x, y) => { ell(g, x, y - 20, 40, 26, "#d8913e", 4); for (let i = -1; i <= 1; i++) line(g, qc([x + i * 14 - 6, y - 36], [x + i * 14, y - 22], [x + i * 14 - 4, y - 6]), 3, "#a8642a"); };
PROPS.fishbowl = (g, x, y) => { ell(g, x, y - 18, 48, 22, "#c87a3a", 4); ell(g, x, y - 26, 38, 10, "#e8d6b0", 2.5); P(g, [[x - 20, y - 40], ...qc([x - 20, y - 40], [x, y - 60], [x + 22, y - 40]), [x + 34, y - 50], [x + 34, y - 30], [x + 22, y - 40]]); fillLine(g, "#9ab0c0", 3); };
PROPS.sack = (g, x, y) => { const s = [[x - 34, y + 30], ...qc([x - 34, y + 30], [x - 50, y - 40], [x - 14, y - 60]), [x - 20, y - 80], [x + 20, y - 80], [x + 14, y - 60], ...qc([x + 14, y - 60], [x + 50, y - 40], [x + 34, y + 30])]; P(g, s); fillLine(g, "#d6b87a", 4); line(g, [[x - 16, y - 62], [x + 16, y - 62]], 5, "#8a6a3a"); };
PROPS.scroll = (g, x, y) => { P(g, [[x - 40, y - 70], [x + 40, y - 70], [x + 40, y + 10], [x - 40, y + 10]]); fillLine(g, "#f1e2b8", 3.5); for (let i = 0; i < 4; i++) line(g, [[x - 28, y - 54 + i * 16], [x + 24, y - 54 + i * 16]], 3, "#8a6a4a"); for (const yy of [-70, 10]) { ell(g, x - 42, yy, 8, 10, "#c8a46a", 3); ell(g, x + 42, yy, 8, 10, "#c8a46a", 3); } };
// cartoon cat / rat (same ink + style as the cast)
export const cat = (g, o = {}, op = {}) => { const fur = o.fur ?? "#e8a55a", dk = mulc(fur, 0.72), pose = op.pose ?? "sit", t = op.t ?? 0, look = op.look ?? 0, blink = op.blink;
  g.save(); g.scale(op.flip ? -1 : 1, 1);
  if (pose === "sit") {
    const tail = qc([60, -20], [150, -40 + Math.sin(t) * 30], [120, -150 + Math.sin(t * 1.3) * 20]); limbStroke(g, tail, 26, 16, LINE); limbStroke(g, tail, 18, 9, fur);
    const body = sup(0, -95, 82, 100, 2.2, 3.2); softShade(g, body, 0, -110, 100, fur, dk); P(g, body); fillLine(g, null, 7);
    ell(g, 0, -60, 46, 56, mulc(fur, 1.18), 0); for (let k = 0; k < 6; k++) line(g, [[-24 + k * 10, -112 + (k % 2) * 6], [-20 + k * 10, -96 + (k % 2) * 6]], 2.5, mulc(fur, 0.95));
    if (o.stripes !== false) for (const yy of [-150, -120, -90]) for (const s of [-1, 1]) line(g, qc([s * 80, yy], [s * 66, yy + 8], [s * 52, yy + 2]), 6, dk);
    for (const s of [-1, 1]) { ell(g, s * 34, -6, 26, 16, mulc(fur, 1.1), 6); for (const t of [-8, 0, 8]) line(g, [[s * 34 + t, -18], [s * 34 + t, -10]], 2.5, LINE); }
  } else if (pose === "walk" || pose === "pounce") {
    const ph = t, up = pose === "pounce" ? -40 : 0; const tail = qc([-110, -90 + up], [-180, -140 + Math.sin(ph) * 30 + up], [-160, -220 + up]); limbStroke(g, tail, 24, 14, LINE); limbStroke(g, tail, 16, 8, fur);
    for (const [lx, k] of [[-70, 0], [60, Math.PI]]) for (const s of [0, 1]) { const sw = Math.sin(ph * 2 + k + s * Math.PI) * (pose === "pounce" ? 0 : 22); const a = [lx + s * 18, -70 + up], b2 = [lx + s * 18 + sw, -4 + (pose === "pounce" ? -30 : 0)]; line(g, [a, b2], 30); line(g, [a, b2], 20, s ? dk : fur); }
    const body = sup(-10, -100 + up, 120, 52, 2.4, 2.4); softShade(g, body, -10, -110 + up, 110, fur, dk); P(g, body); fillLine(g, null, 7);
    clip(g, body, () => { ell(g, -10, -62 + up, 100, 22, mulc(fur, 1.16), 0); if (o.stripes !== false) for (const xx of [-80, -50, -20, 10]) line(g, qc([xx, -150 + up], [xx + 8, -128 + up], [xx + 2, -108 + up]), 7, dk); for (let k = 0; k < 9; k++) line(g, [[-100 + k * 22, -138 + up + (k % 2) * 6], [-96 + k * 22, -128 + up + (k % 2) * 6]], 2, mulc(fur, 1.25)); }); P(g, body); fillLine(g, null, 7);
  }
  const hx = pose === "sit" ? 0 : 108, hy = pose === "sit" ? -210 : -150 + (pose === "pounce" ? -40 : 0);
  for (const s of [-1, 1]) { const e = [[hx + s * 22, hy - 50], [hx + s * 62, hy - 98], [hx + s * 70, hy - 30]]; P(g, e); fillLine(g, fur, 6); P(g, [[hx + s * 32, hy - 52], [hx + s * 58, hy - 82], [hx + s * 60, hy - 42]]); fillLine(g, "#f2a6a6", 0); }
  for (const s of [-1, 1]) { P(g, [[hx + s * 64, hy + 4], [hx + s * 92, hy + 18], [hx + s * 70, hy + 26], [hx + s * 88, hy + 40], [hx + s * 56, hy + 40]]); fillLine(g, fur, 5); }
  const head = sup(hx, hy, 80, 64, 2.2, 2.6); softShade(g, head, hx, hy - 10, 80, fur, dk); P(g, head); fillLine(g, null, 7);
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) line(g, [[hx + s * (40 + k * 6), hy - 58 + k * 4], [hx + s * (46 + k * 6), hy - 74 + k * 5]], 2, '#ffffff');
  if (o.stripes !== false) for (const s of [-1, 0, 1]) line(g, [[hx + s * 18, hy - 62], [hx + s * 16, hy - 40]], 6, dk);
  ell(g, hx, hy + 22, 34, 22, mulc(fur, 1.2), 0);
  const lx = look * 8; for (const s of [-1, 1]) { if (blink) line(g, qc([hx + s * 28 - 12, hy - 4], [hx + s * 28, hy + 4], [hx + s * 28 + 12, hy - 4]), 6); else if (op.expr === "angry") { ell(g, hx + s * 28 + lx, hy - 2, 12, 12, "#f6e05a", 4); ell(g, hx + s * 28 + lx, hy - 2, 4, 10, LINE, 0); line(g, [[hx + s * 46, hy - 24], [hx + s * 14, hy - 14]], 6); } else { const ix = hx + s * 28 + lx; const ig = g.createRadialGradient(ix, hy + 2, 2, ix, hy, 15); ig.addColorStop(0, o.eye2 ?? '#9ad04a'); ig.addColorStop(1, o.eye ?? '#f6c83a'); P(g, sup(ix, hy - 2, 13, 15, 2, 2)); g.fillStyle = ig; g.fill(); P(g, sup(ix, hy - 2, 13, 15, 2, 2)); fillLine(g, null, 4); ell(g, ix, hy, 5, 11, LINE, 0); ell(g, ix + 4, hy - 7, 3.5, 3.5, '#ffffff', 0); ell(g, ix - 4, hy + 6, 1.8, 1.8, '#ffffff', 0); line(g, qc([ix - 13, hy - 12], [ix, hy - 20], [ix + 13, hy - 12]), 3, LINE); } }
  P(g, [[hx - 9, hy + 12], [hx + 9, hy + 12], [hx, hy + 22]]); fillLine(g, "#e86e78", 3);
  if (op.expr === "hiss" || op.expr === "angry") { P(g, sup(hx, hy + 38, 20, 14, 2, 2)); fillLine(g, MOUTH, 3); P(g, [[hx - 12, hy + 28], [hx - 6, hy + 40], [hx - 2, hy + 28]]); fillLine(g, "#ffffff", 0); P(g, [[hx + 12, hy + 28], [hx + 6, hy + 40], [hx + 2, hy + 28]]); fillLine(g, "#ffffff", 0); }
  else line(g, [...qc([hx - 18, hy + 30], [hx - 9, hy + 38], [hx, hy + 26]), ...qc([hx, hy + 26], [hx + 9, hy + 38], [hx + 18, hy + 30])], 4.5);
  for (const s of [-1, 1]) { for (const k of [-1, 0, 1]) line(g, qc([hx + s * 40, hy + 18 + k * 6], [hx + s * 66, hy + 14 + k * 9], [hx + s * 96, hy + 12 + k * 16]), 2.5); for (const k of [0, 1, 2]) ell(g, hx + s * (18 + k * 7), hy + 24 + (k % 2) * 5, 1.6, 1.6, LINE, 0); }
  if (o.collar) { line(g, qc([hx - 50, hy + 54], [hx, hy + 70], [hx + 50, hy + 54]), 10, o.collar); line(g, qc([hx - 50, hy + 54], [hx, hy + 70], [hx + 50, hy + 54]), 3, LINE); ell(g, hx, hy + 76, 10, 12, '#2f6fb0', 3); ell(g, hx - 3, hy + 72, 3, 3, '#bfe0ff', 0); }
  if (op.prop === "rat") { g.save(); g.translate(hx + 70, hy + 110); g.scale(-0.42, 0.42); rat(g, {}, { pose: "run", expr: "shock" }); g.restore(); }
  g.restore(); };
export const rat = (g, o = {}, op = {}) => { const fur = o.fur ?? "#8a8a94", dk = mulc(fur, 0.7), pose = op.pose ?? "run", t = op.t ?? 0, fat = op.fat ?? 1;
  g.save(); g.scale(op.flip ? -1 : 1, 1); if (pose === "hang") g.rotate(1.4);
  const tail = qc([-90 * fat, -40], [-170, -10 + Math.sin(t) * 20], [-230, -60 + Math.sin(t * 1.4) * 20]); limbStroke(g, tail, 10, 4, LINE); limbStroke(g, tail, 6, 2, "#e8a0a8");
  if (pose !== "hang") for (const [lx, k] of [[-50, 0], [40, 2]]) { const sw = pose === "run" ? Math.sin(t * 2 + k) * 16 : 0; line(g, [[lx, -40], [lx + sw, -2]], 16); line(g, [[lx, -40], [lx + sw, -2]], 9, "#e8a0a8"); }
  const body = sup(-6, -64 - (fat - 1) * 20, 100 * fat, 54 * fat, 2.2, 2.4); softShade(g, body, -6, -70, 100, fur, dk); P(g, body); fillLine(g, null, 6);
  ell(g, 6, -40 - (fat - 1) * 10, 70 * fat, 22 * fat, mulc(fur, 1.25), 0); for (let k = 0; k < 7; k++) line(g, [[-70 * fat + k * 22 * fat, -96 - (fat - 1) * 30], [-62 * fat + k * 22 * fat, -86 - (fat - 1) * 30]], 2.5, dk);
  if (op.eat) ell(g, 0, -60, 30 * fat, 18, mulc(fur, 1.2), 0);
  const hx = 90 * Math.min(fat, 1.15), hy = -80; P(g, [[hx - 30, hy - 30], ...qc([hx - 30, hy - 30], [hx + 40, hy - 30], [hx + 76, hy + 10]), ...qc([hx + 76, hy + 10], [hx + 20, hy + 34], [hx - 30, hy + 26])]); fillLine(g, fur, 6);
  ell(g, hx - 14, hy - 40, 26, 26, "#e8a0a8", 6); ell(g, hx - 14, hy - 40, 14, 14, "#f2c0c6", 0); ell(g, hx + 76, hy + 10, 9, 8, "#e86e78", 3);
  if (op.blink) line(g, [[hx + 12, hy - 4], [hx + 30, hy - 4]], 5); else { ell(g, hx + 20, hy - 4, 9, 11, "#ffffff", 4); ell(g, hx + 22 + (op.look ?? 0) * 3, hy - 3, 4, 6, LINE, 0); }
  if (op.expr === "shock") { ell(g, hx + 46, hy + 22, 8, 10, MOUTH, 3); } else { P(g, [[hx + 44, hy + 20], [hx + 56, hy + 20], [hx + 54, hy + 30], [hx + 46, hy + 30]]); fillLine(g, "#ffffff", 2.5); }
  for (const k of [-1, 1]) line(g, [[hx + 66, hy + 8], [hx + 110, hy + k * 12]], 2.5);
  if (op.eat) { ell(g, hx + 62, hy + 30, 10, 7, "#e8c56a", 3); }
  g.restore(); };
PROPS.spear = (g, x, y) => { line(g, [[x, y + 110], [x, y - 230]], 11); line(g, [[x, y + 110], [x, y - 230]], 7, "#8a5a2a"); P(g, [[x, y - 290], [x + 16, y - 240], [x, y - 226], [x - 16, y - 240]]); fillLine(g, "#d8dce0", 4); };

PROPS.crook = (g, x, y) => { line(g, [[x, y + 90], [x, y - 140]], 13); for (let i = 0; i < 8; i++) line(g, [[x, y + 90 - i * 29], [x, y + 76 - i * 29]], 8, i % 2 ? "#1f3f8a" : "#e5c158"); const hk = qc([x, y - 140], [x + 4, y - 196], [x - 36, y - 190]); line(g, hk, 13); line(g, hk, 8, "#e5c158"); };
PROPS.flail = (g, x, y) => { line(g, [[x, y + 70], [x, y - 90]], 12); line(g, [[x, y + 70], [x, y - 90]], 7, "#e5c158"); for (let k = 0; k < 3; k++) { const pts = qc([x, y - 90], [x + 16 + k * 10, y - 70], [x + 26 + k * 12, y - 20]); line(g, pts, 9); line(g, pts, 5, k % 2 ? "#1f3f8a" : "#c0392b"); } };

// ===== JAPAN =====
HATS.chonmage = (g, cx, cy, o) => { const c = o.hair ?? "#1e1714"; g.save(); g.translate(cx, cy);
  for (const s of [-1, 1]) { const sd = [[s * 100, -30], [s * 106, 10], [s * 98, 40], [s * 86, 34], [s * 88, -24]]; P(g, sd); fillLine(g, c, 5); }
  P(g, sup(0, -100, 34, 12, 2, 2)); fillLine(g, c, 5); P(g, [[-14, -106], ...qc([-14, -106], [-8, -134], [26, -136]), [46, -132], ...qc([46, -132], [50, -120], [36, -118]), ...qc([36, -118], [10, -118], [8, -104])]); fillLine(g, c, 5); line(g, [[-6, -112], [-2, -128]], 5, o.tie ?? "#f2f2f2"); line(g, qc([2, -128], [20, -132], [38, -128]), 2, "rgba(255,255,255,0.25)");
  if (o.headband) { line(g, qc([-104, -44], [0, -66], [104, -44]), 20, o.headband); line(g, qc([-104, -54], [0, -76], [104, -54]), 3); line(g, qc([-104, -34], [0, -56], [104, -34]), 3); ell(g, 0, -60, 10, 9, "#c0392b", 0); P(g, [[96, -46], [140, -20], [132, -8], [92, -36]]); fillLine(g, o.headband, 3); }
  g.restore(); };
HATS.eboshi = (g, cx, cy, o) => { g.save(); g.translate(cx, cy); const h = [[-70, -70], ...qc([-70, -70], [-80, -200], [-10, -250]), [30, -250], ...qc([30, -250], [80, -190], [70, -70]), ...qc([70, -70], [0, -84], [-70, -70])]; P(g, h); fillLine(g, "#18141c", 6);
  clip(g, h, () => { for (let i = 0; i < 6; i++) line(g, qc([-60 + i * 22, -80], [-50 + i * 20, -170], [-10 + i * 8, -240]), 2, "rgba(255,255,255,0.12)"); }); line(g, qc([-74, -72], [0, -88], [74, -72]), 10, "#18141c"); line(g, [[0, -86], [0, -60]], 4, "#e5c158"); g.restore(); };
HATS.sensei = (g, cx, cy, o) => { g.save(); g.translate(cx, cy); const c = o.hair ?? "#e8e8e8"; for (const s of [-1, 1]) { P(g, [[s * 100, -40], [s * 112, 0], [s * 104, 40], [s * 88, 30], [s * 90, -30]]); fillLine(g, c, 5); } P(g, sup(0, -112, 22, 18, 2, 2)); fillLine(g, c, 5); g.restore(); };
OUTFIT.kimono = (g, b, o) => { const c = o.top ?? "#2f5fa0", dk = mulc(c, 0.75); g.fillStyle = c; g.fillRect(b.x0 - 20, b.y0 - 20, b.w + 40, b.h + 40);
  if (o.pattern === "wave") for (let r = 0; r < 6; r++) for (let k = 0; k < 6; k++) { const x = b.x0 - 10 + k * 26 + (r % 2) * 13, y = b.y0 + 40 + r * 26; g.strokeStyle = mulc(c, 1.25); g.lineWidth = 3; g.beginPath(); g.arc(x, y, 11, Math.PI, 2 * Math.PI); g.stroke(); }
  if (o.pattern === "mon") for (const [x, y] of [[b.x0 + 26, b.y0 + 54], [b.x1 - 26, b.y0 + 54]]) { ell(g, x, y, 14, 14, "#f2ead8", 2.5); ell(g, x, y, 6, 6, c, 0); }
  P(g, [[b.cx - 60, b.y0 - 10], [b.cx - 16, b.y0 - 10], [b.cx + 26, b.y0 + 120], [b.cx + 6, b.y0 + 130]]); fillLine(g, o.under ?? "#f2ead8", 3);
  P(g, [[b.cx + 60, b.y0 - 10], [b.cx + 16, b.y0 - 10], [b.cx - 4, b.y0 + 66], [b.cx + 14, b.y0 + 120], [b.cx + 26, b.y0 + 120]]); fillLine(g, dk, 3);
  line(g, [[b.cx - 46, b.y0 - 8], [b.cx + 20, b.y0 + 126]], 12, o.collar ?? "#1e1a22"); line(g, [[b.cx + 46, b.y0 - 8], [b.cx + 4, b.y0 + 84]], 12, o.collar ?? "#1e1a22");
  if (!o.hakama) { g.fillStyle = o.obi ?? "#e8dcc0"; g.fillRect(b.x0 - 20, b.y1 - 70, b.w + 40, 34); line(g, [[b.x0 - 20, b.y1 - 70], [b.x1 + 20, b.y1 - 70]], 3); line(g, [[b.x0 - 20, b.y1 - 36], [b.x1 + 20, b.y1 - 36]], 3); } };
HATS.crown = (g, cx, cy, o) => { g.save(); g.translate(cx, cy); const gd = o.hatCol ?? "#e5c158", dk = mulc(gd, 0.72);
  const sh = [[-82, -58], [-92, -150], [-52, -104], [-26, -168], [0, -112], [26, -168], [52, -104], [92, -150], [82, -58], ...qc([82, -58], [0, -72], [-82, -58])]; softShade(g, sh, 0, -110, 100, gd, dk); P(g, sh); fillLine(g, null, 6);
  P(g, [[-84, -60], [84, -60], [86, -86], ...qc([86, -86], [0, -98], [-86, -86])]); fillLine(g, o.band ?? "#9a1f2a", 5);
  for (const [x, y] of [[-92, -150], [-26, -168], [26, -168], [92, -150]]) ell(g, x, y, 9, 9, "#f4ead0", 3);
  [[-50, -74, "#2f6fb0"], [0, -78, "#3ab86a"], [50, -74, "#2f6fb0"]].forEach(([x, y, c]) => ell(g, x, y, 10, 8, c, 3)); g.restore(); };
HATS.helmet = (g, cx, cy, o) => { g.save(); g.translate(cx, cy); const st = o.hatCol ?? "#b8bcc4";
  const dome = [[-112, 10], ...qc([-112, 10], [-118, -150], [0, -158]), ...qc([0, -158], [118, -150], [112, 10]), [96, 12], ...qc([96, 12], [96, -60], [0, -64]), ...qc([0, -64], [-96, -60], [-96, 12])]; softShade(g, dome, -10, -90, 130, st, mulc(st, 0.55)); P(g, dome); fillLine(g, null, 6);
  line(g, qc([-104, -40], [0, -78], [104, -40]), 10, mulc(st, 0.7)); line(g, [[0, -156], [0, -66]], 6, mulc(st, 0.75)); for (let i = -3; i <= 3; i++) ell(g, i * 30, -52 - Math.abs(i) * 3, 4, 4, "#e8ecf2", 0);
  if (o.plume) { const pl = [[0, -150], ...qc([0, -150], [40, -250], [140, -230]), ...qc([140, -230], [60, -200], [20, -150])]; P(g, pl); fillLine(g, o.plume, 5); } g.restore(); };
HATS.jester = (g, cx, cy, o) => { g.save(); g.translate(cx, cy); const a = o.hatCol ?? "#c8202a", b2 = o.hatCol2 ?? "#e5c158";
  const L = [[-96, -50], ...qc([-96, -50], [-170, -120], [-190, -40]), ...qc([-190, -40], [-120, -110], [-20, -90])], M2 = [[-30, -80], ...qc([-30, -80], [-20, -210], [30, -230]), ...qc([30, -230], [10, -160], [30, -80])], R = [[20, -90], ...qc([20, -90], [120, -110], [190, -40]), ...qc([190, -40], [170, -120], [96, -50])];
  P(g, L); fillLine(g, a, 5); P(g, R); fillLine(g, a, 5); P(g, M2); fillLine(g, b2, 5); P(g, [[-98, -40], ...qc([-98, -40], [0, -118], [98, -40]), ...qc([98, -40], [0, -70], [-98, -40])]); fillLine(g, b2, 5);
  for (const [x, y] of [[-190, -40], [30, -230], [190, -40]]) ell(g, x, y, 14, 14, "#f2d060", 4); g.restore(); };
HATS.hood = (g, cx, cy, o) => { g.save(); g.translate(cx, cy); const c = o.hatCol ?? "#7a5a3a"; const h = [[-118, 70], ...qc([-118, 70], [-130, -150], [0, -160]), ...qc([0, -160], [130, -150], [118, 70]), [96, 60], ...qc([96, 60], [100, -80], [0, -92]), ...qc([0, -92], [-100, -80], [-96, 60])]; softShade(g, h, -20, -80, 150, c, mulc(c, 0.65)); P(g, h); fillLine(g, null, 6); line(g, qc([-60, -120], [0, -150], [60, -120]), 3, mulc(c, 0.75)); g.restore(); };
OUTFIT.armor = (g, b, o) => { const st = o.steel ?? "#b4b8c0", tb = o.top ?? "#2f4f9a"; const gr = g.createLinearGradient(b.x0, 0, b.x1, 0); gr.addColorStop(0, mulc(st, 0.7)); gr.addColorStop(0.45, mulc(st, 1.12)); gr.addColorStop(1, mulc(st, 0.6)); g.fillStyle = gr; g.fillRect(b.x0 - 20, b.y0 - 20, b.w + 40, b.h + 40);
  for (let r = 0; r < 3; r++) line(g, [[b.x0 - 20, b.y0 + 30 + r * 22], [b.x1 + 20, b.y0 + 30 + r * 22]], 2.5, mulc(st, 0.6));
  P(g, [[b.cx - 52, b.y0 + 64], [b.cx + 52, b.y0 + 64], [b.cx + 58, b.y1 + 30], [b.cx - 58, b.y1 + 30]]); fillLine(g, tb, 4);
  if (o.emblem !== false) { line(g, [[b.cx, b.y0 + 84], [b.cx, b.y0 + 170]], 12, o.emblem ?? "#f2d060"); line(g, [[b.cx - 30, b.y0 + 112], [b.cx + 30, b.y0 + 112]], 12, o.emblem ?? "#f2d060"); }
  g.fillStyle = o.belt ?? "#4a2e1a"; g.fillRect(b.x0 - 20, b.y1 - 64, b.w + 40, 20); ell(g, b.cx, b.y1 - 54, 12, 10, "#e5c158", 3); };
OUTFIT.royal = (g, b, o) => { const c = o.top ?? "#8a1a2a"; g.fillStyle = c; g.fillRect(b.x0 - 20, b.y0 - 20, b.w + 40, b.h + 40); for (let i = 0; i < 7; i++) line(g, [[b.x0 + i * 26, b.y0 + 30], [b.x0 + i * 26 + 6, b.y1 + 30]], 3, mulc(c, 0.8));
  const erm = (pts) => { P(g, pts); fillLine(g, "#f6f2ea", 4); clip(g, pts, () => { for (let k = 0; k < 40; k++) { const x = b.x0 + (k * 37) % (b.w + 20), y = b.y0 + ((k * 53) % (b.h + 20)); g.fillStyle = "#1a1418"; g.fillRect(x, y, 5, 9); } }); };
  erm([[b.cx - 22, b.y0 - 10], [b.cx + 22, b.y0 - 10], [b.cx + 26, b.y1 + 30], [b.cx - 26, b.y1 + 30]]); erm([[b.x0 - 20, b.y0 - 20], [b.x1 + 20, b.y0 - 20], [b.x1 + 20, b.y0 + 26], ...qc([b.x1 + 20, b.y0 + 26], [b.cx, b.y0 + 50], [b.x0 - 20, b.y0 + 26])]);
  line(g, qc([b.cx - 50, b.y0 + 30], [b.cx, b.y0 + 90], [b.cx + 50, b.y0 + 30]), 7, "#e5c158"); ell(g, b.cx, b.y0 + 92, 14, 14, "#e5c158", 3); };
OUTFIT.tunic = (g, b, o) => { const c = o.top ?? "#8a6a3a"; g.fillStyle = c; g.fillRect(b.x0 - 20, b.y0 - 20, b.w + 40, b.h + 40); for (let k = 0; k < 120; k++) { g.fillStyle = `rgba(0,0,0,${0.04 + (k % 5) * 0.01})`; g.fillRect(b.x0 + (k * 29) % b.w, b.y0 + (k * 47) % b.h, 3, 3); }
  P(g, [[b.cx - 26, b.y0 - 10], [b.cx, b.y0 + 50], [b.cx + 26, b.y0 - 10]]); fillLine(g, o.under ?? "#e8dcc0", 3); for (let i = 0; i < 3; i++) line(g, [[b.cx - 10, b.y0 + 6 + i * 14], [b.cx + 10, b.y0 + 14 + i * 14]], 2.5, "#4a2e1a");
  if (o.patch) { P(g, [[b.x0 + 14, b.y0 + 110], [b.x0 + 54, b.y0 + 104], [b.x0 + 58, b.y0 + 144], [b.x0 + 18, b.y0 + 150]]); fillLine(g, o.patch, 3); }
  g.fillStyle = o.belt ?? "#3a2414"; g.fillRect(b.x0 - 20, b.y1 - 64, b.w + 40, 16); };
OUTFIT.motley = (g, b, o) => { const a = o.top ?? "#c8202a", c2 = o.top2 ?? "#e5c158"; for (let r = 0; r < 8; r++) for (let k = 0; k < 6; k++) { const x = b.x0 - 20 + k * 40 + (r % 2) * 20, y = b.y0 - 20 + r * 40; P(g, [[x, y - 22], [x + 20, y], [x, y + 22], [x - 20, y]]); g.fillStyle = (r + k) % 2 ? a : c2; g.fill(); }
  P(g, [[b.x0 - 20, b.y0 - 20], [b.x1 + 20, b.y0 - 20], [b.x1 + 20, b.y0 + 10], [b.cx + 40, b.y0 + 40], [b.cx, b.y0 + 14], [b.cx - 40, b.y0 + 40], [b.x0 - 20, b.y0 + 10]]); fillLine(g, a, 4); };
OUTFIT.imperial = (g, b, o) => { OUTFIT.kimono(g, b, { ...o, top: o.top ?? "#5a2a7a", collar: "#e5c158", under: "#f4e8c8" }); for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) { const x = b.x0 + 18 + k * 36 + (r % 2) * 18, y = b.y0 + 30 + r * 44; ell(g, x, y, 8, 8, "#e5c158", 0); for (let a = 0; a < 5; a++) ell(g, x + Math.cos(a * 1.26) * 10, y + Math.sin(a * 1.26) * 10, 4, 4, "#e5c158", 0); } };
PROPS.bokken = (g, x, y) => { const tip = [x + 20, y - 270]; line(g, [[x - 4, y + 40], tip], 16); line(g, [[x - 4, y + 40], tip], 10, "#c89a5a"); line(g, [[x - 2, y + 30], [x + 2, y - 40]], 10, "#8a5a2a"); ell(g, x + 1, y - 44, 13, 6, "#5a3a1e", 3); };
PROPS.goldsword = (g, x, y) => { const tip = [x + 16, y - 280]; line(g, [[x - 4, y + 40], tip], 18); line(g, [[x - 4, y + 40], tip], 11, "#f2d060"); line(g, [[x - 1, y - 10], [x + 10, y - 200]], 3, "#fff8c8"); line(g, [[x - 2, y + 30], [x + 1, y - 30]], 12, "#7a2a2a"); ell(g, x, y - 34, 17, 8, "#e5c158", 3); };
PROPS.fan = (g, x, y) => { for (let i = 0; i < 9; i++) { const a = -2.4 + i * 0.12; line(g, [[x, y], [x + Math.cos(a) * 90, y + Math.sin(a) * 90]], 2.5, "#5a3a1e"); } P(g, [[x, y], ...Array.from({ length: 13 }, (_, i) => { const a = -2.4 + i * 0.08; return [x + Math.cos(a) * 92, y + Math.sin(a) * 92]; })]); fillLine(g, "#f4e8c8", 3); ell(g, x - 34, y - 60, 14, 14, "#c0392b", 0); };
PROPS.broom = (g, x, y) => { line(g, [[x, y + 140], [x - 6, y - 160]], 12); line(g, [[x, y + 140], [x - 6, y - 160]], 7, "#c8a060"); P(g, [[x - 30, y + 130], [x + 30, y + 130], [x + 40, y + 220], [x - 40, y + 220]]); fillLine(g, "#d8b870", 4); };
