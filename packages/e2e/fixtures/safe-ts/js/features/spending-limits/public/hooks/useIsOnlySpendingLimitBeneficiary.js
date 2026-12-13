import { useIsWalletProposer } from "../../../../hooks/useProposers.js";
import useWallet from "../../../../hooks/wallets/useWallet.js";
import useIsSafeOwner from "../../../../hooks/useIsSafeOwner.js";
import { sameAddress } from "../../../../@safe-global/utils/utils/addresses.js";
import useSpendingLimits from "./useSpendingLimits.js";
/**
* Check if the current wallet is a spending limit beneficiary.
*/
export const useIsSpendingLimitBeneficiary = () => {
	const { spendingLimits } = useSpendingLimits();
	const wallet = useWallet();
	return spendingLimits.some(({ beneficiary }) => sameAddress(beneficiary, wallet?.address));
};
/**
* Check if the current wallet is ONLY a spending limit beneficiary (not an owner or proposer).
*/
const useIsOnlySpendingLimitBeneficiary = () => {
	const isSpendingLimitBeneficiary = useIsSpendingLimitBeneficiary();
	const isSafeOwner = useIsSafeOwner();
	const isProposer = useIsWalletProposer();
	return !isSafeOwner && !isProposer && isSpendingLimitBeneficiary;
};
export default useIsOnlySpendingLimitBeneficiary;
