import { useContext } from "../../../../stubs/react.js";
import { SlotContext } from "../../../../@safe-global/views/components.js";
export const useSlotContext = () => {
	const context = useContext(SlotContext);
	if (!context) {
		throw new Error("useSlotContext must be used within a SlotProvider");
	}
	return context;
};
