import { useState } from "../../../stubs/react.js";
import { trackEvent } from "../../../services/analytics/index.js";
import { MODALS_CATEGORY } from "../../../services/analytics/events/modals.js";
export const useCardStepper = ({ steps, initialData, initialStep, eventCategory = MODALS_CATEGORY, onClose, setWidgetStep }) => {
	const [activeStep, setActiveStep] = useState(initialStep || 0);
	const [stepData, setStepData] = useState(initialData);
	const handleNext = () => {
		setActiveStep((prevActiveStep) => prevActiveStep + 1);
		setWidgetStep && setWidgetStep((prevActiveStep) => prevActiveStep + 1);
		trackEvent({
			category: eventCategory,
			action: lastStep ? "Submit" : "Next",
			label: activeStep
		});
	};
	const handleBack = (data) => {
		setActiveStep((prevActiveStep) => prevActiveStep - 1);
		setWidgetStep && setWidgetStep((prevActiveStep) => prevActiveStep - 1);
		trackEvent({
			category: eventCategory,
			action: firstStep ? "Cancel" : "Back",
			label: activeStep
		});
		if (data) {
			setStepData((previous) => ({
				...previous,
				...data
			}));
		}
	};
	const setStep = (step) => {
		setActiveStep(step);
		setWidgetStep && setWidgetStep(step);
	};
	const firstStep = activeStep === 0;
	const lastStep = activeStep === steps.length - 1;
	const onBack = firstStep ? onClose : handleBack;
	const onSubmit = (data) => {
		if (lastStep) {
			onClose();
			return;
		}
		setStepData((previous) => ({
			...previous,
			...data
		}));
		handleNext();
	};
	return {
		onBack,
		onSubmit,
		setStep,
		activeStep,
		stepData,
		firstStep,
		setStepData
	};
};
