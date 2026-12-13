import useAsync from "../../../../@safe-global/utils/hooks/useAsync.js";
import { FEATURES } from "../../../../@safe-global/utils/utils/chains.js";
import { useHasFeature } from "../../../../hooks/useChains.js";
import useNow from "../../../../hooks/useNow.js";
import { useWeb3ReadOnly } from "../../../../hooks/wallets/web3ReadOnly.js";
import useWallet from "../../../../hooks/wallets/useWallet.js";
import { PendingStatus } from "../../../../store/pendingTxsSlice.js";
import { isSmartContract } from "../../../../utils/wallets.js";
import { isSpeedableTx } from "../../services/isSpeedableTx.js";
export const SPEED_UP_THRESHOLD_IN_SECONDS = 15;
/**
* Whether the connected wallet can speed up this pending transaction: it submitted it from an EOA and it has been
* processing for a while, so its network fee may be too low. False while the chain has speed up off.
*/
const useIsSpeedUpAvailable = (pendingTx) => {
	const isFeatureEnabled = useHasFeature(FEATURES.SPEED_UP_TX);
	const wallet = useWallet();
	const web3ReadOnly = useWeb3ReadOnly();
	const processing = isFeatureEnabled && pendingTx?.status === PendingStatus.PROCESSING;
	const now = useNow(processing);
	const signerAddress = processing ? pendingTx.signerAddress : undefined;
	const [smartContract] = useAsync(async () => {
		if (!signerAddress || !web3ReadOnly) return false;
		return isSmartContract(signerAddress);
	}, [signerAddress, web3ReadOnly]);
	if (!processing || !isSpeedableTx(pendingTx, smartContract, wallet?.address ?? "")) return false;
	return Math.floor((now - pendingTx.submittedAt) / 1e3) >= SPEED_UP_THRESHOLD_IN_SECONDS;
};
export default useIsSpeedUpAvailable;
