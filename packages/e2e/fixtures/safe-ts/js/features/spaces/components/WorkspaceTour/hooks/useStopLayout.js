import { useEffect, useEffectEvent, useState } from "../../../../../stubs/react.js";
import { SIDEBAR } from "../constants.js";
import { toStopLayout } from "../utils.js";
import { useElementRect } from "./useElementRect.js";
export const ANCHOR_TIMEOUT_MS = 5e3;
const WATCHED_ATTRIBUTES = [
	"aria-selected",
	"data-testid",
	"data-tour",
	"hidden"
];
const NO_ELEMENTS = {
	anchor: null,
	emptyState: null,
	sidebarItem: null,
	sidebar: null,
	tabToClick: null
};
const query = (selector) => selector ? document.querySelector(selector) : null;
const isSameElements = (a, b) => Object.keys(a).every((key) => a[key] === b[key]);
const findStopElements = (step, isOnStepRoute) => {
	const anchor = isOnStepRoute ? query(step.anchor) : null;
	return {
		anchor,
		emptyState: anchor ? query(step.emptyState) : null,
		sidebarItem: query(step.sidebarItem),
		sidebar: step.sidebarItem ? query(SIDEBAR) : null,
		tabToClick: isOnStepRoute ? query(step.tabToClick) : null
	};
};
export const useStopLayout = (step, isOnStepRoute, onMissingTarget) => {
	const [elements, setElements] = useState(NO_ELEMENTS);
	const reportMissing = useEffectEvent(onMissingTarget);
	useEffect(() => {
		const targetSelector = step.anchor ? isOnStepRoute ? step.anchor : undefined : step.sidebarItem;
		const sync = () => {
			const next = findStopElements(step, isOnStepRoute);
			setElements((current) => isSameElements(current, next) ? current : next);
		};
		// Anchors render after their page's data loads and are replaced when tabs switch, so keep following the selectors.
		const observer = new MutationObserver(sync);
		const timeout = targetSelector ? window.setTimeout(() => {
			if (!document.querySelector(targetSelector)) reportMissing();
		}, ANCHOR_TIMEOUT_MS) : undefined;
		sync();
		observer.observe(document.body, {
			childList: true,
			subtree: true,
			attributes: true,
			attributeFilter: WATCHED_ATTRIBUTES
		});
		return () => {
			observer.disconnect();
			window.clearTimeout(timeout);
		};
	}, [step, isOnStepRoute]);
	const anchorRect = useElementRect(elements.anchor);
	const emptyStateRect = useElementRect(elements.emptyState);
	const sidebarItemRect = useElementRect(elements.sidebarItem);
	const sidebarRect = useElementRect(elements.sidebar);
	return {
		target: step.anchor ? elements.anchor : elements.sidebarItem,
		tabToClick: elements.tabToClick,
		layout: toStopLayout({
			anchor: anchorRect,
			emptyState: emptyStateRect,
			sidebarItem: sidebarItemRect,
			sidebar: sidebarRect
		})
	};
};
