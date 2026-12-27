// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;
import "@fhevm/solidity/lib/FHE.sol";

/// @notice One BSC testnet round. Public mock inventory only. No privileged operations.
contract Separate97 {
    uint256 public constant LOCK = 3030 gwei * 1e3;
    uint256 public constant PRICE_A = 1010 gwei * 1e3;
    uint256 public constant PRICE_B = 606 gwei * 1e3;
    bytes32 public constant POLICY = keccak256("FIVE/97/v2:direct;separate-creator-and-recipient;30/50 pieces;5 per set;6/10 sets;caps 3/5;B first;cyclic seats 0,1,2;fee included;mock inventory;public identities,lock,time,choice,fills,credits,claims");
    struct PublicState {
        address[3] users;
        address creator;
        address recipient;
        uint64 close;
        uint64 deadline;
        uint64 born;
        bytes32 digest;
        uint8 count;
        bool[3] joined;
        uint8 phase; // 0 open, 1 awaiting proof, 2 filled, 3 no fill, 4 expired
        uint32 winner;
        uint32[3] fills;
        uint256[4] due;
        uint256[4] claimed;
        bytes32[] handles;
    }
    PublicState private s;
    euint32[3] private ax;
    euint32[3] private bx;
    bool private entered;
    event Opened(bytes32 indexed digest, address[3] users,uint64 close,uint64 deadline);
    event Joined(address indexed user);
    event Ready(bytes32[] outputs);
    event Resolved(uint8 phase,uint32 winner,uint32[3] fills);
    event Claimed(address indexed user,uint256 amount);

    constructor(address recipient,address first,address second,address third,uint64 close,uint64 deadline) {
        require(block.chainid==97,"chain");
        require(second!=address(0)&&third!=address(0)&&second!=msg.sender&&third!=msg.sender&&second!=third,"seats");
        require(close>block.timestamp&&deadline>close&&deadline<=block.timestamp+7 days,"clock");
        require(first!=address(0)&&first!=msg.sender&&first!=second&&first!=third,"first");
        require(recipient!=address(0)&&recipient!=msg.sender&&recipient!=address(this)&&recipient!=first&&recipient!=second&&recipient!=third,"recipient");
        s.users=[first,second,third];s.creator=msg.sender;s.recipient=recipient;
        s.born=uint64(block.number);
        s.close=close;s.deadline=deadline;
        s.digest=keccak256(abi.encode(POLICY,block.chainid,address(this),s.creator,s.recipient,s.users,close,deadline,LOCK,PRICE_A,PRICE_B));
        FHE.setCoprocessor(CoprocessorConfig(0x9Adac873Ae2f737AF011f0778305Cff0B220ac36,0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08,0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB));
        emit Opened(s.digest,s.users,close,deadline);
    }
    function state() external view returns(PublicState memory){return s;}
    function index(address who) private view returns(uint){
        for(uint i;i<3;i++)if(s.users[i]==who)return i;
        revert("not invited");
    }
    function pieces(address who) external view returns(uint){return 5*s.fills[index(who)];}
    function valid(externalEuint32 v,bytes calldata proof,uint32 maximum) private returns(euint32){
        euint32 n=FHE.fromExternal(v,proof);
        euint32 safe=FHE.select(FHE.le(n,maximum),n,FHE.asEuint32(0));
        FHE.allowThis(safe);
        return safe;
    }
    function join(externalEuint32 a,externalEuint32 b,bytes calldata proof) external payable {
        require(s.phase==0&&block.timestamp<s.close,"closed");
        uint j=index(msg.sender);
        require(!s.joined[j],"duplicate");
        require(msg.value==LOCK,"deposit");
        s.joined[j]=true;
        ax[j]=valid(a,proof,3);bx[j]=valid(b,proof,5);
        emit Joined(msg.sender);
        if(++s.count==3){s.phase=1;decide();}
    }
    function publish(euint32 value) private {
        FHE.makePubliclyDecryptable(value);
        s.handles.push(euint32.unwrap(value));
    }
    function decide() private {
        ebool b=FHE.ge(FHE.add(FHE.add(bx[0],bx[1]),bx[2]),uint32(10));
        ebool a=FHE.ge(FHE.add(FHE.add(ax[0],ax[1]),ax[2]),uint32(6));
        euint32 zero=FHE.asEuint32(0);
        publish(FHE.select(b,FHE.asEuint32(2),FHE.select(a,FHE.asEuint32(1),zero)));
        euint32 left=FHE.select(b,FHE.asEuint32(10),FHE.select(a,FHE.asEuint32(6),zero));
        euint32[3] memory caps;
        euint32[3] memory fills;
        // Six or more units are available whenever a size qualifies.
        // The first two complete passes therefore equal min(cap,2) per seat.
        for(uint i;i<3;i++){
            caps[i]=FHE.select(b,bx[i],FHE.select(a,ax[i],zero));
            fills[i]=FHE.min(caps[i],uint32(2));
            left=FHE.sub(left,fills[i]);
        }
        for(uint32 pass=2;pass<5;pass++)for(uint i;i<3;i++){
            euint32 take=FHE.min(left,FHE.asEuint32(FHE.gt(caps[i],pass)));
            fills[i]=FHE.add(fills[i],take);
            left=FHE.sub(left,take);
        }
        for(uint i;i<3;i++)publish(fills[i]);
        emit Ready(s.handles);
    }
    function finish(bytes calldata clear,bytes calldata proof) external {
        require(s.phase==1&&block.timestamp<s.deadline&&clear.length==128,"not pending");
        FHE.checkSignatures(s.handles,clear,proof);
        (uint32 winner,uint32[3] memory fills)=abi.decode(clear,(uint32,uint32[3]));
        require(winner<=2,"choice");
        uint total;
        for(uint i;i<3;i++){
            require(fills[i]<=(winner==2?5:winner==1?3:0),"cap");
            total+=fills[i];
            s.due[i]=LOCK-fills[i]*(winner==2?PRICE_B:PRICE_A);
        }
        require(total==(winner==2?10:winner==1?6:0),"supply");
        if(winner!=0)s.due[3]+=6*PRICE_A;
        s.phase=winner==0?3:2;s.winner=winner;s.fills=fills;
        emit Resolved(s.phase,winner,fills);
    }
    function expire() external {
        require((s.phase==0&&block.timestamp>=s.close)||(s.phase==1&&block.timestamp>=s.deadline),"not expired");
        s.phase=4;
        for(uint i;i<3;i++)if(s.joined[i])s.due[i]=LOCK;
        emit Resolved(4,0,s.fills);
    }
    function claim() external {
        require(!entered,"busy");
        uint i=msg.sender==s.recipient?3:index(msg.sender);
        uint amount=s.due[i];
        require(amount>0,"nothing due");
        entered=true;s.due[i]=0;s.claimed[i]=amount;
        (bool ok,)=payable(msg.sender).call{value:amount}("");
        require(ok,"transfer failed");
        entered=false;
        emit Claimed(msg.sender,amount);
    }
}
