import { signTypedData } from "../@safe-global/utils/utils/web3.js";
import { FEATURES, hasFeature } from "../@safe-global/utils/utils/chains.js";
import { deleteTransaction } from "./transactions.js";
export const signTxServiceMessage = async (chain, safeAddress, safeTxHash, signer) => {
	return await signTypedData(signer, {
		types: { DeleteRequest: [{
			name: "safeTxHash",
			type: "bytes32"
		}, {
			name: "totp",
			type: "uint256"
		}] },
		domain: {
			name: hasFeature(chain, FEATURES.QUEUE_SERVICE) ? "Safe Queue Service" : "Safe Transaction Service",
			version: "1.0",
			chainId: Number(chain.chainId),
			verifyingContract: safeAddress
		},
		message: {
			safeTxHash,
			totp: Math.floor(Date.now() / 36e5)
		},
		primaryType: "DeleteRequest"
	});
};
export const deleteTx = async ({ chain, safeAddress, safeTxHash, signer }) => {
	const signature = await signTxServiceMessage(chain, safeAddress, safeTxHash, signer);
	return await deleteTransaction(chain.chainId, safeTxHash, signature);
};
