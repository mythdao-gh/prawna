import { setRecoverErrorHook } from "../../../@safe-global/store/gateway/cgwClient.js";
import { stepUpRequested, stepUpSettled } from "../public/store/stepUpSlice.js";
import { isElevationRequiredError } from "../public/utils/elevation.js";
let pending;
/**
* Opens the verification dialog and resolves when it closes: true when the session is elevated.
* Requests rejected while the dialog is open share it, so one verification lets all of them retry.
*/
export const requestStepUp = (dispatch) => {
	if (!pending) {
		let resolve = () => undefined;
		const promise = new Promise((resolvePromise) => {
			resolve = resolvePromise;
		});
		pending = {
			promise,
			resolve
		};
		dispatch(stepUpRequested());
	}
	return pending.promise;
};
export const settleStepUp = (dispatch, isElevated) => {
	pending?.resolve(isElevated);
	pending = undefined;
	dispatch(stepUpSettled());
};
/**
* The gateway checks elevation in a guard, before the handler runs, so a rejected
* request wrote nothing and is safe to send again once the session is elevated.
*/
export const registerStepUpRecovery = (dispatch) => {
	setRecoverErrorHook((error) => isElevationRequiredError(error) ? requestStepUp(dispatch) : Promise.resolve(false));
	return () => setRecoverErrorHook(() => Promise.resolve(false));
};
