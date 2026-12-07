"""One test frame with the checker's fixes: the tank burst, reacting scientists, effects, richer lab, full size."""
import sys, os, json, math
os.chdir(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, '.')
import bpy
from bpy_extras.object_utils import world_to_camera_view
import lib3d as L
L.RES = (1080, 1920)
import scenes_v2 as S
from lib3d import *
R = math.radians
S.SCI_A = dict(body='#f4f4f2', outfit='labcoat', glasses=True, mustache=True, eyes='round', mouth='o', sweat=True,
               arm_l='raise', arm_r='raise', shake=True)
S.SCI_B = dict(body='#f4f4f2', outfit='labcoat', hat='cap', hatcol='#2f5fa8', eyes='round', mouth='open', sweat=True,
               hat_fly=(140, -280, 0.7), arm_r='raise', facing=-1)
s = reset(20); s.render.resolution_x, s.render.resolution_y = 1080, 1920
L.CHARS.clear()
S.b_tank()
# richer, warmer lab: recolour floor/wall, add warm practicals
def recolor(name, c1, c2):
    m = bpy.data.materials.get(name)
    if not m: return
    for n in m.node_tree.nodes:
        if n.type == 'VALTORGB': n.color_ramp.elements[0].color = hexcol(c1); n.color_ramp.elements[1].color = hexcol(c2)
recolor('tfloor', '#8a6a4a', '#a8865e'); recolor('twall', '#1f5f6e', '#2a7585')
for x in (-9, 9): point((x, -2, 6), 900, '#ffc27a', r=0.8)
for k in range(5):   # crates and barrels along the wall
    box((-11 + k * 1.3, 10, 0.5), (1.1, 1.1, 1.0), noisemat('#9b6a3a', '#b98a52', 8, name='crate'), ol=0.03)
    cyl((9 + k * 1.1, 10, 0.7), 0.5, 1.4, flatmat('#c8462c', 0.3), ol=0.03)
# high factory windows letting daylight in, posters, a danger sign, hazard stripes, puddles
box((0, 22.2, 25), (90, 0.5, 50), noisemat('#1f5f6e', '#2a7585', 4, name='twall2', bump=0.2))
for k in range(-3, 4):
    box((k * 4.6, 21.8, 15.5), (3.4, 0.2, 5.5), flatmat('#bfe6ff', 1.8), ol=0.04)
    for q in (-1, 0, 1): box((k * 4.6 + q * 0.85, 21.7, 15.5), (0.12, 0.3, 5.5), flatmat('#2b3a44', 0.1))
    box((k * 4.6, 21.7, 14.4), (3.4, 0.3, 0.12), flatmat('#2b3a44', 0.1))
for k in range(-4, 5):   # roof trusses
    box((k * 5, 8, 20), (0.5, 30, 0.8), flatmat('#3a3f48', 0.2), ol=0.03)
    box((k * 5, 8, 19.2), (0.2, 30, 0.2), flatmat('#3a3f48', 0.2))
box((0, 8, 21), (90, 40, 0.5), flatmat('#2e333c', 0.1))
for k in range(-3, 4): sphere((k * 5, 2, 18.5), 0.5, flatmat('#fff1c4', 2.5)); point((k * 5, 2, 17.8), 700, '#ffe3b0', r=0.6)
area((0, 18, 11), 3000, 18, '#dff2ff', rot=(-70, 0, 0))
box((-9.5, 21.5, 5.5), (2.6, 0.1, 3.4), flatmat('#e8c64a', 0.4), ol=0.03)
text3d('DANGER', (-9.5, 21.4, 6.3), 0.7, flatmat('#c8312c', 0.6), font=S.BOLD)
text3d('HIGH PRESSURE', (-9.5, 21.4, 5.2), 0.42, flatmat('#1a1a1a', 0.3), font=S.BOLD)
for k in range(14):
    box((-7.0 + k * 1.05, 1.85, 0.75), (0.5, 0.05, 0.3), flatmat('#f2c230' if k % 2 else '#1a1a1a', 0.4), rot=(0, R(30), 0))
for (x, y, r) in ((-2.0, -2.0, 1.4), (1.5, -3.2, 1.0), (3.6, -1.6, 0.8), (-4.2, -3.6, 0.7)):
    sphere((x, y, 0.0), r, mat('#5aa9e6', 0.05, name='puddle'), scale=(1.5, 1, 0.012), seg=24)
enable_actors()
t = S.T_BURST + 0.25; f = F(t); s.frame_set(f)
# new camera: low, the startled scientists in front, the bursting tank behind
bpy.ops.object.camera_add(location=(0.0, -10.4, 2.1)); cam = bpy.context.object; s.camera = cam
tg = empty((0.0, 0, 3.3)); c = cam.constraints.new('TRACK_TO'); c.target = tg
c.track_axis = 'TRACK_NEGATIVE_Z'; c.up_axis = 'UP_Y'
cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 42.7; cam.data.lens = 20
s.frame_set(f); s.frame_set(f)
bpy.context.view_layer.update()
pts = {'burst': (S.WX3, 3.4, 3.1), 'gauge': (-2.6, 1.0, 7.6), 'pipeL': (-5, 1.0, 7.6), 'pipeR': (5, 1.0, 7.6), 'tankTL': (-7.4, 1.8, 5.9)}
out = {k: list(world_to_camera_view(s, cam, Vector(v)))[:2] for k, v in pts.items()}
json.dump(out, open('/tmp/fix_pts.json', 'w'))
s.render.filepath = '/tmp/fix_raw.png'
bpy.ops.render.render(write_still=True)
