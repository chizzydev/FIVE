require("fs").cpSync("node_modules/tfhe", "public/tfhe", { recursive: true });

require("./contracts/compile.cjs");
require("./contracts/separate.cjs");
require("./openfour/compile.cjs");
require("./zama/build.cjs");
