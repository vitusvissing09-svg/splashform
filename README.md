# Splashform

Basketball training in the browser: counts shots, makes and misses, scores shooting form, counts dribbles and measures jumps.
Everything runs on the device. No video is uploaded.

## Run or host it

It is a plain folder with no build step. Any static host works, but the camera needs HTTPS (or localhost).

```bash
python3 -m http.server 8000
```

Hosted on its own, each player's data stays in their browser. There are no accounts.

## Files

- `js/engine.js` – the tracking: shots, form metrics, ball at the rim, dribbles, jumps. No DOM, so it can be tested in Node.
- `js/live.js` – camera, video files, overlay and the training screen.
- `js/app.js` – home, drills, progress and results.
- `js/content.js` – modes, drills and levels. Edit this to add a drill.
- `js/figure.js` – the animated player.
- `js/store.js` – saving.
- `js/beat.js` – drums, hits and the voice lines (edit `LINES` to change what it says).
- `js/native.js` – install card, offline worker, and hooks for a separate Android build.
- `sw.js`, `manifest.webmanifest`, `icons/` – what makes it installable. Raise `V` in `sw.js` with every release.
- `js/fx.js`, `js/poster.js` – on-screen effects and the shot poster.
- `vendor/` – Google MediaPipe Tasks Vision 1.4.0 and the Pose Landmarker Lite model (Apache 2.0, see `vendor/LICENSE`), and the Archivo font (OFL, see `vendor/LICENSE-archivo`).

The target ranges for form are in `FORM` in `js/engine.js`. They are general coaching guides, not measured norms. How strict the count is sits in `RULES` in the same file.
