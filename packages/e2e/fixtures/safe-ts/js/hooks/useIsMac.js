import { useState, useEffect } from "../stubs/react.js";
export const useIsMac = () => {
	const [isMac, setIsMac] = useState(false);
	useEffect(() => {
		if (typeof navigator !== "undefined") {
			setIsMac(navigator.userAgent.includes("Mac"));
		}
	}, []);
	return isMac;
};
