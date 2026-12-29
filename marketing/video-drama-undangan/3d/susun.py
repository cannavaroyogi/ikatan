"""Gabungkan frame jadi klip per adegan + video penuh bersubtitle.
python susun.py <folder frame> <folder keluaran> [narasi.wav]
Lingkungan: FPS=30 UKURAN=1080x1920 CRF=17 ADEGAN=4,6 (hanya adegan tertentu, tanpa video penuh)"""
import sys, os, glob, subprocess, numpy as np
from PIL import Image, ImageDraw, ImageFont
import imageio_ffmpeg
H = os.path.dirname(os.path.abspath(__file__)); A, O = sys.argv[1:3]; FF = imageio_ffmpeg.get_ffmpeg_exe(); W, Hh = [int(v) for v in os.environ.get('UKURAN', '1080x1920').split('x')]; K = W/720; FPS = int(os.environ.get('FPS', 30)); CRF = int(os.environ.get('CRF', 17))
HANYA = [int(v) for v in os.environ.get('ADEGAN', '').split(',') if v]; WAV = sys.argv[3] if len(sys.argv) > 3 else None
DUR = [3, 2, 1.5, 1.5, 3, 6, 5, 5, 5, 3, 5]
OST = ['Pusing urus undangan?', 'Antre', 'Salah cetak', 'Mahal', 'Ikatan.live', '33 tema siap pakai', 'Jadi ±10 menit', 'Nama tamu otomatis', 'RSVP · Ucapan · Peta · Amplop', 'Desain sendiri? Bisa!', '']
SUB = [(.5, 3, 'Mau nikah, tapi pusing urus undangan?'), (3.1, 5, 'Antre cetak…'), (5, 6.5, '…salah nama tamu…'), (6.5, 8, '…biaya makin bengkak…'), (8.2, 9.2, 'Tenang.'), (9.2, 11, 'Sekarang ada Ikatan.live.'), (11, 13, 'Pilih dari 33 tema:'), (13, 17, 'klasik, adat, foto, sampai animasi 3D.'), (17, 19.4, 'Isi nama, jadwal, dan foto.'), (19.4, 22, 'Undangan jadi dalam 10 menit.'), (22, 23.8, 'Kirim lewat WhatsApp,'), (23.8, 27, 'tiap tamu dapat undangan dengan namanya sendiri.'), (27, 30, 'RSVP, buku ucapan, peta, dan amplop digital,'), (30, 32, 'semua dalam satu tautan.'), (32, 33.4, 'Sudah punya desain sendiri?'), (33.4, 35, 'Kami bantu onlinekan juga!'), (35, 37.4, 'Promo mulai dua puluh lima ribu saja.'), (37.4, 38.8, 'Bikin sekarang di ikatan.live!'), (38.8, 40, 'Pratinjau gratis, bayar saat siap terbit.')]
def F(s, w=800): f = ImageFont.truetype(H+'/font/pj.ttf', round(s*K)); f.set_variation_by_axes([w]); return f
def wrap(d, t, f, mx):
    L = ['']
    for w in t.split():
        c = (L[-1]+' '+w).strip()
        if d.textlength(c, font=f) > mx: L.append(w)
        else: L[-1] = c
    return L
def ost(im, t, k):
    if not t: return
    d = ImageDraw.Draw(im); s = 60 if len(t) < 24 else 38; f = F(s); L = wrap(d, t, f, (620 if s > 40 else 690)*K); y = ((172 if s > 40 else 150)+(1-k)*24)*K
    for l in L: d.text((W/2, y), l, font=f, fill='#FFFFFF', anchor='mt', stroke_width=round(7*K), stroke_fill='#22382B'); y += s*1.2*K
def sub(im, t):
    d = ImageDraw.Draw(im, 'RGBA'); f = F(34, 700); L = wrap(d, t, f, 600*K)
    if len(L) > 1: L = wrap(d, t, f, d.textlength(t, font=f)*.58)   # baris seimbang
    h = (len(L)*44+24)*K; w = max(d.textlength(l, font=f) for l in L)+48*K; y = 990*K-h
    d.rounded_rectangle((W/2-w/2, y, W/2+w/2, y+h), 18*K, fill=(31, 42, 36, 205))
    for i, l in enumerate(L): d.text((W/2, y+(12+i*44)*K), l, font=f, fill='#FBF8F3', anchor='mt')
def enc(p, wav=None):
    a = ['-i', wav, '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-af', 'apad', '-shortest'] if wav else []
    return subprocess.Popen([FF, '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{Hh}', '-r', str(FPS), '-i', '-']+a+['-c:v', 'libx264', '-preset', 'slow', '-crf', str(CRF), '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-vf', 'scale=out_color_matrix=bt709', '-movflags', '+faststart', p], stdin=subprocess.PIPE)
os.makedirs(O, exist_ok=True); full = None if HANYA else enc(f'{O}/ikatan-40dtk-hd.mp4', WAV); t0 = 0
for n in range(1, 12):
    if HANYA and n not in HANYA: t0 += DUR[n-1]; continue
    fr = sorted(f for f in glob.glob(f'{A}/{n:02d}_*.png') if not f.endswith('_tmp.png')); N = round(DUR[n-1]*FPS); assert len(fr) == N, f'adegan {n}: ada {len(fr)} frame, perlu {N}'; c = enc(f'{O}/adegan-{n:02d}.mp4')
    for i, p in enumerate(fr):
        im = Image.open(p).convert('RGB'); im = im if im.size == (W, Hh) else im.resize((W, Hh), Image.LANCZOS)
        if i/FPS >= .12: ost(im, OST[n-1], min((i/FPS-.08)/.25, 1))
        c.stdin.write(im.tobytes()); t = t0+i/FPS
        for a, b, x in SUB:
            if a <= t < b: sub(im, x)
        if full: full.stdin.write(im.tobytes())
    c.stdin.close(); assert c.wait() == 0; t0 += DUR[n-1]; print('adegan', n, 'ok', flush=True)
if full: full.stdin.close(); assert full.wait() == 0; print('video penuh ok', t0)
