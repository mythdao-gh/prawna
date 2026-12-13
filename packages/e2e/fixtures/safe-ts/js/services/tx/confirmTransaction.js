import { cgwApi } from "../../@safe-global/store/gateway/AUTO_GENERATED/transactions.js";
import { getStoreInstance } from "../../store/index.js";
import { asError } from "../../@safe-global/utils/services/exceptions/utils.js";
const confirmTx = async (chainId, safeTxHash, signature) => {
	const store = getStoreInstance();
	const result = await store.dispatch(cgwApi.endpoints.transactionsAddConfirmationV1.initiate({
		chainId,
		safeTxHash,
		addConfirmationDto: { signature }
	}));
	if ("error" in result) {
		throw asError(result.error);
	}
	return result.data;
};
export default confirmTx;
