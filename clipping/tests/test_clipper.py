import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from clipper import ledger as L  # noqa: E402
from clipper import render as R  # noqa: E402
from clipper import slate as S  # noqa: E402
from clipper import transcript as T  # noqa: E402
from clipper.cli import schedule  # noqa: E402


def words_every(n, gap=0.5, start=0.0):
    return [{"w": f"w{i}", "s": start + i * gap, "e": start + i * gap + 0.4} for i in range(n)]


def test_json3_word_offsets():
    data = {"events": [{"tStartMs": 1000, "dDurationMs": 2000,
                        "segs": [{"utf8": "hello"}, {"utf8": " world", "tOffsetMs": 600}]}]}
    w = T.parse_json3(data)
    assert [x["w"] for x in w] == ["hello", "world"]
    assert w[0]["s"] == 1.0 and w[1]["s"] == 1.6
    assert w[0]["e"] == 1.6


def test_vtt_inline_stamps_skip_rolling_repeat():
    vtt = """WEBVTT

00:00:01.000 --> 00:00:03.000
previous line
this<00:00:01.500><c> is</c><00:00:02.000><c> new</c>
"""
    w = T.parse_vtt(vtt)
    assert [x["w"] for x in w] == ["this", "is", "new"]
    assert w[1]["s"] == 1.5


def test_vtt_plain_cues_spread_evenly():
    vtt = "WEBVTT\n\n00:00:00.000 --> 00:00:02.000\none two three four\n"
    w = T.parse_vtt(vtt)
    assert [x["s"] for x in w] == [0.0, 0.5, 1.0, 1.5]


def test_snap_moves_edges_to_word_boundaries():
    words = words_every(10)  # w3: 1.5-1.9, w6: 3.0-3.4
    c = S.snap({"id": "a", "start": 1.7, "end": 3.2}, words, lead_in=0.1, tail=0.2, duration=100)
    assert c["start"] == 1.4  # start of w3 minus lead-in
    assert c["end"] == 3.6  # end of w6 plus tail


def test_slate_enforces_count_length_and_overlap():
    tr = {"duration": 600, "words": words_every(1000, gap=0.6)}
    camp = {"rules": {"min_seconds": 15, "max_seconds": 60}, "target": {"min_clips": 3, "max_clips": 4}}
    base = {"hook": "h", "caption": "c"}
    clips = [dict(base, id="a", start=10, end=40), dict(base, id="b", start=12, end=42),
             dict(base, id="c", start=100, end=105)]
    _, errors, _ = S.check({"clips": clips}, tr, camp)
    text = " ".join(errors)
    assert "under the 15s minimum" in text
    assert "a and b overlap" in text
    clips = [dict(base, id=str(i), start=i * 50, end=i * 50 + 30) for i in range(3)]
    _, errors, _ = S.check({"clips": clips}, tr, camp)
    assert errors == []
    clips = [dict(base, id=str(i), start=i * 50, end=i * 50 + 30) for i in range(5)]
    _, errors, _ = S.check({"clips": clips}, tr, camp)
    assert any("at most 4" in e for e in errors)


def test_censor():
    assert R.censor("fuck") == "f***"
    assert R.censor("Fucking,") == "F***,"
    assert R.censor("shit") == "s***"
    assert R.censor("class") == "class"


def test_ass_has_title_and_caps_captions():
    words = [{"w": "honestly", "s": 10.0, "e": 10.4}, {"w": "yo", "s": 10.4, "e": 10.6},
             {"w": "fuck", "s": 10.6, "e": 10.9}, {"w": "the.", "s": 10.9, "e": 11.1}]
    ass = R.ass_for_clip({"start": 9.8, "end": 20.0, "hook": "TJR to the clippers"}, words)
    assert "Title,,0,0,0,,{\\an5\\pos(540,221)\\fscx89\\fscy89}TJR to the clippers" in ass
    assert "HONESTLY YO F***" in ass
    assert "THE" in ass and "THE." not in ass
    assert "0:00:00.00,0:00:10.20,Title" in ass  # title spans the whole clip


def test_stack_filter_crops_to_band():
    vf = R.video_filter(1920, 1080, {"reframe": "stack"})
    assert "crop=1586:1078" in vf or "crop=1586:1080" in vf
    assert "overlay=0:384" in vf and vf.endswith("ass=subs.ass")


def test_stack_filter_crop_bottom_drops_lower_strip():
    vf = R.video_filter(1920, 1080, {"reframe": "stack"}, {"crop_bottom": 0.14})
    # 14% of 1080 dropped -> 928 px tall band taken from the top, centred horizontally
    assert "crop=1364:928:278:0" in vf


def test_earnings_cap_fee_and_minimum():
    camp = {"payout": {"model": "cpm", "cpm": 1.0, "max_per_clip": 100, "min_views": 1000, "fee": 0.10}}
    assert L.earnings(50_000, camp) == 45.0
    assert L.earnings(500_000, camp) == 90.0
    assert L.earnings(900, camp) == 0.0


def test_late_submission():
    assert L.late({"posted_at": "2026-12-13T15:00:00Z", "submitted_at": "2026-12-13T15:31:00Z"})
    assert not L.late({"posted_at": "2026-12-13T15:00:00Z", "submitted_at": "2026-12-13T15:29:00Z"})


def test_schedule_caps_posts_per_account_per_day():
    first = datetime(2026, 12, 13, 15, tzinfo=timezone.utc)
    slots = schedule([f"c{i}" for i in range(10)], [{"platform": "tiktok"}, {"platform": "youtube"}], 4, 120, first)
    assert len(slots) == 20
    tiktok_days = {}
    for s in slots:
        if s["platform"] == "tiktok":
            tiktok_days[s["at"].date()] = tiktok_days.get(s["at"].date(), 0) + 1
    assert max(tiktok_days.values()) == 4 and len(tiktok_days) == 3


def test_clean_words_removes_caption_artefacts():
    raw = [{"w": t, "s": i, "e": i + 0.5} for i, t in enumerate(
        [">>", "he's", "a", "[", "__", "]", "murderer.", "[laughter]", "dude", "[", "__", "]."])]
    out = [w["w"] for w in T.clean_words(raw)]
    assert out == ["he's", "a", "****", "murderer.", "dude", "****."]
