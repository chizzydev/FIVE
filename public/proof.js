// Start the module load before a wallet submits a limit. The queue lives only in this worker.
const pending=[]
self.onmessage=e=>pending.push(e)
self.postMessage({stage:"Loading Zama SDK"})
import("/zama-worker.js").then(()=>{
 self.postMessage({stage:"SDK loaded"})
 for(const m of pending)self.onmessage(m)
 pending.length=0
}).catch(()=>self.postMessage({error:"Could not load the Zama worker. Retry online."}))
