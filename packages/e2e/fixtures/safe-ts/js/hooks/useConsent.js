import useLocalStorage from "../services/local-storage/useLocalStorage.js";
import { useCallback } from "../stubs/react.js";
const useConsent = (storageKey) => {
	const [isConsentAccepted = false, setIsConsentAccepted] = useLocalStorage(storageKey);
	const onAccept = useCallback(() => {
		setIsConsentAccepted(true);
	}, [setIsConsentAccepted]);
	return {
		isConsentAccepted,
		onAccept
	};
};
export default useConsent;
