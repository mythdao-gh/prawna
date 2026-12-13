import { sameAddress } from "../../../../../../@safe-global/utils/utils/addresses.js";
import { EMPTY_ALLOWLIST_ERROR, GUARD_NOT_SUPPORTED_ERROR, GUARD_UNAVAILABLE_ERROR, RECIPIENT_IS_SAFE_ERROR, REMOVAL_TOO_LARGE_ERROR } from "../../../../../../@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants.js";
import { buildAllowlistChangeConfigurations, buildAllowlistConfigurations, clearGuardExitConfigurations } from "../../../../../policy-guard/public/services/allowlistConfigurations.js";
import { isAllowlistRemovable } from "../../../../../policy-guard/public/services/allowlistLimits.js";
import { createAllowlistSetupTxs } from "../../../../../policy-guard/public/services/createAllowlistSetupTxs.js";
import { getPolicyGuardAddress } from "../../../../../policy-guard/public/services/policyEngineDeployments.js";
/** Throws the error to show when the allowlist cannot be set up. */
export const buildAllowlistSetup = ({ chainId, safeAddress, guardState, rules, edit, currentFallbackHandler, heldRoots }) => {
	// A rule to the Safe itself would replace the rule that lets the signers reject a transaction
	if (rules.some(({ recipients }) => recipients.some((recipient) => sameAddress(recipient, safeAddress)))) {
		throw new Error(RECIPIENT_IS_SAFE_ERROR);
	}
	if (edit && (guardState.status !== "known" || !edit.guardAddress || !sameAddress(guardState.guardAddress, edit.guardAddress))) {
		throw new Error(GUARD_NOT_SUPPORTED_ERROR);
	}
	const isGuardInstalled = guardState.status === "known" || guardState.status === "partial";
	const guardAddress = isGuardInstalled ? guardState.guardAddress : getPolicyGuardAddress(chainId);
	if (!guardAddress) {
		throw new Error(guardState.status === "none" ? GUARD_UNAVAILABLE_ERROR : GUARD_NOT_SUPPORTED_ERROR);
	}
	const configurations = edit ? buildAllowlistChangeConfigurations(chainId, edit.rulesInForce, rules) : [...clearGuardExitConfigurations(safeAddress), ...buildAllowlistConfigurations(chainId, rules)];
	if (configurations.length === 0) throw new Error(EMPTY_ALLOWLIST_ERROR);
	const setup = createAllowlistSetupTxs({
		chainId,
		safeAddress,
		guardAddress,
		guardState,
		configurations,
		currentFallbackHandler,
		heldRoots
	});
	if (!isAllowlistRemovable(rules)) throw new Error(REMOVAL_TOO_LARGE_ERROR);
	return setup;
};
