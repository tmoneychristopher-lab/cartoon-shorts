"""Narrator + two character voices with Kokoro (local, free). Writes voice.wav (stereo 48 kHz) and lines.json."""
import soundfile as sf, numpy as np, json
from kokoro_onnx import Kokoro
k = Kokoro('/home/claude/tts/kokoro.onnx', '/home/claude/tts/voices.bin')
L = [
 ("N", "In August nineteen forty-five, one man was caught in an atomic bomb blast. Three days later, he was caught in another one."),
 ("N", "His name was Tsutomu Yamaguchi, a ship engineer for Mitsubishi. He had spent three months in Hiroshima designing an oil tanker, and August sixth was supposed to be his last day."),
 ("N", "At eight fifteen that morning, a blinding flash lit up the sky. He was about three kilometers away. The blast threw him off his feet and burned his face and arms."),
 ("N", "He spent the night in a shelter, then caught a train home to Nagasaki."),
 ("N", "On August ninth, still wrapped in bandages, he went to work and told his boss what he had seen."),
 ("B", "One bomb? A whole city? That's impossible."),
 ("N", "Right then, the room went white again."),
 ("Y", "I thought the mushroom cloud had followed me from Hiroshima."),
 ("N", "Somehow, he survived a second time. So did his wife and baby son."),
 ("N", "Tsutomu Yamaguchi lived to ninety-three, and spent his last years speaking out against nuclear weapons."),
]
V = {"N": ("am_michael", 1.22, 'en-us'), "B": ("bm_george", 1.12, 'en-gb'), "Y": ("am_adam", 1.05, 'en-us')}
out = []; meta = []; t = 0.0
for i, (sp, s) in enumerate(L):
    a, sr = k.create(s, voice=V[sp][0], speed=V[sp][1], lang=V[sp][2])
    idx = np.where(np.abs(a) > 0.01)[0]; a = a[max(0, idx[0] - 400):idx[-1] + 900]
    gap = 0.03 if i == 0 else 0.18
    out.append(np.zeros(int(gap * sr))); t += gap
    meta.append(dict(i=i, sp=sp, text=s, start=round(t, 3), end=round(t + len(a) / sr, 3)))
    out.append(a); t += len(a) / sr
out.append(np.zeros(int(0.25 * sr)))
sf.write('voice_mono.wav', np.concatenate(out), sr); json.dump(meta, open('lines.json', 'w'), indent=1)
for m in meta: print(m['sp'], m['start'], m['end'])
print('total', round(t + 0.25, 2), 'words', sum(len(s.split()) for _, s in L))
