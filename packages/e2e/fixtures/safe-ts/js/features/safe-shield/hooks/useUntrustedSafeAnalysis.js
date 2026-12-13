import { useMemo, useCallback } from "../../../stubs/react.js";
import { Severity, SafeStatus } from "../../../@safe-global/utils/features/safe-shield/types/index.js";
import useIsTrustedSafe from "../../../hooks/useIsTrustedSafe.js";
import useSafeInfo from "../../../hooks/useSafeInfo.js";
import { useTrustSafe } from "../../myAccounts/public/hooks/useTrustSafe.js";
/**
* Hook for analyzing if the current Safe is untrusted.
* A Safe is trusted if it's either pinned or curated as a nested safe.
* Returns the analysis result and a function to add the Safe to the trusted list.
*/
const useUntrustedSafeAnalysis = () => {
	const isTrusted = useIsTrustedSafe();
	const { safe, safeAddress, safeLoaded } = useSafeInfo();
	const { trustSafe } = useTrustSafe();
	const safeAnalysis = useMemo(() => {
		// No Safe picked yet, so there is nothing to vouch for.
		if (!safeLoaded || isTrusted) return null;
		return {
			severity: Severity.CRITICAL,
			type: SafeStatus.UNTRUSTED,
			title: "Not in your accounts",
			description: "You're creating a transaction from a Safe that isn't in your accounts. Add it if you recognize it."
		};
	}, [safeLoaded, isTrusted]);
	const addToTrustedList = useCallback(() => {
		const chainId = safe?.chainId;
		if (!chainId || !safeAddress) return;
		trustSafe({
			chainId,
			address: safeAddress,
			owners: safe?.owners,
			threshold: safe?.threshold
		});
	}, [
		safe?.chainId,
		safe?.owners,
		safe?.threshold,
		safeAddress,
		trustSafe
	]);
	return {
		safeAnalysis,
		addToTrustedList
	};
};
export default useUntrustedSafeAnalysis;
