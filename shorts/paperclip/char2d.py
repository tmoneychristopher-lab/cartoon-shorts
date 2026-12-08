"""char2d.py — reference-style 2D stickman cut-outs (drawn with cairo, transparent PNG).
They stand inside the 3D sets as billboards, the way the reference shorts composite them.

Look (reverse-engineered from the references):
  * big flat white head, very light grey shade on one side, thick dark outline
  * face = simple drawn lines: oval eyes, thick brows, mouth (line / smile / smirk / grit / open)
  * dark-brown hair shape peeking out, with a lighter streak; or a hat
  * bean body in a bright flat colour, light/dark side, drawn details (stitching, pockets, buttons, straps, collar)
  * thick dark rounded limbs, slightly bent legs
"""
import cairo, math

W, H = 1300, 1700          # canvas; feet at the bottom centre
OUT = (0.11, 0.10, 0.13)
LW = 15

def rgb(h): h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
def shade(c, k): return tuple(max(0, min(1, v * k)) for v in c)

def stroke(c, w=LW, col=OUT):
    c.set_source_rgb(*col); c.set_line_width(w); c.set_line_cap(cairo.LINE_CAP_ROUND)
    c.set_line_join(cairo.LINE_JOIN_ROUND); c.stroke()

def fill_stroke(c, col, w=LW):
    c.set_source_rgb(*col); c.fill_preserve(); stroke(c, w)

def body_path(c, cx, top, bot, hw):
    c.new_path(); c.move_to(cx, top)
    c.curve_to(cx + hw * 0.62, top, cx + hw * 0.95, top + (bot - top) * 0.25, cx + hw, top + (bot - top) * 0.6)
    c.curve_to(cx + hw * 1.03, bot - 30, cx + hw * 0.7, bot, cx, bot)
    c.curve_to(cx - hw * 0.7, bot, cx - hw * 1.03, bot - 30, cx - hw, top + (bot - top) * 0.6)
    c.curve_to(cx - hw * 0.95, top + (bot - top) * 0.25, cx - hw * 0.62, top, cx, top); c.close_path()

def limb(c, pts, w=24):
    c.new_path(); c.move_to(*pts[0])
    if len(pts) == 3: c.curve_to(pts[1][0], pts[1][1], pts[1][0], pts[1][1], pts[2][0], pts[2][1])
    else:
        for p in pts[1:]: c.line_to(*p)
    c.set_source_rgb(*OUT); c.set_line_width(w); c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_join(cairo.LINE_JOIN_ROUND); c.stroke()

def dashed(c, pts, col, w=5):
    c.new_path(); c.move_to(*pts[0])
    for p in pts[1:]: c.line_to(*p)
    c.set_dash([16, 12]); c.set_source_rgba(*col, 0.85); c.set_line_width(w); c.stroke(); c.set_dash([])

def draw(path, body='#e8862a', outfit='coat', coat2='#c25e17', hair='brown', hat=None, hatcol='#4a3426',
         eyes='dot', brows='flat', mouth='line', glasses=False, arm_l='rest', arm_r='rest', look=0.0,
         blink=False, mustache=False, legs='stand', facing=1, sweat=False, hat_fly=None, shake=False, hair_col='#4a3020', bandage=False, baby=False, wrinkles=False, head_col=None, prop=None):
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H); c = cairo.Context(s)
    cx = W / 2
    HY, HR = 470, 235                       # head centre / radius
    BT, BB, BW = 610, 1290, 225             # body top / bottom / half width
    LEG_TOP = BB - 30
    bc = rgb(body)
    # ------------------------------------------------ legs
    if legs == 'stand':
        limb(c, [(cx - 60, LEG_TOP), (cx - 95, 1480), (cx - 70, H - 40)], 27)
        limb(c, [(cx + 60, LEG_TOP), (cx + 40, 1490), (cx + 75, H - 40)], 27)
    else:   # walking / sitting-ish bend
        limb(c, [(cx - 55, LEG_TOP), (cx - 140, 1470), (cx - 100, H - 40)], 27)
        limb(c, [(cx + 55, LEG_TOP), (cx + 110, 1500), (cx + 150, H - 60)], 27)
    # ------------------------------------------------ arms (behind body for 'rest')
    def arm(side, pose):
        sx, sy = cx + side * (BW - 40), BT + 170
        if pose == 'rest':
            limb(c, [(sx, sy), (sx + side * 75, sy + 220), (sx + side * 50, sy + 420)])
            hand(sx + side * 50, sy + 420)
        elif pose == 'raise':
            limb(c, [(sx, sy), (sx + side * 150, sy - 60), (sx + side * 170, sy - 330)])
            hand(sx + side * 170, sy - 330)
        elif pose == 'point':
            limb(c, [(sx, sy), (sx + side * 170, sy - 30), (sx + side * 330, sy - 120)])
            hand(sx + side * 330, sy - 120)
        elif pose == 'hip':
            limb(c, [(sx, sy), (sx + side * 120, sy + 120), (sx + side * 20, sy + 260)])
    def hand(x, y):
        c.new_path(); c.arc(x, y, 26, 0, 2 * math.pi); fill_stroke(c, (1, 1, 1), 9)
    for side, pose in ((-1, arm_l), (1, arm_r)):
        if pose == 'rest': arm(side, pose)
    # ------------------------------------------------ body
    body_path(c, cx, BT, BB, BW)
    g = cairo.LinearGradient(cx - BW, 0, cx + BW, 0)
    g.add_color_stop_rgb(0, *shade(bc, 1.10)); g.add_color_stop_rgb(0.55, *bc); g.add_color_stop_rgb(1, *shade(bc, 0.80))
    c.set_source(g); c.fill_preserve(); c.save(); c.clip()
    # fabric texture: fine dots
    for yy in range(BT, BB, 26):
        for xx in range(int(cx - BW), int(cx + BW), 26):
            c.new_path(); c.arc(xx + (13 if (yy // 26) % 2 else 0), yy, 2.2, 0, 2 * math.pi)
            c.set_source_rgba(*shade(bc, 0.82), 0.5); c.fill()
    def stitch(pts, col=None): dashed(c, pts, col or shade(bc, 1.45), 5)
    def button(x, y, r=12, col=(0.95, 0.85, 0.45)):
        c.new_path(); c.arc(x, y, r, 0, 2 * math.pi); c.set_source_rgb(*col); c.fill_preserve(); stroke(c, 5)
        c.new_path(); c.arc(x - r * 0.3, y - r * 0.3, r * 0.3, 0, 2 * math.pi); c.set_source_rgba(1, 1, 1, 0.8); c.fill()
    def pocket(x, y, w=95, h=105, col=None, flap=True):
        col = col or shade(bc, 0.93)
        c.new_path(); c.rectangle(x, y, w, h); c.set_source_rgb(*col); c.fill_preserve(); stroke(c, 7)
        stitch([(x + 10, y + 12), (x + 10, y + h - 10), (x + w - 10, y + h - 10), (x + w - 10, y + 12)])
        if flap:
            c.new_path(); c.move_to(x - 4, y); c.line_to(x + w + 4, y); c.line_to(x + w + 4, y + 30); c.line_to(x + w / 2, y + 44); c.line_to(x - 4, y + 30); c.close_path()
            c.set_source_rgb(*shade(col, 0.85)); c.fill_preserve(); stroke(c, 6); button(x + w / 2, y + 28, 8)
    def shirt_tie(tie='#c8312c', bow=False):
        c.new_path(); c.move_to(cx - 75, BT - 10); c.line_to(cx + 75, BT - 10); c.line_to(cx + 40, BT + 230); c.line_to(cx - 40, BT + 230); c.close_path()
        c.set_source_rgb(0.97, 0.97, 0.95); c.fill_preserve(); stroke(c, 7)
        if bow:
            for sd in (-1, 1):
                c.new_path(); c.move_to(cx, BT + 105); c.line_to(cx + sd * 60, BT + 75); c.line_to(cx + sd * 60, BT + 140); c.close_path()
                c.set_source_rgb(*rgb(tie)); c.fill_preserve(); stroke(c, 6)
            c.new_path(); c.arc(cx, BT + 107, 14, 0, 2 * math.pi); c.set_source_rgb(*shade(rgb(tie), 0.8)); c.fill_preserve(); stroke(c, 5)
        else:
            c.new_path(); c.move_to(cx - 18, BT + 30); c.line_to(cx + 18, BT + 30); c.line_to(cx + 26, BT + 220); c.line_to(cx, BT + 250); c.line_to(cx - 26, BT + 220); c.close_path()
            c.set_source_rgb(*rgb(tie)); c.fill_preserve(); stroke(c, 6)
            for k in range(4):
                c.new_path(); c.move_to(cx - 20, BT + 70 + k * 45); c.line_to(cx + 20, BT + 50 + k * 45); c.set_source_rgba(1, 1, 1, 0.35); c.set_line_width(6); c.stroke()
    if outfit == 'coat':
        shirt_tie()
        cc = rgb(coat2)
        for sd in (-1, 1):   # coat panels with lapels
            c.new_path(); c.move_to(cx + sd * 75, BT - 12); c.line_to(cx + sd * 42, BT + 235); c.line_to(cx + sd * 30, BB + 20)
            c.line_to(cx + sd * (BW + 40), BB + 20); c.line_to(cx + sd * (BW + 40), BT - 12); c.close_path()
            c.set_source_rgb(*bc); c.fill_preserve(); stroke(c, 8)
            c.new_path(); c.move_to(cx + sd * 75, BT - 12); c.line_to(cx + sd * 42, BT + 235); c.line_to(cx + sd * 130, BT + 120); c.close_path()
            c.set_source_rgb(*cc); c.fill_preserve(); stroke(c, 7)
            stitch([(cx + sd * 60, BT + 250), (cx + sd * 48, BB - 25)])
            pocket(cx + sd * 120 - (0 if sd > 0 else 95), BT + 400, 95, 100, shade(bc, 0.92))
        for k in range(3): button(cx + 52, BT + 280 + k * 95, 12)
        c.new_path(); c.rectangle(cx - 160, BT + 185, 70, 12); c.set_source_rgb(0.97, 0.97, 0.95); c.fill()   # hanky
    elif outfit == 'overalls':
        c.new_path(); c.rectangle(0, BT - 20, W, 300); c.set_source_rgb(*rgb('#f2ead8')); c.fill()      # shirt
        for k in range(-8, 9):
            c.new_path(); c.move_to(cx + k * 50, BT - 20); c.line_to(cx + k * 50, BT + 280); c.set_source_rgba(*rgb('#c9473f'), 0.55); c.set_line_width(10); c.stroke()
        for k in range(0, 6):
            c.new_path(); c.move_to(0, BT + k * 50); c.line_to(W, BT + k * 50); c.set_source_rgba(*rgb('#c9473f'), 0.4); c.set_line_width(8); c.stroke()
        c.new_path(); c.move_to(cx - 125, BT + 230); c.line_to(cx + 125, BT + 230); c.line_to(cx + BW + 40, BT + 330); c.line_to(cx + BW + 40, BB + 30)
        c.line_to(cx - BW - 40, BB + 30); c.line_to(cx - BW - 40, BT + 330); c.close_path(); c.set_source_rgb(*bc); c.fill_preserve(); stroke(c, 8)
        c.new_path(); c.rectangle(cx - 125, BT + 120, 250, 220); c.set_source_rgb(*bc); c.fill_preserve(); stroke(c, 8)
        stitch([(cx - 108, BT + 138), (cx + 108, BT + 138), (cx + 108, BT + 322), (cx - 108, BT + 322), (cx - 108, BT + 138)])
        for sd in (-1, 1):
            c.new_path(); c.move_to(cx + sd * 100, BT + 125); c.line_to(cx + sd * 120, BT - 30); c.set_source_rgb(*shade(bc, 0.8)); c.set_line_width(40); c.stroke()
            c.new_path(); c.move_to(cx + sd * 100, BT + 125); c.line_to(cx + sd * 120, BT - 30); c.set_source_rgb(*OUT); c.set_line_width(6); c.set_dash([1, 0]); c.stroke()
            button(cx + sd * 100, BT + 135, 15, (0.85, 0.85, 0.88))
        pocket(cx - 60, BT + 200, 120, 95, shade(bc, 0.9), flap=False)
        c.new_path(); c.move_to(cx - BW - 40, BT + 420); c.line_to(cx + BW + 40, BT + 420); c.set_source_rgb(*shade(bc, 0.7)); c.set_line_width(10); c.stroke()
        for sd in (-1, 1): pocket(cx + sd * 130 - (0 if sd > 0 else 85), BT + 470, 85, 95, shade(bc, 0.9), flap=False)
    elif outfit == 'labcoat':
        shirt_tie('#2f5fa8')
        for sd in (-1, 1):
            c.new_path(); c.move_to(cx + sd * 75, BT - 12); c.line_to(cx + sd * 40, BT + 250); c.line_to(cx + sd * 25, BB + 20)
            c.line_to(cx + sd * (BW + 40), BB + 20); c.line_to(cx + sd * (BW + 40), BT - 12); c.close_path()
            c.set_source_rgb(*bc); c.fill_preserve(); stroke(c, 8)
            c.new_path(); c.move_to(cx + sd * 75, BT - 12); c.line_to(cx + sd * 40, BT + 250); c.line_to(cx + sd * 140, BT + 110); c.close_path()
            c.set_source_rgb(*shade(bc, 0.93)); c.fill_preserve(); stroke(c, 7)
        pocket(cx - 190, BT + 270, 100, 110, shade(bc, 0.95), flap=False)
        for k, col in enumerate(('#3b6fd8', '#d83b3b', '#222222')):
            c.new_path(); c.rectangle(cx - 178 + k * 28, BT + 225, 14, 70); c.set_source_rgb(*rgb(col)); c.fill_preserve(); stroke(c, 3)
        c.new_path(); c.rectangle(cx + 95, BT + 280, 90, 120); c.set_source_rgb(*rgb('#dfe8f5')); c.fill_preserve(); stroke(c, 6)   # ID badge
        c.new_path(); c.arc(cx + 140, BT + 320, 20, 0, 2 * math.pi); c.set_source_rgb(*rgb('#9aa6b8')); c.fill()
        c.new_path(); c.rectangle(cx + 110, BT + 355, 60, 10); c.set_source_rgb(*OUT); c.fill()
        for k in range(3): button(cx + 32, BT + 330 + k * 110, 11, (0.9, 0.9, 0.92))
    elif outfit == 'vest':
        shirt_tie('#c8312c', bow=True)
        for sd in (-1, 1):
            c.new_path(); c.move_to(cx + sd * 70, BT - 12); c.line_to(cx + sd * 18, BT + 230); c.line_to(cx + sd * 10, BB + 20)
            c.line_to(cx + sd * (BW + 40), BB + 20); c.line_to(cx + sd * (BW + 40), BT - 12); c.close_path()
            c.set_source_rgb(*bc); c.fill_preserve(); stroke(c, 8)
            stitch([(cx + sd * 40, BT + 240), (cx + sd * 30, BB - 25)])
        for k in range(4): button(cx + 34, BT + 260 + k * 85, 12)
        c.new_path(); c.move_to(cx + 30, BT + 430)
        for k in range(1, 14):
            ang = k / 13 * math.pi
            c.line_to(cx + 30 - 150 * k / 13, BT + 430 + 70 * math.sin(ang))
        c.set_source_rgb(*rgb('#e0bd4a')); c.set_line_width(9); c.set_dash([10, 6]); c.stroke(); c.set_dash([])
        c.new_path(); c.arc(cx - 125, BT + 450, 20, 0, 2 * math.pi); c.set_source_rgb(*rgb('#e0bd4a')); c.fill_preserve(); stroke(c, 5)
        pocket(cx - 175, BT + 380, 80, 70, shade(bc, 0.9), flap=False)
    elif outfit == 'safety':
        c.new_path(); c.rectangle(0, BT - 20, W, BB); c.set_source_rgb(*rgb('#3a4a6a')); c.fill()
        c.new_path(); c.move_to(cx - 90, BT - 20); c.line_to(cx - 50, BT + 300); c.line_to(cx - 40, BB + 30); c.line_to(cx - BW - 40, BB + 30); c.line_to(cx - BW - 40, BT - 20); c.close_path()
        c.move_to(cx + 90, BT - 20); c.line_to(cx + 50, BT + 300); c.line_to(cx + 40, BB + 30); c.line_to(cx + BW + 40, BB + 30); c.line_to(cx + BW + 40, BT - 20); c.close_path()
        c.set_source_rgb(*bc); c.fill_preserve(); stroke(c, 8)
        for yy in (BT + 330, BT + 470):
            c.new_path(); c.rectangle(0, yy, W, 34); c.set_source_rgb(*rgb('#e8e8e2')); c.fill()
            c.new_path(); c.rectangle(0, yy + 12, W, 10); c.set_source_rgb(*rgb('#b8bcc4')); c.fill()
        for sd in (-1, 1):
            c.new_path(); c.move_to(cx + sd * 150, BT - 20); c.line_to(cx + sd * 120, BB); c.set_source_rgb(*rgb('#2b2b2f')); c.set_line_width(30); c.stroke()
            c.new_path(); c.rectangle(cx + sd * 132 - 22, BT + 230, 44, 40); c.set_source_rgb(0.8, 0.8, 0.82); c.fill_preserve(); stroke(c, 5)
        stitch([(cx - 62, BT + 40), (cx - 40, BB - 30)]); stitch([(cx + 62, BT + 40), (cx + 40, BB - 30)])
    elif outfit == 'hoodie':
        c.new_path(); c.arc(cx, BT + 10, 150, 0, math.pi); c.set_source_rgb(*shade(bc, 0.8)); c.fill_preserve(); stroke(c, 8)   # hood behind the neck
        c.new_path(); c.move_to(cx - 40, BT + 60); c.line_to(cx - 48, BT + 260); c.move_to(cx + 40, BT + 60); c.line_to(cx + 48, BT + 260); stroke(c, 7)
        for sd in (-1, 1): c.new_path(); c.arc(cx + sd * 48, BT + 270, 12, 0, 2 * math.pi); fill_stroke(c, (0.95, 0.95, 0.95), 5)
        c.new_path(); c.move_to(cx - 150, BT + 420); c.line_to(cx + 150, BT + 420); c.line_to(cx + 120, BT + 560); c.line_to(cx - 120, BT + 560); c.close_path()
        c.set_source_rgb(*shade(bc, 0.9)); c.fill_preserve(); stroke(c, 7)
        stitch([(cx - 135, BT + 432), (cx + 135, BT + 432)])
        c.new_path(); c.rectangle(0, BB - 40, W, 80); c.set_source_rgb(*shade(bc, 0.85)); c.fill()
        for k in range(-8, 9): c.new_path(); c.move_to(cx + k * 30, BB - 40); c.line_to(cx + k * 30, BB + 40); c.set_source_rgba(0, 0, 0, 0.18); c.set_line_width(4); c.stroke()
    elif outfit == 'mayor':
        shirt_tie('#2f5fa8')
        for sd in (-1, 1):
            c.new_path(); c.move_to(cx + sd * 75, BT - 12); c.line_to(cx + sd * 42, BT + 235); c.line_to(cx + sd * 30, BB + 20)
            c.line_to(cx + sd * (BW + 40), BB + 20); c.line_to(cx + sd * (BW + 40), BT - 12); c.close_path(); c.set_source_rgb(*bc); c.fill_preserve(); stroke(c, 8)
        c.new_path(); c.move_to(cx - BW - 20, BT + 40); c.line_to(cx - BW + 60, BT - 10); c.line_to(cx + BW + 20, BB - 120); c.line_to(cx + BW - 60, BB - 60); c.close_path()
        c.set_source_rgb(*rgb('#c8312c')); c.fill_preserve(); stroke(c, 7)
        c.new_path(); c.arc(cx + 40, BT + 330, 40, 0, 2 * math.pi); c.set_source_rgb(*rgb('#e8c64a')); c.fill_preserve(); stroke(c, 6)
        for k in range(3): button(cx + 0, BT + 450 + k * 90, 12)
    elif outfit == 'dress':
        c.new_path(); c.move_to(cx - 80, BT - 12); c.line_to(cx + 40, BT + 260); c.line_to(cx + BW + 40, BT + 260); c.line_to(cx + BW + 40, BT - 12); c.close_path()
        c.set_source_rgb(*shade(bc, 0.9)); c.fill_preserve(); stroke(c, 7)
        c.new_path(); c.move_to(cx - 80, BT - 12); c.line_to(cx - 40, BT + 40); c.line_to(cx + 30, BT - 12); c.close_path(); c.set_source_rgb(0.97, 0.95, 0.9); c.fill_preserve(); stroke(c, 6)
        c.new_path(); c.rectangle(0, BT + 300, W, 110); c.set_source_rgb(*rgb('#e8c64a')); c.fill_preserve(); stroke(c, 7)
        c.new_path(); c.rectangle(0, BT + 340, W, 22); c.set_source_rgb(*rgb('#c8312c')); c.fill()
        for (dx, dy) in ((-120, 500), (60, 560), (150, 470), (-40, 640), (120, 690), (-150, 700), (20, 160), (-130, 200)):
            for k in range(5):
                a_ = k / 5 * 2 * math.pi; c.new_path(); c.arc(cx + dx + math.cos(a_) * 16, BT + dy + math.sin(a_) * 16, 11, 0, 2 * math.pi)
                c.set_source_rgba(1, 0.85, 0.9, 0.9); c.fill()
            c.new_path(); c.arc(cx + dx, BT + dy, 7, 0, 2 * math.pi); c.set_source_rgb(*rgb('#e8c64a')); c.fill()
    elif outfit == 'conductor':
        c.new_path(); c.rectangle(0, BT - 20, W, BB); c.set_source_rgb(*rgb('#f2ead8')); c.fill()
        for sd in (-1, 1):
            c.new_path(); c.move_to(cx + sd * 60, BT - 12); c.line_to(cx + sd * 15, BT + 200); c.line_to(cx + sd * 10, BB + 20)
            c.line_to(cx + sd * (BW + 40), BB + 20); c.line_to(cx + sd * (BW + 40), BT - 12); c.close_path()
            c.set_source_rgb(*bc); c.fill_preserve(); stroke(c, 8)
            c.new_path(); c.move_to(cx + sd * 120, BT - 20); c.line_to(cx + sd * 95, BB); c.set_source_rgb(*rgb('#2b2b2f')); c.set_line_width(16); c.stroke()
            pocket(cx + sd * 130 - (0 if sd > 0 else 80), BT + 280, 80, 80, shade(bc, 0.9))
        for k in range(4): button(cx + 28, BT + 250 + k * 85, 11)
        c.new_path(); c.move_to(cx - 85, BT + 40); c.line_to(cx + 85, BT + 40); c.line_to(cx, BT + 170); c.close_path()   # bandana
        c.set_source_rgb(*rgb('#c8312c')); c.fill_preserve(); stroke(c, 6)
        for (dx, dy) in ((-40, 60), (0, 70), (40, 60), (-15, 100), (18, 105), (0, 130)):
            c.new_path(); c.arc(cx + dx, BT + dy, 5, 0, 2 * math.pi); c.set_source_rgb(1, 1, 1); c.fill()
    # cel shadow on the far side + soft light rim on the near side
    c.new_path(); c.move_to(cx + BW * 0.45, BT - 30); c.curve_to(cx + BW * 0.75, BT + 300, cx + BW * 0.7, BB - 200, cx + BW * 0.4, BB + 40)
    c.line_to(cx + BW + 60, BB + 40); c.line_to(cx + BW + 60, BT - 30); c.close_path(); c.set_source_rgba(0, 0, 0.05, 0.16); c.fill()
    c.new_path(); c.move_to(cx - BW + 25, BT + 160); c.curve_to(cx - BW + 5, BT + 320, cx - BW + 10, BB - 250, cx - BW + 40, BB - 120)
    c.set_source_rgba(1, 1, 1, 0.3); c.set_line_width(14); c.stroke()
    # lower shadow band
    c.new_path(); c.rectangle(0, BB - 90, W, 200); c.set_source_rgba(0, 0, 0, 0.12); c.fill()
    c.restore()
    body_path(c, cx, BT, BB, BW); stroke(c)
    for side, pose in ((-1, arm_l), (1, arm_r)):
        if pose != 'rest': arm(side, pose)
    # ------------------------------------------------ head
    fx = facing * 22 + look * 18          # face offset toward where they look
    if hair == 'long' and not hat:
        c.new_path(); c.move_to(cx - HR - 20, HY - 40); c.curve_to(cx - HR - 40, HY + 160, cx - HR, HY + 260, cx - HR + 40, HY + 300)
        c.line_to(cx + HR - 40, HY + 300); c.curve_to(cx + HR, HY + 260, cx + HR + 40, HY + 160, cx + HR + 20, HY - 40); c.close_path()
        fill_stroke(c, rgb(hair_col))
    if hair == 'curly' and not hat:
        for k in range(11):
            a_ = math.pi * (0.95 + 1.1 * k / 10); c.new_path(); c.arc(cx + math.cos(a_) * (HR + 5), HY + math.sin(a_) * (HR + 5) - 10, 62, 0, 2 * math.pi)
            fill_stroke(c, rgb(hair_col), 12)
    if hair == 'bun' and not hat:
        c.new_path(); c.arc(cx + 10, HY - HR - 40, 70, 0, 2 * math.pi); fill_stroke(c, rgb(hair_col))
    if hair in ('brown', 'bun', 'long') and not hat:
        c.new_path(); c.arc(cx + 8, HY - 6, HR + 14, math.pi * 0.95, math.pi * 2.05); c.close_path()
        c.set_source_rgb(*rgb(hair_col)); c.fill_preserve(); stroke(c)
    c.new_path(); c.arc(cx, HY, HR, 0, 2 * math.pi)
    g = cairo.RadialGradient(cx + 60, HY - 70, HR * 0.2, cx, HY, HR * 1.05)
    hcol = rgb(head_col) if head_col else (1, 1, 1)
    g.add_color_stop_rgb(0, *hcol); g.add_color_stop_rgb(0.72, *shade(hcol, 0.99)); g.add_color_stop_rgb(1, *shade(hcol, 0.86))
    c.set_source(g); c.fill_preserve(); stroke(c, 17)
    if hair in ('brown', 'bun', 'long'):
        c.save(); c.new_path(); c.arc(cx, HY, HR - 8, 0, 2 * math.pi); c.clip()
        c.new_path(); c.move_to(cx - HR, HY - 40)
        c.curve_to(cx - HR, HY - HR * 1.3, cx + HR, HY - HR * 1.35, cx + HR, HY - 10)
        c.curve_to(cx + HR * 0.6, HY - HR * 0.55, cx + 10, HY - HR * 0.62, cx - HR * 0.35, HY - HR * 0.5)
        c.curve_to(cx - HR * 0.6, HY - HR * 0.45, cx - HR * 0.85, HY - HR * 0.2, cx - HR, HY - 40); c.close_path()
        c.set_source_rgb(*rgb(hair_col)); c.fill_preserve(); stroke(c, 10)
        c.new_path(); c.move_to(cx - 40, HY - HR * 0.9); c.curve_to(cx + 30, HY - HR * 0.95, cx + 90, HY - HR * 0.8, cx + 120, HY - HR * 0.6)
        c.set_source_rgba(*shade(rgb(hair_col), 1.6), 1); c.set_line_width(18); c.stroke()
        c.restore()
    if hair == 'curly' and not hat:
        c.save(); c.new_path(); c.arc(cx, HY, HR - 6, 0, 2 * math.pi); c.clip()
        for k in range(7):
            a_ = math.pi * (1.05 + 0.9 * k / 6); c.new_path(); c.arc(cx + math.cos(a_) * HR * 0.85, HY + math.sin(a_) * HR * 0.85, 58, 0, 2 * math.pi)
            c.set_source_rgb(*rgb(hair_col)); c.fill()
        c.restore()
    # eyes
    ex = (cx + fx - 80, cx + fx + 80); ey = HY - 5
    for x in ex:
        if blink:
            c.new_path(); c.move_to(x - 28, ey); c.line_to(x + 28, ey); stroke(c, 12)
        elif eyes == 'dot':
            c.new_path(); c.save(); c.translate(x + look * 6, ey); c.scale(1, 1.35); c.arc(0, 0, 21, 0, 2 * math.pi); c.restore()
            c.set_source_rgb(*OUT); c.fill()
        elif eyes == 'round':
            c.new_path(); c.arc(x, ey, 50, 0, 2 * math.pi); fill_stroke(c, (1, 1, 1), 11)
            c.new_path(); c.arc(x + look * 14, ey + 4, 19, 0, 2 * math.pi); c.set_source_rgb(*OUT); c.fill()
        elif eyes == 'happy':
            c.new_path(); c.arc(x, ey + 12, 26, math.pi * 1.1, math.pi * 1.9); stroke(c, 12)
        elif eyes == 'smug':
            c.new_path(); c.save(); c.translate(x, ey + 6); c.scale(1, 0.75); c.arc(0, 0, 22, math.pi, 2 * math.pi); c.restore()
            c.set_source_rgb(*OUT); c.fill()
            c.new_path(); c.move_to(x - 30, ey + 2); c.line_to(x + 30, ey - 2); stroke(c, 10)
    if glasses:
        for x in ex:
            c.new_path(); c.arc(x, ey, 58, 0, 2 * math.pi); stroke(c, 11)
        c.new_path(); c.move_to(ex[0] + 58, ey - 4); c.line_to(ex[1] - 58, ey - 4); stroke(c, 10)
    # brows
    for i, x in enumerate(ex):
        sd = -1 if i == 0 else 1
        if brows == 'angry':   c.new_path(); c.move_to(x - sd * 45, ey - 75); c.line_to(x + sd * 30, ey - 50)
        elif brows == 'up':    c.new_path(); c.move_to(x - 38, ey - 70); c.curve_to(x - 10, ey - 92, x + 10, ey - 92, x + 38, ey - 70)
        elif brows == 'worried': c.new_path(); c.move_to(x - sd * 40, ey - 55); c.line_to(x + sd * 34, ey - 80)
        else:                  c.new_path(); c.move_to(x - 36, ey - 70); c.line_to(x + 36, ey - 72)
        stroke(c, 15)
    if mustache:
        c.new_path(); c.move_to(cx + fx - 70, HY + 95); c.curve_to(cx + fx - 30, HY + 60, cx + fx + 30, HY + 60, cx + fx + 70, HY + 95)
        c.curve_to(cx + fx + 30, HY + 82, cx + fx - 30, HY + 82, cx + fx - 70, HY + 95); c.set_source_rgb(*OUT); c.fill()
    # mouth
    mx, my = cx + fx, HY + 120
    c.new_path()
    if mouth == 'line':
        c.move_to(mx - 30, my); c.line_to(mx + 30, my - 3); stroke(c, 11)
    elif mouth == 'smile':
        c.arc(mx, my - 40, 50, 0.22 * math.pi, 0.78 * math.pi); stroke(c, 11)
    elif mouth == 'smirk':
        c.move_to(mx - 40, my - 5); c.curve_to(mx - 10, my + 18, mx + 25, my + 10, mx + 45, my - 18); stroke(c, 11)
    elif mouth == 'grit':
        c.rectangle(mx - 55, my - 28, 110, 56); fill_stroke(c, (1, 1, 1), 10)
        c.new_path(); c.move_to(mx - 55, my); c.line_to(mx + 55, my)
        for k in (-27, 0, 27): c.move_to(mx + k, my - 28); c.line_to(mx + k, my + 28)
        stroke(c, 6)
    elif mouth == 'grin':
        c.move_to(mx - 70, my - 22); c.curve_to(mx - 40, my + 40, mx + 40, my + 40, mx + 70, my - 22); c.close_path()
        fill_stroke(c, (1, 1, 1), 10)
        c.new_path(); c.move_to(mx - 60, my - 4); c.curve_to(mx - 20, my + 8, mx + 20, my + 8, mx + 60, my - 4); stroke(c, 5)
    elif mouth == 'laugh':
        c.move_to(mx - 75, my - 30); c.curve_to(mx - 60, my + 70, mx + 60, my + 70, mx + 75, my - 30); c.close_path()
        c.set_source_rgb(*rgb('#3a1214')); c.fill_preserve(); stroke(c, 10)
        c.new_path(); c.rectangle(mx - 60, my - 30, 120, 22); c.set_source_rgb(1, 1, 1); c.fill()
        c.new_path(); c.save(); c.translate(mx, my + 38); c.scale(1.4, 0.7); c.arc(0, 0, 26, math.pi, 2 * math.pi); c.restore(); c.set_source_rgb(*rgb('#d9545a')); c.fill()
    elif mouth in ('open', 'open2', 'o'):
        hgt = {'open': 46, 'open2': 30, 'o': 38}[mouth]; wdt = {'open': 48, 'open2': 52, 'o': 30}[mouth]
        c.save(); c.translate(mx, my); c.scale(wdt / 40, hgt / 40); c.arc(0, 0, 40, 0, 2 * math.pi); c.restore()
        c.set_source_rgb(*rgb('#3a1214')); c.fill_preserve(); stroke(c, 10)
        c.new_path(); c.save(); c.translate(mx, my + hgt * 0.45); c.scale(wdt / 60, hgt / 110); c.arc(0, 0, 40, math.pi, 2 * math.pi); c.restore()
        c.set_source_rgb(*rgb('#d9545a')); c.fill()
    # hats
    hc = rgb(hatcol)
    if hat_fly:
        c.save(); c.translate(cx + hat_fly[0], HY - HR + hat_fly[1]); c.rotate(hat_fly[2]); c.translate(-cx, -(HY - HR))
    if hat == 'fedora':
        c.new_path(); c.save(); c.translate(cx, HY - HR * 0.62); c.scale(1, 0.24); c.arc(0, 0, HR * 1.4, 0, 2 * math.pi); c.restore()
        fill_stroke(c, shade(hc, 0.9))
        c.new_path(); c.move_to(cx - HR * 0.8, HY - HR * 0.66); c.curve_to(cx - HR * 0.85, HY - HR * 1.6, cx + HR * 0.85, HY - HR * 1.6, cx + HR * 0.8, HY - HR * 0.66)
        c.close_path(); fill_stroke(c, hc)
        c.new_path(); c.rectangle(cx - HR * 0.8, HY - HR * 0.85, HR * 1.6, 36); c.set_source_rgb(*rgb('#2a1c14')); c.fill()
        c.new_path(); c.move_to(cx - HR * 0.3, HY - HR * 1.32); c.curve_to(cx, HY - HR * 1.2, cx + HR * 0.2, HY - HR * 1.3, cx + HR * 0.35, HY - HR * 1.3)
        c.set_source_rgba(1, 1, 1, 0.25); c.set_line_width(14); c.stroke()
    elif hat == 'cap':
        c.new_path(); c.arc(cx, HY - 8, HR + 6, math.pi * 1.02, math.pi * 1.98); c.close_path(); fill_stroke(c, hc)
        c.new_path(); c.move_to(cx - HR * 0.95, HY - 60); c.curve_to(cx - HR * 0.4, HY - 30, cx + HR * 0.4, HY - 30, cx + HR * 0.95, HY - 60)
        stroke(c, 10)
        c.new_path(); c.arc(cx, HY - HR - 4, 18, 0, 2 * math.pi); fill_stroke(c, hc, 8)
        for k in (-1, 0, 1):
            c.new_path(); c.move_to(cx + k * 70, HY - HR + 10); c.curve_to(cx + k * 85, HY - 120, cx + k * 95, HY - 90, cx + k * 100, HY - 70)
            c.set_source_rgba(*shade(hc, 0.7), 1); c.set_line_width(6); c.stroke()
    elif hat == 'hardhat':
        c.new_path(); c.arc(cx, HY - 20, HR + 14, math.pi, 2 * math.pi); c.close_path(); fill_stroke(c, rgb('#f2b632'))
        c.new_path(); c.move_to(cx - HR - 50, HY - 22); c.line_to(cx + HR + 50, HY - 22); stroke(c, 30)
        c.new_path(); c.move_to(cx - HR - 50, HY - 22); c.line_to(cx + HR + 50, HY - 22)
        c.set_source_rgb(*rgb('#e0a21f')); c.set_line_width(16); c.stroke()
        c.new_path(); c.move_to(cx, HY - HR - 12); c.line_to(cx, HY - 40); c.set_source_rgba(1, 1, 1, 0.35); c.set_line_width(24); c.stroke()
    if hat_fly: c.restore()
    if prop:
        sx_, sy_ = cx + (BW - 40), BT + 170
        hx_, hy_ = {'raise': (sx_ + 170, sy_ - 330), 'point': (sx_ + 330, sy_ - 120), 'rest': (sx_ + 50, sy_ + 420)}.get(arm_r, (sx_ + 170, sy_ - 330))
        draw_prop(c, prop, hx_, hy_)
    if bandage:   # white head wrap + a plaster on the cheek
        c.save(); c.new_path(); c.arc(cx, HY, HR + 2, 0, 2 * math.pi); c.clip()
        c.new_path(); c.move_to(cx - HR - 10, HY - 120); c.curve_to(cx - 60, HY - 150, cx + 60, HY - 150, cx + HR + 10, HY - 105)
        c.line_to(cx + HR + 10, HY - 60); c.curve_to(cx + 60, HY - 100, cx - 60, HY - 105, cx - HR - 10, HY - 75); c.close_path()
        c.set_source_rgb(0.98, 0.97, 0.94); c.fill_preserve(); stroke(c, 8)
        for k in range(4):
            c.new_path(); c.move_to(cx - 150 + k * 90, HY - 135); c.line_to(cx - 120 + k * 90, HY - 88); c.set_source_rgba(0, 0, 0, 0.25); c.set_line_width(4); c.stroke()
        c.restore()
        c.save(); c.translate(cx + fx - 135, HY + 70); c.rotate(-0.5)
        c.new_path(); c.rectangle(-36, -14, 72, 28); c.set_source_rgb(*rgb('#f2dcc0')); c.fill_preserve(); stroke(c, 6)
        c.new_path(); c.move_to(-12, -14); c.line_to(-12, 14); c.move_to(12, -14); c.line_to(12, 14); c.set_source_rgba(0, 0, 0, 0.3); c.set_line_width(4); c.stroke()
        c.restore()
    if wrinkles:
        for sd in (-1, 1):
            c.new_path(); c.move_to(cx + fx + sd * 125, HY + 10); c.line_to(cx + fx + sd * 150, HY + 30); c.set_source_rgba(*OUT, 0.6); c.set_line_width(6); c.stroke()
        c.new_path(); c.move_to(cx + fx - 70, HY - 110); c.line_to(cx + fx + 70, HY - 110); c.set_source_rgba(*OUT, 0.4); c.set_line_width(6); c.stroke()
    if baby:   # swaddled baby held against the chest
        bxx, byy = cx - 20, BT + 230
        c.new_path(); c.save(); c.translate(bxx, byy + 60); c.scale(1.5, 1); c.arc(0, 0, 85, 0, 2 * math.pi); c.restore(); fill_stroke(c, rgb('#9fc6e8'))
        for k in range(3):
            c.new_path(); c.move_to(bxx - 110 + k * 70, byy + 10); c.curve_to(bxx - 80 + k * 70, byy + 60, bxx - 70 + k * 70, byy + 100, bxx - 90 + k * 70, byy + 140)
            c.set_source_rgba(1, 1, 1, 0.6); c.set_line_width(7); c.stroke()
        c.new_path(); c.arc(bxx + 90, byy + 10, 62, 0, 2 * math.pi); fill_stroke(c, (1, 1, 1))
        for dx in (75, 108):
            c.new_path(); c.arc(bxx + dx, byy + 8, 7, math.pi * 0.1, math.pi * 0.9); stroke(c, 6)
        c.new_path(); c.arc(bxx + 92, byy + 28, 10, 0.2 * math.pi, 0.8 * math.pi); stroke(c, 5)
    if sweat:   # light-blue outlined teardrop at the temple
        x0, y0 = cx + fx + HR * 0.78, HY - HR * 0.45
        c.new_path(); c.move_to(x0, y0 - 55); c.curve_to(x0 + 30, y0 - 5, x0 + 32, y0 + 30, x0, y0 + 32)
        c.curve_to(x0 - 32, y0 + 30, x0 - 30, y0 - 5, x0, y0 - 55); c.close_path()
        c.set_source_rgb(*rgb('#8fd3ff')); c.fill_preserve(); stroke(c, 8)
        c.new_path(); c.arc(x0 - 8, y0 + 8, 7, 0, 2 * math.pi); c.set_source_rgb(1, 1, 1); c.fill()
    if shake:   # drawn shake lines beside the head
        for sd in (-1, 1):
            for k in range(3):
                x = cx + sd * (HR + 40 + k * 28); c.new_path(); c.move_to(x, HY - 70 + k * 20); c.line_to(x + sd * 10, HY + 50 - k * 20)
                stroke(c, 9)
    s.write_to_png(path)

if __name__ == '__main__':
    draw('/tmp/c_a.png', body='#e8a02a', outfit='coat', coat2='#c26a17', hat='fedora', eyes='dot', brows='up', mouth='open', look=0.6)
    draw('/tmp/c_b.png', body='#2f9e93', outfit='overalls', hat='cap', hatcol='#d23a2c', eyes='round', brows='flat', mouth='line',
         arm_r='point', look=-0.5, facing=-1)
    draw('/tmp/c_c.png', body='#f2f2f2', outfit='labcoat', hair='brown', glasses=True, eyes='dot', mustache=True, mouth='smirk')
    draw('/tmp/c_d.png', body='#d9b12f', outfit='vest', hat='hardhat', eyes='dot', brows='angry', mouth='grit')


def draw_prop(c, kind, x, y):
    """hand-held props drawn in the same ink style."""
    c.save(); c.translate(x, y)
    if kind == 'paperclip':
        c.rotate(-0.5); c.new_path()
        c.move_to(-30, 120); c.line_to(-30, -90); c.curve_to(-30, -150, 50, -150, 50, -90); c.line_to(50, 140)
        c.curve_to(50, 190, -60, 190, -60, 140); c.line_to(-60, -60)
        c.set_source_rgb(*OUT); c.set_line_width(34); c.stroke_preserve(); c.set_source_rgb(*rgb('#e0302a')); c.set_line_width(20); c.stroke()
    elif kind == 'fishpen':
        c.rotate(-0.4); c.new_path(); c.save(); c.scale(1.6, 0.7); c.arc(0, -60, 60, 0, 2 * math.pi); c.restore(); fill_stroke(c, rgb('#3aa8d6'), 9)
        c.new_path(); c.move_to(-95, -60); c.line_to(-150, -100); c.line_to(-150, -20); c.close_path(); fill_stroke(c, rgb('#2f8fc4'), 8)
        c.new_path(); c.arc(50, -70, 10, 0, 2 * math.pi); c.set_source_rgb(*OUT); c.fill()
        c.new_path(); c.move_to(100, -60); c.line_to(180, -60); stroke(c, 12)
    elif kind == 'doorknob':
        c.new_path(); c.arc(0, -40, 70, 0, 2 * math.pi); fill_stroke(c, rgb('#c9a04a'), 9)
        for dx in (-22, 22): c.new_path(); c.arc(dx, -55, 9, 0, 2 * math.pi); c.set_source_rgb(*OUT); c.fill()
        c.new_path(); c.arc(0, -35, 25, 0.15 * math.pi, 0.85 * math.pi); stroke(c, 7)
        c.new_path(); c.rectangle(-20, 25, 40, 60); fill_stroke(c, rgb('#a8803a'), 8)
    elif kind == 'keys':
        c.rotate(0.3); c.new_path(); c.arc(0, -40, 40, 0, 2 * math.pi); c.set_source_rgb(*OUT); c.set_line_width(12); c.stroke()
        for k, col in enumerate(('#e8c64a', '#c9c9c9')):
            c.save(); c.rotate(0.5 - k); c.new_path(); c.rectangle(-14, -120, 28, 90); fill_stroke(c, rgb(col), 7)
            c.new_path(); c.arc(0, -140, 34, 0, 2 * math.pi); fill_stroke(c, rgb(col), 7); c.restore()
    elif kind == 'snowglobe':
        c.new_path(); c.rectangle(-80, 0, 160, 60); fill_stroke(c, rgb('#6b4423'), 8)
        c.new_path(); c.arc(0, -70, 90, 0, 2 * math.pi); c.set_source_rgba(0.8, 0.92, 1, 0.9); c.fill_preserve(); stroke(c, 8)
        c.new_path(); c.arc(-30, -110, 18, 0, 2 * math.pi); c.set_source_rgba(1, 1, 1, 0.8); c.fill()
        for k in range(8): c.new_path(); c.arc(-60 + k * 17, -60 + (k % 3) * 25, 5, 0, 2 * math.pi); c.set_source_rgb(1, 1, 1); c.fill()
    elif kind == 'laptop':
        c.new_path(); c.rectangle(-140, -200, 280, 180); fill_stroke(c, rgb('#3a3f4a'), 9)
        c.new_path(); c.rectangle(-120, -182, 240, 144); c.set_source_rgb(*rgb('#cfe6ff')); c.fill()
    elif kind == 'toy':
        c.new_path(); c.rectangle(-55, -110, 110, 110); fill_stroke(c, rgb('#e8b23a'), 9)
        c.new_path(); c.move_to(-55, -110); c.line_to(0, -160); c.line_to(55, -110); stroke(c, 8)
    c.restore()

def stitch(pts, col=None):
    dashed_ = globals()['dashed']
    return None
