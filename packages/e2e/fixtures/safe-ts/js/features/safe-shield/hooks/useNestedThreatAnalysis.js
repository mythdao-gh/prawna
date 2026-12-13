import { useThreatAnalysis as useThreatAnalysisUtils, useThreatAnalysisHypernative } from "../../../@safe-global/utils/features/safe-shield/hooks/index.js";
import { useSigner } from "../../../hooks/wallets/useWallet.js";
import { useContext, useMemo } from "../../../stubs/react.js";
import { SafeTxContext } from "../../../@safe-global/views/components/tx-flow/SafeTxContext.js";
import useSafeInfo from "../../../hooks/useSafeInfo.js";
import { useIsHypernativeEligible } from "../../hypernative/public/hooks/useIsHypernativeEligible.js";
import { useIsHypernativeFeature as useIsHypernativeFeatureEnabled } from "../../hypernative/public/hooks/useIsHypernativeFeature.js";
import { useNestedTransaction } from "../components/useNestedTransaction.js";
import { useCurrentChain } from "../../../hooks/useChains.js";
/**
* Hook for fetching threat analysis data for a nested Safe transaction
* @param overrideSafeTx - The Safe transaction to analyze
* @param hypernativeAuthToken - The Hypernative authentication token
* @returns AsyncResult containing threat analysis results with loading and error states
*/
export function useNestedThreatAnalysis(overrideSafeTx, hypernativeAuthToken) {
	const { safe: { chainId, version }, safeAddress } = useSafeInfo();
	const signer = useSigner();
	const { safeTx, safeMessage, txOrigin } = useContext(SafeTxContext);
	const walletAddress = signer?.address ?? "";
	const isHypernativeFeatureEnabled = useIsHypernativeFeatureEnabled();
	const { isHypernativeEligible, loading: eligibilityLoading } = useIsHypernativeEligible();
	// Hypernative analysis requires feature to be enabled AND eligibility
	const useHypernativeAnalysis = isHypernativeFeatureEnabled && isHypernativeEligible;
	const chain = useCurrentChain();
	const txToAnalyze = overrideSafeTx || safeTx || safeMessage;
	const safeTxToCheck = txToAnalyze && "data" in txToAnalyze ? txToAnalyze : undefined;
	const { nestedSafeInfo, nestedSafeTx, isNested } = useNestedTransaction(safeTxToCheck, chain);
	const nestedTxProps = useMemo(() => ({
		safeAddress: nestedSafeInfo?.address.value ?? safeAddress,
		chainId,
		data: isNested ? nestedSafeTx : undefined,
		walletAddress,
		origin: txOrigin,
		safeVersion: nestedSafeInfo?.version ?? version ?? undefined
	}), [
		nestedSafeInfo,
		safeAddress,
		chainId,
		isNested,
		nestedSafeTx,
		walletAddress,
		txOrigin,
		version
	]);
	const nestedBlockaidAnalysis = useThreatAnalysisUtils({
		...nestedTxProps,
		skip: useHypernativeAnalysis || !isNested || eligibilityLoading
	});
	const nestedHypernativeAnalysis = useThreatAnalysisHypernative({
		...nestedTxProps,
		authToken: hypernativeAuthToken,
		skip: !useHypernativeAnalysis || !hypernativeAuthToken || !isNested
	});
	if (!isNested) {
		return [
			undefined,
			undefined,
			false
		];
	}
	if (eligibilityLoading) {
		return [
			undefined,
			undefined,
			true
		];
	}
	if (useHypernativeAnalysis) {
		return nestedHypernativeAnalysis;
	}
	return nestedBlockaidAnalysis;
}
