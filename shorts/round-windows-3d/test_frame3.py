"""Style test v2: 2D cut-out characters inside a detailed 3D airport (reference technique)."""
import sys, math, random, os
os.chdir(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, '.')
import bpy
import lib3d as L, char2d
from lib3d import *
R = math.radians
char2d.draw('/tmp/tc_a.png', body='#e8a02a', outfit='coat', coat2='#c26a17', hat='fedora', eyes='dot', brows='up', mouth='open', look=0.5)
char2d.draw('/tmp/tc_b.png', body='#2f9e93', outfit='overalls', hat='cap', hatcol='#d23a2c', eyes='round', brows='flat',
            mouth='line', arm_r='point', look=-0.4, facing=-1)
s = reset(24); s.render.resolution_x, s.render.resolution_y = 720, 1280
world_sky('#0c55d0', '#a8d6fb', cover=0.55, scale=2.4)
SUN = (42, 6, -32)
sun(SUN, 5.2, '#ffdca8', angle=2.0)
# concrete apron made of slabs with seams
rnd = random.Random(2)
for i in range(-8, 9):
    for j in range(-4, 6):
        c = rnd.choice(['#9a968d', '#938f86', '#a19d94', '#8d8980'])
        box((i * 4, j * 4, -0.05), (3.94, 3.94, 0.1), noisemat(c, '#a3a199', 90, name='slab' + c, bump=0.8))
box((0, 0, -0.12), (200, 200, 0.1), flatmat('#2a2b2f', 0.0))
for k in range(14):   # oil stains / tyre marks
    sphere((rnd.uniform(-8, 8), rnd.uniform(-3, 4), 0.0), rnd.uniform(0.2, 0.5), mat('#8b857a', 0.9), scale=(1.6, 1, 0.01), seg=16)
for k in range(10):   # cracks
    x0, y0 = rnd.uniform(-6, 6), rnd.uniform(-3, 3)
    for q in range(4):
        box((x0 + q * 0.25, y0 + rnd.uniform(-0.08, 0.08), 0.005), (0.3, 0.012, 0.002), mat('#6f6a60', 0.9), rot=(0, 0, rnd.uniform(-0.6, 0.6)))
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.05); peb = bpy.context.object; setmat(peb, noisemat('#8a857c', '#b4ad9f', 30, name='pebble'))
scatter(peb, 260, ((-7, 7), (-3.4, 3.0)), 0.01, seed=4, scale=(0.4, 1.3))
bpy.ops.mesh.primitive_cone_add(vertices=5, radius1=0.06, radius2=0.0, depth=0.18); tuft = bpy.context.object; setmat(tuft, flatmat('#5f9e3c', 0.3))
for k in range(-8, 9):
    for j in (-2.0, 2.0):
        scatter(tuft, 3, ((k * 4 - 1.9, k * 4 - 1.7), (j - 0.05, j + 0.05)), 0.07, seed=k * 7 + int(j), scale=(0.7, 1.4))
for k in range(-10, 11):
    box((k * 3.2, 1.6, 0.01), (1.8, 0.25, 0.02), flatmat('#f5f1e6', 0.4))
box((0, -2.2, 0.01), (60, 0.25, 0.02), flatmat('#f2c230', 0.5))
box((0, 45, -0.04), (300, 50, 0.1), noisemat('#4f9a3a', '#86c95c', 5, name='grass', bump=0.4))
# terminal with sign, windows, columns, rooftop details; tower
box((-6, 24, 3.6), (30, 6, 7.2), noisemat('#eadcc0', '#dccca9', 3, name='wall', bump=0.1), ol=0.05)
box((-6, 24, 7.4), (31, 6.4, 0.5), flatmat('#c9b48e', 0.2), ol=0.04)
box((-6, 20.85, 6.0), (15, 0.3, 1.9), flatmat('#1f4f9a', 0.35), ol=0.04)
text3d('LONDON AIRPORT', (-6, 20.65, 6.0), 1.15, flatmat('#ffffff', 0.9), font='/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf')
for k in range(11):
    box((-19 + k * 2.6, 20.9, 2.6), (1.6, 0.15, 2.4), flatmat('#4f8fd0', 0.45), ol=0.02)
    box((-20.3 + k * 2.6, 20.8, 2.6), (0.35, 0.3, 5.2), flatmat('#f3ead6', 0.2))
cyl((14, 24, 7), 1.3, 14, noisemat('#eadcc0', '#dccca9', 3, name='wall'), ol=0.05)
cyl((14, 24, 14.8), 2.5, 1.8, flatmat('#3d7bc4', 0.45), ol=0.05)
cyl((14, 24, 16.0), 2.7, 0.5, flatmat('#d9d2c2', 0.2), ol=0.04)
import clouds2d
for k in range(4): clouds2d.draw(f'/tmp/cl_{k}.png', seed=k)

for k in range(10):
    x = -40 + k * 9 + rnd.uniform(-2, 2)
    cyl((x, 32, 1.4), 0.3, 2.8, flatmat('#6b4423', 0.3), ol=0.03)
    for q in range(3): sphere((x + rnd.uniform(-0.8, 0.8), 32, 3.6 + q * 0.7), 1.6 - q * 0.3, noisemat('#2f7a2e', '#4fa840', 4, name='leaf'), ol=0.05, seg=16)
# props: baggage cart + cones
box((3.9, -0.2, 0.55), (2.2, 1.2, 0.12), flatmat('#2f5fa8', 0.3), ol=0.03)
for (dx, dy) in ((-0.9, -0.5), (0.9, -0.5), (-0.9, 0.5), (0.9, 0.5)):
    cyl((3.9 + dx, -0.2 + dy, 0.25), 0.22, 0.12, flatmat('#222222', 0.1), rot=(R(90), 0, 0), ol=0.02)
for k, col in enumerate(('#b5432c', '#e0b23a', '#6b8f3a')):
    box((3.4 + k * 0.6, -0.2, 0.95), (0.5, 0.8, 0.6), flatmat(col, 0.3), ol=0.03, bevel=0.05)
for x in (-4.5, 3.2):
    bpy.ops.mesh.primitive_cone_add(radius1=0.22, radius2=0.03, depth=0.7, location=(x, -1.6, 0.35))
    cn = bpy.context.object; setmat(cn, flatmat('#ff6a1a', 0.4)); outline(cn, 0.02)
airliner((0.5, 6.0, 2.6), 1.0)
prism([(5.2, 0), (6.6, 0), (5.6, 1.85), (5.0, 1.85)], 1.0, flatmat('#e6e6e6', 0.3), loc=(-1.0, 5.25, 0), ol=0.03)
# camera + the two 2D characters
CAM = (0.1, -4.0, 1.45)
billboard('/tmp/tc_a.png', (-0.72, -1.25, 0.0), 2.25, CAM[:2], SUN, name='pa')
billboard('/tmp/tc_b.png', (0.78, -0.75, 0.0), 2.15, CAM[:2], SUN, name='pb')

# ---- life + props, like the busy reference worlds
char2d.draw('/tmp/tc_c.png', body='#3a5fb8', outfit='vest', hat='cap', hatcol='#f2f2f2', eyes='dot', mouth='smile')
char2d.draw('/tmp/tc_d.png', body='#c8423a', outfit='coat', coat2='#9e2f28', hair='brown', eyes='dot', mouth='line', arm_r='raise')
char2d.draw('/tmp/tc_e.png', body='#f0c23a', outfit='overalls', hat='hardhat', eyes='dot', brows='angry', mouth='grit', legs='walk')
char2d.draw('/tmp/tc_f.png', body='#7a4fb0', outfit='coat', coat2='#5a3790', hat='fedora', hatcol='#2b2b33', eyes='smug', mouth='smirk')
for png, loc, hgt in (('/tmp/tc_c.png', (0.15, 5.5, 0), 2.2), ('/tmp/tc_d.png', (3.8, 4.2, 1.85), 2.2),
                      ('/tmp/tc_e.png', (2.6, 2.4, 0), 2.2), ('/tmp/tc_f.png', (-2.4, 4.2, 0), 2.2)):
    billboard(png, loc, hgt, CAM[:2], SUN, name='bg')
# fuel truck
box((-7.5, 2.5, 1.2), (3.4, 1.8, 1.6), flatmat('#e0b23a', 0.35), ol=0.04, bevel=0.08)
cyl((-9.6, 2.5, 1.2), 0.85, 1.6, flatmat('#d9d9d9', 0.3), rot=(0, R(90), 0), ol=0.04)
for x in (-8.6, -6.4):
    for y in (1.55, 3.45): cyl((x, y, 0.42), 0.42, 0.3, flatmat('#222222', 0.05), rot=(R(90), 0, 0), ol=0.03)
text3d('SHELL', (-7.5, 1.58, 1.3), 0.5, flatmat('#c8312c', 0.6), font='/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf') if False else None
# lamp posts with flags + a fence + windsock
for x in (-9, -3, 3, 9):
    cyl((x, 12, 2.6), 0.08, 5.2, flatmat('#33363c', 0.2), ol=0.02)
    sphere((x, 12, 5.25), 0.22, flatmat('#fff3c4', 1.2), ol=0.02)
for k in range(-14, 15):
    cyl((k * 1.4, 16, 0.6), 0.04, 1.2, flatmat('#9aa0a8', 0.2))
box((0, 16, 1.1), (40, 0.05, 0.05), flatmat('#9aa0a8', 0.2)); box((0, 16, 0.6), (40, 0.05, 0.05), flatmat('#9aa0a8', 0.2))
cyl((10.5, 13.5, 2.5), 0.06, 5, flatmat('#d9d9d9', 0.2), ol=0.02)
bpy.ops.mesh.primitive_cone_add(radius1=0.35, radius2=0.12, depth=1.6, location=(11.3, 13.5, 4.8), rotation=(0, R(80), 0))
ws = bpy.context.object; setmat(ws, flatmat('#ff6a1a', 0.5)); outline(ws, 0.02)
# luggage pile near camera on the right (foreground framing like the references)
for k, (dx, dz, col) in enumerate(((0, 0.3, '#8a4b2a'), (0.15, 0.85, '#2f5fa8'), (-0.1, 1.3, '#b5432c'))):
    box((2.6 + dx, -2.5, dz), (0.9, 0.55, 0.5 - k * 0.06), flatmat(col, 0.3), ol=0.03, bevel=0.05, rot=(0, 0, R(10 * k)))

bpy.ops.object.camera_add(location=CAM); cam = bpy.context.object; s.camera = cam
tgt = empty((0.05, 0, 1.8)); c = cam.constraints.new('TRACK_TO'); c.target = tgt
c.track_axis = 'TRACK_NEGATIVE_Z'; c.up_axis = 'UP_Y'
cam.rotation_mode = 'XYZ'
cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 42.7; cam.data.lens = 21
cam.data.dof.use_dof = True; cam.data.dof.focus_object = None; cam.data.dof.focus_distance = 2.6; cam.data.dof.aperture_fstop = 2.8
s.view_settings.look = 'None'
s.view_settings.exposure = 0.15
s.render.filepath = '/tmp/style_test2_raw.png'
bpy.ops.render.render(write_still=True)
