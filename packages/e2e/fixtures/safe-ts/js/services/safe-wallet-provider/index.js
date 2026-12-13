import { TransactionStatus } from "../../@safe-global/store/gateway/types.js";
import { isHexString } from "../../stubs/ethers.js";
import { numberToHex } from "../../utils/hex.js";
const TX_HASH_BYTES = 32;
export let RpcErrorCode = /* @__PURE__ */ function(RpcErrorCode) {
	RpcErrorCode[RpcErrorCode["INVALID_PARAMS"] = -32602] = "INVALID_PARAMS";
	RpcErrorCode[RpcErrorCode["USER_REJECTED"] = 4001] = "USER_REJECTED";
	RpcErrorCode[RpcErrorCode["UNSUPPORTED_CHAIN"] = 4901] = "UNSUPPORTED_CHAIN";
	return RpcErrorCode;
}({});
var BundleStatus = /* @__PURE__ */ function(BundleStatus) {
	BundleStatus[BundleStatus["PENDING"] = 100] = "PENDING";
	BundleStatus[BundleStatus["CONFIRMED"] = 200] = "CONFIRMED";
	BundleStatus[BundleStatus["OFFCHAIN_FAILURE"] = 400] = "OFFCHAIN_FAILURE";
	BundleStatus[BundleStatus["REVERTED"] = 500] = "REVERTED";
	BundleStatus[BundleStatus["PARTIALLY_REVERTED"] = 600] = "PARTIALLY_REVERTED";
	return BundleStatus;
}(BundleStatus || {});
const BundleTxStatuses = {
	[TransactionStatus.AWAITING_CONFIRMATIONS]: BundleStatus.PENDING,
	[TransactionStatus.AWAITING_EXECUTION]: BundleStatus.PENDING,
	[TransactionStatus.SUCCESS]: BundleStatus.CONFIRMED,
	[TransactionStatus.CANCELLED]: BundleStatus.OFFCHAIN_FAILURE,
	[TransactionStatus.FAILED]: BundleStatus.REVERTED
};
class RpcError extends Error {
	code;
	constructor(code, message) {
		super(message);
		this.code = code;
	}
}
export class SafeWalletProvider {
	safe;
	sdk;
	submittedTxs = new Map();
	constructor(safe, sdk) {
		this.safe = safe;
		this.sdk = sdk;
	}
	async makeRequest(request, appInfo) {
		const { method, params = [] } = request;
		switch (method) {
			case "wallet_switchEthereumChain": {
				return this.wallet_switchEthereumChain(...params, appInfo);
			}
			case "eth_accounts":
			case "eth_requestAccounts": {
				return this.eth_accounts();
			}
			case "net_version":
			case "eth_chainId": {
				return this.eth_chainId();
			}
			case "personal_sign": {
				return this.personal_sign(...params, appInfo);
			}
			case "eth_sign": {
				return this.eth_sign(...params, appInfo);
			}
			case "eth_signTypedData":
			case "eth_signTypedData_v4": {
				return this.eth_signTypedData(...params, appInfo);
			}
			case "eth_sendTransaction": {
				const tx = {
					value: "0",
					data: "0x",
					// @ts-ignore
					...params[0]
				};
				return this.eth_sendTransaction(tx, appInfo);
			}
			case "eth_getTransactionByHash": {
				return this.eth_getTransactionByHash(...params);
			}
			case "eth_getTransactionReceipt": {
				return this.eth_getTransactionReceipt(...params);
			}
			// EIP-5792
			// @see https://eips.ethereum.org/EIPS/eip-5792
			case "wallet_sendCalls": {
				return this.wallet_sendCalls(...params, appInfo);
			}
			case "wallet_getCallsStatus": {
				return this.wallet_getCallsStatus(...params);
			}
			case "wallet_showCallsStatus": {
				this.wallet_showCallsStatus(...params);
				return null;
			}
			case "wallet_getCapabilities": {
				return this.wallet_getCapabilities(...params);
			}
			// Safe proprietary methods
			case "safe_setSettings": {
				return this.safe_setSettings(...params);
			}
			default: {
				return await this.sdk.proxy(method, params);
			}
		}
	}
	async request(id, request, appInfo) {
		try {
			return {
				jsonrpc: "2.0",
				id,
				result: await this.makeRequest(request, appInfo)
			};
		} catch (e) {
			const { code, message } = this.parseRpcError(e);
			return {
				jsonrpc: "2.0",
				id,
				error: {
					code,
					message
				}
			};
		}
	}
	parseRpcError(error) {
		const defaultCode = -32e3;
		const defaultMessage = "Unknown error";
		if (error instanceof RpcError) {
			return {
				code: error.code,
				message: error.message
			};
		}
		if (typeof error === "object" && error !== null) {
			const { code, message } = error;
			const numericCode = typeof code === "number" ? code : undefined;
			const stringMessage = typeof message === "string" ? message : undefined;
			if (numericCode !== undefined || stringMessage !== undefined) {
				return {
					code: numericCode ?? defaultCode,
					message: stringMessage ?? defaultMessage
				};
			}
		}
		if (error instanceof Error) {
			return {
				code: defaultCode,
				message: error.message
			};
		}
		return {
			code: defaultCode,
			message: defaultMessage
		};
	}
	// Actual RPC methods
	async wallet_switchEthereumChain({ chainId }, appInfo) {
		try {
			await this.sdk.switchChain(chainId, appInfo);
		} catch (e) {
			if (typeof e === "object" && e && "code" in e && e.code === RpcErrorCode.USER_REJECTED) {
				throw new RpcError(RpcErrorCode.USER_REJECTED, "User rejected chain switch");
			}
			throw new RpcError(RpcErrorCode.UNSUPPORTED_CHAIN, "Unsupported chain");
		}
		return null;
	}
	async eth_accounts() {
		return [this.safe.safeAddress];
	}
	async eth_chainId() {
		return `0x${this.safe.chainId.toString(16)}`;
	}
	async personal_sign(message, address, appInfo) {
		if (this.safe.safeAddress.toLowerCase() !== address.toLowerCase()) {
			throw new RpcError(RpcErrorCode.INVALID_PARAMS, "The address or message hash is invalid");
		}
		const response = await this.sdk.signMessage(message, appInfo);
		const signature = "signature" in response ? response.signature : undefined;
		return signature || "0x";
	}
	async eth_sign(address, messageHash, appInfo) {
		if (this.safe.safeAddress.toLowerCase() !== address.toLowerCase() || !messageHash.startsWith("0x")) {
			throw new RpcError(RpcErrorCode.INVALID_PARAMS, "The address or message hash is invalid");
		}
		const response = await this.sdk.signMessage(messageHash, appInfo);
		const signature = "signature" in response ? response.signature : undefined;
		return signature || "0x";
	}
	async eth_signTypedData(address, typedData, appInfo) {
		const parsedTypedData = typeof typedData === "string" ? JSON.parse(typedData) : typedData;
		if (this.safe.safeAddress.toLowerCase() !== address.toLowerCase()) {
			throw new RpcError(RpcErrorCode.INVALID_PARAMS, "The address is invalid");
		}
		const response = await this.sdk.signTypedMessage(parsedTypedData, appInfo);
		const signature = "signature" in response ? response.signature : undefined;
		return signature || "0x";
	}
	async eth_sendTransaction(tx, appInfo) {
		// Some ethereum libraries might pass the gas as a hex-encoded string
		// We need to convert it to a number because the SDK expects a number and our backend only supports
		// Decimal numbers
		if (typeof tx.gas === "string" && tx.gas.startsWith("0x")) {
			tx.gas = parseInt(tx.gas, 16);
		}
		const { safeTxHash, txHash } = await this.sdk.send({
			txs: [tx],
			params: { safeTxGas: Number(tx.gas ?? 0) }
		}, appInfo);
		if (txHash) return txHash;
		// Store fake transaction
		this.submittedTxs.set(safeTxHash, {
			from: this.safe.safeAddress,
			hash: safeTxHash,
			gas: 0,
			gasPrice: "0x00",
			nonce: 0,
			input: tx.data,
			value: tx.value,
			to: tx.to,
			blockHash: null,
			blockNumber: null,
			transactionIndex: null
		});
		return safeTxHash;
	}
	async eth_getTransactionByHash(txHash) {
		if (!isHexString(txHash, TX_HASH_BYTES)) {
			throw new RpcError(RpcErrorCode.INVALID_PARAMS, "Invalid transaction hash");
		}
		// A 404 here only means the hash isn't a Safe tx, so we fall through to the RPC. Not logged:
		// apps poll these methods in a loop, so it would fire on every poll.
		const resolvedTx = await this.sdk.getBySafeTxHash(txHash).catch(() => undefined);
		const resolvedHash = resolvedTx?.txHash || txHash;
		// Use fake transaction if we don't have a real tx hash
		if (this.submittedTxs.has(resolvedHash)) {
			return this.submittedTxs.get(resolvedHash);
		}
		return await this.sdk.proxy("eth_getTransactionByHash", [resolvedHash]);
	}
	async eth_getTransactionReceipt(txHash) {
		if (!isHexString(txHash, TX_HASH_BYTES)) {
			throw new RpcError(RpcErrorCode.INVALID_PARAMS, "Invalid transaction hash");
		}
		const resolvedTx = await this.sdk.getBySafeTxHash(txHash).catch(() => undefined);
		// A Safe transaction that is not on-chain yet has no receipt
		if (resolvedTx && !resolvedTx.txHash) {
			return null;
		}
		return this.sdk.proxy("eth_getTransactionReceipt", [resolvedTx?.txHash ?? txHash]);
	}
	// EIP-5792
	// @see https://eips.ethereum.org/EIPS/eip-5792
	async wallet_sendCalls(bundle, appInfo) {
		if (bundle.chainId !== numberToHex(this.safe.chainId)) {
			throw new Error(`Safe is not on chain ${this.safe.chainId}`);
		}
		if (bundle.from !== this.safe.safeAddress) {
			throw Error("Invalid from address");
		}
		const txs = bundle.calls.map((call) => {
			if (!call.to && !call.value && !call.data) {
				throw new RpcError(RpcErrorCode.INVALID_PARAMS, "Invalid call parameters.");
			}
			if (!call.to && !call.value && call.data) {
				// If only data is provided the call is a contract deployment
				// We have to use the CreateCall lib
				return this.sdk.getCreateCallTransaction(call.data);
			}
			if (!call.to) {
				// For all non-contract deployments we need a to address
				throw new RpcError(RpcErrorCode.INVALID_PARAMS, "Invalid call parameters.");
			}
			return {
				to: call.to,
				data: call.data ?? "0x",
				value: call.value ?? "0"
			};
		});
		const { safeTxHash } = await this.sdk.send({
			txs,
			params: { safeTxGas: 0 }
		}, appInfo);
		return { id: safeTxHash };
	}
	async wallet_getCallsStatus(safeTxHash) {
		let tx;
		try {
			tx = await this.sdk.getBySafeTxHash(safeTxHash);
		} catch (e) {}
		if (!tx) {
			throw new Error("Transaction not found");
		}
		const result = {
			version: "2.0.0",
			id: safeTxHash,
			chainId: numberToHex(this.safe.chainId),
			status: BundleTxStatuses[tx.txStatus],
			atomic: true
		};
		if (!tx.txHash) {
			return result;
		}
		const receipt = await this.sdk.proxy("eth_getTransactionReceipt", [tx.txHash]);
		if (!receipt) {
			return result;
		}
		let calls = 1;
		if (Array.isArray(tx.txData?.dataDecoded?.parameters?.[0].valueDecoded)) {
			calls = tx.txData?.dataDecoded?.parameters?.[0].valueDecoded.length ?? 1;
		}
		// Typed as number; is hex
		const blockNumber = Number(receipt.blockNumber);
		const gasUsed = Number(receipt.gasUsed);
		result.receipts = Array.from({ length: calls }, () => ({
			logs: receipt.logs,
			status: numberToHex(tx.txStatus === TransactionStatus.SUCCESS ? 1 : 0),
			blockHash: receipt.blockHash,
			blockNumber: numberToHex(blockNumber),
			gasUsed: numberToHex(gasUsed),
			transactionHash: tx.txHash
		}));
		return result;
	}
	async wallet_showCallsStatus(txHash) {
		this.sdk.showTxStatus(txHash);
		return null;
	}
	async wallet_getCapabilities(walletAddress) {
		if (walletAddress === this.safe.safeAddress) {
			return { [`0x${this.safe.chainId.toString(16)}`]: {
				atomicBatch: { supported: true },
				atomic: { status: "supported" }
			} };
		}
		return {};
	}
	// Safe proprietary methods
	async safe_setSettings(settings) {
		return this.sdk.setSafeSettings(settings);
	}
}
