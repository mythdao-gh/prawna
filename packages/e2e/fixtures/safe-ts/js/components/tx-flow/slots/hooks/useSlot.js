import { useMemo } from "../../../../stubs/react.js";
import { useSlotContext } from "./useSlotContext.js";
export const useSlot = (slotName, id) => {
	const { getSlot } = useSlotContext();
	const slot = useMemo(() => getSlot(slotName, id), [
		getSlot,
		slotName,
		id
	]);
	return slot;
};
