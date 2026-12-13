import { useEffect, useState } from "../stubs/react.js";
/** `false` during the prerender and the first client render, `true` after mount. */
export const useIsHydrated = () => {
	const [isHydrated, setIsHydrated] = useState(false);
	useEffect(() => {
		setIsHydrated(true);
	}, []);
	return isHydrated;
};
