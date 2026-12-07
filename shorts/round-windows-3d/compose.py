"""Upscale the 3D frames to 1080x1920, draw word-by-word captions, add voice + music.
python3 compose.py <frames_root> <out.mp4>"""
import sys, os, glob, subprocess
import numpy as np, cairo
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../round-windows'))
os.chdir(os.path.join(HERE, '../round-windows'))
import video                      # caption drawing + timings shared with the 2D version
os.chdir(HERE)

FPS_IN, FPS_OUT = 15, 30
root, out = sys.argv[1], sys.argv[2]
frames = {}
for p in glob.glob(os.path.join(root, '*', 'f_*.png')):
    frames[int(os.path.basename(p)[2:6])] = p
n = max(frames) + 1
print('frames', len(frames), 'of', n)

W, H = 1080, 1920
tmp = '/tmp/compose_video.mp4'
ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgra', '-s', f'{W}x{H}',
                       '-r', str(FPS_OUT), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18',
                       '-pix_fmt', 'yuv420p', tmp], stdin=subprocess.PIPE)
last = None
for k in range(int(round(video.END * FPS_OUT))):
    tg = k / FPS_OUT
    f = min(n - 1, int(tg * FPS_IN))
    while f not in frames and f > 0: f -= 1
    if f != (last[0] if last else None):
        im = Image.open(frames[f]).convert('RGB').resize((W, H), Image.LANCZOS)
        a = np.array(im)
        bgra = np.dstack([a[..., 2], a[..., 1], a[..., 0], np.full(a.shape[:2], 255, np.uint8)]).copy()
        last = (f, bgra)
    buf = last[1].copy()
    surf = cairo.ImageSurface.create_for_data(buf, cairo.FORMAT_ARGB32, W, H)
    c = cairo.Context(surf)
    if tg > video.END - 0.6:                     # fade out at the end
        c.set_source_rgba(0, 0, 0, min(1, (tg - (video.END - 0.6)) / 0.6)); c.paint()
    video.caption(c, tg)
    surf.flush()
    ff.stdin.write(bytes(buf))
ff.stdin.close(); ff.wait()

voice = os.path.join(HERE, 'voice.wav'); bed = os.path.join(HERE, 'bed.wav')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-i', voice, '-i', bed, '-filter_complex',
                '[1]aresample=44100,volume=1.6[v];[2]volume=0.35[b];[v][b]amix=inputs=2:normalize=0,alimiter=limit=0.95[a]',
                '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest',
                '-movflags', '+faststart', out], check=True)
print('wrote', out)
