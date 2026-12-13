import { useCallback, useContext, useEffect } from "../../../../../stubs/react.js";
import { TxFlowContext } from "../../../../../components/tx-flow/TxFlowProvider.js";
/** Hands the review's requests to the flow, which stores them once the transaction is signed. */
export const useContinueWithRequests = (requests) => {
	const { data, onNext, setIsSubmitDisabled } = useContext(TxFlowContext);
	useEffect(() => {
		setIsSubmitDisabled(!requests);
	}, [requests, setIsSubmitDisabled]);
	useEffect(() => () => setIsSubmitDisabled(false), [setIsSubmitDisabled]);
	return useCallback(() => {
		if (!requests) return;
		onNext({
			...data,
			configurationRequests: requests
		});
	}, [
		requests,
		data,
		onNext
	]);
};
