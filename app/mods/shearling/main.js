// Draws nothing: starts Neovim and the tutor, and handles the layout's keys (keys.json).
import { View, div } from "gpui-kit";
import { props, run, hc, exec, appHome, checking, focused, nextCommand, notify, shared, setShared, readTextFile, writeTextFile } from "herdr";
import { NVIM, TUTOR, find, shows, tree } from "./tree.js";

const socketIn = (root) => `${root}/.context/nvim.sock`;

function programs(root) {
  const socket = socketIn(root);
  return {
    [NVIM]: {
      cwd: root,
      // A crash leaves the socket behind, and Neovim won't listen on an existing one.
      before: () => exec("rm", ["-f", socket]),
      argv: ["nvim", "--listen", socket, "-c", `luafile ${appHome()}/mods/shearling/nvim.lua`],
    },
    [TUTOR]: {
      cwd: `${root}/subjects`,
      // --continue fails when there's no conversation yet.
      argv: ["sh", "-c", "claude --continue || exec claude"],
    },
  };
}

export default class Shearling extends View {
  init(_props, cx) {
    if (checking()) return;
    this.root = props().root;
    this.programs = programs(this.root);
    cx.spawn(async () => {
      await this.reported(async () => {
        await this.start(NVIM, TUTOR);
        this.layOut();
        await this.nvim();
      });
      for (;;) {
        const command = await nextCommand();
        await this.reported(() => this[command]?.());
      }
    });
  }

  async reported(work) {
    try {
      await work();
    } catch (error) {
      notify({ title: "Shearling", body: String(error?.message ?? error), level: "error" });
    }
  }

  // Starts those of names that aren't running, so quitting one is undone by its key.
  async start(...names) {
    const live = JSON.parse((await hc(["ls", "--json"])).stdout).terminals;
    this.address = {};
    for (const name of [NVIM, TUTOR]) {
      const address = live.find((t) => t.name === name)?.address;
      if (address) this.address[name] = address;
      else if (names.includes(name)) this.address[name] = await this.launch(name);
    }
    if (!shows(this.address)) this.layOut();
  }

  async launch(name) {
    const { cwd, before, argv } = this.programs[name];
    await before?.();
    const r = await hc(["run", "--bg", "--json", "--no-parent", "--name", name, "--cwd", cwd, "--", ...argv]);
    if (r.code !== 0) throw new Error(r.stderr.trim() || `Couldn't start ${name}`);
    return JSON.parse(r.stdout).address;
  }

  layOut() {
    run("layout.set", { layout: tree(this.root, this.address) });
  }

  async nvim() {
    await this.start(NVIM);
    run("layout.show", { id: "nvim" });
    this.focus(NVIM);
  }

  async tutor() {
    await this.start(TUTOR);
    this.show("tutor");
    this.focus(TUTOR);
  }

  async preview() {
    await this.nvim();
    this.show("preview");
    run("shearling-pdf.shown");
  }

  async book() {
    this.show("book");
    run("shearling-pdf.focus");
  }

  // What the picker chose: a problem to retry, or a file, with its text if it's new.
  async pick() {
    const { retry, subject, path, text } = shared("shearling.pick");
    if (retry) {
      await this.tutor();
      // Not awaited: hc holds it while you have a half-typed message, and other keys must still work.
      this.reported(() => this.tell(`Let's do the ${subject} retry that's due: ${retry}`));
      return;
    }
    if (text) await this.create(`${this.root}/${path}`, text);
    await this.nvim();
    await this.edit(`${this.root}/${path}`);
  }

  async create(file, text) {
    if ((await readTextFile(file)) !== null) return;
    await exec("mkdir", ["-p", file.replace(/\/[^/]*$/, "")]);
    await writeTextFile(file, text, null);
  }

  async edit(file) {
    const server = ["--headless", "--server", socketIn(this.root)];
    // --remote starts another Neovim if this one doesn't answer, so wait until it does.
    for (let tries = 0; ; tries++) {
      const { code } = await exec("nvim", [...server, "--remote-expr", 'execute("stopinsert")'], { timeout: 3000 }).catch(() => ({ code: 1 }));
      if (code === 0) break;
      if (tries === 10) throw new Error("Neovim isn't answering. Is it waiting for a key?");
      await exec("sleep", ["0.3"]);
    }
    const r = await exec("nvim", [...server, "--remote", file], { timeout: 5000 });
    if (r.code !== 0) throw new Error(r.stderr.trim() || "Neovim couldn't open the note");
  }

  async tell(message) {
    const r = await hc(["send", this.address[TUTOR], message]);
    if (r.code !== 0) throw new Error(r.stderr.trim() || "Couldn't reach the tutor");
  }

  focus(name) {
    this.focusedLast = this.address[name];
    // A PDF pane hidden by the same key doesn't draw again, so it can't clear this itself.
    setShared("shearling.pdf-focus", null);
    run("pane.focus", { terminal: this.address[name] });
  }

  show(child) {
    if (find("nvim")) run("layout.show", { id: "nvim" });
    run("layout.show", { id: "side" });
    run("layout.select", { stack: "side", child });
  }

  zoom() {
    if (!find("nvim")) return;
    if (find("side").hidden || find("nvim").hidden) {
      run("layout.show", { id: "side" });
      run("layout.show", { id: "nvim" });
      return;
    }
    // Herdr reports no focus while it has no spaces.
    const at = focused()?.terminal ?? this.focusedLast;
    const onSide = shared("shearling.pdf-focus") || at === this.address[TUTOR];
    run("layout.hide", { id: onSide ? "nvim" : "side" });
  }

  render() {
    return div().size_full();
  }
}
