import { sameAddress } from "../../../../../../@safe-global/utils/utils/addresses.js";
import { shortenAddress } from "../../../../../../@safe-global/utils/utils/formatters.js";
import { parseSafeScopeKey } from "../../../../../../@safe-global/views/components/tx-flow/safe-scope/utils.js";
import { isSafeAccountGroup } from "../../../../../../@safe-global/views/features/spaces/components/Policies/SafeAccountSelector/types.js";
import { findTokenOption } from "../../../../../../utils/tokenOptions.js";
const flattenAccounts = (entries) => entries.flatMap((entry) => isSafeAccountGroup(entry) ? entry.accounts : [entry]);
/** The selected option, or a minimal one from the scope key while the eligible list has not resolved it. */
export const resolveSafe = (safeId, accounts) => {
	const match = flattenAccounts(accounts).find((account) => account.id === safeId);
	if (match) return match;
	const target = parseSafeScopeKey(safeId);
	return {
		id: safeId,
		chainId: target?.chainId ?? "",
		address: target?.safeAddress ?? safeId,
		eligibility: "signer"
	};
};
const resolveToken = (tokenAddress, tokens) => {
	const match = findTokenOption(tokens, tokenAddress);
	return match ? {
		address: match.address,
		symbol: match.symbol,
		decimals: match.decimals,
		logoUri: match.logoUri,
		untrusted: match.untrusted
	} : {
		address: tokenAddress,
		symbol: shortenAddress(tokenAddress)
	};
};
/** Address books are keyed by checksummed address; the form value may not be. */
export const resolveName = (address, names) => Object.entries(names).find(([known]) => sameAddress(known, address))?.[1];
/** Maps the step-1 form values onto what the summary renders. Pure, so the Review step can memoise it. */
export const toPolicySummaryModel = (values, { accounts, tokens, names }) => ({
	safe: resolveSafe(values.safe, accounts),
	spenders: values.spenders.map((spender) => ({
		address: spender.address,
		name: resolveName(spender.address, names),
		limits: spender.limits.map((limit) => ({
			token: resolveToken(limit.tokenAddress, tokens),
			amount: limit.amount,
			resetTimeMin: limit.resetTime
		}))
	}))
});
