import { PendingStatus } from "../../../store/pendingTxsSlice.js";
import { sameAddress } from "../../../@safe-global/utils/utils/addresses.js";
export const isSpeedableTx = (pendingTx, isSmartContract, walletAddress) => {
	return pendingTx.status === PendingStatus.PROCESSING && sameAddress(pendingTx.signerAddress, walletAddress) && !isSmartContract;
};
