// Agent Allowance Ledger — spending guardrails for autonomous AI agents.
//
// An owner registers an AI agent with:
//   - a per-period spending cap (micro-units, integer),
//   - an allowlist of recipient identifiers the agent may pay,
//   - an optional per-transaction cap.
// Every spend attempt is checked against cap + allowlist and appended to a
// hash-chained public audit log, whether it succeeds or is rejected.
// The owner can revoke the agent at any time; revocation is itself logged.
//
// Zero dependencies. Amounts are integer micro-units (1 unit = 1_000_000).

import { createHash } from "node:crypto";

export const REJECT = {
  UNKNOWN_AGENT: "unknown_agent",
  REVOKED: "revoked",
  NOT_ALLOWLISTED: "not_allowlisted",
  OVER_TX_CAP: "over_tx_cap",
  OVER_PERIOD_CAP: "over_period_cap",
  INVALID_AMOUNT: "invalid_amount",
};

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
  ].join("|");
  return createHash("sha256").update(payload).digest("hex");
}

export class AllowanceLedger {
  #agents = new Map(); // agentId -> {owner, capPerPeriod, periodMs, perTxCap, allowlist:Set, revoked, periodStart, spentInPeriod}
  #log = []; // hash-chained audit entries

  constructor(now = () => Date.now()) {
    this.now = now;
  }

  #append(type, agentId, { recipient = null, amount = null, result, reason = null }) {
    const prevHash = this.#log.length ? this.#log[this.#log.length - 1].hash : "GENESIS";
    const entry = {
      seq: this.#log.length + 1,
      type,
      agentId,
      recipient,
      amount,
      result,
      reason,
      at: this.now(),
      prevHash,
    };
    entry.hash = hashEntry(prevHash, entry);
    this.#log.push(entry);
    return entry;
  }

  registerAgent({ agentId, owner, capPerPeriod, periodMs = 24 * 60 * 60 * 1000, perTxCap = null, allowlist = [] }) {
    if (!agentId || !owner) throw new Error("agentId and owner are required");
    if (!Number.isInteger(capPerPeriod) || capPerPeriod <= 0) throw new Error("capPerPeriod must be a positive integer (micro-units)");
    if (this.#agents.has(agentId)) throw new Error(`agent already registered: ${agentId}`);
    this.#agents.set(agentId, {
      owner,
      capPerPeriod,
      periodMs,
      perTxCap,
      allowlist: new Set(allowlist),
      revoked: false,
      periodStart: this.now(),
      spentInPeriod: 0,
    });
    return this.#append("register", agentId, { result: "ok" });
  }

  #rollPeriod(agent) {
    const t = this.now();
    if (t - agent.periodStart >= agent.periodMs) {
      const periods = Math.floor((t - agent.periodStart) / agent.periodMs);
      agent.periodStart += periods * agent.periodMs;
      agent.spentInPeriod = 0;
    }
  }

  // Returns { ok: true, entry } or { ok: false, reason, entry }.
  // Rejections are logged too — the audit trail shows what the agent TRIED.
  spend(agentId, recipient, amount) {
    const reject = (reason) => ({
      ok: false,
      reason,
      entry: this.#append("spend", agentId, { recipient, amount, result: "rejected", reason }),
    });
    const agent = this.#agents.get(agentId);
    if (!agent) return reject(REJECT.UNKNOWN_AGENT);
    if (agent.revoked) return reject(REJECT.REVOKED);
    if (!Number.isInteger(amount) || amount <= 0) return reject(REJECT.INVALID_AMOUNT);
    if (!agent.allowlist.has(recipient)) return reject(REJECT.NOT_ALLOWLISTED);
    if (agent.perTxCap !== null && amount > agent.perTxCap) return reject(REJECT.OVER_TX_CAP);
    this.#rollPeriod(agent);
    if (agent.spentInPeriod + amount > agent.capPerPeriod) return reject(REJECT.OVER_PERIOD_CAP);
    agent.spentInPeriod += amount;
    return { ok: true, entry: this.#append("spend", agentId, { recipient, amount, result: "ok" }) };
  }

  revoke(agentId, byOwner) {
    const agent = this.#agents.get(agentId);
    if (!agent) throw new Error(`unknown agent: ${agentId}`);
    if (agent.owner !== byOwner) throw new Error("only the owner can revoke");
    agent.revoked = true;
    return this.#append("revoke", agentId, { result: "ok" });
  }

  allowance(agentId) {
    const agent = this.#agents.get(agentId);
    if (!agent) return null;
    this.#rollPeriod(agent);
    return {
      agentId,
      owner: agent.owner,
      revoked: agent.revoked,
      capPerPeriod: agent.capPerPeriod,
      spentInPeriod: agent.spentInPeriod,
      remainingInPeriod: agent.capPerPeriod - agent.spentInPeriod,
      perTxCap: agent.perTxCap,
      allowlist: [...agent.allowlist],
      periodEndsAt: agent.periodStart + agent.periodMs,
    };
  }

  auditLog() {
    return this.#log.map((e) => ({ ...e }));
  }

  // Recompute the hash chain; returns true iff no entry was tampered with.
  verifyAuditLog() {
    let prevHash = "GENESIS";
    for (const entry of this.#log) {
      if (entry.prevHash !== prevHash) return false;
      if (hashEntry(prevHash, entry) !== entry.hash) return false;
      prevHash = entry.hash;
    }
    return true;
  }
}
