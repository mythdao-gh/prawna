import { skipToken } from "../../../../stubs/@reduxjs__toolkit__query.js";
import { POLICY_GUARD_DELAY_SECONDS } from "../../../../@safe-global/utils/features/policy-guard/constants.js";
import { useAppSelector } from "../../../../store/index.js";
import { selectRpc } from "../../../../store/settingsSlice.js";
import { getPolicyGuardAddress, getPolicyGuardDelay } from "../services/policyEngineDeployments.js";
import { useGetGuardDelayQuery } from "../../store/guardDelayApi.js";
/** The deployment's known delay stands in until the chain read settles */
export const usePolicyGuardDelay = (chainId, guardAddress) => {
	const customRpc = useAppSelector(selectRpc)[chainId];
	const address = guardAddress || getPolicyGuardAddress(chainId);
	const { currentData } = useGetGuardDelayQuery(address ? {
		chainId,
		guardAddress: address,
		customRpc
	} : skipToken);
	return currentData ?? getPolicyGuardDelay(chainId, address) ?? POLICY_GUARD_DELAY_SECONDS;
};
