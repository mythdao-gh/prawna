import { OperationType } from "../../../../../../stubs/@safe-global__types-kit.js";
import { sameAddress } from "../../../../../../@safe-global/utils/utils/addresses.js";
import { ZERO_ADDRESS } from "../../../../../../@safe-global/utils/utils/constants.js";
import { getPolicyEngineAddress } from "../../../../../policy-guard/public/services/policyEngineDeployments.js";
import { isFallbackAccess } from "../../../../../policy-guard/public/services/fallbackAccess.js";
import { isRejectAccess } from "../../../../../policy-guard/public/services/rejectAccess.js";
import { decodeErc20TransferPolicyData } from "../../../../../policy-guard/public/services/allowlistConfigurations.js";
const RULE_POLICIES = [
	["erc20", "ERC20TransferPolicy"],
	["native", "NativeTransferPolicy"],
	["allow", "AllowPolicy"],
	["deny", "DenyPolicy"],
	["multiSend", "MultiSendPolicy"]
];
/** Whether ERC-20 transfer policy data revokes every recipient it names, as a removal does before unbinding the rule. */
const revokesEveryRecipient = (data) => {
	const { recipients, revoked } = decodeErc20TransferPolicyData(data);
	return recipients.length === 0 && revoked.length > 0;
};
const getPolicyKind = (chainId, policy) => RULE_POLICIES.find(([, contract]) => sameAddress(getPolicyEngineAddress(chainId, contract), policy))?.[0] ?? "unknown";
export const getRuleKind = (chainId, configuration, safeAddress) => {
	if (sameAddress(configuration.policy, ZERO_ADDRESS)) return "removal";
	const kind = getPolicyKind(chainId, configuration.policy);
	if (kind === "allow" && isRejectAccess(configuration, safeAddress)) return "reject";
	if (kind === "allow" && !isFallbackAccess(configuration)) return "allowCall";
	if (kind === "erc20" && revokesEveryRecipient(configuration.data)) return "erc20Revoke";
	return kind;
};
/** The CALL fallback the setup installs; undefined when it installs none, as on a Safe that already has the guard. */
export const getInstalledFallback = (chainId, configurations) => {
	const fallback = configurations.find((configuration) => isFallbackAccess(configuration) && configuration.operation === OperationType.Call);
	if (!fallback) return undefined;
	return getPolicyKind(chainId, fallback.policy) === "deny" ? "deny" : undefined;
};
