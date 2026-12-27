# FIVE

**Which TapeFour launch size can your community fund?**

A creator can see enough money in aggregate and still fail to sell enough complete sets. TapeFour buyers need five pieces for a set. A balance spread across wallets that cannot afford a whole set will not fill the launch. FIVE compares launch sizes and lets three invited buyers back alternatives privately on BSC Testnet.

[Inspect the MetaMask round on BscScan](https://testnet.bscscan.com/address/0x533fBb4700cDe7756E36d1Cfbb9A9791aa25D095) · [Read the evidence](live/retail.json) · [Review the contract](contracts/Separate97.sol) · [Run locally](#run-locally)

## Start with the money

One participant used the standard MetaMask extension and two used restricted test signing wallets in a controlled trial. The creator and proceeds recipient were separate addresses. Three deposits of 0.00303 tBNB backed two offers. Offer B filled. The buyers received 3, 4 and 3 sets of mock inventory.

| Step | Evidence on BSC Testnet, chain 97 |
| --- | --- |
| Rules fixed | [Deployment](https://testnet.bscscan.com/tx/0xe9584b899b48fbaaaa817fbe0adcff7ec227b2da801fa294393288ea011a82fd) |
| Seat 1 locked 0.00303 tBNB | [MetaMask commitment](https://testnet.bscscan.com/tx/0x0a93507fd405557bfd0d01d679930dd7db06ac8afe4b0c1dc05905ae0d8b8f92) |
| The contract verified the signed result | [Settlement](https://testnet.bscscan.com/tx/0x7ec0ca7f38a1795d233a75321bb058e2f2654f63f378103da68d7585506d8d7e) |
| Recipient withdrew 0.00606 tBNB | [Proceeds](https://testnet.bscscan.com/tx/0xa2d1b8a4fecc235a315ac4e4231a28588f9a5cd16fe3b21bc933d343b8f0b8ea) |
| Seat 1 recovered 0.001212 tBNB | [Buyer refund](https://testnet.bscscan.com/tx/0x3baf5c3015e7827c48c76e8391136b3a14d75b25dff46e939512e433785462dc) |

The [retail round](live/retail.json), [two other separate-role rounds](live/v2.json) and [eight legacy rounds](live/evidence.json) contain **85 receipts for 11 funded rounds**. The app [aggregates the ledgers](live/records.ts). In tBNB, 0.09393 deposited equals 0.03636 proceeds plus 0.05757 refunds. Outstanding escrow is zero. Gas is separate. Earlier protocol experiments are excluded. The chain proves the calls and transfers. Wallet software and the controlled test setup are observations from the trial.

## How it works

1. **Compare.** Change the distribution of a fixed budget and see which full-size hypothetical launches qualify. Explore existing TapeFour inventory or export a non-executable creator brief.
2. **Rehearse.** Practice uses local TFHE and test data in your browser. Use invented limits. No extension, tokens or separate server account are required.
3. **Fund a round.** On testnet, v2 fixes the creator, recipient, three buyer addresses, priority, deposit, deadlines and terms. The deployment has a rules digest. Legacy [v1](contracts/Five97.sol) gives the creator the first seat and seller proceeds.
4. **Commit.** A browser worker uses the Zama SDK to encrypt two quantity caps and generate a proof bound to the buyer and contract. The wallet sends the encrypted commitment and equal deposit. Invalid caps count as zero.
5. **Decide.** The contract evaluates B (10 sets) before A (6 sets). It allocates one set per willing seat per pass in the fixed order. Only the decision and allocations are designated for public decryption. Anyone can submit the signed result. The contract checks it before crediting withdrawals.
6. **Recover.** Buyers claim unused funds. Neither offer filling gives a full deposit refund. If enrollment or proof submission times out, anyone can unlock refunds. Reconnect the original wallet to claim. Gas still applies.

The Next.js server performs bounded reads against fixed RPC endpoints. The [verification implementation](live/verify.ts) checks receipts, calldata, roles, events, gas and the signed result or expiry. **Verify on chain** performs a new read. Offline and archived data are labeled separately. The app has no hosted signer.

## OpenFour and privacy boundaries

The [OpenFour reader](openfour/read.ts) queries BSC mainnet in read-only mode. The [delivery fixture](openfour/Batch.sol) uses temporary state overrides to check purchases, ownership and atomic rollback. The short final order is one wei underfunded. No mainnet purchase occurs. Testnet mock credits do not mint or deliver real assets. These fixed rehearsals do not launch or change imported projects.

A raw live limit stays in the browser. The public sees addresses, timing, deposits, outcomes, allocations, withdrawals and gas. Refunds reveal spend. Shared funding, repeated trials, small groups and collusion can reveal preferences. Creators choose seat order and one person can control several addresses. Output handles can remain decryptable after a timeout. Practice stores local encryption material and can decrypt caps on the device. Network providers can observe metadata. Wallets, browser code, RPC integrity, Zama services and key management remain trust dependencies. This is a testnet prototype without an independent contract audit.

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

The first command reads all testnet evidence, including historical signer balances. It assumes no unrelated transfers during each measurement interval. The OpenFour check runs archived and recent calls. The browser tests use Chromium, or set FIVE_BROWSER to msedge to use installed Edge. The proof check uses public fixture quantities and makes no transaction. Public RPCs and the relayer must be reachable. Providers can rate-limit reads or lack archive support. A failed check is inconclusive.

For hosting, preserve HTTPS, cross-origin isolation, module workers and WASM MIME types. Use the Node server and its injected PORT with `npm run start:railway`. The process health route is `/api/health`. Server-side concurrency and request budgets are per process. Health does not establish RPC or relayer availability.

## Attribution and license

FIVE uses [Four.meme's OpenFour interfaces](https://github.com/four-meme-community/openfour-docs), Zama FHEVM, TFHE, ethers, viem, Solidity, React and Next.js. Geist, Geist Mono and Newsreader are served locally via Fontsource. Icons use Lucide. See the [dependency notices](public/notices.txt) and [lockfile](package-lock.json). The upstream FHE SDK also bundles published local development fixtures. FIVE selects its BSC Testnet relayer.

Original FIVE code is released under the [MIT License](LICENSE). Dependencies retain their own licenses, including BSD-3-Clause-Clear for Zama components, which does not grant patent rights.
