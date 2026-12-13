import { TokenType } from "../../../../@safe-global/store/gateway/types.js";
import { getWeb3ReadOnly } from "../../../../hooks/wallets/web3ReadOnly.js";
import { ZERO_ADDRESS } from "../../../../@safe-global/utils/utils/constants.js";
/**
* Lightweight helper to get the native token balance for a counterfactual safe.
*
* This is separated from safeDeployment.ts to avoid pulling in heavy deployment logic
* when useCounterfactualBalances is imported.
*/
export const getCounterfactualBalance = async (safeAddress, provider, chain) => {
	let balance;
	if (!chain) return undefined;
	// Fetch balance via the connected wallet.
	// If there is no wallet connected we fetch and cache the balance instead
	if (provider) {
		balance = await provider.getBalance(safeAddress);
	} else {
		balance = await getWeb3ReadOnly()?.getBalance(safeAddress) ?? 0n;
	}
	return {
		fiatTotal: "0",
		items: [{
			tokenInfo: {
				type: TokenType.NATIVE_TOKEN,
				address: ZERO_ADDRESS,
				...chain?.nativeCurrency
			},
			balance: balance?.toString(),
			fiatBalance: "0",
			fiatConversion: "0"
		}]
	};
};
