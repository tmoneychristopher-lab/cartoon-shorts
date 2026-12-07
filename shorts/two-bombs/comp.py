"""comp.py — builds the final video from the rendered 3D plates.
Per frame: plate + animated 2D cut-outs (sway, reactions, mouth flaps) + effects, a constantly moving
camera (push-ins, drifts, small roll), dissolves between shots, grade, captions. 1080x1920 @ 30 fps.
python3 comp.py [t_from t_to] [--still T out.png]
"""
import sys, os, json, math, random, subprocess
import numpy as np, cairo
from PIL import Image, ImageEnhance, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__)); os.chdir(HERE); sys.path.insert(0, HERE)
import char2d, cast

OW, OH, FPS = 1080, 1920, 30
PW, PH = 1440, 2560
LINES = json.load(open('lines.json')); WORDS = json.load(open('words.json'))
END = round(LINES[-1]['end'] + 0.3, 2)
SP = lambda i: (LINES[i]['start'], LINES[i]['end'])

def clamp(x): return max(0.0, min(1.0, x))
def smooth(x): x = clamp(x); return x * x * (3 - 2 * x)
def ease(x): x = clamp(x); return 1 - (1 - x) ** 3
def wt(prefix, after=0.0):
    for w in WORDS:
        if w['s'] >= after - 0.05 and w['w'].lower().strip('.,!?').startswith(prefix.lower()): return w['s']
    raise KeyError(prefix)

# ------------------------------------------------------------------ sprites (cached per state)
SPECS = {'YAMA': cast.YAMA, 'YAMA_BAND': cast.YAMA_BAND, 'BOSS': cast.BOSS, 'WIFE': cast.WIFE, 'OLD': cast.OLD}
for k in range(4): SPECS[f'WORKER{k}'] = cast.WORKERS[k]
_SPR = {}
def sprite(name, **over):
    spec = dict(SPECS[name]); spec.update(over)
    key = (name, tuple(sorted((k, str(v)) for k, v in spec.items())))
    if key not in _SPR:
        p = f'/tmp/spr_{abs(hash(key))}.png'; char2d.draw(p, **spec)
        _SPR[key] = cairo.ImageSurface.create_from_png(p)
    return _SPR[key]

# ------------------------------------------------------------------ plates
_PL = {}
def plate(tag):
    if tag not in _PL:
        base = tag.split('_')[0]
        meta = json.load(open(f'plates/{base}.json'))
        surf = cairo.ImageSurface.create_from_png(f'plates/{tag}.png')
        fg = cairo.ImageSurface.create_from_png(f'plates/{tag}_fg.png') if os.path.exists(f'plates/{tag}_fg.png') else None
        _PL[tag] = (surf, fg, meta['actors'])
    return _PL[tag]

# ------------------------------------------------------------------ effects (plate space)
INK = (0.1, 0.09, 0.12)
def glow(c, x, y, r, col=(1, 1, 0.9), a=0.9):
    g = cairo.RadialGradient(x, y, 0, x, y, r); g.add_color_stop_rgba(0, *col, a); g.add_color_stop_rgba(0.4, *col, a * 0.45); g.add_color_stop_rgba(1, *col, 0)
    c.set_source(g); c.arc(x, y, r, 0, 2 * math.pi); c.fill()

def puff(c, x, y, r, col, a):
    g = cairo.RadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r)
    g.add_color_stop_rgba(0, *[min(1, v * 1.15) for v in col], a); g.add_color_stop_rgba(0.75, *col, a); g.add_color_stop_rgba(1, *col, 0)
    c.set_source(g); c.arc(x, y, r, 0, 2 * math.pi); c.fill()

def mushroom(c, x, y, s, k, t):
    """painterly orange mushroom cloud, built fireball -> stem + cap -> ring. k: 0..1 growth."""
    if k <= 0: return
    if k < 0.25:
        kk = k / 0.25; glow(c, x, y, 260 * s * kk + 40, (1, 0.85, 0.5), 0.95); puff(c, x, y, 120 * s * kk, (1, 0.6, 0.2), 0.95); return
    kk = smooth((k - 0.25) / 0.75)
    top = y - 520 * s * kk
    for i in range(14):   # stem
        yy = y - (y - top) * i / 14; r = (40 + 25 * (i / 14)) * s
        puff(c, x + 10 * math.sin(t * 2 + i), yy, r, (0.95, 0.55 - 0.02 * i, 0.25), 0.85)
    r = random.Random(7)
    for i in range(18):   # cap
        a = i / 18 * 2 * math.pi; rr = 150 * s * (0.6 + 0.4 * kk)
        puff(c, x + math.cos(a) * rr * 1.1 + r.uniform(-20, 20) * s, top + math.sin(a) * rr * 0.45, r.uniform(70, 110) * s * (0.6 + 0.4 * kk),
             (0.98, 0.62, 0.28) if math.sin(a) < 0 else (0.85, 0.45, 0.22), 0.9)
    puff(c, x, top, 150 * s * (0.6 + 0.4 * kk), (1, 0.78, 0.45), 0.9)
    glow(c, x, top + 30 * s, 200 * s, (1, 0.8, 0.5), 0.35)
    if kk > 0.3:   # ring around the stem
        rk = (kk - 0.3) / 0.7
        c.save(); c.translate(x, y - (y - top) * 0.55); c.scale(1, 0.25)
        c.new_path(); c.arc(0, 0, 150 * s * (0.7 + 0.6 * rk), 0, 2 * math.pi); c.set_source_rgba(1, 0.92, 0.8, 0.7 * (1 - rk * 0.4)); c.set_line_width(26 * s); c.stroke()
        c.restore()

def dust_wave(c, x, y, k, w=1400):
    if k <= 0: return
    r = random.Random(3)
    for i in range(26):
        xx = x - w / 2 + r.uniform(0, w); rr = r.uniform(80, 180) * (0.4 + k)
        yy = y - r.uniform(0, 260) * k
        puff(c, xx + (xx - x) * k * 0.3, yy, rr, (0.78, 0.66, 0.5), 0.75 * clamp(1.4 - k))

def debris(c, x, y, k, n=16, spread=700, seed=1):
    if k <= 0 or k >= 1: return
    r = random.Random(seed)
    for i in range(n):
        a = r.uniform(-math.pi, 0); d = spread * k * r.uniform(0.4, 1); xx, yy = x + math.cos(a) * d, y + math.sin(a) * d + 900 * k * k
        c.save(); c.translate(xx, yy); c.rotate(k * 9 + i)
        c.new_path(); c.move_to(-14, -8); c.line_to(16, -4); c.line_to(6, 12); c.close_path()
        c.set_source_rgb(*r.choice([(0.45, 0.32, 0.2), (0.6, 0.6, 0.62), (0.25, 0.28, 0.33)])); c.fill_preserve(); c.set_source_rgb(*INK); c.set_line_width(3); c.stroke(); c.restore()

def papers(c, x, y, k, n=10, seed=2):
    if k <= 0 or k >= 1.2: return
    r = random.Random(seed)
    for i in range(n):
        a = r.uniform(-math.pi * 0.9, -0.1); d = 900 * ease(k) * r.uniform(0.3, 1)
        xx, yy = x + math.cos(a) * d, y + math.sin(a) * d * 0.6 + 300 * k * k
        c.save(); c.translate(xx, yy); c.rotate(k * 6 * (1 if i % 2 else -1) + i); c.scale(1, 0.6 + 0.4 * math.sin(k * 10 + i))
        c.new_path(); c.rectangle(-50, -65, 100, 130); c.set_source_rgb(0.97, 0.95, 0.9); c.fill_preserve(); c.set_source_rgb(*INK); c.set_line_width(4); c.stroke()
        for q in range(4): c.new_path(); c.move_to(-35, -40 + q * 25); c.line_to(35, -40 + q * 25); c.set_source_rgba(*INK, 0.5); c.set_line_width(3); c.stroke()
        c.restore()

def glint(c, x, y, sz, a=1.0):
    if a <= 0: return
    c.save(); c.translate(x, y)
    g = cairo.RadialGradient(0, 0, 0, 0, 0, sz * 1.3); g.add_color_stop_rgba(0, 1, 1, 1, 0.8 * a); g.add_color_stop_rgba(1, 1, 1, 1, 0)
    c.set_source(g); c.arc(0, 0, sz * 1.3, 0, 6.3); c.fill()
    k = 0.12; c.new_path(); c.move_to(0, -sz)
    for (ax, ay), (ex, ey) in (((1, -1), (1, 0)), ((1, 1), (0, 1)), ((-1, 1), (-1, 0)), ((-1, -1), (0, -1))):
        c.curve_to(sz * k * ax, sz * k * ay, sz * k * ax, sz * k * ay, sz * ex, sz * ey)
    c.set_source_rgba(1, 1, 1, a); c.fill(); c.restore()

def steam(c, x, y, t, n=6):
    for i in range(n):
        ph = (t * 0.6 + i / n) % 1
        puff(c, x + 60 * ph + 20 * math.sin(t * 2 + i), y - 500 * ph, 60 + 160 * ph, (0.95, 0.95, 0.97), 0.8 * (1 - ph))

def rays(c, x, y, k, w=1200):
    if k <= 0: return
    for i in range(9):
        a = -math.pi / 2 + (i - 4) * 0.22
        c.new_path(); c.move_to(x, y); c.line_to(x + math.cos(a - 0.05) * w, y - math.sin(-a + 0.05) * -w if False else y + math.sin(a - 0.05) * w)
        c.line_to(x + math.cos(a + 0.05) * w, y + math.sin(a + 0.05) * w); c.close_path()
        c.set_source_rgba(1, 1, 0.95, 0.25 * k); c.fill()

def petals(c, t, n=40, seed=5, area=(0, 0, PW, PH)):
    r = random.Random(seed)
    for i in range(n):
        x0, sp, ph = r.uniform(area[0], area[2]), r.uniform(60, 140), r.uniform(0, 1)
        y = area[1] + ((t * sp / 900 + ph) % 1) * (area[3] - area[1]); x = x0 + 40 * math.sin(t * 1.5 + i)
        c.save(); c.translate(x, y); c.rotate(t * 2 + i); c.scale(1, 0.6)
        c.new_path(); c.arc(0, 0, 14, 0, 2 * math.pi); c.set_source_rgba(1, 0.75, 0.85, 0.95); c.fill(); c.restore()

# ------------------------------------------------------------------ the shots
# cam: [(t, cx, cy, zoom, roll_deg)] in plate pixels; zoom 1 = whole plate, 2 = half of it. Eased between keys.
# actors: {name: dict(states=[(t, overrides)], talk=[spans], sway=amp, x/y offsets, rot=[(t, deg)])}
T_ATOM, T_ANOTHER = wt('atomic'), wt('another')
T_FLASH1, T_BLAST = wt('flash', 18), wt('blast', 23)
T_WHITE, T_BOMB_B = wt('white', 38), SP(5)
SHOTS = []
def shot(t0, t1, tag, cam, actors=None, fx=None, flash_tag=None, flash_t=None):
    SHOTS.append(dict(t0=t0, t1=t1, tag=tag, cam=cam, actors=actors or {}, fx=fx, flash_tag=flash_tag, flash_t=flash_t))

SHOCK = dict(eyes='round', mouth='o', sweat=True, brows='up')
# 1. Hiroshima street: push in, the first flash at the end of the street
def fx_street_open(c, t, tg, A):
    k = (tg - T_ATOM) / 2.0
    if k > 0: glow(c, 735, 1235, 900 * min(1, k * 3), (1, 1, 0.9), 0.9 * clamp(1.6 - k)); mushroom(c, 735, 1260, 0.8, k * 0.5, tg)
shot(0.0, 3.95, 'street', [(0.0, 640, 1470, 1.9, -1), (2.0, 650, 1440, 2.15, 0), (3.95, 660, 1410, 2.35, 1)],
     {'YAMA': dict(states=[(0, dict(legs='walk')), (T_ATOM + 0.15, dict(SHOCK, legs='walk'))], sway=1.2)}, fx_street_open)
# 2. Nagasaki office teaser: the window goes white
def fx_office_teaser(c, t, tg, A):
    if tg > T_ANOTHER: papers(c, 760, 1500, (tg - T_ANOTHER) / 0.9); rays(c, 720, 1050, clamp((tg - T_ANOTHER) * 3))
shot(3.95, 7.05, 'office', [(3.95, 675, 1460, 1.6, 0), (5.5, 672, 1450, 1.75, -1), (7.05, 670, 1430, 1.95, -2)],
     {'BOSS': dict(states=[(0, {}), (T_ANOTHER + 0.05, SHOCK)], sway=1.0), 'YAMA_BAND': dict(states=[(0, {}), (T_ANOTHER + 0.05, dict(SHOCK, arm_l='raise', arm_r='raise'))], sway=1.0)},
     fx_office_teaser, flash_tag='office_flash', flash_t=T_ANOTHER)
# 3. shipyard: who he was
def fx_shipyard(c, t, tg, A):
    glint(c, 980, 1100, 34, clamp(math.sin(tg * 3) * 0.5 + 0.5)); glint(c, 1180, 720, 26, clamp(math.sin(tg * 2.3 + 1) * 0.5 + 0.5))
shot(7.05, 11.35, 'shipyard', [(7.05, 690, 1420, 1.6, 1), (9.0, 690, 1500, 1.95, 0), (11.35, 690, 1530, 2.3, -1)],
     {'YAMA': dict(states=[(0, dict(mouth='smile', arm_r='raise'))], sway=1.0), 'WORKER2': dict(sway=1.2), 'WORKER0': dict(sway=1.2)}, fx_shipyard)
# 4. drafting office: blueprint -> calendar -> packed suitcase (one travelling shot)
def fx_drafting(c, t, tg, A):
    glint(c, 400, 1210, 26, clamp(math.sin(tg * 3) * 0.5 + 0.5)); glint(c, 1090, 1630, 22, 0.8)
shot(11.35, 17.45, 'drafting', [(11.35, 900, 1420, 2.0, -1), (12.6, 880, 1440, 2.2, 0), (13.4, 520, 1250, 2.0, 1), (14.6, 470, 960, 2.4, 0), (15.6, 520, 1000, 2.2, 1), (16.4, 900, 1430, 2.1, 0), (17.45, 910, 1420, 2.35, -1)],
     {'YAMA': dict(states=[(0, dict(mouth='smile')), (wt('last', 16) - 0.1, dict(mouth='smile', brows='up'))], sway=1.0)}, fx_drafting)
# 5. 8:15 — the flash and the rising cloud over Hiroshima
def fx_flash(c, t, tg, A):
    k = (tg - T_FLASH1)
    if k > 0:
        glow(c, 735, 1235, 1400 * clamp(k * 4), (1, 1, 0.92), 0.95 * clamp(1.5 - k * 0.6)); mushroom(c, 735, 1260, 1.0, clamp(k / 4.0), tg)
shot(17.45, 23.45, 'street', [(17.45, 700, 1480, 2.0, 0), (T_FLASH1, 705, 1450, 2.2, 0), (T_FLASH1 + 0.6, 725, 1300, 1.45, 2), (23.45, 730, 1250, 1.2, 1)],
     {'YAMA': dict(states=[(0, {}), (T_FLASH1 + 0.1, dict(SHOCK, arm_l='raise', shake=True))], sway=1.4)}, fx_flash)
# 6. the blast: dust and debris; he is thrown down
def fx_blast(c, t, tg, A):
    mushroom(c, 735, 1260, 1.0, clamp((tg - T_FLASH1) / 4.0), tg)
    k = (tg - T_BLAST) / 1.6; dust_wave(c, 720, 1500, k); debris(c, 735, 1400, k * 0.9)
shot(23.45, 26.75, 'street', [(23.45, 720, 1480, 1.7, 0), (T_BLAST, 720, 1500, 1.8, 0), (T_BLAST + 0.35, 660, 1600, 2.2, -4), (26.75, 640, 1620, 2.45, -2)],
     {'YAMA': dict(states=[(0, SHOCK), (T_BLAST + 0.1, dict(SHOCK, arm_l='raise', arm_r='raise', hat_fly=None))], rot=[(T_BLAST, 0), (T_BLAST + 0.4, -78)], sway=0.5, dx=[(T_BLAST, 0), (T_BLAST + 0.4, -160)]),
      'WORKER0': dict(hide=True), 'WORKER1': dict(hide=True)}, fx_blast)
# 7. station at dusk: the train home to Nagasaki
def fx_station(c, t, tg, A): steam(c, 950, 1050, tg); glint(c, 1180, 1320, 24, 0.7)
shot(26.75, 30.5, 'station', [(26.75, 560, 1510, 1.7, 1), (28.5, 710, 1520, 1.9, 0), (30.5, 860, 1500, 2.05, -1)],
     {'YAMA_BAND': dict(sway=1.0), 'WORKER1': dict(sway=1.2), 'WORKER3': dict(sway=1.2)}, fx_station)
# 8. Nagasaki office: he tells his boss
shot(30.5, 35.72, 'office', [(30.5, 675, 1460, 1.7, 0), (33.0, 670, 1450, 1.9, -1), (35.72, 665, 1440, 2.1, 0)],
     {'BOSS': dict(states=[(0, dict(brows='angry'))], sway=1.0), 'YAMA_BAND': dict(states=[(0, dict(arm_r='point'))], sway=1.2)})
# 9. the boss doesn't believe him (his line)
shot(35.72, 38.56, 'office', [(35.72, 925, 1400, 2.6, 0), (37.0, 925, 1385, 2.8, 1), (38.56, 925, 1375, 3.0, 0)],
     {'BOSS': dict(states=[(0, dict(brows='angry', arm_r='point'))], talk=[SP(5)], sway=1.0), 'YAMA_BAND': dict(sway=1.0)})
# 10. the room goes white again
def fx_white(c, t, tg, A):
    papers(c, 900, 1500, (tg - T_WHITE) / 1.0, n=14); rays(c, 720, 1050, clamp((tg - T_WHITE) * 3)); debris(c, 720, 1100, (tg - T_WHITE) / 1.4, n=10, spread=900, seed=4)
shot(38.56, 40.42, 'office', [(38.56, 675, 1450, 1.9, 0), (T_WHITE, 675, 1440, 2.0, 0), (T_WHITE + 0.3, 680, 1380, 1.5, 3), (40.42, 680, 1370, 1.4, 2)],
     {'BOSS': dict(states=[(0, dict(brows='angry')), (T_WHITE + 0.05, dict(SHOCK, arm_l='raise', arm_r='raise', shake=True))], sway=1.0),
      'YAMA_BAND': dict(states=[(0, {}), (T_WHITE + 0.05, dict(SHOCK, arm_l='raise', arm_r='raise', shake=True))], sway=1.0)},
     fx_white, flash_tag='office_flash', flash_t=T_WHITE)
# 11. "I thought the mushroom cloud had followed me from Hiroshima."
def fx_quote(c, t, tg, A): mushroom(c, 660, 1160, 0.45, 0.25 + 0.75 * clamp((tg - 40.42) / 3.0), tg)
shot(40.42, 43.47, 'office_flash', [(40.42, 500, 1420, 2.5, -1), (42.0, 490, 1410, 2.7, 0), (43.47, 480, 1400, 2.9, 1)],
     {'YAMA_BAND': dict(states=[(0, dict(eyes='round', sweat=True, brows='worried'))], talk=[SP(7)], sway=1.0), 'BOSS': dict(hide=True)}, fx_quote)
# 12. his wife and baby son are alive
def fx_home(c, t, tg, A): glint(c, 760, 1350, 26, clamp(math.sin(tg * 2.5) * 0.5 + 0.5)); glow(c, 300, 600, 500, (1, 0.9, 0.7), 0.25)
shot(43.47, 47.32, 'home', [(43.47, 717, 1470, 1.7, 1), (45.5, 717, 1480, 1.9, 0), (47.32, 717, 1490, 2.1, -1)],
     {'WIFE': dict(sway=1.0), 'YAMA_BAND': dict(states=[(0, dict(mouth='smile', brows='up'))], sway=1.0)}, fx_home)
# 13. later life: speaking for peace (settles at the end, no fade)
def fx_memorial(c, t, tg, A):
    petals(c, tg); glint(c, 720, 1080, 30, clamp(math.sin(tg * 2) * 0.5 + 0.5)); glow(c, 1200, 300, 600, (1, 0.95, 0.8), 0.3)
shot(47.32, END, 'memorial', [(47.32, 790, 1420, 2.7, 0), (49.5, 770, 1400, 2.0, 1), (51.5, 750, 1380, 1.6, 0), (END - 0.6, 745, 1375, 1.5, 0), (END, 744, 1375, 1.495, 0)],
     {'OLD': dict(states=[(0, dict(arm_r='raise', mouth='smile'))], sway=0.8)}, fx_memorial)

# ------------------------------------------------------------------ camera + actors per frame
def cam_at(keys, tg):
    if tg <= keys[0][0]: return keys[0][1:]
    for a, b in zip(keys, keys[1:]):
        if a[0] <= tg <= b[0]:
            k = smooth((tg - a[0]) / max(1e-6, b[0] - a[0]))
            return tuple(a[i] + (b[i] - a[i]) * k for i in range(1, 5))
    return keys[-1][1:]

def keyed(lst, tg, default=0.0):
    if not lst: return default
    if tg <= lst[0][0]: return lst[0][1]
    for a, b in zip(lst, lst[1:]):
        if a[0] <= tg <= b[0]: return a[1] + (b[1] - a[1]) * ease((tg - a[0]) / max(1e-6, b[0] - a[0]))
    return lst[-1][1]

def draw_actor(c, name, m, A, tg):
    if A.get('hide'): return
    over = {}
    for (ts, o) in A.get('states', []):
        if tg >= ts: over = dict(o)
    talking = any(a <= tg <= b for a, b in A.get('talk', []))
    if talking: over['mouth'] = ('open', 'open2', over.get('mouth', 'line'), 'open')[int(tg * 9) % 4]
    seed = hash(name) % 7
    if ((tg + seed * 0.37) % 3.3) < 0.1: over['blink'] = True
    sp = sprite(name, **over)
    h = m['feet'][1] - m['top'][1]; sc = h / char2d.H
    fx, fy = m['feet']; fx += keyed(A.get('dx'), tg)
    sway = A.get('sway', 1.0)
    rot = math.radians(sway * 1.6 * math.sin(tg * 1.7 + seed) + keyed(A.get('rot'), tg))
    bob = abs(math.sin(tg * 2.2 + seed)) * 6 * sway
    c.save(); c.translate(fx, fy - bob); c.rotate(rot); c.scale(sc, sc)
    c.set_source_surface(sp, -char2d.W / 2, -char2d.H); c.get_source().set_filter(cairo.FILTER_GOOD); c.paint(); c.restore()

def render_shot(S, tg):
    tag = S['tag']
    if S['flash_tag'] and tg >= S['flash_t']: tag = S['flash_tag']
    pl, fg, metas = plate(tag)
    buf = cairo.ImageSurface(cairo.FORMAT_ARGB32, PW, PH); c = cairo.Context(buf)
    c.set_source_surface(pl, 0, 0); c.paint()
    t = tg - S['t0']
    order = sorted(metas.items(), key=lambda kv: -kv[1]['depth'])
    for nm, m in order:
        if m['behind_fg'] and nm in S['actors'] or (m['behind_fg'] and nm not in S['actors']): draw_actor(c, nm, m, S['actors'].get(nm, {}), tg)
    if fg: c.set_source_surface(fg, 0, 0); c.paint()
    for nm, m in order:
        if not m['behind_fg']: draw_actor(c, nm, m, S['actors'].get(nm, {}), tg)
    if S['fx']: S['fx'](c, t, tg, S['actors'])
    # camera: crop window, zoom, roll (+ tiny continuous drift so it never stops)
    cx, cy, z, roll = cam_at(S['cam'], tg)
    cx += 22 * math.sin(tg * 1.3); cy += 12 * math.sin(tg * 1.1 + 1); roll += 0.6 * math.sin(tg * 0.8)
    out = cairo.ImageSurface(cairo.FORMAT_ARGB32, OW, OH); o = cairo.Context(out)
    sc = OW / (PW / z)
    o.translate(OW / 2, OH / 2); o.rotate(math.radians(roll)); o.scale(sc, sc); o.translate(-cx, -cy)
    o.set_source_surface(buf, 0, 0); o.get_source().set_filter(cairo.FILTER_GOOD); o.paint()
    # one-frame white flash steps on the bombs
    if S['flash_t'] and 0 <= tg - S['flash_t'] < 0.1:
        o.identity_matrix(); o.set_source_rgba(1, 1, 1, 0.85); o.paint()
    for ft in (T_ATOM, T_FLASH1):
        if S['t0'] <= ft < S['t1'] and 0 <= tg - ft < 0.1:
            o.identity_matrix(); o.set_source_rgba(1, 1, 0.95, 0.85); o.paint()
    out.flush()
    return np.ndarray((OH, OW, 4), np.uint8, out.get_data()).copy()

DISS = 0.2   # dissolve length (about six frames)
def frame(tg):
    # hold a still for the last ~0.3 s of every other shot (their 'whole-picture stills late in the shot')
    j = next((k for k, s in enumerate(SHOTS) if s['t0'] <= tg < s['t1']), len(SHOTS) - 1)
    if j % 2 == 1 and SHOTS[j]['t1'] - 0.42 <= tg < SHOTS[j]['t1'] - DISS / 2: tg = SHOTS[j]['t1'] - 0.42
    i = next((k for k, s in enumerate(SHOTS) if s['t0'] <= tg < s['t1']), len(SHOTS) - 1)
    S = SHOTS[i]; a = render_shot(S, tg)
    if i + 1 < len(SHOTS) and tg > S['t1'] - DISS / 2:
        w = clamp((tg - (S['t1'] - DISS / 2)) / DISS); b = render_shot(SHOTS[i + 1], tg)
        a = (a.astype(np.float32) * (1 - w) + b.astype(np.float32) * w).astype(np.uint8)
    elif i > 0 and tg < S['t0'] + DISS / 2:
        w = clamp((tg - (S['t0'] - DISS / 2)) / DISS); b = render_shot(SHOTS[i - 1], tg)
        a = (b.astype(np.float32) * (1 - w) + a.astype(np.float32) * w).astype(np.uint8)
    return a

# ------------------------------------------------------------------ grade + captions
def grade(bgra):
    im = Image.fromarray(bgra[..., [2, 1, 0]])
    im = ImageEnhance.Color(im).enhance(1.15); im = ImageEnhance.Contrast(im).enhance(0.96)
    a = np.clip(np.asarray(im).astype(np.float32) * 0.8 + 6, 0, 255).astype(np.uint8)
    im = Image.fromarray(a).filter(ImageFilter.UnsharpMask(radius=1.4, percent=40, threshold=3))
    a = np.asarray(im); return np.dstack([a[..., 2], a[..., 1], a[..., 0], np.full(a.shape[:2], 255, np.uint8)]).copy()

FIX = {'8': None, '.15': '8:15', 'year': 'years', '6': '6th', '9,': '9th,'}
CAPS = []
for w in WORDS:
    s = w['w']
    if s in FIX:
        if FIX[s] is None: continue
        s = FIX[s]
    CAPS.append([s, w['s'], w['e']])
for k, cp in enumerate(CAPS):
    if cp[0] == '8:15': cp[1] = wt('8', 17)
    nxt = CAPS[k + 1][1] if k + 1 < len(CAPS) else cp[2] + 0.5
    cp[2] = min(nxt, max(cp[2], cp[1] + 0.12) + 0.3)
CHAR_LINES = [SP(5), SP(7)]
def caption(bgra, tg):
    s = cairo.ImageSurface.create_for_data(bgra, cairo.FORMAT_ARGB32, OW, OH); c = cairo.Context(s)
    for txt, a, b in CAPS:
        if a <= tg < b:
            c.select_font_face('Liberation Sans', cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD); c.set_font_size(70)
            e = c.text_extents(txt); x = OW / 2 - e.x_advance / 2; y = 1360
            c.move_to(x + 3, y + 5); c.text_path(txt); c.set_source_rgba(0, 0, 0, 0.45); c.fill()
            c.move_to(x, y); c.text_path(txt); c.set_source_rgb(0.08, 0.08, 0.1); c.set_line_width(9)
            c.set_line_join(cairo.LINE_JOIN_ROUND); c.stroke_preserve()
            yel = any(p <= tg <= q + 0.1 for p, q in CHAR_LINES)
            c.set_source_rgb(*((1, 0.88, 0.3) if yel else (1, 1, 1))); c.fill(); break
    s.flush(); return bgra

def full(tg): return caption(grade(frame(tg)), tg)

if __name__ == '__main__':
    if '--still' in sys.argv:
        i = sys.argv.index('--still'); t = float(sys.argv[i + 1])
        b = full(t); Image.fromarray(b[..., [2, 1, 0]]).save(sys.argv[i + 2]); sys.exit()
    t0 = float(sys.argv[1]) if len(sys.argv) > 2 else 0.0; t1 = float(sys.argv[2]) if len(sys.argv) > 2 else END
    out = sys.argv[3] if len(sys.argv) > 3 else '/tmp/two_bombs_video.mp4'
    ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgra', '-s', f'{OW}x{OH}', '-r', str(FPS),
                           '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', out], stdin=subprocess.PIPE)
    for k in range(int(round(t0 * FPS)), int(round(t1 * FPS))):
        ff.stdin.write(bytes(full(k / FPS)))
    ff.stdin.close(); ff.wait(); print('wrote', out)
