import { isQueueServiceDelegateMessage, signDelegateTypedDataWithKey } from "../../@safe-global/utils/services/delegates/index.js";
export const signTypedData = async (wallet, typedData) => {
	if (isQueueServiceDelegateMessage(typedData)) {
		return signDelegateTypedDataWithKey(wallet.signingKey, typedData);
	}
	return wallet.signTypedData(typedData.domain, { [typedData.primaryType]: typedData.types[typedData.primaryType] }, typedData.message);
};
