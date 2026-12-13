import { useEffect, useState } from "../../../stubs/react.js";
export const useCounter = (startTimestamp) => {
	const [counter, setCounter] = useState();
	useEffect(() => {
		const update = () => {
			if (startTimestamp) {
				setCounter(Math.floor((Date.now() - startTimestamp) / 1e3));
			}
		};
		const interval = setInterval(update, 1e3);
		return () => clearInterval(interval);
	}, [startTimestamp]);
	return counter;
};
