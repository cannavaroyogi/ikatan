"""Potongan rekaman -> narasi.wav (40 detik) + bicara.json (gerak mulut).
python suara.py <folder potongan> : berisi 1 2 3 4 5 6 7 8 9a 9b 10 11a 11b (.wav/.m4a/.mp3), sudah dipangkas heningnya"""
import sys, os, glob, json, subprocess, wave, numpy as np, imageio_ffmpeg
H = os.path.dirname(os.path.abspath(__file__)); A = sys.argv[1]; R = 48000
# nomor: (siapa, adegan, mulai, batas akhir) dalam detik video
T = {'1': ('Rani', 1, .5, 3), '2': ('Rani', 2, 3.1, 5), '3': ('Rani', 3, 5, 6.5), '4': ('Rani', 4, 6.5, 8), '5': ('Dimas', 5, 8.2, 11), '6': ('Dimas', 6, 11.05, 17), '7': ('Rani', 7, 17.05, 22), '8': ('Dimas', 8, 22.05, 27),
     '9a': ('Rani', 9, 27.05, 29.5), '9b': ('Dimas', 9, 29.5, 32), '10': ('Dimas', 10, 32.05, 35), '11a': ('Rani', 11, 35.05, 37.4), '11b': ('Dimas', 11, 37.4, 40)}
DUR = [3, 2, 1.5, 1.5, 3, 6, 5, 5, 5, 3, 5]; out = np.zeros(40*R, np.float32); J = {}; lebih = 0
for no, (who, sc, a, b) in T.items():
    f = [x for x in glob.glob(f'{A}/{no}.*') if x.rsplit('.', 1)[1].lower() in ('wav', 'm4a', 'mp3', 'ogg', 'flac')]; assert f, f'potongan {no} tidak ada'
    x = np.frombuffer(subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-loglevel', 'error', '-i', f[0], '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).copy()
    rms = np.sqrt((x[np.abs(x) > .02]**2).mean()) if (np.abs(x) > .02).any() else 1; x *= min(.13/rms, .95/max(np.abs(x).max(), 1e-6))   # samakan volume
    p = len(x)/R; s = 'ok' if p <= b-a+.02 else f'KEPANJANGAN {p-(b-a):.2f} dtk'; lebih += s != 'ok'; print(f'{no:>4} {who:6} {p:5.2f} / {b-a:.2f} dtk  {s}')
    i = round(a*R); x = x[:len(out)-i]; out[i:i+len(x)] += x
    w = R//24; E = np.array([np.sqrt((x[k:k+w]**2).mean()) for k in range(0, len(x), w)]); E = np.clip(E/(np.percentile(E, 95)+1e-6), 0, 1)
    J.setdefault(str(sc), []).append({'who': who, 'f0': round((a-sum(DUR[:sc-1]))*12*2)/2, 'env': [round(float(v), 2) for v in E]})
with wave.open(H+'/narasi.wav', 'wb') as z: z.setnchannels(1); z.setsampwidth(2); z.setframerate(R); z.writeframes((np.clip(out, -1, 1)*32767).astype('<i2').tobytes())
json.dump(J, open(H+'/bicara.json', 'w')); print('narasi.wav + bicara.json jadi.', f'{lebih} potongan kepanjangan: rekam ulang atau percepat maks 10%' if lebih else 'Semua pas.')
