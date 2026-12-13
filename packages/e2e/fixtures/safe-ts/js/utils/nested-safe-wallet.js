import { getAddress } from "../stubs/viem.js";
import { SafeWalletProvider } from "../services/safe-wallet-provider/index.js";
import { getTransactionDetails } from "./tx-details.js";
import { AppRoutes } from "../config/routes.js";
import proposeTx from "../services/tx/proposeTransaction.js";
import { isSmartContractWallet } from "./wallets.js";
import { initSafeSDK } from "../hooks/coreSDK/safeCoreSDK.js";
import { logError } from "../services/exceptions/index.js";
import ErrorCodes from "../@safe-global/utils/services/exceptions/ErrorCodes.js";
import { tryOffChainTxSigning } from "../services/tx/tx-sender/sdk.js";
import { deriveEnvelopeSafeTxHash, splitApproveHashCalldata, verifyAndStripNestedTxCalldata } from "../services/tx/nestedTxEnvelope.js";
import { getChildDeclared } from "../services/tx/nestedSignerDeclared.js";
import { getChildWorkspaceNote } from "../services/tx/nestedSignerWorkspaceNote.js";
import { withSpaceId } from "../hooks/useUrlSpaceId.js";
import { getNonces } from "./transactions.js";
// The child Safe tx that this parent tx approves or executes
const getChildSafeTxHash = (data, childTx) => {
	const approveHash = splitApproveHashCalldata(data);
	if (approveHash) {
		return approveHash.approvedHash;
	}
	if (childTx) {
		return deriveEnvelopeSafeTxHash(childTx);
	}
	return undefined;
};
export const getNestedWallet = (actualWallet, safeInfo, web3ReadOnly, router, chosenNonce) => {
	let requestId = 0;
	const nestedSafeSdk = {
		getBySafeTxHash(safeTxHash) {
			return getTransactionDetails(safeInfo.chainId, safeTxHash);
		},
		async switchChain() {
			return Promise.reject("Switching chains is not supported yet");
		},
		getCreateCallTransaction() {
			throw new Error("Unsupported method");
		},
		async signMessage() {
			return Promise.reject("signMessage is not supported yet");
		},
		async proxy(method, params) {
			return web3ReadOnly?.send(method, params ?? []);
		},
		async send(params) {
			const safeCoreSDK = await initSafeSDK({
				provider: web3ReadOnly,
				chainId: safeInfo.chainId,
				address: safeInfo.address.value,
				version: safeInfo.version,
				implementationVersionState: safeInfo.implementationVersionState,
				implementation: safeInfo.implementation.value
			});
			const connectedSDK = await safeCoreSDK?.connect({ provider: actualWallet.provider });
			if (!connectedSDK) {
				return Promise.reject("Could not initialize core sdk");
			}
			// Verify and strip any nested-tx envelope; the child tx is proposed alongside the parent below
			let nestedChildTx;
			let childSafeTxHash;
			const transactions = params.txs.map(({ to, value, data }) => {
				const { data: strippedData, childTx } = verifyAndStripNestedTxCalldata(data, {
					to,
					chainId: safeInfo.chainId
				});
				nestedChildTx = nestedChildTx ?? childTx;
				childSafeTxHash = childSafeTxHash ?? getChildSafeTxHash(data, childTx);
				return {
					to: getAddress(to),
					value: BigInt(value).toString(),
					data: strippedData,
					operation: 0
				};
			});
			// The SDK defaults to the on-chain nonce, which collides with txs already queued in this Safe
			const nonce = chosenNonce.get() ?? (await getNonces(safeInfo.chainId, safeInfo.address.value)).recommendedNonce;
			const safeTx = await connectedSDK.createTransaction({
				transactions,
				onlyCalls: true,
				options: { nonce }
			});
			const safeTxHash = await connectedSDK.getTransactionHash(safeTx);
			const declared = childSafeTxHash ? getChildDeclared(childSafeTxHash) : undefined;
			// CGW saves a note on the child only when the child is proposed here as `nestedTransaction`
			const workspaceNote = nestedChildTx && childSafeTxHash ? getChildWorkspaceNote(childSafeTxHash) : undefined;
			let result = null;
			try {
				if (await isSmartContractWallet(safeInfo.chainId, actualWallet.address)) {
					// With the unchecked signer, the contract call resolves once the tx
					// has been submitted in the wallet not when it has been executed
					// First we propose so the backend will pick it up
					await proposeTx(safeInfo.chainId, safeInfo.address.value, actualWallet.address, safeTx, safeTxHash, {
						nestedTransaction: nestedChildTx,
						declared,
						workspaceNote
					});
					result = await connectedSDK.approveTransactionHash(safeTxHash);
				} else {
					// Never executed here, even at threshold 1: the user executes it from the parent Safe
					const signedTx = await tryOffChainTxSigning(safeTx, connectedSDK);
					await proposeTx(safeInfo.chainId, safeInfo.address.value, actualWallet.address, signedTx, safeTxHash, {
						nestedTransaction: nestedChildTx,
						declared,
						workspaceNote
					});
				}
			} catch (err) {
				logError(ErrorCodes._817, err);
				throw err;
			}
			chosenNonce.clear();
			return {
				safeTxHash,
				txHash: result?.hash
			};
		},
		setSafeSettings() {
			throw new Error("setSafeSettings is not supported yet");
		},
		showTxStatus(safeTxHash) {
			router.push({
				pathname: AppRoutes.transactions.tx,
				query: withSpaceId({
					safe: router.query.safe,
					id: safeTxHash
				}, router.query.spaceId)
			});
		},
		async signTypedMessage() {
			return Promise.reject("signTypedMessage is not supported yet");
		}
	};
	const nestedSafeProvider = new SafeWalletProvider({
		chainId: Number(safeInfo.chainId),
		safeAddress: safeInfo.address.value
	}, nestedSafeSdk);
	return {
		provider: { async request(request) {
			const result = await nestedSafeProvider.request(requestId++, request, {
				url: "",
				description: "",
				iconUrl: "",
				name: "Nested Safe"
			});
			if ("result" in result) {
				return result.result;
			}
			if ("error" in result) {
				throw new Error(result.error.message);
			}
		} },
		address: safeInfo.address.value,
		chainId: safeInfo.chainId,
		isSafe: true,
		threshold: safeInfo.threshold
	};
};
