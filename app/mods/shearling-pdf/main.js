// The rendered note (part: "preview") or the open subject's book (part: "book"), pages one under
// the other. props: { root, part }.
import { View, div, image } from "gpui-kit";
import { TextView } from "gpui-base";
import { props, theme, settings, layout, checking, exec, readTextFile, writeTextFile, watchFolder, setShared, shared, nextCommand } from "herdr";
import { pdfInfo, drawPage, exportNote, prune } from "./pdf.js";

const GAP = 12;
const MAX_WIDTH = 1000;
const SWAP_MS = 200;

// The shearling mod's scroll keys, as the ones this pane takes when it has the keyboard.
const SCROLL = { down: "j", up: "k", next: "space", prev: "shift-space" };

const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

export default class Pdf extends View {
  init(_props, cx) {
    this.handle = cx.focus_handle();
    this.size = { width: 640, height: 780 };
    this.pages = new Map(); // page number -> image paths, the newest last
    this.at = 1; // the page at the top, 1.5 being halfway down page 1
    this.count = "";
    if (checking()) return;
    const { root, part } = props();
    this.root = root;
    this.part = part;
    prune();
    cx.spawn((cx) => this.follow(cx));
    cx.spawn(async (cx) => {
      for (;;) {
        const command = await nextCommand();
        if (command === "focus") this.handle.focus();
        if (command === "shown" || command === "focus") this.refresh(cx);
        if (SCROLL[command]) this.key({ keystroke: SCROLL[command] }, cx);
        cx.notify();
      }
    });
  }

  // Each watch starts before the read it follows, so a change in between isn't missed.
  async follow(cx) {
    for (;;) {
      const change = watchFolder(`${this.root}/.context`);
      await this.openNote(cx);
      await change;
    }
  }

  async followFile(source, cx) {
    const turn = (this.following = {});
    this.change?.cancel();
    while (turn === this.following) {
      this.change = watchFolder(source.replace(/\/[^/]*$/, ""));
      this.stale = true;
      this.refresh(cx);
      await this.change;
    }
  }

  async openNote(cx) {
    const saved = await readTextFile(`${this.root}/.context/note.json`);
    const note = saved && JSON.parse(saved).note;
    if (!note || note === this.note) return;
    this.note = note;
    const subject = note.split("/")[1];
    if (this.part === "preview") {
      this.show(`${this.root}/${note}`, 1);
      cx.spawn((cx) => this.followFile(this.source, cx));
    } else if (subject !== this.subject) {
      this.subject = subject;
      this.show(`${this.root}/subjects/${subject}/book.pdf`, (await this.bookPages())[subject] ?? 1);
      this.refresh(cx);
    }
  }

  async bookPages() {
    this.saved = await readTextFile(`${this.root}/.context/book.json`);
    return this.saved ? JSON.parse(this.saved) : {};
  }

  show(source, at) {
    this.source = source;
    this.at = at;
    this.pages = new Map();
    this.doc = this.markdown = this.error = null;
    this.stale = true;
  }

  isShown() {
    const panes = layout().children?.find((node) => node.id === "panes");
    const side = panes?.children.find((node) => node.id === "side");
    return side?.active === this.part && !side.hidden;
  }

  // Brings the pane up to date, one run at a time. A hidden pane waits until it's shown.
  refresh(cx) {
    if (!this.source || !this.isShown()) return;
    this.again = true;
    if (this.running) return;
    this.running = true;
    cx.spawn(async (cx) => {
      while (this.again) {
        this.again = false;
        const source = this.source;
        try {
          await this.load(source, cx);
        } catch (error) {
          // A PDF caught half-written keeps the old pages; its next change reloads it.
          this.stale = true;
          if (source === this.source && !this.doc) this.error = await this.explain(source, error);
        }
        cx.notify();
      }
      this.running = false;
    });
  }

  async explain(source, error) {
    const { code } = await exec("test", ["-e", source]);
    if (code !== 0 && this.part === "book") return `No book.pdf in subjects/${this.subject}`;
    return String(error?.message ?? error);
  }

  async load(source, cx) {
    if (source.endsWith(".md")) {
      this.markdown = (await readTextFile(source)) ?? "";
      return;
    }
    const redraw = this.stale;
    this.stale = false;
    const pdf = source.replace(/\.typ$/, ".pdf");
    if (redraw) {
      if (pdf !== source) await exportNote(this.root, source);
      const doc = await pdfInfo(pdf);
      if (source !== this.source) return;
      this.doc = doc;
      this.error = null;
      this.move(this.at);
    }
    const width = this.pageWidth() > 700 ? 2000 : 1400;
    const [first, last] = this.visible();
    const wanted = [];
    for (let n = Math.max(1, first - 1); n <= Math.min(this.doc.count, last + 1); n++) {
      if (redraw || this.pages.get(n)?.width !== width) wanted.push(n);
    }
    await Promise.all(wanted.map(async (n) => {
      const path = await drawPage(pdf, n, width);
      if (source === this.source) this.swap(n, path, width, cx);
    }));
    for (const n of this.pages.keys()) {
      const outdated = redraw && !wanted.includes(n);
      if (outdated || n < first - 3 || n > last + 3) this.pages.delete(n);
    }
  }

  // The new image loads under the old one, which goes once it has: replacing it outright flickers.
  swap(n, path, width, cx) {
    const old = this.pages.get(n)?.paths.at(-1);
    this.pages.set(n, { width, paths: old && old !== path ? [old, path] : [path] });
    cx.notify();
    cx.timer.after(SWAP_MS, (cx) => {
      const page = this.pages.get(n);
      if (page?.paths.length > 1 && page.paths.at(-1) === path) {
        this.pages.set(n, { width, paths: [path] });
        cx.notify();
      }
    });
  }

  pageWidth() {
    return Math.min(this.size.width, MAX_WIDTH);
  }

  // From the top of one page to the top of the next.
  step() {
    return this.pageWidth() * this.doc.ratio + GAP;
  }

  visible() {
    const last = Math.floor(this.at + this.size.height / this.step());
    return [Math.floor(this.at), Math.min(this.doc.count, last)];
  }

  move(at) {
    const end = this.doc.count + 1 - this.size.height / this.step();
    this.at = clamp(at, 1, Math.max(1, end));
  }

  go(at, cx) {
    if (!this.doc) return;
    this.move(at);
    this.refresh(cx);
    if (this.part === "book") this.keepPage(cx);
    cx.notify();
  }

  // Saves the book's page once scrolling pauses. This pane is book.json's only writer.
  keepPage(cx) {
    const turn = (this.turn = (this.turn ?? 0) + 1);
    cx.timer.after(500, (cx) => {
      if (turn !== this.turn) return;
      cx.spawn(async () => {
        const pages = { ...(await this.bookPages()), [this.subject]: Math.round(this.at * 100) / 100 };
        await writeTextFile(`${this.root}/.context/book.json`, `${JSON.stringify(pages)}\n`, this.saved);
      });
    });
  }

  key(event, cx) {
    const key = event.keystroke;
    const page = Math.floor(this.at + 0.01);
    const screen = this.doc ? this.size.height / this.step() : 1;
    if (/^\d$/.test(key) && (this.count || key !== "0")) {
      this.count += key;
      cx.notify();
      return true;
    }
    const count = Number(this.count) || null;
    this.count = "";
    const to = {
      j: this.at + 0.1 * (count ?? 1), down: this.at + 0.1 * (count ?? 1),
      k: this.at - 0.1 * (count ?? 1), up: this.at - 0.1 * (count ?? 1),
      "ctrl-d": this.at + screen / 2, "ctrl-u": this.at - screen / 2,
      space: page + (count ?? 1), pagedown: page + (count ?? 1), l: page + (count ?? 1), right: page + (count ?? 1),
      "shift-space": page - (count ?? 1), pageup: page - (count ?? 1), h: page - (count ?? 1), left: page - (count ?? 1),
      g: count ?? 1, "shift-g": count ?? Infinity, enter: count ?? this.at,
    }[key];
    cx.notify();
    if (to === undefined) return false;
    this.go(to, cx);
    return true;
  }

  render() {
    const t = theme();
    const focused = this.handle.is_focused();
    if (this.part && (shared("shearling.pdf-focus") === this.part) !== focused) {
      if (focused) setShared("shearling.pdf-focus", this.part);
      else if (shared("shearling.pdf-focus") === this.part) setShared("shearling.pdf-focus", null);
    }
    return div().id(`shearling-${this.part}`).size_full().relative().overflow_hidden().bg(t.canvas)
      .track_focus(this.handle)
      .on_mouse_down("left", () => this.handle.focus())
      .on_key_down((event, cx) => { if (this.key(event, cx)) cx.stop_propagation(); })
      .on_scroll_wheel((event, cx) => {
        if (this.doc) this.go(this.at - event.delta.y / settings().zoom / this.step(), cx);
      })
      .on_size_change((size, cx) => {
        this.size = { width: size.width / settings().zoom, height: size.height / settings().zoom };
        if (this.doc) this.go(this.at, cx);
        else cx.notify();
      })
      .children(this.markdown != null ? [this.markdownBody(t)] : this.doc ? this.pagesBody(t) : [this.message(t)]);
  }

  message(t) {
    const text = this.error ?? (this.source ? "Loading…" : "Open a note first");
    return div().size_full().flex().items_center().justify_center().p(24).text_color(this.error ? t.ansi1 : t.dim)
      .child(div().min_w(0).max_w(480).text_center().child(text));
  }

  markdownBody(t) {
    return div().id("shearling-markdown").size_full().overflow_y_scrollbar().p(24).text_color(t.foreground)
      .child(TextView.markdown("shearling-markdown-text", this.markdown));
  }

  pagesBody(t) {
    const width = this.pageWidth();
    const height = width * this.doc.ratio;
    const left = (this.size.width - width) / 2;
    const [first, last] = this.visible();
    const body = [];
    for (let n = first; n <= last; n++) {
      const place = (el) => el.absolute().left(0).top(0).w(width).h(height);
      body.push(
        div().id(`page-${n}`).absolute().left(left).top((n - this.at) * this.step()).w(width).h(height).bg("#ffffff")
          .children((this.pages.get(n)?.paths ?? []).toReversed().map((path) => place(image(path)).id(path))),
      );
    }
    body.push(
      div().absolute().right(12).bottom(8).px(6).rounded(4).bg(t.popover).text_size(11).text_color(t.dim)
        .child(this.count ? `go to ${this.count}` : `${first} / ${this.doc.count}`),
    );
    return body;
  }
}
