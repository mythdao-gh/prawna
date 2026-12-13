import { useEffect, useRef, useState } from "../../../stubs/react.js";
const APP_LOAD_ERROR_TIMEOUT = 3e4;
const APP_SLOW_LOADING_WARNING_TIMEOUT = 15e3;
const APP_LOAD_ERROR = "There was an error loading the Safe App. There might be a problem with the Safe App provider.";
const useAppIsLoading = () => {
	const [appIsLoading, setAppIsLoading] = useState(true);
	const [isLoadingSlow, setIsLoadingSlow] = useState(false);
	const [, setAppLoadError] = useState(false);
	const iframeRef = useRef(null);
	const timer = useRef(0);
	const errorTimer = useRef(0);
	useEffect(() => {
		const clearTimeouts = () => {
			clearTimeout(timer.current);
			clearTimeout(errorTimer.current);
		};
		if (appIsLoading) {
			timer.current = window.setTimeout(() => {
				setIsLoadingSlow(true);
			}, APP_SLOW_LOADING_WARNING_TIMEOUT);
			errorTimer.current = window.setTimeout(() => {
				setAppLoadError(() => {
					throw Error(APP_LOAD_ERROR);
				});
			}, APP_LOAD_ERROR_TIMEOUT);
		} else {
			clearTimeouts();
			setIsLoadingSlow(false);
		}
		return () => {
			clearTimeouts();
		};
	}, [appIsLoading]);
	return {
		iframeRef,
		appIsLoading,
		setAppIsLoading,
		isLoadingSlow
	};
};
export default useAppIsLoading;
