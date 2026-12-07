"""Why Airplane Windows Are Round — vertical cartoon short (1080x1920).
Run:  python3 video.py stills | python3 video.py render A B out.mp4 | python3 video.py audio
"""
import sys, json, math
import numpy as np, cairo
import engine as E

# ---------------------------------------------------------------- vertical canvas
E.W, E.H = 1080, 1920
_r = np.random.default_rng(7).integers(0, 255, (E.H, E.W), dtype=np.uint8)
_g = np.zeros((E.H, E.W, 4), np.uint8); _g[..., 0] = _g[..., 1] = _g[..., 2] = _r; _g[..., 3] = 255
E.GRAIN = cairo.ImageSurface.create_for_data(_g, cairo.FORMAT_ARGB32, E.W, E.H)
import ps                                    # picks up the vertical W/H
from engine import (cam, screen, rgb, rr, poly, glow, vgrad, clamp, ease, ease_in, smooth, back, lerp,
                    Scene, zoom_shot, whip_shot)
W, H = E.W, E.H
INK = ps.INK
WHITE_HEAD = '#fbfaf6'

WORDS = json.load(open('words.json'))
LINES = json.load(open('lines.json'))
END = 66.3

def wt(prefix, after=0.0):
    """start time of the first spoken word starting with prefix, after a time"""
    for w in WORDS:
        if w['s'] >= after - 0.05 and w['w'].lower().strip('.,!?').startswith(prefix.lower()):
            return w['s']
    raise KeyError(prefix)

def span(i): return (LINES[i]['start'], LINES[i]['end'])

# ---------------------------------------------------------------- captions (word by word, like the references)
CAPS = []
for i, w in enumerate(WORDS):
    s = w['w']
    if s == ',000': continue
    if s == '3' and i + 1 < len(WORDS) and WORDS[i + 1]['w'] == ',000': s = '3,000'
    if s.lower().startswith('comet'): s = 'Comet' + s[5:]
    CAPS.append([s.strip(','), w['s'], w['e']])
for i, cp in enumerate(CAPS):
    nxt = CAPS[i + 1][1] if i + 1 < len(CAPS) else cp[2] + 0.5
    cp[2] = min(nxt, cp[2] + 0.45)

def is_char(tg):
    return any(LINES[i]['start'] - 0.05 <= tg <= LINES[i]['end'] + 0.1 for i in (3, 8))

def caption(c, tg):
    for s, a, b in CAPS:
        if a <= tg < b:
            screen(c)
            k = max(0.05, back((tg - a) / 0.12))
            size = 96
            c.select_font_face('Liberation Sans', cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD); c.set_font_size(size)
            e = c.text_extents(s)
            c.save(); c.translate(W / 2, 1330); c.scale(k, k)
            c.move_to(-e.x_advance / 2, size * 0.35); c.text_path(s)
            c.set_source_rgb(*INK); c.set_line_width(16); c.set_line_join(cairo.LINE_JOIN_ROUND); c.stroke_preserve()
            c.set_source_rgb(*(rgb('#ffe14d') if is_char(tg) else (1, 1, 1))); c.fill()
            c.restore(); return

# ---------------------------------------------------------------- shared drawing
def fs(c, col, lw=5, a=1.0): ps.fs(c, col if isinstance(col, tuple) else rgb(col), lw, a)

def cloud(c, x, y, s=1.0, a=1.0):
    c.new_path()
    for dx, dy, r in ((-60, 10, 48), (0, -14, 64), (66, 6, 50), (20, 22, 52), (-30, 24, 44)):
        c.new_sub_path(); c.arc(x + dx * s, y + dy * s, r * s, 0, 2 * math.pi)
    c.set_source_rgba(1, 1, 1, 0.95 * a); c.fill()

def clouds(c, t, seed=1, n=7, y0=-200, y1=1500, speed=40):
    r = np.random.default_rng(seed)
    xs, ys, ss = r.uniform(-300, 1400, n), r.uniform(y0, y1, n), r.uniform(0.7, 1.6, n)
    for x, y, s in zip(xs, ys, ss):
        xx = (x - t * speed * s) % 1700 - 300
        cloud(c, xx, y, s)

def sky(c, top='#3d8fe0', bot='#a8d8ff'):
    vgrad(c, -1200, -1500, W + 2400, H + 3000, rgb(top), rgb(bot))

def plane(c, x, y, s=1.0, t=0.0, windows='square', body='#f4f4f0', stripe='#24508f', tailcol='#24508f',
          crack=0.0, faces=False, podded=False, wing=True):
    """side view airliner, nose to the right. Comet (square windows, engines in the wing root) or modern (oval, podded)."""
    c.save(); c.translate(x, y); c.scale(s, s)
    c.set_line_join(cairo.LINE_JOIN_ROUND)
    if wing:   # far wing
        poly(c, [(-40, 10), (120, 10), (-140, -120), (-200, -120)]); fs(c, rgb('#b9bcc4'), 5)
    # tail fin + stabiliser
    poly(c, [(-470, -40), (-380, -50), (-470, -250), (-540, -250)]); fs(c, rgb(tailcol), 6)
    poly(c, [(-480, 0), (-400, 0), (-560, -70), (-600, -70)]); fs(c, rgb('#d9dbe0'), 5)
    # fuselage with nose and tail cone
    c.new_path()
    c.move_to(-560, -50); c.line_to(380, -62)
    c.curve_to(470, -62, 540, -30, 560, 10)
    c.curve_to(540, 50, 470, 62, 380, 62)
    c.line_to(-380, 62); c.curve_to(-470, 50, -540, 10, -580, -40); c.close_path()
    fs(c, rgb(body), 7)
    c.save(); c.new_path()
    c.move_to(-560, -50); c.line_to(380, -62); c.curve_to(470, -62, 540, -30, 560, 10)
    c.curve_to(540, 50, 470, 62, 380, 62); c.line_to(-380, 62); c.curve_to(-470, 50, -540, 10, -580, -40); c.close_path(); c.clip()
    c.rectangle(-700, 14, 1400, 16); c.set_source_rgb(*rgb(stripe)); c.fill()
    c.rectangle(-700, 36, 1400, 40); c.set_source_rgba(0, 0, 0, 0.08); c.fill()
    c.restore()
    # cockpit
    poly(c, [(452, -36), (500, -34), (518, -14), (462, -16)]); fs(c, rgb('#1f2a3a'), 4)
    # windows
    for i, wx in enumerate(range(-330, 360, 56)):
        if windows == 'square':
            rr(c, wx - 17, -34, 34, 34, 4)
        else:
            rr(c, wx - 12, -38, 24, 38, 12)
        fs(c, rgb('#5c88b8'), 4)
        if faces and i in (5, 6, 9):
            c.save(); c.new_path()
            if windows == 'square': rr(c, wx - 17, -34, 34, 34, 4)
            else: rr(c, wx - 12, -38, 24, 38, 12)
            c.clip(); c.new_path(); c.arc(wx + 2, -8, 15, 0, 2 * math.pi); fs(c, rgb(WHITE_HEAD), 2.5)
            c.new_path(); c.arc(wx - 3, -10, 1.8, 0, 6.3); c.arc(wx + 7, -10, 1.8, 0, 6.3); c.set_source_rgb(*INK); c.fill()
            c.restore()
    # door
    rr(c, 330, -46, 40, 92, 8); c.set_source_rgb(*INK); c.set_line_width(3); c.stroke()
    if crack > 0:
        cx0, cy0 = 3 * 56 - 330 + 17, -34
        pts = [(cx0, cy0), (cx0 + 14, cy0 - 10), (cx0 + 8, cy0 - 22), (cx0 + 26, cy0 - 30), (cx0 + 22, cy0 - 50)]
        n = max(2, int(len(pts) * clamp(crack) + 0.999))
        c.new_path(); c.move_to(*pts[0])
        for p in pts[1:n]: c.line_to(*p)
        c.set_source_rgb(*INK); c.set_line_width(4); c.stroke()
    if wing:   # near wing
        poly(c, [(-20, 30), (150, 30), (-180, 230), (-250, 230)]); fs(c, rgb('#d4d7de'), 6)
        if podded:
            rr(c, -40, 90, 150, 56, 28); fs(c, rgb('#c9ccd3'), 5)
            c.new_path(); c.arc(110, 118, 22, 0, 6.3); fs(c, rgb('#3a3f4a'), 4)
        else:
            for k in (0, 1):
                c.new_path(); c.save(); c.translate(130 - k * 46, 30 + k * 6); c.scale(0.45, 1); c.arc(0, 0, 22, 0, 6.3); c.restore()
                fs(c, rgb('#3a3f4a'), 4)
    c.restore()

def hat(c, x, y, s, kind, col='#3a3a40'):
    """hat on a ps.person standing at (x,y) with scale s"""
    hy = y - 462.6 * s; R = 96 * s
    c.save()
    if kind == 'hardhat':
        c.new_path(); c.arc(x, hy - 0.25 * R, R * 1.02, math.pi, 2 * math.pi); c.close_path(); fs(c, rgb('#f2b632'), 6)
        rr(c, x - R * 1.2, hy - 0.3 * R, R * 2.4, 16 * s, 8 * s); fs(c, rgb('#e0a21f'), 4)
    elif kind == 'fedora':
        c.new_path(); c.save(); c.translate(x, hy - 0.55 * R); c.scale(1, 0.22); c.arc(0, 0, R * 1.35, 0, 6.3); c.restore(); fs(c, rgb(col), 5)
        c.new_path(); rr(c, x - R * 0.72, hy - 1.25 * R, R * 1.44, R * 0.75, 18 * s); fs(c, rgb(col), 5)
        c.rectangle(x - R * 0.72, hy - 0.72 * R, R * 1.44, 12 * s); c.set_source_rgb(*rgb('#c8312c')); c.fill()
    elif kind == 'cap':
        c.new_path(); c.arc(x, hy - 0.2 * R, R * 1.0, math.pi, 2 * math.pi); c.close_path(); fs(c, rgb(col), 6)
        c.new_path(); rr(c, x, hy - 0.32 * R, R * 1.5, 18 * s, 9 * s); fs(c, rgb(col), 5)
    c.restore()

def char(c, x, y, s, t, body, hatk=None, hatcol='#3a3a40', **kw):
    ps.person(c, x, y, s, skin=WHITE_HEAD, body=body, t=t, **kw)
    if hatk: hat(c, x, y, s, hatk, hatcol)

def tag(c, x, y, label, k, col='#ffd23f', size=84, rot=-0.08):
    if k <= 0: return
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(k, k)
    w = ps.tw(c, label, size) + 70
    rr(c, -w / 2, -60, w, 112, 18); fs(c, rgb(col), 7)
    ps.txt(c, label, 0, 26, size, INK); c.restore()

def ring(c, x, y, r, k, col='#e8342c'):
    if k <= 0: return
    c.new_path(); c.arc(x, y, r, -math.pi / 2, -math.pi / 2 + 2 * math.pi * clamp(k))
    c.set_source_rgb(*rgb(col)); c.set_line_width(12); c.set_line_cap(cairo.LINE_CAP_ROUND); c.stroke()

def finish(c, tg, vig=0.35):
    ps.soft_vignette(c, vig); caption(c, tg)

# ---------------------------------------------------------------- scenes
T_1954, T_BREAK, T_SHAPE = wt('1954'), wt('breaking'), wt('shape')

def s_sky(c, t, tg):
    cam(c, 0.5); sky(c); clouds(c, tg, seed=3, n=6, speed=30)
    cam(c, 1.0)
    shake = 3 * math.sin(tg * 40) * clamp((tg - T_BREAK) / 0.2) * (1 - clamp((tg - T_BREAK - 1.2) / 0.3))
    plane(c, 540 + 30 * math.sin(tg * 0.6), 900 + shake + 10 * math.sin(tg * 1.3), 0.9, tg)
    tag(c, 540, 470, '1954', back((tg - T_1954) / 0.4))
    ring(c, 540 - 330 * 0.9 + 3 * 56 * 0.9, 900 - 17 * 0.9, 40, (tg - (T_SHAPE + 0.1)) / 0.5)
    cam(c, 1.4); clouds(c, tg, seed=9, n=2, y0=1400, y1=1700, speed=120)
    finish(c, tg)

T_COMET, T_LOVED, T_SQUARE = wt('comet', 8), wt('people'), wt('square')

def s_airport(c, t, tg):
    cam(c, 0.6); sky(c, '#4a9be6', '#cfe9ff'); clouds(c, tg, seed=5, n=5, y0=-200, y1=500, speed=12)
    c.rectangle(-1200, 760, W + 2400, 300); c.set_source_rgb(*rgb('#7fb36a')); c.fill()
    cam(c, 1.0)
    vgrad(c, -1200, 1000, W + 2400, 2500, rgb('#8e9097'), rgb('#6d6f77'))
    for k in range(-6, 12): c.rectangle(k * 220 + (0), 1180, 120, 14); c.set_source_rgba(1, 1, 1, 0.7); c.fill()
    plane(c, 560, 930, 0.78, tg, faces=True)
    # stairs
    poly(c, [(820, 1000), (880, 1000), (980, 1160), (900, 1160)]); fs(c, rgb('#d8d8d8'), 5)
    char(c, 300, 1760, 0.85, tg, '#b5432c', 'fedora', '#4a3b2c', arms='raise' if tg > T_LOVED else 'rest', side=1,
         mood='smile', blink=E.blinking(tg, 0.3))
    char(c, 760, 1790, 0.8, tg, '#2f6b8c', 'fedora', '#2b2b33', hair_style='long', hair='#6b3d1e', side=-1,
         mood='smile', blink=E.blinking(tg, 1.1))
    tag(c, 540, 420, 'FIRST JET AIRLINER', back((tg - T_COMET) / 0.4), size=70)
    finish(c, tg)

T_JAN, T_ELBA, T_THREE, T_NAPLES = wt('january'), wt('elba'), wt('three', 21), wt('naples')

def pin(c, x, y, k, label, sub):
    if k <= 0: return
    yy = y - 120 * (1 - ease(k))
    c.save(); c.translate(x, yy)
    c.new_path(); c.move_to(0, 0); c.curve_to(-40, -50, -40, -95, 0, -95); c.curve_to(40, -95, 40, -50, 0, 0); fs(c, rgb('#e8342c'), 6)
    c.new_path(); c.arc(0, -62, 14, 0, 6.3); fs(c, (1, 1, 1), 4)
    c.restore()
    a = clamp(k * 2)
    rr(c, x - 150, y + 20, 300, 120, 14); fs(c, (1, 1, 1), 5, a)
    ps.txt(c, label, x, y + 78, 56, INK, a=a); ps.txt(c, sub, x, y + 124, 38, rgb('#b3242b'), a=a)

def s_map(c, t, tg):
    cam(c, 0.8)
    vgrad(c, -1200, -1500, W + 2400, H + 3000, rgb('#2f7fc4'), rgb('#1f5e9e'))
    for k in range(-10, 30):   # wave marks
        for j in range(-3, 8):
            xx = j * 200 + (k % 2) * 100 + 20 * math.sin(tg + k); yy = k * 110
            c.new_path(); c.arc(xx, yy, 22, 1.15 * math.pi, 1.85 * math.pi); c.set_source_rgba(1, 1, 1, 0.18); c.set_line_width(4); c.stroke()
    cam(c, 1.0)
    # mainland coast on the right
    c.new_path(); c.move_to(1400, -400); c.line_to(760, -400)
    c.curve_to(700, 200, 860, 420, 820, 700); c.curve_to(790, 950, 900, 1150, 1010, 1300)
    c.curve_to(1080, 1420, 1140, 1600, 1400, 1700); c.close_path(); fs(c, rgb('#9fcf7a'), 8)
    c.new_path(); c.save(); c.translate(560, 560); c.scale(1.5, 0.8); c.arc(0, 0, 50, 0, 6.3); c.restore(); fs(c, rgb('#9fcf7a'), 6)
    pin(c, 560, 540, (tg - T_ELBA) / 0.35, 'ELBA', 'JAN 1954')
    pin(c, 940, 1180, (tg - T_NAPLES) / 0.35, 'NAPLES', 'APR 1954')
    # calendar
    mo = 'APR' if tg > T_THREE + 0.4 else 'JAN'
    E.calendar(c, 230, 1640 - 400, mo, '1954', 1.4) if False else None
    c.save(); c.translate(220, 1000); c.scale(1.5, 1.5)
    rr(c, -80, -95, 160, 190, 10); fs(c, (0.98, 0.97, 0.94), 5)
    c.rectangle(-80, -95, 160, 50); c.set_source_rgb(*rgb('#c8312c')); c.fill()
    rr(c, -80, -95, 160, 190, 10); c.set_source_rgb(*INK); c.set_line_width(5); c.stroke()
    ps.txt(c, mo, 0, -56, 40, (1, 1, 1)); ps.txt(c, '1954', 0, 50, 62, INK); c.restore()
    finish(c, tg, 0.45)

E3 = span(3)

def s_hangar(c, t, tg):
    cam(c, 0.7)
    vgrad(c, -1200, -1500, W + 2400, 2600, rgb('#4b5566'), rgb('#2c323d'))
    for k in range(-4, 10):
        c.rectangle(k * 260, -600, 18, 2000); c.set_source_rgba(0, 0, 0, 0.2); c.fill()
    glow(c, 540, 200, 900, rgb('#ffe2a8'), 0.35)
    cam(c, 1.0)
    vgrad(c, -1200, 1250, W + 2400, 2000, rgb('#6d6a66'), rgb('#4e4b48'))
    # wreckage panels with square window holes
    for (x, y, r_) in ((230, 1190, -0.25), (820, 1230, 0.18)):
        c.save(); c.translate(x, y); c.rotate(r_)
        poly(c, [(-170, -110), (150, -130), (180, 90), (40, 120), (-20, 70), (-160, 110)]); fs(c, rgb('#d6d8dc'), 6)
        rr(c, -60, -60, 70, 70, 6); fs(c, rgb('#2c323d'), 5)
        rr(c, 50, -70, 70, 70, 6); fs(c, rgb('#2c323d'), 5)
        c.restore()
    char(c, 540, 1760, 1.0, tg, '#f0f0ec', 'hardhat', glasses=True, arms='point' if tg > wt('something', 26) else 'raise',
         side=1, mouth=ps.mouth_open(tg, E3), talk=E3[0] <= tg <= E3[1], mood='flat', blink=E.blinking(tg, 0.5))
    finish(c, tg, 0.5)

T_SANK, T_PUMP, T_OVER = wt('sank'), wt('pumped'), wt('over', 34)
T_BURST, T_SHARP, T_3000 = wt('burst'), wt('sharp', 43), wt('3', 39)
TANK_FUS = (540, 980, 0.78)

def flights_at(tg):
    if tg >= T_3000: return 3057
    return int(2900 * smooth((tg - T_PUMP) / (T_3000 - T_PUMP)) ** 1.3)

def s_tank(c, t, tg):
    cam(c, 0.7)
    vgrad(c, -1200, -1500, W + 2400, 2600, rgb('#3a4250'), rgb('#232832'))
    glow(c, 540, 300, 900, rgb('#cfe6ff'), 0.25)
    cam(c, 1.0)
    vgrad(c, -1200, 1400, W + 2400, 2000, rgb('#5b5f66'), rgb('#3f4248'))
    # tank
    rr(c, 30, 640, 1020, 700, 20); fs(c, rgb('#8fa0b0'), 9)
    lvl = 700 - 20 * (1 - ease((tg - T_SANK) / 1.2))
    c.rectangle(46, lvl, 988, 1324 - lvl); c.set_source_rgba(*rgb('#3f8fd6'), 0.85); c.fill()
    burst = tg >= T_BURST
    puff = 1 + 0.02 * math.sin((tg - T_PUMP) * 5) * (1 if tg > T_PUMP and not burst else 0)
    c.save(); c.translate(TANK_FUS[0], TANK_FUS[1]); c.scale(1, puff); c.translate(-TANK_FUS[0], -TANK_FUS[1])
    plane(c, *TANK_FUS, tg, wing=False, crack=clamp((tg - T_BURST) / 0.4) if burst else 0.0)
    c.restore()
    # surface shine + bubbles
    for k in range(10):
        ph = (tg * 0.3 + k * 0.13) % 1
        bx = 100 + k * 95 + 10 * math.sin(tg * 2 + k); by = 1300 - ph * (1300 - lvl)
        c.new_path(); c.arc(bx, by, 8 + (k % 3) * 4, 0, 6.3); c.set_source_rgba(1, 1, 1, 0.5); c.set_line_width(3); c.stroke()
    if burst:
        kb = clamp((tg - T_BURST) / 1.0)
        cx0 = TANK_FUS[0] + (-330 + 3 * 56 + 17) * TANK_FUS[2]; cy0 = TANK_FUS[1] - 34 * TANK_FUS[2]
        for k in range(18):
            a = k / 18 * 2 * math.pi; d = 40 + 260 * ease(kb)
            c.new_path(); c.arc(cx0 + math.cos(a) * d, cy0 + math.sin(a) * d * 0.7 - 120 * kb, 12 + k % 4 * 5, 0, 6.3)
            c.set_source_rgba(1, 1, 1, 0.8 * (1 - kb)); c.fill()
        ring(c, cx0, cy0, 48, (tg - (T_SHARP + 0.1)) / 0.5)
    # pipes + gauge panel
    c.rectangle(200, 380, 30, 270); fs(c, rgb('#9a9ea6'), 5); c.rectangle(850, 380, 30, 270); fs(c, rgb('#9a9ea6'), 5)
    rr(c, 120, 200, 840, 230, 18); fs(c, rgb('#2a2e36'), 7)
    gx, gy = 280, 315
    c.new_path(); c.arc(gx, gy, 90, 0, 6.3); fs(c, (0.97, 0.96, 0.92), 6)
    for k in range(9):
        a = math.pi * (0.8 + 1.4 * k / 8); E.line(c, gx + math.cos(a) * 66, gy + math.sin(a) * 66, gx + math.cos(a) * 80, gy + math.sin(a) * 80, 4)
    osc = 0.5 + 0.45 * math.sin((tg - T_PUMP) * 5) if T_PUMP < tg < T_BURST else (0.05 if tg < T_PUMP else 0.0)
    a = math.pi * (0.8 + 1.4 * osc); E.line(c, gx, gy, gx + math.cos(a) * 70, gy + math.sin(a) * 70, 7, rgb('#d62f2f'))
    ps.txt(c, 'FLIGHTS', 650, 280, 52, (0.9, 0.9, 0.9))
    n = flights_at(tg)
    pk = max(0.05, back((tg - T_3000) / 0.3)) if tg >= T_3000 else 1.0
    c.save(); c.translate(650, 380); c.scale(pk, pk)
    ps.txt(c, f'{n:,}', 0, 0, 110, rgb('#ffd23f') if tg >= T_3000 else rgb('#7cf07a')); c.restore()
    # scientists in the foreground
    cam(c, 1.12)
    char(c, 160, 2000, 0.85, tg, '#f0f0ec', None, glasses=True, hair_style='grey', hair='#b9b9b9', side=1,
         mood='worried' if burst else 'flat', blink=E.blinking(tg, 0.2))
    char(c, 930, 2020, 0.8, tg, '#f0f0ec', None, hair_style='short', side=-1, arms='raise' if burst else 'rest',
         mood='worried' if burst else 'flat', blink=E.blinking(tg, 1.3))
    if burst and tg < T_BURST + 0.12:
        screen(c); c.set_source_rgba(1, 1, 1, 0.6 * (1 - (tg - T_BURST) / 0.12)); c.paint()
    finish(c, tg, 0.5)

# ---------------------------------------------------------------- diagram
T_BAL, T_STRESS, T_TRAPS, T_CRACK, T_CURVE = wt('balloon'), wt('stress', 50), wt('traps'), wt('crack', 54), wt('curve')
SQ_Y, RD_Y, BAL_Y = 760, 2700, -1200

def stream_lines(c, cx, cy, a, p, t, hot):
    """potential-flow-style lines around a hole of 'superellipse' shape p (2 = round, 8 = square)"""
    def norm(x, y): return (abs(x) ** p + abs(y) ** p) ** (1 / p)
    def psi(x, y):
        r = max(norm(x, y), a + 1e-3)
        return y * (1 - (a / r) ** 2)
    xs = np.linspace(-430, 430, 90)
    for k in range(1, 8):
        target = k * 34
        for sgn in (1, -1):
            pts = []
            for x in xs:
                lo = (max(0.0, a ** p - abs(x) ** p)) ** (1 / p) if abs(x) < a else 0.0
                hi = 700.0
                for _ in range(40):
                    mid = (lo + hi) / 2
                    if psi(x, mid) < target: lo = mid
                    else: hi = mid
                pts.append((cx + x, cy + sgn * lo))
            c.new_path(); c.move_to(*pts[0])
            for q in pts[1:]: c.line_to(*q)
            near = k <= 2
            col = rgb('#ff7a6b') if (hot and near) else (1, 1, 1)
            c.set_source_rgba(*col, 0.9); c.set_line_width(7 if near else 5)
            c.set_dash([26, 18], -t * 70); c.stroke(); c.set_dash([])

def window_panel(c, cx, cy, p, t, hot, crack_k=0.0, good=0.0):
    a = 150
    rr(c, cx - 470, cy - 380, 940, 760, 20); c.set_source_rgba(1, 1, 1, 0.08); c.fill()
    stream_lines(c, cx, cy, a, p, t, hot)
    c.new_path()
    if p > 4: rr(c, cx - a, cy - a, 2 * a, 2 * a, 14)
    else: c.arc(cx, cy, a, 0, 6.3)
    fs(c, rgb('#9fd0ff'), 9)
    if hot:
        for sx in (-1, 1):
            for sy in (-1, 1):
                glow(c, cx + sx * a, cy + sy * a, 90, rgb('#ff3b2f'), 0.55 + 0.25 * math.sin(t * 8))
    if crack_k > 0:
        pts = [(cx + a, cy - a), (cx + a + 30, cy - a - 18), (cx + a + 44, cy - a - 52), (cx + a + 80, cy - a - 66),
               (cx + a + 96, cy - a - 104), (cx + a + 140, cy - a - 120), (cx + a + 160, cy - a - 170)]
        L = [0]
        for u, v in zip(pts, pts[1:]): L.append(L[-1] + math.dist(u, v))
        stop = L[-1] * clamp(crack_k); c.new_path(); c.move_to(*pts[0])
        for i in range(1, len(pts)):
            if L[i] <= stop: c.line_to(*pts[i])
            else:
                f = (stop - L[i - 1]) / (L[i] - L[i - 1]); c.line_to(lerp(pts[i - 1][0], pts[i][0], f), lerp(pts[i - 1][1], pts[i][1], f)); break
        c.set_source_rgb(*INK); c.set_line_width(9); c.stroke()
    if good > 0:
        glow(c, cx, cy, 300, rgb('#5cff8a'), 0.25 * good)

def s_diagram(c, t, tg):
    cam(c, 1.0)
    vgrad(c, -1200, -3000, W + 2400, 8000, rgb('#2c64b8'), rgb('#1d4a8f'))
    for k in range(-50, 85):
        E.line(c, -1200, k * 60, W + 1200, k * 60, 2, (1, 1, 1), 0.08)
        E.line(c, k * 60, -3000, k * 60, 5000, 2, (1, 1, 1), 0.08)
    # balloon: cabin cross-section
    ps.txt(c, 'CABIN PRESSURE', 540, BAL_Y - 360, 84, (1, 1, 1))
    pf = 1 + 0.12 * (0.5 + 0.5 * math.sin((tg - 46.6) * 3.2))
    c.new_path(); c.arc(540, BAL_Y, 230 * pf, 0, 6.3); fs(c, rgb('#e9eef5'), 8)
    for k in range(5):
        c.new_path(); c.arc(540 - 120 + k * 60, BAL_Y - 40 * pf, 22 * pf, 0, 6.3); fs(c, rgb(WHITE_HEAD), 3)
    c.rectangle(540 - 200 * pf, BAL_Y + 40, 400 * pf, 12); c.set_source_rgb(*INK); c.fill()
    for k in range(8):
        a = k / 8 * 2 * math.pi + 0.2; r0 = 260 * pf
        x0, y0 = 540 + math.cos(a) * r0, BAL_Y + math.sin(a) * r0
        x1, y1 = 540 + math.cos(a) * (r0 + 80), BAL_Y + math.sin(a) * (r0 + 80)
        E.line(c, x0, y0, x1, y1, 10, rgb('#ffd23f'))
        c.save(); c.translate(x1, y1); c.rotate(a); poly(c, [(22, 0), (-10, -18), (-10, 18)]); fs(c, rgb('#ffd23f'), 3); c.restore()
    # square window
    ps.txt(c, 'SHARP CORNER', 540, SQ_Y - 430, 84, (1, 1, 1))
    window_panel(c, 540, SQ_Y, 8, tg, hot=tg > T_TRAPS, crack_k=(tg - T_CRACK) / 2.6)
    # round window
    ps.txt(c, 'ROUND CORNER', 540, RD_Y - 430, 84, (1, 1, 1))
    window_panel(c, 540, RD_Y, 2, tg, hot=False, good=clamp((tg - T_CURVE) / 0.6))
    finish(c, tg, 0.4)

P8 = span(8)

def s_cabin(c, t, tg):
    cam(c, 0.6)
    sky(c, '#5aa7ef', '#d6ecff'); clouds(c, tg, seed=11, n=6, y0=200, y1=1200, speed=160)
    cam(c, 1.0)
    # cabin wall with a round window (even-odd hole)
    c.new_path(); c.rectangle(-1200, -1500, W + 2400, H + 3000)
    rr(c, 560, 420, 380, 520, 180); c.set_fill_rule(cairo.FILL_RULE_EVEN_ODD)
    c.set_source_rgb(*rgb('#efe8dc')); c.fill(); c.set_fill_rule(cairo.FILL_RULE_WINDING)
    rr(c, 560, 420, 380, 520, 180); c.set_source_rgb(*INK); c.set_line_width(10); c.stroke()
    rr(c, 530, 390, 440, 580, 205); c.set_source_rgb(*rgb('#cfc6b6')); c.set_line_width(18); c.stroke()
    c.rectangle(-1200, 1500, W + 2400, 1000); c.set_source_rgb(*rgb('#5b6b8a')); c.fill()
    # seat back
    rr(c, 70, 980, 400, 760, 70); fs(c, rgb('#2f4a78'), 7)
    char(c, 300, 1700, 0.95, tg, '#c86b3c', None, hair_style='curly', hair='#2a1d16', side=1, arms='point',
         mouth=ps.mouth_open(tg, P8), talk=P8[0] <= tg <= P8[1], look=1.0, blink=E.blinking(tg, 0.4))
    rr(c, 40, 1500, 560, 120, 40); fs(c, rgb('#2a4069'), 7)       # armrest / seat front
    finish(c, tg, 0.35)

def s_sunset(c, t, tg):
    cam(c, 0.5)
    vgrad(c, -1200, -1500, W + 2400, H + 3000, rgb('#3b2a6b'), rgb('#ff9a4d'))
    glow(c, 540, 1350, 600, rgb('#ffd27a'), 0.7)
    c.new_path(); c.arc(540, 1350, 150, 0, 6.3); c.set_source_rgb(*rgb('#ffe08a')); c.fill()
    for i in range(5): cloud(c, (i * 330 - tg * 20) % 1700 - 300, 1550 + (i % 2) * 90, 1.3, 0.55)
    cam(c, 1.0)
    plane(c, 540, 820 + 8 * math.sin(tg * 1.2), 0.9, tg, windows='oval', body='#f7f3ee', stripe='#c8312c',
          tailcol='#c8312c', podded=True)
    finish(c, tg, 0.4)

# ---------------------------------------------------------------- edit
P = lambda x, y, z: (x, y, z)
scenes = [
    Scene('sky', 0, 8.38, s_sky, [
        (0, 3.8, P(540, 960, 1.0), P(540, 940, 1.08), smooth),
        (3.8, T_SHAPE, P(470, 900, 1.25), P(460, 900, 1.35), smooth),
        (T_SHAPE, 8.38, P(400, 885, 2.2), P(395, 885, 2.6), smooth)], enter='fade'),
    Scene('airport', 8.38, 16.95, s_airport, [
        (8.38, 12.9, P(540, 960, 1.0), P(560, 940, 1.07), smooth),
        (12.9, T_SQUARE - 0.1, P(380, 1450, 1.15), P(400, 1420, 1.22), smooth),
        (T_SQUARE - 0.1, 16.95, P(540, 905, 2.6), P(560, 905, 3.0), smooth)], exit='whip'),
    Scene('map', 16.95, 24.85, s_map, [
        (16.95, T_THREE, P(540, 900, 1.0), P(500, 820, 1.12), smooth),
        (T_THREE, 24.85, P(700, 1000, 1.05), P(760, 1080, 1.15), smooth)]),
    Scene('hangar', 24.85, 28.7, s_hangar, [
        (24.85, 26.7, P(540, 1100, 1.0), P(540, 1080, 1.06), smooth),
        (26.7, 28.7, P(560, 1300, 1.3), P(560, 1310, 1.38), smooth)], enter='fade'),
    Scene('tank', 28.7, 46.55, s_tank, [
        (28.7, 32.4, P(540, 960, 1.0), P(540, 980, 1.06), smooth),
        (32.4, 35.9, P(300, 380, 1.9), P(320, 370, 2.0), smooth),
        (35.9, 39.6, P(540, 900, 1.05), P(540, 880, 1.12), smooth),
        (39.6, 41.6, P(650, 370, 2.0), P(650, 360, 2.15), smooth),
        (41.6, 43.9, P(540, 960, 1.05), P(540, 960, 1.1), smooth),
        (43.9, 46.55, P(431, 954, 2.6), P(431, 954, 3.1), smooth)], exit='zoom'),
    Scene('diagram', 46.55, 59.3, s_diagram, [
        (46.55, 50.5, P(540, BAL_Y + 120, 1.0), P(540, BAL_Y + 120, 1.06), smooth),
        (50.5, 54.0, P(540, SQ_Y + 150, 1.0), P(540, SQ_Y + 150, 1.05), smooth),
        (54.0, 56.85, P(700, SQ_Y - 110, 1.6), P(710, SQ_Y - 120, 1.75), smooth),
        (56.85, 59.3, P(540, RD_Y + 150, 1.0), P(540, RD_Y + 150, 1.06), smooth)], enter='fade'),
    Scene('cabin', 59.3, 61.05, s_cabin, [(59.3, 61.05, P(540, 1100, 1.0), P(560, 1080, 1.08), smooth)]),
    Scene('sunset', 61.05, END, s_sunset, [
        (61.05, 63.9, P(540, 960, 1.0), P(540, 930, 1.06), smooth),
        (63.9, END, P(440, 790, 1.9), P(430, 790, 2.1), smooth)]),
]
E.SHAKES[:] = [(T_BREAK, 10), (T_ELBA, 6), (T_NAPLES, 6), (T_3000, 8), (T_BURST, 30), (T_1954, 6)]

SFX = [(T_1954, 'pop', 1.0), (8.3, 'whoosh', 0.8), (T_COMET, 'pop', 1.0), (16.85, 'whoosh', 1.0), (T_ELBA, 'thud', 0.8),
       (T_NAPLES, 'thud', 0.8), (T_3000, 'ding', 1.0), (T_BURST, 'thud', 1.6), (T_BURST + 0.05, 'whoosh', 1.0),
       (46.5, 'whoosh', 0.7), (T_TRAPS, 'pop', 0.8), (T_CURVE, 'ding', 0.9), (61.0, 'whoosh', 0.7)]
SFX += [(T_PUMP + k * (2 * math.pi / 5), 'tick', 0.8) for k in range(40) if T_PUMP + k * (2 * math.pi / 5) < T_BURST]

if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'stills':
        ts = [float(x) for x in sys.argv[2:]] or [1, 7.8, 11, 16, 21, 24.5, 27, 31, 34, 40.5, 42.2, 45.5, 48, 53.6, 56, 58.5, 60, 64.5]
        E.stills(scenes, END, ts, '/tmp/st/still_{:06.2f}.png')
    elif cmd == 'render':
        E.render(scenes, END, sys.argv[4], float(sys.argv[2]), float(sys.argv[3]))
    elif cmd == 'audio':
        E.build_bed(END, SFX, 'bed.wav', mood='mystery', seed=1954, bpm=92)
