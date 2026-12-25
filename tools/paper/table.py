# The breakfast on the table: a glass of chai, glucose biscuits on a steel plate, and marigolds.
# Each is modelled here from numbers and rendered from above with its own shadow, as a picture with a clear background. The sun is the
# one that lights the page (lit() in public/paper/shaders.js), and what the glass and the steel mirror is a real room with tall windows:
# "old_room" by Poly Haven (CC0), https://api.polyhaven.com/files/old_room, the 1k hdr.
#   pip install bpy   then   python tools/paper/table.py <folder> <old_room.hdr> [chai plate marigold bud]
import bpy, math, random, sys, os
from mathutils import Vector
OUT = sys.argv[1]; ROOM = os.path.abspath(sys.argv[2]); WANT = sys.argv[3:] or ['chai', 'plate', 'marigold', 'bud']; os.makedirs(OUT, exist_ok=True)
TILT = math.radians(19)                                              # how far the camera leans back from straight above, like the page
SUN = Vector((-0.42, 0.55, 0.86)).normalized()
random.seed(4)

def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = int(os.environ.get('SAMPLES', 220)); s.cycles.use_denoising = True; s.cycles.max_bounces = 12; s.cycles.transmission_bounces = 12
    s.render.film_transparent = True; s.cycles.film_transparent_glass = False; s.view_settings.view_transform = 'Khronos PBR Neutral'; s.view_settings.exposure = 0.1; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; n = w.node_tree; back = n.nodes['Background']; env = n.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(ROOM); at = n.nodes.new('ShaderNodeMapping'); co = n.nodes.new('ShaderNodeTexCoord')
    at.inputs['Rotation'].default_value = (0, 0, math.radians(float(os.environ.get('TURN', 215)))); n.links.new(co.outputs['Generated'], at.inputs['Vector']); n.links.new(at.outputs[0], env.inputs['Vector']); pale = n.nodes.new('ShaderNodeHueSaturation'); pale.inputs['Saturation'].default_value = 0.3; n.links.new(env.outputs[0], pale.inputs['Color']); n.links.new(pale.outputs[0], back.inputs[0]); back.inputs[1].default_value = 1.05
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 4.0; sun.data.angle = math.radians(5); sun.data.color = (1, 0.93, 0.82); sun.rotation_mode = 'QUATERNION'; sun.rotation_quaternion = SUN.to_track_quat('Z', 'Y'); s.collection.objects.link(sun)
    return s
def mat(name, color, rough=0.5, **more):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough
    for k, v in more.items(): b.inputs[k.replace('_', ' ')].default_value = v
    return m
def srgb(h): return tuple(((c / 255 + 0.055) / 1.055) ** 2.4 if c / 255 > 0.04045 else c / 255 / 12.92 for c in bytes.fromhex(h))
def mesh(name, verts, faces, material, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(material)
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return o
def lathe(name, profile, material, seg=128, wave=None, close=False):  # profile: [(radius, height), ...] turned about the upright axis
    v, f = [], []
    for i, (r, z) in enumerate(profile):
        for k in range(seg): a = 2 * math.pi * k / seg; q = r * (1 + (wave(a, z, i) if wave else 0)); v.append((q * math.cos(a), q * math.sin(a), z))
    for i in range(len(profile) - 1 + (1 if close else 0)):
        j = (i + 1) % len(profile)
        for k in range(seg): n = (k + 1) % seg; f.append((i * seg + k, i * seg + n, j * seg + n, j * seg + k))
    return mesh(name, v, f, material)
def table(seen_through=False):
    p = mesh('table', [(-60, -60, 0), (60, -60, 0), (60, 60, 0), (-60, 60, 0)], [(0, 1, 2, 3)], mat('t', (0.5, 0.5, 0.5), 0.9)); p.is_shadow_catcher = True
    if seen_through: q = mesh('under', [(-60, -60, -0.02), (60, -60, -0.02), (60, 60, -0.02), (-60, 60, -0.02)], [(0, 1, 2, 3)], mat('u', srgb('2b2c33'), 0.4)); q.visible_camera = False; q.visible_shadow = False
def shoot(s, name, size, px, at=(0, 0)):
    c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); c.data.type = 'ORTHO'; c.data.ortho_scale = size; c.location = (at[0], at[1] - math.sin(TILT) * 60, math.cos(TILT) * 60); c.rotation_euler = (TILT, 0, 0); s.collection.objects.link(c); s.camera = c
    s.render.resolution_x = s.render.resolution_y = px; s.render.filepath = os.path.join(OUT, name + '.png'); bpy.ops.render.render(write_still=True); print('rendered', name, flush=True)

def chai():
    s = fresh(); table(True); H = 8.6; ribs = lambda a, z, i: -0.030 * (0.5 + 0.5 * math.cos(a * 14)) * max(0, min(1, (5.9 - z) / 0.5)) * max(0, min(1, (z - 0.35) / 0.3))
    outer = [(0.01, 0.02), (1.9, 0.02), (2.28, 0.10), (2.42, 0.32), (2.5, 0.9), (2.6, 2), (2.72, 3.4), (2.84, 4.8), (2.9, 5.6), (2.98, 6.1), (3.10, 7.2), (3.2, 8.2), (3.22, 8.45), (3.17, H), (3.06, H + 0.03), (2.97, 8.5)]
    inner = [(2.9, 8.0), (2.78, 6.9), (2.62, 5.4), (2.46, 3.8), (2.30, 2.2), (2.18, 1.5), (1.7, 1.18), (0.01, 1.1)]
    glass = lathe('glass', outer + inner, mat('glass', (0.96, 1, 0.985), 0.0, Transmission_Weight=1.0, IOR=1.48), wave=lambda a, z, i: ribs(a, z, i) if i < len(outer) - 3 else 0)
    tea = mat('tea', srgb('a8602c'), 0.2, Subsurface_Weight=0.35, Subsurface_Scale=0.5, Coat_Weight=0.4); level = 6.9; lathe('tea', [(0.01, 1.12), (1.72, 1.2), (2.2, 1.52), (2.32, 2.22), (2.48, 3.82), (2.64, 5.42), (2.775, level - 0.05), (2.72, level - 0.07), (2.5, level - 0.12), (0.01, level - 0.13)], tea)
    foam = mat('foam', srgb('e2b07a'), 0.35, Subsurface_Weight=0.3)
    for k in range(260):
        a = random.random() * 6.283; r = 2.66 - abs(random.gauss(0, 0.20)); z = 0.03 + random.random() ** 3 * 0.10
        if k > 215: a = 2.2 + random.gauss(0, 0.5); r = 1.2 + random.gauss(0, 0.4)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=z, location=(r * math.cos(a), r * math.sin(a), level - 0.11)); o = bpy.context.object; o.scale.z = 0.7; o.data.materials.append(foam); bpy.ops.object.shade_smooth()
    shoot(s, 'chai', 17.5, 760, (2.3, -0.5))

def biscuit(m, x, y, z, turn, lean=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z)); o = bpy.context.object; o.scale = (6.3, 3.9, 0.72); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); b = o.modifiers.new('b', 'BEVEL'); b.width = 0.26; b.segments = 5; o.rotation_euler = (lean, lean * 0.6, turn); o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o
def biscuits():                                                      # golden, with a ridged edge, a frame and rows of little holes
    m = mat('biscuit', srgb('d59a4e'), 0.75); n = m.node_tree; b = n.nodes['Principled BSDF']; co = n.nodes.new('ShaderNodeTexCoord'); sep = n.nodes.new('ShaderNodeSeparateXYZ'); n.links.new(co.outputs['Object'], sep.inputs[0])
    def op(kind, a, c=None, clampit=False):
        q = n.nodes.new('ShaderNodeMath'); q.operation = kind; q.use_clamp = clampit
        for i, v in enumerate([a, c]):
            if v is None: continue
            if hasattr(v, 'type') and not isinstance(v, (int, float)): n.links.new(v, q.inputs[i])
            else: q.inputs[i].default_value = v
        return q.outputs[0]
    x, y = op('ABSOLUTE', sep.outputs[0]), op('ABSOLUTE', sep.outputs[1]); dx, dy = op('SUBTRACT', 3.15, x), op('SUBTRACT', 1.95, y); edge = op('MINIMUM', dx, dy)
    ridge = op('MULTIPLY', op('SINE', op('MULTIPLY', op('ADD', sep.outputs[0], sep.outputs[1]), 15.0)), op('LESS_THAN', edge, 0.42)); frame = op('MULTIPLY', op('LESS_THAN', op('ABSOLUTE', op('SUBTRACT', edge, 0.62)), 0.07), 1.4)
    hx, hy = op('SUBTRACT', op('MODULO', op('ADD', sep.outputs[0], 30.0), 0.86), 0.43), op('SUBTRACT', op('MODULO', op('ADD', sep.outputs[1], 30.35), 0.80), 0.40); hole = op('MULTIPLY', op('LESS_THAN', op('SQRT', op('ADD', op('MULTIPLY', hx, hx), op('MULTIPLY', hy, hy))), 0.105), op('GREATER_THAN', edge, 0.85))
    noise = n.nodes.new('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value = 7; noise.inputs['Detail'].default_value = 8; n.links.new(co.outputs['Object'], noise.inputs['Vector'])
    h = op('ADD', op('ADD', op('MULTIPLY', ridge, 0.5), frame), op('ADD', op('MULTIPLY', hole, -2.6), op('MULTIPLY', noise.outputs[0], 0.8))); bump = n.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.85; bump.inputs['Distance'].default_value = 0.10; n.links.new(h, bump.inputs['Height']); n.links.new(bump.outputs[0], b.inputs['Normal'])
    ramp = n.nodes.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].color = (*srgb('9c5a20'), 1); ramp.color_ramp.elements[1].color = (*srgb('e6b468'), 1); ramp.color_ramp.elements[0].position = 0.18; ramp.color_ramp.elements[1].position = 0.75
    t = op('SUBTRACT', op('ADD', op('MULTIPLY', noise.outputs[0], 0.7), op('MULTIPLY', edge, 0.42)), op('MULTIPLY', hole, 0.7), True); n.links.new(t, ramp.inputs[0]); n.links.new(ramp.outputs[0], b.inputs['Base Color']); return m
def scrubbed():
    m = mat('steel', (0.70, 0.71, 0.73), 0.2, Metallic=1.0); n = m.node_tree; b = n.nodes['Principled BSDF']; co = n.nodes.new('ShaderNodeTexCoord'); link = n.links.new
    def scratch(scale, stretch, turn, detail):
        at = n.nodes.new('ShaderNodeMapping'); at.vector_type = 'TEXTURE'; at.inputs['Scale'].default_value = (1 / scale, 1 / (scale * stretch), 1 / scale); at.inputs['Rotation'].default_value = (0, 0, turn); link(co.outputs['Object'], at.inputs['Vector']); t = n.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 1; t.inputs['Detail'].default_value = detail; link(at.outputs[0], t.inputs['Vector']); r = n.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = 0.66; r.color_ramp.elements[1].position = 0.72; link(t.outputs[0], r.inputs[0]); return r.outputs[0]
    def op(kind, a, c, clamp=False):
        q = n.nodes.new('ShaderNodeMath'); q.operation = kind; q.use_clamp = clamp
        for k, v in enumerate((a, c)):
            if hasattr(v, 'node'): link(v, q.inputs[k])
            else: q.inputs[k].default_value = v
        return q.outputs[0]
    ring = n.nodes.new('ShaderNodeTexWave'); ring.wave_type = 'RINGS'; ring.rings_direction = 'Z'; ring.inputs['Scale'].default_value = 9; ring.inputs['Distortion'].default_value = 0.4; ring.inputs['Detail'].default_value = 6; ring.inputs['Detail Scale'].default_value = 3; link(co.outputs['Object'], ring.inputs['Vector'])
    marks = op('ADD', op('ADD', scratch(0.5, 40, 0.5, 3), scratch(0.4, 52, 1.7, 3)), scratch(0.6, 38, 2.6, 3), True); smudge = n.nodes.new('ShaderNodeTexNoise'); smudge.inputs['Scale'].default_value = 0.45; smudge.inputs['Detail'].default_value = 5; link(co.outputs['Object'], smudge.inputs['Vector'])
    link(op('ADD', op('ADD', op('MULTIPLY', marks, 0.09), op('MULTIPLY', smudge.outputs[0], 0.20)), 0.06), b.inputs['Roughness']); bump = n.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.10; bump.inputs['Distance'].default_value = 0.02; link(op('ADD', ring.outputs[1], op('MULTIPLY', marks, -0.35)), bump.inputs['Height']); link(bump.outputs[0], b.inputs['Normal']); return m
def plate():
    s = fresh(); table(); steel = scrubbed(); lathe('plate', [(0.01, 0.25), (5.2, 0.25), (6.3, 0.27), (6.9, 0.45), (7.4, 0.95), (7.75, 1.25), (8.6, 1.38), (8.85, 1.36), (8.95, 1.28), (8.8, 1.18), (7.8, 1.08), (7.2, 0.6), (6.4, 0.1), (0.01, 0.08)], steel, 160)
    m = biscuits(); biscuit(m, -1.6, 1.5, 0.66, 0.35); biscuit(m, 1.7, -1.3, 0.66, -0.5); biscuit(m, 0.2, 0.4, 1.40, 1.25, 0.03); crumb = mat('crumb', srgb('c98a42'), 0.9)
    for _ in range(46):
        a, r = random.random() * 6.283, 2.5 + random.random() * 3.6; q = 0.04 + random.random() ** 3 * 0.16; bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=q, location=(r * math.cos(a), r * math.sin(a), 0.27 + q * 0.6)); o = bpy.context.object; o.scale = (1, 0.6 + random.random() * 0.5, 0.7); o.data.materials.append(crumb)
    shoot(s, 'plate', 22.5, 640, (0.8, -0.4))

def flower(cx, cy, size, hue, dark, petals, turn=0):                 # ruffled petals set in a spiral, the way a marigold grows
    ms = [mat(f'p{i}', tuple(a + (b - a) * i / 3 for a, b in zip(srgb(dark), srgb(hue))), 0.6, Subsurface_Weight=0.25, Subsurface_Scale=0.3, Sheen_Weight=0.2) for i in range(4)]
    for i in range(petals):
        u = (i + 0.5) / petals; a = i * 2.39996 + turn + random.gauss(0, 0.08); r = size * math.sqrt(u); up = (1 - u) ** 0.8; lean = 0.25 + 1.12 * u + random.gauss(0, 0.10); long = size * (0.40 + 0.34 * u) * (1 + random.gauss(0, 0.10)); wide = size * (0.30 + 0.16 * u); v, f = [], []; nu, nv = 13, 10; ph = random.random() * 6
        for j in range(nv):
            q = j / (nv - 1); half = wide * 0.5 * (0.35 + 1.1 * q - 0.42 * q ** 3)
            for k in range(nu): e = k / (nu - 1) * 2 - 1; ruff = 0.075 * size * q ** 2 * math.sin(e * 4.6 + ph) + 0.022 * size * q * math.cos(e * 9 + ph); v.append((e * half, q * long * (1 - 0.10 * e * e), ruff + 0.16 * size * q * q * (1 - 0.5 * u) - 0.10 * size * e * e * q))
        for j in range(nv - 1):
            for k in range(nu - 1): f.append((j * nu + k, j * nu + k + 1, (j + 1) * nu + k + 1, (j + 1) * nu + k))
        o = mesh('petal', v, f, ms[min(3, int((0.35 + 0.65 * u + random.gauss(0, 0.12)) * 4) if u < 1 else 3) if u > 0.02 else 0]); o.rotation_mode = 'XYZ'; o.rotation_euler = (math.pi / 2 - lean, 0, a - math.pi / 2); o.location = (cx + r * 0.42 * math.cos(a), cy + r * 0.42 * math.sin(a), size * (0.12 + 0.62 * up)); t = o.modifiers.new('t', 'SOLIDIFY'); t.thickness = 0.012 * size
def marigold():
    s = fresh(); table(); flower(0, 0, 3.1, 'ff9a12', 'd95204', 230)
    for x, y, t in [(4.4, -2.6, 0.7), (-3.9, -3.4, 2.2), (5.0, 1.4, 4.0)]: loose(x, y, t, 'ff8d0a')
    shoot(s, 'marigold', 14, 560, (0.5, -0.4))
def bud(): s = fresh(); table(); flower(0, 0, 2.3, 'ffd21f', 'e89a05', 170, 1); loose(3.2, 2.2, 1.0, 'ffc815'); shoot(s, 'bud', 10.5, 420, (0.4, -0.2))
def loose(x, y, t, hue):
    v, f = [], []; nu, nv = 13, 12
    for j in range(nv):
        q = j / (nv - 1); half = 0.62 * (0.3 + 1.15 * q - 0.45 * q ** 3)
        for k in range(nu): e = k / (nu - 1) * 2 - 1; v.append((e * half, q * 1.9 * (1 - 0.1 * e * e), 0.05 + 0.32 * q * (1 - q) * 2 + 0.14 * q * math.sin(e * 5) + 0.10 * e * e))
    for j in range(nv - 1):
        for k in range(nu - 1): f.append((j * nu + k, j * nu + k + 1, (j + 1) * nu + k + 1, (j + 1) * nu + k))
    o = mesh('loose', v, f, mat('l', srgb(hue), 0.6, Subsurface_Weight=0.2)); o.location = (x, y, 0.02); o.rotation_euler = (0, 0, t)
for n in WANT: globals()[n]()
