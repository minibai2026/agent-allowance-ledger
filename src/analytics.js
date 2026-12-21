// Analytics proof export: summarize the hash-chained audit log per agent
// DID, so usage can be reported to grant reviewers without trusting
// hand-written numbers. Pure function over ledger.auditLog() entries.
export function summarizeAnalytics(entries, { chainValid = null } = {}) {
  const perAgent = {};
  let attempts = 0, approved = 0, rejected = 0, approvedMicroUnits = 0;
  const rejectedByReason = {};
  for (const e of entries) {
    const a = (perAgent[e.agentId] ??= {
      agentId: e.agentId, registrations: 0, revocations: 0, policyUpdates: 0,
      attempts: 0, approved: 0, rejected: 0, approvedMicroUnits: 0,
      rejectedByReason: {},
    });
    if (e.type === "register") a.registrations++;
    else if (e.type === "revoke") a.revocations++;
    else if (e.type === "policy_update") a.policyUpdates++;
    else if (e.type === "spend") {
      attempts++; a.attempts++;
      if (e.result === "ok") {
        approved++; a.approved++;
        approvedMicroUnits += e.amount ?? 0;
        a.approvedMicroUnits += e.amount ?? 0;
      } else {
        rejected++; a.rejected++;
        const r = e.reason ?? "unknown";
        rejectedByReason[r] = (rejectedByReason[r] ?? 0) + 1;
        a.rejectedByReason[r] = (a.rejectedByReason[r] ?? 0) + 1;
      }
    }
  }
  return {
    generatedFrom: "hash-chained audit log",
    chainValid,
    uniqueAgentIds: Object.keys(perAgent).length,
    totals: { attempts, approved, rejected, approvedMicroUnits, rejectedByReason },
    perAgent: Object.values(perAgent).sort((x, y) => x.agentId.localeCompare(y.agentId)),
  };
}
export function analyticsForLedger(ledger) {
  return summarizeAnalytics(ledger.auditLog(), { chainValid: ledger.verifyAuditLog() });
}
