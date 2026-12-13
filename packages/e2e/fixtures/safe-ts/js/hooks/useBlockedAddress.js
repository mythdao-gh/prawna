import useSafeInfo from "./useSafeInfo.js";
import useWallet from "./wallets/useWallet.js";
import { useGetIsSanctionedQuery } from "../store/api/ofac.js";
import { skipToken } from "../stubs/@reduxjs__toolkit__query.js";
import { getKeyWithTrueValue } from "../utils/helpers.js";
/**
* Checks the connected wallet and current safe address
* against OFAC and returns either address if on the list
*/
const useBlockedAddress = () => {
	const { safeAddress } = useSafeInfo();
	const wallet = useWallet();
	const { data: isSafeAddressBlocked } = useGetIsSanctionedQuery(safeAddress || skipToken);
	const { data: isWalletAddressBlocked } = useGetIsSanctionedQuery(wallet?.address || skipToken);
	const blockedAddresses = {
		[safeAddress]: !!isSafeAddressBlocked,
		[wallet?.address || ""]: !!isWalletAddressBlocked
	};
	return getKeyWithTrueValue(blockedAddresses);
};
export default useBlockedAddress;
