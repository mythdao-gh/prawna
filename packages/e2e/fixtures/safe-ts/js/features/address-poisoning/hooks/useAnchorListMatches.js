import { useMemo } from "../../../stubs/react.js";
import { useAppSelector } from "../../../store/index.js";
import { useHasFeature } from "../../../hooks/useChains.js";
import { FEATURES } from "../../../@safe-global/utils/utils/chains.js";
import { detectAnchorMatches } from "../../../@safe-global/utils/utils/addressSimilarity.js";
import { selectAnchorIndex } from "../public/store/anchorIndex.js";
/**
* Annotate each list address with the trusted anchor it resembles. Anchors come from local trust
* state (never fetched, so unpoisonable); an address that IS an anchor is not annotated.
* Flag-gated by ADDRESS_POISONING_PROTECTION — empty map when off. Pass a stable `addresses`.
*/
const useAnchorListMatches = (addresses) => {
	const isEnabled = useHasFeature(FEATURES.ADDRESS_POISONING_PROTECTION);
	const anchorIndex = useAppSelector(selectAnchorIndex);
	return useMemo(() => {
		if (!isEnabled || addresses.length === 0) return new Map();
		return detectAnchorMatches(addresses, anchorIndex);
	}, [
		isEnabled,
		addresses,
		anchorIndex
	]);
};
export default useAnchorListMatches;
