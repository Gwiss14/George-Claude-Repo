import { describe, it, expect, beforeEach } from "vitest";
import cfgJson from "../../../src/data/economy.json";
import type { EconomyConfig, GameState, UpgradeDef } from "../../../src/game/types";
import * as E from "../../../src/game/economy";
import { save, load, type KeyValueStore } from "../../../src/game/save";

const cfg = cfgJson as EconomyConfig;
let s: GameState;
beforeEach(() => { s = E.newGame(cfg); });

function memStore(): KeyValueStore {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}

/** All upgrades for one building, cheapest tier first. */
function tiersOf(buildingId: string): UpgradeDef[] {
  return cfg.upgrades.filter((u) => u.building === buildingId).sort((a, b) => a.requiresOwned - b.requiresOwned);
}

const first = cfg.upgrades[0];
const firstBuilding = first.building;
const tiers = tiersOf(firstBuilding);
const otherBuilding = cfg.buildings.find((b) => b.id !== firstBuilding && tiersOf(b.id).length > 0)!;
const otherUpgrade = tiersOf(otherBuilding.id)[0];

/** Owns enough of the upgrade's building to unlock it. */
function unlock(u: UpgradeDef) {
  s.owned[u.building] = Math.max(s.owned[u.building] ?? 0, u.requiresOwned);
}

describe("upgrade state", () => {
  it("newGame starts with no upgrades bought", () => {
    expect(s.upgrades).toEqual({});
    for (const u of cfg.upgrades) expect(E.isUpgradeBought(s, u.id)).toBe(false);
  });
});

describe("unlocking", () => {
  it("is locked below requiresOwned and unlocked at it", () => {
    s.owned[first.building] = first.requiresOwned - 1;
    expect(E.isUpgradeUnlocked(cfg, s, first.id)).toBe(false);
    s.owned[first.building] = first.requiresOwned;
    expect(E.isUpgradeUnlocked(cfg, s, first.id)).toBe(true);
  });

  it("unknown id is never unlocked", () => {
    expect(E.isUpgradeUnlocked(cfg, s, "no-such-upgrade")).toBe(false);
  });
});

describe("buyUpgrade", () => {
  it("fails while locked even with enough gold", () => {
    s.gold = first.cost;
    s.owned[first.building] = first.requiresOwned - 1;
    expect(E.buyUpgrade(cfg, s, first.id)).toBe(false);
    expect(s.gold).toBe(first.cost);
    expect(E.isUpgradeBought(s, first.id)).toBe(false);
  });

  it("fails without enough gold", () => {
    unlock(first);
    s.gold = first.cost - 1;
    expect(E.buyUpgrade(cfg, s, first.id)).toBe(false);
    expect(s.gold).toBe(first.cost - 1);
    expect(E.isUpgradeBought(s, first.id)).toBe(false);
  });

  it("succeeds when unlocked and affordable, deducting exactly the cost", () => {
    unlock(first);
    const extra = first.cost;
    s.gold = first.cost + extra;
    expect(E.buyUpgrade(cfg, s, first.id)).toBe(true);
    expect(s.gold).toBe(extra);
    expect(E.isUpgradeBought(s, first.id)).toBe(true);
  });

  it("cannot be bought twice", () => {
    unlock(first);
    s.gold = first.cost * 2;
    expect(E.buyUpgrade(cfg, s, first.id)).toBe(true);
    expect(E.buyUpgrade(cfg, s, first.id)).toBe(false);
    expect(s.gold).toBe(first.cost);
  });

  it("is free in god mode", () => {
    unlock(first);
    E.setToggle(s, "godMode", true);
    expect(E.buyUpgrade(cfg, s, first.id)).toBe(true);
    expect(s.gold).toBe(0);
    expect(E.isUpgradeBought(s, first.id)).toBe(true);
  });

  it("fails for unknown ids", () => {
    s.gold = first.cost;
    expect(E.buyUpgrade(cfg, s, "no-such-upgrade")).toBe(false);
    expect(s.gold).toBe(first.cost);
    expect(s.upgrades["no-such-upgrade"]).toBeUndefined();
  });
});

describe("multipliers", () => {
  it("is 1 with no upgrades", () => {
    for (const b of cfg.buildings) expect(E.buildingMultiplier(cfg, s, b.id)).toBe(1);
  });

  it("stacks multiplicatively across tiers of one building", () => {
    let expected = 1;
    for (const u of tiers) {
      E.setUpgrade(cfg, s, u.id, true);
      expected *= u.multiplier;
      expect(E.buildingMultiplier(cfg, s, firstBuilding)).toBeCloseTo(expected);
    }
    expect(tiers.length).toBeGreaterThan(1);
  });

  it("does not affect other buildings", () => {
    for (const u of tiers) E.setUpgrade(cfg, s, u.id, true);
    expect(E.buildingMultiplier(cfg, s, otherBuilding.id)).toBe(1);
  });

  it("goldPerSec reflects the building multiplier", () => {
    const n = first.requiresOwned;
    s.owned[firstBuilding] = n;
    s.owned[otherBuilding.id] = n;
    const before = E.goldPerSec(cfg, s);
    const base = cfg.buildings.find((b) => b.id === firstBuilding)!;
    const otherIncome = otherBuilding.goldPerSec * n;
    expect(before).toBeCloseTo(base.goldPerSec * n + otherIncome);
    E.setUpgrade(cfg, s, first.id, true);
    expect(E.goldPerSec(cfg, s)).toBeCloseTo(base.goldPerSec * n * first.multiplier + otherIncome);
  });

  it("auto-mine income is not multiplied by upgrades", () => {
    E.setToggle(s, "autoMine", true);
    const before = E.goldPerSec(cfg, s);
    expect(before).toBeCloseTo(cfg.clickGold * cfg.autoMine.clicksPerSec);
    E.setAllUpgrades(cfg, s, true);
    expect(E.goldPerSec(cfg, s)).toBeCloseTo(before);
  });
});

describe("visibleUpgrades", () => {
  it("is empty when no buildings are owned", () => {
    expect(E.visibleUpgrades(cfg, s)).toEqual([]);
  });

  it("shows upgrades only for owned buildings, even if still locked", () => {
    s.owned[firstBuilding] = 1;
    const vis = E.visibleUpgrades(cfg, s);
    expect(vis.map((u) => u.id).sort()).toEqual(tiers.map((u) => u.id).sort());
    expect(vis.every((u) => u.building === firstBuilding)).toBe(true);
  });

  it("hides bought upgrades", () => {
    s.owned[firstBuilding] = 1;
    E.setUpgrade(cfg, s, first.id, true);
    expect(E.visibleUpgrades(cfg, s).some((u) => u.id === first.id)).toBe(false);
  });

  it("is sorted by cost ascending", () => {
    for (const b of cfg.buildings) s.owned[b.id] = 1;
    const vis = E.visibleUpgrades(cfg, s);
    expect(vis.length).toBe(cfg.upgrades.length);
    for (let i = 1; i < vis.length; i++) expect(vis[i].cost).toBeGreaterThanOrEqual(vis[i - 1].cost);
  });
});

describe("control panel: setUpgrade / setAllUpgrades", () => {
  it("setUpgrade grants ignoring cost and lock, and revokes", () => {
    E.setUpgrade(cfg, s, first.id, true);
    expect(E.isUpgradeBought(s, first.id)).toBe(true);
    expect(s.gold).toBe(cfg.startingGold);
    expect(E.buildingMultiplier(cfg, s, firstBuilding)).toBe(first.multiplier);
    E.setUpgrade(cfg, s, first.id, false);
    expect(E.isUpgradeBought(s, first.id)).toBe(false);
    expect(E.buildingMultiplier(cfg, s, firstBuilding)).toBe(1);
  });

  it("setUpgrade ignores unknown ids", () => {
    E.setUpgrade(cfg, s, "no-such-upgrade", true);
    expect(s.upgrades["no-such-upgrade"]).toBeUndefined();
    expect(E.isUpgradeBought(s, "no-such-upgrade")).toBe(false);
  });

  it("setAllUpgrades grants and revokes every upgrade", () => {
    E.setAllUpgrades(cfg, s, true);
    for (const u of cfg.upgrades) expect(E.isUpgradeBought(s, u.id)).toBe(true);
    expect(E.buildingMultiplier(cfg, s, otherUpgrade.building)).toBeCloseTo(
      tiersOf(otherUpgrade.building).reduce((m, u) => m * u.multiplier, 1),
    );
    E.setAllUpgrades(cfg, s, false);
    for (const u of cfg.upgrades) expect(E.isUpgradeBought(s, u.id)).toBe(false);
    for (const b of cfg.buildings) expect(E.buildingMultiplier(cfg, s, b.id)).toBe(1);
  });
});

describe("save", () => {
  it("round-trips bought upgrades", () => {
    const st = memStore();
    E.setUpgrade(cfg, s, first.id, true);
    E.setUpgrade(cfg, s, otherUpgrade.id, true);
    save(st, s);
    const back = load(st, cfg);
    expect(E.isUpgradeBought(back, first.id)).toBe(true);
    expect(E.isUpgradeBought(back, otherUpgrade.id)).toBe(true);
    expect(E.isUpgradeBought(back, tiers[1].id)).toBe(false);
    expect(E.buildingMultiplier(cfg, back, firstBuilding)).toBe(first.multiplier);
  });

  it("old saves without an upgrades field load with none bought", () => {
    const st = memStore();
    st.setItem("gold-tycoon-save-v1", JSON.stringify({ gold: 5, owned: { [firstBuilding]: 2 } }));
    const back = load(st, cfg);
    expect(back.owned[firstBuilding]).toBe(2);
    expect(back.upgrades).toEqual({});
    for (const u of cfg.upgrades) expect(E.isUpgradeBought(back, u.id)).toBe(false);
    for (const b of cfg.buildings) expect(E.buildingMultiplier(cfg, back, b.id)).toBe(1);
  });
});

describe("upgrade data", () => {
  it("has unique ids", () => {
    const ids = cfg.upgrades.map((u) => u.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("every upgrade targets an existing building", () => {
    const buildingIds = new Set(cfg.buildings.map((b) => b.id));
    for (const u of cfg.upgrades) expect(buildingIds.has(u.building), u.id).toBe(true);
  });

  it("has multiplier > 1, cost > 0 and requiresOwned >= 1", () => {
    for (const u of cfg.upgrades) {
      expect(u.multiplier, u.id).toBeGreaterThan(1);
      expect(u.cost, u.id).toBeGreaterThan(0);
      expect(u.requiresOwned, u.id).toBeGreaterThanOrEqual(1);
    }
  });
});
