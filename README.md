# Agent Allowance Ledger

**Spending guardrails for autonomous AI agents: per-period caps, recipient
allowlists, instant revocation, and a tamper-evident public audit log of
every spend attempt — including the rejected ones.**

Built for the Terminal 3 Build+Scale Agent Micro Grant (DoraHacks):
AI agents for governance, trust, security and privacy.

## The problem

An autonomous agent with a wallet or an API budget can drain it in minutes —
through a prompt injection, a runaway loop, or a compromised tool. Owners
need a policy layer *outside* the agent that decides what it may pay, how
much, and how often — and a record they can audit afterwards.

## How it works

1. **Register** — the owner registers an agent with a per-period spending
   cap (integer micro-units), an optional per-transaction cap, and an
   allowlist of recipient identifiers (API vendors, realms, wallet labels).
2. **Spend** — every spend is checked in order: agent exists → not revoked →
   amount valid → recipient allowlisted → per-tx cap → period cap. Only then
   is it debited against the period allowance.
3. **Audit** — every attempt, accepted or rejected, is appended to a
   SHA-256 hash-chained log. Rejections are first-class records: the log
   shows what the agent *tried* to do, which is exactly what an owner needs
   after an incident. `verifyAuditLog()` recomputes the chain.
4. **Revoke** — the owner can revoke an agent instantly; revocation is
   itself a logged event, and later spends are rejected as `revoked`.

Periods roll automatically; unused allowance does not accumulate.

## Run it

Zero dependencies, Node 18+.

```bash
node demo.js        # scripted end-to-end demo
node --test         # 8 unit tests
```

Demo flow: register → spend under cap (ok) → overspend (rejected,
`over_period_cap`) → non-allowlisted recipient (rejected,
`not_allowlisted`) → fill cap exactly → revoke → spend (rejected,
`revoked`) → print and verify the audit chain.

## Design notes

- **Integer micro-units only** (1 unit = 1,000,000) — no float money bugs.
- **Policy outside the agent** — the ledger is the enforcement point; the
  agent holds no keys and cannot raise its own cap or edit the allowlist.
- **Rejected attempts are logged** — silent failures hide attacks; this
  ledger makes them visible and attributable.
- **Hash-chained log** — any tampering with a past entry breaks every
  subsequent hash.

## Roadmap toward Terminal 3

- Bind agent identity to a verifiable credential (Terminal 3 Agent Dev Kit)
  so registration proves *which* agent and *whose* mandate it acts under.
- Move the ledger into a TEE-backed contract so caps and allowlists are
  enforced even against a compromised host, with the audit log anchored
  on-chain.
- Privacy-preserving audit views: owners see everything; counterparties
  see only their own entries.

## Demo video

97-second walkthrough (live `node demo.js` output): registration, normal
spends, over-cap and non-allowlisted rejections, revocation, and the
hash-chained audit log.

[Watch the demo](https://github.com/minibai2026/agent-allowance-ledger/blob/main/demo/agent-allowance-ledger-demo.mp4)

Built for the Terminal 3 Build+Scale Agent Micro Grant: governance, trust and
security guardrails for agents that spend real budgets — designed to plug into
identity + TEE platforms so an owner sets policy once and the agent can never
exceed it, with a public log anyone can verify.
