"""lib3d.py — Blender (bpy) toolkit for 3D stickman science shorts.
Bright toon-ish look: flat-ish colours, soft sun, black inverted-hull outlines,
round white heads with drawn-on faces, egg bodies, stick legs, one line arm."""
import bpy, bmesh, math, json
from mathutils import Vector

FPS = 15
RES = (480, 854)
WORDS = json.load(open('words.json'))
LINES = json.load(open('lines.json'))

def F(t): return int(round(t * FPS))

def wt(prefix, after=0.0):
    for w in WORDS:
        if w['s'] >= after - 0.05 and w['w'].lower().strip('.,!?').startswith(prefix.lower()):
            return w['s']
    raise KeyError(prefix)

def span(i): return (LINES[i]['start'], LINES[i]['end'])

# ------------------------------------------------------------------ scene setup
def reset(samples=6):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    s.cycles.use_adaptive_sampling = True
    s.cycles.max_bounces = 3; s.cycles.diffuse_bounces = 2; s.cycles.glossy_bounces = 1
    s.cycles.transmission_bounces = 2; s.cycles.transparent_max_bounces = 12
    s.render.use_persistent_data = True
    s.render.resolution_x, s.render.resolution_y = RES
    s.render.fps = FPS
    s.render.film_transparent = False
    s.view_settings.view_transform = 'Standard'
    s.view_settings.look = 'None'
    s.render.image_settings.file_format = 'PNG'
    s.render.use_freestyle = False
    s.render.line_thickness_mode = 'ABSOLUTE'; s.render.line_thickness = 2.2
    vl = s.view_layers[0]; fs_ = vl.freestyle_settings
    fs_.crease_angle = math.radians(120)
    ls = fs_.linesets[0] if len(fs_.linesets) else fs_.linesets.new('L')
    ls.select_silhouette = True; ls.select_border = True; ls.select_crease = True
    ls.select_external_contour = True
    nol = bpy.data.collections.new('NOLINE'); s.collection.children.link(nol)
    ls.select_by_collection = True; ls.collection = nol; ls.collection_negation = 'EXCLUSIVE'
    if ls.linestyle is None: ls.linestyle = bpy.data.linestyles.new('LS')
    ls.linestyle.color = (0.03, 0.03, 0.035); ls.linestyle.thickness = 2.2
    return s

def hexcol(h, a=1.0):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92) if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (a,)

_MATS = {}
def mat(hexc, rough=0.7, emit=0.0, alpha=1.0, name=None):
    key = name or f'{hexc}_{rough}_{emit}_{alpha}'
    if key in _MATS: return _MATS[key]
    m = bpy.data.materials.new(key); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = hexcol(hexc)
    b.inputs['Roughness'].default_value = rough
    if 'Specular IOR Level' in b.inputs: b.inputs['Specular IOR Level'].default_value = 0.2
    if emit:
        b.inputs['Emission Color'].default_value = hexcol(hexc); b.inputs['Emission Strength'].default_value = emit
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
    _MATS[key] = m; return m

def outline_mat():
    if 'OUTLINE' in _MATS: return _MATS['OUTLINE']
    m = bpy.data.materials.new('OUTLINE'); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    mix = nt.nodes.new('ShaderNodeMixShader')
    em = nt.nodes.new('ShaderNodeEmission'); em.inputs['Color'].default_value = (0.01, 0.01, 0.012, 1)
    tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    nt.links.new(geo.outputs['Backfacing'], mix.inputs['Fac'])
    nt.links.new(em.outputs[0], mix.inputs[1]); nt.links.new(tr.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs['Surface'])
    _MATS['OUTLINE'] = m; return m

def outline(ob, th=0.03):
    """inverted-hull outline: a slightly inflated, normal-flipped copy that only shows its far side."""
    th *= 2.6
    me = ob.data.copy()
    me.materials.clear(); me.materials.append(outline_mat())
    bm = bmesh.new(); bm.from_mesh(me)
    sc = ob.scale; inv = Vector((1 / max(sc.x, 1e-4), 1 / max(sc.y, 1e-4), 1 / max(sc.z, 1e-4)))
    bm.normal_update()
    for v in bm.verts:
        n = v.normal
        v.co += Vector((n.x * th * inv.x, n.y * th * inv.y, n.z * th * inv.z))
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    for p in me.polygons: p.material_index = 0
    h = bpy.data.objects.new(ob.name + '_ol', me); bpy.context.collection.objects.link(h)
    h.parent = ob; h.visible_shadow = False
    return h
    ob.data.materials.append(outline_mat())
    md = ob.modifiers.new('ol', 'SOLIDIFY')
    md.thickness = th; md.use_flip_normals = False; md.use_rim = False
    md.material_offset = len(ob.data.materials) - 1; md.offset = 1
    ob.visible_shadow = True

def setmat(ob, m):
    ob.data.materials.clear(); ob.data.materials.append(m)

def smooth(ob):
    for p in ob.data.polygons: p.use_smooth = True

def link(ob, parent=None):
    if parent: ob.parent = parent
    return ob

# ------------------------------------------------------------------ primitives
def sphere(loc, r, m, scale=(1, 1, 1), parent=None, ol=0.0, seg=32):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=r, location=loc)
    ob = bpy.context.object; ob.scale = scale; setmat(ob, m); smooth(ob)
    link(ob, parent)
    if ol: outline(ob, ol)
    return ob

def cyl(loc, r, depth, m, rot=(0, 0, 0), parent=None, ol=0.0, verts=24, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot)
    ob = bpy.context.object; ob.scale = scale; setmat(ob, m); smooth_cyl(ob)
    link(ob, parent)
    if ol: outline(ob, ol)
    return ob

def smooth_cyl(ob):
    for p in ob.data.polygons: p.use_smooth = len(p.vertices) == 4

def box(loc, size, m, rot=(0, 0, 0), parent=None, ol=0.0, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    ob = bpy.context.object; ob.scale = size; setmat(ob, m)
    if bevel:
        bpy.ops.object.transform_apply(scale=True)
        b = ob.modifiers.new('bv', 'BEVEL'); b.width = bevel; b.segments = 3
    link(ob, parent)
    if ol: outline(ob, ol)
    return ob

def prism(pts, thick, m, loc=(0, 0, 0), plane='XZ', parent=None, ol=0.0):
    """extrude a 2D polygon. plane XZ: polygon in x/z, thickness along y. XY: thickness along z."""
    me = bpy.data.meshes.new('prism'); bm = bmesh.new()
    vs = []
    for (a, b) in pts:
        vs.append(bm.verts.new((a, -thick / 2, b) if plane == 'XZ' else (a, b, -thick / 2)))
    f = bm.faces.new(vs)
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    off = Vector((0, thick, 0)) if plane == 'XZ' else Vector((0, 0, thick))
    bmesh.ops.translate(bm, verts=[v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)], vec=off)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new('prism', me); bpy.context.collection.objects.link(ob)
    ob.location = loc; setmat(ob, m)
    link(ob, parent)
    if ol: outline(ob, ol)
    return ob

def empty(loc=(0, 0, 0), parent=None):
    ob = bpy.data.objects.new('empty', None); bpy.context.collection.objects.link(ob); ob.location = loc
    return link(ob, parent)

def text3d(body, loc, size, m, rot=(math.radians(90), 0, 0), font='/root/.fonts/Caveat.ttf', align='CENTER',
           extrude=0.0, parent=None, name=None):
    cu = bpy.data.curves.new(name or 'txt', 'FONT'); cu.body = body; cu.size = size
    cu.align_x = align; cu.align_y = 'CENTER'; cu.extrude = extrude
    try: cu.font = bpy.data.fonts.load(font, check_existing=True)
    except Exception: pass
    ob = bpy.data.objects.new(name or 'txt', cu); bpy.data.collections['NOLINE'].objects.link(ob)
    ob.location = loc; ob.rotation_euler = rot; ob.data.materials.append(m)
    return link(ob, parent)

# ------------------------------------------------------------------ world / light
def world_gradient(top, horizon, bottom=None, strength=1.0):
    w = bpy.data.worlds.new('W'); bpy.context.scene.world = w; w.use_nodes = True
    nt = w.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputWorld'); bg = nt.nodes.new('ShaderNodeBackground')
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    # generated coords on world: z in [-1,1] mapped to 0..1? use Normal-ish: remap with math
    mp = nt.nodes.new('ShaderNodeMapRange'); mp.inputs['From Min'].default_value = -0.2; mp.inputs['From Max'].default_value = 0.9
    nt.links.new(sep.outputs['Z'], mp.inputs['Value']); nt.links.new(mp.outputs[0], ramp.inputs['Fac'])
    ramp.color_ramp.elements[0].color = hexcol(bottom or horizon); ramp.color_ramp.elements[1].color = hexcol(top)
    e = ramp.color_ramp.elements.new(0.2); e.color = hexcol(horizon)
    nt.links.new(ramp.outputs[0], bg.inputs['Color']); bg.inputs['Strength'].default_value = strength
    nt.links.new(bg.outputs[0], out.inputs[0])
    return w

def sun(rot=(50, 0, -35), energy=3.5, color='#fff4e0', angle=8):
    bpy.ops.object.light_add(type='SUN', rotation=[math.radians(a) for a in rot])
    l = bpy.context.object; l.data.energy = energy; l.data.color = hexcol(color)[:3]; l.data.angle = math.radians(angle)
    return l

def area(loc, energy, size=4, color='#ffffff', rot=(0, 0, 0)):
    bpy.ops.object.light_add(type='AREA', location=loc, rotation=[math.radians(a) for a in rot])
    l = bpy.context.object; l.data.energy = energy; l.data.size = size; l.data.color = hexcol(color)[:3]
    return l

def point(loc, energy, color='#ffffff', r=0.3):
    bpy.ops.object.light_add(type='POINT', location=loc)
    l = bpy.context.object; l.data.energy = energy; l.data.color = hexcol(color)[:3]; l.data.shadow_soft_size = r
    return l

def cloud(loc, s=1.0, seed=0, parent=None):
    import random
    rnd = random.Random(seed); root = empty(loc, parent)
    m = mat('#ffffff', 0.9, emit=0.35, name='cloud')
    for k in range(6):
        sphere((rnd.uniform(-1.4, 1.4) * s, rnd.uniform(-0.3, 0.3) * s, rnd.uniform(-0.2, 0.5) * s),
               rnd.uniform(0.6, 1.0) * s, m, scale=(1, 0.8, 0.8), parent=root, seg=16)
    return root

# ------------------------------------------------------------------ keyframes
def key(ob, path, f, val, interp='BEZIER'):
    setattr(ob, path, val) if not isinstance(val, (list, tuple)) else setattr(ob, path, val)
    ob.keyframe_insert(path, frame=f)
    ad = ob.animation_data
    if ad and ad.action:
        for fc in _fcurves(ad.action):
            if fc.data_path == path:
                for kp in fc.keyframe_points:
                    if int(kp.co.x) == f: kp.interpolation = interp

def _fcurves(action):
    if hasattr(action, 'fcurves') and action.fcurves is not None:
        try: return list(action.fcurves)
        except Exception: pass
    out = []
    for layer in getattr(action, 'layers', []):
        for strip in layer.strips:
            for cb in strip.channelbags: out.extend(cb.fcurves)
    return out

def set_interp_all(ob, interp='LINEAR'):
    ad = ob.animation_data
    if ad and ad.action:
        for fc in _fcurves(ad.action):
            for kp in fc.keyframe_points: kp.interpolation = interp

# ------------------------------------------------------------------ camera with shots
def camera(shots, lens=35):
    """shots: [(t0, t1, cam_from, target_from, cam_to, target_to, lens)] — each new shot is a hard cut."""
    bpy.ops.object.camera_add(); cam = bpy.context.object; bpy.context.scene.camera = cam
    tgt = empty((0, 0, 0)); c = cam.constraints.new('TRACK_TO'); c.target = tgt
    c.track_axis = 'TRACK_NEGATIVE_Z'; c.up_axis = 'UP_Y'
    cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 24 * 16 / 9 / 1.0
    for (t0, t1, cf, tf, ct, tt, ln) in shots:
        f0, f1 = F(t0), max(F(t0) + 1, F(t1) - 1)
        for f, cp, tp in ((f0, cf, tf), (f1, ct, tt)):
            cam.location = cp; cam.keyframe_insert('location', frame=f)
            tgt.location = tp; tgt.keyframe_insert('location', frame=f)
            cam.data.lens = ln if not isinstance(ln, tuple) else (ln[0] if f == f0 else ln[1])
            cam.data.keyframe_insert('lens', frame=f)
    for ob in (cam, tgt, cam.data):
        ad = ob.animation_data
        for fc in _fcurves(ad.action):
            kps = fc.keyframe_points
            for i, kp in enumerate(kps):
                # ease within a shot, constant (hard cut) from the end of a shot to the next
                kp.interpolation = 'BEZIER' if i % 2 == 0 else 'CONSTANT'
                kp.easing = 'EASE_IN_OUT'
                kp.handle_left_type = kp.handle_right_type = 'AUTO_CLAMPED'
    return cam, tgt

# ------------------------------------------------------------------ the stickman character
HEAD = '#fbfaf6'
BLACK = None

def person(loc, body='#d9452f', hat=None, hatcol='#3a3a40', hair=None, haircol='#2a1d16', glasses=False,
           face_rot=0.0, s=1.0, arm='rest', pants='#2a2a30', name='p'):
    """Feet at loc. ~1.95 units tall at s=1. Returns dict with root, head, mouth, eyes, arm pivot."""
    blk = mat('#151313', 0.6, name='ink')
    root = empty(loc); root.rotation_euler = (0, 0, face_rot); root.scale = (s, s, s)
    # legs
    for dx in (-0.08, 0.08):
        cyl((dx, 0, 0.27), 0.022, 0.54, blk, parent=root, verts=8)
    # egg body: wider at the bottom
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=1, location=(0, 0, 0))
    b = bpy.context.object
    for v in b.data.vertices:
        z = v.co.z; w = 1.0 + 0.18 * (-z)       # wider low, narrower high
        v.co.x *= w; v.co.y *= w
    b.scale = (0.33, 0.30, 0.44); b.location = (0, 0, 0.92); smooth(b)
    b.data.materials.append(mat(body, 0.65))
    # trouser band: bottom of the egg in the pants colour via a second material on low faces
    b.data.materials.append(mat(pants, 0.7))
    for p in b.data.polygons:
        if p.center.z < -0.62: p.material_index = 1
    outline(b, 0.035); b.parent = root
    # arm (one thin line) on a pivot at the shoulder
    piv = empty((0.24, 0, 1.18), root)
    cyl((0, 0, -0.26), 0.02, 0.52, blk, parent=piv, verts=8)
    poses = {'rest': (0, math.radians(18), 0), 'raise': (0, math.radians(150), 0), 'point': (0, math.radians(95), 0),
             'wave': (0, math.radians(160), 0)}
    piv.rotation_euler = poses[arm]
    # head
    head = empty((0, 0, 1.55), root)
    sphere((0, 0, 0), 0.34, mat(HEAD, 0.55, name='head'), parent=head, ol=0.03)
    eyes = []
    for dx in (-0.11, 0.11):
        e = sphere((dx, -0.315, 0.03), 0.034, blk, scale=(1, 0.5, 1.45), parent=head, seg=16); eyes.append(e)
        br = cyl((dx, -0.3, 0.14), 0.012, 0.09, blk, rot=(0, math.radians(90), 0), parent=head, verts=6)
    mouth = sphere((0, -0.33, -0.13), 0.05, mat('#5a1f1f', 0.6, name='mouth'), scale=(1, 0.35, 0.22), parent=head, seg=16)
    if glasses:
        for dx in (-0.11, 0.11):
            bpy.ops.mesh.primitive_torus_add(major_radius=0.075, minor_radius=0.011, location=(dx, -0.33, 0.03),
                                             rotation=(math.radians(90), 0, 0))
            g = bpy.context.object; setmat(g, blk); g.parent = head
    if hair in ('short', 'grey'):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=0.355, location=(0, 0.02, 0.02))
        h = bpy.context.object; bm = bmesh.new(); bm.from_mesh(h.data)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < 0.13 - 0.25 * max(0, v.co.y)], context='VERTS')
        bm.to_mesh(h.data); bm.free(); smooth(h)
        setmat(h, mat(haircol, 0.8)); h.parent = head
        sol = h.modifiers.new('s', 'SOLIDIFY'); sol.thickness = 0.03
    elif hair == 'curly':
        import random
        rnd = random.Random(3)
        for k in range(16):
            a = rnd.uniform(0, 2 * math.pi); el = rnd.uniform(0.45, 1.3)
            sphere((math.cos(a) * math.cos(el) * 0.33, 0.04 + math.sin(a) * math.cos(el) * 0.33 + 0.05, math.sin(el) * 0.33),
                   0.11, mat(haircol, 0.85), parent=head, seg=12)
    elif hair == 'long':
        sphere((0, 0.05, 0.02), 0.37, mat(haircol, 0.8), scale=(1, 0.9, 1.05), parent=head, ol=0.02)
        bpy.context.object.location = (0, 0.06, -0.06)
    if hat == 'fedora':
        cyl((0, 0, 0.27), 0.5, 0.025, mat(hatcol, 0.7), parent=head, ol=0.02, verts=32)
        cyl((0, 0, 0.39), 0.27, 0.24, mat(hatcol, 0.7), parent=head, ol=0.02, verts=32)
        cyl((0, 0, 0.31), 0.275, 0.05, mat('#c8312c', 0.6), parent=head, verts=32)
    elif hat == 'hardhat':
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=0.37, location=(0, 0, 0.08))
        h = bpy.context.object; bm = bmesh.new(); bm.from_mesh(h.data)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.01], context='VERTS'); bm.to_mesh(h.data); bm.free()
        smooth(h); setmat(h, mat('#f2b632', 0.4)); outline(h, 0.02); h.parent = head
        cyl((0, -0.04, 0.09), 0.43, 0.025, mat('#e0a21f', 0.4), parent=head, verts=32, ol=0.015)
    elif hat == 'cap':
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=0.36, location=(0, 0, 0.04))
        h = bpy.context.object; bm = bmesh.new(); bm.from_mesh(h.data)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < 0.05], context='VERTS'); bm.to_mesh(h.data); bm.free()
        smooth(h); setmat(h, mat(hatcol, 0.6)); outline(h, 0.02); h.parent = head
        box((0, -0.38, 0.1), (0.42, 0.3, 0.025), mat(hatcol, 0.6), parent=head, ol=0.015)
    return dict(root=root, head=head, mouth=mouth, eyes=eyes, arm=piv, body=b)

def animate_person(P, t0, t1, talk=(), seed=0.0, bob=0.02, arm_keys=()):
    """per-frame keys: idle bob + head sway, blinking, mouth flaps while talking."""
    root, head, mouth = P['root'], P['head'], P['mouth']
    base = root.location.copy()
    for f in range(F(t0), F(t1) + 1, 2):
        t = f / FPS
        root.location = base + Vector((0, 0, abs(math.sin(t * 2.1 + seed)) * bob)); root.keyframe_insert('location', frame=f)
        talking = any(a <= t <= b for a, b in talk)
        head.rotation_euler = (0.04 * math.sin(t * 1.3 + seed) + (0.05 * math.sin(t * 7) if talking else 0),
                               0.05 * math.sin(t * 0.9 + seed * 2), 0)
        head.keyframe_insert('rotation_euler', frame=f)
    for f in range(F(t0), F(t1) + 1):
        t = f / FPS
        talking = any(a <= t <= b for a, b in talk)
        op = (0.45 + 0.55 * abs(math.sin(t * 13) * math.sin(t * 5.3 + 1))) if talking else 0.0
        mouth.scale = (1.0 + 0.15 * op, 0.35, 0.22 + 0.9 * op); mouth.keyframe_insert('scale', frame=f)
        blink = ((t + seed) % 3.6) < 0.1
        for e in P['eyes']:
            e.scale = (1, 0.5, 0.2 if blink else 1.45); e.keyframe_insert('scale', frame=f)
    for (t, pose) in arm_keys:
        P['arm'].rotation_euler = (0, math.radians(pose), 0); P['arm'].keyframe_insert('rotation_euler', frame=F(t))
    for ob in (mouth, *P['eyes']): set_interp_all(ob, 'CONSTANT')

# ------------------------------------------------------------------ airliner
def airliner(loc, s=1.0, windows='square', body='#f4f4f0', stripe='#24508f', tail='#24508f', podded=False,
             wings=True, rot=0.0, faces=False):
    """nose towards +X, cabin windows on both sides. ~12 units long at s=1."""
    root = empty(loc); root.scale = (s, s, s); root.rotation_euler = (0, 0, rot)
    W = mat(body, 0.35); ST = mat(stripe, 0.4); TL = mat(tail, 0.4); GR = mat('#c9ccd3', 0.45)
    WIN = mat('#3d6b9c', 0.15); DARK = mat('#2a2f3a', 0.4)
    # fuselage
    cyl((0, 0, 0), 0.55, 9.0, W, rot=(0, math.radians(90), 0), parent=root, ol=0.04, verts=40)
    n = sphere((4.5, 0, 0), 0.55, W, scale=(2.0, 1, 1), parent=root, ol=0.04)
    bpy.ops.mesh.primitive_cone_add(vertices=40, radius1=0.55, radius2=0.12, depth=2.6, location=(-5.8, 0, 0.18),
                                    rotation=(0, math.radians(-90), 0))
    tc = bpy.context.object; tc.rotation_euler = (0, math.radians(-96), 0); setmat(tc, W); smooth_cyl(tc); outline(tc, 0.04); tc.parent = root
    # cheatline
    for side in (-1, 1):
        box((0.2, side * 0.53, -0.08), (10.2, 0.05, 0.13), ST, parent=root)
    # cockpit windscreen
    for side in (-1, 1):
        box((5.15, side * 0.38, 0.22), (0.35, 0.3, 0.12), DARK, rot=(side * math.radians(40), 0, 0), parent=root)
    # windows
    xs = [-3.6 + i * 0.62 for i in range(13)]
    for side in (-1, 1):
        for i, x in enumerate(xs):
            if windows == 'square':
                w = box((x, side * 0.545, 0.17), (0.3, 0.06, 0.3), WIN, parent=root, bevel=0.03)
            else:
                w = cyl((x, side * 0.545, 0.17), 0.13, 0.06, WIN, rot=(math.radians(90), 0, 0), parent=root, verts=20,
                        scale=(0.9, 1.4, 1))
                w.scale = (0.85, 1.45, 1.0)
        # door
        box((4.0, side * 0.548, 0.0), (0.45, 0.03, 0.85), mat('#dcdcd6', 0.4), parent=root, bevel=0.02)
    if faces:
        for i in (4, 5, 8):
            sphere((xs[i], -0.42, 0.13), 0.13, mat(HEAD, 0.5, name='head'), parent=root, seg=16)
    # tail fin + stabilisers
    prism([(-5.0, 0.4), (-6.0, 0.45), (-7.2, 2.4), (-6.5, 2.4)], 0.12, TL, parent=root, ol=0.03)
    for side in (-1, 1):
        pts = [(-5.6, 0), (-6.8, 0), (-7.4, side * 2.0), (-6.9, side * 2.0)]
        prism(pts, 0.1, W, loc=(0, 0, 0.25), plane='XY', parent=root, ol=0.03)
    if wings:
        for side in (-1, 1):
            pts = [(1.2, 0), (-0.8, 0), (-2.6, side * 5.6), (-1.7, side * 5.6)]
            prism(pts, 0.16, GR, loc=(0, 0, -0.3), plane='XY', parent=root, ol=0.035)
            if podded:
                cyl((0.2, side * 2.0, -0.75), 0.32, 1.3, GR, rot=(0, math.radians(90), 0), parent=root, ol=0.03)
                cyl((0.86, side * 2.0, -0.75), 0.25, 0.04, DARK, rot=(0, math.radians(90), 0), parent=root)
            else:
                for k in (0.62, 1.2):
                    cyl((1.25, side * k, -0.3), 0.15, 0.1, DARK, rot=(0, math.radians(90), 0), parent=root, scale=(1, 1.5, 1))
    return root

def render_frames(out_dir, f0, f1):
    s = bpy.context.scene; s.frame_start = f0; s.frame_end = f1
    s.render.filepath = out_dir.rstrip('/') + '/f_'
    s.render.use_file_extension = True
    bpy.ops.render.render(animation=True)

# ================================================================== v2 look (matches the reference shorts)
def flatmat(hexc, flat=0.55, rough=0.6, name=None):
    """saturated, low-shading toon-ish colour: principled + some emission of the same colour."""
    key = name or f'flat_{hexc}_{flat}'
    if key in _MATS: return _MATS[key]
    m = mat(hexc, rough, emit=flat, name=key)
    return m

def noisemat(c1, c2, scale=8.0, rough=0.85, name=None, bump=0.3):
    """textured ground (gravel, tarmac, grass) — two colours mixed by noise, with bump."""
    key = name or f'noise_{c1}_{c2}_{scale}'
    if key in _MATS: return _MATS[key]
    m = bpy.data.materials.new(key); m.use_nodes = True; nt = m.node_tree
    b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = scale; nz.inputs['Detail'].default_value = 6
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = hexcol(c1); ramp.color_ramp.elements[1].color = hexcol(c2)
    ramp.color_ramp.elements[0].position = 0.35; ramp.color_ramp.elements[1].position = 0.65
    nt.links.new(nz.outputs['Fac'], ramp.inputs['Fac']); nt.links.new(ramp.outputs[0], b.inputs['Base Color'])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump
    nt.links.new(nz.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal'])
    _MATS[key] = m; return m

def person2(loc, body='#e8862a', hat=None, hatcol='#c8312c', hair='short', haircol='#2a1d16', glasses=False,
            face_rot=0.0, s=1.0, coat=None, details='buttons', mood='neutral', look=(0.0, 0.0), name='p'):
    """Reference-style stickman: big flat white head with drawn face, tall bright body, long stick legs."""
    blk = mat('#0e0d0d', 0.6, name='ink')
    white = flatmat('#ffffff', 0.85, name='headwhite')
    root = empty(loc); root.rotation_euler = (0, 0, face_rot); root.scale = (s, s, s)
    for dx in (-0.1, 0.1):                                     # long stick legs
        cyl((dx, 0, 0.36), 0.026, 0.72, blk, parent=root, verts=8)
    # tall rounded body (capsule-egg), slightly wider at the bottom
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=20, radius=1, location=(0, 0, 0))
    b = bpy.context.object
    for v in b.data.vertices:
        w = 1.0 + 0.10 * (-v.co.z); v.co.x *= w; v.co.y *= w
    b.scale = (0.36, 0.30, 0.6); b.location = (0, 0, 1.22); smooth(b)
    b.data.materials.append(flatmat(body, 0.35))
    b.parent = root; outline(b, 0.02)
    D = flatmat('#0e0d0d', 0.0, name='inkflat')
    if coat:                                                    # open coat panels over a shirt colour
        for sd in (-1, 1):
            box((sd * 0.2, -0.27, 1.15), (0.2, 0.03, 0.95), flatmat(coat, 0.45), parent=root, ol=0.012, bevel=0.03)
            box((sd * 0.22, -0.3, 0.95), (0.13, 0.02, 0.12), flatmat(coat, 0.45), parent=root, ol=0.01)   # pockets
    if details == 'buttons':
        for k in range(3): sphere((0, -0.305, 1.42 - k * 0.2), 0.025, D, parent=root, seg=10)
    elif details == 'straps':
        for sd in (-1, 1):
            box((sd * 0.14, -0.29, 1.3), (0.06, 0.02, 0.75), flatmat('#2b2b2f', 0.2), parent=root)
            box((sd * 0.14, -0.31, 1.0), (0.08, 0.02, 0.06), flatmat('#c9c9c9', 0.3), parent=root)
    # thin arms with small round hands, hung OUTSIDE the body
    arms = []
    for sd in (-1, 1):
        piv = empty((sd * 0.33, -0.05, 1.5), root)
        cyl((0, 0, -0.38), 0.024, 0.76, blk, parent=piv, verts=8)
        sphere((0, 0, -0.78), 0.055, white, parent=piv, ol=0.012, seg=12)
        piv.rotation_euler = (0, sd * math.radians(-14), 0); arms.append(piv)
    # big flat white head
    head = empty((0, 0, 2.08), root)
    sphere((0, 0, 0), 0.46, white, parent=head, ol=0.032, seg=48)
    # eyes: white sclera discs with black rims + pupils (reference style), or dot eyes
    eyes = []
    for dx in (-0.15, 0.15):
        e = empty((dx, -0.43, 0.04), head)
        sphere((0, 0, 0), 0.105, white, scale=(1, 0.45, 1.15), parent=e, ol=0.018, seg=24)
        sphere((look[0] * 0.035, -0.045, look[1] * 0.035), 0.05, D, scale=(1, 0.5, 1.2), parent=e, seg=16)
        eyes.append(e)
        br = box((dx, -0.425, 0.2 + (0.02 if mood == 'shock' else 0)), (0.13, 0.03, 0.028), D, parent=head,
                 rot=(0, math.radians((12 if dx < 0 else -12) * (-1 if mood == 'angry' else 1)), 0))
    mouth = sphere((0, -0.445, -0.2), 0.06, mat('#3a0f0f', 0.6, name='mouth2'), scale=(1, 0.3, 0.12), parent=head, seg=16)
    if glasses:
        for dx in (-0.15, 0.15):
            bpy.ops.mesh.primitive_torus_add(major_radius=0.12, minor_radius=0.014, location=(dx, -0.45, 0.04),
                                             rotation=(math.radians(90), 0, 0))
            g = bpy.context.object; setmat(g, D); g.parent = head
        box((0, -0.46, 0.05), (0.07, 0.02, 0.02), D, parent=head)
    H = flatmat(haircol, 0.3)
    if hair in ('short', 'side'):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=20, radius=0.475, location=(0, 0.02, 0.0))
        h = bpy.context.object; bm = bmesh.new(); bm.from_mesh(h.data)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < 0.24 - 0.30 * max(0, v.co.y) - 0.10 * v.co.x], context='VERTS')
        bm.to_mesh(h.data); bm.free(); smooth(h); setmat(h, H); h.parent = head; outline(h, 0.018)
    elif hair == 'grey':
        for sd in (-1, 1):
            sphere((sd * 0.4, 0.05, 0.05), 0.15, flatmat('#d0d0d0', 0.5), scale=(0.6, 1, 1), parent=head, ol=0.012)
    if hat == 'cap':
        bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=20, radius=0.48, location=(0, 0, 0.02))
        h = bpy.context.object; bm = bmesh.new(); bm.from_mesh(h.data)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < 0.16], context='VERTS'); bm.to_mesh(h.data); bm.free()
        smooth(h); setmat(h, flatmat(hatcol, 0.35)); h.parent = head; outline(h, 0.018)
        box((0, -0.5, 0.2), (0.5, 0.34, 0.03), flatmat(hatcol, 0.35), parent=head, ol=0.012, rot=(math.radians(-8), 0, 0))
    elif hat == 'fedora':
        cyl((0, 0, 0.33), 0.66, 0.03, flatmat(hatcol, 0.3), parent=head, ol=0.014, verts=40)
        cyl((0, 0, 0.5), 0.36, 0.34, flatmat(hatcol, 0.3), parent=head, ol=0.016, verts=40)
        cyl((0, 0, 0.39), 0.365, 0.07, flatmat('#c8312c', 0.4), parent=head, verts=40)
    elif hat == 'hardhat':
        bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=20, radius=0.5, location=(0, 0, 0.1))
        h = bpy.context.object; bm = bmesh.new(); bm.from_mesh(h.data)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.01], context='VERTS'); bm.to_mesh(h.data); bm.free()
        smooth(h); setmat(h, flatmat('#f2b632', 0.4)); outline(h, 0.018); h.parent = head
        cyl((0, -0.05, 0.11), 0.58, 0.035, flatmat('#e0a21f', 0.4), parent=head, verts=40, ol=0.012)
    return dict(root=root, head=head, mouth=mouth, eyes=eyes, arm=arms[1], arms=arms, body=b)

def billboard(png, loc, height, cam_xy, sun_rot=None, flat=0.85, name='bb'):
    """2D cut-out character standing in 3D. Faces the camera; a hidden twin turned toward the sun casts its shadow."""
    img = bpy.data.images.load(png, check_existing=True)
    if img.source != 'FILE': pass
    w, h = img.size; width = height * w / h
    def make(nm):
        bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0)); p = bpy.context.object; p.name = nm
        p.scale = (width, 1, 1); bpy.ops.object.transform_apply(scale=True)
        for v in p.data.vertices: v.co = Vector((v.co.x, 0, (v.co.y + 0.5) * height))
        p.data.update()
        m = bpy.data.materials.new(nm + '_m'); m.use_nodes = True; nt = m.node_tree
        b = nt.nodes['Principled BSDF']; t = nt.nodes.new('ShaderNodeTexImage'); t.image = img
        t.interpolation = 'Cubic'
        nt.links.new(t.outputs['Color'], b.inputs['Base Color']); nt.links.new(t.outputs['Alpha'], b.inputs['Alpha'])
        nt.links.new(t.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = flat
        b.inputs['Roughness'].default_value = 0.9
        if 'Specular IOR Level' in b.inputs: b.inputs['Specular IOR Level'].default_value = 0.0
        p.data.materials.append(m); p.location = loc
        return p, t
    p, tex = make(name)
    dx, dy = cam_xy[0] - loc[0], cam_xy[1] - loc[1]
    p.rotation_euler = (0, 0, math.atan2(dx, -dy))
    p.visible_shadow = False
    sh, tex2 = make(name + '_shadow')
    sh.visible_camera = False; sh.visible_diffuse = False; sh.visible_glossy = False
    sh.visible_transmission = False; sh.visible_volume_scatter = False
    if sun_rot is not None:
        sh.rotation_euler = (0, 0, math.radians(sun_rot[2]))
    return p, tex, tex2

def sky_card(png, loc, width, cam_xy):
    """flat painted cloud card facing the camera, unlit (emission) so it reads like the reference skies."""
    img = bpy.data.images.load(png, check_existing=True); w, h = img.size; height = width * h / w
    bpy.ops.mesh.primitive_plane_add(size=1); p = bpy.context.object
    for v in p.data.vertices: v.co = Vector((v.co.x * width, 0, (v.co.y + 0.5) * height))
    m = bpy.data.materials.new('skycard'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); t = nt.nodes.new('ShaderNodeTexImage'); t.image = img
    em = nt.nodes.new('ShaderNodeEmission'); tr = nt.nodes.new('ShaderNodeBsdfTransparent'); mx = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(t.outputs['Color'], em.inputs['Color']); em.inputs['Strength'].default_value = 1.0
    nt.links.new(t.outputs['Alpha'], mx.inputs['Fac']); nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs[0]); p.data.materials.append(m)
    p.location = loc; dx, dy = cam_xy[0] - loc[0], cam_xy[1] - loc[1]; p.rotation_euler = (0, 0, math.atan2(dx, -dy))
    p.visible_shadow = False
    return p

def scatter(obj_src, count, area_xy, z, seed=0, scale=(0.6, 1.4)):
    """cheap instanced scatter (pebbles, tufts) with linked duplicates."""
    import random
    r = random.Random(seed)
    for k in range(count):
        d = obj_src.copy(); bpy.context.collection.objects.link(d)
        d.location = (r.uniform(*area_xy[0]), r.uniform(*area_xy[1]), z)
        sc = r.uniform(*scale); d.scale = (sc * r.uniform(0.8, 1.3), sc * r.uniform(0.8, 1.3), sc * r.uniform(0.5, 0.9))
        d.rotation_euler = (0, 0, r.uniform(0, 6.28))

def world_sky(top='#0f5fd6', horizon='#9fd2fb', cloud='#ffffff', cover=0.5, scale=2.2, strength=1.0):
    """gradient sky with soft, wispy painted clouds (noise on the view direction)."""
    w = bpy.data.worlds.new('SKY'); bpy.context.scene.world = w; w.use_nodes = True
    nt = w.node_tree; nt.nodes.clear(); L_ = nt.links.new
    out = nt.nodes.new('ShaderNodeOutputWorld'); bg = nt.nodes.new('ShaderNodeBackground')
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); L_(tc.outputs['Generated'], sep.inputs[0])
    mp = nt.nodes.new('ShaderNodeMapRange'); mp.inputs['From Min'].default_value = 0.0; mp.inputs['From Max'].default_value = 0.7
    L_(sep.outputs['Z'], mp.inputs['Value'])
    grad = nt.nodes.new('ShaderNodeValToRGB'); grad.color_ramp.elements[0].color = hexcol(horizon); grad.color_ramp.elements[1].color = hexcol(top)
    L_(mp.outputs[0], grad.inputs['Fac'])
    # clouds: project direction onto a dome plane (x/z, y/z) so clouds flatten toward the horizon
    dv = nt.nodes.new('ShaderNodeVectorMath'); dv.operation = 'DIVIDE'
    mx = nt.nodes.new('ShaderNodeMath'); mx.operation = 'MAXIMUM'; mx.inputs[1].default_value = 0.08
    L_(sep.outputs['Z'], mx.inputs[0])
    cmb = nt.nodes.new('ShaderNodeCombineXYZ'); L_(mx.outputs[0], cmb.inputs['X']); L_(mx.outputs[0], cmb.inputs['Y']); L_(mx.outputs[0], cmb.inputs['Z'])
    L_(tc.outputs['Generated'], dv.inputs[0]); L_(cmb.outputs[0], dv.inputs[1])
    sc = nt.nodes.new('ShaderNodeMapping'); sc.inputs['Scale'].default_value = (0.35, 0.9, 1.0); L_(dv.outputs[0], sc.inputs['Vector'])
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = scale; nz.inputs['Detail'].default_value = 8
    nz.inputs['Roughness'].default_value = 0.6; L_(sc.outputs[0], nz.inputs['Vector'])
    cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position = 0.62 - cover * 0.25; cr.color_ramp.elements[1].position = 0.62 - cover * 0.25 + 0.2
    L_(nz.outputs['Fac'], cr.inputs['Fac'])
    fade = nt.nodes.new('ShaderNodeMath'); fade.operation = 'MULTIPLY'; L_(cr.outputs[0], fade.inputs[0])
    hz = nt.nodes.new('ShaderNodeMapRange'); hz.inputs['From Min'].default_value = 0.0; hz.inputs['From Max'].default_value = 0.12
    L_(sep.outputs['Z'], hz.inputs['Value']); L_(hz.outputs[0], fade.inputs[1])
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
    L_(fade.outputs[0], mix.inputs['Factor']); L_(grad.outputs[0], mix.inputs[6]); mix.inputs[7].default_value = hexcol(cloud)
    L_(mix.outputs[2], bg.inputs['Color']); bg.inputs['Strength'].default_value = strength; L_(bg.outputs[0], out.inputs[0])
    return w

# ================================================================== animated 2D cut-out characters
CHARS = []
def actor(name, spec, loc, height, sun_rot, talk=(), seed=0.0, base_mouth=None):
    """2D character billboard with mouth flaps while talking, blinking, and always turned to the camera.
    spec: kwargs for char2d.draw. talk: [(start, end), ...] seconds."""
    import char2d, os
    os.makedirs('/tmp/actors', exist_ok=True)
    base = dict(spec); bm = base_mouth or base.pop('mouth', 'line'); base.pop('mouth', None)
    variants = {}
    for mk in (bm, 'open', 'open2'):
        for bl in (False, True):
            p = f'/tmp/actors/{name}_{mk}_{int(bl)}.png'
            char2d.draw(p, mouth=mk, blink=bl, **base); variants[(mk, bl)] = p
    plane, tex, tex2 = billboard(variants[(bm, False)], loc, height, (0, -10), sun_rot, name=name)
    imgs = {k: bpy.data.images.load(v, check_existing=True) for k, v in variants.items()}
    CHARS.append(dict(plane=plane, tex=tex, imgs=imgs, talk=list(talk), seed=seed, bm=bm))
    return plane

def _actors_update(scene, *a):
    t = scene.frame_current / scene.render.fps
    cam = scene.camera
    cp = Vector((0, -10, 1))
    if cam:
        cp = cam.location.copy()
        ad = cam.animation_data
        if ad and ad.action:
            for fc in _fcurves(ad.action):
                if fc.data_path == 'location': cp[fc.array_index] = fc.evaluate(scene.frame_current)
    for A in CHARS:
        p = A['plane']; dx, dy = cp.x - p.location.x, cp.y - p.location.y
        p.rotation_euler = (0, 0, math.atan2(dx, -dy))
        talking = any(s <= t <= e for s, e in A['talk'])
        if talking:
            ph = int(t * 9 + A['seed'] * 3) % 4
            mk = ('open', 'open2', A['bm'], 'open')[ph]
        else:
            mk = A['bm']
        blink = ((t + A['seed']) % 3.4) < 0.13
        A['tex'].image = A['imgs'][(mk, blink)]

def enable_actors():
    bpy.app.handlers.frame_change_pre.append(_actors_update)
