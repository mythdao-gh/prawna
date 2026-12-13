import { useContext } from "../stubs/react.js";
import { GeoblockingContext } from "../components/common/GeoblockingProvider.js";
import useSafeInfo from "./useSafeInfo.js";
import { useHasFeature } from "./useChains.js";
import { FEATURES } from "../@safe-global/utils/utils/chains.js";
import { SAFE_TOKEN_ADDRESSES } from "../config/constants.js";
export function useSafeTokenEnabled() {
	const isBlockedCountry = useContext(GeoblockingContext);
	const { safe, safeLoaded } = useSafeInfo();
	const hasSafeTokenFeature = useHasFeature(FEATURES.SAFE_STAKING);
	return !isBlockedCountry && safeLoaded && !!hasSafeTokenFeature && !!SAFE_TOKEN_ADDRESSES[safe.chainId];
}
