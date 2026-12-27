const fs = require("node:fs"),
  solc = require("solc");
const file = "contracts/Separate97.sol";
const input = {
  language: "Solidity",
  sources: { [file]: { content: fs.readFileSync(file, "utf8") } },
  settings: {
    optimizer: { enabled: true, runs: 200 },
    viaIR: true,
    evmVersion: "cancun",
    outputSelection: {
      "*": { "*": ["abi", "evm.bytecode.object", "evm.deployedBytecode.object", "storageLayout"] },
    },
  },
};
const out = JSON.parse(
  solc.compile(JSON.stringify(input), {
    import: (path) => ({ contents: fs.readFileSync("node_modules/" + path, "utf8") }),
  }),
);
for (const e of out.errors || []) console.error(e.formattedMessage);
const { abi, evm, storageLayout } = out.contracts[file].Separate97;
fs.mkdirSync("live", { recursive: true });
fs.writeFileSync(
  "live/separate.json",
  JSON.stringify({
    compiler: solc.version(),
    abi,
    bytecode: "0x" + evm.bytecode.object,
    runtime: "0x" + evm.deployedBytecode.object,
  }),
);
console.log("Separate97", solc.version(), evm.deployedBytecode.object.length / 2, "bytes");
if (process.argv.includes("--layout")) console.log(JSON.stringify(storageLayout));
