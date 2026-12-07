"""Burst effects drawn over the render (reference style: soft translucent volumes + flat hard-edged accents),
then the grade and the caption. python3 fx_post.py raw.png pts.json out.png caption"""
import json, math, random, sys
import cairo, numpy as np
from PIL import Image, ImageFilter, ImageEnhance

raw, pts, out, cap = sys.argv[1:5]
W, H = 1080, 1920
P = {k: (v[0] * W, (1 - v[1]) * H) for k, v in json.load(open(pts)).items()}
INK = (0.1, 0.09, 0.12); r = random.Random(3)

def surf(im):
    a = np.array(im.convert('RGB'))
    buf = np.dstack([a[..., 2], a[..., 1], a[..., 0], np.full(a.shape[:2], 255, np.uint8)]).copy()
    return buf, cairo.ImageSurface.create_for_data(buf, cairo.FORMAT_ARGB32, W, H)

buf, s = surf(Image.open(raw)); c = cairo.Context(s)
bx, by = P['burst']
# flash: soft translucent glow, no outline
g = cairo.RadialGradient(bx, by, 0, bx, by, 260); g.add_color_stop_rgba(0, 1, 1, 0.92, 0.9)
g.add_color_stop_rgba(0.35, 1, 0.95, 0.7, 0.4); g.add_color_stop_rgba(1, 1, 0.9, 0.6, 0)
c.set_source(g); c.arc(bx, by, 260, 0, 2 * math.pi); c.fill()
# splash lobes (soft, no outline)
for k in range(7):
    ang = -math.pi / 2 + (k - 3) * 0.34; L = r.uniform(130, 210)
    ex, ey = bx + math.cos(ang) * L, by + math.sin(ang) * L
    c.new_path(); c.move_to(bx - 14, by)
    c.curve_to(bx + math.cos(ang - 0.25) * L * 0.6, by + math.sin(ang - 0.25) * L * 0.6, ex, ey, ex, ey)
    c.curve_to(ex, ey, bx + math.cos(ang + 0.25) * L * 0.6, by + math.sin(ang + 0.25) * L * 0.6, bx + 14, by); c.close_path()
    c.set_source_rgba(0.93, 0.97, 1, 0.7); c.fill()
# droplets: flat drawn accents, kept below the counter board
for k in range(22):
    ang = r.uniform(-math.pi * 0.95, -math.pi * 0.05); d = r.uniform(110, 260); rr = r.uniform(5, 12)
    x, y = bx + math.cos(ang) * d, by + math.sin(ang) * d
    if y < P['gauge'][1] + 110: continue
    c.new_path(); c.arc(x, y, rr, 0, 2 * math.pi); c.set_source_rgb(0.85, 0.94, 1); c.fill_preserve()
    c.set_source_rgb(*INK); c.set_line_width(3); c.stroke()
# thin crack lines at the impact point
for k in range(7):
    ang = k / 7 * 2 * math.pi + r.uniform(-0.25, 0.25); x, y = bx, by
    c.new_path(); c.move_to(x, y)
    for q in range(3):
        x += math.cos(ang + r.uniform(-0.5, 0.5)) * r.uniform(18, 32); y += math.sin(ang + r.uniform(-0.5, 0.5)) * r.uniform(18, 32); c.line_to(x, y)
    c.set_source_rgb(*INK); c.set_line_width(3.2); c.stroke()
# metal shards
for k in range(7):
    ang = r.uniform(-math.pi, 0); d = r.uniform(140, 260); x, y = bx + math.cos(ang) * d, by + math.sin(ang) * d
    if y < P['gauge'][1] + 110: continue
    c.save(); c.translate(x, y); c.rotate(r.uniform(0, 6.28))
    c.new_path(); c.move_to(-12, -7); c.line_to(14, -3); c.line_to(5, 10); c.close_path()
    c.set_source_rgb(0.85, 0.86, 0.9); c.fill_preserve(); c.set_source_rgb(*INK); c.set_line_width(3); c.stroke(); c.restore()
# four-point star glints on shiny things
def glint(x, y, sz):
    c.save(); c.translate(x, y)
    gg = cairo.RadialGradient(0, 0, 0, 0, 0, sz * 1.3); gg.add_color_stop_rgba(0, 1, 1, 1, 0.8); gg.add_color_stop_rgba(1, 1, 1, 1, 0)
    c.set_source(gg); c.arc(0, 0, sz * 1.3, 0, 6.3); c.fill()
    k = 0.12; c.new_path(); c.move_to(0, -sz)
    for (ax, ay), (ex, ey) in (((1, -1), (1, 0)), ((1, 1), (0, 1)), ((-1, 1), (-1, 0)), ((-1, -1), (0, -1))):
        c.curve_to(sz * k * ax, sz * k * ay, sz * k * ax, sz * k * ay, sz * ex, sz * ey)
    c.set_source_rgb(1, 1, 1); c.fill(); c.restore()
gx, gy = P['gauge']; glint(gx - 30, gy - 35, 32)
glint(P['pipeL'][0] + 40, P['pipeL'][1] - 10, 22); glint(P['pipeR'][0] - 40, P['pipeR'][1] - 10, 22)
s.flush()
im = Image.fromarray(np.dstack([buf[..., 2], buf[..., 1], buf[..., 0]]))
# grade: punchy colour, deeper shadows, crisp (no added vignette or grain)
im = ImageEnhance.Color(im).enhance(1.25); im = ImageEnhance.Contrast(im).enhance(1.15)
a = np.clip((np.asarray(im).astype(np.float32) - 12) * 1.05, 0, 255)
im = Image.fromarray(a.astype(np.uint8)).filter(ImageFilter.UnsharpMask(radius=1.5, percent=45, threshold=3))
w, h = im.size; tilt = -2; z = 1 + abs(tilt) * 0.035
im = im.rotate(tilt, resample=Image.BICUBIC); cw, ch = int(w / z), int(h / z)
im = im.crop(((w - cw) // 2, (h - ch) // 2, (w + cw) // 2, (h + ch) // 2)).resize((w, h), Image.LANCZOS)
buf, s = surf(im); c = cairo.Context(s)
c.select_font_face('Liberation Sans', cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD); c.set_font_size(70)
e = c.text_extents(cap); x = W / 2 - e.x_advance / 2; y = 1360
c.move_to(x + 3, y + 5); c.text_path(cap); c.set_source_rgba(0, 0, 0, 0.45); c.fill()
c.move_to(x, y); c.text_path(cap); c.set_source_rgb(0.08, 0.08, 0.1); c.set_line_width(9); c.set_line_join(cairo.LINE_JOIN_ROUND); c.stroke_preserve()
c.set_source_rgb(1, 1, 1); c.fill(); s.flush()
Image.fromarray(np.dstack([buf[..., 2], buf[..., 1], buf[..., 0]])).save(out)
