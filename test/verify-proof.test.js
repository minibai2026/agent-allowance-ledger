import { test } from "node:test";
import assert from "node:assert/strict";
import { AllowanceLedger } from "../src/ledger.js";
import { registerDidAgent, spendAsDid } from "../src/t3-did.js";
import { buildAnalyticsProof } from "../src/proof.js";
import { verifyAnalyticsProof } from "../src/verify-proof.js";

const U = 1_000_000;
const OWNER = "did:t3n:" + "a".repeat(40);
const AGENT = "did:t3n:" + "b".repeat(40);

function sampleProof() {
  const ledger = new AllowanceLedger(() => 1_700_000_000_000);
  registerDidAgent(ledger, {
    did: AGENT, owner: OWNER, capPerPeriod: 10 * U, perTxCap: 6 * U,
    allowlist: ["api.vendor.example"],
  });
  spendAsDid(ledger, AGENT, "api.vendor.example", 6 * U);
  spendAsDid(ledger, AGENT, "api.vendor.example", 5 * U);
  return buildAnalyticsProof(ledger, { ownerDid: OWNER, agentDid: AGENT });
}

test("a genuine proof verifies", () => {
  const { ok, errors, recomputed } = verifyAnalyticsProof(sampleProof());
  assert.equal(ok, true, errors.join("; "));
  assert.equal(recomputed.totals.attempts, 2);
  assert.equal(recomputed.totals.approved, 1);
});

test("inflated claimed totals are caught", () => {
  const proof = sampleProof();
  proof.analytics.totals.approved = 99;
  const { ok, errors } = verifyAnalyticsProof(proof);
  assert.equal(ok, false);
  assert.ok(errors.some((e) => e.includes("totals")));
});

test("a tampered audit entry breaks the chain check", () => {
  const proof = sampleProof();
  proof.auditLog[1].amount = 1;
  const { ok, errors } = verifyAnalyticsProof(proof);
  assert.equal(ok, false);
  assert.ok(errors.some((e) => e.includes("chain")));
});

test("a deleted audit entry is caught", () => {
  const proof = sampleProof();
  proof.auditLog.splice(1, 1);
  const { ok } = verifyAnalyticsProof(proof);
  assert.equal(ok, false);
});
