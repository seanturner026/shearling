// The layout's shape. It's built here, not in layouts/shearling.json, because Herdr deletes a
// terminal's block from the layout when its program ends.
import { layout } from "herdr";

export const NVIM = "shearling-nvim";
export const TUTOR = "shearling-tutor";
const BLOCK = { [NVIM]: "nvim", [TUTOR]: "tutor" };

export function find(id, node = layout()) {
  return node.id === id ? node : (node.children ?? []).map((c) => find(id, c)).find(Boolean);
}

/** Whether the shown layout has a block for each terminal in address ({ name: "t3" }). */
export function shows(address) {
  return Object.entries(address).every(([name, at]) => find(BLOCK[name])?.content.terminal === at);
}

/** The whole layout for the running terminals, with the sizes and choices made by hand kept. */
export function tree(root, address) {
  const kept = (id) => {
    const { size, hidden } = find(id) ?? {};
    // Without Neovim's block, the split's size includes the share Herdr took from it.
    return { id, ...(size && find("nvim") && { size }), ...(hidden && { hidden }) };
  };
  const terminal = (name) =>
    address[name] ? [{ ...kept(BLOCK[name]), type: "block", content: { terminal: address[name] } }] : [];
  const pdf = (part) => ({ id: part, type: "block", content: { mod: "shearling-pdf", props: { root, part } } });

  const views = [...terminal(TUTOR), pdf("preview"), pdf("book")];
  const active = [find("side")?.active, "tutor", "preview"].find((id) => views.some((v) => v.id === id));
  return {
    id: "root",
    type: "row",
    title: "Shearling",
    theme: layout().theme ?? "shearling",
    movable: false,
    children: [
      { id: "keys", type: "block", size: { px: 1 }, content: { mod: "shearling", props: { root } } },
      {
        id: "panes",
        type: "row",
        divider: { width: 1, color: "border" },
        children: [...terminal(NVIM), { ...kept("side"), type: "stack", active, children: views }],
      },
    ],
  };
}
