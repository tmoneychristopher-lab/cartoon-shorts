"""plates.py — the 3D sets of 'The Man Who Survived Two Atomic Bombs', rendered once each at 1440x2560.
Characters are NOT in the plate: only their shadows are. Their screen positions are saved so the
compositor can draw the animated 2D cut-outs on top.
python3 plates.py <set> [light]   -> plates/<set>[_light].png (+ _fg.png) + plates/<set>.json
"""
import sys, os, json, math, random
os.chdir(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, '.')
import bpy
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
import lib3d as L
from lib3d import *

R = math.radians
BOLD = '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'
PW, PH = 1440, 2560
ACTORS = []        # (name, (x, y), height, sun_rot, behind_fg)
FG = []            # foreground objects (desk etc.) re-rendered as an overlay

def actor_slot(name, x, y, h, sun_rot, behind_fg=False):
    """shadow-only stand-in at the actor's spot; the 2D cut-out is drawn later."""
    import char2d, cast
    spec = getattr(cast, name.split('_')[0] if name.split('_')[0] in ('YAMA', 'BOSS', 'WIFE', 'OLD') else 'YAMA')
    p = f'/tmp/plate_actor_{name}.png'; char2d.draw(p, **ACTOR_SPECS.get(name, spec))
    plane, tex, tex2 = billboard(p, (x, y, 0), h, (0, -10), sun_rot, name=name)
    plane.hide_render = True
    ACTORS.append((name, (x, y), h, behind_fg))

ACTOR_SPECS = {}

def roof(x, y, w, d, z, col='#3d4a5c', parent=None):
    prism([(-w / 2 - 0.4, 0), (w / 2 + 0.4, 0), (0, 1.4)], d + 0.6, flatmat(col, 0.15), loc=(x, y, z), ol=0.04, parent=parent)

def jhouse(x, y, w=4, d=4, h=3, wall='#e9dcc0', wood='#6b4423', roofc='#3d4a5c', seed=0, broken=False, rotz=0.0):
    """Japanese wooden house; its front (shoji + timber frame) faces local -Y, turned by rotz."""
    P = empty((x, y, 0)); P.rotation_euler = (0, 0, rotz)
    box((0, 0, h / 2), (w, d, h), noisemat(wall, '#d9c9a6', 4, name='jwall' + wall, bump=0.15), ol=0.04, parent=P)
    for k in range(int(w)):
        box((-w / 2 + 0.5 + k, -d / 2 - 0.02, h / 2), (0.12, 0.05, h), flatmat(wood, 0.15), parent=P)
    box((0, -d / 2 - 0.02, h - 0.2), (w, 0.06, 0.14), flatmat(wood, 0.15), parent=P)
    box((0, -d / 2 - 0.03, h * 0.45), (w * 0.4, 0.05, h * 0.5), flatmat('#f4efe2', 0.5), ol=0.02, parent=P)
    for k in range(3):
        box((-w * 0.2 + k * w * 0.2, -d / 2 - 0.05, h * 0.45), (0.04, 0.04, h * 0.5), flatmat(wood, 0.1), parent=P)
    box((0, -d / 2 - 0.6, h * 0.78), (w + 0.4, 1.2, 0.08), flatmat(roofc, 0.15), parent=P, ol=0.02)   # porch eave
    if broken:
        roof(-0.6, 0, w * 0.6, d, h, roofc, parent=P)
        for k in range(4): box((w * 0.25 + k * 0.3, 0, h + 0.4 + k * 0.1), (0.15, d, 0.15), flatmat(wood, 0.1), rot=(0, R(25 + k * 12), 0), ol=0.02, parent=P)
    else:
        roof(0, 0, w, d, h, roofc, parent=P)

def pole_line(xs, y, h=7):
    for x in xs:
        cyl((x, y, h / 2), 0.12, h, flatmat('#5a3e26', 0.15), ol=0.02)
        box((x, y, h - 0.5), (1.6, 0.12, 0.12), flatmat('#5a3e26', 0.15))
    for a, b in zip(xs, xs[1:]):
        for dz in (-0.5, -0.8):
            box(((a + b) / 2, y, h + dz), (abs(b - a), 0.02, 0.02), flatmat('#222222', 0.0))

def camera_fixed(loc, target, lens):
    bpy.ops.object.camera_add(location=loc); cam = bpy.context.object; bpy.context.scene.camera = cam
    t = empty(target); c = cam.constraints.new('TRACK_TO'); c.target = t
    c.track_axis = 'TRACK_NEGATIVE_Z'; c.up_axis = 'UP_Y'
    cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 42.7; cam.data.lens = lens
    return cam

SETS = {}
def plate(name):
    def deco(fn): SETS[name] = fn; return fn
    return deco

# ---------------------------------------------------------------- Hiroshima street, morning
@plate('street')
def p_street(light):
    world_sky('#0c55d0', '#bfe3ff', cover=0.5, scale=2.3)
    SUN = (35, 0, -40); sun(SUN, 5.0, '#ffd9a0', angle=2)
    box((0, 30, -0.05), (300, 300, 0.1), noisemat('#b59a72', '#cdb68e', 30, name='dirt', bump=0.7))
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.06); peb = bpy.context.object
    setmat(peb, noisemat('#8a7a62', '#a89878', 30, name='peb')); scatter(peb, 300, ((-6, 6), (-6, 14)), 0.01, seed=2)
    for side in (-1, 1):
        for k in range(9):
            jhouse(side * (5.2 + (k % 2) * 0.4), -2 + k * 4.4, 4, 4, 3 + (k % 3) * 0.6, seed=k,
                   wall=['#e9dcc0', '#e3d2ad', '#efe4cc'][k % 3], rotz=R(-90 * side))
    pole_line([-3.6] + [-3.6] * 0, -3) if False else None
    pole_line((-3.4, -3.4), 0) if False else None
    for k in range(6): cyl((3.4, -1 + k * 7, 3.5), 0.12, 7, flatmat('#5a3e26', 0.15), ol=0.02); box((3.4, -1 + k * 7, 6.5), (1.4, 0.12, 0.12), flatmat('#5a3e26', 0.15))
    for k in range(5): box((3.4, 2.5 + k * 7, 6.2), (0.02, 7, 0.02), flatmat('#222222', 0.0)); box((3.1, 2.5 + k * 7, 6.4), (0.02, 7, 0.02), flatmat('#222222', 0.0))
    # far city + mountains at the end of the street
    rnd = random.Random(4)
    for k in range(30): box((rnd.uniform(-14, 14), rnd.uniform(48, 60), 2), (rnd.uniform(1.5, 3), 2, rnd.uniform(2, 6)), flatmat('#c9c2b4', 0.3))
    for k, (x, h) in enumerate(((-30, 14), (-12, 10), (8, 16), (28, 12))):
        bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=22, radius2=2, depth=h, location=(x, 95, h / 2))
        m_ = bpy.context.object; setmat(m_, noisemat('#5f8f6a', '#7aa884', 3, name='mount', bump=0.1))
    # bicycle + baskets
    for k in range(3): box((-2.6, 3 + k * 0.7, 0.3), (0.5, 0.5, 0.6), noisemat('#9b7a4e', '#b8925e', 10, name='basket'), ol=0.02)
    actor_slot('YAMA', 0.4, 0.0, 2.3, SUN)
    actor_slot('WORKER0', -2.0, 6.0, 2.2, SUN); actor_slot('WORKER1', 2.0, 9.5, 2.2, SUN)
    return camera_fixed((0.6, -6.5, 1.8), (0.2, 6, 2.4), 22)

# ---------------------------------------------------------------- shipyard with an oil tanker
@plate('shipyard')
def p_shipyard(light):
    world_sky('#0c55d0', '#bfe3ff', cover=0.55, scale=2.0)
    SUN = (45, 0, -30); sun(SUN, 5.0, '#ffd9a0', angle=2)
    box((0, -5, -0.05), (200, 30, 0.1), noisemat('#8d8980', '#a3a199', 40, name='quay', bump=0.7))
    box((0, 30, -1.2), (300, 40, 0.1), noisemat('#2f6fae', '#3f86c4', 3, name='harbour', bump=0.3))
    # tanker hull: long dark hull, red underside, white superstructure
    hull = box((2, 14, 3.5), (30, 8, 7), flatmat('#2b2f36', 0.2), ol=0.08, bevel=0.6)
    box((2, 14, 0.6), (30.2, 8.2, 1.4), flatmat('#a8322a', 0.3))
    box((12, 14, 9.0), (6, 6, 4), flatmat('#f2efe6', 0.3), ol=0.06); box((12, 14, 11.6), (4, 4, 1.4), flatmat('#f2efe6', 0.3), ol=0.05)
    cyl((10, 14, 13), 0.8, 3, flatmat('#c8312c', 0.3), ol=0.04)
    for k in range(8): box((9.5 + (k % 4) * 1.3, 10.95, 9.5 - (k // 4) * 1.2), (0.6, 0.05, 0.5), flatmat('#5c9ad6', 0.4))
    # scaffolds + crane
    for k in range(7): box((-12 + k * 4, 9.5, 4), (0.15, 0.15, 8), flatmat('#7a5a3a', 0.15), ol=0.02)
    for z in (2.5, 5, 7.5): box((0, 9.5, z), (28, 0.15, 0.15), flatmat('#7a5a3a', 0.15))
    box((-10, 6, 9), (0.6, 0.6, 18), flatmat('#e0b23a', 0.3), ol=0.04); box((-4, 6, 17.8), (14, 0.5, 0.6), flatmat('#e0b23a', 0.3), ol=0.04)
    box((2, 6, 13), (0.05, 0.05, 9), flatmat('#222222', 0.0)); box((2, 6, 8.4), (1.2, 1.2, 0.5), flatmat('#555a60', 0.2), ol=0.02)
    box((-5, -0.5, 1.4), (4.5, 0.2, 1.4), flatmat('#f2efe6', 0.4), ol=0.03)
    text3d('SHIPYARD  No.2', (-5, -0.62, 1.4), 0.55, flatmat('#1f3f7a', 0.6), font=BOLD)
    for k in range(4): cyl((4 + k * 1.1, -2.5, 0.6), 0.5, 1.2, flatmat(['#c8462c', '#2f5fa8', '#e0b23a', '#3a7a3a'][k], 0.3), ol=0.03)
    actor_slot('YAMA', 0.3, -2.4, 2.3, SUN)
    actor_slot('WORKER2', -3.2, 1.5, 2.2, SUN); actor_slot('WORKER0', 3.2, 3.0, 2.2, SUN)
    return camera_fixed((0.5, -9.5, 1.7), (0.5, 6, 3.6), 22)

# ---------------------------------------------------------------- drafting office, last day
@plate('drafting')
def p_drafting(light):
    world_sky('#bfe3ff', '#bfe3ff', cover=0.0, strength=1.2)
    box((0, 0, -0.05), (30, 30, 0.1), noisemat('#8a5f3b', '#a8744a', 6, name='floorwood', bump=0.4))
    box((0, 6, 4), (30, 0.3, 8), noisemat('#e9dcc0', '#dccca9', 4, name='offwall', bump=0.1))
    box((-6, 0, 4), (0.3, 30, 8), noisemat('#e9dcc0', '#dccca9', 4, name='offwall'))
    # window with sun
    box((2.8, 5.82, 3.6), (3.4, 0.1, 2.6), flatmat('#cfeaff', 1.8), ol=0.04)
    for k in (-1, 0, 1): box((2.8 + k * 1.1, 5.75, 3.6), (0.08, 0.1, 2.6), flatmat('#5a3e26', 0.1))
    area((2.8, 4.5, 3.8), 600, 3, '#fff1d6', rot=(-90, 0, 0)); sun((40, 0, 160), 2.5, '#ffe2b0')
    point((-2, -2, 5), 400, '#ffe3b0', r=0.8)
    # drafting table with a tanker blueprint
    root = empty((-1.4, 2.6, 0))
    for x in (-1.1, 1.1): box((x, 0, 0.55), (0.1, 0.1, 1.1), flatmat('#5a3e26', 0.1), parent=root)
    t = box((0, 0, 1.25), (2.8, 1.8, 0.08), flatmat('#2c64b8', 0.6), parent=root, ol=0.03)
    t.rotation_euler = (R(-28), 0, 0)
    for k in range(3): box((-0.8 + k * 0.5, -0.35, 1.38), (0.35, 0.03, 0.04), flatmat('#ffffff', 1.0), parent=root, rot=(R(-28), 0, 0))
    box((0.1, 0.1, 1.4), (1.9, 0.02, 0.32), flatmat('#ffffff', 0.9), parent=root, rot=(R(-28), 0, 0))
    # calendar "AUG 6"
    cal = empty((-3.6, 5.8, 3.8))
    box((0, 0, 0), (1.3, 0.05, 1.6), flatmat('#f8f5ee', 0.4), parent=cal, ol=0.02)
    box((0, -0.03, 0.6), (1.3, 0.05, 0.4), flatmat('#c8312c', 0.4), parent=cal)
    text3d('AUG', (0, -0.08, 0.58), 0.28, flatmat('#ffffff', 0.8), parent=cal, font=BOLD)
    text3d('6', (0, -0.08, -0.15), 0.8, flatmat('#1a1a1a', 0.3), parent=cal, font=BOLD)
    text3d('1945', (0, -0.08, -0.62), 0.2, flatmat('#1a1a1a', 0.3), parent=cal, font=BOLD)
    # packed suitcase + hat stand + shelves
    box((2.2, -0.6, 0.35), (1.1, 0.4, 0.7), flatmat('#8a4b2a', 0.3), ol=0.03, bevel=0.06)
    box((2.2, -0.82, 0.78), (0.4, 0.05, 0.1), flatmat('#e0b23a', 0.5))
    for k in range(4): box((-5.7, 1.5 + k * 0.01, 1 + k * 1.1), (0.4, 3, 0.08), flatmat('#6b4423', 0.2), ol=0.02)
    rnd = random.Random(1)
    for k in range(18): box((-5.6, 0.3 + (k % 6) * 0.45, 1.25 + (k // 6) * 1.1), (0.3, 0.15, 0.4), flatmat(rnd.choice(['#c8312c', '#2f5fa8', '#e0b23a', '#3a7a3a', '#f2efe6']), 0.3))
    actor_slot('YAMA', 0.6, 0.6, 2.3, (40, 0, 160))
    return camera_fixed((0.2, -6.2, 1.8), (-0.6, 2.5, 1.9), 22)

# ---------------------------------------------------------------- train station at dusk
@plate('station')
def p_station(light):
    world_sky('#3b2a7b', '#ff9a5d', cloud='#ffc9a8', cover=0.5, scale=2.2, strength=1.0)
    SUN = (10, 0, 150); sun(SUN, 2.5, '#ffb070', angle=4)
    area((0, -8, 4), 500, 8, '#ffd9b0', rot=(70, 0, 0))
    box((0, 0, 0.5), (60, 6, 1.0), noisemat('#8d8980', '#a3a199', 40, name='platform', bump=0.6), ol=0.04)
    box((0, 2.8, 1.01), (60, 0.3, 0.02), flatmat('#f2c230', 0.5))
    box((0, 8, -0.05), (200, 10, 0.1), noisemat('#6e5a46', '#8a735a', 30, name='ballast', bump=0.8))
    for k in range(-20, 21): box((k * 1.2, 7, 0.05), (0.3, 3.4, 0.12), flatmat('#5a3e26', 0.1))
    for dy in (6.2, 7.8): box((0, dy, 0.18), (80, 0.12, 0.14), flatmat('#9aa0a8', 0.4))
    # steam locomotive + carriages
    loco = empty((-6, 7, 0.4))
    cyl((0, 0, 2.2), 1.2, 6, flatmat('#1f2228', 0.15), rot=(0, R(90), 0), parent=loco, ol=0.05)
    box((-3.8, 0, 2.4), (2.4, 2.6, 3.2), flatmat('#1f2228', 0.15), parent=loco, ol=0.05)
    box((-3.8, -1.31, 2.8), (1.0, 0.05, 0.8), flatmat('#ffcf87', 1.6), parent=loco)
    cyl((2.2, 0, 3.9), 0.35, 1.2, flatmat('#1f2228', 0.15), parent=loco, ol=0.03)
    cyl((3.0, 0, 2.2), 1.22, 0.2, flatmat('#c8312c', 0.4), rot=(0, R(90), 0), parent=loco)
    for x in (-2.2, -0.6, 1.0, 2.4): cyl((x, -1.25, 0.8), 0.6 if abs(x) < 2 else 0.4, 0.15, flatmat('#c8312c', 0.4), rot=(R(90), 0, 0), parent=loco, ol=0.03)
    sphere((3.15, 0, 2.6), 0.25, flatmat('#fff3c4', 3.0), parent=loco)
    for k in range(3):
        cx = 4.5 + k * 7.5
        box((cx, 7, 2.3), (7, 2.6, 3.0), flatmat('#5a2a22', 0.2), ol=0.05, bevel=0.15)
        box((cx, 7, 3.9), (7.1, 2.7, 0.3), flatmat('#2b2b30', 0.1))
        for q in range(5): box((cx - 2.8 + q * 1.4, 5.68, 2.6), (0.9, 0.05, 0.8), flatmat('#ffcf87', 1.4))
    box((-2, 1.5, 3.6), (3.4, 0.15, 0.9), flatmat('#f2efe6', 0.5), ol=0.03)
    cyl((-3.4, 1.5, 2.3), 0.08, 2.6, flatmat('#33363c', 0.1)); cyl((-0.6, 1.5, 2.3), 0.08, 2.6, flatmat('#33363c', 0.1))
    text3d('NAGASAKI', (-2, 1.4, 3.6), 0.6, flatmat('#1f3f7a', 0.6), font=BOLD)
    for x in (-8, 0, 8):
        cyl((x, -1.5, 3), 0.08, 4, flatmat('#33363c', 0.1), ol=0.02); sphere((x, -1.5, 5.1), 0.3, flatmat('#fff1c4', 2.5), ol=0.02)
        point((x, -1.5, 4.8), 200, '#ffd9a0', r=0.4)
    actor_slot('YAMA_BAND', 0.2, -0.6, 2.3, SUN)
    actor_slot('WORKER1', -2.6, 1.2, 2.2, SUN); actor_slot('WORKER3', 2.8, 1.6, 2.2, SUN)
    return camera_fixed((0.3, -7.5, 2.6), (0.2, 4, 2.6), 22)

# ---------------------------------------------------------------- Nagasaki office (normal / flash light states)
@plate('office')
def p_office(light):
    flash = light == 'flash'
    world_sky('#ffffff' if flash else '#bfe3ff', '#ffffff' if flash else '#dff0ff', cover=0.0, strength=4.0 if flash else 1.2)
    box((0, 0, -0.05), (30, 30, 0.1), noisemat('#7a5a3a', '#94704a', 8, name='ofloor', bump=0.4))
    wall = box((0, 6, 4), (30, 0.3, 8), noisemat('#d8cfb8', '#cbbf9f', 4, name='owall', bump=0.1))
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 6, 3.6)); cut = bpy.context.object; cut.scale = (5.2, 1, 3.0)
    bo = wall.modifiers.new('cut', 'BOOLEAN'); bo.object = cut; bo.operation = 'DIFFERENCE'; cut.hide_render = True
    for k in (-2, -1, 0, 1, 2): box((k * 1.3, 5.95, 3.6), (0.1, 0.2, 3.0), flatmat('#4a3420', 0.1))
    box((0, 5.95, 3.6), (5.2, 0.2, 0.1), flatmat('#4a3420', 0.1))
    # city and hills outside
    rnd = random.Random(8)
    for k in range(40): box((rnd.uniform(-20, 20), rnd.uniform(18, 40), 1.5), (rnd.uniform(1, 2.5), 2, rnd.uniform(1.5, 5)), flatmat(rnd.choice(['#d9cdb4', '#c9bca0', '#e3d6bd']), 0.3))
    for k, (x, h) in enumerate(((-25, 16), (-5, 12), (18, 18))):
        bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=24, radius2=3, depth=h, location=(x, 70, h / 2 - 2))
        m_ = bpy.context.object; setmat(m_, noisemat('#5f8f6a', '#7aa884', 3, name='mount', bump=0.1))
    if flash:
        sun((5, 0, 180), 30, '#ffffff', angle=8); area((0, 9, 4), 6000, 8, '#ffffff', rot=(90, 0, 0))
    else:
        sun((40, 0, 170), 3.0, '#ffe2b0'); area((0, 4.5, 3.8), 500, 4, '#fff1d6', rot=(-90, 0, 0))
        point((0, -2, 6), 300, '#ffe3b0', r=0.8)
    # filing cabinets, a fan, a map on the wall
    for x in (-4.6, -3.7): box((x, 5.3, 1.1), (0.8, 0.8, 2.2), flatmat('#6f7a6a', 0.2), ol=0.03)
    box((4.2, 5.8, 4.2), (1.8, 0.05, 1.3), flatmat('#e8d8a8', 0.4), ol=0.02)
    # the boss's desk (foreground overlay so the boss stands behind it)
    desk = box((1.3, 1.0, 0.55), (3.2, 1.4, 1.1), noisemat('#5a3a22', '#6e4a2e', 6, name='desk', bump=0.3), ol=0.04)
    paper = box((1.0, 0.8, 1.13), (1.0, 0.7, 0.03), flatmat('#f6f1e4', 0.5), rot=(0, 0, R(-8)), ol=0.01)
    lamp = cyl((2.5, 1.1, 1.4), 0.08, 0.6, flatmat('#2f5f3a', 0.2), ol=0.01); shade_ = sphere((2.5, 1.0, 1.75), 0.3, flatmat('#2f5f3a', 0.2), scale=(1, 1, 0.5), ol=0.02)
    FG.extend([desk, paper, lamp, shade_])
    actor_slot('BOSS', 1.3, 2.0, 2.3, (40, 0, 170), behind_fg=True)
    actor_slot('YAMA_BAND', -1.4, -0.2, 2.3, (40, 0, 170))
    return camera_fixed((0.0, -6.6, 1.8), (0.0, 3.0, 2.3), 22)

# ---------------------------------------------------------------- home: wife and baby son alive
@plate('home')
def p_home(light):
    world_sky('#5a86c0', '#e8d9c0', cover=0.4, scale=2.0, strength=0.9)
    SUN = (30, 0, -40); sun(SUN, 3.5, '#ffd0a0', angle=3)
    box((0, 20, -0.05), (300, 300, 0.1), noisemat('#9f8a6a', '#b8a27e', 25, name='yard', bump=0.6))
    jhouse(0, 6, 7, 5, 3.4, broken=True)
    jhouse(-9, 10, 5, 5, 3.0, broken=True); jhouse(9, 11, 5, 5, 3.2)
    rnd = random.Random(3)
    for k in range(14): box((rnd.uniform(-6, 6), rnd.uniform(2.5, 4), 0.1), (rnd.uniform(0.3, 1.2), 0.15, 0.15), flatmat('#6b4423', 0.1), rot=(0, 0, rnd.uniform(0, 3)), ol=0.01)
    for k in range(6): box((rnd.uniform(-5, 5), rnd.uniform(2, 4), 0.08), (0.5, 0.5, 0.05), flatmat('#3d4a5c', 0.1), rot=(0, 0, rnd.uniform(0, 3)))
    cyl((-4.5, 1, 1.5), 0.25, 3, flatmat('#6b4423', 0.2), ol=0.03)
    for q in range(3): sphere((-4.5 + rnd.uniform(-0.6, 0.6), 1, 3.4 + q * 0.5), 1.2 - q * 0.25, noisemat('#2f7a2e', '#4fa840', 4, name='leaf'), ol=0.04, seg=16)
    actor_slot('WIFE', 0.9, 0.2, 2.25, SUN)
    actor_slot('YAMA_BAND', -0.9, 0.0, 2.3, SUN)
    return camera_fixed((0.0, -6.2, 1.8), (0.0, 3, 2.1), 22)

# ---------------------------------------------------------------- peace memorial, later life
@plate('memorial')
def p_memorial(light):
    world_sky('#0c55d0', '#bfe3ff', cover=0.5, scale=2.2)
    SUN = (40, 0, -35); sun(SUN, 4.8, '#ffdca8', angle=2)
    box((0, 20, -0.05), (300, 300, 0.1), noisemat('#4f9a3a', '#86c95c', 6, name='grass', bump=0.4))
    box((0, 0, 0.02), (6, 40, 0.06), noisemat('#c9bfae', '#ddd4c4', 20, name='path', bump=0.4))
    # stone monument + podium + microphone
    box((0, 9, 2.5), (3.2, 1.2, 5), noisemat('#9a968d', '#b4b0a6', 10, name='stone', bump=0.5), ol=0.05)
    box((0, 9, 5.2), (4.0, 1.6, 0.4), noisemat('#9a968d', '#b4b0a6', 10, name='stone'), ol=0.04)
    box((0, 8.38, 2.8), (2.2, 0.05, 1.2), flatmat('#2b2b30', 0.1))
    text3d('PEACE', (0, 8.33, 2.8), 0.6, flatmat('#e8c64a', 0.8), font=BOLD)
    box((1.6, -0.2, 0.6), (1.0, 0.7, 1.2), noisemat('#6b4423', '#8a5a2e', 6, name='podium'), ol=0.03)
    cyl((1.6, -0.25, 1.45), 0.03, 0.5, flatmat('#222222', 0.1)); sphere((1.55, -0.3, 1.72), 0.08, flatmat('#333333', 0.2), ol=0.01)
    FG.append(bpy.data.objects[-1]) if False else None
    # strings of paper cranes in many colours + cherry trees
    rnd = random.Random(5); cols = ['#e8342c', '#f2b632', '#3a8fd6', '#3aa860', '#c8607a', '#7a4fb0', '#ff7a1a']
    for s_ in range(8):
        x = -4.6 + s_ * 1.3
        for q in range(9):
            bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.12, depth=0.16, location=(x + rnd.uniform(-0.05, 0.05), 6.2, 4.2 - q * 0.36))
            cr = bpy.context.object; setmat(cr, flatmat(rnd.choice(cols), 0.5))
        box((x, 6.2, 2.75), (0.01, 0.01, 3.2), flatmat('#ffffff', 0.5))
    box((0, 6.2, 4.4), (11, 0.05, 0.05), flatmat('#6b4423', 0.2))
    for (x, y) in ((-6, 12), (6.5, 13), (-10, 20), (11, 22)):
        cyl((x, y, 1.6), 0.3, 3.2, flatmat('#5a3e26', 0.2), ol=0.03)
        for q in range(4): sphere((x + rnd.uniform(-1.2, 1.2), y, 3.8 + rnd.uniform(0, 1.4)), rnd.uniform(1.1, 1.7), noisemat('#f2a6c0', '#ffc9da', 6, name='blossom'), ol=0.04, seg=16)
    actor_slot('OLD', 0.6, 0.2, 2.25, SUN)
    return camera_fixed((0.2, -6.4, 1.7), (0.3, 4, 2.2), 22)

# ----------------------------------------------------------------
ACTOR_SPECS.update({'WORKER0': None, 'WORKER1': None, 'WORKER2': None, 'WORKER3': None})

if __name__ == '__main__':
    import cast
    for k in range(4): ACTOR_SPECS[f'WORKER{k}'] = cast.WORKERS[k]
    ACTOR_SPECS.update({'YAMA': cast.YAMA, 'YAMA_BAND': cast.YAMA_BAND, 'BOSS': cast.BOSS, 'WIFE': cast.WIFE, 'OLD': cast.OLD})
    name = sys.argv[1]; light = sys.argv[2] if len(sys.argv) > 2 else ''
    L.RES = (PW, PH)
    s = reset(int(os.environ.get('SAMPLES', 18)))
    s.render.resolution_x, s.render.resolution_y = PW, PH
    s.view_settings.exposure = 0.1
    cam = SETS[name](light)
    s.frame_set(1); bpy.context.view_layer.update()
    os.makedirs('plates', exist_ok=True)
    tag = name + ('_' + light if light else '')
    # actor screen positions (feet and head top) in plate pixels
    meta = {}
    for (an, (x, y), h, behind) in ACTORS:
        f = world_to_camera_view(s, cam, Vector((x, y, 0))); t = world_to_camera_view(s, cam, Vector((x, y, h)))
        meta[an] = dict(feet=[f.x * PW, (1 - f.y) * PH], top=[t.x * PW, (1 - t.y) * PH], behind_fg=behind, depth=f.z)
    json.dump(dict(actors=meta, size=[PW, PH]), open(f'plates/{name}.json', 'w'), indent=1)
    s.render.filepath = f'plates/{tag}.png'; bpy.ops.render.render(write_still=True)
    if FG:   # foreground overlay: only FG objects, transparent film
        keep = set(FG) | {o for o in bpy.data.objects if o.type in ('LIGHT', 'CAMERA')} | {o for f_ in FG for o in f_.children_recursive}
        for o in bpy.data.objects:
            if o not in keep and o.type == 'MESH': o.hide_render = True
        s.render.film_transparent = True
        s.render.filepath = f'plates/{tag}_fg.png'; bpy.ops.render.render(write_still=True)
