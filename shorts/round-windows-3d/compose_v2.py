"""Reference-style finish: grade + per-scene dutch tilt, upscale to 1080x1920 @30fps,
reference captions (white bold, thin dark outline + soft shadow, ~70% down), then voice + music.
python3 compose_v2.py <frames_root> <out.mp4>"""
import sys, os, glob, json, subprocess
import numpy as np, cairo
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); os.chdir(HERE)
import grade
from scenes_v2 import SCENES

FPS_IN, FPS_OUT, END = 15, 30, 66.3
W, H = 1080, 1920
root, out = sys.argv[1], sys.argv[2]
frames = {int(os.path.basename(p)[2:6]): p for p in glob.glob(os.path.join(root, '*', 'f_*.png'))}
tilt_at = lambda t: next((v[3] for v in SCENES.values() if v[0] <= t < v[1]), 0.0)

# word-by-word captions
WORDS = json.load(open('words.json')); LINES = json.load(open('lines.json'))
CAPS = []
for i, w in enumerate(WORDS):
    s = w['w']
    if s == ',000': continue
    if s == '3' and i + 1 < len(WORDS) and WORDS[i + 1]['w'] == ',000': s = '3,000'
    if s.lower().startswith('comet'): s = 'Comet' + s[5:]
    CAPS.append([s, w['s'], w['e']])
for i, cp in enumerate(CAPS):
    nxt = CAPS[i + 1][1] if i + 1 < len(CAPS) else cp[2] + 0.5
    cp[2] = min(nxt, cp[2] + 0.45)
def is_char(t): return any(LINES[i]['start'] - 0.05 <= t <= LINES[i]['end'] + 0.1 for i in (3, 8))

def caption(c, t):
    for s, a, b in CAPS:
        if a <= t < b:
            c.select_font_face('Liberation Sans', cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD); c.set_font_size(70)
            e = c.text_extents(s); x = W / 2 - e.x_advance / 2; y = 1360
            c.move_to(x + 3, y + 5); c.text_path(s); c.set_source_rgba(0, 0, 0, 0.45); c.fill()
            c.move_to(x, y); c.text_path(s)
            c.set_source_rgb(0.08, 0.08, 0.1); c.set_line_width(9); c.set_line_join(cairo.LINE_JOIN_ROUND); c.stroke_preserve()
            c.set_source_rgb(*((1, 0.88, 0.3) if is_char(t) else (1, 1, 1))); c.fill(); return

tmp = '/tmp/compose_v2.mp4'
ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgra', '-s', f'{W}x{H}',
                       '-r', str(FPS_OUT), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18',
                       '-pix_fmt', 'yuv420p', tmp], stdin=subprocess.PIPE)
n = max(frames) + 1; last = None
for k in range(int(round(END * FPS_OUT))):
    t = k / FPS_OUT; f = min(n - 1, int(t * FPS_IN))
    while f not in frames and f > 0: f -= 1
    if last is None or last[0] != f:
        im = grade.grade(Image.open(frames[f]), tilt=tilt_at(f / FPS_IN)).resize((W, H), Image.LANCZOS)
        a = np.array(im); last = (f, np.dstack([a[..., 2], a[..., 1], a[..., 0], np.full(a.shape[:2], 255, np.uint8)]).copy())
    buf = last[1].copy()
    s = cairo.ImageSurface.create_for_data(buf, cairo.FORMAT_ARGB32, W, H); c = cairo.Context(s)
    if t > END - 0.6: c.set_source_rgba(0, 0, 0, min(1, (t - (END - 0.6)) / 0.6)); c.paint()
    caption(c, t); s.flush(); ff.stdin.write(bytes(buf))
ff.stdin.close(); ff.wait()
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-i', 'voice.wav', '-i', 'bed.wav', '-filter_complex',
                '[1]aresample=44100,volume=1.6[v];[2]volume=0.35[b];[v][b]amix=inputs=2:normalize=0,alimiter=limit=0.95[a]',
                '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest',
                '-movflags', '+faststart', out], check=True)
print('wrote', out)
