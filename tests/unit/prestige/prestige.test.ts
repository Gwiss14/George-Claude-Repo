import { describe, it, expect, beforeEach } from "vitest";
import cfgJson from "../../../src/data/economy.json";
import type { EconomyConfig, GameState } from "../../../src/game/types";
import * as E from "../../../src/game/economy";
import { load, save, type KeyValueStore } from "../../../src/game/save";

const cfg = cfgJson as EconomyConfig;
const D = cfg.prestige.gemDivisor;
const never = () => 1;
let s: GameState;
beforeEach(() => { s = E.newGame(cfg); });

function memStore(): KeyValueStore {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}

describe("prestige gems", () => {
  it("is floor(sqrt(runEarned / gemDivisor))", () => {
    expect(E.prestigeGems(cfg, s)).toBe(0);
    s.runEarned = D;
    expect(E.prestigeGems(cfg, s)).toBe(1);
    s.runEarned = 4 * D - 1;
    expect(E.prestigeGems(cfg, s)).toBe(1);
    s.runEarned = 100 * D;
    expect(E.prestigeGems(cfg, s)).toBe(10);
  });

  it("nextGemAt is where the next gem is earned", () => {
    s.runEarned = D;
    expect(E.nextGemAt(cfg, s)).toBe(4 * D);
  });

  it("earning gold (ticks and clicks) counts toward the run; panel gold does not", () => {
    s.owned[cfg.buildings[0].id] = 10;
    E.tick(cfg, s, 2, never);
    E.mineClick(cfg, s);
    expect(s.runEarned).toBeCloseTo(s.totalEarned);
    expect(s.runEarned).toBeGreaterThan(0);
    const before = s.runEarned;
    E.addGold(s, 1e12);
    expect(s.runEarned).toBe(before);
  });
});

describe("prestige()", () => {
  it("is refused below minGems", () => {
    s.gold = 500;
    expect(E.canPrestige(cfg, s)).toBe(false);
    expect(E.prestige(cfg, s)).toBe(-1);
    expect(s.gold).toBe(500);
    expect(s.prestiges).toBe(0);
  });

  it("resets the run, keeps gems/toggles/lifetime, and awards gems", () => {
    const b = cfg.buildings[1].id;
    s.gold = 12345;
    s.gems = 3;
    s.owned[b] = 40;
    E.setUpgrade(cfg, s, cfg.upgrades[0].id, true);
    s.rushLeft = 5;
    s.runEarned = 25 * D;
    s.totalEarned = 30 * D;
    E.setToggle(s, "autoMine", true);

    expect(E.prestige(cfg, s)).toBe(5);
    expect(s.gems).toBe(8);
    expect(s.gold).toBe(cfg.startingGold);
    expect(s.owned[b]).toBe(0);
    expect(s.upgrades).toEqual({});
    expect(s.rushLeft).toBe(0);
    expect(s.runEarned).toBe(0);
    expect(s.totalEarned).toBe(30 * D);
    expect(s.toggles.autoMine).toBe(true);
    expect(s.prestiges).toBe(1);
    expect(s.log[0]).toContain("5 gems");
  });

  it("new gems raise income on the next run", () => {
    s.owned[cfg.buildings[0].id] = 1;
    const base = E.goldPerSec(cfg, s);
    s.runEarned = 9 * D;
    E.prestige(cfg, s);
    s.owned[cfg.buildings[0].id] = 1;
    expect(E.goldPerSec(cfg, s)).toBeCloseTo(base * (1 + 3 * cfg.gemIncomeBonus));
  });

  it("force skips the minimum (control panel)", () => {
    s.gold = 50;
    expect(E.prestige(cfg, s, true)).toBe(0);
    expect(s.gold).toBe(cfg.startingGold);
    expect(s.prestiges).toBe(1);
  });
});

describe("prestige saves", () => {
  it("round-trips runEarned and prestiges", () => {
    const st = memStore();
    s.runEarned = 7 * D;
    s.prestiges = 2;
    save(st, s);
    const back = load(st, cfg);
    expect(back.runEarned).toBe(7 * D);
    expect(back.prestiges).toBe(2);
  });

  it("old saves count lifetime earnings as the current run", () => {
    const st = memStore();
    st.setItem("gold-tycoon-save-v1", JSON.stringify({ gold: 1, totalEarned: 4 * D }));
    const back = load(st, cfg);
    expect(back.runEarned).toBe(4 * D);
    expect(back.prestiges).toBe(0);
  });
});
