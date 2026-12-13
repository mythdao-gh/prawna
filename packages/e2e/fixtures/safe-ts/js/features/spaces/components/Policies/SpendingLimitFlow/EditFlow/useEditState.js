import { useCallback, useMemo } from "../../../../../../stubs/react.js";
import { useExistingSpendingLimits } from "../ExistingSpendingLimitsProvider.js";
import { describeRemovals, findPendingRemovals } from "../utils/removals.js";
import { hasEditChanges } from "../utils/hasEditChanges.js";
import { toSpendingLimitFormValues } from "../../../../../../@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/utils/prefill.js";
import { useIsEditMode } from "../../../../../../@safe-global/views/features.js";
/**
* Everything the form only knows in edit mode, judged against the limits the Safe holds.
*
* @param form - The form's own methods; the provider is mounted below the caller, so this cannot
*   come from `useFormContext`.
* @returns All-quiet defaults in the create flow, where there is no baseline to differ from.
*
* @remarks
* Both memos key on `policyKey` rather than on the values themselves: `watch` hands back the same
* array mutated in place every render, so a reference dependency would never fire. That is what the
* `exhaustive-deps` disables below stand for, and the reason they live here rather than in the form.
*/
export const useEditState = (form) => {
	const { watch, getValues, reset } = form;
	const isEditMode = useIsEditMode();
	const { limits: baseline } = useExistingSpendingLimits();
	const spenders = watch("spenders") ?? [];
	const policyKey = spenders.map((spender) => `${spender?.address ?? ""}>${(spender?.limits ?? []).map((limit) => `${limit?.tokenAddress ?? ""}:${limit?.amount ?? ""}:${limit?.resetTime ?? ""}`).join("|")}`).join(",");
	const removals = useMemo(
		() => isEditMode && baseline ? findPendingRemovals(baseline, getValues()) : undefined,
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[
			isEditMode,
			baseline,
			policyKey
		]
	);
	const isUnchangedEdit = useMemo(
		() => isEditMode && baseline !== undefined && !hasEditChanges(baseline, getValues()),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[
			isEditMode,
			baseline,
			policyKey
		]
	);
	// Back from the review step remounts the form with what was submitted, so `defaultValues` is no
	// longer the policy as the chain holds it — the only stable thing to restore is the chain itself.
	const discardChanges = useCallback(() => reset(toSpendingLimitFormValues(getValues("safe"), baseline ?? [])), [
		reset,
		getValues,
		baseline
	]);
	const isEmptyPolicy = spenders.every((spender) => !spender?.address);
	const removalCopy = removals && removals.limits > 0 ? describeRemovals(removals, isEmptyPolicy) : undefined;
	return {
		removalCopy,
		discardChanges,
		isUnchangedEdit
	};
};
