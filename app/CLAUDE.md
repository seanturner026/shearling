# Building the app

The study workspace in the Herdr app. Read `~/.config/herdr-app/AGENTS.md` first. `../subjects/CLAUDE.md`
is for the tutor, not for you: never solve or reveal practice problems, or open `jhanswer.pdf`.

- `just install` copies this into `~/.config/herdr-app` and points it at the main checkout, where the books
  are, even from a worktree. `just check` loads each installed mod once.
- Copies, not symlinks: Herdr doesn't reload a symlinked mod when it changes.
- Only `layout:shearling` keys are added to `keys.json`. Herdr's own layouts and mods stay as they are.

## Layout

- `mods/shearling/tree.js` owns the layout's shape; `layouts/shearling.json` only starts the mod. Herdr
  deletes a terminal's block when its program ends, so the mod rebuilds the tree.
- Blocks show terminals by address (`t3`). By name, a block that loads before its terminal stays dead.
- Terminals are found by name: `shearling-nvim`, `shearling-tutor`.

## State: `.context/` in the main checkout

Git-ignored and safe to lose. Each file has one writer.

| File | Writer | Holds |
|---|---|---|
| `note.json` | `mods/shearling/nvim.lua` | the open note, from the root |
| `nvim.sock` | Neovim | its server socket |

## Trying changes

Use a separate Herdr, never the one in use: set `HERDR_APP_HOME`, `HC_SESSION`, scratch `XDG_*` paths and
`SHEARLING_ROOT` (a copy of the repo with `subjects/`), then open the app from that shell.
