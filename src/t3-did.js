// Optional Terminal 3 DID binding for Agent Allowance Ledger.
// Zero-dependency: this module only validates did:t3n identifiers and
// keys allowances by DID. Live T3 authentication lives in
// examples/t3-quickstart.ts (requires @terminal3/t3n-sdk + a claimed key).
const DID_T3N = /^did:t3n:[A-Za-z0-9][A-Za-z0-9._-]*$/;
export function isT3Did(v){ return typeof v==="string" && DID_T3N.test(v); }
export function assertT3Did(v){ if(!isT3Did(v)) throw new Error(`invalid did:t3n identifier: ${v}`); return v; }
// Register an allowance whose agentId IS the agent's T3 DID, so cap
// enforcement and the audit log are keyed by verifiable identity.
export function registerDidAgent(ledger,{did,owner,capPerPeriod,periodMs,perTxCap=null,allowlist=[]}){
  assertT3Did(did); assertT3Did(owner);
  return ledger.registerAgent({agentId:did,owner,capPerPeriod,periodMs,perTxCap,allowlist});
}
export function spendAsDid(ledger,did,recipient,amount){ assertT3Did(did); return ledger.spend(did,recipient,amount); }
export function revokeDidAgent(ledger,did,byOwnerDid){ assertT3Did(did); assertT3Did(byOwnerDid); return ledger.revoke(did,byOwnerDid); }
export function updateDidPolicy(ledger,did,byOwnerDid,policy){ assertT3Did(did); assertT3Did(byOwnerDid); return ledger.updatePolicy(did,byOwnerDid,policy); }
