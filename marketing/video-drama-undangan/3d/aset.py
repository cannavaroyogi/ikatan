"""Ekspor GLB beranimasi + lembar karakter. python aset.py glb|lembar|muka <karakter> <keluaran> <folder .blend>"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import karakter, adegan; from adegan import *
KLIP = {'diam': (0, 53), 'lambai': (60, 108), 'lompat': (120, 164), 'angguk': (180, 228)}   # 24 fps
def aksi(r):
    ra = 'Rani' in r['n']; Z = 3.35 if ra else 3.45
    for a in (0, 60, 120, 180):
        L = {0: 53, 60: 48, 120: 44, 180: 48}[a]
        for f in range(0, L+1, 4):
            t = f/L*2*math.pi; bone(r, 'tulang', {a+f: 1.4*math.sin(t)}); bone(r, 'dada', {a+f: 1.8*math.sin(t)}, 2)
            if r['n'] == 'Rani': bone(r, 'rambut', {a+f: 2.5*math.sin(t-.9)}, 2); bone(r, 'rambut2', {a+f: 5*math.sin(t-1.6)}, 2)
        for s, m in (('L', 1), ('R', -1)): arm(r, s, {a: (m*1.12, -.45, Z), a+L: (m*1.12, -.45, Z)}); fingers(r, s, 'santai', a); fingers(r, s, 'santai', a+L)
        for b in (18, 38): lid(r, 0, a+b-3); lid(r, 1, a+b); lid(r, 0, a+b+3)
        for q in (a, a+L): bone(r, 'kepala', {q: 0}); bone(r, 'kepala', {q: 0}, 2); key(r, 'location', {q: (0, 0, 0)})
    h = SK['Rani' if ra else 'Dimas']['head']; arm(r, 'R', {68: (-1.5, -1.1, h-.7), 74: (-1.95, -1.1, h-.5), 80: (-1.45, -1.1, h-.5), 86: (-1.95, -1.1, h-.5), 92: (-1.45, -1.1, h-.5), 98: (-1.6, -1.0, h-.9)})
    fingers(r, 'R', 'buka', 68); fingers(r, 'R', 'buka', 98); bone(r, 'kepala', {74: 6, 92: 6}, 2)
    key(r, 'location', {126: (0, 0, -.05), 134: (0, 0, .95), 142: (0, 0, 0), 150: (0, 0, .45), 156: (0, 0, 0)})
    for s, m in (('L', 1), ('R', -1)): arm(r, s, {126: (m*1.2, -.6, 3.6), 134: (m*1.7, -.8, h-.1), 150: (m*1.6, -.8, h-.3), 158: (m*1.2, -.6, 3.7)}); fingers(r, s, 'kepal', 132); fingers(r, s, 'kepal', 152)
    bone(r, 'kepala', {188: 16, 196: -4, 204: 16, 212: -4, 220: 6})
if __name__ == '__main__':
    mode, who, out, adegan.BL = sys.argv[1:5]; clear(); s = bpy.context.scene
    if mode == 'glb':
        r = load(who); s.render.fps = 24; s.frame_start, s.frame_end = 0, 228; aksi(r)
        for o in bpy.data.objects:
            o.hide_viewport = o.hide_render = False
            if o.type == 'MESH' and len(o.data.vertices) > 9000: light_ = karakter.light; md = o.modifiers.new('d', 'DECIMATE'); md.ratio = .45; o.modifiers.move(len(o.modifiers)-1, 0); bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='d')
        bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_animation_mode='SCENE', export_apply=False, export_yup=True, export_force_sampling=True, export_frame_step=2, export_image_format='JPEG', export_extras=False)
    if mode == 'lembar':
        studio('#5F8A72', True, 12, (1200, 800)); cyl(5.6, .3, material('AlasC', '#E9DDC4', .7), (0, 0, .0), bev=.1)
        for w, x, rz, e, up in (('Rani', -3.1, 10, 'tawa', 1), ('Dimas', 0, 0, 'senyum', 0), ('RaniHijab', 3.1, -10, 'tawa', 2)):
            r = load(w, (x, 0 if x else .7, .15), rz); rest(r, 2); face(r, e); h = 6.62
            if up == 1: arm(r, 'R', {0: (-1.7, -1.1, h-.5)}); fingers(r, 'R', 'buka', 0)
            if up == 2: arm(r, 'L', {0: (.35, -1.15, 4.5)}); arm(r, 'R', {0: (-.35, -1.15, 4.4)})
            if up == 0: arm(r, 'L', {0: (1.35, -1.3, 5.0)}); fingers(r, 'L', 'kepal', 0)
        kam({0: ((0, -24, 6.2), (0, 0, 4.15))}, 60)
    if mode == 'muka':
        W, e, rz = who.split(':'); studio('#C9A878' if 'Dimas' in W else '#7FA58D', True, 12, (400, 400)); r = load(W, rz=float(rz)); rest(r, 2); face(r, e); h = SK['Dimas' if W == 'Dimas' else 'Rani']['head']; kam({0: ((0, -13, h+.1), (0, 0, h-.12))}, 135)
    if mode != 'glb':
        s.cycles.samples = int(os.environ.get('SPP', 12)); s.frame_set(0); s.render.filepath = out; bpy.ops.render.render(write_still=True)
