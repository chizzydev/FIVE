import { web } from "@zama-fhe/sdk/web";
import { bscTestnet } from "@zama-fhe/sdk/chains";
import { initFhevmEncryptRuntime, setFhevmRuntimeConfig } from "@fhevm/sdk/viem";
setFhevmRuntimeConfig({ singleThread: false, numberOfThreads: 2 });
const client = web({ offloadEncrypt: false, timeout: 300000 }).createRelayer({
  ...bscTestnet,
  network: "https://bsc-testnet.bnbchain.org",
});
let ready,
  stage = () => {},
  proving = false;
const request = self.fetch.bind(self);
self.fetch = (input, init) => {
  if (
    proving &&
    (init?.method || input?.method || "GET").toUpperCase() === "POST" &&
    /input[-_]?proof/i.test(String(input?.url || input))
  ) {
    proving = false;
    stage("Verifying input proof with Zama");
  }
  return request(input, init);
};
function prepare() {
  return (ready ??= (async () => {
    stage("Initializing WASM and fetching public key");
    await Promise.all([
      initFhevmEncryptRuntime().then(() => stage("WASM ready")),
      client.fetchFheEncryptionKeyBytes().then(() => stage("Public key ready")),
    ]);
    stage("Encryption ready");
  })().catch((e) => {
    ready = null;
    throw e;
  }));
}
self.onmessage = async ({ data: m }) => {
  try {
    if (bscTestnet.id !== 97 || !self.crossOriginIsolated) throw Error("Isolation");
    stage = m.progress ? (label) => self.postMessage({ stage: label }) : () => {};
    if (m.warm) {
      await prepare();
      return;
    }
    if (m.handles) {
      stage("Retrieving signed Zama result");
      const { checkSignaturesArgs: a } = await client.decryptPublicValuesWithSignatures({
        encryptedValues: m.handles,
      });
      self.postMessage({ clear: a.abiEncodedCleartexts, proof: a.decryptionProof, handles: a.handlesList });
    } else {
      await prepare();
      stage("Encrypting and building the proof");
      proving = true;
      const a = await client.encryptValues({
        userAddress: m.account,
        contractAddress: m.contract,
        values: m.caps.map((n) => ({ type: "euint32", value: BigInt(n) })),
      });
      proving = false;
      self.postMessage({ inputs: a.encryptedValues, proof: a.inputProof });
    }
  } catch {
    proving = false;
    self.postMessage({
      error: "Zama proof unavailable. Check connectivity and browser support, then retry.",
    });
  }
};
