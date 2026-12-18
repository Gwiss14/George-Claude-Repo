import { describe, it, expect, beforeEach } from "vitest";
import cfgJson from "../../../src/data/economy.json";
import type { EconomyConfig, GameState } from "../../../src/game/types";
import * as E from "../../../src/game/economy";
import { save, load, type KeyValueStore } from "../../../src/game/save";

const cfg = cfgJson as EconomyConfig;
const never = () => 1; // rand that never fires events
let s: GameState;
beforeEach(() => { s = E.newGame(cfg); });

function memStore(): KeyValueStore {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}

describe("economy core", () => {
  it("building cost grows by costGrowth per owned", () => {
    const first = cfg.buildings[0];
    expect(E.buildingCost(cfg, s, first.id)).toBe(first.baseCost);
    s.owned[first.id] = 2;
    expect(E.buildingCost(cfg, s, first.id)).toBe(Math.ceil(first.baseCost * cfg.costGrowth ** 2));
  });

  it("cannot buy without gold; can buy with it", () => {
    const id = cfg.buildings[0].id;
    expect(E.buyBuilding(cfg, s, id)).toBe(false);
    s.gold = cfg.buildings[0].baseCost;
    expect(E.buyBuilding(cfg, s, id)).toBe(true);
    expect(s.gold).toBe(0);
    expect(s.owned[id]).toBe(1);
  });

  it("tick pays goldPerSec * seconds", () => {
    const b = cfg.buildings[1];
    s.owned[b.id] = 3;
    E.tick(cfg, s, 2, never);
    expect(s.gold).toBeCloseTo(b.goldPerSec * 3 * 2);
  });
});

describe("control panel actions", () => {
  it("addGold adds and never goes negative", () => {
    E.addGold(s, 500);
    expect(s.gold).toBe(500);
    E.addGold(s, -9999);
    expect(s.gold).toBe(0);
    E.addGold(s, NaN);
    expect(s.gold).toBe(0);
  });

  it("addGems floors and clamps at 0, and gems boost income", () => {
    E.addGems(s, 10.7);
    expect(s.gems).toBe(10);
    expect(E.incomeMultiplier(cfg, s)).toBeCloseTo(1 + 10 * cfg.gemIncomeBonus);
    E.addGems(s, -50);
    expect(s.gems).toBe(0);
  });

  it("addBuildings spawns free buildings and ignores unknown ids", () => {
    const id = cfg.buildings[2].id;
    E.addBuildings(cfg, s, id, 10);
    expect(s.owned[id]).toBe(10);
    expect(s.gold).toBe(0);
    E.addBuildings(cfg, s, "nope", 5);
    expect(s.owned["nope"]).toBeUndefined();
    E.addBuildings(cfg, s, id, -20);
    expect(s.owned[id]).toBe(0);
  });

  it("god mode makes purchases free", () => {
    E.setToggle(s, "godMode", true);
    expect(E.buyBuilding(cfg, s, cfg.buildings[5].id)).toBe(true);
    expect(s.gold).toBe(0);
  });

  it("pause stops ticks and clicks", () => {
    s.owned[cfg.buildings[0].id] = 5;
    E.setToggle(s, "paused", true);
    E.tick(cfg, s, 10, never);
    expect(E.mineClick(cfg, s)).toBe(0);
    expect(s.gold).toBe(0);
  });

  it("auto-mine adds clicksPerSec * clickGold income", () => {
    E.setToggle(s, "autoMine", true);
    expect(E.goldPerSec(cfg, s)).toBeCloseTo(cfg.clickGold * cfg.autoMine.clicksPerSec);
  });

  it("speed and multiplier scale income and are clamped", () => {
    s.owned[cfg.buildings[1].id] = 1;
    E.setSpeed(cfg, s, 2);
    E.setMultiplier(cfg, s, 3);
    E.tick(cfg, s, 1, never);
    expect(s.gold).toBeCloseTo(cfg.buildings[1].goldPerSec * 2 * 3);
    E.setSpeed(cfg, s, 9999);
    expect(s.toggles.speed).toBe(cfg.controlPanel.speedMax);
    E.setMultiplier(cfg, s, -5);
    expect(s.toggles.incomeMultiplier).toBe(cfg.controlPanel.multiplierMin);
  });

  it("random events only fire when the toggle is on", () => {
    const always = () => 0;
    E.setToggle(s, "randomEvents", false);
    E.tick(cfg, s, 1, always);
    expect(s.log.length).toBe(0);
    E.setToggle(s, "randomEvents", true);
    E.tick(cfg, s, 1, always);
    expect(s.log.length).toBe(1);
  });

  it("triggered Gold Rush multiplies income then expires", () => {
    E.triggerEvent(cfg, s, "rush");
    expect(E.incomeMultiplier(cfg, s)).toBe(cfg.events.rushMultiplier);
    E.tick(cfg, s, cfg.events.rushDurationSec + 1, never);
    expect(s.rushLeft).toBe(0);
  });
});

describe("save", () => {
  it("round-trips toggles and buildings, and survives junk", () => {
    const st = memStore();
    E.addBuildings(cfg, s, cfg.buildings[0].id, 4);
    E.setToggle(s, "godMode", true);
    save(st, s);
    const back = load(st, cfg);
    expect(back.owned[cfg.buildings[0].id]).toBe(4);
    expect(back.toggles.godMode).toBe(true);
    st.setItem("gold-tycoon-save-v1", "{not json");
    expect(load(st, cfg).gold).toBe(cfg.startingGold);
  });
});

describe("formatGold", () => {
  it("keeps small decimals and abbreviates large numbers", () => {
    expect(E.formatGold(0.2)).toBe("0.2");
    expect(E.formatGold(5)).toBe("5");
    expect(E.formatGold(47.9)).toBe("47");
    expect(E.formatGold(1234)).toBe("1.23K");
    expect(E.formatGold(2.5e6)).toBe("2.50M");
  });
});

describe("building list", () => {
  it("has unique ids and gets pricier and stronger down the list", () => {
    const ids = cfg.buildings.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (let i = 1; i < cfg.buildings.length; i++) {
      expect(cfg.buildings[i].baseCost).toBeGreaterThan(cfg.buildings[i - 1].baseCost);
      expect(cfg.buildings[i].goldPerSec).toBeGreaterThan(cfg.buildings[i - 1].goldPerSec);
    }
  });

  it("old saves pick up new buildings at 0", async () => {
    const { load } = await import("../../../src/game/save");
    const m = new Map([["gold-tycoon-save-v1", JSON.stringify({ gold: 5, owned: { pan: 2 } })]]);
    const st = { getItem: (k: string) => m.get(k) ?? null, setItem() {}, removeItem() {} };
    const s2 = load(st, cfg);
    expect(s2.owned.pan).toBe(2);
    expect(s2.owned.asteroid).toBe(0);
  });
});
