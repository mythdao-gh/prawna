import { TOUR_PLACEHOLDER_ROW_HEIGHT } from "../../../../@safe-global/views/features.js";
const withPlaceholderRow = (anchor, emptyState) => {
	if (!emptyState) return {
		hole: anchor,
		placeholderRow: null
	};
	const placeholderRow = {
		...emptyState,
		height: TOUR_PLACEHOLDER_ROW_HEIGHT
	};
	const placeholderBottom = placeholderRow.top + placeholderRow.height;
	return {
		hole: {
			...anchor,
			height: placeholderBottom - anchor.top
		},
		placeholderRow
	};
};
export const toStopLayout = ({ anchor, emptyState, sidebarItem, sidebar }) => {
	const { hole, placeholderRow } = anchor ? withPlaceholderRow(anchor, emptyState) : {
		hole: null,
		placeholderRow: null
	};
	return {
		hole,
		placeholderRow,
		uncoveredLeft: sidebar ? sidebar.left + sidebar.width : 0,
		highlights: [hole, sidebarItem].filter((rect) => rect !== null),
		popoverTarget: hole ?? sidebarItem
	};
};
export const toVirtualAnchor = ({ top, left, width, height }) => ({ getBoundingClientRect: () => ({
	x: left,
	y: top,
	top,
	left,
	width,
	height,
	right: left + width,
	bottom: top + height
}) });
