"""One Rick's Clips-style test frame: an angry railroad worker on a canyon line (wide lens, low camera)."""
import sys, os, math, random, json
os.chdir(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, '.')
import bpy
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
import lib3d as L
from lib3d import *
import plates as P
R = math.radians
PW, PH = 1440, 2560
L.RES = (PW, PH); s = reset(20); s.render.resolution_x, s.render.resolution_y = PW, PH
world_sky('#1f6fe0', '#cfe9ff', cover=0.45, scale=2.4, strength=1.1)
SUN = (38, 0, -55); sun(SUN, 5.5, '#ffd8a0', angle=2)
# striped canyon rock: wave bands through a colour ramp
def banded(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = 0.9
    tc = nt.nodes.new('ShaderNodeNewGeometry'); wv = nt.nodes.new('ShaderNodeTexWave'); wv.wave_type = 'BANDS'; wv.bands_direction = 'Z'
    wv.inputs['Scale'].default_value = 0.12; wv.inputs['Distortion'].default_value = 3; wv.inputs['Detail'].default_value = 4
    nt.links.new(tc.outputs['Position'], wv.inputs['Vector'])
    rp = nt.nodes.new('ShaderNodeValToRGB'); cr = rp.color_ramp
    stops = [(0.0, '#7a2a3a'), (0.18, '#c8432a'), (0.35, '#f08a3a'), (0.5, '#ffc26a'), (0.62, '#e0602e'), (0.78, '#9a3a5a'), (1.0, '#5a2a6a')]
    cr.elements[0].position, cr.elements[0].color = stops[0][0], hexcol(stops[0][1])
    cr.elements[1].position, cr.elements[1].color = stops[-1][0], hexcol(stops[-1][1])
    for p_, c_ in stops[1:-1]: e = cr.elements.new(p_); e.color = hexcol(c_)
    nt.links.new(wv.outputs['Fac'], rp.inputs['Fac']); nt.links.new(rp.outputs[0], b.inputs['Base Color'])
    nt.links.new(rp.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 0.25
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.6
    nt.links.new(wv.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal'])
    return m
rock = banded('canyon')
wall = box((5.5, 40, 14), (3, 120, 28), rock, ol=0.0)
for k in range(6): box((4.2 + (k % 2) * 0.4, 6 + k * 14, 3 + k), (1.2, 6, 6 + k * 2), rock, rot=(0, 0, R(5 * k)))
box((-30, 60, 1), (40, 120, 2), rock)                                    # far mesa on the left
for k in range(3): box((-14 - k * 9, 90 + k * 6, 6 + k * 2), (8, 6, 12 + k * 4), rock)
box((0, 40, -0.06), (200, 200, 0.1), noisemat('#c87a4a', '#e09a62', 8, name='sand', bump=0.4))
# track: ballast bed, sleepers, rails
def gravel(name, cols, scale=34):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = 0.85
    vo = nt.nodes.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = scale * 0.25
    gp = nt.nodes.new('ShaderNodeNewGeometry'); nt.links.new(gp.outputs['Position'], vo.inputs['Vector'])
    rp = nt.nodes.new('ShaderNodeValToRGB'); cr = rp.color_ramp
    cr.elements[0].color = hexcol(cols[0]); cr.elements[1].color = hexcol(cols[-1])
    for i, c_ in enumerate(cols[1:-1]): e = cr.elements.new((i + 1) / (len(cols) - 1)); e.color = hexcol(c_)
    cr.interpolation = 'CONSTANT'
    nt.links.new(vo.outputs['Color'], rp.inputs['Fac']) if 'Color' in vo.outputs else None
    sep = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(vo.outputs['Color'], sep.inputs[0]); nt.links.new(sep.outputs[0], rp.inputs['Fac'])
    nt.links.new(rp.outputs[0], b.inputs['Base Color'])
    inv = nt.nodes.new('ShaderNodeMath'); inv.operation = 'POWER'; inv.inputs[1].default_value = 0.5
    nt.links.new(vo.outputs['Distance'], inv.inputs[0])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 1.0; bp.invert = True
    nt.links.new(inv.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal'])
    return m
GR = gravel('ballast', ['#6e6258', '#8a7a6a', '#a8927e', '#b05a3a', '#c8b098', '#7a5a48', '#d8c8b0'])
box((0, 40, 0.05), (3.6, 120, 0.25), GR)
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.07); st = bpy.context.object
setmat(st, noisemat('#8a7a6a', '#c0aa94', 30, name='stone')); scatter(st, 3200, ((-1.8, 1.8), (-5.5, 6)), 0.19, seed=3, scale=(0.6, 1.3)); scatter(st, 1500, ((-1.8, 1.8), (6, 16)), 0.19, seed=4, scale=(0.5, 1.0))
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.07); st2 = bpy.context.object
setmat(st2, noisemat('#b05a3a', '#d87a52', 30, name='stone2')); scatter(st2, 1400, ((-1.8, 1.8), (-5.5, 6)), 0.2, seed=7, scale=(0.6, 1.2))
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.07); st3 = bpy.context.object
setmat(st3, noisemat('#5a4e46', '#7a6a5e', 30, name='stone3')); scatter(st3, 1400, ((-1.8, 1.8), (-5.5, 6)), 0.19, seed=11, scale=(0.6, 1.2))
for k in range(-4, 160): box((0, k * 0.75, 0.22), (2.6, 0.28, 0.14), noisemat('#5a3e26', '#7a5636', 12, name='sleeper', bump=0.5), ol=0.01)
for x in (-0.72, 0.72):
    box((x, 50, 0.36), (0.09, 120, 0.16), mat('#b8bcc4', 0.25, name='rail'), ol=0.01)
    box((x, 50, 0.31), (0.16, 120, 0.04), mat('#6a6e74', 0.4, name='railfoot'))
for k in range(8): cyl((2.6, 4 + k * 12, 3.5), 0.1, 7, flatmat('#5a3e26', 0.15), ol=0.02); box((2.6, 4 + k * 12, 6.6), (1.4, 0.1, 0.1), flatmat('#5a3e26', 0.15))
for k in range(7): box((2.6, 10 + k * 12, 6.4), (0.02, 12, 0.02), flatmat('#222222', 0.0))
for k in range(5):   # cactus
    x, y = -3.2 - (k % 2) * 1.5, 6 + k * 9
    cyl((x, y, 0.8), 0.22, 1.6, flatmat('#3f8f3a', 0.3), ol=0.02); cyl((x + 0.3, y, 1.1), 0.12, 0.6, flatmat('#3f8f3a', 0.3), ol=0.02)
# the actors (shadows in the plate; cut-outs drawn after)
import cast
P.ACTOR_SPECS['ANGRY'] = dict(body='#e8b23a', outfit='vest', hat='cap', hatcol='#3a3a40', head_col='#8a4fc8', eyes='dot', brows='angry', mouth='grit', arm_r='point', look=0.3)
P.ACTOR_SPECS['SMUG'] = dict(body='#2f8f88', outfit='conductor', hat='cap', hatcol='#5a6a7a', eyes='smug', mouth='smirk', facing=-1)
cast.ANGRY = P.ACTOR_SPECS['ANGRY']; cast.SMUG = P.ACTOR_SPECS['SMUG']
def slot(name, x, y, h):
    import char2d
    p = f'/tmp/rf_{name}.png'; char2d.draw(p, **P.ACTOR_SPECS[name])
    plane, t1, t2 = billboard(p, (x, y, 0.3), h, (0, -10), SUN, name=name); plane.hide_render = True
    return (x, y, h)
A = {'ANGRY': slot('ANGRY', 0.15, 0.6, 2.2), 'SMUG': slot('SMUG', -1.9, 5.5, 2.2)}
cam = P.camera_fixed((0.95, -4.6, 1.25), (0.0, 6, 1.45), 15)
s.frame_set(1); bpy.context.view_layer.update()
meta = {}
for n, (x, y, h) in A.items():
    f = world_to_camera_view(s, cam, Vector((x, y, 0.3))); t = world_to_camera_view(s, cam, Vector((x, y, 0.3 + h)))
    meta[n] = dict(feet=[f.x * PW, (1 - f.y) * PH], top=[t.x * PW, (1 - t.y) * PH], depth=f.z)
json.dump(meta, open('/tmp/rf_meta.json', 'w'))
s.render.filepath = '/tmp/rf_plate.png'; bpy.ops.render.render(write_still=True)
