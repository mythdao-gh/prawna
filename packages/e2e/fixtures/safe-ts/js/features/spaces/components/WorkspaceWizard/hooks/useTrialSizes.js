import { useMemo } from "../../../../../stubs/react.js";
import { skipToken } from "../../../../../stubs/@reduxjs__toolkit__query.js";
import { useBillingGetTrialPlansV1Query } from "../../../../../@safe-global/store/gateway/AUTO_GENERATED/billing.js";
import { useIsSafeProEnabled } from "../../../../../hooks/useIsSafeProEnabled.js";
import { getTrialPeriodDays, groupOffersByPlan, splitPlansByTrial } from "../../../hooks/billing/paymentLinks.js";
import { trialSizes } from "../../Plans/planTiers.js";
/** The trial sizes a brand-new Workspace can start; `sizes` is undefined while they load. */
export const useTrialSizes = () => {
	const isSafePro = useIsSafeProEnabled();
	const { currentData, isLoading, isError, refetch } = useBillingGetTrialPlansV1Query(isSafePro ? undefined : skipToken);
	const { trialPlans } = useMemo(() => splitPlansByTrial(groupOffersByPlan(currentData ?? [])), [currentData]);
	const sizes = useMemo(() => currentData ? trialSizes(trialPlans) : undefined, [currentData, trialPlans]);
	return {
		sizes,
		trialPeriodDays: getTrialPeriodDays(trialPlans),
		isLoading,
		isError,
		refetch
	};
};
