import { isActiveAllowlistPolicy, isAllowlistPolicy, isSamePolicySafe } from "../../../../../@safe-global/views/features/spaces/components/Policies/types.js";
const rootOf = (policy) => policy.status === "active" ? policy.scheduledChange?.root : policy.root;
/** Whether CGW already serves what the executed transaction of `held` changed on its Safe. */
export const isAllowlistChangeServed = (held, policies) => {
	const rows = policies.filter((policy) => isAllowlistPolicy(policy) && policy.status !== "activating" && isSamePolicySafe(policy.safe, held.safe));
	if (held.appliesOnExecution) return rows.some(isActiveAllowlistPolicy);
	if (held.step === "remove-guard") return !rows.some((row) => row.status === "active" && row.awaitingGuardRemoval);
	if (held.step === "apply") return !rows.some((row) => rootOf(row) === held.root);
	return rows.some((row) => row.status === "active" && row.scheduledChange?.root === held.root);
};
