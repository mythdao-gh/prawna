import { getResetTimeOptions } from "../../../../../spending-limits/public/constants.js";
import { CANONICAL_FREQUENCIES } from "../../../../../../@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/Summary/constants.js";
/** A test-chain period has no designed wording, so it reuses the label the form's dropdown showed. */
export const describeFrequency = (resetTimeMin, chainId) => {
	const canonical = CANONICAL_FREQUENCIES[resetTimeMin];
	if (canonical) return {
		label: canonical.label,
		adjective: canonical.adjective
	};
	const option = getResetTimeOptions(chainId).find((candidate) => candidate.value === resetTimeMin);
	return { label: option?.label ?? `${resetTimeMin} minutes` };
};
