import { useEffect, useRef } from "../../stubs/react.js";
import { trackEvent } from "./index.js";
/** Sends the event once, when `ready` first becomes true, with the params of that render. */
export const useTrackOnce = (event, params, ready = true) => {
	const hasTracked = useRef(false);
	useEffect(() => {
		if (!ready || hasTracked.current) return;
		hasTracked.current = true;
		trackEvent(event, params);
	}, [ready]);
};
