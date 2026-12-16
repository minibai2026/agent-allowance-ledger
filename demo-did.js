// DID-keyed demo. Set T3_AGENT_DID / T3_OWNER_DID to real did:t3n values
// from examples/t3-quickstart.ts; defaults are clearly-labelled demo DIDs.
import { AllowanceLedger } from "./src/ledger.js";
import { registerDidAgent, spendAsDid } from "./src/t3-did.js";
import { analyticsForLedger } from "./src/analytics.js";
const U=1_000_000;
const owner=process.env.T3_OWNER_DID||"did:t3n:owner-demo";
const agent=process.env.T3_AGENT_DID||"did:t3n:agent-demo";
const ledger=new AllowanceLedger();
registerDidAgent(ledger,{did:agent,owner,capPerPeriod:10*U,perTxCap:6*U,allowlist:["api.vendor.example"]});
console.log("owner DID:",owner,"\nagent DID:",agent);
for(const amt of [6*U,5*U]){ const r=spendAsDid(ledger,agent,"api.vendor.example",amt);
  console.log(r.ok?`OK ${amt/U} units`:`REJECTED ${amt/U} units reason=${r.reason}`); }
console.log("audit chain valid:",ledger.verifyAuditLog());
console.log("analytics proof:",JSON.stringify(analyticsForLedger(ledger),null,2));
