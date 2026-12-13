import { useWeb3ReadOnly } from "../../../../hooks/wallets/web3ReadOnly.js";
import useSafeInfo from "../../../../hooks/useSafeInfo.js";
import useAsync from "../../../../@safe-global/utils/hooks/useAsync.js";
import { useHasFeature } from "../../../../hooks/useChains.js";
import { FEATURES } from "../../../../@safe-global/utils/utils/chains.js";
import { isHypernativeGuard } from "../../services/hypernativeGuardCheck.js";
/**
* Hook to check if the current Safe has a HypernativeGuard installed
*
* @returns HypernativeGuardCheckResult with isHypernativeGuard flag and loading state
*/
export const useIsHypernativeGuard = () => {
	const { safe, safeLoaded, safeLoading } = useSafeInfo();
	const web3ReadOnly = useWeb3ReadOnly();
	const skipAbiCheck = useHasFeature(FEATURES.HYPERNATIVE_RELAX_GUARD_CHECK);
	const [isHnGuard, , loading] = useAsync(async () => {
		// Don't check if Safe is not loaded yet or if there's no provider
		// Return false instead of undefined to clear previous cached values
		if (!safeLoaded || !web3ReadOnly) {
			return false;
		}
		// If there's no guard, we know it's not a HypernativeGuard
		if (!safe.guard) {
			return false;
		}
		try {
			// Check if the guard is a HypernativeGuard
			// Pass the skipAbiCheck flag from the feature flag
			return await isHypernativeGuard(safe.chainId, safe.guard.value, web3ReadOnly, skipAbiCheck);
		} catch {
			// On error (e.g. RPC failure), return false but don't cache it. The
			// failure is reported once by the service layer; reporting it again
			// here would double-count it, and once per render at that — this hook
			// has several concurrent owners on a single page.
			return false;
		}
	}, [
		safe.chainId,
		safe.guard,
		safeLoaded,
		web3ReadOnly,
		skipAbiCheck
	], false);
	return {
		isHypernativeGuard: isHnGuard ?? false,
		loading: safeLoading || safeLoaded && (!web3ReadOnly || loading)
	};
};
