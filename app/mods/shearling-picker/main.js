// The picker (ctrl-space): problems due for retry, recent notes, then everything else. The shearling
// mod acts on the choice, since this one goes away when it closes.
import { View, div } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { layout, props, run, theme, settings, setShared, closeOverlay, checking, notify } from "herdr";
import { closeNote, gather, newNote, scratchName } from "./rows.js";

const ROW = 30;
const HEAD = 28;
const LIST = 420;
const heightOf = (row) => (row.kind === "head" ? HEAD : ROW);

export default class Picker extends View {
  init(_props, cx) {
    this.rows = [];
    this.at = 0;
    this.scroll = 0;
    this.listHeight = LIST; // less in a short window
    this.input = InputState.new({ placeholder: "Find a note, or name a new one (.md for Markdown)" });
    this.input.on("change", (_e, cx) => {
      this.at = 0;
      this.scroll = 0;
      cx.notify();
    });
    this.input.on("submit", (_e, cx) => this.pick(this.choices()[this.at], cx));
    this.input.focus();
    cx.timer.after(200, () => this.input.focus());
    if (checking()) return;
    this.root = layout().children?.find((node) => node.id === "keys")?.content.props.root;
    cx.spawn((cx) => this.load(cx));
  }

  async load(cx) {
    try {
      Object.assign(this, await gather(this.root));
    } catch (error) {
      notify({ title: "Shearling", body: String(error?.message ?? error), level: "error" });
    }
    cx.notify();
  }

  // Closes the selected note in Neovim. The file stays, and so does its row.
  async closeNote(cx) {
    const row = this.choices()[this.at];
    if (!row?.loaded) return;
    const problem = await closeNote(this.root, row.path);
    if (problem) notify({ title: `Couldn't close ${row.label}`, body: problem, level: "error" });
    await this.load(cx);
  }

  // What's typed filters the list by words, and names the new note.
  shown() {
    if (!this.current) return [];
    const typed = this.input.value().trim();
    const words = typed.toLowerCase().split(/\s+/);
    const matches = this.rows.filter((r) => r.kind !== "head" && words.every((w) => `${r.label} ${r.subject}`.toLowerCase().includes(w)));
    const found = typed ? matches : this.rows;
    const subjects = [this.current, ...this.subjects.filter((s) => s !== this.current)];
    const add = typed
      ? subjects.map((subject) => ({ kind: "new", id: `new-${subject}`, label: `New note “${typed}”`, subject, name: typed }))
      : [{ kind: "scratch", id: "scratch", label: "New scratch note", subject: this.current }];
    return [...found, ...(found.length ? [{ kind: "head", id: "head-new", label: "New" }] : []), ...add];
  }

  choices() {
    return this.shown().filter((row) => row.kind !== "head");
  }

  async pick(row, cx) {
    if (!row) return;
    if (row.kind === "subject" && !row.path) {
      // Nothing to open there yet: its first note needs a name.
      this.current = row.subject;
      this.rows = [];
      this.at = 0;
      this.input.set_value("");
      this.input.focus();
      cx.notify();
      return;
    }
    let choice = { path: row.path };
    if (row.kind === "retry") choice = { retry: row.label, subject: row.subject };
    if (row.kind === "new") choice = await newNote(this.root, row.subject, row.name);
    if (row.kind === "scratch") choice = await newNote(this.root, row.subject, scratchName(row.subject, this.paths));
    if (!choice) return;
    setShared("shearling.pick", choice);
    run("shearling.pick");
    this.close();
  }

  close() {
    closeOverlay(props().overlay);
  }

  move(by, cx) {
    const count = this.choices().length;
    if (count) this.at = (this.at + by + count) % count;
    this.follow = true;
    cx.notify();
  }

  key(event, cx) {
    const by = { down: 1, "ctrl-j": 1, "ctrl-n": 1, up: -1, "ctrl-k": -1, "ctrl-p": -1 }[event.keystroke];
    if (event.keystroke === "escape") this.close();
    else if (by) this.move(by, cx);
    else if (event.keystroke === "ctrl-x") cx.spawn((cx) => this.closeNote(cx));
    else return;
    cx.stop_propagation();
  }

  render() {
    const t = theme();
    const rows = this.shown();
    const selected = this.choices()[this.at];
    let y = 0;
    const tops = rows.map((row) => (y += heightOf(row)) - heightOf(row));
    const height = Math.min(y, this.listHeight, LIST);
    const end = Math.max(0, y - height);
    if (this.follow && selected) {
      const i = rows.findIndex((row) => row.id === selected.id);
      // The first row brings its heading with it.
      const top = this.at === 0 ? 0 : tops[i];
      this.scroll = Math.max(tops[i] + ROW - height, Math.min(this.scroll, top));
      this.follow = false;
    }
    this.scroll = Math.max(0, Math.min(this.scroll, end));

    return v_flex().id("shearling-picker").w_full().min_h(0).p(14).gap(10).bg(t.popover).text_size(13)
      .on_key_down((event, cx) => this.key(event, cx))
      .child(
        h_flex().h(36).flex_none().px(10).items_center().rounded(8).border_1().border_color(t.accent).bg(t.background)
          .child(Input.new(this.input).flex_1().h_full().text_color(t.foreground)),
      )
      .child(
        div().id("shearling-picker-list").relative().h(Math.min(y, LIST)).min_h(0).overflow_hidden()
          .on_size_change((size, cx) => {
            this.listHeight = size.height / settings().zoom;
            cx.notify();
          })
          .on_scroll_wheel((event, cx) => {
            this.scroll -= event.delta.y / settings().zoom;
            cx.notify();
          })
          .children(rows.map((row, i) => ({ row, top: tops[i] - this.scroll }))
            .filter(({ row, top }) => top + heightOf(row) > 0 && top < this.listHeight)
            .map(({ row, top }) => this.row(t, row, row.id === selected?.id).absolute().left(0).right(0).top(top).h(heightOf(row)))),
      )
      .child(div().flex_none().px(10).text_size(11).text_color(t.dim).child("⏎ open · ctrl-x close in Neovim · ○ open there"));
  }

  row(t, row, on) {
    if (row.kind === "head") {
      return div().px(10).pt(9).text_size(11).font_semibold().text_color(t.dim).child(row.label);
    }
    const many = this.subjects.length > 1 && row.kind !== "subject";
    return h_flex().id(row.id).px(10).gap(8).items_center().rounded(6).cursor_pointer()
      .when(on, (el) => el.bg(t.selected))
      .hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => this.pick(row, cx))
      .child(div().w(10).flex_none().text_color(row.kind === "retry" ? t.blocked : t.accent)
        .child(row.kind === "retry" || row.open ? "●" : row.loaded ? "○" : row.kind === "new" || row.kind === "scratch" ? "+" : ""))
      .child(div().flex_1().min_w(0).truncate().text_color(t.foreground).child(row.label))
      .child(div().flex_none().text_size(11).text_color(t.dim).child([many && row.subject, row.side].filter(Boolean).join(" · ")));
  }
}
