#!/usr/bin/env bash
# Puts a track under a video: cut to length, evened to -16 LUFS, faded out. The picture is copied untouched.
# Run: ./add-music.sh <video.mp4> <track.mp3> <out.mp4>
set -euo pipefail
d=$(ffprobe -v error -select_streams v -show_entries stream=duration -of csv=p=0 "$1")
fade=$(awk "BEGIN{print $d-1.4}")
ffmpeg -v error -y -i "$1" -i "$2" -filter_complex "[1:a]atrim=0:$d,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000,afade=t=in:d=0.05,afade=t=out:st=$fade:d=1.4,apad=whole_dur=$d[a]" \
  -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k -t "$d" -movflags +faststart "$3"
