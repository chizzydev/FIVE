# FIVE

**FIVE helps a TapeFour creator choose a launch size that buyers can fund together, without asking anyone to publish their spending limit.**

[Try the comparison](#try-the-comparison) · [Follow one buyer](#follow-one-buyer) · [Inspect all 85 receipts](#receipt-index) · [Privacy](#what-can-someone-learn) · [OpenFour](#what-openfour-adds) · [Run locally](#run-locally) · [Read the contract](contracts/Separate97.sol)

Three buyers can cover the entire sale. Move **0.000101 tBNB** from each of the first two buyers’ budgets to the third. Now neither offer fills. Make the same adjustment again and the **larger** offer fills.

The total never changes. What matters is how many **whole sets** each wallet can buy.

## How the same money buys three different outcomes

On [TapeFour](https://github.com/four-meme-community/openfour-docs/blob/main/docs/mechanisms/tape-four.md), buyers purchase individual pieces called NAND. After the launch sells out and graduates, five pieces can become one miner. A buyer who wants a complete set cares about the price of all five. FIVE models purchases in whole sets.

Imagine a creator considering two ways to raise **0.00606 tBNB**. Offer A sells 30 pieces in six sets at 0.00101 each. Offer B sells 50 pieces in ten sets at 0.000606 each. Each buyer chooses how many sets they would take under either offer. Only one offer can settle.

| Three private limits, in tBNB | Combined limit | Sets affordable under A | Sets affordable under B | Decision |
| --- | ---: | ---: | ---: | --- |
| 0.002020 · 0.002020 · 0.002020 | 0.006060 | 2 + 2 + 2 = **6** | 3 + 3 + 3 = 9 | A fills |
| 0.001919 · 0.001919 · 0.002222 | 0.006060 | 1 + 1 + 2 = 4 | 3 + 3 + 3 = 9 | Neither fills |
| 0.001818 · 0.001818 · 0.002424 | 0.006060 | 1 + 1 + 2 = 4 | 3 + 3 + 4 = **10** | B fills |

In the middle row, the first two buyers have each lost the ability to buy a second A set. The third buyer still cannot afford a fourth B set. The money left over sits in three different wallets.

These are [worked examples](data.json) with invented limits. They illustrate the decision without exposing any participant’s private inputs. The funded contracts use a separate, equal deposit of **0.00303 tBNB per buyer**.

> **What runs today**  
> BSC Testnet handles encrypted commitments, signed decisions and withdrawals of test funds. The resulting pieces are mock inventory. The OpenFour integration reads BSC mainnet and simulates delivery. It sends no mainnet transactions and creates no token or NFT.

## Follow one buyer

In the [retail round](live/retail.json), a buyer used the standard MetaMask extension alongside two restricted test signers. A separate creator opened the round and a fifth address received the proceeds. One operator controlled the test setup.

The public deposit was identical for every buyer. The first buyer received three sets of B in the test ledger. At **0.000606 tBNB per set**, that cost **0.001818 tBNB**. Subtract it from the deposit and you get exactly what the buyer withdrew.

| BSC Testnet transaction | What to check |
| --- | --- |
| [Open the round](https://testnet.bscscan.com/tx/0xe9584b899b48fbaaaa817fbe0adcff7ec227b2da801fa294393288ea011a82fd) | The [round contract](https://testnet.bscscan.com/address/0x533fBb4700cDe7756E36d1Cfbb9A9791aa25D095) fixes the five addresses, prices, buyer order and deadlines. |
| [Commit from MetaMask](https://testnet.bscscan.com/tx/0x0a93507fd405557bfd0d01d679930dd7db06ac8afe4b0c1dc05905ae0d8b8f92) | The transaction carries 0.00303 tBNB and encrypted inputs for both offers. |
| [Settle the signed result](https://testnet.bscscan.com/tx/0x7ec0ca7f38a1795d233a75321bb058e2f2654f63f378103da68d7585506d8d7e) | The `Resolved` event records B and allocations of 3, 4 and 3 sets. |
| [Withdraw sale proceeds](https://testnet.bscscan.com/tx/0xa2d1b8a4fecc235a315ac4e4231a28588f9a5cd16fe3b21bc933d343b8f0b8ea) | The recipient claims 0.00606 tBNB. |
| [Recover the first buyer’s change](https://testnet.bscscan.com/tx/0x3baf5c3015e7827c48c76e8391136b3a14d75b25dff46e939512e433785462dc) | The buyer claims **0.001212 tBNB**. Gas is paid separately. |

| Buyer | Locked | Sets of B | Cost | Withdrawn by buyer |
| --- | ---: | ---: | ---: | ---: |
| 1 · MetaMask | 0.003030 | 3 | 0.001818 | 0.001212 |
| 2 | 0.003030 | 4 | 0.002424 | 0.000606 |
| 3 | 0.003030 | 3 | 0.001818 | 0.001212 |
| **Total tBNB** | **0.009090** | **10** | **0.006060** | **0.003030** |

The contract credited 50 mock pieces and ended with zero escrow. The nine transactions used 0.0011272485 tBNB in gas. The chain records the calls, events and transfers. Identifying the wallet software relies on the test observation.

**What if neither offer fills?** In a [second v2 round](live/v2.json), the [signed decision](https://testnet.bscscan.com/tx/0x40b29d63e7369ba27ac2e019715c39bf39f088de07a54ea41efcdf9ba25861cb) allocated zero sets. All three buyers withdrew their entire deposits, including [this refund](https://testnet.bscscan.com/tx/0x89f1fb8dda3806880ba799661812e8cb1fa44be43a2df5133f1d653fe3fefe23). The proceeds recipient collected nothing. Buyers still paid transaction fees.

## Try the comparison

After [starting FIVE locally](#run-locally), open [Compare](http://127.0.0.1:3515/compare). No wallet is needed.

1. Choose **Equal budgets**. Each of 1,200 simulated buyers has 0.01025 BNB. Together they have **12.3 BNB** against a fee-inclusive target of **12.221 BNB**.
2. Inspect **100,000 pieces**. At 0.00061105 BNB per set, each buyer can afford 16. The crowd can buy 19,200 of the required 20,000 sets. The launch falls **800 sets short**.
3. Choose **Broad participation**. The same 1,200 buyers now have different budgets. One thousand can afford 19 sets each, 100 can afford ten each and 100 cannot afford one. That gives **20,000 sets exactly**.
4. Choose **Two sizes qualify**. Both the 10,000 and 100,000 piece alternatives fill. The planner gives priority to the larger qualifying supply. Change the minimum eligible wallet count to see how concentration affects the decision.

The [planner](domain.ts) rounds down per wallet and allows one order per buyer, capped at 20 sets. The [historical prices](data.json) come from three different projects with a common 12.1 WBNB target. The example uses their quoted fees and excludes gas. It assumes buyers accept partial allocations in whole sets.

| TapeFour factory index | Full supply | Sets required | Historical price per set including fees |
| --- | ---: | ---: | ---: |
| [#46](http://127.0.0.1:3515/openfour/46) | 1,000 | 200 | 0.061105 WBNB |
| [#146](http://127.0.0.1:3515/openfour/146) | 10,000 | 2,000 | 0.0061105 WBNB |
| [#134 · TapeLink](http://127.0.0.1:3515/openfour/134) | 100,000 | 20,000 | 0.00061105 WBNB |

To carry a comparison into practice, select **Use these terms**, review the planning terms and choose **Start reduced template**. Check the smaller quantities and prices before inviting anyone. Use [Live testnet](http://127.0.0.1:3515/live) for a funded round.

The planner answers a hypothetical question about a fresh launch. Its 1,200 buyers are synthetic. The funded testnet round uses three buyers and the smaller, fixed offers above. Running a comparison neither reserves inventory nor enrolls buyers.

## Receipt index

**11 funded rounds · 85 distinct transaction receipts · 0 tBNB left in escrow**

Across the [retail](live/retail.json), [other v2](live/v2.json) and [v1](live/evidence.json) records, buyers deposited **0.09393 tBNB**. Recipients collected **0.03636 tBNB** and buyers recovered **0.05757 tBNB**. Gas across those transactions was **0.0065804476 tBNB**, accounted separately. Funds were reused across rounds. These totals exclude wallet funding and earlier research fixtures.

<details>
<summary><strong>Browse every deployment, commitment, decision and withdrawal on BscScan</strong></summary>

Each row links to one contract and every transaction in its ledger. Buyer numbers follow the published order. The three numbers beside the winner are sets allocated per buyer. A buyer who spent the entire deposit has no refund to claim. In v1, buyer 1 also received the sale proceeds.

| Round | Rules | Winner · sets | Start | Buyers joined | Outcome | Withdrawals | Count |
| --- | --- | --- | --- | --- | --- | --- | ---: |
| [MetaMask buyer](https://testnet.bscscan.com/address/0x533fBb4700cDe7756E36d1Cfbb9A9791aa25D095) | v2 | B · 3/4/3 | [Deploy](https://testnet.bscscan.com/tx/0xe9584b899b48fbaaaa817fbe0adcff7ec227b2da801fa294393288ea011a82fd) | [1](https://testnet.bscscan.com/tx/0x0a93507fd405557bfd0d01d679930dd7db06ac8afe4b0c1dc05905ae0d8b8f92) · [2](https://testnet.bscscan.com/tx/0xc851893e284426231a540106489da1fc31554f57b31337e9b0ffd4189c1688fa) · [3](https://testnet.bscscan.com/tx/0xa0df6777e4657c382cb456f487d76ed855083af24ce1d0e98769dc634245030d) | [Settle](https://testnet.bscscan.com/tx/0x7ec0ca7f38a1795d233a75321bb058e2f2654f63f378103da68d7585506d8d7e) | [2](https://testnet.bscscan.com/tx/0xe67f5a923dfd48ecc02c961c25dce99397fe3ec82e52b3d9d2432de55b143230) · [3](https://testnet.bscscan.com/tx/0x1dac0c745ba05827c46aab48979810cd19c5f74e17e803a816cff7ddab328e5b) · [Recipient](https://testnet.bscscan.com/tx/0xa2d1b8a4fecc235a315ac4e4231a28588f9a5cd16fe3b21bc933d343b8f0b8ea) · [1](https://testnet.bscscan.com/tx/0x3baf5c3015e7827c48c76e8391136b3a14d75b25dff46e939512e433785462dc) | 9 |
| [Separate roles, no fill](https://testnet.bscscan.com/address/0xcB7d85Aa5A82F02469Af891EEA8acF6b952Ab863) | v2 | None · 0/0/0 | [Deploy](https://testnet.bscscan.com/tx/0xfb4562c0ccd546b4c6e4c6d61d13bcb75e7c08dec3d2ace8ff1cd39c2bbb24f1) | [1](https://testnet.bscscan.com/tx/0xb1a077a59a0cec9c5ec773342faa12d26c21e17cd8c8dd818670cf66c51e4d09) · [2](https://testnet.bscscan.com/tx/0x7087a0b5ed0d8cbe0ba1eaaf986826e83800b35f4b9c47bbba994a62510715dc) · [3](https://testnet.bscscan.com/tx/0xbea574cd03b70caca2f5550df36b19da82247b477b2c557adccd14a14c5f3dba) | [Settle](https://testnet.bscscan.com/tx/0x40b29d63e7369ba27ac2e019715c39bf39f088de07a54ea41efcdf9ba25861cb) | [1](https://testnet.bscscan.com/tx/0x89f1fb8dda3806880ba799661812e8cb1fa44be43a2df5133f1d653fe3fefe23) · [2](https://testnet.bscscan.com/tx/0x812b4207f4c2ae49a3756e40f25803795a36e1dca2f402117a83d2caaf974d96) · [3](https://testnet.bscscan.com/tx/0xd8ea893716aa300a3552289c718f1bbb14b3dd8c7e17add310000bcc46c3aa16) | 8 |
| [Separate roles, B fills](https://testnet.bscscan.com/address/0x0cbf542b60ab350834Ff8671573c6eAb2ADa6b38) | v2 | B · 4/3/3 | [Deploy](https://testnet.bscscan.com/tx/0x381c18f461bc5c522482c15c420fd2b4051c04c1f59bcb0fb24f1fcb5cff9838) | [1](https://testnet.bscscan.com/tx/0xec2d9b2f8e58fec5f4ef6d3e6326a62a758b90c52e7b34dbcde84adc03079e17) · [2](https://testnet.bscscan.com/tx/0x05ed9ae0fdba2bc4a51256174d90eec71e29e5f8f6062a00c614a41f052bbfb2) · [3](https://testnet.bscscan.com/tx/0x56ef80ceae3161f0a9bb4c79d4b020775bb68f85b526978e53b016a7a9b2f680) | [Settle](https://testnet.bscscan.com/tx/0x2c2f17757a75c462b0791343ec949331960fba97cd52aadd37a1c9791d38f650) | [3](https://testnet.bscscan.com/tx/0x2957c86d9f8b3966723d907b7fbaf926800dc1a32d1cd58da7fc7bafe416f185) · [Recipient](https://testnet.bscscan.com/tx/0x862110cd9fd56f1b000a338b9aecc391c3c6bc2df3646473fac118f463c97089) · [2](https://testnet.bscscan.com/tx/0x68305d074a7794366f53a0c275ff2c5941f01840641aba7a4d50e2491f473ead) · [1](https://testnet.bscscan.com/tx/0xa8838c885439924284c3d25083c5da2a1848e28226b3c1b50977e495b425b342) | 9 |
| [Only A qualifies](https://testnet.bscscan.com/address/0x92194d076125fAEd7e7C5222099DC1C5A8a61ED2) | v1 | A · 2/2/2 | [Deploy](https://testnet.bscscan.com/tx/0x1d8c2268d6b86393d8cd3bda8e9ea61a0d2733735a252b368fa58a97451d8601) | [1](https://testnet.bscscan.com/tx/0xc2143fede12099dec9ea9febaa3ebf6d317f201753099b47774e0ce7efa45ae7) · [2](https://testnet.bscscan.com/tx/0x783a879ef9410be4b9a1e366c5d6cedcc2c4ae77893bc636cb153f014e21d1a9) · [3](https://testnet.bscscan.com/tx/0x5cebc8b8b0a2b1ddfdb1a2446d4d3822034a7456779eb5fb679cb86d7962034a) | [Settle](https://testnet.bscscan.com/tx/0xa08353fd1b82da3315da43e770e0ecc3419645077efae835af16789c8039f4d6) | [1 + sale](https://testnet.bscscan.com/tx/0x766d1433c7770af3da9b456ad9ce704a47a6711b8d981ae42dfd934ee43f3aac) · [2](https://testnet.bscscan.com/tx/0x65570d440d921dcef2298171674139f9a02870355aabf970cc98a3a7f70f4c29) · [3](https://testnet.bscscan.com/tx/0xf57f31afd875794bb1b2bd6fec3ff1cbe1ebebdbfd08f794d1a3c93b0d402adb) | 8 |
| [Only B qualifies](https://testnet.bscscan.com/address/0x183F0115E7e5E5e3Fc24A91CdF6108236FE8fA55) | v1 | B · 3/3/4 | [Deploy](https://testnet.bscscan.com/tx/0x1b812d0ffecd197c82c94ab9d5ecefd71c303bc2e02ac64a94ec3fafa9ec2445) | [1](https://testnet.bscscan.com/tx/0xee06b1380c5752f7d36603d9bb7e70a6bc7a71e81981e1faebd48c6473c97fa6) · [2](https://testnet.bscscan.com/tx/0xb42a55650d04bc165b45aa22155609f924be20e0906a2846880d46a2e426c5a4) · [3](https://testnet.bscscan.com/tx/0xdc0ebbc8ac985f84628076e23620764ae86251205ded8a6bf3da600956f68a29) | [Settle](https://testnet.bscscan.com/tx/0x203c1646cc00eb422bb9379b4cb3ffd1acbf2948c2e114a341a29e0477499ecd) | [3](https://testnet.bscscan.com/tx/0x93203c909896c896bc70903fbee7c2efb453027802b469afc8a46749c2a94659) · [2](https://testnet.bscscan.com/tx/0x5fc823c0bcdff19e6f3aeb9ad60a75691fcefb2d8673fd96363567ff26869b00) · [1 + sale](https://testnet.bscscan.com/tx/0xa1b50d469a5b2a201c0658ea5c5475a4b958532048c195a3b97dfffbd19fb1f8) | 8 |
| [Neither qualifies](https://testnet.bscscan.com/address/0x599dBe0A6FBB300961D37D5455898d92C06B7F73) | v1 | None · 0/0/0 | [Deploy](https://testnet.bscscan.com/tx/0x6d4bda0c9680480c6fbb352375ac717a06076d108785f10836e24983dea492c1) | [1](https://testnet.bscscan.com/tx/0x3800b1a48926d9630ea0b59cb721f80886fcfd7cdbf2fa0d0f737031a25e7b20) · [2](https://testnet.bscscan.com/tx/0xd13e62a5280abe7b1b5379b0dd75f9f2f43fdbd68aab5a1c5cd69da440ab44ae) · [3](https://testnet.bscscan.com/tx/0x2da7f89adc83f4f93ddfb2a237d0a1aa1d816bd4d60ec1b7af0a482449e3be6f) | [Settle](https://testnet.bscscan.com/tx/0x6318e1a5157f810bb7d12e5fe6ba493fb5ad0308784eb4e05127c39735d68d86) | [1](https://testnet.bscscan.com/tx/0xbb9789d02fd48a95b841544cbf1188f4c8e50562550f9f80f9d3551bc2d5a0cc) · [3](https://testnet.bscscan.com/tx/0xa0cbbddc69782ba5df04e4611b60a14c9ccf8b36418f592ac5f1623a30e7d4d8) · [2](https://testnet.bscscan.com/tx/0xb24004219ce87a6482d0cb98526641dd3794ee27b12de732f657eb20123f3be1) | 8 |
| [Both qualify](https://testnet.bscscan.com/address/0x7d0018B1c1cd26586Bab2CfB106673385Bf935FD) | v1 | B · 5/5/0 | [Deploy](https://testnet.bscscan.com/tx/0xe08750e3079a5e90aac8b846da55473dc34ce67b2a61e58c800228cf6b970350) | [1](https://testnet.bscscan.com/tx/0x97c0b9349996f3a7f066392dba3a993d1338cba3163a65ba5f909da47352fb7e) · [2](https://testnet.bscscan.com/tx/0x7dc128d53f9cb23aec05a88fc6275ee860a2cb9e4d075e70c747b756b68d4211) · [3](https://testnet.bscscan.com/tx/0x5010f0a635c452787748e25510714ea58df51e126d153d1458582574af44813a) | [Settle](https://testnet.bscscan.com/tx/0x89312b52a91b698518d08f486201e046eed5cb408467c38d1e2bbf43efcac3ae) | [3](https://testnet.bscscan.com/tx/0x84a70585804b92f8849a49f174a80cb5fc52435dbe118e43fec1538dd90e068c) · [1 + sale](https://testnet.bscscan.com/tx/0xb251fce0ff661f2a575fc1ee4960c3ee5898d0a721698aa4d42ba429acd0a11f) | 7 |
| [Excess demand](https://testnet.bscscan.com/address/0xF733c5bDC5081A49b8a6da7F4aD8F657FE79Ba93) | v1 | B · 4/3/3 | [Deploy](https://testnet.bscscan.com/tx/0xb497c7748af993960f1bd684887027ef285bac6c8991bb5c873872c3d0ed6871) | [1](https://testnet.bscscan.com/tx/0x086f00c50ed61199725aa9e5a9bec899ee8c79d727a98e00497c9ed5862af31e) · [2](https://testnet.bscscan.com/tx/0xa1d0686bd0abccc9d94cd3414fc52b974268d00b50910e315c04dd0ce2649621) · [3](https://testnet.bscscan.com/tx/0x3c9913454e2e0f88b12919df2ff0cdac83e79bc90d8567e40722b112f95f149c) | [Settle](https://testnet.bscscan.com/tx/0x9d46386af6c937f48a2466f58d5fe764f3d939cd0c9b4e011dae67c9e96be0bb) | [2](https://testnet.bscscan.com/tx/0xb346951c5c322fcf527adce9fa7705638a28c4f9d47eb5020c96047c5d61c3aa) · [1 + sale](https://testnet.bscscan.com/tx/0x23af42c386ae0f668adb6f8e7926d130d98559fd6bbe742c31e1b42d2ca1e3af) · [3](https://testnet.bscscan.com/tx/0xa8cbe482347f85e65af0ce5a1f7d86050fcf4868f8093accac41c8ed4bdeb0bc) | 8 |
| [Enrollment expires](https://testnet.bscscan.com/address/0x1b3422EBBf5dAA1925341CB82aC8Bfef1dC913F6) | v1 | None · 0/0/0 | [Deploy](https://testnet.bscscan.com/tx/0xf0a262edfc8488cfb094aaee1f11de7f436bfe4acaa3262f377fed7aa55afbd1) | [1](https://testnet.bscscan.com/tx/0xc08f5517ba158e32004412ec460f3a49604fb9d2317ec1c1bfd55b86f101837d) | [Expire](https://testnet.bscscan.com/tx/0x01983155d387273862d38782d2326ec649d4eac9ab5780c19c0f36236a9a69d6) | [1](https://testnet.bscscan.com/tx/0xe6afedae85cec0807760298a595e84516d3ae545167b538358ba5dd9e594b67c) | 4 |
| [Proof expires](https://testnet.bscscan.com/address/0xFA1c906162Bb1dd29e715EdEc901b399286b9cdF) | v1 | None · 0/0/0 | [Deploy](https://testnet.bscscan.com/tx/0x51a6d11372330c93499bb214afdde312797926355cab87a0e0588dd092f93950) | [1](https://testnet.bscscan.com/tx/0x6790a82c8d7a1598bd87e8064a81b630d08ac1f9168cc020c763984643f2e9f2) · [2](https://testnet.bscscan.com/tx/0xc59d1f3b47a13e575e391408facdfde2f9735c426f84e1f7d4ef2d0e8e2a5445) · [3](https://testnet.bscscan.com/tx/0xa6a97507e6b537b59696487cd0a5e69f12f5553f8ff8284e259c954424831c18) | [Expire](https://testnet.bscscan.com/tx/0xce23b3b7bc7d1c70c1e9fe4d8cccdb77cdfe65cb661a7b62abd0a9a76dd9872f) | [1](https://testnet.bscscan.com/tx/0x5bdec1a5730d0bcd31e5209598b69b66acf8e08d980869ca9a14201adfc6181c) · [2](https://testnet.bscscan.com/tx/0x13794a43f9604e66959ab3acbed67240c23851e2985b0bf3c41d19760e622394) · [3](https://testnet.bscscan.com/tx/0x0268841e3f78f28e0ff916686d4bcf4125e5a1673daaf3e0e461f70f42eba0b5) | 8 |
| [Caps of 99](https://testnet.bscscan.com/address/0x09A09374B5b9B387007398997911949CE47cA41b) | v1 | None · 0/0/0 | [Deploy](https://testnet.bscscan.com/tx/0xa937bfe7a15dcff939835f59b77208b4a622a6562e9712506479cda2540f630e) | [1](https://testnet.bscscan.com/tx/0xfe84743389076f0406a6336b3cc92a69636fb2a5ee80a31d13fb9941a43a8c20) · [2](https://testnet.bscscan.com/tx/0xdb840ead69b292b7e4a0e0e7cd0a035fd2b1735cad2dc7fa8440f3d8e1c8213f) · [3](https://testnet.bscscan.com/tx/0x2ab77d61b28bd3b07634ac005c15db20134e3359d1c45c475ed89f48dee98a7b) | [Settle](https://testnet.bscscan.com/tx/0x0323477d1a93b159e26ea5b1683791812b7a5ee0455476c1215cff159e164148) | [3](https://testnet.bscscan.com/tx/0x978cc2b4675d0cff42df2d55222afe97b912d728ec3a2ffb0a7bfb440ed2060c) · [2](https://testnet.bscscan.com/tx/0x6e9a719315f790c1bb0c0f84899f263916ee59c9039e2d2d67bba9390c094c64) · [1](https://testnet.bscscan.com/tx/0x18350000c2be9f82bc1fd6f683e63aeb853bb8a11ee081ba44e7129e97856bbb) | 8 |

</details>

To check a record against a provider, open [Evidence](http://127.0.0.1:3515/trust) locally, choose a question and select **Verify on chain**. The [verifier](live/verify.ts) compares transaction inputs, roles, receipts, events and amounts. For a signed outcome it also checks the decryption proof. An expired round instead requires evidence of expiry. An archive alone cannot establish that a fresh check succeeded.


## How private commitments work

A public pledge tells the creator what each buyer will spend before the creator chooses the offer. FIVE fixes the choice rule up front. Buyers can then commit to both possibilities in a single transaction. Only the winning offer can charge them.

```mermaid
flowchart TD
    A["Three invited buyers encrypt two caps each"] --> B["Each locks 0.00303 tBNB on BSC Testnet"]
    B -->|All three joined| C["Compute coverage and allocate encrypted quantities"]
    B -->|Enrollment expires| F["Unlock full refunds"]
    C --> D["Publish four outputs for signed decryption"]
    D -->|Proof deadline passes| F
    D -->|Contract verifies proof| E["Credit proceeds and unused deposits"]
    F --> G["Each wallet claims its balance"]
    E --> G
```

1. **Fix the rules.** The creator of a [v2 round](contracts/Separate97.sol) names three buyers in order and a separate proceeds recipient. The contract binds those roles, prices, deposit, deadlines, policy, chain and contract address into a rules digest. In [v1](contracts/Five97.sol), the creator also took the first seat and collected proceeds.
2. **Back both choices.** The buyer’s browser uses Zama’s SDK in a worker to encrypt two maximum quantities and generate a proof bound to the sender and round. The contract accepts one commitment per invited address. A quantity above three sets of A or five of B counts as zero for that offer.
3. **Choose and allocate.** On the third commitment, the contract uses fully homomorphic encryption (FHE) to compute with the encrypted quantities. B wins if buyers cover ten sets. Otherwise A wins if they cover six. If neither qualifies, everyone gets their deposit back. For a winning offer, each buyer takes at most one set per pass in seat order until their cap or the supply runs out.
4. **Verify and pay.** The contract marks the decision and three allocations for public decryption. Anyone can submit the result. `finish` checks the signatures against those exact outputs with `FHE.checkSignatures` before crediting balances. Each wallet withdraws separately through `claim`.
5. **Recover after a timeout.** If the enrollment deadline passes with seats empty, or the proof deadline passes without settlement, anyone can call `expire`. Each funded buyer can then reconnect the original wallet and claim the full deposit. Expiry and withdrawal both require transactions.

**Why lock more than the target?** Three A sets and five B sets each cost 0.00303 tBNB. That single deposit covers either maximum without announcing which one a buyer wants. The tradeoff is that three buyers must temporarily lock **150% of the sale target**, even if they want fewer sets.

### What can someone learn?

| Observer | Visible information |
| --- | --- |
| Buyer’s browser | The raw limit and both quantities before encryption. [Practice](http://127.0.0.1:3515/new) keeps keys on the device and can decrypt practice inputs. Use invented values. |
| Creator and public before settlement | Invited addresses, seat order, terms, timing, equal deposits and encrypted submissions. Once all seats join, the four outputs can become readable before settlement and may stay readable after expiry. |
| Anyone after settlement | Decision, fills, proceeds, refunds and gas. A refund reveals actual spend. A fill of three proves the buyer accepted at least three sets. It can also reveal the exact cap when three is the maximum. |
| Network providers | Request metadata such as timing and IP addresses. |

In a three-person group, two buyers who share their inputs may infer more about the third. Repeating rounds can narrow the possibilities further. The creator chooses seat order, which can decide who gets the final set. Distinct addresses do not establish distinct people.

The live flow depends on browser and wallet integrity, RPC providers, Zama’s computation and key management services, and timely proof delivery. The Next.js server makes bounded reads and holds no signing wallet. The contracts have not undergone an independent security audit.

## What OpenFour adds

**A creator can check the assumptions behind the comparison.** Open [TapeLink #134](http://127.0.0.1:3515/openfour/134) locally. The [reader](openfour/read.ts) queries the OpenFour factory and project on BSC mainnet (chain 56). Check the block, remaining inventory, fee-inclusive quote and compatibility before exporting a creator brief. An existing project may already have sold pieces. The planner uses the full supply for a hypothetical new launch. The brief cannot create a project or authorize a purchase.

**Can the pieces actually be delivered together?** The [delivery lab](http://127.0.0.1:3515/verify#delivery) starts from a [separate testnet decision](https://testnet.bscscan.com/tx/0xab83d7d38f5e702613e7a7836e93682152749772506aee7ce04fb008a056aa96) for **3, 4 and 2 sets**. It checks the source event and simulates purchases of 15, 20 and 10 pieces against [TapeLink #134](https://bscscan.com/address/0xAFf6b971aF8A2CAF111AD18A348b2C373c0aFfFF) with temporary state overrides. The [historical replay](https://bscscan.com/block/141635716) checks all 45 NAND IDs against the [recorded fixture](data.json). The MetaMask round above allocated 50 mock pieces and is a different experiment.

| [Delivery test](operator/openfour.mjs) | Expected observation |
| --- | --- |
| Original allocation and payment | The simulated owners receive all 45 pieces. |
| Last buyer pays one wei too little | The entire batch rolls back, including the first two purchases. |
| Swap the first two allocations | The batch rejects the changed decision even though the total stays at nine sets. |
| Change the terms | The terms check fails. |
| Exceed a buyer’s authorization by one wei | The buyer’s spending check fails. |

The [batch contract](openfour/Batch.sol) runs inside a read-only call. No ownership persists. Connecting a funded decision to an authorized OpenFour launch with actual delivery remains future work.

## Run locally

Use Node.js 24.x, npm 11 and a recent Chromium browser. No environment file, credentials or blockchain writes are needed for inspection.

```sh
git clone https://github.com/chizzydev/FIVE.git
cd FIVE
npm ci
npm test
npm run lint
npm run build
npm run typecheck
npm start
```

Open [FIVE](http://127.0.0.1:3515/), [all funded rounds](http://127.0.0.1:3515/trust), [the MetaMask settlement](http://127.0.0.1:3515/live/0xe9584b899b48fbaaaa817fbe0adcff7ec227b2da801fa294393288ea011a82fd) or [OpenFour project 134](http://127.0.0.1:3515/openfour/134). These are local links. For optional live participation use only isolated BSC Testnet wallets with free tBNB. If signing returns 4100, select **Review site access** and explicitly authorize the intended test account. Cancelling a preview discards the review. Check pending activity before retrying.

## Verify the release

To audit just the nine transactions in the MetaMask example, run this from the repository root after installing dependencies.

```sh
node operator/audit.mjs --v2 --index=0
```

Compare the [audit](operator/audit.mjs) with the [nine receipt links](#receipt-index). Expect three equal deposits, ten allocated sets, four withdrawals and zero escrow.

With the server running, use a second terminal in the repository.

```sh
npm run verify:all
npm run verify:openfour
npx playwright install chromium
npm run e2e
npm run test:release
node operator/delivery.mjs
node operator/proof.mjs
```

The first command reads all testnet evidence, including historical signer balances. It assumes no unrelated transfers during each measurement interval. The OpenFour check runs archived and recent calls. The browser tests use Chromium, or set FIVE_BROWSER to msedge to use installed Edge. The proof check uses public fixture quantities and makes no transaction. Public RPCs and the relayer must be reachable. Providers can rate-limit reads or lack archive support. A provider timeout leaves verification incomplete. If a returned receipt disagrees with the record, investigate the mismatch before relying on it.

### Hosting requirements

For hosting, preserve HTTPS, cross-origin isolation, module workers and WASM MIME types. Use the Node server and its injected PORT with `npm run start:railway`. The process health route is `/api/health`. Server-side concurrency and request budgets are per process. Health does not establish RPC or relayer availability.

## Attribution and license

FIVE uses [Four.meme's OpenFour interfaces](https://github.com/four-meme-community/openfour-docs), Zama FHEVM, TFHE, ethers, viem, Solidity, React and Next.js. Geist, Geist Mono and Newsreader are served locally via Fontsource. Icons use Lucide. See the [dependency notices](public/notices.txt) and [lockfile](package-lock.json). The upstream FHE SDK also bundles published local development fixtures. FIVE selects its BSC Testnet relayer.

Original FIVE code is released under the [MIT License](LICENSE). Dependencies retain their own licenses, including BSD-3-Clause-Clear for Zama components, which does not grant patent rights.
