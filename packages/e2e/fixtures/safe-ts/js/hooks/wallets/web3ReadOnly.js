import ExternalStore from "../../@safe-global/utils/services/ExternalStore.js";
// Imported from `context` directly so this always-loaded module depends on nothing but the React context.
import { useSafeScope } from "../../@safe-global/views/components/tx-flow/safe-scope/context.js";
export const { setStore: setWeb3, useStore: useWeb3 } = new ExternalStore();
const web3ReadOnlyStore = new ExternalStore();
export const getWeb3ReadOnly = web3ReadOnlyStore.getStore;
export const setWeb3ReadOnly = web3ReadOnlyStore.setStore;
/** The URL-chain provider, or the scoped chain's provider inside a Space-level flow. */
export const useWeb3ReadOnly = () => {
	const scope = useSafeScope();
	const urlChainWeb3 = web3ReadOnlyStore.useStore();
	return scope ? scope.web3ReadOnly : urlChainWeb3;
};
