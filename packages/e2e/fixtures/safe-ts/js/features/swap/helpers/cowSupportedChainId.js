import { SupportedChainId } from '../../../stubs/@cowprotocol__cow-sdk.js';
const COW_SUPPORTED_CHAIN_IDS = new Set(Object.values(SupportedChainId).filter((value) => typeof value === "number"));
export const parseCowSupportedChainId = (chainId) => {
	const parsed = Number.parseInt(chainId, 10);
	if (!Number.isFinite(parsed) || !COW_SUPPORTED_CHAIN_IDS.has(parsed)) {
		return SupportedChainId.MAINNET;
	}
	return parsed;
};
