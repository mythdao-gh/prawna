import { useContext } from "../../../../stubs/react.js";
import { QueueAssessmentContext } from "../components/QueueAssessmentContext.js";
/**
* Hook to get assessment data for a specific transaction hash
* Uses the QueueAssessmentContext to retrieve assessment results
*
* @param safeTxHash - The safeTxHash of the transaction
* @returns AsyncResult containing threat analysis results, or undefined if not available
*/
export function useHnQueueAssessmentResult(safeTxHash) {
	const context = useContext(QueueAssessmentContext);
	if (!safeTxHash || !context) {
		return undefined;
	}
	return context.assessments[safeTxHash];
}
