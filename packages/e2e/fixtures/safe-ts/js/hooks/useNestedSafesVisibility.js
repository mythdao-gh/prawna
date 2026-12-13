import { useMemo } from "../stubs/react.js";
import { useFilteredNestedSafes } from "./useFilteredNestedSafes.js";
import { useCuratedNestedSafes } from "./useCuratedNestedSafes.js";
import { sameAddress } from "../@safe-global/utils/utils/addresses.js";
/**
* Combined hook that manages nested safes visibility using curation model:
* 1. Validation results (valid/invalid based on deployer) - for warning display
* 2. Curation state (user-selected safes) - for visibility
*
* Visibility rules:
* - Before curation: show all safes in manage mode
* - After curation: show only curated (selected) safes
*/
export function useNestedSafesVisibility(rawNestedSafes, chainId) {
	const { validatedSafes, isLoading, startFiltering, hasStarted } = useFilteredNestedSafes(rawNestedSafes, chainId);
	const { curatedAddresses, hasCompletedCuration } = useCuratedNestedSafes();
	const allSafesWithStatus = useMemo(() => {
		// Before validation starts, return with assumed valid status
		if (!hasStarted || isLoading) {
			return rawNestedSafes.map((address) => ({
				address,
				isValid: true,
				isCurated: curatedAddresses.some((curated) => sameAddress(curated, address))
			}));
		}
		return validatedSafes.map((validated) => ({
			address: validated.address,
			isValid: validated.isValid,
			isCurated: curatedAddresses.some((curated) => sameAddress(curated, validated.address))
		}));
	}, [
		validatedSafes,
		curatedAddresses,
		hasStarted,
		isLoading,
		rawNestedSafes
	]);
	const visibleSafes = useMemo(() => {
		// If curation is not complete, show no safes in dropdown (user sees manage mode)
		// If curation is complete, show only curated safes
		if (!hasCompletedCuration) {
			return [];
		}
		return allSafesWithStatus.filter((safe) => safe.isCurated);
	}, [allSafesWithStatus, hasCompletedCuration]);
	return {
		allSafesWithStatus,
		visibleSafes,
		hasCompletedCuration,
		isLoading,
		startFiltering,
		hasStarted
	};
}
