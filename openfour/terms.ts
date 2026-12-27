import type { Project } from "./read.ts";
import { getAddress, ZeroAddress, id, formatEther } from "ethers";
export function candidate(a: Project, creator: string, recipient: string, now: number) {
  const t = a.result,
    sets = Math.floor(t.pieces / 5),
    expiry = Math.min(Date.parse(a.at), a.time * 1000) + 120000;
  const issues: string[] = [];
  try {
    creator = getAddress(creator);
    recipient = getAddress(recipient);
    if (creator === recipient || [creator, recipient].includes(ZeroAddress)) throw Error();
  } catch {
    issues.push("Enter distinct, valid creator and proceeds addresses.");
  }
  const option = t.config?.options.find((x) => x.address === t.wrapped.toLowerCase());
  if (
    t.config &&
    (!option || option.decimals !== 18 || option.supply !== formatEther(t.supplyWei).split(".")[0])
  )
    issues.push("Creation API and source terms disagree.");
  const fields = t.schemas.flatMap((s) => s.fields.map((f) => f.name));
  if (
    ["saleAmount", "maxSupply", "raiseAmount", "quoteAsset", "buyFeeRate", "sellFeeRate"].some(
      (k) => !fields.includes(k),
    ) ||
    t.buyBps > 1000 ||
    t.sellBps > 1000
  )
    issues.push("Unexpected creation schema or fee range.");
  if (!t.active || !t.createEnabled) issues.push("Registry creation is disabled.");
  if (!t.quote || t.paused || t.antiSniper)
    issues.push("No ordinary five-piece quote or special trading rules apply.");
  if (t.pieces % 5 || !sets || !t.quote || BigInt(t.quote.base) * BigInt(sets) !== BigInt(t.targetWei))
    issues.push("Complete sets do not reproduce the target.");
  if (now >= expiry || now < Date.parse(a.at) - 30000) issues.push("Refresh this reference before export.");
  const gross = t.quote ? String(BigInt(sets) * BigInt(t.quote.pay)) : null;
  const terms = {
    schema: "FIVE/OpenFour/1",
    templateCheck: option
      ? "Quote asset and supply listed. Custom size unconfirmed."
      : "Unavailable. Recheck the public template before creation.",
    purpose: "Hypothetical new TapeFour project",
    chainId: 56,
    executable: false,
    launchAddress: null,
    creator,
    recipient,
    expiry: new Date(expiry).toISOString(),
    templateId: t.preset,
    maxSupply: t.supplyWei,
    saleAmount: String(BigInt(t.pieces) * 10n ** 18n),
    raiseAmount: t.targetWei,
    quoteAsset: t.wrapped,
    antiSniperEnabled: t.antiSniper,
    proposedExternalTaxBps: { buy: t.buyBps, sell: t.sellBps },
    sets,
    piecesPerSet: 5,
    estimatedGrossWei: gross,
    minimumOrders: Math.ceil(sets / 20),
    reference: a,
    issues,
    requirements: [
      "Confirm identity, branding, metadata, taxes, fee plan and module schemas with OpenFour.",
      "Obtain official create authorization and a new token address. Confirm payout routing separately.",
      "Recheck inventory, trader-specific estimates, costs and authorization limits before any order.",
      "No authenticated cross-chain settlement. Separate audited same-network execution and recovery required.",
    ],
  };
  const text = [
    terms.purpose + " · BSC 56 · planning only",
    "Creator " + creator,
    "Proposed recipient " + recipient,
    "New launch address missing",
    sets + " sets of five NAND · target " + formatEther(t.targetWei) + " WBNB",
    "Indicative gross " + (gross ? formatEther(gross) : "unknown") + " WBNB before gas",
    "Template " + t.preset + " · source #" + t.index + " at " + a.block + " · " + a.source,
    "Base units of ERC-20 supply " +
      t.supplyWei +
      " · external buy/sell tax " +
      t.buyBps +
      "/" +
      t.sellBps +
      " bps",
    "Sample fee per set " + (t.quote ? formatEther(t.quote.fee) : "unavailable") + " WBNB",
    "Reference expires " + terms.expiry,
    ...issues,
    ...terms.requirements,
  ].join("\n");
  return { ...terms, text, fingerprint: id(JSON.stringify(terms)) };
}
