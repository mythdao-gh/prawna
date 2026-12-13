import { useEffect } from "../../../../stubs/react.js";
import { useSlotContext } from "./useSlotContext.js";
/**
* Custom hook to register a slot with a condition.
* This is useful for conditionally rendering components in specific slots.
*/
export const useRegisterSlot = ({ slotName, id, Component, label, condition = true }) => {
	const { registerSlot, unregisterSlot } = useSlotContext();
	useEffect(() => {
		if (condition) {
			registerSlot({
				slotName,
				id,
				Component,
				label
			});
		} else {
			unregisterSlot(slotName, id);
		}
		return () => {
			unregisterSlot(slotName, id);
		};
	}, [
		condition,
		registerSlot,
		unregisterSlot,
		slotName,
		Component,
		label,
		id
	]);
};
