import { View, div } from "gpui-kit";
import { props, theme } from "herdr";

export default class Pdf extends View {
  render() {
    const t = theme();
    return div().size_full().flex().items_center().justify_center().bg(t.background).text_color(t.dim)
      .child(props()?.part === "book" ? "The book goes here" : "The rendered note goes here");
  }
}
