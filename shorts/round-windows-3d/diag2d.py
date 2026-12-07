"""Render the blueprint diagram (from the 2D short) as an image sequence for the 3D desk scene."""
import sys, os
sys.path.insert(0, '../round-windows'); os.chdir('../round-windows')
import video, ps, engine as E
from PIL import Image
video.caption = lambda c, tg: None
ps.soft_vignette = lambda c, s=0: None
FPS = 15; f0, f1 = round(46.55 * FPS), round(59.3 * FPS)
os.makedirs('/tmp/diag', exist_ok=True)
for i, f in enumerate(range(f0, f1 + 1)):
    tg = f / FPS
    s = E.frame(video.scenes, tg, 999)
    p = '/tmp/diag/tmp.png'; s.write_to_png(p)
    Image.open(p).convert('RGB').resize((720, 1280), Image.LANCZOS).save(f'/tmp/diag/d_{i + 1:04d}.png')
print('done', f1 - f0 + 1)
