"""Finish: soft glow + grade, 1-2 word captions (short words ride with the next), narration + bed + SFX at -14 LUFS."""
import sys, json, glob, subprocess, numpy as np, cairo
from PIL import Image, ImageFilter, ImageEnhance, ImageChops
sys.path.insert(0, '../round-windows'); import engine as E
FPS, DUR, W, H = 30, 5.0, 1080, 1920
words = [w for w in json.load(open('../paperclip/data/words.json')) if w['s'] < DUR]
SHORT = {'a', 'the', 'so', 'to', 'on', 'in', 'and', 'for', 'of', 'an'}
caps, buf_ = [], []
for w in words:                                     # group into 1-2 word captions
    t = w['w'].strip('.,!?"'); buf_.append((t, w['s'], w['e']))
    if t.lower() in SHORT and len(buf_) < 2: continue
    caps.append([' '.join(x[0] for x in buf_), buf_[0][1], buf_[-1][2]]); buf_ = []
if buf_: caps.append([' '.join(x[0] for x in buf_), buf_[0][1], buf_[-1][2]])
for k, cp in enumerate(caps): cp[2] = caps[k + 1][1] if k + 1 < len(caps) else min(DUR, cp[2] + 0.4)
def caption(bgra, t):
    s = cairo.ImageSurface.create_for_data(bgra, cairo.FORMAT_ARGB32, W, H); c = cairo.Context(s)
    for txt, a, b in caps:
        if a <= t < b:
            k = min(1, (t - a) / 0.08); sc = 0.85 + 0.15 * k
            c.select_font_face('Liberation Sans', cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD); c.set_font_size(84)
            e = c.text_extents(txt); c.translate(W / 2, 1390); c.scale(sc, sc)
            c.move_to(-e.x_advance / 2, 0); c.text_path(txt)
            c.set_source_rgb(0.06, 0.05, 0.08); c.set_line_width(16); c.set_line_join(cairo.LINE_JOIN_ROUND); c.stroke_preserve()
            c.set_source_rgb(1, 1, 1); c.fill(); break
    s.flush(); return bgra
ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgra', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                       '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '/tmp/pc3_video.mp4'], stdin=subprocess.PIPE)
for f in range(int(DUR * FPS)):
    im = Image.open(f'frames/f_{f:04d}.png').convert('RGB')
    im = ImageEnhance.Color(im).enhance(1.12); im = ImageEnhance.Contrast(im).enhance(1.05)
    hi = im.point(lambda v: max(0, v - 150) * 2.4).filter(ImageFilter.GaussianBlur(18))       # highlight pass
    im = ImageChops.screen(im, Image.blend(Image.new('RGB', im.size), hi, 0.4))                 # soft glow at ~0.4
    a = np.asarray(im); bgra = np.dstack([a[..., 2], a[..., 1], a[..., 0], np.full(a.shape[:2], 255, np.uint8)]).copy()
    ff.stdin.write(bytes(caption(bgra, f / FPS)))
ff.stdin.close(); ff.wait()
# sound: playful bed ~20 dB under the voice, SFX on the actions
mix = E.music_bed(DUR, mood='warm', seed=7, bpm=110) * 0.5
for tm, kind, g in ((1.12, 'pop', 1.6), (1.12, 'ding', 0.8), (1.75, 'whoosh', 0.9), (3.6, 'pop', 1.6), (3.62, 'ding', 1.0), (3.95, 'whoosh', 0.7)):
    s = {'pop': E.sfx_pop, 'ding': E.sfx_ding, 'whoosh': E.sfx_whoosh}[kind](); i = int(tm * E.SR); n = min(len(s), len(mix) - i); mix[i:i + n] += g * s[:n]
E.write_wav('/tmp/pc3_bed.wav', mix)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '../paperclip/audio/voice.wav', '-i', '/tmp/pc3_bed.wav', '-i', '/tmp/pc3_video.mp4', '-filter_complex',
  f'[0]atrim=0:{DUR},afade=t=out:st={DUR-0.35}:d=0.35,aresample=48000,pan=stereo|c0=c0|c1=c0,asplit=2[v][vk];'
  f'[1]aresample=48000,pan=stereo|c0=c0|c1=c0,volume=0.32[b];'
  '[b][vk]sidechaincompress=threshold=0.05:ratio=6:attack=20:release=300[bd];'
  '[v][bd]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=7[a]',
  '-map', '2:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-shortest', '-movflags', '+faststart',
  '/home/claude/Paperclip - three.js test.mp4'], check=True)
print('done', caps)
