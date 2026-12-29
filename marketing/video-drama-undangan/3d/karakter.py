"""Karakter orisinal Rani & Dimas untuk Ikatan.live: geometri, material, rig. Butuh bpy 4.5 + scikit-image."""
import bpy, math, numpy as np
from mathutils import Vector, Matrix
from skimage.measure import marching_cubes
from PIL import Image, ImageDraw
import os, tempfile
rng = np.random.default_rng(7)
V = lambda *a: np.array(a, float)

def lin(h):
    c = np.array([int(h[i:i+2], 16) for i in (1, 3, 5)]) / 255
    return np.where(c <= .04045, c/12.92, ((c+.055)/1.055)**2.4)

# ---------------- material ----------------
def material(name, color=None, rough=.6, sheen=0, sss=0, coat=0, metal=0, vcol=False, img=None, bump=None, emit=0):
    if name in bpy.data.materials: return bpy.data.materials[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links; p = n['Principled BSDF']; I = p.inputs
    if color: I['Base Color'].default_value = (*lin(color), 1)
    I['Roughness'].default_value = rough; I['Metallic'].default_value = metal
    I['Sheen Weight'].default_value = sheen; I['Coat Weight'].default_value = coat; I['Coat Roughness'].default_value = .04
    if sss:
        I['Subsurface Weight'].default_value = sss; I['Subsurface Scale'].default_value = .12
        I['Subsurface Radius'].default_value = (1, .35, .2)
    if vcol:
        a = n.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; l.new(a.outputs[0], I['Base Color'])
    if img:
        t = n.new('ShaderNodeTexImage'); t.image = img; l.new(t.outputs[0], I['Base Color'])
        if emit: l.new(t.outputs[0], I['Emission Color'])
    elif emit and color: I['Emission Color'].default_value = (*lin(color), 1)
    I['Emission Strength'].default_value = emit
    if bump:   # (skala xyz, kekuatan)
        u = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = bump[0]
        t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 1; t.inputs['Detail'].default_value = 3
        b = n.new('ShaderNodeBump'); b.inputs['Strength'].default_value = bump[1]; b.inputs['Distance'].default_value = .03
        l.new(u.outputs['UV'], mp.inputs[0]); l.new(mp.outputs[0], t.inputs['Vector']); l.new(t.outputs[0], b.inputs['Height']); l.new(b.outputs[0], I['Normal'])
    return m

def image(name, im):
    f = os.path.join(tempfile.gettempdir(), f'ikt_{os.getpid()}_{name}.png'); im.save(f)
    i = bpy.data.images.load(f); i.name = name; i.pack(); os.remove(f); return i

def batik(name, bg, fg, dot, s=256):
    im = Image.new('RGB', (s*2, s*2), bg); d = ImageDraw.Draw(im)   # motif kawung
    q = s*2//2
    for i in range(-1, 3):
        for j in range(-1, 3):
            for ox, oy in ((0, 0), (q//2, q//2)):
                cx, cy = i*q+ox, j*q+oy
                for k in range(4):
                    a = math.pi/4 + k*math.pi/2; r = q*.26
                    pts = []
                    for t in np.linspace(0, 2*math.pi, 40):
                        x, y = r*.86*math.cos(t), r*.42*math.sin(t)
                        pts.append((cx+r*math.cos(a)+x*math.cos(a)-y*math.sin(a), cy+r*math.sin(a)+x*math.sin(a)+y*math.cos(a)))
                    d.polygon(pts, fill=fg)
                    px, py = cx+r*math.cos(a), cy+r*math.sin(a); d.ellipse([px-5, py-5, px+5, py+5], fill=dot)
                d.ellipse([cx-9, cy-9, cx+9, cy+9], fill=dot)
    return image(name, im.resize((512, 512), Image.LANCZOS))

# ---------------- geometri ----------------
def add(name, v, f, mat, col=None, uv=None, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata(np.asarray(v, float).tolist(), [], [list(map(int, q)) for q in f]); me.update()
    if smooth: me.polygons.foreach_set('use_smooth', [True]*len(me.polygons))
    if col is not None:
        a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[col, np.ones(len(col))].ravel())
    if uv is not None:
        lu = me.uv_layers.new(name='UVMap'); idx = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', idx)
        U = np.asarray(uv)[idx].copy()
        for p in me.polygons:    # jahitan
            r = slice(p.loop_start, p.loop_start+p.loop_total); u = U[r, 0]
            if np.ptp(u) > uv_wrap[0]/2: u[u < u.max()-uv_wrap[0]/2] += uv_wrap[0]
        lu.data.foreach_set('uv', U.ravel())
    me.materials.append(mat); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o
uv_wrap = [1.0]

def tube(P, A, B, ref, seg=24, uvs=(1, 1), fold=None):
    """Loft: pusat P, setengah-lebar A (arah samping), B (arah ref)."""
    P = np.asarray(P, float); n = len(P); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]+1e-9
    ref = np.broadcast_to(ref, P.shape); N = ref-(ref*T).sum(1)[:, None]*T; N /= np.linalg.norm(N, axis=1)[:, None]+1e-9
    S = np.cross(T, N); th = np.linspace(0, 2*np.pi, seg, endpoint=False)
    R = np.ones((n, seg)) if fold is None else 1+fold(np.linspace(0, 1, n)[:, None], th[None])
    v = P[:, None]+(S[:, None]*np.cos(th)[None, :, None]*np.asarray(A)[:, None, None]+N[:, None]*np.sin(th)[None, :, None]*np.asarray(B)[:, None, None])*R[..., None]
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    uv = np.stack([np.broadcast_to(th/(2*np.pi)*uvs[0], (n, seg)), np.broadcast_to(L[:, None]*uvs[1], (n, seg))], -1).reshape(-1, 2)
    f = [(i*seg+j, i*seg+(j+1) % seg, (i+1)*seg+(j+1) % seg, (i+1)*seg+j) for i in range(n-1) for j in range(seg)]
    f += [tuple(range(seg))[::-1], tuple((n-1)*seg+j for j in range(seg))]
    uv_wrap[0] = uvs[0]
    return v.reshape(-1, 3), f, uv

def smooth_interp(z, zs, ys):
    from scipy.interpolate import PchipInterpolator
    return PchipInterpolator(zs, ys)(z)

def merge(parts):
    v, f, u, k = [], [], [], 0
    for a, b, c in parts: v.append(a); u.append(c); f += [tuple(i+k for i in q) for q in b]; k += len(a)
    return np.concatenate(v), f, np.concatenate(u)

# SDF
def sph(p, c, r): return np.linalg.norm(p-V(*c), axis=-1)-r
def ell(p, c, r): r = V(*r); q = np.linalg.norm((p-V(*c))/r, axis=-1); return (q-1)*r.min()
def capsule(p, a, b, ra, rb):
    a, b = V(*a), V(*b); t = np.clip(((p-a)@(b-a))/((b-a)@(b-a)), 0, 1); return np.linalg.norm(p-a-t[..., None]*(b-a), axis=-1)-(ra+(rb-ra)*t)
def su(a, b, k): h = np.clip(.5+.5*(b-a)/k, 0, 1); return b+(a-b)*h-k*h*(1-h)
def ss(a, b, k): return -su(-a, b, k)       # a dikurangi b
def si(a, b, k): return -su(-a, -b, k)
def polygonize(fn, lo, hi, h):
    ax = [np.arange(lo[i], hi[i]+h, h, dtype=np.float32) for i in range(3)]
    d = fn(np.stack(np.meshgrid(*ax, indexing='ij'), -1))
    v, f, _, _ = marching_cubes(d, 0, spacing=(h,)*3, gradient_direction='ascent'); return v+V(*lo), f

# ---------------- kepala ----------------
EYE = (.37, -.60, .06)
MOUTH = {  # lebar, buka atas, buka bawah, lengkung, z
    'senyum': (.27, 0, .0, .75, -.53), 'tawa': (.31, .015, .21, .62, -.47), 'panik': (.21, .05, .15, -.9, -.50), 'bicara': (.24, .02, .11, .55, -.50), 'o': (.12, .06, .10, 0, -.52), 'panikt': (.18, .01, .035, -.9, -.50)}
PANIK = ('panik', 'panikt')
def mouth2d(p, m):
    w, up, lo, s, z0 = MOUTH[m]; x, z = p[..., 0], p[..., 2]-z0; z = z-s*x**2; q = np.clip(1-(x/w)**2, 0, 1)
    out = np.maximum(np.abs(x)-w, 0); d = np.maximum(z-up*q, -z-lo*q)
    return np.sqrt(np.maximum(d, 0)**2+out**2)+np.minimum(np.maximum(d, np.abs(x)-w), 0)

def head(name, skin, lips, male, m):
    j = 1.02 if male else 1.0
    def base(p):
        q = p.copy(); q[..., 0] = np.abs(q[..., 0])
        d = ell(p, (0, .1, .27), (.93, .98, .93)); d = su(d, ell(p, (0, -.18, -.28), (.76*j, .70, .70)), .25)
        d = su(d, sph(p, (0, -.60, -.80), .155*j), .28)
        ck = .03 if m in ('senyum', 'tawa') else 0
        d = su(d, sph(q, (.43, -.50, -.27+ck), .32+ck*.5), .18)
        d = su(d, capsule(p, (0, -.86, .10), (0, -.98, -.17), .035, .075 if not male else .085), .13)
        d = su(d, sph(p, (0, -1.0, -.19), .085 if not male else .10), .07)
        d = su(d, sph(q, (.085, -.93, -.22), .055 if not male else .065), .05)
        d = su(d, sph(q, EYE, .345), .10)
        d = su(d, ell(q, (.93, .06, -.05), (.09, .19, .25)), .05); d = ss(d, ell(q, (1.02, -.0, -.03), (.06, .10, .16)), .05)
        d = su(d, capsule(p, (0, .10, -.6), (0, .16, -1.6), .30*j, .31*j), .16)
        return d
    def fn(p):
        d = base(p); q = p.copy(); q[..., 0] = np.abs(q[..., 0])
        t = .10; x = q[..., 0]-EYE[0]; z = q[..., 2]-EYE[2]; X = x*math.cos(t)+z*math.sin(t); Z = -x*math.sin(t)+z*math.cos(t)
        r = (.262, .192) if not male else (.250, .168)
        if m in PANIK: r = (.262, .228)
        e = (np.sqrt((X/r[0])**2+(Z/r[1])**2)-1)*r[1]
        d = ss(d, np.maximum(e, q[..., 1]+.55), .02)
        front = p[..., 1] < -.35; d2 = mouth2d(p, m)
        th = .042 if not male else .032
        lip = si(d-.030, np.abs(d2)-th, .03); d = np.where(front, su(d, lip, .04), d)
        cut = d2 if MOUTH[m][2] else d2-.007
        d = np.where(front, ss(d, np.maximum(cut, p[..., 1]+(.50 if MOUTH[m][2] else .80)), .015), d)
        return d
    v, f = polygonize(fn, (-1.12, -1.2, -1.65), (1.12, 1.15, 1.28), .021)
    # warna per titik: pipi, hidung, bibir, rongga mulut
    c = np.tile(lin(skin), (len(v), 1)); q = v.copy(); q[:, 0] = np.abs(q[:, 0])
    mix = lambda c, h, w: c*(1-w[:, None])+lin(h)*w[:, None]
    c = mix(c, '#D9604E', .42*np.exp(-((q-V(.50, -.74, -.26))**2).sum(1)/.05)); c = mix(c, '#D9604E', .22*np.exp(-((q-V(0, -1.06, -.19))**2).sum(1)/.012))
    c = mix(c, '#C9604A', .3*np.exp(-((q-V(1., .05, -.05))**2).sum(1)/.03))
    d2 = mouth2d(v, m); fr = v[:, 1] < -.55
    c = mix(c, lips, np.where(fr, .85*np.clip((.052-np.abs(d2))/.018, 0, 1)*(1 if not male else .5), 0))
    if MOUTH[m][2]: c = mix(c, '#4A1518', np.where((v[:, 1] < -.45) & (d2 < -.012), np.clip((-.012-d2)/.02+(base(v) < -.06), 0, 1), 0))
    o = [add(name+'_kepala_'+m, v, f, material('Kulit', rough=.50, sss=.18, vcol=True), col=c)]
    if MOUTH[m][2]:   # gigi & lidah
        w, up, lo, s, z0 = MOUTH[m]
        def teeth(p): return np.maximum(np.maximum(base(p)+.05, -(base(p)+.12)), np.maximum(mouth2d(p, m)-.03, -(p[..., 2]-z0-s*p[..., 0]**2+(.065 if m == 'tawa' else .015))))
        tv, tf = polygonize(teeth, (-.4, -1.1, -.95), (.4, -.4, -.25), .013); o.append(add(name+'_gigi_'+m, tv, tf, material('Gigi', '#FBF6EC', .25, coat=.4)))
        lv, lf = polygonize(lambda p: np.maximum(ell(p, (0, -.60, z0-lo*1.0), (w*.62, .22, .10)), base(p)+.05), (-.3, -1, -1), (.3, -.3, -.4), .015); o.append(add(name+'_lidah_'+m, lv, lf, material('Lidah', '#C85A58', .35, sss=.2)))
    light(o[0])
    # alis
    parts = []; from mathutils.bvhtree import BVHTree; bv = BVHTree.FromPolygons(v.tolist(), f.tolist())
    for sd in (-1, 1):
        t = np.linspace(0, 1, 14); xs = .15+.50*t; zz = .44+.10*np.sin(t*2.3)-.05*t
        if m in PANIK: zz = .60-.17*t+.03*np.sin(t*3)
        if m == 'tawa': zz += .04
        P = []
        for x, z in zip(xs, zz):
            h = bv.ray_cast(Vector((sd*x, -3, z)), Vector((0, 1, 0)))[0]; P.append((sd*x, (h.y if h else -.7)-.006, z))
        A = (.062 if male else .040)*np.sin(np.pi*np.clip(t*.85+.13, 0, 1))**.6
        parts.append(tube(P, A, A*.45, V(0, -1, 0), 10))
    v2, f2, u2 = merge(parts); o.append(add(name+'_alis_'+m, v2, f2, material(name+'_Alis', '#2A1A13' if not male else '#17100D', .7), uv=u2))
    return o

def light(o, ratio=.33):     # ringankan mesh, warna titik ikut
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = ratio; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='d')
def eyes(name, iris, male):
    out = {}
    for sd, s in ((1, 'L'), (-1, 'R')):
        c = V(sd*EYE[0], EYE[1], EYE[2]); r = .30
        ang = np.radians(np.r_[0, 5, 10, 15, 15.6, 20, 25, 30, 33.5, 35.5, 40, 50, 65, 90, 120, 150, 180]); seg = 48; th = np.linspace(0, 2*np.pi, seg, endpoint=False)
        v = np.concatenate([np.stack([np.sin(a)*np.cos(th)*r, np.full(seg, -np.cos(a)*r), np.sin(a)*np.sin(th)*r], 1) for a in ang])+c
        col = []
        for a in np.degrees(ang):
            for t in th:
                if a <= 15: k = lin('#0B0605')
                elif a < 34:
                    g = (a-15)/19; low = .5-.5*math.sin(t); k = lin(iris)*(.45+1.5*low*(1-abs(g-.45)))*(1+.22*math.sin(t*17)*math.sin(t*7+1))
                    if a > 32: k = lin('#20100A')
                else: k = lin('#FAF6F0')
                col.append(np.clip(k, 0, 1))
        n = len(ang); f = [(i*seg+j, (i+1)*seg+j, (i+1)*seg+(j+1) % seg, i*seg+(j+1) % seg) for i in range(n-1) for j in range(seg)]
        out['mata.'+s] = [add(f'{name}_mata_{s}', v, f, material('Mata', rough=.12, coat=1, vcol=True), col=np.array(col))]
        g = []
        for (dx, dz, rr) in ((-.075, .085, .036), (.07, -.07, .016)):    # pantulan cahaya
            u = V(dx, -math.sqrt(.302**2-dx*dx-dz*dz), dz); bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=rr, location=c+u); o = bpy.context.object
            o.scale = (1, .25, 1); bpy.ops.object.transform_apply(); o.data.materials.append(material('Kilau', '#FFFFFF', .2, emit=2.2)); o.name = f'{name}_kilau_{s}'; g.append(o)
        out['mata.'+s] += g
        # kelopak: setengah bola, engsel di sumbu X; posisi dibuat = terbuka (tepi di elevasi 33°)
        R = .322; e0 = math.radians(33 if not male else 27); pa = np.linspace(0, np.pi, 33); qa = np.linspace(0, np.pi, 17)
        vv = np.array([[R*math.cos(p), -R*math.sin(p)*math.cos(e0+q), R*math.sin(p)*math.sin(e0+q)] for q in qa for p in pa])+c
        ff = [(i*33+j, i*33+j+1, (i+1)*33+j+1, (i+1)*33+j) for i in range(16) for j in range(32)]
        out['kelopak.'+s] = [add(f'{name}_kelopak_{s}', vv, ff, material('Kulit'), col=np.tile(lin('#C98663' if not male else '#B5744F'), (len(vv), 1)))]
        p = np.linspace(.16*np.pi, .84*np.pi, 26); RR = .350; P = np.stack([RR*np.cos(p), -RR*np.sin(p)*math.cos(e0), RR*np.sin(p)*math.sin(e0)], 1)
        k = np.linspace(0, 1, 26) if sd < 0 else np.linspace(1, 0, 26); P += np.outer(np.clip(k-.72, 0, 1)*(.32 if not male else 0), V(sd*.8, -.05, .5))
        A = (.026 if not male else .015)*np.sin(np.pi*np.clip(k*.9+.05, 0, 1))**.5
        lv, lf, lu = tube(P+c, A, A, V(0, -1, .3), 8); out['kelopak.'+s].append(add(f'{name}_bulu_{s}', lv, lf, material('Bulu', '#120B09', .5), uv=lu))
    return out

# ---------------- rambut ----------------
CR = V(0, .1, .27); RAD = V(.93, .98, .93)
def lock(az, el0, length, r, w, wave, part=0., curl=.0, tuck=.0, n=30):
    """Helai: menyusuri tengkorak dari belahan, lalu jatuh. az 0 = belakang."""
    P, N = [], []; d = V(math.sin(az), math.cos(az), 0); L = 0; el = el0; ph = rng.uniform(0, 6)
    p = None; t = np.linspace(0, 1, n)
    for k in t:
        s = k*length; arc = (math.pi/2-0)*1.0; a = s/1.0
        if a < arc:
            u = V(d[0]*math.sin(a), d[1]*math.sin(a), math.cos(a)); b = 1-a/arc
            p = CR+u*(RAD*r); p[0] += part*b**1.5; nn = u; last = p.copy()
        else:
            g = a-arc; p = last+V(-d[0]*tuck*min(g, 1)*.32, -d[1]*tuck*min(g, 1)*.28, -g); nn = V(d[0], d[1], 0)
            am = wave*min(g/.8, 1); tn = V(-d[1], d[0], 0)
            p = p+tn*am*math.sin(g*3.3+ph)+nn*am*.8*math.sin(g*3.3+ph+1.3)+nn*curl*max(g-.9, 0)**2
        P.append(p); N.append(nn)
    W = w*np.clip(np.minimum(.55+t*2.2, 1), 0, 1)*np.clip((1-t)/.30, .04, 1)**.7
    return tube(P, W, W*.46, np.array(N), 10, (1, 1))

def hair_rani(name):
    cap = lambda p: np.maximum(ell(p, CR+V(0, .03, .02), RAD*1.035), -(np.maximum(p[..., 1]+.42-.55*np.clip(p[..., 2]-.55, 0, 1)*0, p[..., 2]-.86-.25*(p[..., 1]+.9))))
    v, f = polygonize(cap, (-1.1, -1.1, -.8), (1.1, 1.2, 1.35), .03); hm = material('RambutRani', '#3A2015', .36, sheen=.15, coat=.12, bump=((26, 1.2, 1), .55))
    v[:, 2] = v[:, 2]; o = [add(name+'_kulitkepala', v, f, hm, uv=np.c_[np.arctan2(v[:, 0], v[:, 1])/6.28, v[:, 2]])]
    L = []
    for lay, (r, cnt, w) in enumerate(((1.03, 34, .17), (1.075, 30, .15), (1.11, 16, .10))):
        for i in range(cnt):
            az = -1.95+3.90*(i+.5*(lay % 2)+rng.uniform(-.25, .25))/cnt; side = abs(az) > 1.55
            L.append(lock(az, 0, 3.75+rng.uniform(-.28, .22)-(.25 if side else 0), r, w*rng.uniform(.85, 1.15), .115, part=.20, curl=.13, tuck=.75 if not side else .15))
    from scipy.interpolate import CubicSpline
    def path(K, w, n=44):
        K = np.array(K, float); q = np.r_[0, np.cumsum(np.linalg.norm(np.diff(K, axis=0), axis=1))]; t = np.linspace(0, 1, n); P = CubicSpline(q/q[-1], K)(t); g = np.clip(t-.45, 0, 1); ph = rng.uniform(0, 6)
        P[:, 0] += .16*g*np.sin(t*15+ph); P[:, 1] += .16*g*np.cos(t*15+ph); W = w*np.minimum(.5+t*3, 1)*np.clip((1-t)/.3, .04, 1)**.7
        N = P-CR; N[:, 2] *= np.clip(1.4-2*t, 0, 1); return tube(P, W, W*.45, N, 10)
    for sd in (-1, 1):       # poni menyamping membingkai wajah
        for i in range(8):
            b = i*.085; e = rng.uniform(-.08, .08); up = i*.028
            L.append(path([(.24, -.42+b, 1.17+up*.4), (.24+sd*(.42 if sd < 0 else .28), -.72+b, 1.00+up), (sd*.80, -.60+b, .60+up), (sd*1.02, -.30+b, -.05), (sd*1.06, -.12+b, -1.0), (sd*(.98+e), -.34+b*.8, -1.9), (sd*(.90+e), -.42+b*.7, -2.55-e*3)], .135))
    uv_wrap[0] = 1; v, f, u = merge(L); o.append(add(name+'_rambut', v, f, hm, uv=u)); return o

def hair_dimas(name):
    cap = lambda p: np.maximum(ell(p, CR+V(0, .03, .03), RAD*1.05), -np.minimum(np.maximum(p[..., 1]+.45, p[..., 2]-.80), np.maximum(-.30-p[..., 2]+.35*np.clip(p[..., 1], -1, 1)*-1, -5-p[..., 1]*0)))
    v, f = polygonize(cap, (-1.1, -1.1, -.8), (1.1, 1.25, 1.4), .03); hm = material('RambutDimas', '#1B1310', .52, sheen=.2, coat=0, bump=((22, 1.2, 1), .55))
    o = [add(name+'_kulitkepala', v, f, hm, uv=np.c_[np.arctan2(v[:, 0], v[:, 1])/6.28, v[:, 2]])]; L = []
    def strand(p0, p1, p2, w, n=16):
        t = np.linspace(0, 1, n)[:, None]; P = (1-t)**2*V(*p0)+2*t*(1-t)*V(*p1)+t*t*V(*p2); t = t[:, 0]
        W = w*np.minimum(.6+t*2, 1)*np.clip((1-t)/.55, .03, 1)**.75; return tube(P, W, W*.55, P-CR, 10)
    for row in range(7):    # jambul tersisir ke atas-samping
        for i in range(11):
            a = -1+2*(i+.5*(row % 2))/10.5; y = -.60+row*.17; x = a*(.60+.03*row); z = .27+.96*math.sqrt(max(.02, 1-(x/.97)**2-((y-.1)/1.02)**2)); h = (.50-.045*row)*(1-.45*abs(a)); e = rng.uniform(-.06, .06)
            L.append(strand((x, y+.03, z-.06), (x+.04+e, y-.20+row*.03, z+h), (x+.36+e, y+.34, z+h*.72-.10*max(a, 0)+e), rng.uniform(.12, .16)))
    for i in range(110):    # samping & belakang
        az = -1.95+3.9*((i*.618) % 1); el = rng.uniform(.05 if abs(az) < 1.65 else .42, 1.1); u = V(math.sin(az)*math.cos(el), math.cos(az)*math.cos(el), math.sin(el)); q = CR+u*RAD*1.03
        dn = V(math.sin(az)*math.sin(el), math.cos(az)*math.sin(el), -math.cos(el)); L.append(strand(q, q+dn*.22+u*.07, CR+(q+dn*.46-CR)*.99, rng.uniform(.09, .13)))
    uv_wrap[0] = 1; v, f, u = merge(L); o.append(add(name+'_rambut', v, f, hm, uv=u)); return o

def hijab(name, neck_z, color='#D9B77E'):
    def fn(p):
        q = p.copy(); q[..., 0] = np.abs(q[..., 0])
        d = ell(p, (0, .12, .27), (1.05, 1.12, 1.07)); d = su(d, ell(p, (0, .02, -.45), (.92, .85, .80)), .3)
        d = su(d, ell(p, (0, .04, -1.62), (1.16, .92, 1.15)), .35)
        th = np.arctan2(p[..., 0], -p[..., 1]); d = d+.030*np.sin(th*8+p[..., 2]*2.6)*np.clip(-(p[..., 2]+.75)*1.4, 0, 1)+.012*np.sin(p[..., 2]*13+np.abs(p[..., 0])*7)*np.clip(-(p[..., 2]+.8)*2, 0, 1)*np.clip(1.6+p[..., 2], 0, 1)
        d = si(d, -(p[..., 2]+2.20-.22*np.abs(p[..., 0])**2), .09)   # tepi bawah melengkung
        face = np.maximum(ell(p, (0, -.9, -.13), (.745, 1.0, .86)), p[..., 1]+.12); d = ss(d, face, .05)
        return ss(d, np.maximum(ell(p, (0, .1, -.05), (.93, .93, 1.12)), -p[..., 2]-1.05), .02)
    v, f = polygonize(fn, (-1.35, -1.2, -2.35), (1.35, 1.4, 1.5), .028)
    return [add(name+'_hijab', v, f, material('Hijab', color, .75, sheen=.5, bump=((60, 60, 60), .08)), uv=v[:, [0, 2]])]

# ---------------- tubuh ----------------
SK = {'Rani': dict(head=6.62, sh=(.70, 5.02), hip=3.45, arm=(1.02, .98), a=math.radians(48), leg=.26),
      'Dimas': dict(head=7.10, sh=(.86, 5.30), hip=3.60, arm=(1.12, 1.05), a=math.radians(50), leg=.40)}

def joints(n):
    k = SK[n]; J = {}; h = k['head']; x, z = k['sh']; d = V(math.sin(k['a'])*1, 0, -math.cos(k['a'])); u, f = k['arm']
    J['pinggul'] = (V(0, 0, k['hip']-.15), V(0, 0, k['hip']+.5)); J['tulang'] = (V(0, 0, k['hip']+.5), V(0, .02, z-.45)); J['dada'] = (V(0, .02, z-.45), V(0, .08, z+.2))
    J['leher'] = (V(0, .10, z+.2), V(0, .10, h-.75)); J['kepala'] = (V(0, .10, h-.75), V(0, .1, h+1.1))
    J['rambut'] = (V(0, .7, h-.7), V(0, .8, h-1.7)); J['rambut2'] = (V(0, .8, h-1.7), V(0, .8, h-2.6))
    for s, m in (('L', 1), ('R', -1)):
        M = V(m, 1, 1); a = V(x, .06, z); b = a+d*u; c = b+d*f; J['lengan.'+s] = (a*M, b*M); J['hasta.'+s] = (b*M+V(0, .02, 0), c*M); J['tangan.'+s] = (c*M, (c+d*.36)*M)
        J['mata.'+s] = (V(m*EYE[0], EYE[1], h+EYE[2]), V(m*EYE[0], EYE[1]-.3, h+EYE[2])); J['kelopak.'+s] = J['mata.'+s]
        lx = k['leg']; J['paha.'+s] = (V(m*lx, 0, k['hip']-.1), V(m*lx, -.03, 1.85)); J['betis.'+s] = (V(m*lx, -.03, 1.85), V(m*lx, .05, .35)); J['kaki.'+s] = (V(m*lx, .05, .35), V(m*lx, -.45, .1))
    return J
PARENT = {'pinggul': None, 'tulang': 'pinggul', 'dada': 'tulang', 'leher': 'dada', 'kepala': 'leher', 'rambut': 'kepala', 'rambut2': 'rambut'}
for s in 'LR': PARENT |= {f'lengan.{s}': 'dada', f'hasta.{s}': f'lengan.{s}', f'tangan.{s}': f'hasta.{s}', f'mata.{s}': 'kepala', f'kelopak.{s}': 'kepala', f'paha.{s}': 'pinggul', f'betis.{s}': f'paha.{s}', f'kaki.{s}': f'betis.{s}'}

FING = [(.150, .27, .062), (.052, .31, .064), (-.048, .29, .062), (-.142, .22, .055)]   # telunjuk → kelingking: sisi, panjang, tebal
def hand(name, s, J, scale):
    """Tangan lokal: x = arah jari, y = sisi ibu jari (ke depan), z = punggung tangan. Jari bertulang 2 ruas."""
    c, t = J['tangan.'+s]; X = (t-c)/np.linalg.norm(t-c); m = 1 if s == 'L' else -1; Y = V(0, -1, 0); Z = np.cross(X, Y)*m; Mx = np.stack([X, Y, Z], 1)*scale
    def fn(p):
        d = ell(p, (.20, 0, 0), (.23, .205, .095)); d = su(d, capsule(p, (-.12, 0, 0), (.08, 0, 0), .105, .115), .08)
        fg = None
        for y, ln, r in FING:
            e = capsule(p, (.32, y, 0), (.32+ln, y*1.28, -.015), r, r*.86); fg = e if fg is None else su(fg, e, .012)
        d = su(d, fg, .05); return su(d, capsule(p, (.10, .13, -.02), (.34, .335, -.05), .075, .058), .06)
    v, f = polygonize(fn, (-.28, -.32, -.18), (.78, .48, .18), .0165); skin = '#E3A880' if name.startswith('Rani') else '#C98A62'
    col = np.tile(lin(skin), (len(v), 1)); tip = np.clip((v[:, 0]-.50)/.2, 0, 1)*.25; col = col*(1-tip[:, None])+lin('#D9705A')*tip[:, None]
    o = add(f'{name}_tangan_{s}', v@Mx.T+c, f if m > 0 else f[:, ::-1], material('Kulit'), col=col)
    seg = {}
    for i, (y, ln, r) in enumerate(FING):
        a, b, e = V(.32, y, 0), V(.32+ln*.5, y*1.14, 0), V(.32+ln, y*1.28, 0); seg[f'jari{i}a.{s}'] = (a, b, f'tangan.{s}'); seg[f'jari{i}b.{s}'] = (b, e, f'jari{i}a.{s}')
    seg[f'jempol_a.{s}'] = (V(.12, .15, -.02), V(.24, .25, -.04), f'tangan.{s}'); seg[f'jempol_b.{s}'] = (V(.24, .25, -.04), V(.36, .35, -.05), f'jempol_a.{s}')
    for k, (a, b, p) in seg.items(): J[k] = (Mx@a+c, Mx@b+c); PARENT[k] = p
    seg[f'tangan.{s}'] = (V(-.1, 0, 0), V(.27, 0, 0), None)
    return o, v, seg

def weights(o, pts, seg, pw=6):
    names = list(seg); D = np.stack([capsule(pts, seg[k][0], seg[k][1], 0, 0) for k in names], 1)+.01; W = D**-pw; W /= W.sum(1)[:, None]; W[W < .03] = 0; W /= W.sum(1)[:, None]
    for i, k in enumerate(names):
        g = o.vertex_groups.new(name=k)
        for j in np.nonzero(W[:, i])[0]: g.add([int(j)], float(W[j, i]), 'REPLACE')

def pts(o): a = np.empty(len(o.data.vertices)*3); o.data.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def shift(o, z):
    o.data.vertices.foreach_set('co', (pts(o)+V(0, 0, z)).ravel()); o.data.update(); return o
def rigid(o, b): g = o.vertex_groups.new(name=b); g.add(list(range(len(o.data.vertices))), 1, 'REPLACE')

def build(who, expressions=('senyum', 'tawa', 'panik', 'bicara', 'o', 'panikt'), veil=False):
    k = SK[who]; J = joints(who); name = who+('Hijab' if veil else ''); male = who == 'Dimas'; hz = k['head']; objs = []
    skin, lips = ('#E3A880', '#C4574F') if not male else ('#C98A62', '#A8604E')
    for e in expressions:
        for o in head(name, skin, lips, male, e): shift(o, hz); rigid(o, 'kepala'); o['ekspresi'] = e; objs.append(o)
    for b, os_ in eyes(name, '#7A3E1C' if not male else '#5A2F18', male).items():
        for o in os_: shift(o, hz); rigid(o, b); objs.append(o)
    hr = hijab(name, 0) if veil else hair_rani(name) if not male else hair_dimas(name)
    for o in hr:
        shift(o, hz); p = pts(o)
        if o.name.endswith('_rambut') and not male:
            z = hz-p[:, 2]; a = np.clip((z-.7)/.9, 0, 1); b = np.clip((z-1.7)/.9, 0, 1)
            for g, w in (('kepala', 1-a), ('rambut', a-b), ('rambut2', b)):
                vg = o.vertex_groups.new(name=g); [vg.add([int(i)], float(w[i]), 'REPLACE') for i in np.nonzero(w > .001)[0]]
        else: rigid(o, 'kepala')
        objs.append(o)
    gold = material('Emas', '#D9A441', .28, metal=1); S, sz = k['sh']; hip = k['hip']; B3 = ('pinggul', 'tulang', 'dada')
    def cloth(nm, z, a, b, cy, mat, segs, fold=None, uvs=(4, .7), n=48, bones=B3):
        zz = np.linspace(z[0], z[-1], n); P = np.c_[np.zeros(n), smooth_interp(zz, z, cy), zz]
        v, f, u = tube(P, smooth_interp(zz, z, a), smooth_interp(zz, z, b), V(0, -1, 0), segs, uvs, fold); o = add(f'{name}_{nm}', v, f, mat, uv=u)
        weights(o, v, {q: J[q] for q in bones}, 4); objs.append(o); return o
    weave = ((160, 90, 1), .10)
    if not male:
        top = material('KebayaSage', '#5E8069', .72, sheen=.35, bump=weave); kain = material('KainRani', rough=.7, sheen=.2, img=batik('kawung_kain', '#6B4327', '#E2C187', '#F6E7C4'))
        cloth('atasan', [3.05, 3.3, 3.7, 4.05, 4.45, 4.75, 5.0, 5.2, 5.34, 5.42], [.80, .76, .63, .53, .62, .70, .74, .55, .36, .31], [.58, .55, .47, .41, .53, .52, .44, .36, .31, .29], [0, 0, 0, 0, -.02, -.01, .03, .07, .09, .10], top, 64, lambda t, h: .018*np.sin(h*7+t*9)*np.clip(1-t*2, 0, 1))
        cloth('kain', [.30, .8, 1.8, 2.8, 3.4, 3.7], [.60, .58, .60, .70, .70, .56], [.52, .48, .48, .52, .50, .40], [0]*6, kain, 64, lambda t, h: .035*np.sin(h*8+1)*(1-t)**1.2, (5, 1.0), bones=('pinggul',))
        cloth('hem', [3.02, 3.06, 3.12], [.81, .825, .80], [.59, .605, .585], [0]*3, gold, 64, None, n=5, bones=('pinggul',))
        for i in range(5):
            z = 4.95-i*.27; y = -float(smooth_interp(z, [3.7, 4.05, 4.45, 4.75, 5.0, 5.2], [.47, .41, .55, .53, .41, .29])); bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=.040, location=(0, y-.02, z)); o = bpy.context.object; bpy.ops.object.transform_apply(); o.name = f'{name}_kancing{i}'; o.data.materials.append(gold); bpy.ops.object.shade_smooth(); weights(o, pts(o), {q: J[q] for q in B3}, 4); objs.append(o)
        sl = ([.20, .19, .165, .155, .165, .19], top)
    else:
        bt = material('BatikDimas', rough=.68, sheen=.25, img=batik('kawung_dimas', '#D9A95B', '#F3D9A0', '#6B4327')); tr = material('Celana', '#33403A', .75, sheen=.2, bump=weave)
        cloth('kemeja', [3.15, 3.4, 3.9, 4.5, 5.0, 5.3, 5.52, 5.68, 5.78], [.76, .75, .73, .80, .90, .88, .66, .42, .37], [.56, .55, .53, .57, .58, .50, .42, .36, .34], [0, 0, 0, 0, 0, .03, .07, .10, .10], bt, 64, lambda t, h: .015*np.sin(h*6+t*11)*np.clip(1-t*1.6, 0, 1), (4, .62))
        cloth('kerah', [5.66, 5.76, 5.90, 5.96, 5.90, 5.80], [.44, .42, .40, .41, .46, .50], [.37, .36, .35, .36, .41, .44], [.09]*6, bt, 48, None, (3, .6), n=6, bones=('dada',)) if False else None
        P = [(.44*math.cos(a), .10-.38*math.sin(a), 5.80-.13*max(math.sin(a), 0)**3) for a in np.linspace(math.pi/2+.13, math.pi/2+2*math.pi-.13, 40)]
        v, f, u = tube(P, np.r_[.05, np.full(38, .13), .05], np.full(40, .035), np.array([(p[0], p[1]-.1, .0) for p in P]), 12, (1, .8)); o = add(name+'_kerah', v, f, material('KerahDimas', '#6B4327', .7, sheen=.2), uv=u); rigid(o, 'dada'); objs.append(o)
        for i in range(5):
            z = 5.25-i*.42; y = -float(smooth_interp(z, [3.4, 3.9, 4.5, 5.0, 5.3], [.55, .53, .57, .58, .47])); bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=.04, location=(0, y-.005, z)); o = bpy.context.object; bpy.ops.object.transform_apply(); o.name = f'{name}_kancing{i}'; o.data.materials.append(material('Kancing', '#6B4327', .35)); weights(o, pts(o), {q: J[q] for q in B3}, 4); objs.append(o)
        for s, m in (('L', 1), ('R', -1)):
            z = np.linspace(3.45, .28, 30); P = np.c_[np.full(30, m*.40)*np.interp(z, [3, 3.5], [.95, .75]), np.interp(z, [.3, 1.85, 3.4], [.05, -.03, 0]), z]; r = np.interp(z, [.28, 1.8, 3, 3.45], [.27, .30, .35, .33])
            v, f, u = tube(P, r, r*1.05, V(0, -1, 0), 32, (3, 1), lambda t, h: .02*np.sin(t*40+np.sin(h)*2)*np.exp(-((t-.95)/.12)**2)); o = add(f'{name}_celana_{s}', v, f, tr, uv=u); weights(o, v, {q: J[q] for q in (f'paha.{s}', f'betis.{s}', 'pinggul')}, 7); objs.append(o)
        sl = ([.265, .25, .225, .205, .20, .205], bt)
    for s, m in (('L', 1), ('R', -1)):
        a, b = J['lengan.'+s]; c = J['tangan.'+s][0]; ax = (c-a)/np.linalg.norm(c-a); L = np.linalg.norm(c-a); st = np.r_[-.17, -.13, -.06, np.linspace(0, L-(.03), 34)]
        r = np.r_[.05, .12, .165, np.interp(np.linspace(0, 1, 34), np.linspace(0, 1, 6), sl[0])]; r[:3] *= sl[0][0]/.2
        v, f, u = tube(a+np.outer(st, ax), r, r, V(0, -1, 0), 28, (2, .7), lambda t, h: .035*np.sin(t*46+2*np.sin(h))*np.exp(-((t-.55)/.14)**2)+.03*np.sin(t*60+h)*np.clip(t-.8, 0, 1)*3)
        o = add(f'{name}_lengan_{s}', v, f, sl[1], uv=u); weights(o, v, {q: J[q] for q in ('lengan.'+s, 'hasta.'+s)}, 7); objs.append(o)
        P = c-ax*np.array([.10, .07, .03, .0])[:, None]; rr = sl[0][-1]+.016; v, f, u = tube(P, np.full(4, rr), np.full(4, rr), V(0, -1, 0), 28); o = add(f'{name}_manset_{s}', v, f, gold if not male else material('KerahDimas'), uv=u); rigid(o, 'hasta.'+s); objs.append(o)
        o, lp, seg = hand(name, s, J, 1.0 if not male else 1.12); weights(o, lp, seg, 7); objs.append(o)
        lx = k['leg']; v, f = polygonize(lambda p: np.maximum(su(ell(p, (m*lx, -.22, .13), (.21, .44, .17)), sph(p, (m*lx, .10, .20), .20), .15), -p[..., 2]+.0), (m*lx-.35, -.75, -.03), (m*lx+.35, .4, .5), .025); o = add(f'{name}_sepatu_{s}', v, f, material('Sepatu'+who, '#E9D6B0' if not male else '#4A2F20', .35, coat=.3)); rigid(o, 'kaki.'+s); objs.append(o)
    # ---- armature ----
    ar = bpy.data.armatures.new(name+'_rig'); rig = bpy.data.objects.new(name, ar); bpy.context.collection.objects.link(rig); bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')
    todo = [b for b in PARENT if b in J]
    for b in todo:
        e = ar.edit_bones.new(b); e.head, e.tail = J[b]
        # roll: sumbu Z tulang tangan/jari = punggung tangan → tekuk jari = rotasi X
        if b[:4] in ('jari', 'tang', 'jemp'):
            s = b[-1]; X = J['tangan.'+s][1]-J['tangan.'+s][0]; e.align_roll(Vector(np.cross(X, V(0, -1, 0))*(1 if s == 'L' else -1)))
        elif b[:4] in ('mata', 'kelo'): e.align_roll(Vector((0, 0, 1)))
        else: e.align_roll(Vector((0, -1, 0)))
    for b in todo:
        if PARENT[b]: ar.edit_bones[b].parent = ar.edit_bones[PARENT[b]]
    bpy.ops.object.mode_set(mode='OBJECT'); ar.display_type = 'STICK'
    for pb in rig.pose.bones: pb.rotation_mode = 'XYZ'
    for o in objs: o.parent = rig; md = o.modifiers.new('Rig', 'ARMATURE'); md.object = rig
    # ---- IK lengan ----
    for s, m in (('L', 1), ('R', -1)):
        t = bpy.data.objects.new(f'{name}_IK.{s}', None); t.empty_display_size = .2; bpy.context.collection.objects.link(t); t.parent = rig; t.location = J['tangan.'+s][0]
        p = bpy.data.objects.new(f'{name}_siku.{s}', None); bpy.context.collection.objects.link(p); p.parent = rig; p.location = (m*2.2, 2.2, 3.6)
        c = rig.pose.bones['hasta.'+s].constraints.new('IK'); c.target = t; c.pole_target = p; c.chain_count = 2; c.use_stretch = False; c.pole_angle = math.radians(-90)
    face(rig, expressions[0]); return rig

def face(rig, e, frame=None):
    for o in rig.children:
        if 'ekspresi' in o:
            o.hide_render = o.hide_viewport = o['ekspresi'] != e
            if frame is not None: o.keyframe_insert('hide_render', frame=frame); o.keyframe_insert('hide_viewport', frame=frame)
FINGER = {'santai': (18, 22, 8), 'buka': (0, 4, -8), 'kepal': (78, 88, 40), 'jentik': (52, 58, 34), 'pegang': (45, 40, 15)}
def fingers(rig, s, pose, frame=None):
    a, b, th = FINGER[pose]
    for i in range(4):
        for q, ang in (('a', a), ('b', b)):
            if pose == 'santai': ang += i*5
            if pose == 'jentik' and i == 0: ang *= .55
            pb = rig.pose.bones[f'jari{i}{q}.{s}']; pb.rotation_euler.x = -math.radians(ang)
            if frame is not None: pb.keyframe_insert('rotation_euler', frame=frame)
    for q in 'ab':
        pb = rig.pose.bones[f'jempol_{q}.{s}']; pb.rotation_euler.x = -math.radians(th)
        if frame is not None: pb.keyframe_insert('rotation_euler', frame=frame)
def lid(rig, x, frame=None):   # 0 terbuka, 1 tertutup
    for s in 'LR':
        pb = rig.pose.bones['kelopak.'+s]; pb.rotation_euler.x = -math.radians(62)*x
        if frame is not None: pb.keyframe_insert('rotation_euler', index=0, frame=frame)

# ---------------- studio ----------------
def studio(bg='#2F4A3A', warm=True, samples=24, res=(360, 640), floor=True):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles; c.samples = samples; c.use_denoising = True; c.use_adaptive_sampling = True; c.adaptive_threshold = .04
    c.denoising_quality = 'FAST'; c.max_bounces = 4; c.diffuse_bounces = 2; c.glossy_bounces = 2; c.transmission_bounces = 2; c.caustics_reflective = c.caustics_refractive = False; s.render.use_persistent_data = True
    s.render.resolution_x, s.render.resolution_y = res; s.render.resolution_percentage = 100; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.view_settings.exposure = .28
    w = s.world or bpy.data.worlds.new('W'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (*(lin(bg)*.5+.5*lin('#FFF1DC' if warm else '#D9E2EA')), 1); w.node_tree.nodes['Background'].inputs[1].default_value = .42
    def area(n, loc, tgt, size, e, col):
        l = bpy.data.lights.new(n, 'AREA'); l.size = size; l.energy = e; l.color = lin(col); o = bpy.data.objects.new(n, l); bpy.context.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(tgt)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
    L = [area('Kunci', (-6, -9, 12), (0, 0, 5), 4.5, 1900, '#FFE7C8' if warm else '#E8EEF5'), area('Isi', (8, -8, 6), (0, 0, 4.5), 7, 480, '#FFD9BE' if warm else '#CBD8E6'), area('Tepi', (5, 8, 11), (0, 0, 5.5), 3, 1700, '#FFC98A' if warm else '#DCE8F5'), area('Tepi2', (-7, 7, 8), (0, 0, 5), 3, 700, '#BFE0CC' if warm else '#C6D4E2')]
    if floor:
        n = 40; t = np.linspace(0, 1, n); y = np.where(t < .5, -14+t*2*22, 8+6*np.sin((t-.5)*np.pi)); z = np.where(t < .5, 0, 6*(1-np.cos((t-.5)*np.pi)))
        y = np.r_[y, 14]; z = np.r_[z, 40]; v = [(x, a, b) for a, b in zip(y, z) for x in (-40, 40)]; f = [(2*i, 2*i+1, 2*i+3, 2*i+2) for i in range(n)]; add('Latar', v, f, material('Latar'+bg, bg, .9))
    return L
def camera(loc, look, lens=60, fstop=None):
    c = bpy.data.cameras.new('Kam'); o = bpy.data.objects.new('Kam', c); bpy.context.collection.objects.link(o); o.location = loc; c.lens = lens; o.rotation_euler = (Vector(look)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.camera = o
    if fstop: c.dof.use_dof = True; c.dof.focus_distance = (Vector(look)-Vector(loc)).length; c.dof.aperture_fstop = fstop
    return o
def clear(): bpy.ops.wm.read_factory_settings(use_empty=True)
