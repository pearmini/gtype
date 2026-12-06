// Print the GType spec derived from a line-font character.
//
//   node script/convert.js -c A
//   node script/convert.js --all
//
// All the logic lives in the library; this is only argument handling and output.

import {fromLinefont, convert} from "../src/convert/fromLinefont.js";
import {linefont} from "../src/convert/linefont.js";

function usage() {
  console.error("Usage: node script/convert.js -c <character>");
  console.error("       node script/convert.js --all");
  console.error("Example: node script/convert.js -c A");
}

function main(argv) {
  const args = argv.slice(2);

  if (args.includes("--all")) {
    console.log(JSON.stringify(convert(linefont), null, 2));
    return 0;
  }

  const flag = args.indexOf("-c");
  const character = flag >= 0 ? args[flag + 1] : undefined;

  if (character === undefined) {
    usage();
    return 1;
  }

  const source = linefont.find((item) => item.name === character);
  if (!source) {
    console.error(`Character "${character}" not found in the line font.`);
    return 1;
  }

  console.log(JSON.stringify(fromLinefont(source), null, 2));
  return 0;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  process.exit(main(process.argv));
}
