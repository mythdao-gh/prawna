import useAsync from "../../../@safe-global/utils/hooks/useAsync.js";
import useDebounce from "../../../@safe-global/utils/hooks/useDebounce.js";
import { useMemoDeepCompare } from "../../../@safe-global/utils/features/safe-shield/hooks/util-hooks/useMemoDeepCompare.js";
import ErrorCodes from "../../../@safe-global/utils/services/exceptions/ErrorCodes.js";
import { FEATURES } from "../../../@safe-global/utils/utils/chains.js";
import { decodeGuardCheckFailure, encodeGuardCheck } from "../../../@safe-global/utils/services/policy-guard/index.js";
import { useWeb3ReadOnly } from "../../../hooks/wallets/web3ReadOnly.js";
import { getRpcErrorContext } from "../../../hooks/wallets/rpcEndpointInfo.js";
import useSafeInfo from "../../../hooks/useSafeInfo.js";
import { useHasFeature } from "../../../hooks/useChains.js";
import { logError } from "../../../services/exceptions/index.js";
import { extractRevertData } from "../../../utils/customErrorRegistry.js";
import { isRateLimitError } from "../../../utils/transaction-errors.js";
import { isPolicyGuardOnChain } from "../../policy-guard/public/services/policyEngineDeployments.js";
const DEBOUNCE_MS = 500;
/**
* Simulates the guard's checkTransaction per call, with the Safe as caller, and returns the first refusal.
* Neither flag is set until there is a verdict for the current calls; a call the guard can't judge gives none.
*/
export const useGuardPolicyChecks = (calls) => {
	const { safeAddress, safe } = useSafeInfo();
	const provider = useWeb3ReadOnly();
	const isEnabled = useHasFeature(FEATURES.POLICY_RECIPIENT_ALLOWLIST) === true;
	const guard = safe?.guard?.value;
	const currentCalls = useMemoDeepCompare(() => calls, [calls]);
	const checkedCalls = useDebounce(currentCalls, DEBOUNCE_MS);
	const isApplicable = isEnabled && isPolicyGuardOnChain(safe.chainId, guard) && !!safeAddress && !!currentCalls?.length;
	const [verdict] = useAsync(async () => {
		if (!isApplicable || !guard || !provider || !checkedCalls?.length) return undefined;
		for (const call of checkedCalls) {
			try {
				await provider.call({
					from: safeAddress,
					to: guard,
					data: encodeGuardCheck(call)
				});
			} catch (error) {
				const blocked = decodeGuardCheckFailure(extractRevertData(error));
				if (blocked.status !== "unknown") return {
					calls: checkedCalls,
					blocked
				};
				if (!isRateLimitError(error)) logError(ErrorCodes._656, error, getRpcErrorContext(provider));
				return undefined;
			}
		}
		return { calls: checkedCalls };
	}, [
		isApplicable,
		checkedCalls,
		provider,
		safeAddress,
		guard
	]);
	const current = isApplicable && verdict?.calls === currentCalls ? verdict : undefined;
	return {
		blocked: current?.blocked,
		isAllowed: !!current && !current.blocked
	};
};
