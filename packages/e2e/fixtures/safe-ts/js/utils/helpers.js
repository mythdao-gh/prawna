import { invariant } from "../@safe-global/utils/utils/helpers.js";
export function assertTx(safeTx) {
	return invariant(safeTx, "Transaction not provided");
}
export function assertWallet(wallet) {
	return invariant(wallet, "Wallet not connected");
}
export function assertOnboard(onboard) {
	return invariant(onboard, "Onboard not connected");
}
export function assertChainInfo(chainInfo) {
	return invariant(chainInfo, "No chain config available");
}
export function assertProvider(provider) {
	return invariant(provider, "Provider not found");
}
export const getKeyWithTrueValue = (obj) => {
	return Object.entries(obj).find(([, value]) => !!value)?.[0];
};
