import { calculateSafeTransactionHash } from "../../../../../stubs/@safe-global__protocol-kit.js";
/**
* Builds a Hypernative assessment request payload from Safe transaction data
*
* @param params - Parameters required to build the request
* @returns HypernativeAssessmentRequestDto or undefined if required data is missing
*/
export const buildHypernativeRequestData = ({ safeAddress, chainId, txData, walletAddress, safeVersion, origin }) => {
	if (!safeAddress || !chainId || !safeVersion || !walletAddress || !txData) {
		return undefined;
	}
	const safeTxHash = calculateSafeTransactionHash(safeAddress, txData, safeVersion, BigInt(chainId));
	if (!safeTxHash) {
		return undefined;
	}
	return {
		safeAddress,
		safeTxHash,
		transaction: {
			chain: chainId,
			input: txData.data,
			operation: String(txData.operation),
			toAddress: txData.to,
			fromAddress: walletAddress,
			safeTxGas: txData.safeTxGas,
			value: txData.value,
			baseGas: txData.baseGas,
			gasPrice: txData.gasPrice,
			gasToken: txData.gasToken,
			refundReceiver: txData.refundReceiver,
			nonce: String(txData.nonce)
		},
		...origin ? { url: origin } : {}
	};
};
