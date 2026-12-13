import { useCallback, useEffect, useState } from "../../../../stubs/react.js";
import useAsync from "../../../../@safe-global/utils/hooks/useAsync.js";
import useSafeInfo from "../../../../hooks/useSafeInfo.js";
import { useWeb3ReadOnly } from "../../../../hooks/wallets/web3ReadOnly.js";
import { getRecoveryState } from "../../services/recovery-state.js";
import { useAppDispatch } from "../../../../store/index.js";
import { isCustomTxInfo, isMultiSendTxInfo, isTransactionListItem } from "../../../../utils/transaction-guards.js";
import { sameAddress } from "../../../../@safe-global/utils/utils/addresses.js";
import { addListener } from "../../../../stubs/@reduxjs__toolkit.js";
import { txHistorySlice } from "../../../../store/txHistorySlice.js";
import { RecoveryEvent, recoverySubscribe } from "../../services/recoveryEvents.js";
import { useIntervalCounter } from "../../../../@safe-global/utils/hooks/useIntervalCounter.js";
const REFRESH_DELAY = 5 * 60 * 1e3;
export function useRecoveryState(delayModifiers) {
	const web3ReadOnly = useWeb3ReadOnly();
	const { safe, safeAddress } = useSafeInfo();
	const dispatch = useAppDispatch();
	// Reload recovery data every REFRESH_DELAY
	const [counter] = useIntervalCounter(REFRESH_DELAY);
	// Reload recovery data when manually triggered
	const [refetchDep, setRefetchDep] = useState(false);
	const refetch = useCallback(() => {
		setRefetchDep((prev) => !prev);
	}, []);
	// Reload recovery data when a Recoverer transaction occurs
	useEffect(() => {
		return recoverySubscribe(RecoveryEvent.PROCESSED, refetch);
	}, [refetch]);
	// Reload recovery data when a Delay Modifier is interacted with
	useEffect(() => {
		if (!delayModifiers || delayModifiers.length === 0) {
			return;
		}
		// We leverage a listener instead of useAsync dependencies because there are
		// that need be loaded before we can initially fetch the recovery state
		const listener = dispatch(addListener({
			// Listen to history polls (only occuring when the txHistoryTag changes)
			actionCreator: txHistorySlice.actions.set,
			effect: async (action) => {
				// Get the most recent transaction
				const [latestTx] = action.payload.data?.results.filter(isTransactionListItem) ?? [];
				if (!latestTx) {
					return;
				}
				const { txInfo } = latestTx.transaction;
				const isDelayModiferTx = (await Promise.all(delayModifiers.map(async (delayModifier) => {
					const address = await delayModifier.getAddress();
					return isCustomTxInfo(txInfo) && sameAddress(txInfo.to.value, address);
				}))).some(Boolean);
				// Refetch if the most recent transaction was with a Delay Modifier or MultiSend
				// (Multiple Delay Modifier settings changes are batched into a MultiSend)
				if (isDelayModiferTx || isMultiSendTxInfo(txInfo)) {
					refetch();
				}
			}
		}));
		// Types are incorrect, but this ensures type safety
		const unsubscribe = listener instanceof Function ? listener : listener.payload.unsubscribe;
		return unsubscribe;
	}, [
		safe.chainId,
		delayModifiers,
		refetch,
		dispatch
	]);
	return useAsync(
		() => {
			if (!delayModifiers || delayModifiers.length === 0 || !web3ReadOnly) {
				return;
			}
			return getRecoveryState({
				delayModifiers,
				safeAddress,
				provider: web3ReadOnly,
				chainId: safe.chainId
			});
		},
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[
			delayModifiers,
			counter,
			refetchDep,
			web3ReadOnly,
			safeAddress,
			safe.chainId
		],
		false
	);
}
