import { useEffect, useState } from "../../../../../stubs/react.js";
const toSpotlightRect = (element) => {
	const { top, left, width, height } = element.getBoundingClientRect();
	const radius = parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0;
	return {
		top,
		left,
		width,
		height,
		radius
	};
};
export const useElementRect = (element) => {
	const [rect, setRect] = useState(null);
	useEffect(() => {
		if (!element) return;
		const measure = () => setRect(toSpotlightRect(element));
		const resizeObserver = new ResizeObserver(measure);
		measure();
		resizeObserver.observe(element);
		resizeObserver.observe(document.body);
		window.addEventListener("resize", measure);
		window.addEventListener("scroll", measure, true);
		return () => {
			resizeObserver.disconnect();
			window.removeEventListener("resize", measure);
			window.removeEventListener("scroll", measure, true);
		};
	}, [element]);
	return element ? rect : null;
};
