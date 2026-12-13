import { sameAddress } from "../../../../../@safe-global/utils/utils/addresses.js";
import { countSeats, isSpaceAtSafeLimit } from "../../../../../utils/spaces.js";
export const truncateSpaceName = (name, maxLength) => name.length > maxLength ? `${name.slice(0, maxLength)}...` : name;
export const getSidebarItemTestId = (label) => `sidebar-item-${label.trim().toLowerCase().replace(/\s+/g, "-")}`;
/** Action items are keyed by their stable id rather than their label, which is free to change. */
export const getSidebarActionItemTestId = (id) => `sidebar-${id}-item`;
export const getAddToSpaceStatus = ({ spaceSafes, safeCount, limit, hasPlan, isAdmin, chainId, safeAddress }) => {
	const isSafe = (address) => sameAddress(address, safeAddress);
	if (spaceSafes?.[chainId]?.some(isSafe)) return "alreadyAdded";
	if (!isAdmin) return "notAdmin";
	if (hasPlan === false) return "noPlan";
	const addresses = Object.values(spaceSafes ?? {}).flat();
	// Seats are per address: a Safe the Workspace already holds on another chain takes none.
	if (addresses.some(isSafe)) return "available";
	const seatCount = spaceSafes ? countSeats(addresses) : safeCount;
	return isSpaceAtSafeLimit(seatCount, limit) ? "safeLimit" : "available";
};
