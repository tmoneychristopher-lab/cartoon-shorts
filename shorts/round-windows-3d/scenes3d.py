"""scenes3d.py — the 3D scenes of 'Why Airplane Windows Are Round'.
python3 scenes3d.py still  <scene> <t> [out.png]
python3 scenes3d.py render <scene> <out_dir> [f0 f1]
"""
import sys, math, random
import bpy
from mathutils import Vector
from lib3d import *
from lib3d import _fcurves

R = lambda d: math.radians(d)
INK = '#151313'

T_1954, T_BREAK, T_SHAPE = wt('1954'), wt('breaking'), wt('shape')
T_COMET, T_LOVED, T_SQUARE = wt('comet', 8), wt('people'), wt('square')
T_JAN, T_ELBA, T_THREE, T_NAPLES = wt('january'), wt('elba'), wt('three', 21), wt('naples')
T_SANK, T_PUMP, T_OVER = wt('sank'), wt('pumped'), wt('over', 34)
T_BURST, T_SHARP, T_3000 = wt('burst'), wt('sharp', 43), wt('3', 39)
T_CURVE = wt('curve')
END = 66.3

SCENES = {}   # name -> (t0, t1, builder)
def scene(name, t0, t1):
    def deco(fn): SCENES[name] = (t0, t1, fn); return fn
    return deco

def pop(ob, t, base=1.0, dur=0.35):
    """scale-pop an object in at time t (hidden before)."""
    f = F(t)
    ob.scale = (0.001,) * 3; ob.keyframe_insert('scale', frame=f - 1)
    ob.scale = (base * 1.18,) * 3; ob.keyframe_insert('scale', frame=f + int(dur * FPS * 0.6))
    ob.scale = (base,) * 3; ob.keyframe_insert('scale', frame=f + int(dur * FPS))
    for fc in _fcurves(ob.animation_data.action):
        fc.keyframe_points[0].interpolation = 'CONSTANT'

def sign(text, loc, size=0.5, col='#ffd23f', rot=(R(90), 0, 0), w=None, parent=None, tcol=INK):
    root = empty(loc, parent); root.rotation_euler = rot
    w = w or (len(text) * size * 0.42 + size * 0.8)
    b = box((0, 0, -0.04), (w, size * 1.3, 0.06), mat(col, 0.5), parent=root, bevel=0.05)
    b.rotation_euler = (0, 0, 0)
    t = text3d(text, (0, -size * 0.05, 0.0), size, mat(tcol, 0.6), rot=(0, 0, 0), parent=root)
    return root

def red_ring(loc, r, t, rot=(R(90), 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=r * 0.09, location=loc, rotation=rot)
    ring = bpy.context.object; setmat(ring, mat('#e8342c', 0.4, emit=1.5, name='redring'))
    pop(ring, t)
    return ring

def ground_fields(z, seed=1, n=60, size=400):
    rnd = random.Random(seed)
    box((0, 0, z - 0.5), (size * 2, size * 2, 1), mat('#7fb36a', 0.9))
    cols = ['#6fa85a', '#93c26f', '#a9c97a', '#5e9a4e', '#c9b46a']
    for k in range(n):
        box((rnd.uniform(-size, size), rnd.uniform(-size, size), z + 0.05),
            (rnd.uniform(15, 50), rnd.uniform(15, 50), 0.1), mat(rnd.choice(cols), 0.9))

# ====================================================================== 1. sky
@scene('sky', 0.0, 8.38)
def b_sky():
    world_gradient('#2f7fd8', '#bfe3ff', '#9fd0f5', 1.0)
    sun((55, 10, -40), 3.2, angle=6)
    pl = airliner((0, 0, 0), 1.0)
    # flight: bank and bob a little
    for f in range(0, F(8.5), 6):
        t = f / FPS
        pl.location = (0, 0, 0.15 * math.sin(t * 1.3)); pl.rotation_euler = (0.03 * math.sin(t * 0.8), 0, 0)
        pl.keyframe_insert('location', frame=f); pl.keyframe_insert('rotation_euler', frame=f)
    # moving world: clouds + ground slide backwards
    mover = empty((0, 0, 0))
    rnd = random.Random(4)
    for k in range(26):
        cloud((rnd.uniform(-60, 80), rnd.uniform(-10, 60), rnd.uniform(-14, 6)), rnd.uniform(1.2, 3.0), seed=k, parent=mover)
    gr = empty((0, 0, 0), mover)
    ground_fields(-45, seed=2)
    mover.location = (0, 0, 0); mover.keyframe_insert('location', frame=0)
    mover.location = (-70, 0, 0); mover.keyframe_insert('location', frame=F(8.5))
    set_interp_all(mover, 'LINEAR')
    tag = sign('1954', (1.5, -0.8, 2.6), 0.9); pop(tag, T_1954)
    wx = -3.6 + 3 * 0.62
    red_ring((wx, -0.62, 0.17), 0.3, T_SHAPE + 0.1)
    camera([
        (0, 3.8, (-3.5, -16, 0.9), (-0.6, 0, 0.2), (-2.0, -14.5, 0.7), (-0.6, 0, 0.2), 28),
        (3.8, T_SHAPE, (3, -8.5, 1.2), (-0.5, 0, 0.3), (2.0, -7.5, 1.0), (-0.8, 0, 0.3), 32),
        (T_SHAPE, 8.38, (wx + 0.6, -3.2, 0.45), (wx, 0, 0.17), (wx + 0.4, -2.6, 0.35), (wx, 0, 0.17), 40)])

# ====================================================================== 2. airport
@scene('airport', 8.38, 16.95)
def b_airport():
    world_gradient('#3a8be0', '#d4ecff', '#d4ecff', 1.0)
    sun((52, 0, -30), 3.4, angle=5)
    box((0, 30, -0.05), (300, 200, 0.1), mat('#7fb36a', 0.9))
    box((0, -2, 0.0), (120, 26, 0.1), mat('#8a8c93', 0.8))
    for k in range(-12, 13):
        box((k * 4, -7.5, 0.06), (2, 0.4, 0.02), mat('#f2f2ee', 0.6))
    # terminal + tower in the back
    box((-6, 22, 3), (26, 6, 6), mat('#e9e2d2', 0.8), ol=0.08)
    for k in range(12): box((-17 + k * 2, 18.95, 3.5), (1.2, 0.1, 1.6), mat('#5c88b8', 0.2))
    cyl((14, 22, 6), 1.2, 12, mat('#e9e2d2', 0.8), ol=0.08)
    cyl((14, 22, 12.6), 2.2, 1.6, mat('#3d6b9c', 0.2), ol=0.08)
    rnd = random.Random(7)
    for k in range(8):
        cloud((rnd.uniform(-40, 40), rnd.uniform(60, 90), rnd.uniform(14, 26)), rnd.uniform(3, 5), seed=30 + k)
    pl = airliner((0.5, 2.0, 1.9), 1.0, faces=True)
    # boarding stairs
    prism([(4.2, 0), (5.6, 0), (4.6, 1.75), (4.0, 1.75)], 0.9, mat('#d8d8d8', 0.6), loc=(0, 1.25, 0), ol=0.03)
    p1 = person((-2.6, -4.4, 0.05), '#c0462c', hat='fedora', hatcol='#4a3b2c', face_rot=R(-12))
    p2 = person((-0.5, -4.7, 0.05), '#2f6b8c', hat='fedora', hatcol='#2b2b33', hair='long', haircol='#6b3d1e', face_rot=R(14))
    animate_person(p1, 8.3, 17, seed=0.3, arm_keys=[(8.3, 18), (T_LOVED - 0.1, 18), (T_LOVED + 0.2, 150)])
    animate_person(p2, 8.3, 17, seed=1.1)
    tag = sign('FIRST JET AIRLINER', (0.5, -2.0, 4.6), 0.55); pop(tag, T_COMET)
    wx = -3.6 + 5 * 0.62
    camera([
        (8.38, 12.9, (1.0, -11.0, 1.5), (0.0, 0, 2.6), (0.2, -10.2, 1.45), (0.0, 0, 2.6), 24),
        (12.9, T_SQUARE - 0.1, (-1.0, -10.0, 1.5), (-1.5, -4.5, 1.35), (-1.3, -9.4, 1.5), (-1.5, -4.5, 1.35), 32),
        (T_SQUARE - 0.1, 16.95, (wx + 0.5, -1.6, 2.15), (wx + 0.5, 2.0, 2.05), (wx + 0.2, -1.2, 2.12), (wx + 0.5, 2.0, 2.05), 40)])

# ====================================================================== 3. map
@scene('map', 16.95, 24.85)
def b_map():
    world_gradient('#e9d9b8', '#e9d9b8', '#e9d9b8', 0.6)
    sun((40, 10, -20), 3.0, angle=8)
    # table + sea
    box((0, 0, -0.3), (40, 40, 0.5), mat('#8a5a35', 0.7))
    box((0, 0, 0.0), (11, 16, 0.12), mat('#2f7fc4', 0.35), ol=0.05)
    # mainland coast (right) + Elba
    land = mat('#9fcf7a', 0.85)
    prism([(5.5, 8), (1.8, 8), (1.2, 5.0), (1.9, 2.5), (1.6, 0.0), (2.4, -2.4), (3.6, -4.4), (5.5, -5.5)], 0.35, land,
          loc=(0, 0, 0.1), plane='XY', ol=0.04)
    sphere((-2.0, 3.2, 0.12), 0.55, land, scale=(1.5, 0.8, 0.3), ol=0.03)
    for k in range(5):   # tiny hills on land
        cyl((3.6 + (k % 2) * 0.8, 5 - k * 2.2, 0.35), 0.35, 0.3, mat('#7fb36a', 0.9), ol=0.02)
    def pin(loc, t, label, sub):
        root = empty(loc)
        bpy.ops.mesh.primitive_cone_add(radius1=0.18, radius2=0.0, depth=0.6, location=(0, 0, 0.3), rotation=(R(180), 0, 0))
        cone = bpy.context.object; setmat(cone, mat('#e8342c', 0.4)); cone.parent = root; outline(cone, 0.02)
        sphere((0, 0, 0.7), 0.26, mat('#e8342c', 0.4), parent=root, ol=0.02)
        sphere((0, -0.2, 0.75), 0.09, mat('#ffffff', 0.4), parent=root)
        sg = sign(label, (0, 0, 1.45), 0.42, col='#ffffff', parent=root, w=2.2)
        text3d(sub, (0, -0.07, 0.95), 0.26, mat('#b3242b', 0.6), parent=root)
        f = F(t)
        root.location = (loc[0], loc[1], loc[2] + 4); root.keyframe_insert('location', frame=f - 1)
        root.location = loc; root.keyframe_insert('location', frame=f + 5)
        root.scale = (0.001,) * 3; root.keyframe_insert('scale', frame=f - 2)
        root.scale = (1,) * 3; root.keyframe_insert('scale', frame=f - 1)
        for fc in _fcurves(root.animation_data.action):
            for kp in fc.keyframe_points: kp.interpolation = 'BOUNCE' if fc.data_path == 'location' else 'CONSTANT'
    pin((-2.0, 3.2, 0.25), T_ELBA, 'ELBA', 'JAN 1954')
    pin((2.6, -2.6, 0.45), T_NAPLES, 'NAPLES', 'APR 1954')
    # calendar block standing on the table
    cal = empty((-4.2, -6.0, 0.05))
    box((0, 0, 1.0), (1.8, 0.4, 2.0), mat('#f8f5ee', 0.6), parent=cal, ol=0.03, bevel=0.03)
    box((0, -0.03, 1.8), (1.8, 0.4, 0.45), mat('#c8312c', 0.5), parent=cal)
    text3d('1954', (0, -0.23, 0.9), 0.55, mat(INK, 0.6), parent=cal)
    jan = text3d('JAN', (0, -0.26, 1.78), 0.32, mat('#ffffff', 0.5), parent=cal)
    apr = text3d('APR', (0, -0.26, 1.78), 0.32, mat('#ffffff', 0.5), parent=cal)
    ft = F(T_THREE + 0.4)
    for ob, show in ((jan, True), (apr, False)):
        ob.scale = (1, 1, 1) if show else (0.001,) * 3; ob.keyframe_insert('scale', frame=ft - 1)
        ob.scale = (0.001,) * 3 if show else (1, 1, 1); ob.keyframe_insert('scale', frame=ft)
        set_interp_all(ob, 'CONSTANT')
    camera([
        (16.95, T_THREE, (-1.0, -14.0, 11.0), (-1.0, 0.0, 0.0), (-1.5, -12.5, 9.8), (-1.5, 1.0, 0.0), 32),
        (T_THREE, 24.85, (2.0, -11.0, 8.0), (1.0, -1.5, 0.0), (2.6, -9.8, 7.0), (1.6, -1.8, 0.0), 32)])

# ====================================================================== 4. hangar
@scene('hangar', 24.85, 28.7)
def b_hangar():
    world_gradient('#3b4352', '#3b4352', '#3b4352', 0.4)
    box((0, 0, -0.05), (60, 60, 0.1), mat('#7a7672', 0.8))
    box((0, 14, 8), (60, 0.5, 16), mat('#5b6577', 0.8))
    for k in range(-6, 7): box((k * 4, 13.6, 8), (0.3, 0.4, 16), mat('#465062', 0.8))
    box((-14, 0, 8), (0.5, 40, 16), mat('#5b6577', 0.8)); box((14, 0, 8), (0.5, 40, 16), mat('#5b6577', 0.8))
    area((0, -2, 10), 900, 8, '#ffe8c4', rot=(0, 0, 0)); area((-4, -8, 4), 250, 6, '#cfe0ff', rot=(60, 0, -30))
    sun((60, 0, -20), 0.8)
    # wreckage pieces with square window holes
    for (x, y, rz, ry) in ((-3.2, 2.0, 20, -18), (3.4, 2.6, -25, 14), (0.8, 5.5, 5, -6)):
        root = empty((x, y, 1.0)); root.rotation_euler = (R(80), R(ry), R(rz))
        prism([(-1.6, -1.0), (1.4, -1.2), (1.7, 0.9), (0.4, 1.2), (-0.2, 0.7), (-1.5, 1.1)], 0.08, mat('#d6d8dc', 0.35),
              plane='XY', parent=root, ol=0.04)
        for k in range(2): box((-0.6 + k * 0.9, -0.1, 0.06), (0.45, 0.45, 0.04), mat('#2c323d', 0.4), parent=root)
    eng = person((0, -1.2, 0.05), '#f0f0ec', hat='hardhat', glasses=True, face_rot=R(-8))
    E3 = span(3)
    animate_person(eng, 24.8, 28.8, talk=[E3], seed=0.5,
                   arm_keys=[(24.8, 150), (wt('something', 26) - 0.1, 150), (wt('something', 26) + 0.15, 95)])
    camera([
        (24.85, 26.7, (0.5, -5.6, 1.7), (0, -1.2, 1.3), (0.35, -5.2, 1.7), (0, -1.2, 1.3), 32),
        (26.7, 28.7, (-0.9, -4.6, 1.75), (0, -1.2, 1.55), (-0.8, -4.3, 1.75), (0, -1.2, 1.55), 40)])

# ====================================================================== 5. tank
def flights_at(t):
    if t >= T_3000: return 3057
    k = min(1, max(0, (t - T_PUMP) / (T_3000 - T_PUMP))); k = k * k * (3 - 2 * k)
    return int(2900 * k ** 1.3)

WX3 = -3.6 + 3 * 0.62

@scene('tank', 28.7, 46.55)
def b_tank():
    world_gradient('#2e3440', '#2e3440', '#2e3440', 0.4)
    box((0, 0, -0.05), (80, 80, 0.1), mat('#5b5f66', 0.8))
    box((0, 22, 10), (80, 0.5, 20), mat('#434a57', 0.8))
    area((0, -6, 14), 1500, 12, '#fff2dc'); area((-8, -10, 5), 300, 6, '#cfe0ff', rot=(60, 0, -30))
    sun((60, 0, 30), 0.8)
    # tank: frame + water
    T = empty((0, 4, 0))
    box((0, 0, 0.3), (15, 4.4, 0.6), mat('#8fa0b0', 0.5), parent=T, ol=0.05)
    for x in (-7.4, 7.4):
        box((x, 0, 3.1), (0.3, 4.4, 5.6), mat('#8fa0b0', 0.5), parent=T, ol=0.05)
    box((0, 2.1, 3.1), (15, 0.2, 5.6), mat('#8fa0b0', 0.5), parent=T)
    water = box((0, 0, 3.0), (14.5, 4.0, 5.2), mat('#3f8fd6', 0.1, alpha=0.45, name='water'), parent=T)
    fus = airliner((0, 4, 2.8), 1.0, wings=False)
    # cabin "breathing" while pumped
    for f in range(F(28.7), F(46.6), 3):
        t = f / FPS
        k = 0.02 * math.sin((t - T_PUMP) * 5) if T_PUMP < t < T_BURST else 0.0
        fus.scale = (1, 1 + k, 1 + k); fus.keyframe_insert('scale', frame=f)
    # crack at the window corner
    crack = empty((WX3 + 0.15, 4 - 0.6, 2.8 + 0.32))
    for k, (dx, dz, a) in enumerate(((0.0, 0.0, 40), (0.1, 0.1, -30), (0.2, 0.16, 50), (0.28, 0.3, -20))):
        box((dx, 0, dz), (0.16, 0.02, 0.025), mat(INK, 0.5), rot=(0, R(a), 0), parent=crack)
    pop(crack, T_BURST, dur=0.2)
    # bubbles: rising ambient + a burst
    rnd = random.Random(5)
    bm = mat('#e8f4ff', 0.1, emit=0.4, name='bubble')
    for k in range(22):
        b = sphere((rnd.uniform(-6.5, 6.5), 4 + rnd.uniform(-1.5, 1.2), 0.8), rnd.uniform(0.05, 0.12), bm, seg=12)
        ph = rnd.uniform(0, 4)
        for rep in range(5):
            f0 = F(28.7 + ph + rep * 4); f1 = f0 + F(4)
            b.location.z = 0.8; b.keyframe_insert('location', index=2, frame=f0)
            b.location.z = 5.4; b.keyframe_insert('location', index=2, frame=f1)
        set_interp_all(b, 'LINEAR')
    for k in range(26):
        a = rnd.uniform(0, 2 * math.pi); d = rnd.uniform(0.8, 2.6)
        b = sphere((WX3, 3.4, 3.1), rnd.uniform(0.08, 0.2), bm, seg=12)
        b.scale = (0.001,) * 3; b.keyframe_insert('scale', frame=F(T_BURST) - 1)
        b.scale = (1,) * 3; b.keyframe_insert('scale', frame=F(T_BURST))
        b.location = (WX3 + math.cos(a) * d, 3.4 - rnd.uniform(0, 0.6), 3.1 + abs(math.sin(a)) * d + 1.2); b.keyframe_insert('location', frame=F(T_BURST + 1.4))
        b.scale = (0.001,) * 3; b.keyframe_insert('scale', frame=F(T_BURST + 1.6))
    red_ring((WX3, 4 - 0.66, 2.97), 0.32, T_SHARP + 0.1)
    # control board: gauge + flight counter
    board = empty((0, 1.2, 7.6))
    box((0, 0, 0), (9, 0.3, 2.4), mat('#2a2e36', 0.6), parent=board, ol=0.05, bevel=0.05)
    for x in (-3.5, 3.5): box((x, 0.5, -1.6), (0.25, 0.25, 1.8), mat('#9a9ea6', 0.5), parent=board)
    cyl((-2.6, -0.2, 0), 0.95, 0.12, mat('#f6f3ea', 0.5), rot=(R(90), 0, 0), parent=board, ol=0.03, verts=40)
    needle = empty((-2.6, -0.3, 0), board)
    box((0, 0, 0.35), (0.08, 0.04, 0.7), mat('#d62f2f', 0.4), parent=needle)
    for f in range(F(28.7), F(46.6), 2):
        t = f / FPS
        osc = 0.5 + 0.45 * math.sin((t - T_PUMP) * 5) if T_PUMP < t < T_BURST else (0.05 if t < T_PUMP else 0.0)
        needle.rotation_euler = (0, R(-120 + 240 * osc), 0); needle.keyframe_insert('rotation_euler', frame=f)
    text3d('FLIGHTS', (1.6, -0.17, 0.55), 0.45, mat('#dddddd', 0.5, emit=0.5, name='lbl'), parent=board)
    cnt = text3d('0', (1.6, -0.17, -0.35), 1.0, mat('#7cf07a', 0.5, emit=1.5, name='cnt'), parent=board, name='COUNTER')
    gold = mat('#ffd23f', 0.5, emit=1.5, name='cntgold')
    def upd(scene, *a):
        t = scene.frame_current / FPS; ob = bpy.data.objects.get('COUNTER')
        if ob: ob.data.body = f'{flights_at(t):,}'; ob.data.materials[0] = gold if t >= T_3000 else bpy.data.materials['cnt']
    bpy.app.handlers.frame_change_pre.append(upd)
    # scientists in the foreground
    s1 = person((-2.4, -8.0, 0.05), '#f0f0ec', glasses=True, hair='grey', haircol='#bdbdbd', face_rot=R(-15))
    s2 = person((2.6, -8.4, 0.05), '#f0f0ec', hair='short', face_rot=R(20))
    animate_person(s1, 28.6, 46.7, seed=0.2); animate_person(s2, 28.6, 46.7, seed=1.3, arm_keys=[(T_BURST, 18), (T_BURST + 0.2, 150)])
    camera([
        (28.7, 32.4, (0, -16, 5.5), (0, 3, 3.4), (0, -15, 5.0), (0, 3, 3.4), 28),
        (32.4, 35.9, (-2.0, -4.5, 7.7), (-2.6, 1.2, 7.6), (-1.6, -4.2, 7.6), (-2.4, 1.2, 7.6), 34),
        (35.9, 39.6, (6.0, -12.0, 4.5), (0, 3.5, 3.2), (4.5, -12.5, 4.3), (0, 3.5, 3.2), 30),
        (39.6, 41.6, (1.6, -4.5, 7.6), (1.6, 1.2, 7.4), (1.6, -4.0, 7.55), (1.6, 1.2, 7.4), 34),
        (41.6, 43.9, (0, -15, 4.0), (0, 3, 3.2), (0, -14, 3.9), (0, 3, 3.2), 28),
        (43.9, 46.55, (WX3 + 0.5, -0.4, 3.2), (WX3, 4, 3.0), (WX3 + 0.35, 0.2, 3.1), (WX3, 4, 3.0), 38)])

# ====================================================================== 6. blueprint desk
@scene('desk', 46.55, 59.3)
def b_desk():
    world_gradient('#2a2522', '#2a2522', '#2a2522', 0.3)
    box((0, 0, -0.3), (30, 30, 0.6), mat('#7a4e2e', 0.6))
    # blueprint sheet with the animated diagram (image sequence rendered in 2D)
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0.02)); sh = bpy.context.object
    sh.scale = (5.4, 9.6, 1)
    m = bpy.data.materials.new('blueprint'); m.use_nodes = True; nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']; bsdf.inputs['Roughness'].default_value = 0.8
    tex = nt.nodes.new('ShaderNodeTexImage')
    img = bpy.data.images.load('/tmp/diag/d_0001.png'); img.source = 'SEQUENCE'; tex.image = img
    tex.image_user.frame_duration = F(59.3) - F(46.55) + 1; tex.image_user.frame_start = F(46.55)
    tex.image_user.use_auto_refresh = True
    nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    nt.links.new(tex.outputs['Color'], bsdf.inputs['Emission Color']); bsdf.inputs['Emission Strength'].default_value = 0.9
    sh.data.materials.append(m)
    # props: lamp, pencil, ruler, coffee cup
    point((-3.5, -3.0, 4.5), 900, '#ffd9a0', r=0.6); sun((55, 0, 20), 1.2)
    cyl((4.2, 7.0, 0.1), 0.06, 4.0, mat('#f2b632', 0.5), rot=(R(90), 0, R(30)), ol=0.02, verts=6)
    box((-4.0, -6.5, 0.06), (0.6, 5.0, 0.05), mat('#d9c9a0', 0.6), rot=(0, 0, R(-12)), ol=0.02)
    cyl((4.3, -6.4, 0.5), 0.55, 1.0, mat('#f4f1ea', 0.4), ol=0.03, verts=32)
    cyl((4.3, -6.4, 0.98), 0.48, 0.05, mat('#4a2c1a', 0.2), verts=32)
    camera([(46.55, 59.3, (0.0, -1.0, 10.6), (0, 0.0, 0.0), (0.15, -0.8, 10.2), (0, 0.0, 0.0), 35)])

# ====================================================================== 7. cabin
@scene('cabin', 59.3, 61.05)
def b_cabin():
    world_gradient('#4f9ee8', '#d6ecff', '#d6ecff', 1.3)
    sun((40, 0, 120), 2.5)
    # cabin wall with a rounded window cut out
    wall = box((0, 1.0, 2.0), (8, 0.2, 5), mat('#efe8dc', 0.7))
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.5, depth=1.0, location=(0.9, 1.0, 2.35), rotation=(R(90), 0, 0))
    cut = bpy.context.object; cut.scale = (0.75, 1.15, 1)
    bo = wall.modifiers.new('cut', 'BOOLEAN'); bo.object = cut; bo.operation = 'DIFFERENCE'; cut.hide_render = True
    bpy.ops.mesh.primitive_torus_add(major_radius=0.5, minor_radius=0.07, location=(0.9, 0.88, 2.35), rotation=(R(90), 0, 0))
    rim = bpy.context.object; rim.scale = (0.75, 1.15, 1); setmat(rim, mat('#cfc6b6', 0.5))
    box((0, -2, -0.05), (10, 8, 0.1), mat('#5b6b8a', 0.8))
    box((0, -1, 4.6), (10, 6, 0.2), mat('#f4efe6', 0.7))
    area((0, -2, 4.3), 220, 4, '#fff6e8', rot=(0, 0, 0))
    mover = empty((0, 0, 0)); rnd = random.Random(9)
    for k in range(14):
        cloud((rnd.uniform(-10, 30), rnd.uniform(8, 25), rnd.uniform(0, 5)), rnd.uniform(1.0, 2.0), seed=50 + k, parent=mover)
    mover.keyframe_insert('location', frame=F(59.2)); mover.location = (-12, 0, 0); mover.keyframe_insert('location', frame=F(61.2))
    set_interp_all(mover, 'LINEAR')
    # seat + passenger
    box((-1.0, 0.5, 1.3), (1.6, 0.35, 2.4), mat('#2f4a78', 0.7), ol=0.04, bevel=0.1)
    pas = person((-1.0, 0.0, 0.0), '#c86b3c', hair='curly', face_rot=R(-20))
    P8 = span(8)
    animate_person(pas, 59.2, 61.2, talk=[P8], seed=0.4, arm_keys=[(59.2, 95)])
    pas['arm'].rotation_euler = (0, R(95), 0)
    box((-1.0, -0.45, 0.75), (1.8, 0.5, 0.35), mat('#2a4069', 0.7), ol=0.04, bevel=0.08)
    camera([(59.3, 61.05, (0.2, -4.4, 1.9), (-0.2, 0.5, 1.75), (0.1, -4.0, 1.9), (-0.2, 0.5, 1.75), 30)])

# ====================================================================== 8. sunset
@scene('sunset', 61.05, END)
def b_sunset():
    world_gradient('#3b2a6b', '#ff9a4d', '#ffb36b', 1.0)
    sun((8, 0, 150), 3.0, '#ffc27a', angle=4)
    sphere((-20, 90, 3), 7, mat('#ffe08a', 0.5, emit=6, name='sundisk'))
    area((0, -8, 2), 400, 8, '#ffd9c0', rot=(90, 0, 0))
    pl = airliner((0, 0, 0), 1.0, windows='oval', body='#f7f3ee', stripe='#c8312c', tail='#c8312c', podded=True)
    for f in range(F(61), F(66.5), 6):
        t = f / FPS; pl.location = (0, 0, 0.15 * math.sin(t * 1.2)); pl.keyframe_insert('location', frame=f)
    mover = empty((0, 0, 0)); rnd = random.Random(12)
    cm = mat('#ffd2b0', 0.9, emit=0.5, name='pinkcloud')
    for k in range(20):
        c = cloud((rnd.uniform(-40, 60), rnd.uniform(8, 70), rnd.uniform(-12, 2)), rnd.uniform(1.5, 3.5), seed=80 + k, parent=mover)
        for ch in c.children: setmat(ch, cm)
    mover.keyframe_insert('location', frame=F(61)); mover.location = (-40, 0, 0); mover.keyframe_insert('location', frame=F(66.5))
    set_interp_all(mover, 'LINEAR')
    wx = -3.6 + 6 * 0.62
    camera([
        (61.05, 63.9, (-3, -15, 0.8), (0.5, 0, 0.3), (-1.8, -14, 0.7), (0.5, 0, 0.3), 30),
        (63.9, END, (wx + 1.2, -3.6, 0.6), (wx, 0, 0.17), (wx + 0.8, -3.0, 0.5), (wx, 0, 0.17), 38)])

# ======================================================================
if __name__ == '__main__':
    cmd, name = sys.argv[1], sys.argv[2]
    t0, t1, fn = SCENES[name]
    reset()
    fn()
    s = bpy.context.scene
    if cmd == 'still':
        t = float(sys.argv[3]); s.frame_set(F(t))
        s.render.filepath = sys.argv[4] if len(sys.argv) > 4 else f'/tmp/s3d/{name}_{t:05.2f}.png'
        bpy.ops.render.render(write_still=True)
    elif cmd == 'render':
        out = sys.argv[3]
        f0 = int(sys.argv[4]) if len(sys.argv) > 4 else F(t0)
        f1 = int(sys.argv[5]) if len(sys.argv) > 5 else F(t1) - 1
        render_frames(out, f0, f1)
    elif cmd == 'blend':
        bpy.ops.wm.save_as_mainfile(filepath=f'/tmp/{name}.blend')
