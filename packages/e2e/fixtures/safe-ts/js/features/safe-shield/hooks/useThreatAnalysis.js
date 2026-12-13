import { useThreatAnalysis as useThreatAnalysisUtils, useThreatAnalysisHypernative, useFinalizedThreatAnalysis } from "../../../@safe-global/utils/features/safe-shield/hooks/index.js";
import { useSigner } from "../../../hooks/wallets/useWallet.js";
import { useWeb3ReadOnly } from "../../../hooks/wallets/web3ReadOnly.js";
import { useContext, useMemo } from "../../../stubs/react.js";
import { SafeTxContext } from "../../../@safe-global/views/components/tx-flow/SafeTxContext.js";
import useSafeInfo from "../../../hooks/useSafeInfo.js";
import { useIsHypernativeEligible } from "../../hypernative/public/hooks/useIsHypernativeEligible.js";
import { useIsHypernativeFeature as useIsHypernativeFeatureEnabled } from "../../hypernative/public/hooks/useIsHypernativeFeature.js";
import { useNestedTransaction } from "../components/useNestedTransaction.js";
import { useCurrentChain } from "../../../hooks/useChains.js";
import { useNestedThreatAnalysis } from "./useNestedThreatAnalysis.js";
import { getSwapWithOtherActionsResult } from "../utils/swapWithOtherActions.js";
export function useThreatAnalysis(overrideSafeTx, hypernativeAuthToken) {
	const { safe: { chainId, version }, safeAddress } = useSafeInfo();
	const signer = useSigner();
	const web3ReadOnly = useWeb3ReadOnly();
	const { safeTx, safeMessage, safeMessageHash, txOrigin } = useContext(SafeTxContext);
	const walletAddress = signer?.address ?? "";
	const isHypernativeFeatureEnabled = useIsHypernativeFeatureEnabled();
	const { isHypernativeEligible, loading: eligibilityLoading } = useIsHypernativeEligible();
	// Hypernative analysis requires feature to be enabled AND eligibility
	const useHypernativeAnalysis = isHypernativeFeatureEnabled && isHypernativeEligible;
	const chain = useCurrentChain();
	const txToAnalyze = overrideSafeTx || safeTx || safeMessage;
	const safeTxToCheck = txToAnalyze && "data" in txToAnalyze ? txToAnalyze : undefined;
	const { isNested, isNestedLoading, nestedSafeInfo, nestedSafeTx } = useNestedTransaction(safeTxToCheck, chain);
	const mainTxProps = useMemo(() => ({
		safeAddress,
		chainId,
		data: txToAnalyze,
		walletAddress,
		origin: txOrigin,
		safeVersion: version || undefined
	}), [
		safeAddress,
		chainId,
		txToAnalyze,
		walletAddress,
		txOrigin,
		version
	]);
	const blockaidThreatAnalysis = useThreatAnalysisUtils({
		...mainTxProps,
		skip: useHypernativeAnalysis || eligibilityLoading
	});
	const hypernativeThreatAnalysis = useThreatAnalysisHypernative({
		...mainTxProps,
		authToken: hypernativeAuthToken,
		messageHash: safeMessageHash,
		skip: !useHypernativeAnalysis || !hypernativeAuthToken
	});
	const threatAnalysis = useMemo(() => {
		return useHypernativeAnalysis ? hypernativeThreatAnalysis : blockaidThreatAnalysis;
	}, [
		useHypernativeAnalysis,
		hypernativeThreatAnalysis,
		blockaidThreatAnalysis
	]);
	const nestedThreatAnalysis = useNestedThreatAnalysis(safeTxToCheck, hypernativeAuthToken);
	const combinedThreatAnalysis = useMemo(() => {
		const [mainResult, mainError, mainLoading] = threatAnalysis;
		const [nestedResult, nestedError, nestedLoading] = nestedThreatAnalysis;
		if (eligibilityLoading) {
			return [
				undefined,
				undefined,
				true
			];
		}
		if (isNestedLoading) {
			return [
				mainResult,
				mainError,
				true
			];
		}
		if (!isNested) {
			return threatAnalysis;
		}
		const combinedResult = mainResult ? {
			...mainResult,
			THREAT: [...mainResult.THREAT || [], ...nestedResult?.THREAT || []],
			CUSTOM_CHECKS: [...mainResult.CUSTOM_CHECKS || [], ...nestedResult?.CUSTOM_CHECKS || []]
		} : nestedResult;
		return [
			combinedResult,
			mainError || nestedError,
			mainLoading || nestedLoading
		];
	}, [
		threatAnalysis,
		nestedThreatAnalysis,
		isNested,
		isNestedLoading,
		eligibilityLoading
	]);
	// A nested tx executes its setGuard on the nested Safe, so validate the guard against the nested
	// tx and Safe; otherwise the outer execTransaction hides the setGuard and the check is skipped.
	const guardCheckParams = isNested ? {
		safeTx: nestedSafeTx,
		safeAddress: nestedSafeInfo?.address.value,
		safeVersion: nestedSafeInfo?.version
	} : {
		safeTx: safeTxToCheck,
		safeAddress,
		safeVersion: version
	};
	const swapWithOtherActions = useMemo(() => getSwapWithOtherActionsResult(guardCheckParams.safeTx, chainId), [guardCheckParams.safeTx, chainId]);
	const threatWithLocalChecks = useMemo(() => {
		if (!swapWithOtherActions) return combinedThreatAnalysis;
		const [result, error, loading] = combinedThreatAnalysis;
		return [
			{
				...result,
				THREAT: [swapWithOtherActions, ...result?.THREAT ?? []]
			},
			error,
			loading
		];
	}, [combinedThreatAnalysis, swapWithOtherActions]);
	return useFinalizedThreatAnalysis(threatWithLocalChecks, {
		...guardCheckParams,
		web3ReadOnly
	});
}
