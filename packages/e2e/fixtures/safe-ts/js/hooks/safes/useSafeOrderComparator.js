import { useMemo } from "../../stubs/react.js";
import { useAppSelector } from "../../store/index.js";
import { selectManualOrder, selectOrderByPreference } from "../../store/orderByPreferenceSlice.js";
import { getComparator } from "./comparators.js";
/**
* Resolves the active safe-list comparator for a given ordering scope. The sort direction
* (Name / Last visited / Manual) is a single global preference; when it's Manual, the scope's
* persisted custom order is applied. Callers that pass no scope (or a scope with no saved order)
* fall back to Name under Manual, so non-reorderable lists never render in an arbitrary order.
*/
export const useSafeOrderComparator = (scope) => {
	const { orderBy } = useAppSelector(selectOrderByPreference);
	const manualOrder = useAppSelector((state) => scope ? selectManualOrder(state, scope) : undefined);
	return useMemo(() => getComparator(orderBy, manualOrder), [orderBy, manualOrder]);
};
