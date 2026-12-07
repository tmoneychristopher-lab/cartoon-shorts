"""ps.py: the user-approved "house look" kit. Egg bodies, ONE line arm, big heads, straight line legs,
warm beige one-hill worlds, hatched charts, zigzag arrows, top subtitles. Needs engine.py next to it."""
import cairo, math
import engine as E
from engine import rgb, rr, poly, glow, clamp, ease, smooth, back, lerp, W, H

INK = rgb('#1c1a1a')
FONT = 'Caveat'

def fs(c, col, lw=5, a=1.0):
    c.set_source_rgba(*col, a); c.fill_preserve(); c.set_source_rgba(*INK, a); c.set_line_width(lw); c.stroke()

def txt(c, s, x, y, size, col=INK, align='c', a=1.0, stroke=None, sw=8):
    c.select_font_face(FONT, cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD); c.set_font_size(size)
    e = c.text_extents(s)
    if align == 'c': x -= e.x_advance / 2
    elif align == 'r': x -= e.x_advance
    c.move_to(x, y)
    if stroke:
        c.text_path(s); c.set_source_rgba(*stroke, a); c.set_line_width(sw); c.set_line_join(cairo.LINE_JOIN_ROUND)
        c.stroke_preserve(); c.set_source_rgba(*col, a); c.fill()
    else:
        c.set_source_rgba(*col, a); c.show_text(s)
    return e.x_advance

def tw(c, s, size):
    c.select_font_face(FONT, cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD); c.set_font_size(size)
    return c.text_extents(s).x_advance

# ---------------------------------------------------------------- worlds
def world_hills(c, sky=('#ddd3c4', '#cfc6b7'), hill='#a8a196', ground=('#cdc4b5', '#ddd5c8'), horizon=710, warm=True):
    """reference look: warm beige sky, ONE long smooth hill band, curved light ground"""
    if not warm:
        sky, hill, ground = ('#d9d8d5', '#c9c8c4'), '#a9a8a4', ('#c6c5c1', '#d6d5d1')
    E.vgrad(c, -600, -500, W + 1200, horizon + 600, rgb(sky[0]), rgb(sky[1]))
    c.new_path(); c.move_to(-600, horizon - 60)
    c.curve_to(300, horizon - 175, 900, horizon - 215, 1500, horizon - 170)
    c.curve_to(1900, horizon - 135, 2200, horizon - 120, W + 600, horizon - 130)
    c.line_to(W + 600, horizon + 400); c.line_to(-600, horizon + 400); c.close_path(); c.set_source_rgb(*rgb(hill)); c.fill()
    c.new_path(); c.move_to(-600, horizon + 40); c.curve_to(500, horizon - 30, 1400, horizon - 25, W + 600, horizon + 30)
    c.line_to(W + 600, H + 600); c.line_to(-600, H + 600); c.close_path()
    g = cairo.LinearGradient(0, horizon, 0, H); g.add_color_stop_rgb(0, *rgb(ground[0])); g.add_color_stop_rgb(1, *rgb(ground[1]))
    c.set_source(g); c.fill()

def paper(c, col='#cfc9bf'):
    E.vgrad(c, -600, -500, W + 1200, H + 1000, rgb(col), rgb('#c6c0b5'))

def soft_vignette(c, s=0.45):
    c.identity_matrix()
    g = cairo.RadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 1.0)
    g.add_color_stop_rgba(0, 0, 0, 0, 0); g.add_color_stop_rgba(1, 0, 0, 0, s); c.set_source(g); c.paint()

def shadow(c, x, y, w=90, dx=-70, a=0.3):
    """long soft shadow stretching to the lower left, like the reference"""
    c.save(); c.translate(x + dx, y + 10); c.rotate(-0.08); c.scale(1.9, 0.32)
    g = cairo.RadialGradient(0, 0, 0, 0, 0, w)
    g.add_color_stop_rgba(0, 0, 0, 0, a); g.add_color_stop_rgba(0.7, 0, 0, 0, a * 0.8); g.add_color_stop_rgba(1, 0, 0, 0, 0)
    c.set_source(g); c.new_path(); c.arc(0, 0, w, 0, 2 * math.pi); c.fill(); c.restore()

# ---------------------------------------------------------------- character
def person(c, x, y, s=1.0, skin='#f1cfae', body='#2f4a78', hair='#2a1d16', hair_style='short', glasses=False,
           suit=False, tie=None, collar='crew', pants='#2a2a30', mouth=0.0, mood='smile', blink=False, look=0.0,
           arms='rest', side=1, prop=None, t=0.0, talk=False, shoes=False, shade=True, other='none'):
    """Reference-matched character. Feet at (x, y); s=1 is ~620 px tall at 1080p.
    Proportions (head diameter D=176): body 1.45 D tall, 0.88 D wide; legs 0.85 D; head overlaps body top by ~0.2 D.
    arms: rest | hold (prop at hip) | raise | wave | point | none.  side: +1 faces/gestures right, -1 left."""
    sk, bd, hr = rgb(skin), rgb(body), rgb(hair)
    shadow(c, x, y, 95 * s)
    c.save(); c.translate(x, y); c.scale(s, s)
    c.translate(0, -(abs(math.sin(t * 2.0 + x * 0.01)) * 2.5 + (abs(math.sin(t * 9)) * 3 if talk else 0)))
    c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_join(cairo.LINE_JOIN_ROUND)
    LW = 6.5
    BOT = -150                 # body bottom (top of legs)
    TOP = BOT - 255            # body top
    HW = 88                    # body half width at the widest (low) point
    R = 96; HY = TOP - R + 0.42 * R * 2 * 0.5 - 10   # head centre: head bottom overlaps body top
    # ---- legs + shoes
    for dx in (-17, 17):
        c.new_path(); c.move_to(dx, BOT - 12); c.line_to(dx, -4)
        c.set_source_rgb(*INK); c.set_line_width(LW); c.stroke()
        if shoes:
            c.new_path(); rr(c, dx - (9 if side > 0 else 25), -15, 34, 16, 7)
            c.set_source_rgb(*rgb('#1f1f24')); c.fill()
    # ---- body
    def body_path():
        """egg: narrow shoulders under the head, widest low down, full round bottom"""
        c.new_path()
        c.move_to(0, TOP)
        c.curve_to(HW * 0.55, TOP, HW * 0.80, TOP + 70, HW * 0.95, BOT - 110)
        c.curve_to(HW * 1.06, BOT - 50, HW * 0.78, BOT + 14, 0, BOT + 14)
        c.curve_to(-HW * 0.78, BOT + 14, -HW * 1.06, BOT - 50, -HW * 0.95, BOT - 110)
        c.curve_to(-HW * 0.80, TOP + 70, -HW * 0.55, TOP, 0, TOP); c.close_path()
    body_path()
    g = cairo.LinearGradient(-HW, 0, HW, 0)
    g.add_color_stop_rgb(0, *[min(1, v * 1.07) for v in bd]); g.add_color_stop_rgb(0.55, *bd); g.add_color_stop_rgb(1, *[v * 0.86 for v in bd])
    c.set_source(g); c.fill()
    c.save(); body_path(); c.clip()
    if shade:
        c.new_path(); c.move_to(-110, BOT - 78); c.curve_to(-40, BOT - 60, 40, BOT - 60, 110, BOT - 78)
        c.line_to(110, BOT + 40); c.line_to(-110, BOT + 40); c.close_path(); c.set_source_rgb(*[v * 0.8 for v in bd]); c.fill()
    c.new_path(); c.move_to(-110, BOT - 38); c.curve_to(-40, BOT - 20, 40, BOT - 20, 110, BOT - 38)
    c.line_to(110, BOT + 40); c.line_to(-110, BOT + 40); c.close_path(); c.set_source_rgb(*rgb(pants)); c.fill()
    if suit:
        for k in range(-5, 6):
            c.new_path(); c.move_to(k * 15, TOP - 5); c.line_to(k * 15, BOT - 30)
            c.set_source_rgba(1, 1, 1, 0.12); c.set_line_width(2); c.stroke()
    c.restore()
    body_path(); c.set_source_rgb(*INK); c.set_line_width(LW); c.stroke()
    # ---- collar / tie
    white = (0.97, 0.97, 0.95)
    if suit:
        c.new_path(); poly(c, [(-30, TOP + 6), (30, TOP + 6), (0, TOP + 70)]); fs(c, white, 4)
        c.new_path(); c.move_to(-30, TOP + 8); c.line_to(-8, TOP + 64); c.move_to(30, TOP + 8); c.line_to(8, TOP + 64)
        c.set_source_rgb(*INK); c.set_line_width(3.5); c.stroke()
    if collar == 'shirt' or suit:
        c.new_path(); poly(c, [(-50, TOP + 8), (-3, TOP + 22), (-30, TOP + 58)]); fs(c, white, 4)
        c.new_path(); poly(c, [(50, TOP + 8), (3, TOP + 22), (30, TOP + 58)]); fs(c, white, 4)
    if tie:
        c.new_path(); poly(c, [(-8, TOP + 24), (8, TOP + 24), (13, TOP + 150), (0, TOP + 168), (-13, TOP + 150)]); fs(c, rgb(tie), 3)
    if collar == 'crew' and not suit:
        c.new_path(); c.arc(0, TOP - 18, 52, 0.22 * math.pi, 0.78 * math.pi)
        c.set_source_rgba(*INK, 0.75); c.set_line_width(3.5); c.stroke()
    # ---- arms: ONE thin line arm by default (`arms` on the `side` arm; `other` adds a second only if asked)
    c.set_source_rgb(*INK); c.set_line_width(LW)
    def arm(sd, mode):
        if mode == 'none': return
        if mode == 'rest':
            c.new_path(); c.move_to(sd * 30, TOP + 56); c.curve_to(sd * 50, TOP + 115, sd * 62, BOT - 115, sd * 56, BOT - 64); c.stroke()
        elif mode == 'hold':
            hx, hy_ = sd * 54, BOT - 58
            c.new_path(); c.move_to(sd * 30, TOP + 56); c.curve_to(sd * 52, TOP + 115, sd * 64, BOT - 115, hx, hy_); c.stroke()
            if prop: prop(c, hx, hy_)
        elif mode in ('raise', 'wave'):
            wob = math.sin(t * 6) * 8 if mode == 'wave' else 0
            c.new_path(); c.move_to(sd * 14, TOP + 56); c.line_to(sd * 90, TOP + 54)
            c.curve_to(sd * 106, TOP + 48, sd * 112, TOP + 14, sd * 114 + wob, TOP - 44); c.stroke()
            if prop: prop(c, sd * 114, TOP - 44)
        elif mode == 'point':
            c.new_path(); c.move_to(sd * 14, TOP + 56); c.curve_to(sd * 90, TOP + 56, sd * 150, TOP + 50, sd * 215, TOP + 44); c.stroke()
        elif mode == 'front':      # forearm across the front (both arms meet to hold something in front)
            c.new_path(); c.move_to(sd * 36, TOP + 50); c.curve_to(sd * 64, TOP + 100, sd * 60, TOP + 150, sd * 8, TOP + 150); c.stroke()
    if arms == 'both_hold':
        arm(1, 'front'); arm(-1, 'front')
        if prop: prop(c, 0, TOP + 150)
    else:
        arm(-side, other)
        arm(side, arms)
    # ---- head
    HY = TOP - R + 0.2 * 2 * R
    if hair_style == 'long':
        c.new_path(); rr(c, -R - 8, HY - R * 0.5, 2 * R + 16, R * 2.1, 40); fs(c, hr, 5)
    c.new_path(); c.arc(0, HY, R, 0, 2 * math.pi)
    g = cairo.RadialGradient(-R * 0.25, HY - R * 0.3, R * 0.1, 0, HY, R)
    g.add_color_stop_rgb(0, *[min(1, v * 1.03) for v in sk]); g.add_color_stop_rgb(1, *[v * 0.92 for v in sk])
    c.set_source(g); c.fill_preserve(); c.set_source_rgb(*INK); c.set_line_width(LW); c.stroke()
    if hair_style in ('short', 'long'):
        c.new_path(); c.move_to(-R - 3, HY + 2)
        c.curve_to(-R - 6, HY - R * 1.28, R + 6, HY - R * 1.28, R + 3, HY + 2)
        c.curve_to(R * 0.85, HY - R * 0.32, R * 0.35, HY - R * 0.5, -R * 0.05, HY - R * 0.47)
        c.curve_to(-R * 0.5, HY - R * 0.42, -R * 0.85, HY - R * 0.28, -R - 3, HY + 2); c.close_path(); fs(c, hr, 5)
    elif hair_style == 'curly':
        c.save(); c.new_path(); c.arc(0, HY, R + 30, 0, 2 * math.pi); c.clip()
        c.new_path()
        c.move_to(-R - 4, HY + 6)
        n = 9
        for k in range(n + 1):
            a_ = math.pi * (1.0 + k / n)
            px_, py_ = math.cos(a_) * (R + 14), HY + math.sin(a_) * (R + 10) - 6
            c.line_to(px_, py_)
        c.line_to(R + 4, HY + 6)
        c.curve_to(R * 0.6, HY - R * 0.42, -R * 0.6, HY - R * 0.48, -R - 4, HY + 6); c.close_path()
        c.set_source_rgb(*hr); c.fill()
        for k in range(n + 1):
            a_ = math.pi * (1.0 + k / n)
            c.new_path(); c.arc(math.cos(a_) * (R + 6), HY + math.sin(a_) * (R + 2) - 6, 24, 0, 2 * math.pi); c.set_source_rgb(*hr); c.fill()
        c.restore()
        # outline of the curly mass
        c.new_path()
        for k in range(n + 1):
            a_ = math.pi * (1.0 + k / n)
            c.new_sub_path(); c.arc(math.cos(a_) * (R + 6), HY + math.sin(a_) * (R + 2) - 6, 24, a_ - 1.3, a_ + 1.3)
        c.set_source_rgb(*INK); c.set_line_width(4); c.stroke()
    elif hair_style == 'bald' or hair_style == 'grey':
        for sd_ in (-1, 1):
            c.new_path(); c.move_to(sd_ * R * 0.98, HY + 12); c.curve_to(sd_ * R * 1.08, HY - 30, sd_ * R * 0.86, HY - 52, sd_ * R * 0.68, HY - 50)
            c.curve_to(sd_ * R * 0.82, HY - 22, sd_ * R * 0.86, HY - 4, sd_ * R * 0.98, HY + 12); c.close_path(); fs(c, hr, 3.5)
        if hair_style == 'grey':
            c.new_path(); c.move_to(-R * 0.98, HY - 4); c.curve_to(-R * 0.9, HY - R * 1.15, R * 0.9, HY - R * 1.15, R * 0.98, HY - 4)
            c.curve_to(R * 0.6, HY - R * 0.55, -R * 0.6, HY - R * 0.55, -R * 0.98, HY - 4); c.close_path(); fs(c, hr, 4.5)
    # ---- face (turned toward `side`)
    fx = side * R * 0.18 + look * 10
    for dx in (-R * 0.3, R * 0.3):
        c.new_path()
        if blink:
            c.arc(dx + fx, HY - 2, 11, 0.15 * math.pi, 0.85 * math.pi); c.set_source_rgb(*INK); c.set_line_width(3.5); c.stroke()
        else:
            c.save(); c.translate(dx + fx, HY + 2); c.scale(1, 1.4); c.arc(0, 0, 7.5, 0, 2 * math.pi); c.restore(); c.set_source_rgb(*INK); c.fill()
        c.new_path(); c.arc(dx + fx, HY - 22, 13, 1.2 * math.pi, 1.8 * math.pi); c.set_source_rgb(*INK); c.set_line_width(3.2); c.stroke()
    if glasses:
        c.new_path(); c.set_source_rgb(*INK); c.set_line_width(3.5)
        for dx in (-R * 0.3, R * 0.3): c.new_sub_path(); c.arc(dx + fx, HY + 2, 21, 0, 2 * math.pi)
        c.stroke(); c.new_path(); c.move_to(-6 + fx, HY); c.line_to(6 + fx, HY); c.stroke()
    mx = fx * 0.9
    c.new_path()
    if mouth > 0.05:
        c.save(); c.translate(mx, HY + 44); c.scale(1, 0.35 + 0.75 * mouth); c.arc(0, 0, 12, 0, 2 * math.pi); c.restore()
        fs(c, rgb('#5a1f1f'), 3.5)
    elif mood == 'smile':
        c.arc(mx, HY + 26, 15, 0.27 * math.pi, 0.73 * math.pi); c.set_source_rgb(*INK); c.set_line_width(3.8); c.stroke()
    elif mood == 'flat':
        c.move_to(mx - 11, HY + 44); c.line_to(mx + 11, HY + 44); c.set_source_rgb(*INK); c.set_line_width(3.8); c.stroke()
    elif mood == 'worried':
        c.arc(mx, HY + 54, 13, 1.2 * math.pi, 1.8 * math.pi); c.set_source_rgb(*INK); c.set_line_width(3.8); c.stroke()
    c.restore()

def mouth_open(t, span):
    if span and span[0] <= t <= span[1]:
        return 0.5 + 0.45 * math.sin(t * 29) * math.sin(t * 11 + 1)
    return 0.0

# ---------------------------------------------------------------- props & text
def subtitle(c, s, k=1.0):
    """white handwritten line with dark outline at the top: how characters speak in this style"""
    if k <= 0: return
    c.identity_matrix()
    n = int(len(s) * clamp(k) + 0.999)
    full = tw(c, s, 62)
    txt(c, s[:n], W / 2 - full / 2, 95, 62, col=(1, 1, 1), align='l', stroke=INK, sw=9)

def title(c, s, y=120, size=96):
    txt(c, s, W / 2, y, size, INK)

def signpost(c, x, y, line1, line2=None, rot=-0.04):
    c.save(); c.translate(x, y)
    c.rectangle(-8, 0, 16, 260); fs(c, rgb('#5b4632'), 4)
    c.rotate(rot); rr(c, -170, -110, 340, 130, 6); fs(c, rgb('#f2ecdf'), 5)
    txt(c, line1, 0, -48, 58, INK)
    if line2: txt(c, line2, 0, -8, 36, rgb('#b3242b'))
    c.restore()

def hatched_bar(c, x, y, w, h, col):
    c.rectangle(x, y - h, w, h); c.set_source_rgb(*rgb(col)); c.fill()
    c.save(); c.rectangle(x, y - h, w, h); c.clip()
    for k in range(-30, 60):
        c.move_to(x + k * 22, y); c.line_to(x + k * 22 + h, y - h)
    c.set_source_rgba(*INK, 0.55); c.set_line_width(3); c.stroke(); c.restore()
    c.rectangle(x, y - h, w, h); c.set_source_rgb(*INK); c.set_line_width(5); c.stroke()

def axes(c, x0, y0, x1, ytop):
    c.set_line_cap(cairo.LINE_CAP_SQUARE)
    c.move_to(x0, ytop); c.line_to(x0, y0); c.line_to(x1, y0); c.set_source_rgb(*rgb('#3a3634')); c.set_line_width(14); c.stroke()

def zig_arrow(c, pts, k=1.0, col='#2f6b34'):
    """thick hand-drawn arrow along pts, drawn up to fraction k"""
    if k <= 0: return
    L = [0]
    for a, b in zip(pts, pts[1:]): L.append(L[-1] + math.dist(a, b))
    stop = L[-1] * clamp(k); path = [pts[0]]
    for i in range(1, len(pts)):
        if L[i] <= stop: path.append(pts[i])
        else:
            f = (stop - L[i - 1]) / (L[i] - L[i - 1]); a, b = pts[i - 1], pts[i]
            path.append((lerp(a[0], b[0], f), lerp(a[1], b[1], f))); break
    for lw, col_ in ((40, INK), (28, rgb(col))):
        c.move_to(*path[0])
        for p in path[1:]: c.line_to(*p)
        c.set_source_rgb(*col_); c.set_line_width(lw); c.set_line_join(cairo.LINE_JOIN_MITER); c.set_line_cap(cairo.LINE_CAP_BUTT); c.stroke()
    if k >= 0.98:
        (ax, ay), (bx, by) = pts[-2], pts[-1]
        ang = math.atan2(by - ay, bx - ax)
        c.save(); c.translate(bx, by); c.rotate(ang)
        poly(c, [(40, 0), (-30, -48), (-30, 48)]); fs(c, rgb(col), 6); c.restore()

def hotdog(c, x, y, s=1.0, rot=0.0):
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s)
    rr(c, -70, -18, 140, 40, 20); fs(c, rgb('#e2b46c'), 5)
    rr(c, -82, -14, 164, 22, 11); fs(c, rgb('#b5432c'), 4)
    c.move_to(-60, -6)
    for k in range(7): c.line_to(-60 + k * 20, -6 + (6 if k % 2 else -6))
    c.set_source_rgb(*rgb('#e9b82c')); c.set_line_width(5); c.stroke(); c.restore()
