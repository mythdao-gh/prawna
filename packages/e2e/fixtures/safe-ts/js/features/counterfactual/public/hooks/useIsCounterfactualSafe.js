import { selectIsUndeployedSafe } from "../store/undeployedSafesSlice.js";
import useSafeInfo from "../../../../hooks/useSafeInfo.js";
import { useAppSelector } from "../../../../store/index.js";
const useIsCounterfactualSafe = () => {
	const { safeAddress, safe: { chainId } } = useSafeInfo();
	return useAppSelector((state) => selectIsUndeployedSafe(state, chainId, safeAddress));
};
export default useIsCounterfactualSafe;
