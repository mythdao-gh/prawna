import { useAllSafesGrouped } from "../../../hooks/safes/useAllSafesGrouped.js";
import useSafeAddress from "../../../hooks/useSafeAddress.js";
import { sameAddress } from "../../../@safe-global/utils/utils/addresses.js";
import { useMemo } from "../../../stubs/react.js";
export const useIsMultichainSafe = () => {
	const safeAddress = useSafeAddress();
	const { allMultiChainSafes } = useAllSafesGrouped();
	return useMemo(() => allMultiChainSafes?.some((account) => sameAddress(safeAddress, account.safes[0].address)), [allMultiChainSafes, safeAddress]);
};
