---
name: add-feature
description: "Add a gameplay feature to the Web (TypeScript + Vite) idle game end to end: data in economy.json, tested game logic, game screen + control panel UI, browser check with screenshots, then commit and push."
argument-hint: "[feature idea, e.g. 'achievements that give gems']"
user-invocable: true
allowed-tools: Read, Glob, Grep, Write, Edit, AskUserQuestion, Bash(npm *), Bash(npx *), Bash(node *), Bash(git *), Bash(pkill -f vite*), Bash(sleep *), Bash(mkdir *), Bash(cp *)
---

# Add Feature

Takes one feature idea (`$ARGUMENTS`) from idea to pushed commit for this game.
It is the process used to build the control panel, extra buildings, upgrades and
prestige. It is for features that fit the existing architecture. A new engine,
multiplayer or a rewrite needs `/brainstorm` or `/design-system` first.

**Output:** changed files under `src/`, a test file under `tests/unit/<feature>/`,
screenshots in `production/qa/evidence/`, one commit pushed to `origin`, and a
report ending in the **Verification** table below.

---

## Phase 0 — Check this skill applies

Read `project.yaml`. This skill only covers `engine.name: "Web"`.
If the engine is anything else, or `src/data/economy.json`, `src/game/economy.ts`
or `src/ui/controlPanel.ts` is missing, **stop** and say:
`NOT APPLICABLE — /add-feature expects the Web idle-game layout; found <what>.`
Do not adapt the steps to another layout silently.

If `$ARGUMENTS` is empty, ask for the feature in one plain question and wait.

## Phase 1 — Understand the current game

Read, by section where files are large:
- `src/data/economy.json` — every tunable value lives here.
- `src/game/types.ts` — `EconomyConfig`, `GameState`, `Toggles`.
- `src/game/economy.ts` — pure functions taking `(cfg, state, ...)`.
- `src/game/save.ts` — `load` merges saved fields over `newGame()`.
- `src/ui/gameView.ts`, `src/ui/controlPanel.ts`, `src/ui/styles.css`.
- `tests/unit/` — existing test style (cfgJson cast, `import * as E`, `memStore()`).

Note anything the feature interacts with (god mode, income multipliers, gems,
prestige resets, events). A feature that changes income must go through
`goldPerSec` / `incomeMultiplier`, not around them.

## Phase 2 — Propose, then ask before writing

Draft a short design and show it to the user:
1. **Rules** in plain words, and every formula with its variables.
2. **New data keys** in `economy.json` with starting values.
3. **New state fields**, and how old saves load without them.
4. **Functions** to add to `economy.ts` (name, signature, one line each).
5. **Game screen** changes and **control panel** controls. Every feature gets
   panel controls to add, toggle or force it — the panel is how the user tests
   and plays with features.
6. **Files** to create or change.

Ask with `AskUserQuestion`: "May I write these files?" offering *Yes, build it*
and *Change the design*. Do not write anything until the answer is yes. If the
question is skipped or dismissed, ask again in plain text and wait.

## Phase 3 — Data and types

- Add values to `src/data/economy.json`. **No gameplay numbers in code.**
- Extend `EconomyConfig` / `GameState` in `src/game/types.ts` with doc comments.
- Initialise new state in `newGame()`.
- In `save.ts` `load`, give every new field a default for saves made before it
  existed (merge objects over the fresh value; derive scalars sensibly).

## Phase 4 — Tests first, then logic

1. Write `tests/unit/<feature>/<feature>.test.ts` against the planned functions.
   Derive values from `cfg` instead of hardcoding numbers. Cover: the formula,
   limits and refusals, god-mode/free paths, interaction with income,
   control-panel functions, unknown ids, save round-trip and old-save loading.
2. Implement the functions in `src/game/economy.ts` with doc comments. Keep them
   pure: state is passed in, randomness is injected (`rand: () => number`).
3. Run `npx vitest run`. All tests must pass, old and new.
4. **Mutation check.** Copy `economy.ts` to the scratchpad, break the core line
   of the new formula, run the new tests, then restore the copy and run again.
   Record how many tests failed while broken. If none failed, the tests do not
   test the feature: strengthen them and repeat. If the check could not run,
   record `NOT ASSESSED — <reason>`; never report it as passed.

## Phase 5 — Screens

- **Game screen** (`gameView.ts`): show the feature where the player acts on
  it. Call economy functions for every change; the UI never edits state fields
  directly. Rebuild repeated DOM inside `render()` only when its content key
  changes, because `render()` runs every tick and recreating buttons eats clicks.
- **Control panel** (`controlPanel.ts`): add a `<section>` with its controls,
  wired through the existing `data-act` click delegation, calling `changed()`,
  and refreshed in `sync()`.
- **Styles:** reuse the CSS variables in `styles.css`; add a small commented
  block for new classes. Do not restyle `.cp*` for one feature.
- Anything destructive (resets, wipes) asks `confirm()` first.

## Phase 6 — Build and look at it

1. `npm run smoke` (typecheck, build, tests). It must pass.
2. Start the dev server in the background:
   `npx vite --port 5199 --strictPort` (redirect output to the scratchpad).
3. Copy `browser-check.template.cjs` from this skill's folder into the
   scratchpad, fill in the steps for this feature (drive it through the real
   buttons and the control panel, print the values that prove it works), and
   run it with `node`. Playwright is preinstalled; do not install it.
4. Save screenshots to `production/qa/evidence/<feature>-*.png` and **open
   them** with Read. Fix anything that looks wrong and repeat.
5. Stop only the dev server you started: `pkill -f "vite --port 5199"`.

If the browser could not run, the UI row of the report is
`NOT ASSESSED — <reason>`. A passing build is not a look at the screen.

## Phase 7 — Commit and push

1. `git status` — stage only this feature's files and screenshots.
2. Commit with a Conventional Commit (`feat: ...`), a body naming the rules,
   where the values live, and the test count, plus `Task: <feature>`.
3. Check `git remote -v` before pushing. Push to `origin` only if it is the
   user's own repository. If `origin` is the studio template
   (`Donchitos/Claude-Code-Game-Studios`) or anyone else's repo, do not push:
   say so and ask where the work should go. The template stays as `upstream`.
4. `git push`, then confirm `git status -sb` shows nothing ahead.

## Phase 8 — Report

Tell the user, in plain words: what the feature does, the numbers (a small
table helps), where to tune them, and how old saves behave. End with:

```
Verification
| Check            | Result                                             |
|------------------|----------------------------------------------------|
| Unit tests       | PASSED (N total, M new) / FAILED / NOT ASSESSED     |
| Mutation check   | CAUGHT (K tests failed) / MISSED / NOT ASSESSED     |
| Build            | PASSED / FAILED / NOT ASSESSED                      |
| Browser + shots  | PASSED (files) / ISSUES / NOT ASSESSED — reason     |
| Pushed           | <branch> @ <sha> / NOT PUSHED — reason              |
```

Every row must hold one of its listed values. A step that did not run says
`NOT ASSESSED` with the reason; it is never left blank or written as passed.
