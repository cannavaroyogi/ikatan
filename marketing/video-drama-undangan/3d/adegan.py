"""11 adegan NARASI.md. Pakai: python adegan.py <nomor> <uji|gambar|video|final> <awalan keluaran> <folder .blend karakter>
final = render GPU. Lingkungan: FPS_OUT=30 SPP=96 UKURAN=1080x1920 PERANGKAT=OPTIX FRAME=awal-akhir (opsional)"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from karakter import *
from PIL import ImageFont
BL = '.'; RANI = os.environ.get('RANI', 'RaniHijab')   # atau RANI=Rani untuk versi rambut panjang
FPS = 12; HERE = os.path.dirname(os.path.abspath(__file__))
DUR = [3, 2, 1.5, 1.5, 3, 6, 5, 5, 5, 3, 5]
SAGE, GOLD, CREAM, INK, RED, WA = '#2F4A3A', '#D9B77E', '#FBF8F3', '#1F2A24', '#C8463B', '#25D366'
def font(n, s, w=None):
    f = ImageFont.truetype(f'{HERE}/font/{n}.ttf', s)
    f.set_variation_by_axes([w or (700 if n == 'cg' else 800)]); return f
def txt(d, x, y, t, n, s, c, w=None, a='mm'): d.text((x, y), t, font=font(n, s, w), fill=c, anchor=a)

# ---- bantuan animasi ----
def key(o, path, fr, idx=-1):
    for f, v in fr.items():
        if idx >= 0: getattr(o, path)[idx] = v
        else: setattr(o, path, v)
        o.keyframe_insert(path, index=idx, frame=f)
def pop(o, f, s=1.0, d=5): key(o, 'scale', {0: (0,)*3, f: (0,)*3, f+d*.6: (s*1.18,)*3, f+d: (s,)*3})
def show(o, a, b=999):
    for f, h in ((0, a > 0), (a, False), (b, True)): o.hide_render = h; o.keyframe_insert('hide_render', frame=f)
def load(who, loc=(0, 0, 0), rz=0, s=1, grey=False):
    with bpy.data.libraries.load(f'{BL}/{who}.blend') as (a, b): b.objects = [n for n in a.objects]
    new = [o for o in b.objects if o]; [bpy.context.collection.objects.link(o) for o in new]
    r = next(o for o in new if o.type == 'ARMATURE'); r.location = loc; r.rotation_euler.z = math.radians(rz); r.scale = (s,)*3; r['n'] = who
    r['ik'] = {}; ik = {o.name.split('_IK.')[1][0]: o for o in new if '_IK.' in o.name}; IK[r.name] = ik; None if grey else BICARA.add(r.name)
    if grey:
        g = material('Abu', '#A39C90', .85)
        for o in new:
            if o.type == 'MESH':
                if any(k in o.name for k in ('_mata_', '_kilau', '_bulu', '_gigi', '_lidah', '_alis', '_kelopak')): bpy.data.objects.remove(o); continue
                o.data.materials.clear(); o.data.materials.append(g)
    return r
IK = {}
def arm(r, s, fr): key(IK[r.name][s], 'location', fr)
def bone(r, b, fr, ax=0):
    for f, v in fr.items(): pb = r.pose.bones[b]; pb.rotation_euler[ax] = math.radians(v); pb.keyframe_insert('rotation_euler', index=ax, frame=f)
def look(r, fr):     # (kiri-kanan, atas-bawah) derajat
    for s in 'LR': bone(r, 'mata.'+s, {f: v[0] for f, v in fr.items()}, 2); bone(r, 'mata.'+s, {f: v[1] for f, v in fr.items()}, 0)
def blink(r, *fs, base=0):
    lid(r, base, 0)
    for f in fs: lid(r, base, f-1.5); lid(r, 1, f); lid(r, base, f+2)
def alive(r, n, amp=1.0, ph=0):   # napas & ayunan kecil + rambut menyusul
    for f in range(0, n+7, 6):
        t = f/12*2*math.pi/2.2+ph; bone(r, 'tulang', {f: amp*1.5*math.sin(t)}, 0); bone(r, 'dada', {f: amp*2.2*math.sin(t*.5+1)}, 2)
        if 'Rani' in r['n']: bone(r, 'rambut', {f: amp*2.5*math.sin(t-.9)}, 2); bone(r, 'rambut2', {f: amp*4*math.sin(t-1.5)}, 2)
def rest(r, n):
    for s, m in (('L', 1), ('R', -1)): arm(r, s, {0: (m*1.12, -.45, 3.35 if 'Rani' in r['n'] else 3.45)}); fingers(r, s, 'santai', 0)
def kam(fr, lens=60, fstop=None):   # {f: (lokasi, lihat)}
    c = None
    for f, (a, b) in sorted(fr.items()):
        if c is None: c = camera(a, b, lens, fstop); c.rotation_mode = 'QUATERNION'
        q = (Vector(b)-Vector(a)).to_track_quat('-Z', 'Y'); q = q if q.dot(c.rotation_quaternion) >= 0 or f == 0 else -q
        c.location = a; c.rotation_quaternion = q; c.keyframe_insert('location', frame=f); c.keyframe_insert('rotation_quaternion', frame=f)
        if fstop: c.data.dof.focus_distance = (Vector(b)-Vector(a)).length; c.data.dof.keyframe_insert('focus_distance', frame=f)
    return c
def bicara(n):   # gerak mulut dari suara: bicara.json = {adegan: [{who, f0, env}]}, env 24 nilai per detik
    fn = os.environ.get('SUARA', HERE+'/bicara.json')
    if not os.path.exists(fn): return
    import json
    rigs = {('Rani' if 'Rani' in o['n'] else 'Dimas'): o for o in bpy.data.objects if o.type == 'ARMATURE' and 'n' in o and o.name in BICARA}
    for q in json.load(open(fn)).get(str(n), []):
        r = rigs.get(q['who'])
        if not r: continue
        cemas = n in (1, 2); prev = None; E = q['env']+[0]
        for i, v in enumerate(E):
            e = ('panikt' if v < .30 else 'panik') if cemas else 'senyum' if v < .16 else 'bicara' if v < .52 else 'tawa' if v < .85 or i % 5 else 'o'
            if i == len(E)-1: e = 'panik' if cemas else 'tawa' if q.get('akhir', 1) else 'senyum'
            if e != prev: face(r, e, q['f0']+i/2); prev = e
BICARA = set()
# ---- properti ----
def empty(loc=(0, 0, 0)): o = bpy.data.objects.new('grup', None); bpy.context.collection.objects.link(o); o.location = loc; return o
def rbox(size, mat, r=.08, loc=(0, 0, 0), par=None, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0)); o = bpy.context.object; o.scale = size; bpy.ops.object.transform_apply(location=False); o.data.materials.append(mat)
    if r: b = o.modifiers.new('b', 'BEVEL'); b.width = min(r, min(size)*.49); b.segments = 4; bpy.ops.object.shade_smooth()
    o.location = loc; o.rotation_euler = rot; o.parent = par; return o
def cyl(r, h, mat, loc=(0, 0, 0), par=None, rot=(0, 0, 0), bev=.05):
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=r, depth=h); o = bpy.context.object; o.data.materials.append(mat); bpy.ops.object.shade_auto_smooth(angle=.7) if False else None
    b = o.modifiers.new('b', 'BEVEL'); b.width = min(bev, h*.45); b.segments = 3; b.limit_method = 'ANGLE'; [setattr(p, 'use_smooth', True) for p in o.data.polygons]; w = o.modifiers.new('w', 'WEIGHTED_NORMAL'); o.location = loc; o.rotation_euler = rot; o.parent = par; return o
def ball(r, mat, loc, par=None, sc=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=r); o = bpy.context.object; o.scale = sc; o.data.materials.append(mat); bpy.ops.object.shade_smooth(); o.location = loc; o.parent = par; return o
def sheet(w, h, im, name, loc=(0, 0, 0), par=None, emit=0, rot=(0, 0, 0)):   # bidang bergambar menghadap -Y, sudut membulat
    r = min(w, h)*.07; P = [(sx*(w/2-r)+r*math.cos(a), 0, sz*(h/2-r)+r*math.sin(a)) for sx, sz, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)) for a in np.radians(np.linspace(a0, a0+90, 6))]
    uv_wrap[0] = 99; o = add(name, P, [tuple(range(24))[::1]], material('G_'+name, rough=.45 if emit else .8, img=image(name, im) if name not in bpy.data.images else bpy.data.images[name], emit=emit), uv=[(p[0]/w+.5, p[2]/h+.5) for p in P], smooth=False)
    o.location = loc; o.rotation_euler = rot; o.parent = par; return o
def phone(screens, loc, rot=(0, 0, 0), s=1):   # screens: [(gambar, nama, mulai, akhir)]
    g = empty(loc); g.rotation_euler = rot; g.scale = (s,)*3; rbox((2.3, .24, 4.6), material('HP', '#1B201D', .3, coat=.6), .11, par=g); rbox((2.36, .15, 4.66), material('RangkaHP', '#D9B77E', .25, metal=1), .075, par=g)
    for im, n, a, b in screens: o = sheet(2.12, 4.40, im, n, (0, -.128, 0), g, emit=.50); show(o, a, b)
    return g
def scr(fn, bg=CREAM):
    im = Image.new('RGB', (424, 880), bg); d = ImageDraw.Draw(im); fn(d, im); d.rounded_rectangle((152, 16, 272, 42), 13, fill='#111'); return im
def rings(d, x, y, r=38, w=9): d.ellipse((x-r*1.6, y-r, x+r*.4, y+r), outline=GOLD, width=w); d.ellipse((x-r*.4, y-r, x+r*1.6, y+r), outline=SAGE, width=w)
def invite(im_or_size, bg, fg, label=None, hill=None):
    w, h = im_or_size; im = Image.new('RGB', (w, h), bg); d = ImageDraw.Draw(im); m = w//16
    if hill:
        for i, c in enumerate(hill): d.polygon([(0, h)]+[(x, h*(.70+.09*i)+math.sin(x/w*5+i*2)*h*.035) for x in range(0, w+1, 4)]+[(w, h)], fill=c)
    d.rounded_rectangle((m, m, w-m, h-m), m, outline=fg, width=max(2, w//90))
    for sx in (0, 1):
        for sy in (0, 1):
            for k in range(5):
                a = math.radians(k*22.5); L = w*.20; ox, oy = (m*1.6 if not sx else w-m*1.6), (m*1.6 if not sy else h-m*1.6); ex, ey = ox+(1-2*sx)*L*math.cos(a), oy+(1-2*sy)*L*math.sin(a); d.line((ox, oy, ex, ey), fill=fg, width=max(2, w//120)); q = w*.022; d.ellipse((ex-q, ey-q, ex+q, ey+q), fill=fg)
    txt(d, w/2, h*.40, 'Rani', 'cg', int(w*.24), fg); txt(d, w/2, h*.50, '&', 'cg', int(w*.13), fg); txt(d, w/2, h*.60, 'Dimas', 'cg', int(w*.24), fg)
    if label: txt(d, w/2, h*.83, label, 'pj', int(w*.075), fg if not hill else '#FFFFFF')
    return im
def cardim():
    im = Image.new('RGB', (360, 260), '#F4ECDA'); d = ImageDraw.Draw(im); d.rounded_rectangle((14, 14, 346, 246), 10, outline='#C9A96A', width=4); txt(d, 180, 105, 'Undangan', 'cg', 60, '#5B5140'); d.line((110, 160, 250, 160), fill='#C9A96A', width=4); txt(d, 180, 195, 'Pernikahan', 'pj', 24, '#8A7E68'); return im
def card(loc, rot=(0, 0, 0), s=1):
    g = empty(loc); g.rotation_euler = rot; g.scale = (s,)*3; rbox((1.7, .07, 1.22), material('Kertas', '#EFE6D2', .85), .02, par=g); sheet(1.66, 1.18, cardim(), 'kartu', (0, -.037, 0), g); sheet(1.66, 1.18, cardim(), 'kartu', (0, .037, 0), g, rot=(0, 0, math.pi)); return g
def confetti(n, N, area=(5, 3, 13)):
    cs = [material('K'+c, c, .5) for c in (GOLD, CREAM, '#E08A6B', '#8FB59C', RED)]
    for i in range(n):
        x, y, z = rng.uniform(-area[0], area[0]), rng.uniform(-area[1], area[1]), rng.uniform(3, area[2]); o = rbox((.2, .02, .13), cs[i % 5], 0, (x, y, z)); a = rng.uniform(0, 6, 3)
        key(o, 'location', {0: (x, y, z+5), N: (x+rng.uniform(-.8, .8), y, z-3)}); key(o, 'rotation_euler', {0: tuple(a), N: tuple(a+rng.uniform(-9, 9, 3))})
gold = lambda: material('Emas', '#D9A441', .28, metal=1)
def bgkey(c0, c1, a, b):
    m = bpy.data.materials['Latar'+c0].node_tree.nodes['Principled BSDF'].inputs['Base Color']
    for f, c in ((a, c0), (b, c1)): m.default_value = (*lin(c), 1); m.keyframe_insert('default_value', frame=f)
def spark(center, f, n=10, R=1.8):
    for i in range(n):
        a = i/n*6.283; p = V(*center); q = p+V(math.cos(a), -.1, math.sin(a))*R*rng.uniform(.8, 1.2); o = ball(.07, material('Kilat', '#FFE3A0', emit=4), tuple(p)); key(o, 'location', {f: tuple(p), f+7: tuple(q)}); key(o, 'scale', {0: (0,)*3, f: (0,)*3, f+2: (1,)*3, f+8: (0,)*3})

# ---- adegan ----
def a1(N):
    studio('#C4B9A3', False); r = load(RANI, (-.75, 0, 0), 8); rest(r, N); alive(r, N, 1.2); face(r, 'panik'); blink(r, 9, 29)
    for (X, Y, n, sd) in ((2.0, 1.9, 74, 0), (-2.6, 3.6, 62, 3), (.4, 4.6, 86, 5)):
        g = empty((X, Y, 0)); key(g, 'rotation_euler', {f: (0, math.radians(1.6*math.sin(f/5+sd)), 0) for f in range(0, N+7, 6)})
        for i in range(n):
            o = rbox((2.5, 1.9, .125), material(f'Tumpuk{i%4}', ['#F1E8D5', '#E6DAC1', '#EFE2C8', '#D9CBB0'][i % 4], .85), .02, (.28*math.sin(i*.21+sd)+rng.uniform(-.13, .13), rng.uniform(-.12, .12), .07+i*.135), g, (0, 0, rng.uniform(-.16, .16)))
    for i in range(16): card((rng.uniform(-4, 4), rng.uniform(-3.2, 1), .05+i*.01), (math.pi/2*-1, 0, rng.uniform(0, 6)))
    c = card((-.75, -.4, 13)); h = 15; key(c, 'location', {0: (-.4, -.4, 13), h: (-.75, -.35, 8.05), h+5: (-1.7, -1.6, 8.9), h+13: (-2.9, -3, 2)}); key(c, 'rotation_euler', {0: (1, .5, 0), h: (1.5, .1, .4), h+13: (5, 2, 1)})
    bone(r, 'kepala', {0: -8, h-1: -8, h+1: 14, h+5: -3, N: 2}); bone(r, 'kepala', {0: 10, h: 0, h+8: -9, N: 8}, 1); look(r, {0: (14, 16), h-1: (0, 18), h+3: (0, 0), h+10: (-12, 4), N: (12, 6)})
    arm(r, 'L', {0: (1.0, -1.0, 4.5), h: (1.05, -1.0, 4.8), h+4: (.95, -.72, 5.75), N: (.93, -.72, 5.8)}); arm(r, 'R', {0: (-1.0, -1.0, 4.5), h: (-1.05, -1.0, 4.8), h+4: (-.95, -.72, 5.75), N: (-.93, -.72, 5.8)})
    for s in 'LR': fingers(r, s, 'buka', 0)
    sw = ball(.10, material('Keringat', '#8FD3EE', .08, coat=1), (0, 0, 0), sc=(1, 1, 1.5)); sw.parent = r; sw.parent_type = 'BONE'; sw.parent_bone = 'kepala'; b = r.data.bones['kepala']; sw.matrix_parent_inverse = (b.matrix_local@Matrix.Translation((0, b.length, 0))).inverted()   # ikut gerak kepala
    key(sw, 'location', {0: (-.65, -.76, 6.82), N: (-.67, -.74, 6.52)} if 'Hijab' in RANI else {0: (-.60, -.80, 7.22), N: (-.70, -.76, 6.7)})
    kam({0: ((.3, -21, 2.6), (0, 0, 5.4)), N: ((-.4, -13.5, 5.2), (-.45, 0, 6.0))})
def a2(N):
    studio('#C9BFAB', False); w = material('Dinding', '#DDD2BC', .9); rbox((13, .5, 11), w, .05, (0, 4.2, 5.5)); im = Image.new('RGB', (900, 170), SAGE); d = ImageDraw.Draw(im); txt(d, 450, 82, 'PERCETAKAN', 'pj', 104, '#F6EFDF'); rbox((7.2, .3, 1.45), material('PapanS', '#24392D', .6), .1, (0, 3.85, 9.6)); sheet(6.9, 1.3, im, 'papan', (0, 3.68, 9.6))
    for i in range(12): rbox((.6, 2.0, .12), material('Aw%d' % (i % 2), [CREAM, '#8C9A86'][i % 2], .8), .04, (-3.3+i*.6, 3.0, 8.0), rot=(math.radians(24), 0, 0))
    rbox((2.3, .2, 5.4), material('Pintu', '#6F5A44', .6), .08, (-2.0, 3.9, 2.7)); ball(.11, gold(), (-1.15, 3.72, 2.8)); rbox((3.4, .2, 3.1), material('Bingkai', '#6F5A44', .6), .08, (1.6, 3.92, 4.6)); rbox((3.05, .1, 2.75), material('Kaca', '#F3DFB0', .3, emit=.35), .03, (1.6, 3.8, 4.6))
    for i in range(5): rbox((.42, .5, .5+.22*((i*3) % 4)), material(f'Tumpuk{i%4}', '#EFE2C8', .85), .02, (.45+i*.57, 3.6, 3.5+.11*((i*3) % 4)))
    g = empty((3.15, 2.9, 10.4)); g.location = (0, 3.7, 11.2); g.scale = (.95,)*3; cyl(1.0, .3, material('Jam', '#6F5A44', .5), par=g, rot=(math.pi/2, 0, 0)); cyl(.86, .1, material('Muka', '#FBF6EA', .6), (0, -.14, 0), g, (math.pi/2, 0, 0))
    for L, sp, wd in ((.72, 5, .07), (.46, .9, .1)): e = empty(); e.parent = g; e.location = (0, -.24, 0); rbox((wd, .05, L), material('Jarum', INK, .4), .02, (0, 0, L/2-.05), e); key(e, 'rotation_euler', {f: (0, f/N*sp*6.283*(f/N), 0) for f in range(N+1)})
    for i, (x, wh, s) in enumerate(((-2.7, 'Dimas', .80), (-1.35, 'Rani', .82), (.05, 'Dimas', .76))):
        p = load(wh, (x, 1.0, 0), -70, s, True); rest(p, N); alive(p, N, 1.6, i*2); key(p, 'location', {0: (x, 1.0, 0), N*.5: (x, 1.0, 0), N*.62: (x-.25, 1, 0), N: (x-.25, 1, 0)}); face(p, 'senyum')
        for o in list(p.children):
            if 'ekspresi' in o and o['ekspresi'] != 'senyum': o.hide_render = True
    r = load(RANI, (1.75, -.6, 0), -28, .86); rest(r, N); alive(r, N, 1.4); face(r, 'panik'); blink(r, 11); look(r, {0: (-18, 6), N*.5: (-18, 6), N*.6: (8, 2), N: (8, 2)}); bone(r, 'kepala', {0: -14, N*.5: -14, N*.65: 16, N: 18}, 1); bone(r, 'kepala', {0: -3, N: 5}, 2)
    arm(r, 'L', {0: (.95, -.45, 3.75)}); arm(r, 'R', {0: (-.95, -.45, 3.75)})
    for f in range(0, N+1, 3): bone(r, 'kaki.L', {f: -16 if (f//3) % 2 else 0})
    kam({0: ((3.5, -21, 5.6), (.1, 1, 5.6)), N-3: ((2.6, -20, 5.6), (.1, 1, 5.6)), N: ((5, -20, 5.6), (3.0, 1, 5.6))})
def a3(N):
    studio('#CFC3AB', False); im = Image.new('RGB', (720, 1000), '#F6EEDC'); d = ImageDraw.Draw(im); d.rounded_rectangle((34, 34, 686, 966), 26, outline='#C9A96A', width=7); d.rounded_rectangle((52, 52, 668, 948), 20, outline='#C9A96A', width=2)
    for sx in (0, 1):
        for sy in (0, 1):
            for k in range(9): a = math.radians(k*11.25); L = 90+44*(k % 2); ox, oy = 78 if not sx else 642, 78 if not sy else 922; ex, ey = ox+(1-2*sx)*L*math.cos(a), oy+(1-2*sy)*L*math.sin(a); d.line((ox, oy, ex, ey), fill='#C9A96A', width=4); d.ellipse((ex-9, ey-9, ex+9, ey+9), fill='#C9A96A')
    txt(d, 360, 270, 'Undangan', 'cg', 100, '#5B4A2E'); txt(d, 360, 420, 'Kepada Yth.', 'pj', 42, '#6B604B', 500); txt(d, 360, 530, 'Bapak Bubi', 'cg', 128, INK); txt(d, 360, 690, 'Rani & Dimas', 'cg', 66, '#8A6A34'); txt(d, 360, 770, 'Sabtu, 13 Maret 2027', 'pj', 32, '#6B604B', 500)
    g = empty((0, 0, 5)); g.rotation_euler = (math.radians(-9), 0, math.radians(-5)); rbox((5.3, .12, 7.36), material('Kertas', '#EFE6D2', .85), .05, par=g); sheet(5.2, 7.22, im, 'salah', (0, -.064, 0), g)
    for i in range(3): rbox((5.3, .1, 7.36), material('Kertas'), .05, (.25*i-.2, .5+.3*i, 4.9), rot=(math.radians(-9), math.radians(5+4*i), 0))
    red = material('Merah', RED, .35, coat=.5); bpy.ops.mesh.primitive_torus_add(major_radius=1, minor_radius=.055, major_segments=96, minor_segments=16); t = bpy.context.object; t.data.materials.append(red); bpy.ops.object.shade_smooth(); t.parent = g; t.rotation_euler = (math.pi/2, 0, 0); t.location = (0, -.16, -.22); key(t, 'scale', {0: (0,)*3, 4: (0,)*3, 7: (2.6, .80, 1.7), 9: (2.28, .56, 1.5)})
    for a, f in ((45, 11), (-45, 13)): b = rbox((3.0, .26, .36), red, .12, (0, -.5, 0), g, (0, math.radians(a), 0)); key(b, 'location', {0: (1.3, -9, -2.3), f-2: (1.3, -9, -2.3), f: (1.3, -.3, -2.3)}); key(b, 'scale', {0: (0,)*3, f-2: (0,)*3, f-1: (.62,)*3})
    kam({0: ((0, -21, 5.6), (0, 0, 5)), 6: ((0, -15.5, 5.2), (0, 0, 4.85)), N: ((0, -14.5, 5.1), (0, 0, 4.7))})
def a4(N):
    studio('#CDBFA5', False); g = empty((0, 0, 0)); lt = material('Kulit sapi', '#8A5A35', .55, coat=.15, bump=((60, 60, 1), .2)); dk = material('Jahitan', '#5C3A20', .6)
    b = rbox((4.6, 3.2, 1.5), lt, .55, (0, 0, .8), g); sb = b.modifiers.new('s', 'SUBSURF'); sb.render_levels = 1; f1 = rbox((4.66, 1.8, .22), dk, .1, (0, -.75, 1.55), g); cl = ball(.24, gold(), (0, -1.45, 1.72), g, (1, 1, .5))
    key(g, 'scale', {0: (1, 1, 1.25), 3: (1.05, 1.05, 1.4), 7: (.97, 1, .8), 10: (1.05, 1.04, .62), 13: (1.0, 1, .42), N: (1.07, 1.06, .30)}); key(g, 'rotation_euler', {0: (0, 0, .15), 5: (0, .06, .05), 9: (0, -.06, .2), N: (0, 0, .12)})
    for i in range(12):
        o = empty(); cyl(.52, .13, gold(), par=o, bev=.04); cyl(.36, .16, material('EmasTua', '#B9822C', .35, metal=1), par=o, bev=.03); a = i*2.4; R = 2.1+1.5*((i*.37) % 1); f0 = 1+i*1.0; p1 = (math.cos(a)*R, math.sin(a)*R*.8-.6, .12)
        key(o, 'scale', {0: (0,)*3, f0-1: (0,)*3, f0: (1,)*3}); key(o, 'location', {f0-1: (0, .6, 1.3), f0+3: (p1[0]*.55, p1[1]*.5, 4.2+(i % 3)*.7), f0+7: p1}); key(o, 'rotation_euler', {f0-1: (0, 0, 0), f0+7: (12.566 if i % 2 else 6.283, 0, a)})
    kam({0: ((0, -13.5, 12.5), (0, 0, 1.7)), N: ((0, -12, 11.2), (0, 0, 1.5))})
def logoscr(): return scr(lambda d, im: (rings(d, 212, 390, 62, 15), txt(d, 212, 520, 'ikatan.live', 'cg', 84, SAGE)))
def a5(N):
    studio('#BDB29B', True); r = load('Dimas', (-1.0, 0, 0), 10); rest(r, N); alive(r, N); sn = 12; blink(r, 5, 25); face(r, 'senyum', 0); face(r, 'tawa', sn+2)
    arm(r, 'R', {0: (-1.12, -.45, 3.45), 3: (-1.15, -.6, 3.6), 8: (-1.15, -1.55, 5.75), sn-1: (-1.15, -1.6, 5.65), sn+1: (-1.25, -1.6, 6.05), N: (-1.22, -1.55, 5.95)}); fingers(r, 'R', 'santai', 0); fingers(r, 'R', 'jentik', 7); fingers(r, 'R', 'jentik', sn-1); fingers(r, 'R', 'kepal', sn+1); bone(r, 'jari0a.R', {sn+1: -6, N: -6}); bone(r, 'jari0b.R', {sn+1: -6, N: -6})
    bone(r, 'kepala', {0: 0, 8: 5, sn+1: -5, N: -3}, 2); bone(r, 'kepala', {0: 0, sn: 0, sn+6: 22, N: 22}, 1); look(r, {0: (0, 0), sn+2: (0, 0), sn+6: (14, -4), N: (14, -4)}); arm(r, 'L', {0: (1.12, -.45, 3.45), sn+3: (1.12, -.45, 3.45), sn+9: (1.35, -1.25, 4.1), N: (1.35, -1.25, 4.1)}); fingers(r, 'L', 'buka', sn+9)
    P = (1.45, -1.9, 5.3); p = phone([(logoscr(), 'logo', 0, 999)], P, (math.radians(-4), 0, math.radians(-10))); key(p, 'scale', {0: (0,)*3, sn+1: (0,)*3, sn+4: (.86,)*3, sn+6: (.74,)*3}); key(p, 'location', {sn+1: (1.45, -1.9, 4.2), sn+6: P, N: (1.45, -1.9, 5.45)})
    for i in range(16):
        a = i*2.399; R = 2.2+1.3*((i*.61) % 1); q = V(math.cos(a)*R*.95, .8+1.4*((i*.37) % 1)-(1.6 if i % 4 == 0 else 0), 5.4+math.sin(a)*R*1.45); c = card(tuple(q), s=.8); e = rng.uniform(-1, 1, 3)
        key(c, 'location', {0: tuple(q+V(0, 0, 1.6)), sn: tuple(q), sn+5+i*.35: tuple(q), sn+11+i*.35: (P[0], P[1]-.2, P[2])}); key(c, 'rotation_euler', {0: tuple(e*1.4), sn: tuple(e*.5), sn+5: tuple(e*.5), sn+11+i*.35: (3, 2, 5)}); key(c, 'scale', {0: (.8,)*3, sn+7+i*.35: (.8,)*3, sn+11+i*.35: (0,)*3})
    spark((-2.1, -1.9, 6.6), sn, 12, 1.1); spark(P, sn+17, 12, 2.3); bgkey('#BDB29B', '#3E6350', sn, sn+5)
    kam({0: ((0, -17, 6), (0, 0, 5.6)), sn+16: ((.1, -16, 6), (.1, 0, 5.6)), N-4: ((.4, -14.5, 5.8), (.45, 0, 5.5)), N: ((1.35, -7.6, 5.5), (1.45, -1.9, 5.45))})
TH = [('Sage', '#F5F2E8', SAGE, ['#C9D8C8', '#8FAE97', '#4C6B58']), ('Jawa', '#3A2415', '#E2B867', None), ('Malam', '#1C2546', '#F4D98C', ['#2A3766', '#18203F', '#0F1530']), ('Merpati', '#FBE9E6', '#A0175E', None), ('Senja', '#F7C995', '#8E3B27', ['#E58F62', '#BF5C45', '#7C3338']), ('Laut', '#D8EDF0', '#1F5B6B', ['#8CC5CC', '#4F97A3', '#2A6C7B']), ('Kawung', '#F3E3C3', '#6B4327', None), ('Pixel', '#E3DBF4', '#4B3A86', ['#B9A9E3', '#8673C2', '#54419A'])]
def a6(N):
    studio('#5F8A72', True); cyl(2.5, .5, material('AlasS', '#4C6B58', .7), (0, 0, .25), bev=.12); cyl(2.0, .3, material('AlasC', '#E9DDC4', .7), (0, 0, .62), bev=.1)
    def f(d, im):
        txt(d, 212, 100, 'Pilih tema', 'pj', 44, SAGE)
        for i in range(6): im.paste(invite((176, 226), *TH[i][1:3], None, TH[i][3]), (28+(i % 2)*192, 146+(i//2)*240))
    p = phone([(scr(f), 'tema', 0, 999)], (0, 0, 3.15)); key(p, 'rotation_euler', {0: (0, 0, -.22), N: (0, 0, .22)}); g = empty((0, 0, 6.7)); g.rotation_euler = (math.radians(9), 0, 0)
    piv = empty(); piv.parent = g
    for i, (n, b, fg, hl) in enumerate(TH):
        a = i/8*6.283; c = empty((math.sin(a)*2.75, -math.cos(a)*2.75, 0)); c.parent = piv; c.rotation_euler = (0, 0, a); rbox((1.72, .1, 2.8), material('Tepi'+n, b, .6), .05, par=c); sheet(1.66, 2.74, invite((332, 548), b, fg, n, hl), 'T'+n, (0, -.054, 0), c, emit=.12); key(c, 'scale', {0: (0,)*3, 2+i: (0,)*3, 6+i: (1.12,)*3, 8+i: (1,)*3})
        if i == 5: key(c, 'location', {0: tuple(c.location), 54: tuple(c.location), 60: (math.sin(a)*3.7, -math.cos(a)*3.7, -.4)}); key(c, 'scale', {54: (1,)*3, 60: (1.38,)*3}); 
    key(piv, 'rotation_euler', {0: (0, 0, 0), 12: (0, 0, -.5), 54: (0, 0, -5/8*6.283)}); spark((0, -3.9, 6.4), 60, 14, 2.1)
    kam({0: ((-2.4, -18.5, 7.6), (0, 0, 4.7)), N: ((2.0, -17.5, 7.2), (0, 0, 4.7))})
def a7(N):
    studio('#EADFC9', True); r = load(RANI, (-1.0, 1.0, 0), 6); rest(r, N); alive(r, N); blink(r, 14, 40, base=.12); face(r, 'senyum', 0); face(r, 'tawa', 40); look(r, {0: (12, -16), 38: (12, -16), 42: (14, -4), N: (14, -4)}); bone(r, 'kepala', {0: 14, 38: 14, 42: 6, N: 6}); bone(r, 'kepala', {0: 14, N: 14}, 1); bone(r, 'kepala', {0: 0, 40: 0, 46: -6, 52: 4, N: 0}, 2)
    rows = ['Rani & Dimas', 'Sabtu, 13 Maret 2027', 'Gedung Serbaguna']; S = []
    for st in range(5):
        def f(d, im, st=st):
            txt(d, 212, 92, 'Isi data undangan', 'pj', 34, SAGE)
            for i, t in enumerate(rows):
                y = 130+i*84; d.rounded_rectangle((28, y, 396, y+68), 16, fill='#FFFFFF', outline=GOLD if i == st-1 else '#DDD3BF', width=4)
                if i < st: txt(d, 50, y+34, t, 'pj', 27, INK, 600, 'lm')
                else: d.rounded_rectangle((50, y+28, 200, y+40), 6, fill='#E8E0D0')
            k = invite((330, 440), '#F5F2E8' if st < 4 else '#E7EFE4', SAGE, None, ['#C9D8C8', '#8FAE97', '#4C6B58'] if st >= 4 else None); dd = ImageDraw.Draw(k)
            if st == 0: dd.rectangle((60, 130, 270, 300), fill='#F5F2E8'); dd.rounded_rectangle((90, 190, 240, 206), 8, fill='#DDD3BF'); dd.rounded_rectangle((115, 230, 215, 244), 7, fill='#DDD3BF')
            if st >= 2: txt(dd, 165, 318, '13 Maret 2027', 'pj', 20, SAGE if st < 4 else INK)
            im.paste(k, (47, 408))
        S.append((scr(f), f'isi{st}', [0, 8, 18, 28, 38][st], [8, 18, 28, 38, 999][st]))
    p = phone(S, (.85, -2.2, 4.05), (math.radians(-10), math.radians(6), math.radians(-12)), 1.02); key(p, 'location', {f: (.85, -2.2, 4.05+.06*math.sin(f/7)) for f in range(0, N+7, 6)})
    arm(r, 'L', {0: (1.35, -2.4, 3.6)}); arm(r, 'R', {0: (-.5, -2.0, 4.3), 8: (-.2, -2.25, 4.4), 12: (-.5, -2.0, 4.3), 18: (-.2, -2.25, 4.2), 22: (-.5, -2, 4.3), 28: (-.2, -2.25, 4.0), 33: (-.6, -1.8, 4.3), 44: (-1.2, -1.3, 5.6), N: (-1.2, -1.3, 5.7)}); fingers(r, 'R', 'santai', 34); fingers(r, 'R', 'kepal', 42)
    g = empty((-1.42, -3.4, 2.2)); g.rotation_euler = (0, 0, .2); g.scale = (.85,)*3; cyl(1.0, .4, gold(), par=g, rot=(math.pi/2, 0, 0)); cyl(.86, .1, material('Muka', '#FFFDF6', .5), (0, -.2, 0), g, (math.pi/2, 0, 0)); cyl(.17, .3, gold(), (0, 0, 1.15), g)
    for i in range(12): a = i*math.pi/6; ball(.045, material('Jarum', INK, .4), (.70*math.sin(a), -.26, .70*math.cos(a)), g)
    e = empty((0, -.29, 0)); e.parent = g; rbox((.08, .05, .66), material('Merah', RED, .4), .02, (0, 0, .27), e); key(e, 'rotation_euler', {0: (0, 0, 0), 38: (0, 5*6.283+1.05, 0)}); key(e, 'scale', {40: (1,)*3, 42: (0,)*3})
    k = empty((0, -.45, 0)); k.parent = g; cyl(.95, .22, material('Hijau', '#2FB565', .4, coat=.4), par=k, rot=(math.pi/2, 0, 0)); wt = material('Putih', '#FFFFFF', .4); rbox((.2, .14, .5), wt, .06, (-.28, -.16, -.12), k, (0, math.radians(-45), 0)); rbox((.2, .14, .95), wt, .06, (.13, -.16, .03), k, (0, math.radians(40), 0)); pop(k, 41, 1.08); spark((-1.42, -4.0, 2.2), 43, 12, 1.7)
    kam({0: ((.3, -17, 5.4), (0, 0, 4.9)), N: ((-.2, -14.8, 5.2), (0, 0, 4.75))})
def a8(N):
    studio('#A3CDAE', True); gr = material('Gelembung', WA, .4, coat=.3); wt = material('Putih', '#FFFFFF', .5)
    B = [(-1.7, .4, 5.6), (1.5, .8, 6.9), (-1.2, .9, 8.9), (1.7, .3, 9.8)]
    for i, (x, y, z) in enumerate(B):
        g = empty((x, y, z)); m = [gr, wt][i % 2]; q = [wt, material('GarisH', '#BFD8C6', .5)][i % 2]; rbox((2.5, .4, 1.25), m, .19, par=g); t = rbox((.5, .3, .5), m, .1, ((-1 if i % 2 else 1)*1.05, 0, -.5), g, (0, math.radians(45), 0))
        for j, w in enumerate((1.7, 1.1)): rbox((w, .06, .15), q, .03, (-.95+w/2, -.21, .2-.38*j), g)
        pop(g, 4+i*7); key(g, 'rotation_euler', {f: (0, .07*math.sin(f/6+i), .1*math.sin(f/8+i)) for f in range(0, N+7, 6)})
    p1 = phone([(logoscr(), 'logo', 0, 999)], (-1.55, -1.0, 2.3), (math.radians(-8), math.radians(-8), math.radians(14)), .86)
    im = scr(lambda d, im: (im.paste(invite((424, 880), '#F5F2E8', SAGE, None, ['#C9D8C8', '#8FAE97', '#4C6B58'])), d.rectangle((70, 290, 354, 600), fill='#F5F2E8'), txt(d, 212, 330, 'Kepada Yth.', 'pj', 32, INK, 600), txt(d, 212, 420, 'Pak Budi', 'cg', 100, SAGE), d.rounded_rectangle((72, 510, 352, 584), 37, fill=SAGE), txt(d, 212, 546, 'Buka undangan', 'pj', 30, '#FFFFFF')))
    key(p1, 'location', {0: (-1.55, -1.0, 2.3), 28: (-1.55, -1.0, 2.3), 38: (-6, -1.0, 2.0)})
    zero = scr(lambda d, im: (txt(d, 212, 330, '09.41', 'pj', 92, '#FFFFFF')), '#35523F')
    q = phone([(zero, 'kunci', 0, 42), (im, 'budi', 42, 999)], (1.1, -1.6, 3.2), (math.radians(-6), math.radians(5), math.radians(-12)), 1.05); key(q, 'location', {0: (7, -1.6, 3.2), 26: (7, -1.6, 3.2), 34: (1.0, -1.6, 3.2)}); key(q, 'scale', {40: (1.05,)*3, 43: (1.17,)*3, 47: (1.1,)*3}); spark((1.0, -2.3, 3.6), 42, 14, 2.4)
    W = V([0, -1.5, 0], [-1.15, .8, .18], [-.12, .85, 0], [0, .8, -.42], [.12, .85, 0], [1.15, .8, .18]); pl = add('Pesawat', W, [(0, 2, 1), (0, 3, 2), (0, 4, 3), (0, 5, 4)], material('KertasPutih', '#FFFFFF', .6), smooth=False); so = pl.modifiers.new('s', 'SOLIDIFY'); so.thickness = .035
    K = [(0, V(-1.55, -1.6, 2.6)), (6, V(-1.4, -2.0, 4.4)), (14, V(1.3, -1.6, 5.8)), (22, V(-1.2, -1.6, 7.7)), (30, V(1.2, -1.8, 8.6)), (36, V(1.9, -2.4, 6.4)), (42, V(1.0, -2.0, 3.6))]
    from scipy.interpolate import CubicSpline; C = CubicSpline([k[0] for k in K], [k[1] for k in K]); pl.rotation_mode = 'QUATERNION'; prev = None
    for f in range(0, 43):
        pl.location = C(f); q2 = Vector(C(f, 1)+V(0, -.12, 0)).to_track_quat('-Y', 'Z')
        if prev and q2.dot(prev) < 0: q2 = -q2
        prev = q2; pl.rotation_quaternion = q2; pl.keyframe_insert('location', frame=f); pl.keyframe_insert('rotation_quaternion', frame=f)
    key(pl, 'scale', {0: (.1,)*3, 5: (.95,)*3, 38: (.95,)*3, 42: (.05,)*3}); show(pl, 0, 43)
    kam({0: ((0, -17, 4.2), (0, 0, 4.0)), 24: ((0, -20, 7), (0, 0, 6.6)), 34: ((.2, -19, 6.6), (.1, 0, 6.0)), 46: ((.8, -15.5, 4.8), (.9, 0, 4.4)), N: ((.8, -15, 4.7), (.95, 0, 4.3))})
def icon(kind, t1, t2):
    im = Image.new('RGB', (520, 210), '#FFFFFF'); d = ImageDraw.Draw(im); d.rounded_rectangle((24, 30, 174, 180), 36, fill={'rsvp': SAGE, 'ucapan': '#D98A5F', 'peta': '#3F7F95', 'amplop': '#C99A45'}[kind]); w = '#FFFFFF'; c = 99
    if kind == 'rsvp': d.line((62, 108, 90, 136, 140, 78), fill=w, width=16, joint='curve')
    if kind == 'ucapan': d.rounded_rectangle((58, 68, 140, 124), 16, fill=w); d.polygon([(72, 118), (72, 148), (102, 120)], fill=w)
    if kind == 'peta': d.ellipse((66, 58, 132, 124), fill=w); d.polygon([(71, 106), (127, 106), (99, 154)], fill=w); d.ellipse((86, 78, 112, 104), fill='#3F7F95')
    if kind == 'amplop': d.rounded_rectangle((54, 72, 144, 138), 8, fill=w); d.line((56, 76, 99, 112, 142, 76), fill='#C99A45', width=8)
    txt(d, 198, 78, t1, 'pj', 46, INK, 800, 'lm'); txt(d, 198, 136, t2, 'pj', 29, '#5A665F', 500, 'lm'); return im
def a9(N):
    studio('#E9CFA2', True); im = invite((424, 880), '#E7EFE4', SAGE, 'ikatan.live', ['#C9D8C8', '#8FAE97', '#4C6B58']); p = phone([(im, 'undangan', 0, 999)], (0, .8, 8.3), (0, 0, 0), 1.12); key(p, 'rotation_euler', {0: (0, 0, -.14), N: (0, 0, .14)})
    for i, (k, a, b, x, z) in enumerate((('rsvp', 'RSVP', 'Budi hadir 2 orang', -1.75, 10.1), ('ucapan', 'Ucapan', 'Ucapan baru', 1.75, 9.1), ('peta', 'Peta', 'Buka lokasi', -1.75, 7.8), ('amplop', 'Amplop', 'Amplop digital', 1.75, 6.8))):
        g = empty((x, -1.0, z)); rbox((2.75, .28, 1.13), material('Putih', '#FFFFFF', .5), .13, par=g); sheet(2.6, 1.05, icon(k, a, b), 'U'+k, (0, -.145, 0), g, emit=.12); f = 6+i*11; pop(g, f); key(g, 'location', {q: (x, -1.0, z+.07*math.sin(q/6+i)) for q in range(0, N+7, 6)})
    cyl(3.3, .3, material('AlasS', '#4C6B58', .7), (0, -1.6, .15), bev=.1)
    for w, x, rz in ((RANI, -1.2, 14), ('Dimas', 1.15, -14)):
        r = load(w, (x, -1.8, .3), rz, .60); rest(r, N); alive(r, N, 1, x); face(r, 'senyum', 0); face(r, 'tawa', 30 if x < 0 else 38); blink(r, 16+int(x*3), 44); look(r, {0: (0, 20), N: (0, 16)}); bone(r, 'kepala', {0: -14, 14: -14, 17: -4, 20: -14, 24: -4, 28: -14, 44: -12, 47: -2, 50: -12, N: -10})
        m = 1 if x < 0 else -1; s = 'L' if x < 0 else 'R'; arm(r, s, {0: (m*1.12, -.45, 3.4), 28: (m*1.12, -.45, 3.4), 34: (m*1.0, -1.5, 5.2), N: (m*1.0, -1.5, 5.25)}); fingers(r, s, 'kepal', 33)
    kam({0: ((-1.2, -23, 7.0), (0, 0, 6.4)), N: ((1.2, -23, 7.0), (0, 0, 6.4))})
def a10(N):
    studio('#E2C78F', True); vid = Image.new('RGB', (424, 880), '#14110F'); vid.paste(invite((424, 880), '#F7C995', '#8E3B27', None, ['#E58F62', '#BF5C45', '#7C3338'])); d = ImageDraw.Draw(vid); d.ellipse((142, 610, 282, 750), fill='#FFFFFF'); [d.rounded_rectangle((x, 648, x+18, 712), 5, fill='#14110F') for x in (184, 222)]; d.rounded_rectangle((44, 800, 380, 814), 7, fill='#F2DCCB'); d.rounded_rectangle((44, 800, 190, 814), 7, fill='#FFC24A')
    up = scr(lambda d, im: (d.rounded_rectangle((60, 280, 364, 600), 34, outline=GOLD, width=6), d.line((212, 500, 212, 370), fill=SAGE, width=16), d.line((160, 420, 212, 365, 264, 420), fill=SAGE, width=16, joint='curve'), txt(d, 212, 555, 'Unggah desain', 'pj', 30, SAGE)))
    p = phone([(up, 'unggah', 0, 22), (vid, 'video', 22, 999)], (.9, -.8, 3.6), (math.radians(-5), 0, math.radians(-9)), 1.25); key(p, 'scale', {0: (1.25,)*3, 9: (1.25,)*3, 11: (1.33, 1.25, 1.16), 14: (1.25,)*3, 18: (1.25,)*3, 20: (1.33, 1.25, 1.16), 23: (1.32,)*3, 26: (1.25,)*3})
    def blk(n, bg, fn, f, x):
        im = Image.new('RGB', (300, 360), bg); fn(ImageDraw.Draw(im)); g = empty(); rbox((1.7, .6, 2.05), material('Blok'+n, bg, .4, coat=.3), .2, par=g); sheet(1.45, 1.75, im, n, (0, -.305, 0), g); key(g, 'location', {0: (x, -1.0, 13), f-8: (x, -1.0, 10.8), f-3: (x*.6+.4, -1.0, 8.0), f: (.9, -.8, 5.2)}); key(g, 'rotation_euler', {0: (0, .5, .3), f-3: (0, -.15, -.1), f: (0, 0, 0)}); key(g, 'scale', {f-3: (1,)*3, f: (.55, .3, .8), f+1: (0,)*3})
    blk('mp4', '#1B1917', lambda d: (d.polygon([(105, 90), (105, 230), (225, 160)], fill='#FFFFFF'), txt(d, 150, 300, 'VIDEO', 'pj', 44, GOLD)), 11, -.2); blk('html', SAGE, lambda d: (txt(d, 150, 160, '</>', 'pj', 110, GOLD), txt(d, 150, 300, 'HTML', 'pj', 44, '#FFFFFF')), 20, 1.9); spark((.9, -1.6, 4.6), 22, 14, 2.8)
    r = load('Dimas', (-1.45, 1.2, 0), 14, .95); rest(r, N); alive(r, N); face(r, 'senyum', 0); face(r, 'tawa', 20); blink(r, 15); look(r, {0: (12, 22), 10: (14, 0), 14: (10, 20), 20: (14, 0), N: (12, 2)}); bone(r, 'kepala', {0: -12, 10: 4, 14: -10, 20: 4, N: 0}); bone(r, 'kepala', {0: 12, N: 10}, 1)
    arm(r, 'R', {0: (-1.12, -.45, 3.45), 20: (-1.12, -.45, 3.45), 26: (-1.45, -1.2, 6.1), N: (-1.45, -1.2, 6.2)}); fingers(r, 'R', 'kepal', 25)
    kam({0: ((0, -18.5, 6.0), (0, 0, 5.3)), N: ((.3, -17, 5.6), (.1, 0, 5.0))})
def a11(N):
    studio('#22382B', True); cyl(3.4, .4, material('AlasS', '#4C6B58', .7), (0, 0, .2), bev=.12); cyl(3.0, .16, gold(), (0, 0, .42), bev=.05); H = 15
    for w, x, rz in ((RANI, -1.75, 24), ('Dimas', 1.75, -24)):
        m = 1 if x < 0 else -1; s, o = ('L', 'R') if x < 0 else ('R', 'L'); r = load(w, (x, -.4, .5), rz); rest(r, N); alive(r, N, 1.3, x); face(r, 'senyum', 0); face(r, 'tawa', 7); blink(r, H+1, 42); look(r, {0: (m*10, 4), 24: (m*10, 4), 28: (0, 0), N: (0, 0)}); bone(r, 'kepala', {0: m*14, 24: m*14, 30: -m*10, N: -m*8}, 1); bone(r, 'kepala', {0: 0, 34: m*5, 44: -m*4, 54: m*4}, 2)
        key(r, 'location', {0: (x, -.4, .5), H-6: (x, -.4, .42), H: (x+m*.1, -.4, 1.05), H+5: (x, -.4, .5), 34: (x, -.4, .5), 38: (x, -.4, .75), 42: (x, -.4, .5), 46: (x, -.4, .7), 50: (x, -.4, .5)})
        inv = Matrix.Rotation(math.radians(-rz), 3, 'Z'); hi = inv@Vector((-(x+m*.1)-m*.10, -.9, 6.95)); arm(r, s, {0: (m*1.12, -.45, 3.45), H-7: (m*1.3, -.6, 4.4), H: tuple(hi), H+3: tuple(hi+Vector((-m*.25, 0, .15))), H+12: (m*1.05, -1.0, 4.4), N: (m*1.05, -1.0, 4.4)}); fingers(r, s, 'buka', H-3); fingers(r, s, 'buka', H+4); fingers(r, s, 'santai', H+12)
        arm(r, o, {0: (-m*1.12, -.45, 3.45), 30: (-m*1.12, -.45, 3.45), 36: (-m*1.55, -1.0, 6.2), 42: (-m*1.75, -1.0, 6.4), 48: (-m*1.5, -1.0, 6.2), N: (-m*1.6, -1, 6.3)}); fingers(r, o, 'buka', 34)
    im = Image.new('RGB', (900, 640), CREAM); d = ImageDraw.Draw(im); d.rounded_rectangle((20, 20, 880, 620), 40, outline=GOLD, width=8); txt(d, 450, 120, 'Rp50.000', 'pj', 74, '#5E6B63', 700); d.line((262, 128, 638, 112), fill=RED, width=13); txt(d, 450, 285, 'Rp25.000', 'pj', 164, SAGE); d.rounded_rectangle((200, 430, 700, 560), 65, fill=GOLD); txt(d, 450, 492, 'ikatan.live', 'pj', 70, INK)
    g = empty((0, 1.6, 4)); rbox((6.0, .4, 4.3), material('Plakat', CREAM, .6), .18, par=g); sheet(5.8, 4.12, im, 'harga', (0, -.205, 0), g, emit=.25); key(g, 'location', {0: (0, 1.8, 4), 24: (0, 1.8, 4), 32: (0, 1.8, 11.6), 35: (0, 1.8, 11.2)}); key(g, 'scale', {0: (0,)*3, 23: (0,)*3, 30: (1,)*3}); confetti(110, N, (4.5, 3, 14)); spark((0, -1.2, 7.4), H, 14, 1.8)
    kam({0: ((0, -19, 6.0), (0, 0, 5.4)), 20: ((0, -19, 6.0), (0, 0, 5.4)), 34: ((0, -26.5, 7.8), (0, 0, 7.0)), N: ((0, -27.5, 7.9), (0, 0, 7.0))})
SC = [a1, a2, a3, a4, a5, a6, a7, a8, a9, a10, a11]; STILL = [28, 9, 16, 9, 20, 66, 50, 50, 54, 29, 46]
def cepat(s):   # mode video: sampel sedikit + pantulan diganti ambient occlusion
    c = s.cycles; c.denoising_prefilter = 'NONE'; c.use_adaptive_sampling = False; c.max_bounces = 2; c.use_fast_gi = True; c.fast_gi_method = 'REPLACE'; c.ao_bounces_render = 1; s.world.light_settings.distance = 6; s.render.use_persistent_data = False
def gpu(s):
    jenis = os.environ.get('PERANGKAT', 'OPTIX')
    if jenis == 'CPU': return
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = jenis; p.get_devices()
    for d in p.devices: d.use = d.type == jenis
    aktif = [d.name for d in p.devices if d.use]; print('GPU', aktif, flush=True); assert aktif, 'GPU tidak ditemukan; perbarui driver NVIDIA atau pakai PERANGKAT=CUDA'
    s.cycles.device = 'GPU'; s.cycles.denoiser = 'OPTIX' if jenis == 'OPTIX' and os.environ.get('DENOISE') == 'OPTIX' else 'OPENIMAGEDENOISE'
if __name__ == '__main__':
    n, mode, out = int(sys.argv[1]), sys.argv[2], sys.argv[3]; BL = sys.argv[4]; N = round(DUR[n-1]*FPS); clear(); rng = np.random.default_rng(n); import karakter; karakter.rng = rng
    SC[n-1](N); bicara(n); s = bpy.context.scene; s.frame_start, s.frame_end = 0, N-1; s.render.fps = FPS
    if mode == 'uji':
        s.render.resolution_x, s.render.resolution_y = 216, 384; s.cycles.samples = 4; cepat(s); fr = [round((N-1)*t) for t in (.12, .5)]+[STILL[n-1]]
    if mode == 'gambar': s.render.resolution_x, s.render.resolution_y = [int(v) for v in os.environ.get('UKURAN', '1080x1920').split('x')]; s.cycles.samples = int(os.environ.get('SPP', 40)); fr = [STILL[n-1]]
    if mode == 'video': s.render.resolution_x, s.render.resolution_y = 360, 640; s.cycles.samples = int(os.environ.get('SPP', 4)); cepat(s); s.render.resolution_x, s.render.resolution_y = [int(v) for v in os.environ.get('UKURAN', '360x640').split('x')]; fr = range(N)
    import time
    if mode == 'final':     # animasi dikunci di 12 fps; frame antara diambil lewat subframe
        c = s.cycles; s.render.resolution_x, s.render.resolution_y = [int(v) for v in os.environ.get('UKURAN', '1080x1920').split('x')]; c.samples = int(os.environ.get('SPP', 96)); c.use_adaptive_sampling = True; c.adaptive_threshold = .02
        c.max_bounces = 6; c.diffuse_bounces = 3; c.glossy_bounces = 3; c.denoising_quality = 'HIGH'; c.denoising_prefilter = 'ACCURATE'; gpu(s); fo = int(os.environ.get('FPS_OUT', 30)); M = round(DUR[n-1]*fo); a, b = 0, M-1
        if os.environ.get('FRAME'): a, b = [int(v) for v in os.environ['FRAME'].split('-')]
        for i in range(a, min(b, M-1)+1):
            fn = f'{out}_{i:04d}.png'
            if os.path.exists(fn) and os.path.getsize(fn) > 0: continue
            t = time.time(); x = i*FPS/fo; s.frame_set(int(x), subframe=x-int(x)); tmp = f'{out}_tmp.png'; s.render.filepath = tmp; bpy.ops.render.render(write_still=True); os.replace(tmp, fn); print('FRAME', n, i, 'dari', M, round(time.time()-t, 1), 'dtk', flush=True)
        sys.exit()
    for f in fr:
        t = time.time(); s.frame_set(f); fn = out if mode == 'gambar' else f'{out}_{f:03d}.png'
        if mode == 'video' and os.path.exists(fn): continue
        s.render.filepath = fn; bpy.ops.render.render(write_still=True); print('FRAME', n, f, round(time.time()-t, 1), flush=True)
