// Submittable analytics proof: wraps the per-DID analytics summary with
// provenance metadata and the full hash-chained audit log, so a reviewer
// can recompute every number instead of trusting a screenshot.
import { analyticsForLedger } from "./analytics.js";

export function buildAnalyticsProof(ledger, {
  ownerDid, agentDid, network = "testnet",
  generatedAt = new Date().toISOString(),
  note = "Self-operated testnet DIDs; no external users claimed.",
} = {}) {
  if (!ownerDid || !agentDid) throw new Error("ownerDid and agentDid are required");
  return {
    kind: "agent-allowance-ledger/analytics-proof",
    version: 1,
    generatedAt,
    network,
    ownerDid,
    agentDid,
    note,
    analytics: analyticsForLedger(ledger),
    auditLog: ledger.auditLog(),
  };
}
