import React from "react";
import {
  AbsoluteFill,
  CalculateMetadataFunction,
  Composition,
  Img,
  OffthreadVideo,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

// House style from clipping/clipper/render.py (STYLE), so Remotion and ffmpeg renders match.
const W = 1080;
const H = 1920;
const FPS = 30;
const FG_ASPECT = 1.47;
const FG_TOP = 384;
const FG_H = Math.round(W / FG_ASPECT);
const TITLE_Y = 221;
const CAPTION_Y = 1330;
const YELLOW = "#FFE100";
const PROFANITY = new Set(["fuck", "fucking", "fucked", "shit", "bitch", "cunt", "dick", "pussy", "asshole"]);

export type Word = { w: string; s: number; e: number };

export type ClipProps = {
  title: string;
  words: Word[];
  durationSec: number;
  // Real clip footage (already trimmed to the clip). Leave empty to show the stand-in.
  videoSrc?: string;
  // Share of the source height trimmed from the bottom (burned-in corner logos).
  cropBottom: number;
  watermark: boolean;
};

const fontFace = `@font-face{font-family:"InterBlack";src:url(${staticFile("Inter-Black.otf")}) format("opentype");}`;

const outline = (px: number) =>
  [...Array(16)]
    .map((_, i) => {
      const a = (i / 16) * Math.PI * 2;
      return `${(Math.cos(a) * px).toFixed(1)}px ${(Math.sin(a) * px).toFixed(1)}px 0 #000`;
    })
    .join(",");

const censor = (w: string) => {
  const core = w.toLowerCase().replace(/[^a-z]/g, "");
  return PROFANITY.has(core) ? w[0] + "*".repeat(Math.max(core.length - 1, 3)) : w;
};

// Same grouping as render.py: up to 3 words, break before a line passes 18 characters.
const groupWords = (words: Word[]) => {
  const groups: { text: string; s: number; e: number }[] = [];
  let cur: Word[] = [];
  const flush = () => {
    if (!cur.length) return;
    groups.push({ text: cur.map((x) => x.w).join(" "), s: cur[0].s, e: cur[cur.length - 1].e });
    cur = [];
  };
  for (const raw of words) {
    const t = censor(raw.w.replace(/[.,;:!?"]/g, "")).toUpperCase();
    if (!t) continue;
    const w = { ...raw, w: t };
    const len = [...cur.map((x) => x.w), t].join(" ").length;
    if (cur.length && (cur.length >= 3 || len > 18)) flush();
    cur.push(w);
  }
  flush();
  return groups;
};

const Footage: React.FC<{ videoSrc?: string; cropBottom: number; blurred?: boolean }> = ({
  videoSrc,
  cropBottom,
  blurred,
}) => {
  const frame = useCurrentFrame();
  if (videoSrc) {
    // A path like "src/c01.mp4" is a file in public/; full URLs pass through.
    const src = /^(https?:|blob:|data:|\/)/.test(videoSrc) ? videoSrc : staticFile(videoSrc);
    const style: React.CSSProperties = blurred
      ? { width: "100%", height: "100%", objectFit: "cover", filter: "blur(28px) brightness(1.04) saturate(0.7)", transform: "scale(1.1)" }
      : { width: "100%", height: `${100 / (1 - cropBottom)}%`, objectFit: "cover", objectPosition: "top" };
    return <OffthreadVideo src={src} style={style} muted={blurred} />;
  }
  // Stand-in: a podcast set that cuts between a two-shot and a guest close-up every ~3 s.
  const shot = Math.floor(frame / (FPS * 3)) % 3;
  const zoom = shot === 1 ? 1.9 : 1;
  const origin = shot === 1 ? "72% 55%" : "50% 55%";
  return (
    <AbsoluteFill
      style={{
        background: "linear-gradient(180deg,#5a3d26 0%,#6b4a2e 55%,#3e2a1a 100%)",
        filter: blurred ? "blur(28px) saturate(0.7)" : undefined,
        overflow: "hidden",
      }}
    >
      <AbsoluteFill style={{ transform: `scale(${zoom})`, transformOrigin: origin }}>
        {[0.28, 0.72].map((x, i) => (
          <div key={i} style={{ position: "absolute", left: `${x * 100}%`, top: "30%", transform: "translateX(-50%)" }}>
            <div style={{ width: 150, height: 150, borderRadius: 75, background: i ? "#2a2a2a" : "#1f1f1f", margin: "0 auto" }} />
            <div style={{ width: 300, height: 260, borderRadius: "120px 120px 20px 20px", background: i ? "#2a2a2a" : "#1f1f1f", marginTop: 10 }} />
            <div style={{ fontFamily: "InterBlack", color: "#fff", fontSize: 44, textAlign: "center", marginTop: -170 }}>
              {i ? "SEAN" : "ZACH"}
            </div>
          </div>
        ))}
      </AbsoluteFill>
      {!blurred && (
        <div style={{ position: "absolute", top: 24, width: "100%", textAlign: "center", fontFamily: "InterBlack", fontSize: 34, color: YELLOW }}>
          STAND-IN FOOTAGE
        </div>
      )}
    </AbsoluteFill>
  );
};

export const ClipVideo: React.FC<ClipProps> = ({ title, words, videoSrc, cropBottom, watermark }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const groups = groupWords(words);
  const g = groups.find((x, i) => t >= x.s && t < (groups[i + 1]?.s ?? x.e + 0.5));
  const pop = g ? spring({ frame: frame - Math.round(g.s * fps), fps, config: { damping: 12, stiffness: 220, mass: 0.6 } }) : 0;
  const titleIn = spring({ frame, fps, config: { damping: 14 } });
  const titleSize = title.length > 17 ? Math.max(96 * (17 / title.length), 58) : 96;

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <style>{fontFace}</style>
      <AbsoluteFill>
        <Footage videoSrc={videoSrc} cropBottom={cropBottom} blurred />
      </AbsoluteFill>
      <div style={{ position: "absolute", left: 0, top: FG_TOP, width: W, height: FG_H, overflow: "hidden" }}>
        <Footage videoSrc={videoSrc} cropBottom={cropBottom} />
        {watermark && (
          <Img
            src={staticFile("watermark.png")}
            style={{ position: "absolute", left: 0, top: -FG_TOP, width: W, height: H }}
          />
        )}
      </div>
      <div
        style={{
          position: "absolute",
          top: TITLE_Y,
          width: "100%",
          textAlign: "center",
          transform: `translateY(-50%) scale(${interpolate(titleIn, [0, 1], [0.8, 1])})`,
          opacity: titleIn,
          fontFamily: "InterBlack",
          fontSize: titleSize,
          color: YELLOW,
          textShadow: outline(6),
          padding: "0 90px",
        }}
      >
        {title}
      </div>
      {g && (
        <div
          style={{
            position: "absolute",
            top: CAPTION_Y,
            width: "100%",
            textAlign: "center",
            transform: `translateY(-50%) scale(${interpolate(pop, [0, 1], [0.7, 1])})`,
            fontFamily: "InterBlack",
            fontSize: 88,
            color: "#fff",
            textShadow: outline(7),
            padding: "0 80px",
            whiteSpace: "nowrap",
          }}
        >
          {g.text}
        </div>
      )}
    </AbsoluteFill>
  );
};

// c10 "The hair curse" from campaigns/dc-omalley; timings are even-spread until the real json3 words exist.
const C10_TEXT =
  "Cuz you were for a while the cornrows, like when you had the Ecuador one. That's the first fight I lost was when I did the the Ecuador flag hair color. Did you really lose? That's what they say, but that was uh yeah. I was like, all right, that's probably my karma. Shouldn't have done that.";
const evenWords = (text: string, dur: number): Word[] => {
  const toks = text.split(/\s+/);
  const step = (dur - 0.6) / toks.length;
  return toks.map((w, i) => ({ w, s: 0.3 + i * step, e: 0.3 + (i + 1) * step }));
};

const defaults: ClipProps = {
  title: "The hair curse",
  durationSec: 22.5,
  words: evenWords(C10_TEXT, 22.5),
  videoSrc: "",
  cropBottom: 0.14,
  watermark: true,
};

const calculateMetadata: CalculateMetadataFunction<ClipProps> = ({ props }) => ({
  durationInFrames: Math.round(props.durationSec * FPS),
});

export const MyComposition = () => (
  <Composition
    id="Clip"
    component={ClipVideo}
    durationInFrames={Math.round(defaults.durationSec * FPS)}
    fps={FPS}
    width={W}
    height={H}
    defaultProps={defaults}
    calculateMetadata={calculateMetadata}
  />
);
