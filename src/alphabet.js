// Hand-authored letter specs.
//
// `nodes` are point ids, `links` are polylines through them (the strokes), and
// `constraints` say how the points may be ordered. See ./index.js for what the
// operators mean — note they read backwards: "a>b" means a is to the LEFT of b.

export const alphabet = [
  {
    name: "A",
    nodes: ["a", "b", "c", "d", "e"],
    links: ["d,e,a,b,c", "e,b"],
    constraints: {
      position: ["avb", "ave", "bvc", "evd", "b>c", "d>e", "evc", "a>b", "e>a", "bvd"],
    },
  },
  {
    name: "B",
    nodes: ["a", "b", "c", "d", "e", "f", "g"],
    links: ["a,b,c,d,e,f,g,d,a"],
    constraints: {
      position: ["avb", "bvc", "d>c", "cvd", "dve", "evf", "fvg", "d>g", "a>c", "g>e", "c>b", "e>f"],
      side: ["c>b,d", "e>d,f"],
    },
  },
  {
    name: "C",
    nodes: ["a", "b", "c", "d"],
    links: ["a,b,c,d"],
    constraints: {
      position: ["b>a", "bvc", "c>d", "avd", "c>a", "b>d"],
      side: ["c>d,b", "d>a,c", "a>b,d", "b>c,a"],
    },
  },
  {
    name: "D",
    nodes: ["a", "b", "c", "d", "e"],
    links: ["a,b,c,d,e,a"],
    constraints: {
      position: ["a>b", "b>c", "bvc", "cvd", "d>c", "e>d", "e>b", "a>d", "avb", "dve"],
      side: ["b>a,c", "d>c,e"],
    },
  },
  {
    name: "E",
    nodes: ["a", "b", "c", "d", "e", "f"],
    links: ["a,b,c,d,f", "c,e"],
    constraints: {
      position: ["bvc", "cvd", "ave", "evf", "c>b", "c>d", "e>a", "e>f", "d>e", "b>e", "bve", "evd"],
      side: ["b>c,a", "d>f,c"],
    },
  },
  {
    name: "F",
    nodes: ["a", "b", "c", "d", "e"],
    // F is E without the bottom arm, so `f` does not belong in these links either --
    // every constraint mentioning it is gone.
    //
    // Note this is not only E minus `f`: E's "c>d" is "d>c" here, which reverses c and d
    // on the x axis. E's stem comes out symmetric (c=0.00, b=d=0.33) while F's is a
    // monotone staircase (d=0.00, c=0.25, b=0.50), i.e. a leaning diagonal rather than an
    // upright stem. It also makes "d>e" redundant, which is where F's warning comes from.
    // Left as authored; flip it to "c>d" to mirror E.
    links: ["a,b,c,d", "c,e"],
    constraints: {
      position: ["bvc", "cvd", "ave", "c>b", "d>c", "e>a", "d>e", "b>e", "bve", "evd"],
      side: ["b>c,a"],
    },
  },
];
