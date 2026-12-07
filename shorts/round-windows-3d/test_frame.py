"""One style-test frame in the reference look: 1950s airport, two passengers, the Comet behind."""
import sys, math, random, os
os.chdir(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, '.')
import bpy
import lib3d as L
from lib3d import *

R = math.radians
L.RES = (720, 1280)
s = reset(24)
s.render.resolution_x, s.render.resolution_y = 720, 1280
world_gradient('#1d6fe0', '#9fd4ff', '#bfe3ff', 1.15)
sun((48, 8, -38), 4.2, '#fff1d6', angle=3)

# textured ground: tarmac + grass verge + painted line
box((0, 0, -0.05), (300, 300, 0.1), noisemat('#4e5159', '#8a8d95', 22, name='tarmac', bump=0.6))
box((0, 40, 0.0), (300, 40, 0.1), noisemat('#4f9a3a', '#7cc25a', 6, name='grass'))
for k in range(-10, 11):
    box((k * 3.2, 1.6, 0.06), (1.8, 0.22, 0.02), flatmat('#f5f1e6', 0.4))
box((0, -6.5, 0.06), (60, 0.25, 0.02), flatmat('#f2c230', 0.5))
# terminal building with a big sign + control tower
box((-4, 24, 3.5), (30, 6, 7), flatmat('#e9dcc4', 0.25), ol=0.05)
box((-4, 20.9, 6.2), (14, 0.3, 1.8), flatmat('#1f4f9a', 0.35), ol=0.04)
text3d('LONDON AIRPORT', (-4, 20.7, 6.2), 1.1, flatmat('#ffffff', 0.9), font='/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf')
for k in range(12): box((-17 + k * 2.4, 20.95, 3.0), (1.4, 0.12, 1.9), flatmat('#5c9ad6', 0.4))
cyl((15, 23, 7), 1.3, 14, flatmat('#e9dcc4', 0.25), ol=0.05)
cyl((15, 23, 14.8), 2.4, 1.8, flatmat('#3d7bc4', 0.4), ol=0.05)
rnd = random.Random(3)
for k in range(10):
    cloud((rnd.uniform(-50, 50), rnd.uniform(60, 110), rnd.uniform(16, 40)), rnd.uniform(4, 7), seed=k)
for k in range(8):   # trees
    x = -30 + k * 8 + rnd.uniform(-2, 2)
    cyl((x, 30, 1.2), 0.25, 2.4, flatmat('#6b4423', 0.3))
    sphere((x, 30, 3.4), 1.8, flatmat('#3f8f3a', 0.35), ol=0.05, seg=16)

airliner((0.5, 5.0, 2.6), 1.0)
prism([(5.2, 0), (6.6, 0), (5.6, 1.85), (5.0, 1.85)], 1.0, flatmat('#e6e6e6', 0.3), loc=(-1.0, 4.25, 0), ol=0.03)

# the two passengers, big in frame
p1 = person2((-0.8, -1.4, 0.05), body='#e8862a', coat='#c25e17', hat='fedora', hatcol='#4a3426', hair='short',
             face_rot=R(14), look=(0.5, 0.1), details='buttons')
p2 = person2((0.95, -0.7, 0.05), body='#2f8f8c', hat='cap', hatcol='#d23a2c', hair='short', haircol='#3a2416',
             face_rot=R(-10), look=(-0.6, 0.6), details='straps')
p2['arm'].rotation_euler = (R(-20), R(-140), 0)     # pointing up at the plane
p1['mouth'].scale = (1.1, 0.3, 0.55)           # mid-word

# wide lens, low angle, close
bpy.ops.object.camera_add(location=(0.3, -5.0, 1.75)); cam = bpy.context.object; s.camera = cam
tgt = empty((0.2, 0, 1.75)); c = cam.constraints.new('TRACK_TO'); c.target = tgt
c.track_axis = 'TRACK_NEGATIVE_Z'; c.up_axis = 'UP_Y'
cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 42.7; cam.data.lens = 22
s.render.filepath = '/tmp/style_test_raw.png'
bpy.ops.render.render(write_still=True)
