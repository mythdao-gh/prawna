import useLocalStorage from "../../../../services/local-storage/useLocalStorage.js";
export const TWO_FACTOR_AWARENESS_DISMISSED_KEY = "twoFactorAwarenessDismissed";
export function useTwoFactorAwarenessDismissed() {
	const [isDismissed = false, setIsDismissed] = useLocalStorage(TWO_FACTOR_AWARENESS_DISMISSED_KEY);
	return [isDismissed, () => setIsDismissed(true)];
}
