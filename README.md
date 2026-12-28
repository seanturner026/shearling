# shearling

My study workspace: notes in Neovim, with a Claude tutor, the rendered note and the book beside them,
in the [Herdr](https://herdr.dev) desktop app.

- `subjects/`: one folder per subject, with its notes, practice sheets and progress. The tutor starts
  here and follows `subjects/CLAUDE.md`.
- `app/`: the Herdr layout, mods and keys. `just install` copies them into the Herdr app (open it once
  first); then `herdr-app do layout.switch --name shearling`, or cmd-shift-l to cycle layouts.

| Key | Does |
|---|---|
| ctrl-opt-v | focus Neovim |
| ctrl-opt-c | show the tutor |
| ctrl-opt-p | show the rendered note |
| ctrl-opt-b | show the book |
| ctrl-opt-z | zoom the focused pane, and back |

Books aren't in git: put a subject's `book.pdf` in its folder.
