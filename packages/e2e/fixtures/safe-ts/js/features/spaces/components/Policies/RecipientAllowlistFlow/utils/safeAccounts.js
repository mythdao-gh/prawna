import { isSafeEligibleForAllowlist } from "../../../../../policy-guard/public/services/allowlistAvailability.js";
import { flattenSafeAccounts, groupSafeAccounts } from "../../SafeAccountSelector/utils.js";
const INELIGIBILITY_REASONS = {
	"chain-not-enabled": "no-recipient-allowlists",
	"safe-not-deployed": "not-activated",
	"version-unsupported": "unsupported-safe-version"
};
/**
* Disables, rather than drops, every per-chain entry that cannot take an allowlist; a reason the entry already has is
* kept. A Safe missing from `versions` (its read failed) stays selectable: the guard check after picking it reports why.
*/
export const markAllowlistIneligibility = (entries, chainsById, versions) => groupSafeAccounts(flattenSafeAccounts([...entries]).map((option) => {
	if (option.ineligibleReason) return option;
	const eligibility = isSafeEligibleForAllowlist({ version: versions.get(option.id) }, chainsById.get(option.chainId));
	if (eligibility.eligible) return option;
	if (eligibility.reason === "version-unsupported" && !versions.has(option.id)) return option;
	return {
		...option,
		ineligibleReason: INELIGIBILITY_REASONS[eligibility.reason]
	};
}));
export const hasSelectableSafeAccount = (entries) => flattenSafeAccounts([...entries]).some((option) => !option.ineligibleReason);
/** Whether the setup has a Safe to show: one the user can pick, or one that only needs a version update. */
export const hasAllowlistCandidate = (entries) => flattenSafeAccounts([...entries]).some((option) => !option.ineligibleReason || option.ineligibleReason === "unsupported-safe-version");
