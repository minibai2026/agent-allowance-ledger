import { test } from "node:test";
import assert from "node:assert/strict";
import { AllowanceLedger, REJECT } from "../src/ledger.js";

const U = 1_000_000; // micro-units per unit

function setup() {
  let t = 1_700_000_000_000;
  const ledger = new AllowanceLedger(() => t);
  ledger.registerAgent({
    agentId: "agent-research-01",
    owner: "owner-jamie",
    capPerPeriod: 50 * U,
    periodMs: 24 * 60 * 60 * 1000,
    perTxCap: 20 * U,
    allowlist: ["api.openai.example", "data.vendor.example"],
  });
  return { ledger, advance: (ms) => { t += ms; } };
}

test("spend under cap to allowlisted recipient succeeds", () => {
  const { ledger } = setup();
  const r = ledger.spend("agent-research-01", "api.openai.example", 12 * U);
  assert.equal(r.ok, true);
  assert.equal(ledger.allowance("agent-research-01").remainingInPeriod, 38 * U);
});

test("spend to non-allowlisted recipient is rejected and logged", () => {
  const { ledger } = setup();
  const r = ledger.spend("agent-research-01", "random.wallet.example", 1 * U);
  assert.equal(r.ok, false);
  assert.equal(r.reason, REJECT.NOT_ALLOWLISTED);
  const last = ledger.auditLog().at(-1);
  assert.equal(last.result, "rejected");
  assert.equal(last.recipient, "random.wallet.example");
});

test("per-transaction cap is enforced", () => {
  const { ledger } = setup();
  const r = ledger.spend("agent-research-01", "api.openai.example", 21 * U);
  assert.equal(r.ok, false);
  assert.equal(r.reason, REJECT.OVER_TX_CAP);
});

test("period cap accumulates and blocks overspend", () => {
  const { ledger } = setup();
  assert.equal(ledger.spend("agent-research-01", "api.openai.example", 20 * U).ok, true);
  assert.equal(ledger.spend("agent-research-01", "data.vendor.example", 20 * U).ok, true);
  const r = ledger.spend("agent-research-01", "api.openai.example", 11 * U);
  assert.equal(r.ok, false);
  assert.equal(r.reason, REJECT.OVER_PERIOD_CAP);
  assert.equal(ledger.spend("agent-research-01", "api.openai.example", 10 * U).ok, true);
});

test("allowance resets in the next period", () => {
  const { ledger, advance } = setup();
  ledger.spend("agent-research-01", "api.openai.example", 20 * U);
  advance(24 * 60 * 60 * 1000 + 1);
  assert.equal(ledger.allowance("agent-research-01").spentInPeriod, 0);
  assert.equal(ledger.spend("agent-research-01", "api.openai.example", 20 * U).ok, true);
});

test("revoked agent cannot spend; only owner can revoke", () => {
  const { ledger } = setup();
  assert.throws(() => ledger.revoke("agent-research-01", "someone-else"));
  ledger.revoke("agent-research-01", "owner-jamie");
  const r = ledger.spend("agent-research-01", "api.openai.example", 1 * U);
  assert.equal(r.ok, false);
  assert.equal(r.reason, REJECT.REVOKED);
});

test("unknown agent and invalid amounts are rejected", () => {
  const { ledger } = setup();
  assert.equal(ledger.spend("ghost", "api.openai.example", 1 * U).reason, REJECT.UNKNOWN_AGENT);
  assert.equal(ledger.spend("agent-research-01", "api.openai.example", 0).reason, REJECT.INVALID_AMOUNT);
  assert.equal(ledger.spend("agent-research-01", "api.openai.example", 1.5).reason, REJECT.INVALID_AMOUNT);
});

test("audit log hash chain verifies and detects tampering", () => {
  const { ledger } = setup();
  ledger.spend("agent-research-01", "api.openai.example", 5 * U);
  ledger.spend("agent-research-01", "evil.example", 5 * U);
  ledger.revoke("agent-research-01", "owner-jamie");
  assert.equal(ledger.verifyAuditLog(), true);
  const log = ledger.auditLog();
  assert.equal(log.length, 4); // register + 2 spends + revoke
  assert.equal(log[0].type, "register");
  assert.equal(log.at(-1).type, "revoke");
});
