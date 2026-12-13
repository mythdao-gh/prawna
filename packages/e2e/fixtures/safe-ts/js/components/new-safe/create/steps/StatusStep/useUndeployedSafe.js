import { selectUndeployedSafes } from "../../../../../features/counterfactual/public/store/undeployedSafesSlice.js";
import useChainId from "../../../../../hooks/useChainId.js";
import { useAppSelector } from "../../../../../store/index.js";
import { PayMethod } from "../../../../../@safe-global/utils/features/counterfactual/types.js";
// Returns the undeployed safe for the current network
const useUndeployedSafe = () => {
	const chainId = useChainId();
	const undeployedSafes = useAppSelector(selectUndeployedSafes);
	const undeployedSafe = undeployedSafes[chainId] && Object.entries(undeployedSafes[chainId]).find((undeployedSafe) => {
		return undeployedSafe[1].status.type === PayMethod.PayNow;
	});
	return undeployedSafe || [];
};
export default useUndeployedSafe;
