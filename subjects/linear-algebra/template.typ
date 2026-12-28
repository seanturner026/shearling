// Start a note with:
//   #import "../template.typ": *
//   #show: note.with("Title")

#let ihat = $hat(dotless.i)$
#let jhat = $hat(dotless.j)$
#let span = math.op("span")

#let note(title, body) = {
  set document(title: title)
  set page(margin: 2cm, numbering: "1")
  set text(size: 11pt)
  set math.mat(delim: "[")
  set math.vec(delim: "[")
  heading(title)
  body
}
