import { usePolicyGuard } from "../../../../../policy-guard/public/hooks/usePolicyGuard.js";
/** The policy guard read of the picked Safe as one banner state; none until a Safe is picked. */
export const useGuardStatus = (target) => {
	const { state, isLoading, isRetrying, error, refetch } = usePolicyGuard(target);
	if (!target) return { retry: refetch };
	if (state) return {
		guard: state,
		retry: refetch
	};
	if (error) return {
		guard: { status: isRetrying ? "loading" : "error" },
		retry: refetch
	};
	if (isLoading) return {
		guard: { status: "loading" },
		retry: refetch
	};
	// A settled read with nothing to show means CGW has no such Safe: it is counterfactual
	return {
		guard: { status: "not-activated" },
		retry: refetch
	};
};
