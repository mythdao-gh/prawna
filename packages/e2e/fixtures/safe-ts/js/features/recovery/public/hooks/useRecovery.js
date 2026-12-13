import { FEATURES } from "../../../../@safe-global/utils/utils/chains.js";
import { useHasFeature } from "../../../../hooks/useChains.js";
import store from "../../components/RecoveryContext.js";
const NO_RECOVERY = [
	undefined,
	undefined,
	false
];
function useRecovery() {
	const isRecoveryEnabled = useHasFeature(FEATURES.RECOVERY);
	const state = store.useStore()?.state;
	return isRecoveryEnabled && state ? state : NO_RECOVERY;
}
export default useRecovery;
