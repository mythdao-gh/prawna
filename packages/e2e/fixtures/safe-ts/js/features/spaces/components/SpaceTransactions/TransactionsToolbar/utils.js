import { sameAddress } from "../../../../../@safe-global/utils/utils/addresses.js";
import { SPACE_QUEUE_FLAGS, SPACE_QUEUE_STATUSES } from "../../../hooks/useSpaceQueue.js";
const withCounts = (options, counts) => options.map((option) => [option, counts?.[option] ?? 0]);
/** Status filter counts; the gateway counts statuses and flags apart while the filter ANDs them, so one group hides the other's */
export const getStatusCounts = (counts, selected) => {
	const isAnyFlagSelected = selected.some((option) => SPACE_QUEUE_FLAGS.includes(option));
	const isAnyStatusSelected = selected.some((option) => SPACE_QUEUE_STATUSES.includes(option));
	return Object.fromEntries([...isAnyFlagSelected ? [] : withCounts(SPACE_QUEUE_STATUSES, counts), ...isAnyStatusSelected ? [] : withCounts(SPACE_QUEUE_FLAGS, counts)]);
};
export const getSafeOptions = (safes) => safes.reduce((options, { safeAddress, chainId, count }) => {
	const option = options.find((other) => sameAddress(other.safeAddress, safeAddress));
	if (!option) return [...options, {
		safeAddress,
		chainIds: [chainId],
		count
	}];
	return options.map((other) => other === option ? {
		...other,
		chainIds: [...other.chainIds, chainId],
		count: other.count + count
	} : other);
}, []).sort((a, b) => b.count - a.count);
const isSameSafe = (a, b) => a.chainId === b.chainId && sameAddress(a.safeAddress, b.safeAddress);
export const isSafeOptionSelected = (option, selected) => option.chainIds.every((chainId) => selected.some((safe) => isSameSafe(safe, {
	chainId,
	safeAddress: option.safeAddress
})));
/** The Safe selection with every chain of `option` added or, when it was selected, removed. */
export const toggleSafeOption = (option, selected) => isSafeOptionSelected(option, selected) ? selected.filter((safe) => !sameAddress(safe.safeAddress, option.safeAddress)) : [...selected.filter((safe) => !sameAddress(safe.safeAddress, option.safeAddress)), ...option.chainIds.map((chainId) => ({
	chainId,
	safeAddress: option.safeAddress
}))];
/** The selected Safes once each, in selection order, for the Safe chip. */
export const getSelectedSafeAddresses = (selected) => selected.filter((safe, index) => selected.findIndex((other) => sameAddress(other.safeAddress, safe.safeAddress)) === index);
/** The options of a count list, most transactions first. */
export const sortByCount = (options) => [...options].sort((a, b) => b.count - a.count);
/** The selection with `value` added or, when it was selected, removed. */
export const toggleValue = (value, selected, isSame = (a, b) => a === b) => selected.some((other) => isSame(other, value)) ? selected.filter((other) => !isSame(other, value)) : [...selected, value];
