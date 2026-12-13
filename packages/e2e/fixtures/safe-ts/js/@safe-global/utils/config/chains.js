import { getChainIdFromEip3770NetworkPrefix } from "../../../stubs/@safe-global__protocol-kit.js";
/**
* A shortName<->chainId dictionary backed by the EIP-3770 lookup from @safe-global/protocol-kit.
* E.g.:
*
* chains.eth  // '1'
* chains.gor  // '5'
*/
const chains = new Proxy({}, { get(_, shortName) {
	if (typeof shortName !== "string") return undefined;
	try {
		return getChainIdFromEip3770NetworkPrefix(shortName).toString();
	} catch {
		return undefined;
	}
} });
export default chains;
