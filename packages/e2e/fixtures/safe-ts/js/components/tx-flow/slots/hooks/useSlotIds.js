import { useMemo } from "../../../../stubs/react.js";
import { useSlotContext } from "./useSlotContext.js";
export const useSlotIds = (slotName) => {
	const { getSlotIds } = useSlotContext();
	const slotIds = useMemo(() => getSlotIds(slotName), [getSlotIds, slotName]);
	return slotIds;
};
