import { useEffect } from "../../../../../stubs/react.js";
export const useSelectTabOnEnter = (tab) => {
	useEffect(() => {
		if (tab instanceof HTMLElement && tab.getAttribute("aria-selected") !== "true") tab.click();
	}, [tab]);
};
