# Godot + Tripo with Claude Code — setup guide

Goal: Claude Code on your PC drives the **Godot editor** (scenes, nodes, scripts, running the game) and generates **3D models with Tripo** (text or image → textured, rigged model), and you can open and change everything yourself in Godot.

Everything below runs **on your Windows PC**, in Claude Code there, not in a cloud session. Total time: about 20 minutes.

---

## 1. Install the basics (once)

1. **Node.js 20 or later** — https://nodejs.org (LTS). Check in PowerShell:
   ```powershell
   node -v
   ```
2. **Godot 4.x (standard, not .NET)** — https://godotengine.org/download. It's a single `.exe`. Put it somewhere permanent, for example:
   ```
   C:\Godot\Godot_v4-stable_win64.exe
   ```
   Note the exact file name: you need its full path in step 2.
3. **Claude Code** on your PC — if `claude --version` doesn't work in PowerShell, install it from https://claude.com/claude-code.

If PowerShell says "running scripts is disabled", run this once (no admin needed), then reopen PowerShell:
```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

## 2. Connect Godot to Claude Code

In PowerShell, replace the path with your Godot `.exe`:

```powershell
claude mcp add godot --scope user -e GODOT_PATH="C:\Godot\Godot_v4-stable_win64.exe" -- cmd /c npx @coding-solo/godot-mcp
```

- `--scope user` makes it available in every project.
- `cmd /c` is needed on Windows for servers started with `npx`.

Check it:
```powershell
claude mcp list
```
`godot` should show as connected. Inside Claude Code, `/mcp` shows its tools: launch the editor, run the project, read debug output and errors, create scenes, add nodes, load sprites, save scenes, and more.

Want deeper control later (157 tools: editing node properties, signals, animation, physics)? Swap in the bigger server:
```powershell
claude mcp remove godot
claude mcp add godot --scope user -e GODOT_PATH="C:\Godot\Godot_v4-stable_win64.exe" -- cmd /c npx --yes @tugcantopaloglu/godot-mcp@latest
```

## 3. Connect Tripo

Tripo's recommended route for Claude Code is its **CLI**: Claude runs `tripo` commands for you.

```powershell
npm install -g tripo-cli
tripo login --region ov
tripo doctor
```

- `tripo login` opens your browser. Check that the code in the browser matches the one in the terminal, then approve. **Never paste your API key into a chat.**
- `tripo doctor` checks sign-in, network and balance.
- **Credits:** your Tripo account currently has 0 credits. Generation, texturing, rigging and some conversions cost credits, so top up at https://developers.tripo3d.ai first.

Try it:
```powershell
tripo make "a low poly armored scout with a flashlight, game character" --then 'texture,rig'
tripo view '@last'
```
Downloads are `.glb` files, which Godot imports directly.

## 4. Make the game project

```powershell
mkdir C:\Games\Blackout3D
cd C:\Games\Blackout3D
claude
```

Then give Claude this first message:

> Create a Godot 4 project in this folder for a top-down shooter called Blackout. 3D scene, orthographic camera looking down at about 60°, dark building interior. The player carries a SpotLight3D flashlight with real shadows; everything outside the light stays dark. Use Tripo CLI to generate the player and guard characters as textured, rigged GLB models and put them in `assets/models/`. Set up WASD movement, mouse aim and shooting. Launch the editor when done so I can see it, then run the project and fix any errors from the debug output.

Why 3D with a top-down camera: real dynamic lights and shadows from every flashlight, plus Tripo's 3D models. That's the visual jump a flat 2D page can't give.

Add a `CLAUDE.md` in the project folder so every session knows the rules, for example:

```markdown
# Blackout 3D
- Godot 4, GDScript only. Scenes in scenes/, scripts in scripts/, models in assets/models/.
- After any change: run the project with the godot MCP and fix errors from get_debug_output.
- Generate 3D assets with the tripo CLI (textured + rigged GLB). Ask before spending more than 10 credits in one go.
- Modes: free for all and stealth run. Weapons: carbine, SMG, shotgun, marksman rifle, suppressed pistol.
```

## 5. Daily loop

1. Open Godot yourself whenever you like (or ask Claude to launch it) and change anything: lights, materials, layout, UI themes.
2. Ask Claude for the next change; it edits scenes and scripts, runs the game, reads the errors and fixes them.
3. Ask for new assets ("make a heavy guard with a riot shield, rigged") and Claude generates them with Tripo and drops them in.
4. Commit when it plays well: `git init` once, then ask Claude to commit.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `godot` not listed in `claude mcp list` | Re-run the add command from step 2; check the `.exe` path is exact and quoted. |
| Godot server listed but fails | Run `node -v` (needs 18+), then restart Claude Code. |
| `tripo` not found | Reopen PowerShell after `npm install -g`; check `npm -v`. |
| Tripo sign-in didn't finish | Run `tripo login --region ov` again and approve only after the codes match. |
| Tripo says insufficient balance | Top up credits at developers.tripo3d.ai. |

## Optional: work from your phone too

To drive this PC from Claude on your phone, turn on Remote Control in the Claude desktop app on the PC (**Settings → Claude Code → Remote Control**). Add `C:\Games\Blackout3D` as a folder and allow cloud sessions to use it. Your current list only has folders cloud sessions can't use (for example `System32`), so add a normal project folder.

---

Sources: [Coding-Solo/godot-mcp](https://github.com/Coding-Solo/godot-mcp), [tugcantopaloglu/godot-mcp](https://github.com/tugcantopaloglu/godot-mcp), [Tripo CLI docs](https://developers.tripo3d.ai/en/docs/cli), [Tripo MCP](https://developers.tripo3d.ai/en/mcp).
