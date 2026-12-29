// What the picker lists, read from the subjects' folders and progress.md files. Only notes, practice
// sheets and the Retry table: never a PDF, so never the answers.
import { exec, readTextFile } from "herdr";

const RECENT = 5;
const DAY = 86400;

const stem = (path) => path.replace(/^.*\//, "").replace(/\.\w+$/, "");
const pad = (n) => String(n).padStart(2, "0");

export const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** progress.md's Retry table as [{ problem, next }], columns found by their titles. */
export function retries(markdown) {
  const section = markdown.split(/^## +/m).find((s) => /^Retry\s*$/m.test(s.split("\n")[0])) ?? "";
  const [head, , ...body] = section
    .split("\n")
    .filter((line) => line.trim().startsWith("|"))
    .map((line) => line.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((cell) => cell.trim().replaceAll("\\|", "|")));
  const problem = head?.indexOf("Problem");
  const next = head?.indexOf("Next retry");
  return body.map((cells) => ({ problem: cells[problem], next: cells[next] })).filter((r) => r.problem && r.next);
}

function ago(seconds) {
  const days = Math.floor(seconds / DAY);
  if (seconds < 3600) return "just now";
  if (days < 1) return `${Math.floor(seconds / 3600)}h ago`;
  return days < 14 ? `${days}d ago` : `${Math.floor(days / 7)}w ago`;
}

function late(next, today) {
  const days = Math.round((Date.parse(today) - Date.parse(next)) / DAY / 1000);
  return days > 0 ? `${days}d overdue` : "due today";
}

async function files(root) {
  // macOS's own stat: GNU's, if first on the PATH, takes other flags.
  const { stdout } = await exec("find", [
    "subjects", "-type", "f", "(", "-path", "subjects/*/notes/*", "-o", "-path", "subjects/*/practice/*", ")",
    "(", "-name", "*.typ", "-o", "-name", "*.md", ")", "-exec", "/usr/bin/stat", "-f", "%m %N", "{}", "+",
  ], { cwd: root });
  return stdout.split("\n").filter(Boolean).map((line) => {
    const [, edited, path] = line.match(/^(\d+) (.*)$/);
    const [, subject, folder] = path.split("/");
    return { path, subject, folder, edited: Number(edited) };
  }).sort((a, b) => b.edited - a.edited);
}

/** Evaluates a Vimscript expression in the running Neovim, or null if it doesn't answer. */
async function ask(root, expr) {
  const server = ["--headless", "--server", `${root}/.context/nvim.sock`];
  const r = await exec("nvim", [...server, "--remote-expr", expr], { timeout: 2000 }).catch(() => null);
  return r?.code === 0 ? r.stdout.trim() : null;
}

/** Closes a note in Neovim; the file stays. Returns why it couldn't, or "". */
export async function closeNote(root, path) {
  const answer = await ask(root, `v:lua.Shearling.close('${path.replaceAll("'", "''")}')`);
  return answer ?? "Neovim isn't answering";
}

/** { rows, subjects, current, paths }: due retries, recent notes, then everything else. */
export async function gather(root, now = new Date()) {
  const [all, dirs, saved, buffers] = await Promise.all([
    files(root),
    exec("find", ["subjects", "-mindepth", "1", "-maxdepth", "1", "-type", "d"], { cwd: root }),
    readTextFile(`${root}/.context/note.json`),
    ask(root, "v:lua.Shearling.open_notes()"),
  ]);
  const open = saved && JSON.parse(saved).note;
  const loaded = buffers ? JSON.parse(buffers) : [open];
  const subjects = dirs.stdout.split("\n").filter(Boolean).map((dir) => dir.split("/")[1]).sort();
  const current = subjects.find((s) => s === open?.split("/")[1]) ?? subjects[0];
  const today = isoDate(now);

  const due = (await Promise.all(subjects.map(async (subject) =>
    retries((await readTextFile(`${root}/subjects/${subject}/progress.md`)) ?? "")
      .filter((r) => r.next <= today)
      .map((r) => ({ kind: "retry", id: `retry-${subject}-${r.problem}`, label: r.problem, subject, next: r.next, side: late(r.next, today) })),
  ))).flat().sort((a, b) => a.next.localeCompare(b.next));

  const file = (f) => ({
    kind: "file", id: f.path, label: stem(f.path), subject: f.subject, path: f.path,
    loaded: loaded.includes(f.path), open: f.path === open && loaded.includes(f.path),
    side: ago(now.getTime() / 1000 - f.edited),
  });
  const notes = all.filter((f) => f.folder === "notes");
  const sheets = all.filter((f) => f.folder === "practice");
  const section = (title, rows) => (rows.length ? [{ kind: "head", id: `head-${title}`, label: title }, ...rows] : []);
  return {
    subjects,
    current,
    paths: all.map((f) => f.path),
    rows: [
      ...section("Due for retry", due),
      ...section("Recent notes", notes.slice(0, RECENT).map(file)),
      ...section("Practice sheets", sheets.map(file)),
      ...section("Older notes", notes.slice(RECENT).map(file)),
      ...section("Other subjects", subjects.filter((s) => s !== current).map((subject) => (
        { kind: "subject", id: `subject-${subject}`, label: subject, subject, path: notes.find((f) => f.subject === subject)?.path }
      ))),
    ],
  };
}

/** The file a new note called name goes in: { path, text }. A name ending in .md makes it Markdown. */
export async function newNote(root, subject, name) {
  const markdown = /\.md$/i.test(name);
  const title = name.replace(/\.(md|typ)$/i, "").trim();
  const slug = title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
  if (!slug) return null;
  const path = `subjects/${subject}/notes/${slug}.${markdown ? "md" : "typ"}`;
  if (markdown) return { path, text: `# ${title}\n\n` };
  const template = await readTextFile(`${root}/subjects/${subject}/template.typ`);
  const quoted = title.replace(/[\\"]/g, "\\$&");
  return {
    path,
    text: template === null ? `= ${title}\n\n` : `#import "../template.typ": *\n#show: note.with("${quoted}")\n\n`,
  };
}

/** A name for a scratch note that isn't taken: "scratch 2026-12-28", then "... 2". */
export function scratchName(subject, paths, now = new Date()) {
  const base = `scratch ${isoDate(now)}`;
  const taken = (name) => paths.includes(`subjects/${subject}/notes/${name.replaceAll(" ", "-")}.typ`);
  let name = base;
  for (let n = 2; taken(name); n++) name = `${base} ${n}`;
  return name;
}
