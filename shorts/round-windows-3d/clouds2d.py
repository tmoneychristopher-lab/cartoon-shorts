"""Flat painted cartoon clouds (reference look): white tops, soft blue-grey undersides, no outline."""
import cairo, math, random
def draw(path, seed=0, w=1400, h=700):
    r = random.Random(seed)
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, w, h); c = cairo.Context(s)
    blobs = []
    n = r.randint(5, 8)
    for k in range(n):
        x = w * (0.18 + 0.64 * k / (n - 1)) + r.uniform(-40, 40)
        rad = r.uniform(120, 210) * (1.25 if 0 < k < n - 1 else 0.85)
        y = h * 0.62 - rad * 0.55 + r.uniform(-20, 20)
        blobs.append((x, y, rad))
    base = h * 0.7
    def shape():
        c.new_path()
        for x, y, rad in blobs: c.new_sub_path(); c.arc(x, y, rad, 0, 2 * math.pi)
        c.new_sub_path(); c.rectangle(blobs[0][0], base - 120, blobs[-1][0] - blobs[0][0], 120)
    # underside colour
    shape(); c.set_source_rgb(0.80, 0.86, 0.95); c.fill()
    # lit top: same blobs shifted up, clipped above the base
    c.save(); c.rectangle(0, 0, w, base - 40); c.clip()
    c.new_path()
    for x, y, rad in blobs: c.new_sub_path(); c.arc(x - 10, y - 22, rad * 0.97, 0, 2 * math.pi)
    g = cairo.LinearGradient(0, 0, 0, base); g.add_color_stop_rgb(0, 1, 1, 1); g.add_color_stop_rgb(1, 0.95, 0.97, 1)
    c.set_source(g); c.fill(); c.restore()
    # flat bottom edge
    c.set_operator(cairo.OPERATOR_CLEAR); c.rectangle(0, base, w, h - base); c.fill()
    s.write_to_png(path)
