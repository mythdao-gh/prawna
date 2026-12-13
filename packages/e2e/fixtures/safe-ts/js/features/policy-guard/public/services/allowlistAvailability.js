import { FEATURES, hasFeature } from "../../../../@safe-global/utils/utils/chains.js";
import { hasPolicyGuardOnChain, isSafeVersionSupported } from "./policyEngineDeployments.js";
export const isAllowlistEnabled = (chain) => hasFeature(chain, FEATURES.POLICY_RECIPIENT_ALLOWLIST) && hasPolicyGuardOnChain(chain.chainId);
export const isSafeEligibleForAllowlist = (safe, chain) => {
	if (!chain || !isAllowlistEnabled(chain)) return {
		eligible: false,
		reason: "chain-not-enabled"
	};
	if (safe.deployed === false) return {
		eligible: false,
		reason: "safe-not-deployed"
	};
	if (!isSafeVersionSupported(safe.version)) return {
		eligible: false,
		reason: "version-unsupported"
	};
	return { eligible: true };
};
