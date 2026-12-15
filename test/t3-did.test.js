import { test } from "node:test";
import assert from "node:assert/strict";
import { AllowanceLedger } from "../src/ledger.js";
import { isT3Did, registerDidAgent, spendAsDid, revokeDidAgent } from "../src/t3-did.js";
const U=1_000_000, OWNER="did:t3n:owner-demo", AGENT="did:t3n:agent-demo";
test("did:t3n validation",()=>{ assert.equal(isT3Did(AGENT),true); assert.equal(isT3Did("agent-1"),false); assert.equal(isT3Did("did:eth:0x1"),false); });
test("allowance keyed by DID enforces caps",()=>{
  const l=new AllowanceLedger();
  registerDidAgent(l,{did:AGENT,owner:OWNER,capPerPeriod:10*U,perTxCap:6*U,allowlist:["api.vendor.example"]});
  assert.equal(spendAsDid(l,AGENT,"api.vendor.example",6*U).ok,true);
  assert.equal(spendAsDid(l,AGENT,"api.vendor.example",5*U).reason,"over_period_cap");
  assert.equal(l.auditLog()[0].agentId,AGENT); assert.equal(l.verifyAuditLog(),true);
});
test("non-DID registration and foreign revoke are rejected",()=>{
  const l=new AllowanceLedger();
  assert.throws(()=>registerDidAgent(l,{did:"plain-id",owner:OWNER,capPerPeriod:U}));
  registerDidAgent(l,{did:AGENT,owner:OWNER,capPerPeriod:10*U,allowlist:["api.vendor.example"]});
  assert.throws(()=>revokeDidAgent(l,AGENT,"did:t3n:someone-else"));
  revokeDidAgent(l,AGENT,OWNER);
  assert.equal(spendAsDid(l,AGENT,"api.vendor.example",U).reason,"revoked");
});
