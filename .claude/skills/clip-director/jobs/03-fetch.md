# Job 3: Source Fetcher

```
python3 clipping/clip.py fetch <slug> <src> <url-or-local-path>
```

- `<src>` is a short id you'll reuse: `ep42`, `stream-1211`.
- It downloads up to 1080p mp4 plus YouTube's subtitles as json3 (these carry per-word timing, so
  whisper is optional) and the info JSON. A local path is copied, along with any `.vtt/.srt/.json3`
  next to it with the same name.
- Check the result: `ffprobe` duration matches the source, and there is an audio track.

If the download is blocked (cloud container, or a members-only VOD), stop and tell the user what
you need: the file itself, or to run this step on their PC. Don't try to work around paywalls or
DRM.
