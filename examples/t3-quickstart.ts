// Terminal 3 ADK quickstart (official flow): authenticate and print did:t3n.
// Setup (scratch dir, latest SDK, no pin):
//   npm init -y && npm pkg set type=module
//   npm install @terminal3/t3n-sdk tsx
//   T3N_API_KEY=<claimed key, from 0600 secrets file> npx tsx t3-quickstart.ts
// The key is read from the environment only — never hardcode or commit it.
import { T3nClient, setEnvironment, loadWasmComponent, resolveTrustAnchor,
  eth_get_address, metamask_sign, createEthAuthInput } from "@terminal3/t3n-sdk";
setEnvironment("testnet");
const key = process.env.T3N_API_KEY;
if (!key) throw new Error("T3N_API_KEY env var is required");
const address = eth_get_address(key);
const t3n = new T3nClient({
  trustAnchor: await resolveTrustAnchor("testnet"),
  wasmComponent: await loadWasmComponent(),
  handlers: { EthSign: metamask_sign(address, undefined, key) },
});
await t3n.handshake();
const did = await t3n.authenticate(createEthAuthInput(address));
console.log(did.value); // did:t3n:... — bind allowances to this via src/t3-did.js
