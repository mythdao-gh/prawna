import { useMemo } from "../../../../../../stubs/react.js";
import { sameAddress } from "../../../../../../@safe-global/utils/utils/addresses.js";
import { ZERO_ADDRESS } from "../../../../../../@safe-global/utils/utils/constants.js";
import { useSafeScope } from "../../../../../../@safe-global/views/components/tx-flow/safe-scope/context.js";
import { getPolicyEngineAddress } from "../../../../../policy-guard/public/services/policyEngineDeployments.js";
import useSpendingLimitTokenOptions from "../../../../../../hooks/useSpendingLimitTokenOptions.js";
/** `extraTokens` are listed whether or not the Safe holds them, such as the tokens of its spending limits. */
const useHeldTokenAddresses = (extraTokens) => {
	const result = useSpendingLimitTokenOptions(extraTokens);
	const { options: allOptions } = result;
	const chainId = useSafeScope()?.chainId;
	const hasNativePolicy = !chainId || !!getPolicyEngineAddress(chainId, "NativeTransferPolicy");
	const options = useMemo(() => allOptions.filter((option) => hasNativePolicy || !sameAddress(option.address, ZERO_ADDRESS)), [allOptions, hasNativePolicy]);
	const addresses = useMemo(() => options.filter((option) => option.group === "held").map((option) => option.address), [options]);
	return {
		...result,
		options,
		addresses
	};
};
export default useHeldTokenAddresses;
