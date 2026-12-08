"""Scratch / free voice: Kokoro, one line per call, joined with short gaps, trimmed on silence only."""
import json, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
k = Kokoro('/home/claude/tts/kokoro.onnx', '/home/claude/tts/voices.bin')
LINES = json.load(open('script.json'))
out, meta, t, sr = [], [], 0.0, 24000
for i, s in enumerate(LINES):
    a, sr = k.create(s, voice='am_michael', speed=1.12, lang='en-us')
    thr = 0.006; idx = np.where(np.abs(a) > thr)[0]
    a = a[max(0, idx[0] - int(0.05 * sr)):idx[-1] + int(0.08 * sr)]          # silence trim with a small guard
    gap = 0.04 if i == 0 else (0.06 if LINES[i - 1].rstrip().endswith(',') else 0.22)
    out.append(np.zeros(int(gap * sr))); t += gap
    meta.append(dict(i=i, text=s, start=round(t, 3), end=round(t + len(a) / sr, 3)))
    out.append(a); t += len(a) / sr
out.append(np.zeros(int(0.5 * sr)))
sf.write('audio/voice.wav', np.concatenate(out), sr); json.dump(meta, open('data/lines.json', 'w'), indent=1)
print('total', round(t + 0.5, 2), 'words', sum(len(s.split()) for s in LINES))
