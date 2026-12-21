// Export analytics-proof.json from a DID-keyed run.
// Usage: T3_OWNER_DID=did:t3n:... T3_AGENT_DID=did:t3n:... \
//   node examples/export-analytics-proof.js [output-path]
import { writeFileSync } from "node:fs";
import { AllowanceLedger } from "../src/ledger.js";
import { registerDidAgent, spendAsDid, updateDidPolicy } from "../src/t3-did.js";
import { buildAnalyticsProof } from "../src/proof.js";

const U = 1_000_000;
const owner = process.env.T3_OWNER_DID;
const agent = process.env.T3_AGENT_DID;
if (!owner || !agent) {
  console.error("Set T3_OWNER_DID and T3_AGENT_DID to real did:t3n values.");
  process.exit(1);
}
const out = process.argv[2] || "analytics-proof.json";
const ledger = new AllowanceLedger();
registerDidAgent(ledger, {
  did: agent, owner, capPerPeriod: 10 * U, perTxCap: 6 * U,
  allowlist: ["api.vendor.example"],
});
spendAsDid(ledger, agent, "api.vendor.example", 6 * U); // ok
spendAsDid(ledger, agent, "api.vendor.example", 5 * U); // over_period_cap
spendAsDid(ledger, agent, "unknown.vendor.example", 1 * U); // not_allowlisted
// Owner tightens policy live (hash-chained policy_update entry): the agent
// cannot do this itself, and the change is covered by the audit hash.
updateDidPolicy(ledger, agent, owner, { perTxCap: 3 * U });
const proof = buildAnalyticsProof(ledger, { ownerDid: owner, agentDid: agent });
writeFileSync(out, JSON.stringify(proof, null, 2) + "\n");
console.log(`wrote ${out}: chainValid=${proof.analytics.chainValid} ` +
  `attempts=${proof.analytics.totals.attempts} ` +
  `approved=${proof.analytics.totals.approved} ` +
  `rejected=${proof.analytics.totals.rejected}`);
