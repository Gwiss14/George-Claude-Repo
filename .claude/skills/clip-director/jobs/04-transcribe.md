# Job 4: Transcriber

```
python3 clipping/clip.py transcribe <slug> <src>                   # subtitles if present, else whisper
python3 clipping/clip.py transcribe <slug> <src> --engine whisper  # force whisper (better punctuation)
```

Writes `transcript.json` (word timings, used for captions and edge snapping) and
`chunks/NN.md`: the transcript in ~8-minute files with one timestamped sentence per line,
overlapping by a minute. The Moment Miner reads the chunks, not the JSON.

Check: word count is plausible for the length (people speak ~140-170 words a minute), and a
quick look at chunk 01 reads like the video. Auto-captions without punctuation still work; the
segments just split on pauses.

Whisper: `pip install faster-whisper`, model `small` by default (`--model medium` for noisy audio
or accents). It downloads the model once.
