import { getCompatibilityFallbackHandlerDeployment, getTokenCallbackHandlerDeployment } from "../../../../stubs/@safe-global__safe-deployments.js";
import { identifyOfficialFallbackHandler } from "../../../../@safe-global/utils/services/contracts/deployments.js";
import { sameAddress } from "../../../../@safe-global/utils/utils/addresses.js";
import { ZERO_ADDRESS } from "../../../../@safe-global/utils/utils/constants.js";
import { TWAP_FALLBACK_HANDLER, TWAP_FALLBACK_HANDLER_NETWORKS } from "../../../swap/public/utils.js";
// It confirms no signature, so with it no off-chain signature of the Safe passes
export const getTokenCallbackHandlerAddress = (chainId) => getTokenCallbackHandlerDeployment({
	version: "1.5.0",
	network: chainId
})?.networkAddresses[chainId];
export const isTokenCallbackHandler = (chainId, address) => !!address && identifyOfficialFallbackHandler(address, chainId, true) === "token-callback";
/** The CompatibilityFallbackHandler a Safe of `safeVersion` gets when it is created, e.g. for `1.5.0+L2`. */
export const getDefaultFallbackHandlerAddress = (chainId, safeVersion) => {
	const [version] = safeVersion.split("+");
	return getCompatibilityFallbackHandlerDeployment({
		version,
		network: chainId
	})?.networkAddresses[chainId];
};
/** A fallback handler from a third party that the app does not know: neither an official Safe deployment nor CoW's TWAP handler. */
export const isUnknownFallbackHandler = (chainId, address) => !!address && !sameAddress(address, ZERO_ADDRESS) && !identifyOfficialFallbackHandler(address, chainId, true) && !(TWAP_FALLBACK_HANDLER_NETWORKS.includes(chainId) && sameAddress(address, TWAP_FALLBACK_HANDLER));
