// PDF pages as images, drawn by poppler. image() only reads inside Herdr's folder, so they go there.
import { exec, appHome } from "herdr";

const FOLDER = "data/shearling-pdf";

async function sh(script, ...args) {
  const r = await exec("sh", ["-c", script, "shearling", ...args]);
  if (r.code !== 0) throw new Error(r.stderr.trim() || "failed");
  return r.stdout.trim();
}

/** The page count, and height over width: { count, ratio }. */
export async function pdfInfo(file) {
  const r = await exec("pdfinfo", [file]);
  const count = Number(/^Pages:\s+(\d+)/m.exec(r.stdout)?.[1]);
  const size = /^Page size:\s+([\d.]+) x ([\d.]+)/m.exec(r.stdout);
  if (r.code !== 0 || !count || !size) throw new Error(r.stderr.trim() || "Couldn't read the PDF");
  return { count, ratio: Number(size[2]) / Number(size[1]) };
}

/** Draws page (from 1), width pixels across. The image is named by its content, so an unchanged
 *  page keeps its path and the pane has nothing to swap. */
export async function drawPage(file, page, width) {
  const script = `
    mkdir -p "$4" && tmp=$(mktemp "$4/.page.XXXXXX") &&
    pdftoppm -f "$2" -l "$2" -singlefile -scale-to-x "$3" -scale-to-y -1 -png "$1" "$tmp" 2>/dev/null &&
    name=$(md5 -q "$tmp.png").png && mv "$tmp.png" "$4/$name" && rm "$tmp" && echo "$name"`;
  return `${FOLDER}/${await sh(script, file, String(page), String(width), `${appHome()}/${FOLDER}`)}`;
}

/** Deletes page images nothing has drawn for a day. */
export function prune() {
  return exec("find", [`${appHome()}/${FOLDER}`, "-type", "f", "-mtime", "+1", "-delete"]).catch(() => null);
}

/** Exports a Typst note, for when tinymist hasn't yet: it only does once you type. */
export async function exportNote(root, note) {
  const script = `
    pdf="\${2%.typ}.pdf"; [ ! -e "$pdf" ] || [ "$2" -nt "$pdf" ] || exit 0
    typst compile --diagnostic-format short --root "$1" "$2"`;
  try {
    await sh(script, root, note);
  } catch (error) {
    // "../notes/a.typ:3:5: error: unclosed delimiter" -> "Line 3: unclosed delimiter"
    const found = /:(\d+):\d+: error: (.*)/.exec(error.message);
    throw found ? new Error(`Line ${found[1]}: ${found[2]}`) : error;
  }
}
