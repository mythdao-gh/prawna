import { useMemo } from "../../../../../../stubs/react.js";
import { useSafeScope } from "../../../../../../@safe-global/views/components/tx-flow/safe-scope/context.js";
import { getSpendingLimitTokens } from "../utils/spendingLimitTokens.js";
/** The tokens of the spending limits, active or queued, of the Safe picked in the flow, from the Space's policies. */
export const useSpendingLimitTokens = ({ policies, isLoading, isError, refetch }) => {
	const scope = useSafeScope();
	const chainId = scope?.chainId;
	const safeAddress = scope?.safeAddress;
	const tokens = useMemo(() => chainId && safeAddress ? getSpendingLimitTokens(policies, {
		chainId,
		address: safeAddress
	}) : [], [
		policies,
		chainId,
		safeAddress
	]);
	return {
		tokens,
		isLoading,
		isError,
		refetch
	};
};
