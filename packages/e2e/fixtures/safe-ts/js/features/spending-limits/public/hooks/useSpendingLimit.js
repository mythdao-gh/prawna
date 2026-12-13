import useWallet from "../../../../hooks/wallets/useWallet.js";
import useSpendingLimits from "./useSpendingLimits.js";
import { sameAddress } from "../../../../@safe-global/utils/utils/addresses.js";
const useSpendingLimit = (selectedToken) => {
	const wallet = useWallet();
	const { spendingLimits } = useSpendingLimits();
	return spendingLimits.find((spendingLimit) => sameAddress(spendingLimit.token.address, selectedToken?.address) && sameAddress(spendingLimit.beneficiary, wallet?.address));
};
export default useSpendingLimit;
