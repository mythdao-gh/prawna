import { useState, useEffect } from "../../../stubs/react.js";
export function useClock(interval = 1e3) {
	const [timestamp, setTimestamp] = useState(Date.now());
	useEffect(() => {
		const timeout = setInterval(() => {
			setTimestamp((prev) => prev + interval);
		}, interval);
		return () => {
			clearInterval(timeout);
		};
	}, [interval]);
	return timestamp;
}
