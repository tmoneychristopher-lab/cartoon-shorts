# cartoon-shorts

Vertical (1080x1920) cartoon science-story shorts. Every frame is drawn in code with pycairo, so no image generators are used.

## Shorts

| Folder | Title | Length |
|--------|-------|--------|
| `shorts/round-windows-3d` | Why Airplane Windows Are Round (3D, Blender) | 66 s |
| `shorts/round-windows` | Why Airplane Windows Are Round (first 2D draft) | 66 s |

## How a short is built

1. `script.md` holds the script, the facts and the sources.
2. The voices come from [Kokoro](https://github.com/thewh1teagle/kokoro-onnx), a free text-to-speech engine that runs locally. The narrator is `am_michael`, and each character has its own voice. The result is `voice.wav`, with line timings in `lines.json`. Whisper word timings in `words.json` drive the word-by-word captions.
3. `video.py` draws every scene and sets the camera shots and sound effects. It uses `engine.py` (camera, render, sound) and `ps.py` (character kit).

```bash
pip install --break-system-packages pycairo numpy pillow
cd shorts/round-windows
python3 video.py stills 5 20 40          # preview frames into /tmp/st/
python3 video.py audio                   # music bed + SFX -> bed.wav
python3 video.py render 0 66.3 video.mp4 # silent video
ffmpeg -i video.mp4 -i voice.wav -i bed.wav \
  -filter_complex "[2]volume=0.35[b];[1][b]amix=inputs=2:normalize=0,alimiter[a]" \
  -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k -shortest final.mp4
```

You need ffmpeg and the Caveat font in `~/.fonts`.

## 3D version (Blender)

`shorts/round-windows-3d` rebuilds the same story in 3D with Blender's Python module (`pip install bpy`) and the Cycles renderer.

- `lib3d.py` is the toolkit: stickman characters (round white heads, egg bodies, stick legs, talking mouths, blinking), airliners with square or oval windows, cartoon outlines, sky gradients, clouds, and camera shots with hard cuts.
- `scenes3d.py` holds the eight scenes. `render_all.sh` renders them all at 480x854 and 15 fps, which takes about 1.5 hours on 2 CPU cores.
- `diag2d.py` renders the blueprint animation that appears on the desk in the diagram scene.
- `compose.py` upscales the frames to 1080x1920 at 30 fps, draws the word-by-word captions, and mixes in the voice and music.

```bash
cd shorts/round-windows-3d
python3 diag2d.py                       # blueprint texture frames -> /tmp/diag
python3 scenes3d.py still tank 34       # preview one frame -> /tmp/s3d/
./render_all.sh                         # all frames -> /tmp/frames3d/<scene>/
python3 compose.py /tmp/frames3d final.mp4
```
