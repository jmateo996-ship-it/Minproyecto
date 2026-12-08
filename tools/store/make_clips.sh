#!/usr/bin/env bash
# Monta los mini vídeos de 15 s (clips.js + la música del tráiler).
# Uso: tools/store/make_clips.sh   ->  store/video/clip_<barrera|oleadas|ordo>_<es|en>_1080x1920.mp4
set -euo pipefail
cd "$(dirname "$0")/../.."
mkdir -p store/video store/tmp
[ -f store/tmp/trailer_music.wav ] || python3 tools/store/music.py store/tmp/trailer_music.wav
for L in es en; do
  [ -d "store/tmp/clip_ordo_$L" ] || node tools/store/clips.js "$L"
  for C in barrera oleadas ordo; do
    # La música empieza en la parte de acción del tráiler (segundo 7) y se apaga al final
    ffmpeg -y -loglevel error -framerate 30 -i "store/tmp/clip_${C}_$L/%05d.jpg" -ss 7 -i store/tmp/trailer_music.wav \
      -vf "scale=1080:1920:flags=lanczos,format=yuv420p" -af "afade=t=in:d=0.4,afade=t=out:st=13.6:d=1.4" \
      -c:v libx264 -preset slow -crf 18 -profile:v high -r 30 -c:a aac -b:a 192k -shortest -movflags +faststart \
      "store/video/clip_${C}_${L}_1080x1920.mp4"
    echo "ok $C $L"
  done
done
