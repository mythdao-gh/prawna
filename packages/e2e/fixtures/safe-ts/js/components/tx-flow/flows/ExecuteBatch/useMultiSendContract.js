import useAsync from "../../../../@safe-global/utils/hooks/useAsync.js";
import { getReadOnlyMultiSendCallOnlyContract } from "../../../../services/contracts/safeContracts.js";
import { useSafeSDK } from "../../../../hooks/coreSDK/safeCoreSDK.js";
/**
* Hook to get the MultiSendCallOnly contract and its address.
* On zkSync Era, returns the canonical contract for Safes using canonical mastercopies.
*/
export const useMultiSendContract = (safe) => {
	const safeSDK = useSafeSDK();
	const [multiSendContract] = useAsync(async () => {
		if (!safe.version || !safeSDK) return;
		return await getReadOnlyMultiSendCallOnlyContract(safe.version, safe.chainId, safe.implementation?.value);
	}, [
		safe.version,
		safe.chainId,
		safe.implementation?.value,
		safeSDK
	]);
	const [multiSendContractAddress = ""] = useAsync(async () => {
		if (!multiSendContract) return "";
		return multiSendContract.getAddress();
	}, [multiSendContract]);
	return {
		multiSendContract,
		multiSendContractAddress
	};
};
