import { useContext } from "../../../../stubs/react.js";
import { QueueAssessmentContext } from "../components/QueueAssessmentContext.js";
/**
* Hook to access the QueueAssessmentContext
* Provides access to assessments, loading state, and setPages function
*
* @returns QueueAssessmentContextValue
* @throws Error if used outside HnQueueAssessmentProvider
*/
export function useHnQueueAssessment() {
	const context = useContext(QueueAssessmentContext);
	if (!context) {
		throw new Error("useHnQueueAssessment must be used within a HnQueueAssessmentProvider");
	}
	return context;
}
