#!/usr/bin/env python3
"""Builds jane-and-finch.html from live.html.

live.html is the published page exactly as it was at version 1796937490-305a, which already
holds the battle pass, curse, cloud save and modes, plus exploding cars and speed-ups from
another session. Every anchor must match exactly once.

    python3 patch.py
"""
import pathlib
import re

here = pathlib.Path(__file__).parent
s = (here / "live.html").read_text()


def rep(old, new):
    global s
    n = s.count(old)
    assert n == 1, f"{n} matches for: {old[:70]}"
    s = s.replace(old, new)


# Slower battle pass: a round pays 1/slow of its XP to the pass. Tier costs stay the
# same, so nobody loses a tier. Missions and the daily win still pay in full.
rep('BLOCK PARTY",mission:100,tiers:[', 'BLOCK PARTY",mission:100,slow:4,tiers:[')
rep("done=[];let add=xg;", "done=[];let add=Math.round(xg/RR_PASS.slow);")

# Zombie models: one seamless skin per type instead of seven loose parts shared by all.
depth = re.search(r'class (\w+) extends \w+\{static get type\(\)\{return"MeshDepthMaterial"\}', s).group(1)
a, b = s.index('const h0=[["torso"'), s.index("const RRfree=o=>")
s = s[:a] + (here / "zombies.js").read_text().replace("RRDEPTH", depth) + s[b:]

# Search description for the page (required by the artifact server on every edit).
rep('<meta name="theme-color" content="#2b2a5e">',
    '<meta name="claude:search" content="A 3D zombie survival arcade game played in the browser. You steer Juno around a street '
    'while she shoots on her own, pick upgrades as you level, and try to last the night. Top-down survivors-style roguelite '
    'with a battle pass, missions, maps, modes and outfits, in a bold comic-book look.">\n'
    '<meta name="theme-color" content="#2b2a5e">')

(here / "jane-and-finch.html").write_text(s)
print("wrote jane-and-finch.html", len(s.encode()), "bytes")
