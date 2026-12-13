import { isError } from "../../stubs/ethers.js";
import { resolveNameForChain as resolveNameOnHub } from "../../@safe-global/utils/utils/ens.js";
import { logError } from "../exceptions/index.js";
import ErrorCodes from "../../@safe-global/utils/services/exceptions/ErrorCodes.js";
// ENS domains can have any TLD, so just check that it ends with a dot-separated tld
const DOMAIN_RE = /[^.]+[.][^.]+$/iu;
export function isDomain(domain) {
	return DOMAIN_RE.test(domain);
}
// Lookups run on every debounced keystroke, so expected misses (chain without ENS,
// malformed name) must not be reported — only genuine transport failures: the codes
// below, or codeless errors (raw fetch rejections when the RPC is unreachable).
const GENUINE_FAILURE_CODES = [
	"NETWORK_ERROR",
	"SERVER_ERROR",
	"TIMEOUT",
	"BAD_DATA",
	"UNKNOWN_ERROR"
];
export const logResolverFailure = (e) => {
	const err = e;
	// no code = not classified by ethers, e.g. a raw fetch rejection (RPC unreachable)
	if (err?.code === undefined || GENUINE_FAILURE_CODES.some((code) => isError(e, code))) {
		logError(ErrorCodes._101, err?.reason || err?.message);
	}
};
export const lookupAddress = async (rpcProvider, address, coinType) => {
	try {
		return await rpcProvider.lookupAddress(address, coinType) || undefined;
	} catch (e) {
		logResolverFailure(e);
	}
};
/**
* Forward-resolve an ENS name for a target chain via a hub provider (Mainnet/Sepolia).
* Delegates to the shared chain-specific coin-type lookup (no ETH fallback); failures are
* logged and swallowed.
*/
export const resolveNameForChain = async (hubProvider, name, targetChainId) => {
	try {
		return await resolveNameOnHub(hubProvider, name, targetChainId) || undefined;
	} catch (e) {
		logResolverFailure(e);
	}
};
