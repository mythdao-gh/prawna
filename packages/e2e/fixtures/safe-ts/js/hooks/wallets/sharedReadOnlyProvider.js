import { createWeb3ReadOnly } from "./web3.js";
// One provider per chain RPC, shared by every consumer for the session. Idle JsonRpcProviders hold
// no timers or connections, so keeping them alive is cheaper than one provider per mounted hook.
const providers = {};
export const getSharedReadOnlyProvider = (chain, customRpc) => {
	const key = `${chain.chainId}:${customRpc ?? ""}`;
	if (!providers[key]) {
		const provider = createWeb3ReadOnly(chain, customRpc);
		if (!provider) return undefined;
		providers[key] = provider;
	}
	return providers[key];
};
// Test-only: the module-level provider cache would otherwise leak mocks between tests
export const _clearSharedReadOnlyProviders = () => {
	Object.keys(providers).forEach((key) => delete providers[key]);
};
