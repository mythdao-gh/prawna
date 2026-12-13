import { useCallback, useMemo, useState } from "../../../../../stubs/react.js";
import useLocalStorage from "../../../../../services/local-storage/useLocalStorage.js";
/** A policy's intro dialog: shown before its flow until it has been seen once, then skipped, unless `everyTime` */
export const usePolicyIntro = (seenKey, startFlow, { everyTime = false } = {}) => {
	const [hasSeen = false, setHasSeen] = useLocalStorage(seenKey);
	const [isOpen, setIsOpen] = useState(false);
	// Any dismissal counts as shown: an explainer that returns after you closed it reads as a bug.
	const close = useCallback(() => {
		setIsOpen(false);
		setHasSeen(true);
	}, [setHasSeen]);
	const request = useCallback(() => {
		if (hasSeen && !everyTime) {
			startFlow();
			return;
		}
		setIsOpen(true);
	}, [
		hasSeen,
		everyTime,
		startFlow
	]);
	const proceed = useCallback(() => {
		close();
		startFlow();
	}, [close, startFlow]);
	const onOpenChange = useCallback((open) => {
		if (!open) close();
	}, [close]);
	return useMemo(() => ({
		isOpen,
		request,
		proceed,
		onOpenChange
	}), [
		isOpen,
		request,
		proceed,
		onOpenChange
	]);
};
