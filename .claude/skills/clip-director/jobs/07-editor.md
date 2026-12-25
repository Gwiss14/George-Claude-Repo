# Job 7: Editor

```
python3 clipping/clip.py render <slug> <src> --workers 4
python3 clipping/clip.py render <slug> <src> --only c03,c07     # redo some
```

Each clip becomes `renders/<id>/<id>.mp4`: 1080×1920, 30 fps, H.264, AAC, loudness -14 LUFS.

## The house look (default `reframe: "stack"`, matches `docs/reference.png`)

- Background: the same footage scaled to fill 9:16, blurred and slightly washed out.
- Middle band: the source across the full width, cropped a little at the sides (aspect 1.47),
  top edge 384 px down.
- Title: yellow (#FFE100), heavy font, black outline, centred at y=221, on screen the whole clip.
- Captions: white UPPER CASE, heavy font, thick black outline, 3 words at a time, centred at
  y=1330 below the band, no punctuation, profanity masked (F***).

Change it per campaign in `campaign.json` → `style` (keys match `STYLE` in
`clipping/clipper/render.py`), e.g. `{"reframe": "stack", "highlight": "&H0000E5FF&"}` to colour
the spoken word yellow, or `"words_per_line": 2` for faster captions. Per clip: `crop_x` to
follow an off-centre speaker, `"captions": false` to turn captions off.

Other modes: `"center"` is a full-bleed 9:16 crop (for footage that is already centred on one
person); `"blur"` is the whole 16:9 frame letterboxed over a blur.

Rendering takes roughly 5-10 s of CPU per second of clip. A 15-clip batch with 4 workers
takes a few minutes. If a clip fails, the error is printed and `renders/<id>/cmd.txt` has the
exact ffmpeg command to rerun.

Fonts: the default is Inter Black. If it's missing on the machine, install Inter, pass
`--fontsdir <folder>`, or set `style.font` / `style.title_font` to a font that's installed.
