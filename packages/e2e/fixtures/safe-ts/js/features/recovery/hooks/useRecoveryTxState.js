import { useClock } from "./useClock.js";
import { selectDelayModifierByTxHash } from "../public/store/selectors.js";
import recoveryStore from "../components/RecoveryContext.js";
import { sameAddress } from "../../../@safe-global/utils/utils/addresses.js";
export function useRecoveryTxState({ validFrom, expiresAt, transactionHash, args, address }) {
	const { state, pending } = recoveryStore.useStore() || {};
	const recovery = state?.[0];
	const delayModifier = recovery && selectDelayModifierByTxHash(recovery, transactionHash);
	// We don't display seconds in the interface, so we can use a 60s interval
	const timestamp = useClock(6e4);
	const remainingMs = Number(validFrom) - timestamp;
	const isValid = remainingMs <= 0;
	const isExpired = expiresAt !== null ? Number(expiresAt) <= Date.now() : false;
	// Check module address in case multiple Delay Modifiers enabled
	const isNext = !delayModifier || sameAddress(delayModifier.address, address) && BigInt(args.queueNonce) === BigInt(delayModifier.txNonce);
	const isExecutable = isNext && isValid && !isExpired;
	const isPending = !!pending?.[args.txHash];
	const remainingSeconds = isValid ? 0 : Math.ceil(remainingMs / 1e3);
	return {
		isNext,
		isExecutable,
		isExpired,
		remainingSeconds,
		isPending
	};
}
