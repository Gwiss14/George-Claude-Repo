// Counts calendar days from START. Tap a day, or step with the arrows, to see the count on that day.
const START = "2026-12-27";
const FULL = { maxWidth: "infinity", maxHeight: "infinity" }, LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const count = (n, one, many = one + "s") => n + " " + (+n === 1 ? one : many);
const daysFrom = (first, n) => Array.from({ length: n }, (_, i) => first + i);
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
const weekOf = (day, firstWeekday = 0) => daysFrom(day - (partsOf(day).weekday - firstWeekday + 7) % 7, 7);
const weekdayLabels = (locale, firstWeekday = 0, width = "narrow") => daysFrom(3 + firstWeekday, 7).map(day => sayDay(day, locale, { weekday: width }));

const settingsOf = ctx => ctx.settings ?? Object.fromEntries(Object.entries(widget.settings).map(([key, s]) => [key, s.default]));
const P = (light, dark) => ({ light, dark });
const PAPER = P("#FFFFFF", "#211716"), INK = P("#1D1211", "#FBEEEC"), GRAY = P("#1D1211B3", "#FBEEECB3"), WELL = P("#EFE2E0", "#43312F");
const RED = P("#C9241A", "#8E1710"), COUNTED = P("#C9241A", "#C2342A"), RIM = P("#C9241A", "#FF8D83"), WHITE = "#FFFFFF", SOFT = "#FFFFFFE0";
const t = (s, font, weight = "regular", color = INK, o = {}) => Text(String(s), { font, weight, color, lineLimit: 1, ...o });
const YEAR = { month: "short", day: "numeric", year: "numeric" };
const todayOf = ctx => dayOf(ctx.now, ctx.timeZone);
// A looked-at day only holds until midnight. Then the widget follows today again.
const viewOf = ctx => (ctx.state.view?.on === todayOf(ctx) ? ctx.state.view.day : todayOf(ctx));
const setView = (ctx, day) => { const on = todayOf(ctx); ctx.state.view = day === on ? null : { day, on }; };
const facts = (ctx, day) => {
  const s = settingsOf(ctx), first = dayOf(s.startDate, ctx.timeZone), start = isNaN(first) ? dayOf(START) : first, n = day - start;
  const weekday = sayDay(start, ctx.locale, { weekday: "long" });
  return { start, n, days: count(Math.abs(n), "day"), label: (s.title ?? "").trim() || (n < 0 ? "Until " : "Since ") + weekday, from: (n < 0 ? "Starts " : "From ") + sayDay(start, ctx.locale, YEAR) };
};

const arrow = (by, o) => Button({ action: "step", args: { by } }, Icon(by < 0 ? "caret-left" : "caret-right", { label: by < 0 ? "Day before" : "Day after", font: 17, weight: "semibold", width: 32, height: 32, ...o }));
const onRed = { color: WHITE, border: { color: "#FFFFFF66", width: 1 }, cornerRadius: 16 };
const steps = away => HStack({ spacing: 8 }, arrow(-1, onRed),
  Button({ action: "today", hidden: !away }, t("Today", 13, "semibold", WHITE, { height: 32, padding: { horizontal: 12 }, clip: "capsule", border: onRed.border })), arrow(1, onRed));
const hero = (f, size = 34, label = 15) => VStack({ align: "leading", spacing: 2, ...LEFT }, t(f.label, label, "semibold", SOFT, { minScale: 0.75 }),
  t(f.days, size, "bold", WHITE, { minScale: 0.6, contentTransition: "numericText", accentable: true }));

const tile = (ctx, day, f, view, height) => {
  const seen = day === view, start = day === f.start, counted = day > f.start && day <= view, p = partsOf(day);
  const paint = seen ? { background: INK, color: PAPER } : counted ? { background: COUNTED, color: WHITE, border: { color: RIM, width: 2 } } : start ? { background: PAPER, color: RIM, border: { color: RIM, width: 2 } } : { background: WELL, color: INK };
  const says = sayDay(day, ctx.locale, { weekday: "long", month: "long", day: "numeric" }) + (seen ? ", shown" : start ? ", start" : counted ? ", counted" : "");
  // The 1st shows its month, so that a grid over 2 months reads right.
  return Button({ action: "pick", args: { day }, label: says }, t(p.n === 1 ? sayDay(day, ctx.locale, { month: "short" }) : p.n, 13, seen || counted || start ? "bold" : "regular", INK, { ...paint, minScale: 0.8, maxWidth: "infinity", height, ...(start && !seen ? { clip: "capsule" } : { cornerRadius: 10 }) }));
};
const heads = ctx => HStack({ spacing: 8 }, weekdayLabels(ctx.locale).map((d, i) => t(d, 13, i ? "regular" : "bold", i ? GRAY : RIM, { maxWidth: "infinity", height: 16 })));
const week = (ctx, first, f, view, height) => HStack({ spacing: 8 }, daysFrom(first, 7).map(day => tile(ctx, day, f, view, height)));
const grid = (ctx, f, view, height) => {
  const now = weekOf(view)[0], begin = weekOf(f.start)[0], first = begin <= now && now - begin <= 28 ? begin : now - (now > begin ? 21 : 0);
  return VStack({ spacing: 8 }, heads(ctx), daysFrom(0, 5).map(w => week(ctx, first + w * 7, f, view, height)));
};
const GOALS = [7, 14, 30, 50, 100, 200, 365, 500, 730, 1000, 1500, 2000, 3000, 5000, 10000, 20000, 50000];
const ahead = (ctx, f, color, soft, height) => {
  const today = todayOf(ctx);
  return VStack({ spacing: 0 }, t("Coming up", 17, "semibold", color, { ...LEFT, height: 28 }), GOALS.filter(g => f.start + g > today).slice(0, 4).map(g => HStack({ spacing: 8, height },
    t(count(g, "day"), 15, "semibold", color, { width: 92, frameAlign: "leading" }), t(sayDay(f.start + g, ctx.locale, YEAR), 15, "regular", soft, LEFT), t("in " + (f.start + g - today) + "d", 15, "semibold", color, { fixedSize: true }))));
};

widget = {
  layout: 2,
  settings: {
    title: { title: "Title", type: "text", default: "" },
    startDate: { title: "Start date", type: "date", default: START },
  },
  initialState: { view: null },
  refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },
  actions: {
    step(ctx, a) { setView(ctx, viewOf(ctx) + (a?.by ?? 1)); },
    pick(ctx, a) { setView(ctx, a.day); },
    today(ctx) { ctx.state.view = null; },
  },
  leftOut: { small: ["pick", "today"] },
  render(ctx) {
    const view = viewOf(ctx), away = view !== todayOf(ctx), f = facts(ctx, view), fam = ctx.family;
    const line = away ? "On " + sayDay(view, ctx.locale, YEAR) : f.from;
    const root = { fullBleed: true, padding: 0, spacing: 0, ...FULL, containerBackground: { linear: [PAPER, PAPER] }, tint: RIM, color: INK };
    if (fam === "small") {
      const key = { maxWidth: "infinity", width: undefined, color: INK, background: WELL, cornerRadius: 16 };
      return VStack(root, VStack({ align: "leading", spacing: 2, padding: { top: 18, horizontal: 20 }, height: 106, background: RED, ...LEFT, frameAlign: "topLeading" }, hero(f, 34, 15), t(line, 13, "regular", SOFT, { minScale: 0.8 })),
        HStack({ spacing: 8, padding: { horizontal: 16, bottom: 16 }, ...FULL, frameAlign: "bottom" }, arrow(-1, key), arrow(1, key)));
    }
    const band = height => HStack({ align: "center", spacing: 12, padding: { horizontal: 20 }, height, maxWidth: "infinity", background: RED }, hero(f),
      VStack({ align: "trailing", spacing: 8, margin: { trailing: -4 } }, steps(away), t(line, 13, "regular", SOFT, { padding: { trailing: 4 } })));
    if (fam === "medium") return VStack(root, band(94), VStack({ padding: { horizontal: 16, bottom: 16 }, ...FULL, frameAlign: "bottom" }, week(ctx, weekOf(view)[0], f, view, 40)));
    if (fam === "extraWide") return HStack(root,
      VStack({ align: "leading", spacing: 0, padding: 20, background: RED, ...FULL }, hero(f, 48), t(line, 15, "regular", SOFT, { padding: { top: 2 } }), HStack({ padding: { top: 14 }, margin: { leading: -4 } }, steps(away)), Spacer({ minLength: 12 }), ahead(ctx, f, WHITE, SOFT, 32)),
      VStack({ padding: { vertical: 20, horizontal: 16 }, ...FULL }, grid(ctx, f, view, 52)));
    const sheet = VStack({ padding: { horizontal: 16, top: 12 } }, grid(ctx, f, view, 32));
    if (fam === "large") return VStack(root, band(114), sheet, Spacer());
    return VStack(root, band(114), sheet, Spacer({ minLength: 12 }), VStack({ padding: { horizontal: 20, bottom: 16 } }, ahead(ctx, f, INK, GRAY, 36)));
  },
  extraWide: ctx => widget.render(ctx),
  // The Lock Screen always shows today's count, never a day that was looked at.
  lockScreen: {
    circular: ctx => { const f = facts(ctx, todayOf(ctx)); return VStack({ spacing: 0 }, Text(String(Math.abs(f.n)), { font: 20, weight: "bold", lineLimit: 1, minScale: 0.6 }), Text(Math.abs(f.n) === 1 ? "day" : "days", { font: 13, lineLimit: 1 })); },
    rectangular: ctx => { const f = facts(ctx, todayOf(ctx)); return VStack({ align: "leading", spacing: 0, ...LEFT }, Text(f.label, { font: 15, weight: "semibold", lineLimit: 1 }), Text(f.days, { font: 15, lineLimit: 1 }), Text(f.from, { font: 15, color: "secondary", lineLimit: 1, minScale: 0.6 })); },
    inline: ctx => { const f = facts(ctx, todayOf(ctx)); return Text(f.days + " " + f.label.replace(/^(Since|Until) /, m => m.toLowerCase()), { lineLimit: 1 }); },
  },
};
