import { sameAddress } from "../../../../../../@safe-global/utils/utils/addresses.js";
import { safeFormatUnits } from "../../../../../../@safe-global/utils/utils/formatters.js";
import { buildSafeScopeKey } from "../../../../../../@safe-global/views/components/tx-flow/safe-scope/utils.js";
import { flattenSafeAccounts } from "../../SafeAccountSelector/utils.js";
import { resolveName, resolveSafe } from "./toPolicySummaryModel.js";
/** The indexer's address casing need not match the account list's, so the Safe is matched by address, not by id. */
const findSafe = (safe, accounts) => flattenSafeAccounts([...accounts]).find((account) => account.chainId === safe.chainId && sameAddress(account.address, safe.address)) ?? resolveSafe(buildSafeScopeKey(safe.chainId, safe.address), []);
/** The limits a re-enabled module applies again, as the indexer holds them, in the shape the confirm step renders. */
export const toEnableModuleSummaryModel = (safe, spenders, { accounts, names }) => ({
	safe: findSafe(safe, accounts),
	spenders: spenders.map(({ spender, allowances }) => ({
		address: spender,
		name: resolveName(spender, names),
		limits: allowances.map(({ token, amount, resetPeriodMinutes }) => ({
			token: {
				address: token.address,
				symbol: token.symbol,
				decimals: token.decimals,
				logoUri: token.logoUri ?? undefined
			},
			amount: safeFormatUnits(amount, token.decimals),
			resetTimeMin: String(resetPeriodMinutes)
		}))
	}))
});
