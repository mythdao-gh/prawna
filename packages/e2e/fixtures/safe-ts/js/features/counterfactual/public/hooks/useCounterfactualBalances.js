import { getCounterfactualBalance } from "../services/getCounterfactualBalance.js";
import { useWeb3 } from "../../../../hooks/wallets/web3ReadOnly.js";
import useAsync from "../../../../@safe-global/utils/hooks/useAsync.js";
import { useCurrentChain } from "../../../../hooks/useChains.js";
import { getNativeTokenDisplay } from "../../../../@safe-global/utils/utils/chains.js";
export function useCounterfactualBalances(safe) {
	const web3 = useWeb3();
	const chain = useCurrentChain();
	const safeAddress = safe.address.value;
	const isCounterfactual = !safe.deployed;
	const showNativeInBalances = chain ? getNativeTokenDisplay(chain).showNativeInBalances : true;
	return useAsync(() => {
		if (!chain || !isCounterfactual || !safeAddress) return;
		if (!showNativeInBalances) {
			return Promise.resolve({
				fiatTotal: "0",
				items: []
			});
		}
		return getCounterfactualBalance(safeAddress, web3, chain);
	}, [
		chain,
		safeAddress,
		web3,
		isCounterfactual,
		showNativeInBalances
	]);
}
