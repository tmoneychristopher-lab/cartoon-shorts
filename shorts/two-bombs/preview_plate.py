"""Quick check: plate + cut-outs at their projected spots. python3 preview_plate.py <set> [light]"""
import sys, json, os
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import char2d, cast
name = sys.argv[1]; light = sys.argv[2] if len(sys.argv) > 2 else ''
tag = name + ('_' + light if light else '')
meta = json.load(open(f'plates/{name}.json'))
im = Image.open(f'plates/{tag}.png').convert('RGBA')
SPECS = {'YAMA': cast.YAMA, 'YAMA_BAND': cast.YAMA_BAND, 'BOSS': cast.BOSS, 'WIFE': cast.WIFE, 'OLD': cast.OLD}
for k in range(4): SPECS[f'WORKER{k}'] = cast.WORKERS[k]
def paste(an, m):
    p = f'/tmp/pv_{an}.png'; char2d.draw(p, **SPECS[an]); sp = Image.open(p)
    h = m['feet'][1] - m['top'][1]; sc = h / char2d.H
    sp = sp.resize((int(sp.width * sc), int(sp.height * sc)), Image.LANCZOS)
    im.alpha_composite(sp, (int(m['feet'][0] - sp.width / 2), int(m['feet'][1] - sp.height)))
acts = sorted(meta['actors'].items(), key=lambda kv: -kv[1]['depth'])
for an, m in acts:
    if m['behind_fg']: paste(an, m)
if os.path.exists(f'plates/{tag}_fg.png'): im.alpha_composite(Image.open(f'plates/{tag}_fg.png').convert('RGBA'))
for an, m in acts:
    if not m['behind_fg']: paste(an, m)
im.convert('RGB').resize((540, 960)).save(f'/tmp/pv_{tag}.png')
