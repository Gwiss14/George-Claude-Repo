// The starting project: every scene and layer of the cold medicine reel, in frames (30 per second).
// x and y are the centre of the layer on a 1080 x 1920 canvas. keys: {prop: [[frame, value], ...]}.
const NAVY = "#162d5c", ORANGE = "#f1622d", WHITE = "#ffffff", BLUE = "#1e4a9a", SKY = "#d7e4fc", PEACH = "#ffe4d8";
const PROJECT = (() => {
  const T = (id, scene, name, text, x, y, size, rot, color, o = {}) =>
    ({ id, scene, name, type: "text", text, x, y, size, rot, color, font: "display", ...o });
  const I = (id, scene, name, img, x, y, w, rot, o = {}) => ({ id, scene, name, type: "image", img, x, y, w, rot, ...o });
  const C = (id, scene, name, x, y, w, rot, fill, color, o = {}) => ({ id, scene, name, type: "card", x, y, w, rot, fill, color, ...o });
  const shift = (base, list) => list.map(([f, d]) => [f, base + d]);
  const layers = [
    { id: "blob", scene: "s1", name: "White shape", type: "shape", x: 500, y: 1060, w: 1500, h: 1000, radius: 500, rot: -24, fill: WHITE, opacity: 0.65 },
    T("t-taking", "s1", "Taking", "Taking", 289.5, 333, 150, -5, NAVY),
    T("t-more", "s1", "more than", "more than", 559.5, 478, 190, 2, NAVY),
    T("t-one", "s1", "one", "one", 359.5, 707, 360, -7, ORANGE),
    I("p-capsule", "s1", "Blue capsule", "blue capsule", 865, 720, 210, 20, { in: 20, enter: "burst", dur: 27 }),
    I("p-orange", "s1", "Orange tablet", "orange tablet", 97, 1070, 130, -20, { in: 20, enter: "burst", dur: 27 }),
    I("p-blue", "s1", "Blue tablet", "blue tablet", 960, 959, 120, 10, { in: 21, enter: "burst", dur: 27 }),
    I("box", "s1", "Orange box", "box", 338, 1113, 440, -6, { shadow: true, bob: 10, keys: {
      x: shift(338, [[0, -150], [13, -190], [20, 34], [27, -14], [37, 0]]), rot: shift(-6, [[0, -10], [13, -14], [20, 7], [27, -3], [37, 0]]) } }),
    I("bottle", "s1", "Blue bottle", "syrup", 722, 1088.5, 380, 8, { shadow: true, bob: 10, keys: {
      x: shift(722, [[0, 130], [13, 170], [20, -34], [27, 14], [37, 0]]), rot: shift(8, [[0, 8], [13, 12], [20, -7], [27, 3], [37, 0]]) } }),
    T("t-cold", "s1", "cold", "cold", 269, 1464, 210, -3, NAVY),
    T("t-med", "s1", "medicine?", "medicine?", 569.5, 1618.5, 196, 1.5, NAVY),
    T("n-read", "s1", "Handwritten note", "read this first", 775.5, 1451, 62, -6, BLUE, { font: "hand", in: 39, enter: "write" }),

    T("t-same", "s2", "Same", "Same", 317, 344.5, 196, -4, WHITE, { in: 107, enter: "slam" }),
    T("t-ingr", "s2", "ingredient.", "ingredient.", 554, 499, 178, 2, NAVY, { in: 111, enter: "slam" }),
    C("l-cold", "s2", "Cold & flu label", 424, 839, 760, -5, WHITE, NAVY, { in: 117, enter: "left", dur: 27, title: "Cold & flu", small: "Medicinal ingredients", lines: ["Acetaminophen", "Dextromethorphan"], mark: 0, markAt: 147 }),
    C("l-pain", "s2", "Pain & fever label", 656, 1249.5, 760, 4, WHITE, NAVY, { in: 123, enter: "right", dur: 27, title: "Pain & fever", small: "Medicinal ingredients", lines: ["Acetaminophen"], mark: 0, markAt: 180 }),
    I("lens", "s2", "Magnifying glass", "lens", 296, 994, 620, 0, { shadow: true, in: 129, keys: {
      x: shift(296, [[129, 1100], [145, 0], [162, 0], [178, 278], [195, 278], [216, 1250]]),
      y: shift(994, [[129, -700], [145, 0], [162, 0], [178, 428], [195, 428], [216, 800]]),
      rot: [[129, 40], [145, 0], [162, 0], [178, -8], [195, -8], [216, 50]] } }),
    T("b-lots", "s2", "Explanation", "It’s in lots of cold, flu and pain products. Take two together and the doses add up.", 476, 1543, 46, -1.5, WHITE, { font: "body", w: 800, in: 203, enter: "up" }),

    I("big-cap", "s3", "Big capsule", "capsule", 920, 397, 560, 24, { shadow: true, in: 279, enter: "drop", dur: 30 }),
    T("b-most", "s3", "The most an adult…", "The most an adult should have in a whole day:", 352, 415.5, 54, -3, WHITE, { font: "body", w: 560, in: 279, enter: "left" }),
    T("t-4000", "s3", "4,000", "4,000", 511, 856, 372, -6, ORANGE, { in: 285, enter: "letters", dur: 21 }),
    T("t-mg", "s3", "mg", "mg", 820, 1106.5, 230, 3, WHITE, { in: 309, enter: "slam" }),
    T("b-every", "s3", "That’s from everything…", "That’s from everything you take, added up. Too much can cause serious liver damage.", 467, 1359, 46, 1.5, WHITE, { font: "body", w: 790, in: 321, enter: "up" }),
    T("n-less", "s3", "Handwritten note", "some people need less, so ask us", 507, 1531, 62, -3, SKY, { font: "hand", in: 345, enter: "write", dur: 27 }),
    I("tab3", "s3", "Blue tablet", "blue tablet", 55, 1153.5, 190, -20, { in: 300, enter: "drop", dur: 27 }),

    T("t-do", "s4", "Do this", "Do this", 450.5, 367, 250, -5, NAVY, { in: 410, enter: "slam" }),
    T("t-inst", "s4", "instead.", "instead.", 653.5, 552.5, 196, 3, ORANGE, { in: 414, enter: "slam" }),
    C("c-read", "s4", "Tip 1", 410, 822.5, 740, -4, NAVY, WHITE, { in: 426, enter: "left", dur: 26, text: "Read the medicinal ingredients on every box." }),
    C("c-pick", "s4", "Tip 2", 685, 1098, 710, 3.5, WHITE, NAVY, { in: 450, enter: "right", dur: 26, text: "Pick one product with acetaminophen, not\u00a0two." }),
    C("c-ask", "s4", "Tip 3", 446, 1348.5, 740, -2.5, ORANGE, WHITE, { in: 474, enter: "left", dur: 26, text: "Not sure? Bring both to the counter and ask." }),
    I("box4", "s4", "Orange box", "box", 865, 1580, 330, 16, { shadow: true, in: 489, enter: "up", dur: 27 }),
    I("cap4", "s4", "Blue capsule", "blue capsule", 75, 1575.5, 250, -30, { in: 492, enter: "up", dur: 27 }),

    I("bot5", "s5", "Blue bottle", "syrup", 1000, 679, 460, 12, { shadow: true, bob: 10, in: 564, enter: "right", dur: 30 }),
    T("t-check", "s5", "Check", "Check", 445.5, 393.5, 270, -6, WHITE, { in: 564, enter: "slam" }),
    T("t-every", "s5", "every", "every", 502, 612, 290, 3, NAVY, { in: 569, enter: "slam" }),
    T("t-label", "s5", "label.", "label.", 428, 850.5, 320, -4, WHITE, { in: 575, enter: "slam" }),
    C("contact", "s5", "Logo and locations", 487, 1271.5, 850, 2, WHITE, NAVY, { in: 588, enter: "up", dur: 27, logo: true, rows: [["3405 South Millway", "(905) 820-2002"], ["3024 Hurontario St", "(905) 848-9955"], ["160 Dundas St E", "(905) 279-5151"]] }),
    T("n-ask", "s5", "Handwritten note", "questions? come ask us", 455, 1568, 76, -3, WHITE, { font: "hand", in: 612, enter: "write", dur: 27 }),
  ];
  const scenes = [
    { id: "s1", name: "Cover", from: 0, to: 93, bg: SKY, wipe: "cut" },
    { id: "s2", name: "Same ingredient", from: 93, to: 264, bg: ORANGE, wipe: "circle" },
    { id: "s3", name: "4,000 mg", from: 264, to: 396, bg: NAVY, wipe: "swing up" },
    { id: "s4", name: "Do this instead", from: 396, to: 552, bg: PEACH, wipe: "slant" },
    { id: "s5", name: "Check every label", from: 552, to: 672, bg: ORANGE, wipe: "circle" },
  ];
  for (const l of layers) {
    const s = scenes.find((s) => s.id === l.scene);
    l.in ??= s.from; l.out ??= s.to; l.enter ??= "none"; l.dur ??= 21; l.scale ??= 1; l.opacity ??= 1;
  }
  return { title: "Cold medicine reel", scenes, layers };
})();
