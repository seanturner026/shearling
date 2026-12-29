# shearling

My study workspace: notes in Neovim, with a Claude tutor, the rendered note and the book beside them,
in the [Herdr](https://herdr.dev) desktop app.

- `subjects/`: one folder per subject, with its notes, practice sheets and progress. The tutor starts
  here and follows `subjects/CLAUDE.md`.
- `app/`: the Herdr layout, mods and keys. `just install` copies them into the Herdr app (open it once
  first); then `herdr-app do layout.switch --name shearling`, or cmd-shift-l to cycle layouts.

| Key | Does |
|---|---|
| ctrl-space | picker: problems due for retry, notes, subjects; again closes it |
| cmd-e | jump between Neovim and the split |
| cmd-1 / cmd-2 / cmd-3 | the split shows the tutor, the rendered note, or the book |
| cmd-j / cmd-k | scroll the split without leaving Neovim |
| cmd-shift-j / cmd-shift-k | next or previous page there |
| ctrl-opt-v | focus Neovim |
| ctrl-opt-c | show the tutor |
| ctrl-opt-p | show the rendered note, and stay in Neovim |
| ctrl-opt-b | show the book, on the page you left |
| ctrl-opt-z | zoom the focused pane, and back |

In the picker, type to filter. A name that isn't there yet becomes a new note, in Typst, or Markdown if it
ends in `.md`. A new scratch note plus ctrl-opt-z is a closed book: nothing else on screen. Picking a retry
asks the tutor for that problem. ctrl-x closes a note in Neovim and keeps the file; `○` marks the open ones.
To delete or rename files, use oil in Neovim (`-`).

Ask the tutor for practice and it writes a problem sheet to `practice/`, which the picker lists. Work on
paper, then type your answers to the tutor or drop in a photo.

Comments for the tutor are [`f`](https://github.com/seanturner026/f)'s: `<leader>pc` on a line or selection,
`<leader>ps` to send them all, `<leader>pp` to jump to or delete one. They never go in the note itself.

Books aren't in git: put a subject's `book.pdf` in its folder.

In the book, or the note once clicked: j/k scroll, space and shift-space (or l/h) turn pages, ctrl-d/ctrl-u
go half a screen, `12G` goes to page 12, `g` to the start.

Needs Neovim with `tinymist` (`exportPdf = "onType"`), `typst`, `poppler`, `jq` and `just`.
