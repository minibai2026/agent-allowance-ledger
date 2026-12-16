import { test } from "node:test";
import assert from "node:assert/strict";
import { AllowanceLedger } from "../src/ledger.js";
import { registerDidAgent, spendAsDid } from "../src/t3-did.js";
import { analyticsForLedger, summarizeAnalytics } from "../src/analytics.js";
const U = 1_000_000;
test("analytics summarizes per-DID attempts, approvals and rejection reasons", () => {
  const ledger = new AllowanceLedger(() => 1000);
  const owner = "did:t3n:owner-demo", agent = "did:t3n:agent-demo";
  registerDidAgent(ledger, { did: agent, owner, capPerPeriod: 10 * U, perTxCap: 6 * U, allowlist: ["api.vendor.example"] });
  spendAsDid(ledger, agent, "api.vendor.example", 6 * U);
  spendAsDid(ledger, agent, "api.vendor.example", 5 * U); // over period cap
  spendAsDid(ledger, agent, "evil.example", 1 * U);      // not allowlisted
  const s = analyticsForLedger(ledger);
  assert.equal(s.chainValid, true);
  assert.equal(s.uniqueAgentIds, 1);
  assert.deepEqual(s.totals, { attempts: 3, approved: 1, rejected: 2, approvedMicroUnits: 6 * U,
    rejectedByReason: { over_period_cap: 1, not_allowlisted: 1 } });
  assert.equal(s.perAgent[0].agentId, agent);
  assert.equal(s.perAgent[0].registrations, 1);
});
test("analytics of an empty log is all zeros, no fabricated usage", () => {
  const s = summarizeAnalytics([]);
  assert.equal(s.uniqueAgentIds, 0);
  assert.equal(s.totals.attempts, 0);
  assert.deepEqual(s.perAgent, []);
});
