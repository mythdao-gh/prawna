import uniqWith from "../../../../../../stubs/lodash.js";
import { sameAddress } from "../../../../../../@safe-global/utils/utils/addresses.js";
import { maybePlural } from "../../../../../../@safe-global/utils/utils/formatters.js";
import { filledLimits } from "../../../../../../@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/utils/filledLimits.js";
/**
* Works out what the form has dropped since it opened.
*
* @param baseline - The limits the Safe holds, read over RPC.
* @param values - The form as it stands, half-typed rows included.
* @returns The spenders that would lose every limit, and how many limits would go in total.
*/
export const findPendingRemovals = (baseline, values) => {
	const rows = filledLimits(values);
	const carded = values.spenders.map((spender) => spender.address).filter(Boolean);
	const onChainSpenders = uniqWith(baseline.map((limit) => limit.beneficiary), sameAddress);
	// Rows that left the page, counted per spender rather than matched by key: pointing a row at a
	// different token replaces a limit without removing one, and the row is still there to be read.
	const limits = onChainSpenders.reduce((total, spender) => {
		const before = baseline.filter((limit) => sameAddress(limit.beneficiary, spender)).length;
		const after = rows.filter((row) => sameAddress(row.address, spender)).length;
		return total + Math.max(0, before - after);
	}, 0);
	return {
		spenders: onChainSpenders.filter((spender) => !carded.some((kept) => sameAddress(kept, spender))),
		limits
	};
};
const STAYS_IN_FORCE = "They can still be spent until this transaction is executed.";
const POLICY_GOES = "Executing it removes the spending limit from this Safe account entirely.";
/**
* Puts what would be removed into words.
*
* @param removals - The counts from {@link findPendingRemovals}.
* @param isEmptyPolicy - Whether the form has no spender left, which removes the policy itself and
*   so earns a second sentence.
* @returns The notice's title and description.
*/
export const describeRemovals = (removals, isEmptyPolicy) => {
	const { spenders, limits } = removals;
	const limitCopy = `${limits} limit${maybePlural(limits)}`;
	const title = spenders.length > 0 ? `${spenders.length} spender${maybePlural(spenders)} and ${limitCopy} will be removed` : `${limitCopy} will be removed`;
	return {
		title,
		description: isEmptyPolicy ? `${STAYS_IN_FORCE} ${POLICY_GOES}` : STAYS_IN_FORCE
	};
};
