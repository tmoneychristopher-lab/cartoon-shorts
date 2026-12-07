"""Stereo, ~-14 LUFS mix: voice in the centre, a continuous music bed that never drops out, booms on the flashes."""
import sys, json, subprocess, numpy as np
sys.path.insert(0, '../round-windows'); import engine as E
import comp
SR = 44100; END = comp.END
ev = [(comp.T_ATOM, 'thud', 2.0), (comp.T_ATOM + 0.05, 'whoosh', 1.2), (comp.T_ANOTHER, 'thud', 2.0), (comp.T_FLASH1, 'thud', 2.4),
      (comp.T_BLAST, 'whoosh', 1.6), (comp.T_BLAST + 0.05, 'thud', 1.8), (comp.T_WHITE, 'thud', 2.4), (comp.T_WHITE + 0.05, 'whoosh', 1.4)]
ev += [(s['t0'] - 0.1, 'whoosh', 0.5) for s in comp.SHOTS[1:]]
ev += [(7.05 + 1.0, 'ding', 0.6), (16.7, 'ding', 0.6)]
mix = E.music_bed(END, mood='sad', seed=1945, bpm=72) * 1.0
lib = {'pop': E.sfx_pop, 'ding': E.sfx_ding, 'thud': E.sfx_thud, 'tick': E.sfx_tick, 'whoosh': E.sfx_whoosh}
for tm, kind, g in ev:
    s = lib[kind](); i = int(tm * SR); n = min(len(s), len(mix) - i)
    if n > 0: mix[i:i + n] += g * s[:n]
# low room tone so pauses never fall silent
rng = np.random.default_rng(3); tone = np.convolve(rng.normal(0, 1, len(mix)), np.ones(200) / 200, 'same') * 0.02
mix += tone
E.write_wav('bed.wav', mix)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', 'voice_mono.wav', '-i', 'bed.wav', '-filter_complex',
  '[0]aresample=48000,pan=stereo|c0=c0|c1=c0[v];'
  '[1]aresample=48000,pan=stereo|c0=c0|c1=c0,aecho=0.8:0.6:23:0.25,volume=0.55[b];'
  '[v][b]amix=inputs=2:normalize=0,loudnorm=I=-14:LRA=3:TP=-1.5,aresample=48000[a]',
  '-map', '[a]', '-ac', '2', '-ar', '48000', 'mix.wav'], check=True)
print('mix.wav written')
