import { createSelector } from "../../../../stubs/@reduxjs__toolkit.js";
import { sameAddress } from "../../../../@safe-global/utils/utils/addresses.js";
// Identity function to help with type inference
function selectRecovery(state) {
	return state;
}
export const selectDelayModifierByRecoverer = createSelector([selectRecovery, (_, walletAddress) => walletAddress], (recovery, walletAddress) => {
	return recovery?.find(({ recoverers }) => recoverers.some((recoverer) => sameAddress(recoverer, walletAddress)));
});
export const selectRecoveryQueues = createSelector([selectRecovery], (recovery) => {
	return recovery?.flatMap(({ queue }) => queue).sort((a, b) => Number(a.timestamp - b.timestamp));
});
export const selectDelayModifierByTxHash = createSelector([selectRecovery, (_, txHash) => txHash], (recovery, txHash) => {
	return recovery?.find(({ queue }) => queue.some((item) => item.transactionHash === txHash));
});
export const selectDelayModifierByAddress = createSelector([selectRecovery, (_, moduleAddress) => moduleAddress], (recovery, moduleAddress) => {
	return recovery?.find(({ address }) => sameAddress(address, moduleAddress));
});
