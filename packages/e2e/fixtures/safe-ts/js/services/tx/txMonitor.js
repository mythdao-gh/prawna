import { didRevert } from "../../utils/ethers-utils.js";
import { txDispatch, TxEvent } from "./txEvents.js";
import { POLLING_INTERVAL } from "../../config/constants.js";
import { getSafeTransaction } from "../../utils/transactions.js";
import { asError } from "../../@safe-global/utils/services/exceptions/utils.js";
import { SimpleTxWatcher } from "../../@safe-global/utils/services/SimpleTxWatcher.js";
import { getRelayTxStatus, RelayStatus } from "../../@safe-global/utils/services/RelayTxWatcher.js";
import { getBaseUrl } from "../../@safe-global/store/gateway/cgwClient.js";
export function _getRemainingTimeout(defaultTimeout, submittedAt) {
	const timeoutInMs = defaultTimeout * 6e4;
	const timeSinceSubmission = submittedAt !== undefined ? Date.now() - submittedAt : 0;
	return Math.max(timeoutInMs - timeSinceSubmission, 1);
}
// Provider must be passed as an argument as it is undefined until initialised by `useInitWeb3`
export const waitForTx = async (provider, txIds, txHash, safeAddress, walletAddress, walletNonce, nonce, chainId) => {
	const processReceipt = (receipt, txIds) => {
		if (receipt === null) {
			txIds.forEach((txId) => {
				txDispatch(TxEvent.FAILED, {
					nonce,
					txId,
					chainId,
					safeAddress,
					error: new Error(`Transaction not found. It might have been replaced or cancelled in the connected wallet.`)
				});
			});
		} else if (didRevert(receipt)) {
			txIds.forEach((txId) => {
				txDispatch(TxEvent.REVERTED, {
					nonce,
					txId,
					chainId,
					safeAddress,
					error: new Error("Transaction reverted by EVM.")
				});
			});
		} else {
			txIds.forEach((txId) => {
				txDispatch(TxEvent.PROCESSED, {
					nonce,
					txId,
					chainId,
					safeAddress,
					txHash
				});
			});
		}
	};
	const processError = (err, txIds) => {
		const error = err;
		txIds.forEach((txId) => {
			txDispatch(TxEvent.FAILED, {
				nonce,
				txId,
				chainId,
				safeAddress,
				error: asError(error)
			});
		});
	};
	try {
		const isSafeTx = !!await getSafeTransaction(txHash, chainId, safeAddress);
		if (isSafeTx) {
			// Poll for the transaction until it has a transactionHash and start the watcher
			const interval = setInterval(async () => {
				const safeTx = await getSafeTransaction(txHash, chainId, safeAddress);
				if (!safeTx?.txHash) return;
				clearInterval(interval);
				const receipt = await SimpleTxWatcher.getInstance().watchTxHash(safeTx.txHash, walletAddress, walletNonce, provider);
				processReceipt(receipt, txIds);
			}, POLLING_INTERVAL);
		} else {
			const receipt = await SimpleTxWatcher.getInstance().watchTxHash(txHash, walletAddress, walletNonce, provider);
			processReceipt(receipt, txIds);
		}
	} catch (error) {
		processError(error, txIds);
	}
};
const WAIT_FOR_RELAY_TIMEOUT = 3 * 6e4;
export const waitForRelayedTx = (taskId, txIds, chainId, safeAddress, nonce, groupKey) => {
	const baseUrl = getBaseUrl();
	if (!baseUrl) {
		txIds.forEach((txId) => txDispatch(TxEvent.FAILED, {
			nonce,
			txId,
			chainId,
			safeAddress,
			error: new Error("CGW base URL not configured"),
			groupKey
		}));
		return;
	}
	let intervalId;
	let failAfterTimeoutId;
	intervalId = setInterval(async () => {
		const relayStatus = await getRelayTxStatus(baseUrl, chainId, taskId);
		// Request failed or not found yet
		if (!relayStatus) {
			return;
		}
		switch (relayStatus.status) {
			case RelayStatus.Included:
				txIds.forEach((txId) => txDispatch(TxEvent.PROCESSED, {
					nonce,
					txId,
					groupKey,
					chainId,
					safeAddress,
					txHash: relayStatus.receipt?.transactionHash
				}));
				break;
			case RelayStatus.Reverted:
				txIds.forEach((txId) => txDispatch(TxEvent.REVERTED, {
					nonce,
					txId,
					chainId,
					safeAddress,
					error: new Error("Relayed transaction reverted."),
					groupKey
				}));
				break;
			case RelayStatus.Rejected:
				txIds.forEach((txId) => txDispatch(TxEvent.FAILED, {
					nonce,
					txId,
					chainId,
					safeAddress,
					error: new Error("Relayed transaction was rejected by relay provider."),
					groupKey
				}));
				break;
			default:
 // Pending or Submitted — keep polling
			return;
		}
		clearTimeout(failAfterTimeoutId);
		clearInterval(intervalId);
	}, POLLING_INTERVAL);
	failAfterTimeoutId = setTimeout(() => {
		txIds.forEach((txId) => txDispatch(TxEvent.FAILED, {
			nonce,
			txId,
			chainId,
			safeAddress,
			error: new Error(`Transaction not relayed in ${WAIT_FOR_RELAY_TIMEOUT / 6e4} minutes. Be aware that it might still be relayed.`),
			groupKey
		}));
		clearInterval(intervalId);
	}, WAIT_FOR_RELAY_TIMEOUT);
};
