// Scripted demo: register -> spend ok -> overspend rejected ->
// non-allowlisted rejected -> revoke -> spend rejected -> audit log.
import { AllowanceLedger } from "./src/ledger.js";

const U = 1_000_000;
const fmt = (micro) => `${(micro / U).toFixed(2)} units`;
const ledger = new AllowanceLedger();

console.log("== Agent Allowance Ledger demo ==\n");
ledger.registerAgent({
  agentId: "agent-research-01",
  owner: "owner-jamie",
  capPerPeriod: 50 * U,
  perTxCap: 20 * U,
  allowlist: ["api.openai.example", "data.vendor.example"],
});
console.log("Registered agent-research-01: cap 50.00/period, per-tx 20.00, allowlist [api.openai.example, data.vendor.example]\n");

const attempts = [
  ["api.openai.example", 12 * U, "normal API spend"],
  ["data.vendor.example", 20 * U, "data purchase at per-tx cap"],
  ["api.openai.example", 19 * U, "would exceed period cap (32+19 > 50)"],
  ["random.wallet.example", 1 * U, "not on allowlist"],
  ["api.openai.example", 18 * U, "exactly fills the period cap"],
];
for (const [to, amount, note] of attempts) {
  const r = ledger.spend("agent-research-01", to, amount);
  console.log(`${r.ok ? "OK      " : "REJECTED"} ${fmt(amount)} -> ${to} (${note})${r.ok ? "" : " reason=" + r.reason}`);
}

console.log("\nAllowance:", JSON.stringify(ledger.allowance("agent-research-01"), null, 2));

ledger.revoke("agent-research-01", "owner-jamie");
const after = ledger.spend("agent-research-01", "api.openai.example", 1 * U);
console.log(`\nAfter revoke: spend ${after.ok ? "OK" : "REJECTED reason=" + after.reason}`);

console.log("\n== Public audit log (hash-chained) ==");
for (const e of ledger.auditLog()) {
  console.log(`#${e.seq} ${e.type.padEnd(8)} ${e.agentId} ${e.recipient ?? "-"} ${e.amount ? fmt(e.amount) : "-"} ${e.result}${e.reason ? " (" + e.reason + ")" : ""} hash=${e.hash.slice(0, 12)}...`);
}
console.log(`\nAudit chain valid: ${ledger.verifyAuditLog()}`);
