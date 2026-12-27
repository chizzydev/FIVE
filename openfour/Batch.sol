// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
// Disposable eth_call fixture only. No live funds or cross-chain verification.
interface Core {function buy(address,uint,uint,uint,bytes calldata) external payable; function sell(address,uint,uint,uint,bytes calldata) external;}
interface NFT {function balanceOf(address) external view returns(uint);function tokenOfOwnerByIndex(address,uint) external view returns(uint);function ownerOf(uint) external view returns(address);function setApprovalForAll(address,bool) external;function isApprovedForAll(address,address) external view returns(bool);}
interface Vault {function remainingForSale() external view returns(uint);}
abstract contract Config {
 Core constant core=Core(0xebe7b6C1089D9F72aD07f34E36d898e44E5e27f3);
 address constant token=0xAFf6b971aF8A2CAF111AD18A348b2C373c0aFfFF;
 NFT constant nft=NFT(0x60029343e78E61dDc9c78C6E045647cA055872ec);
 Vault constant vault=Vault(0xd0513A1349434F462C9A68F3b4454E5207714CF9);
 uint constant unit=611050000000000;
}
contract Personal is Config {
 address public immutable owner;
 address immutable round;
 bool spent;
 constructor(address o){round=msg.sender;owner=o;}
 receive() external payable {}
 function onERC721Received(address,address,uint256,bytes calldata) external pure returns(bytes4){return this.onERC721Received.selector;}
 function buy(uint n) external payable {
 require(msg.sender==round&&!spent&&n<=5&&msg.value<=n*unit,"authorization");spent=true;
 core.buy{value:msg.value}(token,n*5e18,msg.value,2,"");
 require(nft.balanceOf(address(this))==n*5,"delivery");
 }
 bool redeemed;
 function exit(uint8 v,bytes32 r,bytes32 s) external {
 bytes32 h=keccak256(abi.encode("FIVE simulation exit one set",block.chainid,address(this),token,owner));
 require(!redeemed&&ecrecover(keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32",h)),v,r,s)==owner,"owner");
 redeemed=true;
 nft.setApprovalForAll(address(core),true);
 core.sell(token,5e18,1,2,"");
 nft.setApprovalForAll(address(core),false);
 payable(owner).transfer(address(this).balance);
 }
}
contract Batch is Config {
 bytes32 pinned;
 Personal[3] accounts;
 bool settled;
 function atomic(uint32[3] calldata n,uint mode) external {
 require(msg.sender==address(this)&&!settled,"single");
 (bool valid,bytes memory terms)=address(core).staticcall(abi.encodeWithSignature("tokens(address)",token));
 require(valid&&keccak256(terms)==(mode==5?bytes32(0):bytes32(0x6165266c90d9d0d740da2a215671bf6ada7f7ece1ba64b4ebd567e6c6e45b736)),"terms");
 require(vault.remainingForSale()>=45e18,"inventory");
 require(keccak256(abi.encode(n))==pinned,"decision");
 settled=true;
 for(uint j;j<3;j++)accounts[j].buy{value:unit*n[j]-(mode==1&&j==2?1:0)+(mode==6&&j==0?1:0)}(n[j]);
 }
 struct Observation {bool ok;bytes errorData;uint gasUsed;uint sold;uint[3] held;uint[3] refunds;uint[] ids;address[3] account;uint proceeds;}
 function test(address[3] memory owners,uint32[3] calldata n,uint mode,uint8 v,bytes32 rr,bytes32 ss) external payable returns(Observation memory r){
 require(block.chainid==56&&msg.value==15*unit);

 for(uint j;j<3;j++){accounts[j]=new Personal(owners[j]);r.account[j]=address(accounts[j]);}
 uint beforeSale=vault.remainingForSale();
 uint gas0=gasleft();
 (r.ok,r.errorData)=address(this).call(abi.encodeCall(this.atomic,(n,mode)));
 r.gasUsed=gas0-gasleft();
 if(r.ok){
 (bool repeat,)=address(this).call(abi.encodeCall(this.atomic,(n,0)));require(!repeat);
 }
 r.ids=new uint[](r.ok?45:0);
 uint k;
 for(uint j;j<3;j++){
 address a=r.account[j];require(accounts[j].owner()==owners[j]);
 uint qty=nft.balanceOf(a);require(qty==(r.ok?5*n[j]:0));
 for(uint z;z<qty;z++){uint id=nft.tokenOfOwnerByIndex(a,z);require(nft.ownerOf(id)==a);r.ids[k++]=id;}
 uint old=owners[j].balance;
 payable(owners[j]).transfer((5-(r.ok?n[j]:0))*unit);r.refunds[j]=owners[j].balance-old;
 }
 require(address(this).balance==0&&nft.balanceOf(address(this))==0);
 if(mode==3||mode==4){
 uint old=owners[0].balance;
 (bool success,)=r.account[0].call(abi.encodeCall(Personal.exit,(v,rr,ss)));
 if(success){(bool again,)=r.account[0].call(abi.encodeCall(Personal.exit,(v,rr,ss)));require(!again);}
 require(success==(mode==3),"access");
 r.proceeds=owners[0].balance-old;
 require(!nft.isApprovedForAll(r.account[0],address(core)));
 }
 for(uint j;j<3;j++)r.held[j]=nft.balanceOf(r.account[j]);
 r.sold=(beforeSale-vault.remainingForSale())/1e18;
 }
}
