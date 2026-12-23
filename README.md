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
5. **Update policy** — the owner (never the agent) can change the period
   cap, per-transaction cap, or allowlist live via `updatePolicy()` /
   `updateDidPolicy()`, without re-registering. Each change is a
   hash-chained `policy_update` audit entry whose detail (old → new) is
   covered by the entry hash, so rewriting history breaks verification.
   Lowering the cap below what was already spent blocks further spends
   that period.

Periods roll automatically; unused allowance does not accumulate.

## Run it

Zero dependencies, Node 18+.

```bash
node demo.js        # scripted end-to-end demo
node --test         # 21 unit tests
node demo-did.js    # DID-keyed allowance demo
node examples/verify-analytics-proof.js   # independently verify the proof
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

## Terminal 3 DID integration

Allowances can be keyed by Terminal 3 identity: `src/t3-did.js` validates
`did:t3n:` identifiers and registers/spends/revokes with the agent DID as
the ledger key, so caps and the hash-chained audit log are attributable to
a verifiable DID (owner DID required for revocation). `node demo-did.js`
shows cap enforcement keyed by DID (demo DIDs by default; set
`T3_OWNER_DID` / `T3_AGENT_DID` to real values). `examples/t3-quickstart.ts`
is the official ADK flow — install `@terminal3/t3n-sdk` (latest) + `tsx`,
authenticate with `T3nClient` + `resolveTrustAnchor("testnet")`, and it
prints your `did:t3n`.

**Live testnet evidence (2026-12-15):** authenticated on T3 testnet via
the official SDK flow above; tenant DID
`did:t3n:c27cf8c8c973daa13c600de42da00eb670689f9f` (status `active`,
label `testnet-dev`), dedicated contact email verified and bound to the
DID via the SDK OTP roundtrip, and 20,000 test credits granted on
admission (balance `available: 20000000000` micro-credits at grant).
`node demo-did.js` with `T3_OWNER_DID`/`T3_AGENT_DID` set to this DID
enforces the cap and verifies the audit chain. Honest status: this is
one developer DID on testnet with granted (not earned) credits — no
users, production usage, or traction beyond this are claimed here.

**Separate agent DID (2026-12-17):** a second, distinct agent identity
`did:t3n:06625734750f41e128055d665475b188425d894e` was authenticated live
on T3 testnet via the same SDK flow (handshake + authenticate; no extra
dev-tenant credits claimed for it), so owner and agent are now different
DIDs as in the real deployment model. `T3_OWNER_DID=<tenant DID>
T3_AGENT_DID=<agent DID> node demo-did.js` registers the agent DID under
the owner DID, approves a 6-unit spend, rejects a 5-unit overspend
(`over_period_cap`), verifies the audit chain, and prints the analytics
proof keyed by the agent DID. Still honest testnet-only status: two
self-operated DIDs, no external users claimed.

**Credits actually consumed (re-verified 2026-12-23):** owner tenant
still `active` (`testnet-dev`), agent DID re-authenticated live, and
`getBalance()` reported `available: 19879521950` micro-credits against
the 20,000,000,000 granted on admission — i.e. 120,478,050 micro-credits
(≈120.48 test credits) consumed by real SDK operations (handshakes,
authentication, tenant/OTP transactions) across the two DIDs above
(≈40.16 on 2026-12-19, ≈60.24 on 2026-12-20, ≈80.32 on 2026-12-21,
≈100.40 on 2026-12-22, growing with each day's live verification runs).
Testnet only; no external users or production usage claimed.

## Analytics proof

`src/analytics.js` (`analyticsForLedger(ledger)`) summarizes the
hash-chained audit log per agent DID — attempts, approvals, rejections by
reason, approved micro-units, unique agent DIDs, and whether the chain
verifies — so usage reported to reviewers is derived from the tamper-evident
log, not hand-written numbers. `node demo-did.js` prints this JSON after the
cap-enforcement demo. An empty log reports all zeros: no usage is invented.

A submittable proof artifact is committed at `analytics-proof.json`
(regenerated 2026-12-21 with the real owner/agent testnet DIDs above via
`examples/export-analytics-proof.js`, now including an owner
`policy_update` tightening the per-transaction cap): provenance metadata,
the per-DID summary, and the full hash-chained audit log, so a reviewer
can recompute every number. It honestly labels itself self-operated testnet activity —
no external users are claimed.

Reviewers don't have to take the exporter's word for it:
`node examples/verify-analytics-proof.js` (backed by `src/verify-proof.js`)
recomputes the SHA-256 hash chain and the per-DID analytics from the
embedded audit log alone and fails (exit 1) if the claimed numbers were
inflated, an entry was tampered with, or an entry was deleted — all three
attacks are covered by unit tests. The committed proof verifies `VALID`.

Write-up: [Giving AI agents a spending allowance they can't raise themselves](https://dev.to/minibai2026/giving-ai-agents-a-spending-allowance-they-cant-raise-themselves-370p) (Dev.to, 2026-12-15).

## Roadmap toward Terminal 3

- ~~Authenticate live on T3 testnet and bind the tenant DID~~ — done
  2026-12-15 (see evidence above).
- ~~Separate agent DID distinct from the owner/tenant DID~~ — done
  2026-12-17 (see evidence above); next is funding agent operations from
  the tenant balance.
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
