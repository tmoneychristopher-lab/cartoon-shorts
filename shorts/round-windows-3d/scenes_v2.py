"""scenes_v2.py — reference-style build: 2D cut-out characters inside detailed 3D worlds.
python3 scenes_v2.py still <scene> <t>        -> /tmp/s3d/<scene>_<t>.png
python3 scenes_v2.py render <scene> <out_dir>
"""
import sys, math, random
import bpy
from mathutils import Vector
import lib3d as L
from lib3d import *
from lib3d import _fcurves
from scenes3d import (sign, red_ring, pop, T_1954, T_BREAK, T_SHAPE, T_COMET, T_LOVED, T_SQUARE, T_JAN, T_ELBA,
                      T_THREE, T_NAPLES, T_SANK, T_PUMP, T_BURST, T_SHARP, T_3000, T_CURVE, END, flights_at, WX3)

R = math.radians
INK = '#151313'
BOLD = '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'
L.RES = (540, 960)

# the cast (drawn in char2d's reference style)
PASS_A = dict(body='#e8a02a', outfit='coat', coat2='#c26a17', hat='fedora', hatcol='#4a3426', mouth='line')
PASS_B = dict(body='#2f9e93', outfit='overalls', hat='cap', hatcol='#d23a2c', eyes='round', mouth='line')
ENG = dict(body='#ff7a1a', outfit='safety', hat='hardhat', brows='worried', mouth='line')
SCI_A = dict(body='#f4f4f2', outfit='labcoat', glasses=True, mustache=True, mouth='line')
SCI_B = dict(body='#f4f4f2', outfit='labcoat', hair='brown', mouth='line', eyes='round')
INV = dict(body='#d9b12f', outfit='vest', hat='fedora', hatcol='#2b2b30', brows='angry', mouth='line')
CREW = [dict(body='#3a5fb8', outfit='overalls', hat='cap', hatcol='#f2f2f2', mouth='smile'),
        dict(body='#c8423a', outfit='conductor', mouth='line', arm_r='raise'),
        dict(body='#f0c23a', outfit='safety', hat='hardhat', brows='angry', mouth='grit', legs='walk'),
        dict(body='#7a4fb0', outfit='coat', coat2='#5a3790', hat='fedora', hatcol='#2b2b33', eyes='smug', mouth='smirk')]

SCENES = {}
def scene(name, t0, t1, tilt=0.0):
    def deco(fn): SCENES[name] = (t0, t1, fn, tilt); return fn
    return deco

def cam_shots(shots):
    cam, tgt = camera(shots)
    return cam, tgt

def concrete(xr=(-8, 9), yr=(-4, 6), seed=2):
    rnd = random.Random(seed)
    for i in range(*xr):
        for j in range(*yr):
            col = rnd.choice(['#9a968d', '#938f86', '#a19d94', '#8d8980'])
            box((i * 4, j * 4, -0.05), (3.94, 3.94, 0.1), noisemat(col, '#a3a199', 90, name='slab' + col, bump=0.8))
    box((0, 0, -0.12), (400, 400, 0.1), flatmat('#2a2b2f', 0.0))
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.05); peb = bpy.context.object
    setmat(peb, noisemat('#8a857c', '#b4ad9f', 30, name='pebble'))
    scatter(peb, 220, ((-7, 7), (-3.4, 3.0)), 0.01, seed=seed + 2, scale=(0.4, 1.3))
    for k in range(12):
        sphere((rnd.uniform(-8, 8), rnd.uniform(-3, 4), 0.0), rnd.uniform(0.2, 0.5), mat('#8b857a', 0.9), scale=(1.6, 1, 0.01), seg=16)

def crew(positions, sun_rot, prefix='crew'):
    for k, (loc, h) in enumerate(positions):
        actor(f'{prefix}{k}', CREW[k % len(CREW)], loc, h, sun_rot, seed=k * 0.7)

def lamp_posts(xs, y, h=5.2):
    for x in xs:
        cyl((x, y, h / 2), 0.08, h, flatmat('#33363c', 0.2), ol=0.02)
        sphere((x, y, h + 0.05), 0.22, flatmat('#fff3c4', 1.2), ol=0.02)

def trees(n, y, seed=1, x0=-40, dx=9):
    rnd = random.Random(seed)
    for k in range(n):
        x = x0 + k * dx + rnd.uniform(-2, 2)
        cyl((x, y, 1.4), 0.3, 2.8, flatmat('#6b4423', 0.3), ol=0.03)
        for q in range(3):
            sphere((x + rnd.uniform(-0.8, 0.8), y, 3.6 + q * 0.7), 1.6 - q * 0.3, noisemat('#2f7a2e', '#4fa840', 4, name='leaf'), ol=0.05, seg=16)

# ====================================================================== 1. sky
@scene('sky', 0.0, 8.38, tilt=-4)
def b_sky():
    world_sky('#0c55d0', '#a8d6fb', cover=0.6, scale=2.0)
    SUN = (48, 8, -38); sun(SUN, 4.8, '#ffdca8', angle=2)
    pl = airliner((0, 0, 0), 1.0)
    for f in range(0, F(8.6), 3):
        t = f / FPS; pl.location = (0, 0, 0.15 * math.sin(t * 1.3)); pl.rotation_euler = (0.04 * math.sin(t * 0.8), 0, 0)
        pl.keyframe_insert('location', frame=f); pl.keyframe_insert('rotation_euler', frame=f)
    mover = empty((0, 0, 0)); rnd = random.Random(4)
    for k in range(30):
        cloud((rnd.uniform(-60, 90), rnd.uniform(-6, 70), rnd.uniform(-16, 4)), rnd.uniform(1.4, 3.4), seed=k, parent=mover)
    g = empty((0, 0, -45), mover)
    box((0, 0, -45.5), (800, 800, 1), noisemat('#5e9a4e', '#93c26f', 0.05, name='farmland', bump=0.0))
    cols = ['#6fa85a', '#a9c97a', '#c9b46a', '#5e9a4e', '#d6c27a']
    for k in range(90):
        box((rnd.uniform(-300, 300), rnd.uniform(-100, 400), -44.9), (rnd.uniform(15, 45), rnd.uniform(15, 45), 0.1), flatmat(rnd.choice(cols), 0.2))
    mover.keyframe_insert('location', frame=0); mover.location = (-75, 0, 0); mover.keyframe_insert('location', frame=F(8.6))
    set_interp_all(mover, 'LINEAR')
    tag = sign('1954', (1.6, -0.8, 2.6), 0.9); pop(tag, T_1954)
    wx = -3.6 + 3 * 0.62
    red_ring((wx, -0.62, 0.17), 0.3, T_SHAPE + 0.1)
    cam_shots([
        (0, 3.8, (-3.5, -16, 0.9), (-0.6, 0, 0.3), (-2.0, -14.5, 0.7), (-0.6, 0, 0.3), 28),
        (3.8, T_SHAPE, (3, -8.5, 1.2), (-0.5, 0, 0.3), (2.0, -7.5, 1.0), (-0.8, 0, 0.3), 30),
        (T_SHAPE, 8.38, (wx + 0.6, -3.2, 0.45), (wx, 0, 0.17), (wx + 0.4, -2.6, 0.35), (wx, 0, 0.17), 40)])

# ====================================================================== 2. airport
@scene('airport', 8.38, 16.95, tilt=-3)
def b_airport():
    world_sky('#0c55d0', '#a8d6fb', cover=0.55, scale=2.4)
    SUN = (42, 6, -32); sun(SUN, 5.2, '#ffdca8', angle=2.0)
    concrete()
    for k in range(-10, 11): box((k * 3.2, 1.6, 0.01), (1.8, 0.25, 0.02), flatmat('#f5f1e6', 0.4))
    box((0, -2.2, 0.01), (60, 0.25, 0.02), flatmat('#f2c230', 0.5))
    box((0, 45, -0.04), (300, 50, 0.1), noisemat('#4f9a3a', '#86c95c', 5, name='grass', bump=0.4))
    box((-6, 24, 3.6), (30, 6, 7.2), noisemat('#eadcc0', '#dccca9', 3, name='wall', bump=0.1), ol=0.05)
    box((-6, 24, 7.4), (31, 6.4, 0.5), flatmat('#c9b48e', 0.2), ol=0.04)
    box((-6, 20.85, 6.0), (15, 0.3, 1.9), flatmat('#1f4f9a', 0.35), ol=0.04)
    text3d('LONDON AIRPORT', (-6, 20.65, 6.0), 1.15, flatmat('#ffffff', 0.9), font=BOLD)
    for k in range(11):
        box((-19 + k * 2.6, 20.9, 2.6), (1.6, 0.15, 2.4), flatmat('#4f8fd0', 0.45), ol=0.02)
        box((-20.3 + k * 2.6, 20.8, 2.6), (0.35, 0.3, 5.2), flatmat('#f3ead6', 0.2))
    cyl((14, 24, 7), 1.3, 14, noisemat('#eadcc0', '#dccca9', 3, name='wall'), ol=0.05)
    cyl((14, 24, 14.8), 2.5, 1.8, flatmat('#3d7bc4', 0.45), ol=0.05)
    cyl((14, 24, 16.0), 2.7, 0.5, flatmat('#d9d2c2', 0.2), ol=0.04)
    trees(10, 32)
    lamp_posts((-9, -3, 3, 9), 12)
    for k in range(-14, 15): cyl((k * 1.4, 16, 0.6), 0.04, 1.2, flatmat('#9aa0a8', 0.2))
    box((0, 16, 1.1), (40, 0.05, 0.05), flatmat('#9aa0a8', 0.2)); box((0, 16, 0.6), (40, 0.05, 0.05), flatmat('#9aa0a8', 0.2))
    # fuel truck + luggage
    box((-7.5, 2.5, 1.2), (3.4, 1.8, 1.6), flatmat('#e0b23a', 0.35), ol=0.04, bevel=0.08)
    cyl((-9.6, 2.5, 1.2), 0.85, 1.6, flatmat('#d9d9d9', 0.3), rot=(0, R(90), 0), ol=0.04)
    for x in (-8.6, -6.4):
        for y in (1.55, 3.45): cyl((x, y, 0.42), 0.42, 0.3, flatmat('#222222', 0.05), rot=(R(90), 0, 0), ol=0.03)
    for k, (dx, dz, col) in enumerate(((0, 0.3, '#8a4b2a'), (0.15, 0.85, '#2f5fa8'), (-0.1, 1.3, '#b5432c'))):
        box((2.6 + dx, -2.5, dz), (0.9, 0.55, 0.5 - k * 0.06), flatmat(col, 0.3), ol=0.03, bevel=0.05, rot=(0, 0, R(10 * k)))
    airliner((0.5, 6.0, 2.6), 1.0)
    prism([(5.2, 0), (6.6, 0), (5.6, 1.85), (5.0, 1.85)], 1.0, flatmat('#e6e6e6', 0.3), loc=(-1.0, 5.25, 0), ol=0.03)
    actor('passA', PASS_A, (-0.72, -1.25, 0.0), 2.25, SUN, seed=0.2)
    pb = dict(PASS_B); pb['arm_r'] = 'point'; pb['facing'] = -1; pb['look'] = -0.5
    actor('passB', pb, (0.78, -0.75, 0.0), 2.15, SUN, seed=1.1)
    crew((((0.15, 5.5, 0), 2.2), ((3.8, 4.2, 1.85), 2.2), ((2.6, 2.4, 0), 2.2), ((-2.4, 4.2, 0), 2.2)), SUN)
    wx = 0.5 - 3.6 + 5 * 0.62
    cam_shots([
        (8.38, 12.9, (0.1, -4.0, 1.45), (0.05, 0, 1.8), (-0.2, -3.6, 1.45), (0.05, 0, 1.8), 21),
        (12.9, T_SQUARE - 0.1, (-0.1, -2.9, 1.7), (-0.6, -1.25, 1.85), (-0.25, -2.6, 1.7), (-0.6, -1.25, 1.85), 24),
        (T_SQUARE - 0.1, 16.95, (wx + 0.6, 3.6, 2.85), (wx, 6.0, 2.75), (wx + 0.35, 3.9, 2.82), (wx, 6.0, 2.75), 30)])

# ====================================================================== 3. investigation map room
@scene('map', 16.95, 24.85, tilt=3)
def b_map():
    world_sky('#2c3a55', '#2c3a55', cover=0.0, strength=0.3)
    box((0, 0, 11), (60, 60, 0.3), flatmat('#2a2f3a', 0.0))
    box((-12, 0, 5), (0.4, 40, 12), noisemat('#3f6f6a', '#4f827c', 3, name='wallgreen', bump=0.1))
    point((0, -2, 6), 1600, '#ffd9a0', r=1.0); area((0, -8, 5), 500, 6, '#cfe0ff', rot=(60, 0, 0))
    box((0, 0, -0.3), (40, 40, 0.1), noisemat('#6e4a2e', '#8a5f3b', 6, name='floor', bump=0.3))
    box((0, 11.5, 5), (40, 0.4, 12), noisemat('#3f6f6a', '#4f827c', 3, name='wallgreen', bump=0.1))
    box((0, 11.2, 6.0), (7, 0.1, 3.0), flatmat('#2a3a2f', 0.3), ol=0.04)                     # chalkboard
    text3d('WHY?', (0, 11.1, 6.4), 1.1, flatmat('#f2f2f2', 0.9), font='/root/.fonts/Caveat.ttf')
    text3d('ELBA  ->  NAPLES', (0, 11.1, 5.3), 0.55, flatmat('#f2f2f2', 0.9), font='/root/.fonts/Caveat.ttf')
    for k, col in enumerate(('#e8d8a8', '#f2e6c4', '#dccb98')):
        box((-5 + k * 1.2, 11.25, 4.5 + (k % 2) * 0.8), (1.0, 0.05, 1.3), flatmat(col, 0.3), rot=(0, R(-6 + k * 5), 0), ol=0.02)
    # table + map
    box((0, 0, 0.0), (12, 17, 0.5), noisemat('#7a4e2e', '#94623b', 5, name='table', bump=0.3), ol=0.05)
    box((0, 0, 0.3), (11, 16, 0.12), noisemat('#2f7fc4', '#3a8fd6', 8, name='sea', bump=0.2), ol=0.05)
    land = noisemat('#8fc46a', '#a9d47e', 6, name='land', bump=0.3)
    prism([(5.5, 8), (1.8, 8), (1.2, 5.0), (1.9, 2.5), (1.6, 0.0), (2.4, -2.4), (3.6, -4.4), (5.5, -5.5)], 0.35, land,
          loc=(0, 0, 0.4), plane='XY', ol=0.04)
    sphere((-2.0, 3.2, 0.42), 0.55, land, scale=(1.5, 0.8, 0.3), ol=0.03)
    def pin(loc, t, label, sub):
        root = empty(loc)
        bpy.ops.mesh.primitive_cone_add(radius1=0.18, radius2=0.0, depth=0.6, location=(0, 0, 0.3), rotation=(R(180), 0, 0))
        cone = bpy.context.object; setmat(cone, flatmat('#e8342c', 0.4)); cone.parent = root; outline(cone, 0.02)
        sphere((0, 0, 0.7), 0.26, flatmat('#e8342c', 0.4), parent=root, ol=0.02)
        sign(label, (0, 0, 1.45), 0.42, col='#ffffff', parent=root, w=2.2)
        text3d(sub, (0, -0.07, 0.95), 0.26, mat('#b3242b', 0.6), parent=root)
        f = F(t)
        root.location = (loc[0], loc[1], loc[2] + 4); root.keyframe_insert('location', frame=f - 1)
        root.location = loc; root.keyframe_insert('location', frame=f + 4)
        root.scale = (0.001,) * 3; root.keyframe_insert('scale', frame=f - 2)
        root.scale = (1,) * 3; root.keyframe_insert('scale', frame=f - 1)
        for fc in _fcurves(root.animation_data.action):
            for kp in fc.keyframe_points: kp.interpolation = 'BOUNCE' if fc.data_path == 'location' else 'CONSTANT'
    pin((-2.0, 3.2, 0.55), T_ELBA, 'ELBA', 'JAN 1954')
    pin((2.6, -2.6, 0.75), T_NAPLES, 'NAPLES', 'APR 1954')
    cal = empty((-4.2, -6.0, 0.35))
    box((0, 0, 1.0), (1.8, 0.4, 2.0), flatmat('#f8f5ee', 0.3), parent=cal, ol=0.03, bevel=0.03)
    box((0, -0.03, 1.8), (1.8, 0.4, 0.45), flatmat('#c8312c', 0.4), parent=cal)
    text3d('1954', (0, -0.23, 0.9), 0.55, mat(INK, 0.6), parent=cal, font=BOLD)
    jan = text3d('JAN', (0, -0.26, 1.78), 0.32, flatmat('#ffffff', 0.8), parent=cal, font=BOLD)
    apr = text3d('APR', (0, -0.26, 1.78), 0.32, flatmat('#ffffff', 0.8), parent=cal, font=BOLD)
    ft = F(T_THREE + 0.4)
    for ob, show in ((jan, True), (apr, False)):
        ob.scale = (1, 1, 1) if show else (0.001,) * 3; ob.keyframe_insert('scale', frame=ft - 1)
        ob.scale = (0.001,) * 3 if show else (1, 1, 1); ob.keyframe_insert('scale', frame=ft)
        set_interp_all(ob, 'CONSTANT')
    # investigators behind the table, looking down at the map
    SUN = (60, 0, 20)
    inv = dict(INV); inv['eyes'] = 'dot'
    actor('inv', inv, (-6.9, 0.8, -0.25), 2.6, None, seed=0.4)
    actor('sciA_map', SCI_A, (-7.0, 3.6, -0.25), 2.6, None, seed=1.4)
    cam_shots([
        (16.95, T_THREE, (-1.6, -3.6, 3.3), (-4.6, 2.4, 1.3), (-1.9, -3.1, 3.2), (-4.6, 2.4, 1.3), 22),
        (T_THREE, 24.85, (2.4, -8.5, 6.8), (1.2, -0.5, 0.6), (2.8, -7.6, 6.0), (1.6, -1.0, 0.6), 28)])

# ====================================================================== 4. hangar
@scene('hangar', 24.85, 28.7, tilt=-3)
def b_hangar():
    world_sky('#3b4352', '#3b4352', cover=0.0, strength=0.35)
    box((0, 0, -0.05), (60, 60, 0.1), noisemat('#8a8478', '#a39c8e', 14, name='hfloor', bump=0.6))
    box((0, 14, 8), (60, 0.5, 16), noisemat('#5b6b80', '#6b7b90', 4, name='hwall', bump=0.2))
    for k in range(-6, 7): box((k * 4, 13.6, 8), (0.3, 0.4, 16), flatmat('#3e4757', 0.2), ol=0.02)
    for k in range(-3, 4): box((k * 6, 8, 11), (0.3, 30, 0.6), flatmat('#4a5466', 0.2), ol=0.02)
    for k in range(4): point((-6 + k * 4, 4, 9.5), 600, '#ffe3b0', r=0.6); sphere((-6 + k * 4, 4, 10), 0.4, flatmat('#fff1c4', 2.0))
    area((0, -8, 4), 400, 6, '#cfe0ff', rot=(60, 0, -20)); sun((60, 0, -20), 1.0)
    SUN = (60, 0, -20)
    # wreckage pieces with square window holes, on pallets
    rnd = random.Random(3)
    for (x, y, rz, ry) in ((-3.2, 2.4, 20, -18), (3.4, 2.6, -25, 14), (0.4, 6.0, 5, -6), (-5.5, 6.5, 40, 10)):
        box((x, y, 0.1), (2.6, 2.0, 0.2), noisemat('#9b7a4e', '#b8925e', 8, name='pallet'), ol=0.03)
        root = empty((x, y, 1.2)); root.rotation_euler = (R(80), R(ry), R(rz))
        prism([(-1.6, -1.0), (1.4, -1.2), (1.7, 0.9), (0.4, 1.2), (-0.2, 0.7), (-1.5, 1.1)], 0.08,
              noisemat('#d6d8dc', '#b8bcc4', 12, name='alu', bump=0.3), plane='XY', parent=root, ol=0.04)
        for k in range(2): box((-0.6 + k * 0.9, -0.1, 0.06), (0.45, 0.45, 0.04), flatmat('#1f242c', 0.0), parent=root)
        sign(f'{rnd.randint(10, 99)}', (1.1, -0.9, 0.1), 0.22, col='#f2e6c4', parent=root, rot=(0, 0, 0))
    for k, col in enumerate(('#2f5fa8', '#c8312c', '#3a7a3a')):
        box((6.2, 0.5 + k * 1.1, 0.45), (1.0, 0.9, 0.9), flatmat(col, 0.25), ol=0.03, bevel=0.04)
    box((-6.5, 0.0, 1.6), (0.12, 0.12, 3.2), flatmat('#e0b23a', 0.3)); box((-5.7, 0.0, 1.6), (0.12, 0.12, 3.2), flatmat('#e0b23a', 0.3))
    for k in range(6): box((-6.1, 0.0, 0.4 + k * 0.5), (0.9, 0.08, 0.08), flatmat('#e0b23a', 0.3))
    E3 = span(3)
    actor('eng', ENG, (0, -1.2, 0.0), 2.4, SUN, talk=[E3], seed=0.5)
    crew((((-3.5, 5.0, 0), 2.2), ((3.0, 5.4, 0), 2.2)), SUN, prefix='hcrew')
    cam_shots([
        (24.85, 26.7, (0.4, -4.6, 1.5), (0, -1.2, 1.55), (0.25, -4.2, 1.5), (0, -1.2, 1.55), 22),
        (26.7, 28.7, (-0.5, -3.0, 1.75), (0, -1.2, 1.85), (-0.45, -2.8, 1.75), (0, -1.2, 1.85), 26)])

# ====================================================================== 5. tank
@scene('tank', 28.7, 46.55, tilt=-2)
def b_tank():
    world_sky('#2e3440', '#2e3440', cover=0.0, strength=0.35)
    box((0, 0, -0.05), (80, 80, 0.1), noisemat('#6a6e74', '#80858c', 12, name='tfloor', bump=0.6))
    box((0, 22, 10), (80, 0.5, 20), noisemat('#434a57', '#505868', 4, name='twall', bump=0.2))
    for k in range(-8, 9): box((k * 5, 21.6, 10), (0.4, 0.4, 20), flatmat('#323845', 0.2), ol=0.02)
    area((0, -6, 14), 1700, 12, '#fff2dc'); area((-8, -10, 5), 350, 6, '#cfe0ff', rot=(60, 0, -30)); sun((60, 0, 30), 0.9)
    SUN = (60, 0, 30)
    T = empty((0, 4, 0))
    box((0, 0, 0.3), (15, 4.4, 0.6), flatmat('#7f93a8', 0.25), parent=T, ol=0.05)
    for x in (-7.4, 7.4): box((x, 0, 3.1), (0.3, 4.4, 5.6), flatmat('#7f93a8', 0.25), parent=T, ol=0.05)
    for x in range(-7, 8, 2): box((x, -2.2, 3.1), (0.12, 0.12, 5.6), flatmat('#6b7d92', 0.25), parent=T)
    box((0, 2.1, 3.1), (15, 0.2, 5.6), flatmat('#7f93a8', 0.25), parent=T)
    box((0, 0, 3.0), (14.5, 4.0, 5.2), mat('#2f8fe0', 0.1, alpha=0.45, name='water'), parent=T)
    fus = airliner((0, 4, 2.8), 1.0, wings=False)
    for f in range(F(28.7), F(46.6), 2):
        t = f / FPS; k = 0.02 * math.sin((t - T_PUMP) * 5) if T_PUMP < t < T_BURST else 0.0
        fus.scale = (1, 1 + k, 1 + k); fus.keyframe_insert('scale', frame=f)
    crack = empty((WX3 + 0.15, 4 - 0.6, 2.8 + 0.32))
    for k, (dx, dz, a) in enumerate(((0.0, 0.0, 40), (0.1, 0.1, -30), (0.2, 0.16, 50), (0.28, 0.3, -20))):
        box((dx, 0, dz), (0.16, 0.02, 0.025), mat(INK, 0.5), rot=(0, R(a), 0), parent=crack)
    pop(crack, T_BURST, dur=0.2)
    rnd = random.Random(5); bm = mat('#e8f4ff', 0.1, emit=0.5, name='bubble')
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
    # pipes + valves
    for x in (-5, 5):
        cyl((x, 1.0, 6.4), 0.18, 2.4, flatmat('#b5432c', 0.3), ol=0.02)
        cyl((x, 1.0, 7.6), 0.18, 3.0, flatmat('#b5432c', 0.3), rot=(0, R(90), 0), ol=0.02)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.35, minor_radius=0.06, location=(-5, 0.7, 6.2), rotation=(R(90), 0, 0))
    v = bpy.context.object; setmat(v, flatmat('#e8342c', 0.4))
    board = empty((0, 1.2, 7.6))
    box((0, 0, 0), (9, 0.3, 2.4), flatmat('#2a2e36', 0.1), parent=board, ol=0.05, bevel=0.05)
    for x in (-3.5, 3.5): box((x, 0.5, -1.6), (0.25, 0.25, 1.8), flatmat('#9a9ea6', 0.2), parent=board)
    cyl((-2.6, -0.2, 0), 0.95, 0.12, flatmat('#f6f3ea', 0.4), rot=(R(90), 0, 0), parent=board, ol=0.03, verts=40)
    for k in range(9):
        a = R(-120 + k * 30)
        box((-2.6 + math.sin(a) * 0.75, -0.28, math.cos(a) * 0.75), (0.04, 0.02, 0.14), mat(INK, 0.5), rot=(0, a, 0), parent=board)
    needle = empty((-2.6, -0.3, 0), board)
    box((0, 0, 0.35), (0.08, 0.04, 0.7), mat('#d62f2f', 0.4), parent=needle)
    for f in range(F(28.7), F(46.6), 1):
        t = f / FPS
        osc = 0.5 + 0.45 * math.sin((t - T_PUMP) * 5) if T_PUMP < t < T_BURST else (0.05 if t < T_PUMP else 0.0)
        needle.rotation_euler = (0, R(-120 + 240 * osc), 0); needle.keyframe_insert('rotation_euler', frame=f)
    text3d('PRESSURE', (-2.6, -0.17, -0.75), 0.22, flatmat('#dddddd', 0.6), parent=board, font=BOLD)
    text3d('FLIGHTS', (1.6, -0.17, 0.55), 0.42, flatmat('#dddddd', 0.6), parent=board, font=BOLD)
    text3d('0', (1.6, -0.17, -0.35), 1.0, mat('#7cf07a', 0.5, emit=1.5, name='cnt'), parent=board, name='COUNTER', font=BOLD)
    gold = mat('#ffd23f', 0.5, emit=1.5, name='cntgold')
    def upd(scene, *a):
        t = scene.frame_current / FPS; ob = bpy.data.objects.get('COUNTER')
        if ob: ob.data.body = f'{flights_at(t):,}'; ob.data.materials[0] = gold if t >= T_3000 else bpy.data.materials['cnt']
    bpy.app.handlers.frame_change_pre.append(upd)
    # clipboard table
    box((-5.5, -5.0, 0.9), (2.0, 1.0, 0.1), noisemat('#7a4e2e', '#94623b', 5, name='table'), ol=0.03)
    for x in (-6.3, -4.7): box((x, -5.0, 0.45), (0.1, 0.8, 0.9), flatmat('#5a3a22', 0.2))
    box((-5.5, -5.0, 0.97), (0.6, 0.8, 0.03), flatmat('#f2ead8', 0.5), rot=(0, 0, R(12)), ol=0.01)
    actor('sciA', SCI_A, (-1.05, -7.6, 0.0), 2.35, SUN, seed=0.2)
    actor('sciB', SCI_B, (1.1, -7.9, 0.0), 2.3, SUN, seed=1.3)
    cam_shots([
        (28.7, 32.4, (0, -16, 5.0), (0, 3, 3.2), (0, -15, 4.6), (0, 3, 3.2), 26),
        (32.4, 35.9, (-2.0, -4.5, 7.7), (-2.6, 1.2, 7.6), (-1.6, -4.2, 7.6), (-2.4, 1.2, 7.6), 32),
        (35.9, 39.6, (-0.3, -10.6, 1.9), (0.0, -7.6, 1.85), (0.0, -10.2, 1.9), (0.0, -7.6, 1.85), 22),
        (39.6, 41.6, (1.6, -4.5, 7.6), (1.6, 1.2, 7.4), (1.6, -4.0, 7.55), (1.6, 1.2, 7.4), 32),
        (41.6, 43.9, (0, -15, 4.0), (0, 3, 3.2), (0, -14, 3.9), (0, 3, 3.2), 26),
        (43.9, 46.55, (WX3 + 0.5, -0.4, 3.2), (WX3, 4, 3.0), (WX3 + 0.35, 0.2, 3.1), (WX3, 4, 3.0), 36)])

# ====================================================================== 6. blueprint desk
@scene('desk', 46.55, 59.3, tilt=2)
def b_desk():
    world_sky('#2a2522', '#2a2522', cover=0.0, strength=0.3)
    box((0, 0, -0.3), (30, 30, 0.6), noisemat('#7a4e2e', '#94623b', 4, name='desk', bump=0.4))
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
    # clipboard clip at the top, like the reference blueprint shot
    box((0, 4.95, 0.12), (2.2, 0.6, 0.2), flatmat('#b8bcc4', 0.3), ol=0.03, bevel=0.05)
    point((-3.5, -3.0, 4.5), 900, '#ffd9a0', r=0.6); sun((55, 0, 20), 1.2)
    cyl((4.2, 7.0, 0.1), 0.06, 4.0, flatmat('#f2b632', 0.5), rot=(R(90), 0, R(30)), ol=0.02, verts=6)
    box((-4.0, -6.5, 0.06), (0.6, 5.0, 0.05), flatmat('#d9c9a0', 0.4), rot=(0, 0, R(-12)), ol=0.02)
    cyl((4.3, -6.4, 0.5), 0.55, 1.0, flatmat('#f4f1ea', 0.3), ol=0.03, verts=32)
    cyl((4.3, -6.4, 0.98), 0.48, 0.05, flatmat('#4a2c1a', 0.1), verts=32)
    cam_shots([(46.55, 59.3, (0.0, -1.0, 10.6), (0, 0.0, 0.0), (0.15, -0.8, 10.2), (0, 0.0, 0.0), 35)])

# ====================================================================== 7. cabin
@scene('cabin', 59.3, 61.05, tilt=-3)
def b_cabin():
    world_sky('#0c55d0', '#cfe9ff', cover=0.6, scale=2.0, strength=1.3)
    sun((40, 0, 120), 2.5)
    wall = box((0, 1.0, 2.0), (8, 0.2, 5), noisemat('#efe8dc', '#e2d9c8', 6, name='cabinwall', bump=0.1))
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.5, depth=1.0, location=(0.9, 1.0, 2.35), rotation=(R(90), 0, 0))
    cut = bpy.context.object; cut.scale = (0.75, 1.15, 1)
    bo = wall.modifiers.new('cut', 'BOOLEAN'); bo.object = cut; bo.operation = 'DIFFERENCE'; cut.hide_render = True
    bpy.ops.mesh.primitive_torus_add(major_radius=0.5, minor_radius=0.07, location=(0.9, 0.88, 2.35), rotation=(R(90), 0, 0))
    rim = bpy.context.object; rim.scale = (0.75, 1.15, 1); setmat(rim, flatmat('#cfc6b6', 0.3))
    box((0, -2, -0.05), (10, 8, 0.1), noisemat('#4f5f80', '#5b6b8a', 20, name='carpet', bump=0.4))
    box((0, -1, 4.6), (10, 6, 0.2), flatmat('#f4efe6', 0.3)); box((0, 0.2, 4.0), (10, 1.6, 0.7), flatmat('#e6dfd2', 0.3), ol=0.03)
    area((0, -2, 4.3), 260, 4, '#fff6e8')
    mover = empty((0, 0, 0)); rnd = random.Random(9)
    for k in range(14):
        cloud((rnd.uniform(-10, 30), rnd.uniform(8, 25), rnd.uniform(0, 5)), rnd.uniform(1.0, 2.0), seed=50 + k, parent=mover)
    mover.keyframe_insert('location', frame=F(59.2)); mover.location = (-12, 0, 0); mover.keyframe_insert('location', frame=F(61.2))
    set_interp_all(mover, 'LINEAR')
    box((-1.0, 0.55, 1.4), (1.7, 0.35, 2.6), flatmat('#2f4a78', 0.25), ol=0.04, bevel=0.12)
    box((-1.0, 0.45, 2.55), (1.3, 0.3, 0.4), flatmat('#f2f2f2', 0.3), ol=0.02, bevel=0.05)   # headrest cover
    P8 = span(8)
    pb = dict(PASS_B); pb['arm_r'] = 'point'; pb['look'] = 0.6
    actor('passCab', pb, (-1.0, 0.1, 0.25), 2.15, (40, 0, 120), talk=[P8], seed=0.4)
    box((-1.0, -0.45, 0.75), (1.9, 0.5, 0.45), flatmat('#2a4069', 0.25), ol=0.04, bevel=0.08)
    cam_shots([(59.3, 61.05, (0.1, -2.7, 1.95), (-0.1, 0.5, 1.95), (0.0, -2.45, 1.95), (-0.1, 0.5, 1.95), 22)])

# ====================================================================== 8. sunset
@scene('sunset', 61.05, END, tilt=-4)
def b_sunset():
    world_sky('#3b2a7b', '#ff9a4d', cloud='#ffc9a8', cover=0.55, scale=2.2, strength=1.0)
    sun((8, 0, 150), 3.0, '#ffc27a', angle=4)
    sphere((-20, 90, 3), 7, mat('#ffe08a', 0.5, emit=6, name='sundisk'))
    area((0, -8, 2), 400, 8, '#ffd9c0', rot=(90, 0, 0))
    pl = airliner((0, 0, 0), 1.0, windows='oval', body='#f7f3ee', stripe='#c8312c', tail='#c8312c', podded=True)
    for f in range(F(61), F(66.5), 3):
        t = f / FPS; pl.location = (0, 0, 0.15 * math.sin(t * 1.2)); pl.keyframe_insert('location', frame=f)
    mover = empty((0, 0, 0)); rnd = random.Random(12)
    cm = mat('#ffd2b0', 0.9, emit=0.5, name='pinkcloud')
    for k in range(20):
        c = cloud((rnd.uniform(-40, 60), rnd.uniform(8, 70), rnd.uniform(-12, 2)), rnd.uniform(1.5, 3.5), seed=80 + k, parent=mover)
        for ch in c.children: setmat(ch, cm)
    mover.keyframe_insert('location', frame=F(61)); mover.location = (-40, 0, 0); mover.keyframe_insert('location', frame=F(66.5))
    set_interp_all(mover, 'LINEAR')
    wx = -3.6 + 6 * 0.62
    cam_shots([
        (61.05, 63.9, (-3, -15, 0.8), (0.5, 0, 0.3), (-1.8, -14, 0.7), (0.5, 0, 0.3), 30),
        (63.9, END, (wx + 1.2, -3.6, 0.6), (wx, 0, 0.17), (wx + 0.8, -3.0, 0.5), (wx, 0, 0.17), 38)])

# ======================================================================
if __name__ == '__main__':
    cmd, name = sys.argv[1], sys.argv[2]
    t0, t1, fn, tilt = SCENES[name]
    reset(10)
    L.CHARS.clear()
    fn()
    enable_actors()
    s = bpy.context.scene
    s.view_settings.exposure = 0.15
    if cmd == 'still':
        t = float(sys.argv[3]); s.frame_set(F(t)); s.frame_set(F(t))
        s.render.filepath = sys.argv[4] if len(sys.argv) > 4 else f'/tmp/s3d/{name}_{t:05.2f}.png'
        bpy.ops.render.render(write_still=True)
    elif cmd == 'render':
        out = sys.argv[3]
        f0 = int(sys.argv[4]) if len(sys.argv) > 4 else F(t0)
        f1 = int(sys.argv[5]) if len(sys.argv) > 5 else F(t1) - 1
        render_frames(out, f0, f1)
