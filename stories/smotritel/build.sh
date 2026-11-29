#!/usr/bin/env bash
# build.sh <ep> <lang> — one finished episode: meta -> sound mix -> frames + audio -> out/smotritel_<ep>_<lang>.mp4
# Needs voice/<ep>_<lang>.mp3 (the ElevenLabs narration).
set -e
cd "$(dirname "$0")/../../engine"
S=../stories/smotritel; E=$1; L=$2
node flat/render.mjs series.html --q="story=smotritel&ep=$E&lang=$L" --meta=$S/out/meta_${E}_${L}.json >/dev/null
python3 flat/mix.py $S $E $L
node flat/render.mjs series.html --q="story=smotritel&ep=$E&lang=$L" --audio=$S/audio/mix_${E}_${L}.wav --out=$S/out/smotritel_${E}_${L}.mp4
