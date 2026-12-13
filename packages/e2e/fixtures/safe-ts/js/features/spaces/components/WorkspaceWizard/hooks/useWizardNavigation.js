import { useCallback } from "../../../../../stubs/react.js";
import { useRouter } from "../../../../../stubs/next.js";
import useOnboardingExit from "../../CreateSpaceOnboarding/hooks/useOnboardingExit.js";
import { useEnabledWizardSteps } from "./useEnabledWizardSteps.js";
/**
* Back, Next and the step counter for one step, all derived from the step list. Only for a step the wizard has
* mounted: the wizard waits until the steps are known.
*/
export const useWizardNavigation = (stepId) => {
	const router = useRouter();
	const enabledSteps = useEnabledWizardSteps();
	if (!enabledSteps) throw new Error("The onboarding steps are not known yet; mount the step below the wizard");
	const steps = enabledSteps;
	const { onExit, hasNoSpaces } = useOnboardingExit(false);
	const index = steps.findIndex((step) => step.id === stepId);
	const safe = typeof router.query.safe === "string" ? router.query.safe : undefined;
	const goTo = useCallback((step, method = "push") => void router[method]({
		pathname: step.route,
		query: safe ? { safe } : {}
	}), [router, safe]);
	const goNext = useCallback(() => {
		const next = steps[index + 1];
		if (next) goTo(next);
	}, [
		steps,
		index,
		goTo
	]);
	const goBack = useCallback(() => {
		const previous = steps[index - 1];
		if (previous) goTo(previous);
		else onExit();
	}, [
		steps,
		index,
		goTo,
		onExit
	]);
	return {
		steps,
		stepNumber: index + 1,
		totalSteps: steps.length,
		isLastStep: index === steps.length - 1,
		goTo,
		goNext,
		goBack,
		onExit,
		hasNoSpaces
	};
};
