const solc=require('solc'),fs=require('fs')
const out=JSON.parse(solc.compile(JSON.stringify({language:'Solidity',sources:{'Batch.sol':{content:fs.readFileSync('openfour/Batch.sol','utf8')}},settings:{optimizer:{enabled:true,runs:200},viaIR:true,evmVersion:'cancun',outputSelection:{'*':{'*':['abi','evm.deployedBytecode.object']}}}})))
if(out.errors)console.error(out.errors)
const {abi,evm}=out.contracts['Batch.sol'].Batch
fs.writeFileSync('openfour/batch.json',JSON.stringify({abi,code:'0x'+evm.deployedBytecode.object}))
