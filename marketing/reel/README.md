# Reel de Instagram — Eco de Sal

Vídeo vertical de 40 s (1080×1920, 30 fps) que cuenta la historia con tomas reales del juego y siete jefes.

```bash
node scripts/build.mjs                 # genera game/dist/index.html
node marketing/reel/capture.mjs        # graba los fotogramas con el motor real → out/video.mp4
python3 marketing/reel/audio.py        # banda sonora sintetizada → out/audio.wav
ffmpeg -y -i marketing/reel/out/video.mp4 -i marketing/reel/out/audio.wav -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart marketing/reel/out/eco_de_sal_reel.mp4
```

- `timeline.json`: escaleta con las tomas, los textos (las palabras entre `*` salen en dorado) y los golpes de cámara.
- `reel_page.js`: prepara cada toma con el motor del juego y compone el fotograma vertical.
- `node marketing/reel/capture.mjs --stills 1,7,19` saca fotogramas sueltos en `out/` para revisar.
