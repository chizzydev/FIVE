require("esbuild").buildSync({
  entryPoints: ["zama/worker.mjs"],
  bundle: true,
  external: ["node:url"],
  platform: "browser",
  format: "esm",
  minify: true,
  outfile: "public/zama-worker.js",
  define: { "process.env.NODE_ENV": '"production"', "process.env.ZAMA_SDK_TELEMETRY": '"off"' },
});
