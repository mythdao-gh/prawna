import { NATIVE_TRANSFER_SELECTOR } from "../../../../../@safe-global/utils/features/policy-guard/constants.js";
import { sameAddress } from "../../../../../@safe-global/utils/utils/addresses.js";
import { getPolicyGuardAddress } from "../../../../policy-guard/public/services/policyEngineDeployments.js";
import { isFallbackAccess } from "../../../../policy-guard/public/services/fallbackAccess.js";
import { isSetGuardAccess } from "../../../../policy-guard/public/services/guardExit.js";
import { toPolicyToken } from "./toPolicyToken.js";
const toChainAddressKey = (chainId, address) => `${chainId}:${address.toLowerCase()}`;
/** The row of the allowlist in force on a Safe. */
export const toAllowlistId = ({ chainId, address }) => `allowlist:${toChainAddressKey(chainId, address)}`;
/** The row of a change to the Safe's allowlist, beside the row of the rules in force; the guard removal ends it. */
export const toAllowlistChangeId = (safe) => `${toAllowlistId(safe)}:change`;
const isAllowlistDto = (dto) => dto.enforcement.via === "guard" && (dto.type === "native-transfer" || dto.type === "erc20-transfer" && "tokenAddress" in dto.data);
/** The rule an applied removal binds on `setGuard`; it matters only while the guard is on, waiting to be taken off. */
const isGuardExitDto = (dto) => dto.type === "allow" && dto.enforcement.via === "guard" && !!dto.enforcement.guards.transactionGuard && isSetGuardAccess(dto.enforcement.access, dto.safe.address);
/** CGW calls a policy enabled when either slot holds the guard, but owner transactions go through the transaction slot. */
const isEnforced = (guards) => !!guards.transactionGuard;
const toNativeRecipient = ({ target, selector, operation }) => {
	if (operation !== "CALL" || selector.toLowerCase() !== NATIVE_TRANSFER_SELECTOR) return null;
	if (isFallbackAccess({
		target,
		selector
	})) return null;
	return target;
};
const addRecipients = (current, added) => [...current, ...added.filter((recipient) => !current.some(({ account }) => sameAddress(account, recipient.account)))];
/** A token's `transfer` and `transferFrom` policies are one entry to a reader. */
const addToGroup = (group, dto) => {
	if (dto.type === "native-transfer") {
		const recipient = toNativeRecipient(dto.enforcement.access);
		// The native policy has no permission, so a listed recipient is allowed outright.
		if (recipient) group.nativeRecipients = addRecipients(group.nativeRecipients, [{
			account: recipient,
			permission: "ALWAYS"
		}]);
		return;
	}
	const { tokenAddress, tokenMetadata, recipients } = dto.data;
	const key = tokenAddress.toLowerCase();
	const entry = group.tokens.get(key) ?? {
		token: toPolicyToken(tokenAddress, tokenMetadata),
		recipients: []
	};
	group.tokens.set(key, {
		...entry,
		recipients: addRecipients(entry.recipients, recipients)
	});
};
const toAllowlist = (group, resolveNativeToken) => {
	const { chainId } = group.safe;
	const nativeToken = group.nativeRecipients.length > 0 ? resolveNativeToken(chainId) : undefined;
	const entries = [...nativeToken ? [{
		token: nativeToken,
		recipients: group.nativeRecipients
	}] : [], ...group.tokens.values()];
	// A removal deleted every rule, but its row stays to offer taking the guard off.
	if (entries.length === 0 && !group.awaitingGuardRemoval) return [];
	return [{
		id: group.awaitingGuardRemoval ? toAllowlistChangeId(group.safe) : toAllowlistId(group.safe),
		type: "allowlist",
		safe: group.safe,
		enforcement: {
			via: "guard",
			guardAddress: group.guardAddress ?? getPolicyGuardAddress(group.safe.chainId) ?? ""
		},
		enabled: group.enabled,
		spendingLimitsCovered: group.spendingLimitsCovered,
		data: { entries },
		...group.awaitingGuardRemoval && { awaitingGuardRemoval: true }
	}];
};
/** CGW sends one policy per token and per ETH recipient; the table shows one allowlist per Safe. */
export const toAllowlists = (dtos, resolveNativeToken) => {
	const bySafe = new Map();
	const groupFor = (dto) => {
		const key = toChainAddressKey(dto.safe.chainId, dto.safe.address);
		const { guards } = dto.enforcement;
		const group = bySafe.get(key) ?? {
			safe: dto.safe,
			enabled: true,
			spendingLimitsCovered: true,
			tokens: new Map(),
			nativeRecipients: [],
			awaitingGuardRemoval: false
		};
		group.enabled = group.enabled && isEnforced(guards);
		group.spendingLimitsCovered = group.spendingLimitsCovered && !!guards.moduleGuard;
		group.guardAddress ??= (guards.transactionGuard ?? guards.moduleGuard)?.safePolicyGuard;
		bySafe.set(key, group);
		return group;
	};
	for (const dto of dtos) {
		if (isGuardExitDto(dto)) groupFor(dto).awaitingGuardRemoval = true;
		else if (isAllowlistDto(dto)) addToGroup(groupFor(dto), dto);
	}
	return [...bySafe.values()].flatMap((group) => toAllowlist(group, resolveNativeToken));
};
