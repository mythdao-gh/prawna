import { apiSliceWithChainsConfig, chainsAdapter } from "../../../@safe-global/store/gateway/index.js";
import { asError } from "../../../@safe-global/utils/services/exceptions/utils.js";
import { CONFIG_SERVICE_KEY } from "../../../config/constants.js";
import { getReadOnlyProvider } from "../../../hooks/wallets/getReadOnlyProvider.js";
export const readWithChainProvider = async (state, chainId, customRpc, read) => {
	const chains = apiSliceWithChainsConfig.endpoints.getChainsConfigV2.select(CONFIG_SERVICE_KEY)(state).data;
	const chain = chains ? chainsAdapter.getSelectors().selectById(chains, chainId) : undefined;
	if (!chain) return { error: new Error("Chain config not found") };
	try {
		const provider = await getReadOnlyProvider(chain, customRpc);
		if (!provider) return { error: new Error("No RPC is configured for this chain") };
		return { data: await read(provider) };
	} catch (error) {
		return { error: asError(error) };
	}
};
