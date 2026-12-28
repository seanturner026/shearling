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
| ctrl-opt-p | show the rendered note, and stay in Neovim |
| ctrl-opt-b | show the book, on the page you left |
| ctrl-opt-z | zoom the focused pane, and back |

Books aren't in git: put a subject's `book.pdf` in its folder.

In the book, or the note once clicked: j/k scroll, space and shift-space (or l/h) turn pages, ctrl-d/ctrl-u
go half a screen, `12G` goes to page 12, `g` to the start.

Needs Neovim with `tinymist` (`exportPdf = "onType"`), `typst`, `poppler`, `jq` and `just`.
