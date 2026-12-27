import init, { TfheConfigBuilder, TfheClientKey, FheUint32 } from "./tfhe/tfhe.js";
onmessage = async ({ data: { slot, caps, slots, clear } }) => {
  try {
    const db = await new Promise((ok, fail) => {
      const r = indexedDB.open("five-sealed", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("sealed");
      r.onsuccess = () => ok(r.result);
      r.onerror = fail;
    });
    const op = (fn) =>
      new Promise((ok, fail) => {
        const tx = db.transaction("sealed", "readwrite"),
          r = fn(tx.objectStore("sealed"));
        tx.oncomplete = () => ok(r.result);
        tx.onabort = fail;
      });
    if (clear) {
      for (const s of slots) await op((o) => o.delete(s));
      postMessage(true);
      return;
    }
    await init();
    if (caps) {
      const key = TfheClientKey.generate(TfheConfigBuilder.default().build());
      const boxes = caps.map((x) => FheUint32.encrypt_with_client_key(x, key).serialize());
      await op((o) => o.put({ key: key.serialize(), boxes }, slot));
      postMessage(boxes.map((b) => b.length));
    } else {
      const results = [];
      for (const s of slots) {
        const r = await op((o) => o.get(s)),
          k = TfheClientKey.deserialize(r.key);
        results.push(r.boxes.map((b) => FheUint32.deserialize(b).decrypt(k)));
      }
      postMessage(results);
    }
  } catch {
    postMessage(null);
  }
};
