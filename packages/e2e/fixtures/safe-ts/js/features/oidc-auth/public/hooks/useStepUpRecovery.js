import { useEffect } from "../../../../stubs/react.js";
import { useAppDispatch } from "../../../../store/index.js";
import { registerStepUpRecovery } from "../../services/stepUpSession.js";
/** Call once globally, from `InitApp`; `StepUpDialog` must be mounted too, or a gated request waits forever. */
export const useStepUpRecovery = () => {
	const dispatch = useAppDispatch();
	useEffect(() => registerStepUpRecovery(dispatch), [dispatch]);
};
