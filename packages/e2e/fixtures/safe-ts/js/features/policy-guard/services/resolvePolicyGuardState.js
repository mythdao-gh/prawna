import { sameAddress } from "../../../@safe-global/utils/utils/addresses.js";
import { ZERO_ADDRESS } from "../../../@safe-global/utils/utils/constants.js";
import { isPolicyGuardOnChain } from "../public/services/policyEngineDeployments.js";
export const resolvePolicyGuardState = ({ txGuard, moduleGuard, chainId }) => {
	const slots = [{
		slot: "transaction",
		address: txGuard
	}, {
		slot: "module",
		address: moduleGuard
	}];
	const isEmpty = (address) => sameAddress(address, ZERO_ADDRESS);
	const foreignGuards = slots.filter(({ address }) => !isEmpty(address) && !isPolicyGuardOnChain(chainId, address));
	if (foreignGuards.length) return {
		status: "unknown",
		foreignGuards
	};
	const filled = slots.filter(({ address }) => !isEmpty(address));
	if (filled.length === 0) return { status: "none" };
	if (filled.length === 1) {
		const missingSlot = filled[0].slot === "transaction" ? "module" : "transaction";
		return {
			status: "partial",
			missingSlot,
			guardAddress: filled[0].address
		};
	}
	// A request on one guard wouldn't govern the other slot
	if (!sameAddress(txGuard, moduleGuard)) return {
		status: "unknown",
		foreignGuards: [slots[1]]
	};
	return {
		status: "known",
		guardAddress: moduleGuard
	};
};
