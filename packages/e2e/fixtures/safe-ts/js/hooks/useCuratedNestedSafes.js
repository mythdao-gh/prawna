import { useMemo } from "../stubs/react.js";
import { useAppSelector } from "../store/index.js";
import { selectCuratedNestedSafes } from "../store/settingsSlice.js";
import useSafeAddress from "./useSafeAddress.js";
// Stable empty array reference to prevent infinite re-renders
const EMPTY_ADDRESSES = [];
/**
* Hook to access curation state for nested safes of the current parent safe.
* Returns the curated addresses, curation completion status, and last modified timestamp.
*/
export function useCuratedNestedSafes() {
	const parentSafeAddress = useSafeAddress();
	const curationState = useAppSelector((state) => selectCuratedNestedSafes(state, parentSafeAddress));
	// Memoize the result to maintain stable references
	return useMemo(() => ({
		curatedAddresses: curationState?.selectedAddresses ?? EMPTY_ADDRESSES,
		hasCompletedCuration: curationState?.hasCompletedCuration ?? false,
		lastModified: curationState?.lastModified
	}), [curationState]);
}
