import { useState, useMemo, useEffect, useCallback } from "../../../../../stubs/react.js";
// No items[0] fallback on miss — surfaces regressions instead of silently
// snapping to the wrong safe.
const getSelectedItem = (items, selectedItemId) => {
	if (!selectedItemId) return undefined;
	return items.find((item) => item.id === selectedItemId);
};
const getFirstChainId = (item) => {
	return item?.chains?.[0]?.chainId ?? "";
};
export const useSafeSelectorState = ({ items, selectedItemId, onItemSelect, forceOpenable }) => {
	const [dropdownOpen, setDropdownOpen] = useState(false);
	const [selectedChainId, setSelectedChainId] = useState("");
	const selectedItem = useMemo(() => getSelectedItem(items, selectedItemId), [items, selectedItemId]);
	const isSingleSafe = items.length <= 1 && !forceOpenable;
	useEffect(() => {
		const chainId = getFirstChainId(selectedItem);
		setSelectedChainId(chainId);
	}, [selectedItem]);
	const handleOpenChange = useCallback((next) => {
		setDropdownOpen(isSingleSafe ? false : next);
	}, [isSingleSafe]);
	// Prevents the dropdown from snapping back to the safe selected on first mount whenever
	// a multi-chain row expands/collapses or items load async. base-ui fires `onValueChange`
	// and then resets to its captured initial value (SelectPositioner
	// `onMapChange`). We only forward 'item-press' picks and cancel() everything
	// else to avoid unwanted fallbacks.
	const handleSafeChange = useCallback((value, eventDetails) => {
		if (eventDetails.reason !== "item-press") {
			eventDetails.cancel();
			return;
		}
		const itemId = value ?? "";
		if (itemId === (selectedItemId ?? "")) return;
		onItemSelect?.(itemId);
	}, [onItemSelect, selectedItemId]);
	const closeDropdown = useCallback(() => {
		setDropdownOpen(false);
	}, []);
	return {
		dropdownOpen,
		selectedChainId,
		selectedItem,
		isSingleSafe,
		handleOpenChange,
		handleSafeChange,
		closeDropdown
	};
};
