#!/bin/bash
# fon.sh — lay the background tune under a finished Russian short: about 11 dB under the voice, ducked further while the
# voice speaks, cut to the video's length with a fade in/out, loudness -14 LUFS. Video is copied untouched.
#   bash tools/fon.sh <in.mp4> <out.mp4> [music=engine/audio/music/fon.mp3] [level=0.15]
set -e
IN=$1 OUT=$2 MUS=${3:-$(dirname "$0")/../engine/audio/music/fon.mp3} LVL=${4:-0.32}
D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$IN")
FO=$(python3 -c "print(max(0, $D - 1.5))")
ffmpeg -v error -y -i "$IN" -stream_loop -1 -i "$MUS" -filter_complex \
 "[0:a]asplit=2[v][sc];[1:a]atrim=0:$D,asetpts=N/SR/TB,volume=$LVL,afade=t=in:d=0.6,afade=t=out:st=$FO:d=1.5[m];\
[m][sc]sidechaincompress=threshold=0.03:ratio=2:attack=30:release=350[md];\
[v][md]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-14:TP=-2.3:LRA=11,aresample=48000[a]" \
 -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 256k -movflags +faststart "$OUT"
echo "$OUT"
