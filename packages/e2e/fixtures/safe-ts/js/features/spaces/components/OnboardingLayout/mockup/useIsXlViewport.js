import { useEffect, useState } from "../../../../../stubs/react.js";
// Matches Tailwind's default `xl` breakpoint (1280px). The onboarding side
// panel is `hidden xl:flex`, so consumers below `xl` should skip any balance
// query that only feeds the (invisible) mockup.
const XL_QUERY = "(min-width: 1280px)";
// Lazy init avoids a one-render skip on xl viewports.
const getInitialMatch = () => typeof window !== "undefined" && window.matchMedia?.(XL_QUERY).matches === true;
export function useIsXlViewport() {
	const [isXl, setIsXl] = useState(getInitialMatch);
	useEffect(() => {
		if (typeof window === "undefined" || !window.matchMedia) return;
		const mql = window.matchMedia(XL_QUERY);
		setIsXl(mql.matches);
		const onChange = (e) => setIsXl(e.matches);
		mql.addEventListener("change", onChange);
		return () => mql.removeEventListener("change", onChange);
	}, []);
	return isXl;
}
