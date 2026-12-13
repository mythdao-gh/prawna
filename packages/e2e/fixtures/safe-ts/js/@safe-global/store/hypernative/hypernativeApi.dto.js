export function isHypernativeAssessmentFailedResponse(error) {
	return typeof error === "object" && error != null && "error" in error && "success" in error && error.success === false;
}
const RECONNECT_REQUIRED_ERROR_CODE = 1038;
export function isHypernativeReconnectRequiredError(error) {
	return isHypernativeAssessmentFailedResponse(error) && error.errorCode === RECONNECT_REQUIRED_ERROR_CODE;
}
function isStatusFailedError(error) {
	return typeof error === "object" && error != null && "status" in error && error.status === "FAILED" && "error" in error && typeof error.error === "object" && error.error != null && "reason" in error.error && "message" in error.error;
}
export function isHypernativeBatchAssessmentErrorResponse(error) {
	return isStatusFailedError(error);
}
export function isHypernativeMessageAssessmentErrorResponse(error) {
	return isStatusFailedError(error);
}
