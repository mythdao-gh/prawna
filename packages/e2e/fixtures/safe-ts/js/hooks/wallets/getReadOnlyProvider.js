import { getSharedReadOnlyProvider } from "./sharedReadOnlyProvider.js";
import { getWeb3ReadOnly } from "./web3ReadOnly.js";
export const getReadOnlyProvider = async (chain, customRpc) => {
	const current = getWeb3ReadOnly();
	if (current && (await current.getNetwork()).chainId === BigInt(chain.chainId)) return current;
	return getSharedReadOnlyProvider(chain, customRpc);
};
