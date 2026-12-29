"""Bangun berkas karakter. python bangun.py <folder> [RaniHijab Dimas Rani]  (satu proses per karakter)"""
import sys, os, subprocess
if len(sys.argv) > 3 or len(sys.argv) == 2:
    for w in sys.argv[2:] or ['RaniHijab', 'Dimas', 'Rani']: subprocess.run([sys.executable, __file__, sys.argv[1], w], check=True)
else:
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from karakter import *
    out, w = os.path.abspath(sys.argv[1]), sys.argv[2]; os.makedirs(out, exist_ok=True)
    clear(); build(w.replace('Hijab', ''), veil='Hijab' in w); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, w+'.blend')); print('OK', w)
