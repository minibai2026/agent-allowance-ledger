import { test } from "node:test";
import assert from "node:assert/strict";
import { AllowanceLedger } from "../src/ledger.js";
import { registerDidAgent, spendAsDid } from "../src/t3-did.js";
import { buildAnalyticsProof } from "../src/proof.js";

test("analytics proof carries provenance, summary and verifiable log", () => {
  const owner = "did:t3n:owner-test";
  const agent = "did:t3n:agent-test";
  const ledger = new AllowanceLedger(() => 1_700_000_000_000);
  registerDidAgent(ledger, {
    did: agent, owner, capPerPeriod: 10_000_000, perTxCap: 6_000_000,
    allowlist: ["api.vendor.example"],
  });
  spendAsDid(ledger, agent, "api.vendor.example", 6_000_000);
  spendAsDid(ledger, agent, "api.vendor.example", 5_000_000);
  const proof = buildAnalyticsProof(ledger, {
    ownerDid: owner, agentDid: agent, generatedAt: "2026-12-18T00:00:00.000Z",
  });
  assert.equal(proof.ownerDid, owner);
  assert.equal(proof.agentDid, agent);
  assert.equal(proof.analytics.chainValid, true);
  assert.equal(proof.analytics.totals.attempts, 2);
  assert.equal(proof.analytics.totals.approved, 1);
  assert.equal(proof.analytics.totals.rejectedByReason.over_period_cap, 1);
  assert.equal(proof.auditLog.length, 3);
  assert.equal(proof.auditLog[2].prevHash, proof.auditLog[1].hash);
});
