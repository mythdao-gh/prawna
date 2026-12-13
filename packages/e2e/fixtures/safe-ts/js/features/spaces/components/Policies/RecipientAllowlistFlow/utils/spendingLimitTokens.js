import uniqBy from "../../../../../../stubs/lodash.js";
import { isSamePolicySafe, isSpendingLimitPolicy } from "../../../../../../@safe-global/views/features/spaces/components/Policies/types.js";
const isActiveOrQueued = (policy) => isSpendingLimitPolicy(policy) && policy.enabled && (policy.status === "pending" ? policy.operation !== "remove" : policy.status === "active");
/** The tokens of the active and queued spending limits on `safe`, each once. */
export const getSpendingLimitTokens = (policies, safe) => uniqBy(policies.filter(isActiveOrQueued).filter((policy) => isSamePolicySafe(policy.safe, safe)).flatMap(({ data }) => data.spenders.filter(({ isActive }) => isActive !== false).flatMap(({ allowances }) => allowances.filter(({ change }) => change !== "removed").map(({ token }) => token))), ({ address }) => address.toLowerCase());
/** A spending limit's token as a pickable option, for one the Safe neither holds nor finds among the popular ones. */
export const toSpendingLimitTokenOption = ({ address, symbol, decimals, logoUri }) => ({
	address,
	symbol,
	name: "",
	decimals,
	logoUri: logoUri ?? undefined,
	group: "custom"
});
