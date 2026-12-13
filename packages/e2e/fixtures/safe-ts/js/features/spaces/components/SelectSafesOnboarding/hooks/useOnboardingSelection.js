import { useMemo, useState } from "../../../../../stubs/react.js";
import { useWatch } from "../../../../../stubs/react-hook-form.js";
import { addressOfSafeKey, countSeats, isSpaceAtSafeLimit } from "../../../../../utils/spaces.js";
import { applySafeSelectionToggle, getSelectedLeafKeys } from "../utils/selection.js";
/**
* Bridges the accounts table's leaf-key selection model to the onboarding form's
* `selectedSafes` record, reconciling multi-chain parent keys, and gates selection of
* address-poisoning-flagged safes behind a confirmation dialog.
*/
const useOnboardingSelection = ({ items, control, setValue, flaggedAddresses, limit }) => {
	const selectedSafes = useWatch({
		control,
		name: "selectedSafes"
	}) ?? {};
	const [pendingConfirmation, setPendingConfirmation] = useState(null);
	const selectedKeys = useMemo(() => getSelectedLeafKeys(selectedSafes), [selectedSafes]);
	// Everything starts selected, so the seat count can sit above the cap until the user deselects down to it.
	const seatCount = useMemo(() => countSeats(Array.from(selectedKeys, addressOfSafeKey)), [selectedKeys]);
	const isAtLimit = isSpaceAtSafeLimit(seatCount, limit);
	const isOverLimit = typeof limit === "number" && seatCount > limit;
	const isSelectionLocked = isAtLimit || limit === undefined;
	const applyToggle = (line, nextChecked) => applySafeSelectionToggle(setValue, items, selectedSafes, line, nextChecked);
	const handleToggle = (line, nextChecked) => {
		// Selecting a flagged safe needs explicit confirmation first (address-poisoning defence).
		if (nextChecked && flaggedAddresses.has(line.address.toLowerCase())) {
			setPendingConfirmation(line);
			return;
		}
		applyToggle(line, nextChecked);
	};
	const confirmPending = () => {
		if (pendingConfirmation) applyToggle(pendingConfirmation, true);
		setPendingConfirmation(null);
	};
	const cancelPending = () => setPendingConfirmation(null);
	return {
		selectedKeys,
		seatCount,
		isAtLimit,
		isOverLimit,
		isSelectionLocked,
		handleToggle,
		pendingConfirmation,
		confirmPending,
		cancelPending
	};
};
export default useOnboardingSelection;
