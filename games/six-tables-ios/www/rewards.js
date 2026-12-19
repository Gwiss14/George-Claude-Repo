/* ================= REWARD CATALOG =================
   100 cosmetic items, one per level on the reward road (levels 1-100).
   Every 10th level is legendary. Defaults are free and not on the road.
   Pure data plus helpers; no DOM work here. */
const RW = (() => {
  const stripes = (a, b, w = 4) => `repeating-linear-gradient(45deg, ${a} 0 ${w}px, ${b} ${w}px ${w * 2}px)`;
  const check = (a, b) => `repeating-conic-gradient(${a} 0 25%, ${b} 0 50%) 0 0 / 10px 10px`;
  const lattice = (a, b) => `repeating-linear-gradient(45deg, ${b} 0 1.5px, transparent 1.5px 7px), repeating-linear-gradient(-45deg, ${b} 0 1.5px, transparent 1.5px 7px), ${a}`;
  const dots = (a, b) => `radial-gradient(circle, ${b} 1.4px, transparent 1.8px) 0 0 / 8px 8px, ${a}`;
  const ring = (...c) => `conic-gradient(${c.join(", ")})`;

  const KINDS = {
    felt: { name: "Table felt", plural: "Felts" },
    back: { name: "Card back", plural: "Card backs" },
    chips: { name: "Chip style", plural: "Chips" },
    frame: { name: "Avatar frame", plural: "Frames" },
    title: { name: "Title", plural: "Titles" },
    effect: { name: "Win effect", plural: "Effects" }
  };

  // felt: [highlight, mid, deep]
  const felt = [
    ["emerald", "Emerald", ["#16654b", "#0f4a37", "#08281e"], 0],
    ["pine", "Pine", ["#1c6a4a", "#11503a", "#082b1f"]],
    ["midnight", "Midnight", ["#1f4577", "#13294a", "#08111f"]],
    ["burgundy", "Burgundy", ["#712235", "#4c1522", "#22070e"]],
    ["slate", "Slate", ["#3d4650", "#262c33", "#0f1215"]],
    ["lagoon", "Teal Lagoon", ["#167070", "#0e4f50", "#062829"]],
    ["plum", "Plum", ["#5a2a6e", "#3c1a4b", "#1a0a22"]],
    ["copper", "Copper", ["#7a4524", "#55301a", "#26150b"]],
    ["ocean", "Ocean", ["#1c5d8a", "#123f5f", "#07202f"]],
    ["olive", "Olive", ["#5a6424", "#3e4518", "#1b1e09"]],
    ["rosewood", "Rosewood", ["#7d2f45", "#56202f", "#270d14"]],
    ["obsidian", "Obsidian", ["#343a41", "#1f2327", "#0b0d0f"]],
    ["sapphire", "Sapphire", ["#2643a8", "#182c72", "#0a1435"]],
    ["glacier", "Glacier", ["#3f8fa8", "#296579", "#0f2f3a"]],
    ["gilded", "Gilded Night", ["#4a3d22", "#2a2213", "#0c0905"]],
    ["velvet", "Royal Velvet", ["#8a2347", "#55112d", "#1f0410"], 10],
    ["aurora", "Aurora", ["#22a08a", "#2b4f8f", "#120d2b"], 60]
  ];
  const back = [
    // illustrated art-deco back (assets/cardback.webp); free, and the default for new players
    ["deco", "Gilded Deco", `url("assets/cardback.webp") center / cover no-repeat, #7a1a22`, 0],
    ["burgundy", "Burgundy", stripes("#8a2232", "#6c1a27"), 0],
    ["navy", "Navy", stripes("#24427d", "#182e59")],
    ["forest", "Forest", stripes("#2a6b47", "#1c4a31")],
    ["charcoal", "Charcoal", stripes("#3a3f45", "#25292e")],
    ["crimson", "Crimson Check", check("#9a2230", "#6a1520")],
    ["teal", "Teal Lattice", lattice("#14595c", "rgba(255,255,255,.35)")],
    ["sand", "Sand", stripes("#b89565", "#9a7a4f")],
    ["plumdots", "Plum Dots", dots("#4b2160", "rgba(255,255,255,.55)")],
    ["ice", "Ice", stripes("#9fd0e2", "#7ab3c9")],
    ["sunset", "Sunset", `repeating-linear-gradient(45deg, #e26a4a 0 4px, #c9405e 4px 8px, #e8a44c 8px 12px)`],
    ["racing", "Racing", check("#111316", "#f3efe7")],
    ["blackgold", "Black & Gold", `repeating-linear-gradient(45deg, #111316 0 4px, #b8913f 4px 5px, #111316 5px 8px)`],
    ["emeraldlattice", "Emerald Lattice", lattice("#0f4a37", "rgba(214,180,108,.6)")],
    ["rosegold", "Rose Gold", stripes("#d79c8f", "#b77a6d")],
    ["copperback", "Copper", stripes("#a8642f", "#7f4a22")],
    ["stars", "Midnight Stars", dots("#101a3a", "rgba(243,223,168,.85)")],
    ["neon", "Neon", `repeating-linear-gradient(45deg, #ff3fa4 0 4px, #1fd2e0 4px 8px)`],
    ["carbon", "Carbon", check("#1c1f22", "#2a2e33")],
    ["mint", "Mint", stripes("#6fcfa8", "#4fae89")],
    ["crest", "Royal Crest", `repeating-linear-gradient(-45deg, rgba(243,223,168,.5) 0 1px, transparent 1px 6px), repeating-linear-gradient(45deg, rgba(243,223,168,.5) 0 1px, transparent 1px 6px), radial-gradient(circle, #7a1f3d, #3a0b1b)`, 20],
    ["diamond", "Diamond", `repeating-linear-gradient(-45deg, rgba(255,255,255,.2) 0 3px, transparent 3px 7px), repeating-linear-gradient(45deg, #2f7a93 0 4px, #1f5568 4px 8px)`, 70]
  ];
  // chips: stripe colour, face ring, outer rim, filter, inverse body
  const chips = [
    ["classic", "Classic", {}, 0],
    ["matte", "Matte", { stripe: "rgba(255,255,255,.35)", filter: "saturate(.7) brightness(.95)" }],
    ["pastel", "Pastel", { filter: "saturate(.6) brightness(1.15)" }],
    ["goldrim", "Gold-rim", { rim: "0 0 0 2px #d6b46c", ring: "#e9ca82" }],
    ["silverrim", "Silver-rim", { rim: "0 0 0 2px #cfd6dd", ring: "#eef1f4" }],
    ["onyx", "Onyx", { inverse: true }],
    ["ivory", "Ivory", { stripe: "#f3e7c9", ring: "#f3e7c9" }],
    ["neonchip", "Neon", { filter: "saturate(1.6) brightness(1.1)", ring: "#ffffff" }],
    ["bronzerim", "Bronze-rim", { rim: "0 0 0 2px #c98a57", ring: "#e3ad80" }],
    ["vintage", "Vintage", { filter: "sepia(.45) saturate(.9)" }],
    ["frosted", "Frosted", { stripe: "rgba(255,255,255,.65)", filter: "brightness(1.08)" }],
    ["royal", "Royal", { rim: "0 0 0 2px #d6b46c, 0 0 10px rgba(214,180,108,.55)", ring: "#f1d590", stripe: "#f1d590" }, 30],
    ["diamondchip", "Diamond", { rim: "0 0 0 2px #a8c8ff, 0 0 12px rgba(168,200,255,.6)", ring: "#e6f0ff", stripe: "#e6f0ff" }, 80]
  ];
  const frame = [
    ["none", "Plain", "transparent", 0],
    ["bronze", "Bronze", ring("#8a5a33", "#e3ad80", "#8a5a33")],
    ["silver", "Silver", ring("#8d96a0", "#f1f4f7", "#8d96a0")],
    ["gold", "Gold", ring("#9c7631", "#f3dfa8", "#9c7631")],
    ["rose", "Rose", ring("#b0607a", "#f5c2cf", "#b0607a")],
    ["emeraldframe", "Emerald", ring("#0f6a4a", "#7fe0b2", "#0f6a4a")],
    ["sapphireframe", "Sapphire", ring("#1d3d9c", "#8fb0ff", "#1d3d9c")],
    ["ruby", "Ruby", ring("#8a1527", "#ff7d8f", "#8a1527")],
    ["amethyst", "Amethyst", ring("#5a2a8a", "#c9a3ff", "#5a2a8a")],
    ["iceframe", "Ice", ring("#5aa9c4", "#ffffff", "#5aa9c4")],
    ["flame", "Flame", ring("#ff6a2b", "#ffd04a", "#ff2b4f", "#ff6a2b")],
    ["oceanframe", "Ocean", ring("#0f5d8a", "#5fe0e6", "#0f5d8a")],
    ["neonframe", "Neon", ring("#ff3fa4", "#1fd2e0", "#ff3fa4")],
    ["jade", "Jade", ring("#2c7a5c", "#c9f2d9", "#2c7a5c")],
    ["platinum", "Platinum", ring("#7fb8b0", "#e8fffb", "#7fb8b0")],
    ["crown", "Crown", ring("#f3dfa8", "#b8913f", "#fff6d8", "#b8913f", "#f3dfa8"), 40],
    ["rainbow", "Rainbow", ring("#ff4d6d", "#ffb84d", "#f9f871", "#5ee08a", "#4dc3ff", "#a77bff", "#ff4d6d"), 90]
  ];
  const title = [
    ["newcomer", "Newcomer", null, 0],
    ["rookie", "Rookie", null, -1], // level 1 reward
    ["lucky", "Lucky Charm"], ["stacker", "Chip Stacker"], ["owl", "Night Owl"], ["regular", "Table Regular"],
    ["risk", "Risk Taker"], ["shark", "Card Shark"], ["hothand", "Hot Hand"], ["smooth", "Smooth Operator"],
    ["acehunter", "Ace Hunter"], ["pitboss", "Pit Boss"], ["spender", "Big Spender"], ["cool", "Cool Customer"],
    ["dice", "Dice Whisperer"], ["wheel", "Wheel Watcher"], ["bluff", "Bluff Master"], ["roller", "High Roller"],
    ["comeback", "Comeback Kid"], ["natural", "The Natural"], ["pockets", "Deep Pockets"], ["magnet", "Jackpot Magnet"],
    ["whale", "Whale"], ["kingpin", "Kingpin"],
    ["legend", "Legend of the House", null, 100]
  ];
  // effect: colours, shape (rect | round | strip | star), amount multiplier
  const effect = [
    ["classic", "Classic", { colors: ["#d6b46c", "#f3efe7", "#6fd69a", "#b3262e", "#fbf8f1"], shape: "rect" }, 0],
    ["goldrush", "Gold Rush", { colors: ["#f3dfa8", "#d6b46c", "#b8913f", "#fff6d8"], shape: "rect" }],
    ["emeraldrain", "Emerald Rain", { colors: ["#6fd69a", "#1c8a5a", "#c9f2d9"], shape: "strip" }],
    ["rubyburst", "Ruby Burst", { colors: ["#ff5d68", "#b3262e", "#ffc2c7"], shape: "round" }],
    ["shards", "Ice Shards", { colors: ["#e6f6ff", "#9fd0e2", "#5aa9c4"], shape: "strip" }],
    ["party", "Neon Party", { colors: ["#ff3fa4", "#1fd2e0", "#f9f871", "#a77bff"], shape: "rect" }],
    ["petals", "Rose Petals", { colors: ["#f5c2cf", "#e88aa3", "#fff0f3"], shape: "round" }],
    ["money", "Money Shower", { colors: ["#5fae6f", "#3e8a4f", "#cfe8c9"], shape: "strip", amount: 1.2 }],
    ["stardust", "Stardust", { colors: ["#ffffff", "#f3dfa8", "#dbe8ff"], shape: "star" }],
    ["spray", "Ocean Spray", { colors: ["#5fe0e6", "#1c5d8a", "#e6fbff"], shape: "round" }],
    ["sunsetfx", "Sunset", { colors: ["#ff8a4d", "#ff4d6d", "#ffd04a"], shape: "rect" }],
    ["storm", "Diamond Storm", { colors: ["#e6f0ff", "#a8c8ff", "#7fb8ff"], shape: "star", amount: 1.2 }],
    ["fireworks", "Fireworks", { colors: ["#ff4d6d", "#ffb84d", "#f9f871", "#5ee08a", "#4dc3ff", "#a77bff"], shape: "star", amount: 1.8 }, 50]
  ];

  const ALL = [];
  const add = (kind, rows) => rows.forEach(r => {
    const [id, name, v, lv] = r;
    ALL.push({ kind, id, name, v, def: lv === 0, fixed: lv > 0 ? lv : lv === -1 ? 1 : null, legendary: lv > 0 && lv % 10 === 0 });
  });
  add("felt", felt); add("back", back); add("chips", chips); add("frame", frame); add("title", title); add("effect", effect);

  // lay the road: fixed slots first, then spread every category evenly over the free levels
  const ROAD = new Array(101).fill(null);
  ALL.filter(i => i.fixed).forEach(i => { ROAD[i.fixed] = i; i.lv = i.fixed; });
  const queues = {}; Object.keys(KINDS).forEach(k => queues[k] = ALL.filter(i => i.kind === k && !i.def && !i.fixed));
  const totals = {}; Object.keys(queues).forEach(k => totals[k] = queues[k].length);
  for (let L = 1; L <= 100; L++) {
    if (ROAD[L]) continue;
    let pick = null, best = -1;
    for (const k of Object.keys(queues)) { const r = queues[k].length / totals[k]; if (queues[k].length && r > best) { best = r; pick = k; } }
    const item = queues[pick].shift(); item.lv = L; ROAD[L] = item;
  }
  ALL.filter(i => i.def).forEach(i => i.lv = 0);

  const byKind = kind => ALL.filter(i => i.kind === kind).sort((a, b) => a.lv - b.lv);
  const get = (kind, id) => ALL.find(i => i.kind === kind && i.id === id) || null;
  const defaultOf = kind => ALL.find(i => i.kind === kind && i.def);
  return { KINDS, ALL, ROAD, byKind, get, defaultOf };
})();
