import { getAddress } from "../../../stubs/ethers.js";
import { getMultiSendCallOnlyDeployments } from "../../../stubs/@safe-global__safe-deployments.js";
import { OperationType } from "../../../stubs/@safe-global__types-kit.js";
import { getDeploymentAddresses, TRUSTED_DEPLOYMENT_VERSIONS } from "../../../@safe-global/utils/services/contracts/deployments.js";
import { MULTISEND_SIGNATURE_HASH } from "../../../@safe-global/utils/components/tx/ApprovalEditor/utils/approvals.js";
import { sameAddress } from "../../../@safe-global/utils/utils/addresses.js";
import { ZERO_ADDRESS } from "../../../@safe-global/utils/utils/constants.js";
import { FALLBACK_SELECTOR, isFallbackAccess } from "../public/services/fallbackAccess.js";
import { requirePolicy } from "../public/services/allowlistConfigurations.js";
import { REJECT_SELECTOR } from "../public/services/rejectAccess.js";
const MULTI_SEND_POLICY_DATA = "0x";
const isSameAccess = (a, b) => sameAddress(a.target, b.target) && a.selector.toLowerCase() === b.selector.toLowerCase() && a.operation === b.operation;
/** Every official MultiSendCallOnly of the trusted Safe versions on the chain, canonical and eip155 alike. */
export const getOfficialMultiSendCallOnlyAddresses = (chainId) => [...new Set(getDeploymentAddresses(getMultiSendCallOnlyDeployments, chainId, TRUSTED_DEPLOYMENT_VERSIONS).map((address) => getAddress(address)))];
const withMultiSendBindings = (chainId, configurations) => {
	const policy = requirePolicy(chainId, "MultiSendPolicy");
	const bindings = getOfficialMultiSendCallOnlyAddresses(chainId).map((target) => ({
		target,
		selector: MULTISEND_SIGNATURE_HASH,
		operation: OperationType.DelegateCall,
		policy,
		data: MULTI_SEND_POLICY_DATA
	})).filter((binding) => !configurations.some((configuration) => isSameAccess(configuration, binding)));
	return [...configurations, ...bindings];
};
const withRejectAccess = (chainId, safeAddress, configurations) => {
	const access = {
		target: safeAddress,
		selector: REJECT_SELECTOR,
		operation: OperationType.Call,
		policy: requirePolicy(chainId, "AllowPolicy"),
		data: "0x"
	};
	return [...configurations.filter((configuration) => !isSameAccess(configuration, access)), access];
};
const withFallback = (chainId, configurations) => {
	const policy = requirePolicy(chainId, "DenyPolicy");
	return [...configurations.filter((configuration) => !isFallbackAccess(configuration)), ...[OperationType.Call, OperationType.DelegateCall].map((operation) => ({
		target: ZERO_ADDRESS,
		selector: FALLBACK_SELECTOR,
		operation,
		policy,
		data: "0x"
	}))];
};
/** What a first setup adds to the caller's entries: the MultiSend bindings, the reject access, then the deny fallback. */
export const withFirstSetupDefaults = (chainId, safeAddress, configurations) => withFallback(chainId, withRejectAccess(chainId, safeAddress, withMultiSendBindings(chainId, configurations)));
