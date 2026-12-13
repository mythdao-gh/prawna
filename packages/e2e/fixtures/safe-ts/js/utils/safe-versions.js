import { hasSafeFeature as sdkHasSafeFeature } from "../stubs/@safe-global__protocol-kit.js";
// Note: backend returns `SafeInfo['version']` as `null` for unsupported contracts
export const hasSafeFeature = (feature, version) => {
	if (!version) {
		return false;
	}
	return sdkHasSafeFeature(feature, version);
};
