#import "../template.typ": *
#show: note.with("Typst demo")

Syntax examples to copy from. Delete this file whenever you like.

= Text

*Bold*, _italic_, `code`, and inline maths like $a arrow(v) + b arrow(w)$.

- A bullet
- Another bullet

+ A numbered item
+ Another numbered item

== Vectors and matrices

Spaces inside the dollar signs put the maths on its own line:

$ arrow(v) = vec(3, -2) = 3 ihat - 2 jhat $

$ mat(3, 2; -2, 1) vec(5, 7) = 5 vec(3, -2) + 7 vec(2, 1) = vec(29, -3) $

A general matrix, with dots:

// @typstyle off
$
  A = mat(
    a_11,    a_12,    dots.c,    a_(1n);
    a_21,    a_22,    dots.c,    a_(2n);
    dots.v,  dots.v,  dots.down, dots.v;
    a_(m 1), a_(m 2), dots.c,    a_(m n);
  )
$

== Lining up steps

`&` marks the alignment point and `\` starts a new line:

$
  2x + 6 & = 10 \
      2x & = 4 \
       x & = 2
$

== A system and its augmented matrix

$ cases(x + y = 3, x - y = 1) quad arrow.r.double quad mat(1, 1, 3; 1, -1, 1; augment: #2) $

== Symbols

$
  arrow(v) in RR^2, quad span(arrow(v), arrow(w)), quad arrow(v) dot arrow(w), quad
  sum_(i=1)^n x_i, quad sqrt(x^2 + y^2), quad a/b, quad lambda, theta
$

== A definition box

#block(fill: luma(240), inset: 10pt, radius: 4pt, width: 100%)[
  *Linear combination.* Any vector of the form $a arrow(v) + b arrow(w)$, where $a$ and $b$ are scalars.
]
