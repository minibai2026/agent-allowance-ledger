// Verify an analytics-proof.json independently: recompute the hash chain
// and per-DID analytics from the embedded audit log and compare against
// the claimed numbers. Exit 0 = proof is internally consistent.
// Usage: node examples/verify-analytics-proof.js [proof-path]
import { readFileSync } from "node:fs";
import { verifyAnalyticsProof } from "../src/verify-proof.js";

const path = process.argv[2] || "analytics-proof.json";
const proof = JSON.parse(readFileSync(path, "utf8"));
const { ok, errors, recomputed } = verifyAnalyticsProof(proof);
if (!ok) {
  console.error(`INVALID ${path}:`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`VALID ${path}`);
console.log(`  ownerDid: ${proof.ownerDid}`);
console.log(`  agentDid: ${proof.agentDid}`);
console.log(`  network: ${proof.network}  generatedAt: ${proof.generatedAt}`);
console.log(`  chainValid: ${recomputed.chainValid}  uniqueAgentIds: ${recomputed.uniqueAgentIds}`);
console.log(`  totals: ${JSON.stringify(recomputed.totals)}`);
console.log(`  note: ${proof.note}`);
