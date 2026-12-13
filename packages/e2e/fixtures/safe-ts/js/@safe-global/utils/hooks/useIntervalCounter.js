import { useCallback, useEffect, useState } from "../../../stubs/react.js";
export const useIntervalCounter = (interval) => {
	const [counter, setCounter] = useState(0);
	const resetCounter = useCallback(() => {
		setCounter(0);
	}, [setCounter]);
	useEffect(() => {
		let reqFrameId;
		const timerId = setTimeout(() => {
			// requestAnimationFrame prevents the timer from ticking in a background tab
			reqFrameId = requestAnimationFrame(() => {
				setCounter(counter + 1);
			});
		}, interval);
		return () => {
			clearTimeout(timerId);
			if (reqFrameId) {
				cancelAnimationFrame(reqFrameId);
			}
		};
	}, [counter, interval]);
	return [counter, resetCounter];
};
