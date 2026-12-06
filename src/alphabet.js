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
    // F is E without the bottom arm: node `f` and every constraint mentioning it are
    // gone, and "c>d" matches E so the stem stays upright and symmetric rather than
    // leaning into a diagonal.
    links: ["a,b,c,d", "c,e"],
    constraints: {
      position: ["bvc", "cvd", "ave", "c>b", "c>d", "e>a", "d>e", "b>e", "bve", "evd"],
      side: ["b>c,a"],
    },
  },
];
