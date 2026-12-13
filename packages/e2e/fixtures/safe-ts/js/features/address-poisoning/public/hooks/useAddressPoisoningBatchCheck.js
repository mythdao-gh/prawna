import { useMemo } from "../../../../stubs/react.js";
import { useHasFeature } from "../../../../hooks/useChains.js";
import { useAppSelector } from "../../../../store/index.js";
import { FEATURES } from "../../../../@safe-global/utils/utils/chains.js";
import { selectAnchorIndex } from "../store/anchorIndex.js";
import useSimilarityClusters from "./useSimilarityClusters.js";
const NO_ADDRESSES = [];
/** Lowercased batch addresses that look like a saved address or another one in the batch; saved ones are skipped. */
const useAddressPoisoningBatchCheck = (addresses) => {
	const isEnabled = useHasFeature(FEATURES.ADDRESS_POISONING_PROTECTION);
	const anchorIndex = useAppSelector(selectAnchorIndex);
	const candidates = useMemo(() => isEnabled ? addresses.filter((address) => !anchorIndex.isAnchor(address)) : NO_ADDRESSES, [
		isEnabled,
		addresses,
		anchorIndex
	]);
	return useSimilarityClusters(candidates).flagged;
};
export default useAddressPoisoningBatchCheck;
