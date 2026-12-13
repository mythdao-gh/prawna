import { useCallback } from "../../stubs/react.js";
import useLocalStorage from "../../services/local-storage/useLocalStorage.js";
import { SWAPS_CONSENT_STORAGE_KEY } from "./public/constants.js";
const useSwapConsent = () => {
	const [isConsentAccepted = false, setIsConsentAccepted] = useLocalStorage(SWAPS_CONSENT_STORAGE_KEY);
	const onAccept = useCallback(() => {
		setIsConsentAccepted(true);
	}, [setIsConsentAccepted]);
	return {
		isConsentAccepted,
		onAccept
	};
};
export default useSwapConsent;
