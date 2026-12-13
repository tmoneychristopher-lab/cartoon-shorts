# Taowak Studio

Make animated YouTube Shorts in the Taowak Clips style, right in your browser.
Type a story, add your own voice, and the site builds the 3D scenes, captions, sound effects and music, then gives you an MP4.

Nothing is uploaded anywhere. Everything (3D, voice sync, sound mixing, video encoding) runs on your own device.

## What you can do

1. **Story** – pick a world, choose your characters and type your script. The checker tells you if it starts with "If", where "You see" lands, and how long the video will be.
2. **Voice** – upload your recording (m4a, mp3, wav or even a video). Sync the words to your voice:
   - **Auto sync (AI)** listens to your voice with Whisper, right in the browser. It downloads about 40 MB the first time.
   - **Quick sync** is instant and needs no download, but it is less exact.
   - Use the **Timing shift** slider if the captions are a little early or late.
3. **Scenes** – tap **Auto-make scenes**. Every sentence becomes a scene with a place, a camera angle, characters and actions. You can change anything: place, light, camera, crowd, effects, big text, who is in the shot, where they stand, what they do and their face. Tap a scene to preview it, or press Play.
4. **Export** – choose quality, captions, glow, sound effects and optional music, then tap **Make my video**. When it finishes, download the MP4. The YouTube title, description and hashtags are written for you, including the music credit.

### Worlds

| World | Places |
|---|---|
| Ancient Egypt | Granaries by the Nile, market street, river bank, dry Nile, inside the granary (full or empty), palace hall |
| Samurai Japan | Dojo, cherry blossom garden, tournament arena |
| Pirate ship | Deck, deck beside an enemy ship, captain's cabin, dark treasure hold |
| Road and cars | Roadside, driving, town hall meeting |
| Medieval castle | Courtyard, castle gate, by the well, great hall with throne, feast tables, village street |

Each world has its own characters (about 70 in total, plus cats and rats), and you can also borrow characters from other worlds.

## Best browser

Use **Chrome or Edge** (computer or Android). They can build MP4 files.
Safari and Firefox can edit and preview, but may not be able to export.

A 70-second video usually takes 3–15 minutes to render, depending on your device. Keep the tab open while it renders.

## Put it online for free (GitHub Pages)

1. Create a free account at github.com.
2. Click **New repository**. Name it, for example, `taowak-studio`. Make it **Public**, then click **Create repository**.
3. Click **uploading an existing file**. Drag in **everything inside this folder** (not the folder itself): `index.html`, `css`, `js`, `engine`, `vendor`, `fonts`, `assets`, `README.md`. Click **Commit changes**.
4. Open **Settings → Pages**. Under *Branch*, choose `main` and `/ (root)`, then click **Save**.
5. After a minute your site is live at `https://YOUR-NAME.github.io/taowak-studio/`.

Other free hosts work too (Netlify, Cloudflare Pages, Vercel): just upload the folder.

## Run it on your computer

The site must be opened through a web server, not by double-clicking `index.html`.

- With Python: open a terminal in this folder, run `python -m http.server 8000`, then go to http://localhost:8000
- With Node: `npx serve .`

## Tips for great videos

- Start with **"If…"** and put **"You see,"** about a quarter of the way in.
- Give the mocker a line in "quotes"; they will laugh, and the crowd will join in.
- Words like *laughed, fell, cheered, shocked, idea, sword, bowed* make the characters act automatically.
- Record in a quiet room, about a hand's width from the phone. Samsung Voice Recorder on *High* quality works well.
- Use music you are allowed to use. Tanner Helland's music is CC BY 4.0: credit it in the description (the site writes the credit for you).

## Project files

- **Save** downloads your project as a `.json` file. Your voice and music are not inside, so keep those files too.
- **Open** loads a saved project.
- Your current project and audio are also kept in the browser automatically.

## Folder map

```
index.html        the app
css/app.css       look and layout
js/app.js         screens and buttons
js/plan.js        automatic scene planner
js/sync.js        voice-to-words sync (Whisper AI + quick sync)
js/audio.js       voice clean-up, music ducking, sound effects, loudness
js/export.js      dissolves, glow, captions, MP4/WebM encoding
engine/           the 3D engine (three.js), worlds, characters and lights
vendor/           MP4 and WebM file writers
fonts/            Lilita One caption font
```

## Credits

- 3D: three.js (MIT)
- Speech AI: Transformers.js with Whisper (Apache-2.0 / MIT), loaded from jsDelivr and Hugging Face only when you press Auto sync
- File writers: mp4-muxer and webm-muxer by Vanilagy (MIT)
- Font: Lilita One (SIL Open Font License)
