// Start a note with:
//   #import "../template.typ": *
//   #show: note.with("Title")
// In a practice sheet, each problem says where it came from:
//   #problem[book p. 47, One.II.1][Is ... in the span of ...?]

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

#let problems = counter("problem")
#let problem(source, body) = block(breakable: false, above: 2em)[
  #problems.step()
  *#context problems.display()* #h(1fr) #text(size: 9pt, fill: luma(110), source)

  #body
]
