import { useMemo } from "../../../../../stubs/react.js";
import { useSafeProFlag } from "../../../../../hooks/useIsSafeProEnabled.js";
import useIsSurveyEnabled from "../../../../../hooks/useIsSurveyEnabled.js";
import { getEnabledSteps } from "../steps.js";
/** The onboarding steps the current flags turn on, in order; undefined until both flags are known. */
export const useEnabledWizardSteps = () => {
	const isSafePro = useSafeProFlag();
	const isSurveyEnabled = useIsSurveyEnabled();
	return useMemo(() => isSafePro === undefined || isSurveyEnabled === undefined ? undefined : getEnabledSteps({
		isSafePro,
		isSurveyEnabled
	}), [isSafePro, isSurveyEnabled]);
};
