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
- `themes/shearling.json` is Tokyo Night Moon, like Neovim, so the space around a terminal's text matches it.
  Named after the layout, it isn't offered for others.

## The PDF panes

- One mod, twice: `part: "preview"` and `part: "book"`. Pages are PNGs from poppler, named by content, in
  Herdr's `data/shearling-pdf/`; `image()` can't read anywhere else.
- A new image loads under the old one before replacing it. Swapping outright shows a blank frame.
- A hidden pane doesn't redraw until it's shown.
- tinymist exports as you type. The mod runs `typst compile` only when the PDF is missing or older than the note.
- Herdr's Markdown view doesn't render maths.

## The picker

- `mods/shearling-picker/` lists and chooses; the `shearling` mod acts on it (shared `shearling.pick`), since
  the picker is gone once it closes. It lists only `.typ` and `.md` files and the Retry table, never a PDF.
- `nvim --remote` starts a second Neovim if the first doesn't answer, so `edit()` waits for an answer first.
- A popup is as tall as its content, so its list needs a height.

- It asks Neovim what's open, and closes notes, through the `Shearling` functions in `mods/shearling/nvim.lua`.

## Scrolling from anywhere

cmd-j and the like go to the `shearling` mod, which passes them to what the split shows: a PDF pane, or the
tutor's terminal (`terminal.scroll`). A Markdown note has no scroll position to set, so they skip it.

## State: `.context/` in the main checkout

Git-ignored and safe to lose. Each file has one writer.

| File | Writer | Holds |
|---|---|---|
| `note.json` | `mods/shearling/nvim.lua` | the open note, from the root |
| `book.json` | the book pane (`mods/shearling-pdf/`) | each subject's page, 12.5 being halfway down page 12 |
| `nvim.sock` | Neovim | its server socket |
| `agent.json` | `install.sh` | the terminal comments go to |
| `comments.json` | [`f`](https://github.com/seanturner026/f) | comments not sent yet |

## Trying changes

Use a separate Herdr, never the one in use: set `HERDR_APP_HOME`, `HC_SESSION`, scratch `XDG_*` paths and
`SHEARLING_ROOT` (a copy of the repo with `subjects/`), then open the app from that shell. A window
covered by another isn't painted, so take a `herdr-app shot` before reading sizes from it.
