// Independent verification of an analytics-proof artifact: recompute the
// SHA-256 hash chain and the per-DID analytics from the embedded audit log
// alone, and check they match the numbers the proof claims. A reviewer
// needs nothing but this file and the proof JSON — no trust in the
// exporter's arithmetic.
import { createHash } from "node:crypto";
import { summarizeAnalytics } from "./analytics.js";

function hashEntry(prevHash, entry) {
  const payload = [
    prevHash,
    entry.seq,
    entry.type,
    entry.agentId,
    entry.recipient ?? "",
    entry.amount ?? "",
    entry.result,
    entry.reason ?? "",
    entry.at,
    // detail only enters the payload when present, so entries written
    // before policy_update existed keep their original hashes.
    ...(entry.detail ? [entry.detail] : []),
  ].join("|");
  return createHash("sha256").update(payload).digest("hex");
}

export function verifyAuditEntries(entries) {
  let prevHash = "GENESIS";
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (entry.seq !== i + 1) return { valid: false, error: `seq gap at index ${i}` };
    if (entry.prevHash !== prevHash) return { valid: false, error: `prevHash mismatch at seq ${entry.seq}` };
    if (hashEntry(prevHash, entry) !== entry.hash) return { valid: false, error: `hash mismatch at seq ${entry.seq}` };
    prevHash = entry.hash;
  }
  return { valid: true, error: null };
}

function deepEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

// Returns { ok, errors, recomputed } — ok iff the chain verifies and the
// claimed analytics equal the analytics recomputed from the audit log.
export function verifyAnalyticsProof(proof) {
  const errors = [];
  if (!proof || proof.kind !== "agent-allowance-ledger/analytics-proof") {
    return { ok: false, errors: ["not an agent-allowance-ledger analytics proof"], recomputed: null };
  }
  if (!Array.isArray(proof.auditLog)) {
    return { ok: false, errors: ["proof has no auditLog array"], recomputed: null };
  }
  const chain = verifyAuditEntries(proof.auditLog);
  if (!chain.valid) errors.push(`audit chain invalid: ${chain.error}`);
  const recomputed = summarizeAnalytics(proof.auditLog, { chainValid: chain.valid });
  const claimed = proof.analytics ?? {};
  if (claimed.chainValid !== chain.valid) {
    errors.push(`claimed chainValid=${claimed.chainValid} but recomputed ${chain.valid}`);
  }
  if (!deepEqual(claimed.totals, recomputed.totals)) {
    errors.push("claimed totals do not match totals recomputed from audit log");
  }
  if (!deepEqual(claimed.perAgent, recomputed.perAgent)) {
    errors.push("claimed perAgent does not match perAgent recomputed from audit log");
  }
  if (claimed.uniqueAgentIds !== recomputed.uniqueAgentIds) {
    errors.push("claimed uniqueAgentIds does not match recomputed value");
  }
  if (proof.agentDid && !recomputed.perAgent.some((a) => a.agentId === proof.agentDid)) {
    errors.push("agentDid does not appear in the audit log");
  }
  return { ok: errors.length === 0, errors, recomputed };
}
