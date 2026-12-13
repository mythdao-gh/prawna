import { AbiCoder, getAddress } from "../../../../stubs/ethers.js";
import uniqBy from "../../../../stubs/lodash.js";
import { OperationType } from "../../../../stubs/@safe-global__types-kit.js";
import { ZERO_ADDRESS } from "../../../../@safe-global/utils/utils/constants.js";
import { sameAddress } from "../../../../@safe-global/utils/utils/addresses.js";
import { ERC20_INTERFACE } from "../../../../@safe-global/utils/components/tx/ApprovalEditor/utils/approvals.js";
import { NATIVE_TRANSFER_SELECTOR } from "../../../../@safe-global/utils/features/policy-guard/constants.js";
import { ALLOWLIST_UNAVAILABLE_ERROR, EMPTY_ALLOWLIST_ERROR, TOO_MANY_CONFIGURATIONS_ERROR, ZERO_ADDRESS_RECIPIENT_ERROR } from "../../../../@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants.js";
import { SAFE_SETTER_SELECTORS } from "./guardExit.js";
import { getAllowlistPairKeys, pairKey } from "./allowlistPairs.js";
import { getPolicyEngineAddress } from "./policyEngineDeployments.js";
export const MAX_POLICY_CONFIGURATIONS = 100;
export const ERC20_TRANSFER_SELECTOR = ERC20_INTERFACE.getFunction("transfer").selector;
const RECIPIENTS_TYPE = ["tuple(address recipient, uint8 permission)[]"];
const PERMISSION_NONE = 0;
const PERMISSION_ALWAYS = 2;
const PERMISSIONS = {
	1: "ONCE",
	[PERMISSION_ALWAYS]: "ALWAYS"
};
export const encodeErc20TransferPolicyData = (recipients, permission = PERMISSION_ALWAYS) => AbiCoder.defaultAbiCoder().encode(RECIPIENTS_TYPE, [recipients.map((recipient) => [recipient, permission])]);
export const requirePolicy = (chainId, contract) => {
	const policy = getPolicyEngineAddress(chainId, contract);
	if (!policy) throw new Error(ALLOWLIST_UNAVAILABLE_ERROR);
	return policy;
};
/** The recipients a token rule allows and the ones it revokes; none for data that is not a recipient list. */
export const decodeErc20TransferPolicyData = (data) => {
	let entries;
	try {
		entries = AbiCoder.defaultAbiCoder().decode(RECIPIENTS_TYPE, data)[0];
	} catch {
		return {
			recipients: [],
			revoked: []
		};
	}
	return {
		recipients: entries.filter(([, permission]) => Number(permission) !== PERMISSION_NONE).map(([account, permission]) => ({
			account,
			permission: PERMISSIONS[Number(permission)] ?? "ALWAYS"
		})),
		revoked: entries.filter(([, permission]) => Number(permission) === PERMISSION_NONE).map(([account]) => account)
	};
};
const unbind = (target, selector) => ({
	target,
	selector,
	operation: OperationType.Call,
	policy: ZERO_ADDRESS,
	data: "0x"
});
const guardExitConfigurations = (safeAddress, allowPolicy) => SAFE_SETTER_SELECTORS.map((selector) => ({
	target: safeAddress,
	selector,
	operation: OperationType.Call,
	policy: allowPolicy,
	data: "0x"
}));
/** Unbinds what a removal leaves behind, so a new allowlist can't be taken off without waiting out the delay. */
export const clearGuardExitConfigurations = (safeAddress) => guardExitConfigurations(safeAddress, ZERO_ADDRESS);
/** Revokes ERC-20 recipients before unbinding, as the policy keeps them; keeps the reject rule for the signers. */
export const buildAllowlistRemovalConfigurations = ({ chainId, safeAddress, rules }) => {
	const removals = rules.flatMap(({ tokenAddress, recipients }) => sameAddress(tokenAddress, ZERO_ADDRESS) ? recipients.map((recipient) => unbind(recipient, NATIVE_TRANSFER_SELECTOR)) : [{
		target: tokenAddress,
		selector: ERC20_TRANSFER_SELECTOR,
		operation: OperationType.Call,
		policy: requirePolicy(chainId, "ERC20TransferPolicy"),
		data: encodeErc20TransferPolicyData(recipients, PERMISSION_NONE)
	}, unbind(tokenAddress, ERC20_TRANSFER_SELECTOR)]);
	const configurations = [...removals, ...guardExitConfigurations(safeAddress, requirePolicy(chainId, "AllowPolicy"))];
	if (configurations.length > MAX_POLICY_CONFIGURATIONS) throw new Error(TOO_MANY_CONFIGURATIONS_ERROR);
	return configurations;
};
export const buildAllowlistConfigurations = (chainId, rules) => {
	if (rules.length === 0 || rules.some(({ recipients }) => recipients.length === 0)) {
		throw new Error(EMPTY_ALLOWLIST_ERROR);
	}
	// A zero-address target with the native selector is the guard's catch-all access, not a recipient
	if (rules.some(({ recipients }) => recipients.some((recipient) => sameAddress(recipient, ZERO_ADDRESS)))) {
		throw new Error(ZERO_ADDRESS_RECIPIENT_ERROR);
	}
	const configurations = rules.flatMap(({ tokenAddress, recipients }) => {
		if (sameAddress(tokenAddress, ZERO_ADDRESS)) {
			const policy = requirePolicy(chainId, "NativeTransferPolicy");
			return recipients.map((recipient) => ({
				target: recipient,
				selector: NATIVE_TRANSFER_SELECTOR,
				operation: OperationType.Call,
				policy,
				data: "0x"
			}));
		}
		return [{
			target: tokenAddress,
			selector: ERC20_TRANSFER_SELECTOR,
			operation: OperationType.Call,
			policy: requirePolicy(chainId, "ERC20TransferPolicy"),
			data: encodeErc20TransferPolicyData(recipients)
		}];
	});
	if (configurations.length > MAX_POLICY_CONFIGURATIONS) throw new Error(TOO_MANY_CONFIGURATIONS_ERROR);
	return configurations;
};
const erc20TransferConfiguration = (chainId, token, recipients, permission) => ({
	target: getAddress(token),
	selector: ERC20_TRANSFER_SELECTOR,
	operation: OperationType.Call,
	policy: requirePolicy(chainId, "ERC20TransferPolicy"),
	data: encodeErc20TransferPolicyData(recipients.map((recipient) => getAddress(recipient)), permission)
});
const uniqueRecipients = (rules, tokenAddress) => uniqBy(rules.filter((rule) => sameAddress(rule.tokenAddress, tokenAddress)).flatMap(({ recipients }) => recipients), (recipient) => recipient.toLowerCase());
/** Builds only the configurations that turn the baseline's token-recipient pairs into the desired ones. */
export const buildAllowlistChangeConfigurations = (chainId, baseline, desired) => {
	if (desired.some(({ recipients }) => recipients.some((recipient) => sameAddress(recipient, ZERO_ADDRESS)))) {
		throw new Error(ZERO_ADDRESS_RECIPIENT_ERROR);
	}
	const baselineKeys = getAllowlistPairKeys(baseline);
	const desiredKeys = getAllowlistPairKeys(desired);
	const isNative = (tokenAddress) => sameAddress(tokenAddress, ZERO_ADDRESS);
	const tokens = (rules) => uniqBy(rules.map(({ tokenAddress }) => tokenAddress), (token) => token.toLowerCase());
	const desiredTokens = tokens(desired).filter((token) => uniqueRecipients(desired, token).length > 0);
	const desiredTokenKeys = new Set(desiredTokens.map((token) => token.toLowerCase()));
	const erc20Changes = desiredTokens.filter((token) => !isNative(token)).flatMap((token) => {
		const added = uniqueRecipients(desired, token).filter((recipient) => !baselineKeys.has(pairKey(token, recipient)));
		const revoked = uniqueRecipients(baseline, token).filter((recipient) => !desiredKeys.has(pairKey(token, recipient)));
		return [...added.length > 0 ? [erc20TransferConfiguration(chainId, token, added, PERMISSION_ALWAYS)] : [], ...revoked.length > 0 ? [erc20TransferConfiguration(chainId, token, revoked, PERMISSION_NONE)] : []];
	});
	const removedTokens = tokens(baseline).filter((token) => !isNative(token) && !desiredTokenKeys.has(token.toLowerCase()));
	const tokenRemovals = removedTokens.flatMap((token) => {
		const recipients = uniqueRecipients(baseline, token);
		return recipients.length === 0 ? [] : [erc20TransferConfiguration(chainId, token, recipients, PERMISSION_NONE), unbind(getAddress(token), ERC20_TRANSFER_SELECTOR)];
	});
	const nativeAdds = uniqueRecipients(desired, ZERO_ADDRESS).filter((recipient) => !baselineKeys.has(pairKey(ZERO_ADDRESS, recipient))).map((recipient) => ({
		target: getAddress(recipient),
		selector: NATIVE_TRANSFER_SELECTOR,
		operation: OperationType.Call,
		policy: requirePolicy(chainId, "NativeTransferPolicy"),
		data: "0x"
	}));
	const nativeRemovals = uniqueRecipients(baseline, ZERO_ADDRESS).filter((recipient) => !desiredKeys.has(pairKey(ZERO_ADDRESS, recipient))).map((recipient) => unbind(getAddress(recipient), NATIVE_TRANSFER_SELECTOR));
	const configurations = [
		...erc20Changes,
		...tokenRemovals,
		...nativeAdds,
		...nativeRemovals
	];
	if (configurations.length > MAX_POLICY_CONFIGURATIONS) throw new Error(TOO_MANY_CONFIGURATIONS_ERROR);
	return configurations;
};
