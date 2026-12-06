// GType: a graph representation for typefaces.
//
// A letter is a graph of points plus ordering constraints between them, so every
// coordinate assignment satisfying those constraints is a valid variant of that letter.
// This library turns a spec into geometry; it never draws.
//
// Conventions, which read backwards from the operators and are worth stating once:
//   "a>b"  =>  x_a < x_b   (a is to the LEFT of b)
//   "avb"  =>  y_a < y_b   (a is ABOVE b, with y growing downward on screen)
//   "c>b,d" => point c lies on the left of the directed line b -> d

export {glyph, glyphs, placers} from "./glyph.js";
export {normalizePoints} from "./normalize.js";
export {preprocessSpec} from "./spec/preprocess.js";
export {parseConstraint, inferConstraints} from "./spec/constraints.js";
export {pointsByConstraints} from "./placers/greedy.js";
export {toLeft, pointInPolygon, randomPointInPolygon} from "./geometry.js";
export {alphabet} from "./alphabet.js";
