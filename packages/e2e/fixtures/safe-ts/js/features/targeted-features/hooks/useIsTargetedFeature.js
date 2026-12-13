import { useEffect } from "../../../stubs/react.js";
import { useIsOutreachSafe } from "../public/hooks/useIsOutreachSafe.js";
import { useHasFeature } from "../../../hooks/useChains.js";
import useLocalStorage from "../../../services/local-storage/useLocalStorage.js";
import { TARGETED_FEATURES } from "../constants.js";
const UNLOCKED_FEATURES_LS_KEY = "unlockedFeatures";
export function useIsTargetedFeature(feature) {
	const hasFeature = useHasFeature(feature);
	const outreachId = TARGETED_FEATURES.find((f) => f && f["feature"] === feature)["id"];
	const { isTargeted, loading } = useIsOutreachSafe(outreachId);
	// Should a targeted Safe have been opened, we "unlock" the feature across the app
	const [unlockedFeatures = [], setUnlockedFeatures] = useLocalStorage(UNLOCKED_FEATURES_LS_KEY);
	const isUnlocked = unlockedFeatures.includes(feature);
	useEffect(() => {
		if (!loading && hasFeature && isTargeted && !isUnlocked) {
			setUnlockedFeatures([...unlockedFeatures, feature]);
		}
	}, [
		feature,
		hasFeature,
		isTargeted,
		isUnlocked,
		loading,
		setUnlockedFeatures,
		unlockedFeatures
	]);
	return !!hasFeature && (isTargeted && !loading || isUnlocked);
}
