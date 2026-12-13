import { signTypedData } from "../../../../@safe-global/utils/utils/web3.js";
import { EthSafeSignature, buildContractSignature, buildSignatureBytes } from "../../../../stubs/@safe-global__protocol-kit.js";
import { SigningMethod } from "../../../../stubs/@safe-global__types-kit.js";
import { adjustVInSignature } from "../../../../stubs/@safe-global__protocol-kit.js";
import { getBytes, isError } from "../../../../stubs/ethers.js";
import { getDelegateTypedData, hashDelegateTypedData, isQueueServiceDelegateTypedData, normalizeDelegateTypedData } from "../../../../@safe-global/utils/services/delegates/index.js";
import { TOTP_INTERVAL_SECONDS } from "../constants.js";
import { isEthSignWallet, isSmartContractWallet } from "../../../../utils/wallets.js";
import { FEATURES, hasFeature } from "../../../../@safe-global/utils/utils/chains.js";
// The queue service domain has a non-standard `safe` field that ethers' signTypedData rejects, so it goes to the wallet as raw eth_signTypedData_v4.
const signDelegateTypedData = async (signer, typedData) => {
	if (!isQueueServiceDelegateTypedData(typedData)) {
		return signTypedData(signer, typedData);
	}
	const address = signer.address.toLowerCase();
	let signature;
	try {
		signature = await signer.provider.send("eth_signTypedData_v4", [address, JSON.stringify(typedData)]);
	} catch (error) {
		// Same Ledger fallback as the shared signTypedData helper
		if (!isError(error, "UNSUPPORTED_OPERATION")) throw error;
		signature = await signer.provider.send("eth_signTypedData", [address, typedData]);
	}
	return adjustVInSignature(SigningMethod.ETH_SIGN_TYPED_DATA, signature);
};
// v1 only writes to the transaction service, so eth_sign wallets use it only on chains without QUEUE_SERVICE; the queue service (v3) accepts their eth_sign signature directly.
export const usesV1DelegateEndpoint = (chain, wallet) => isEthSignWallet(wallet) && !hasFeature(chain, FEATURES.QUEUE_SERVICE);
const signProposerTypedData = async (chain, proposerAddress, safeAddress, action, signer) => {
	const typedData = getDelegateTypedData(chain, proposerAddress, safeAddress, action);
	return signDelegateTypedData(signer, typedData);
};
// For wallets that cannot sign typed data: eth_sign over the delegate EIP-712 hash, v shifted by 4 as for Safe eth_sign signatures.
const ethSignProposerTypedDataHash = async (chain, proposerAddress, safeAddress, action, signer) => {
	const hash = hashDelegateTypedData(getDelegateTypedData(chain, proposerAddress, safeAddress, action));
	const signature = await signer.signMessage(getBytes(hash));
	return adjustVInSignature(SigningMethod.ETH_SIGN, signature, hash, signer.address);
};
const getProposerDataV1 = (proposerAddress) => {
	const totp = Math.floor(Date.now() / 1e3 / TOTP_INTERVAL_SECONDS);
	return `${proposerAddress}${totp}`;
};
const signProposerData = async (proposerAddress, signer) => {
	const data = getProposerDataV1(proposerAddress);
	const signature = await signer.signMessage(data);
	return adjustVInSignature(SigningMethod.ETH_SIGN_TYPED_DATA, signature);
};
// A contract wallet (e.g. a Safe connected via WalletConnect) returns its own signature format, which the services only attribute to it inside a v=0 contract signature.
const signProposerTypedDataAsContract = async (chain, proposerAddress, safeAddress, action, signer) => {
	const typedData = normalizeDelegateTypedData(getDelegateTypedData(chain, proposerAddress, safeAddress, action));
	const signature = await signer.provider.send("eth_signTypedData_v4", [signer.address.toLowerCase(), JSON.stringify(typedData)]);
	return encodeEIP1271Signature(signer.address, signature);
};
/** The v1 message on transaction-service chains for eth_sign wallets, eth_sign over the delegate hash on queue-service chains, an EIP-1271 contract signature for contract wallets, typed data otherwise. */
export const signProposerDelegation = async ({ chain, wallet, proposerAddress, safeAddress, action, signer }) => {
	if (usesV1DelegateEndpoint(chain, wallet)) return signProposerData(proposerAddress, signer);
	if (isEthSignWallet(wallet)) return ethSignProposerTypedDataHash(chain, proposerAddress, safeAddress, action, signer);
	if (await isSmartContractWallet(chain.chainId, wallet.address)) {
		return signProposerTypedDataAsContract(chain, proposerAddress, safeAddress, action, signer);
	}
	return signProposerTypedData(chain, proposerAddress, safeAddress, action, signer);
};
/**
* Signs the delegate typed data as a Safe message for EIP-1271 validation.
*
* When the parent Safe's isValidSignature is called with the delegate hash,
* the CompatibilityFallbackHandler wraps it in a SafeMessage EIP-712 structure:
*   domain: { verifyingContract: parentSafeAddress, chainId }
*   types: { SafeMessage: [{ type: 'bytes', name: 'message' }] }
*   message: { message: delegateTypedDataHash }
*
* The EOA owner must sign this wrapped typed data so that checkSignatures
* can recover the signer correctly.
*/
export const signProposerTypedDataForSafe = async (chain, proposerAddress, parentSafeAddress, safeAddress, action, signer) => {
	// Step 1: Compute the delegate typed data hash
	const delegateTypedData = getDelegateTypedData(chain, proposerAddress, safeAddress, action);
	const delegateHash = hashDelegateTypedData(delegateTypedData);
	// Step 2: Build the SafeMessage typed data that the CompatibilityFallbackHandler uses
	const safeMessageTypedData = {
		domain: {
			verifyingContract: parentSafeAddress,
			chainId: Number(chain.chainId)
		},
		types: { SafeMessage: [{
			type: "bytes",
			name: "message"
		}] },
		message: { message: delegateHash },
		primaryType: "SafeMessage"
	};
	// Step 3: Sign the SafeMessage typed data with the EOA
	return signTypedData(signer, safeMessageTypedData);
};
/**
* Encodes an EOA signature in EIP-1271 contract signature format for a parent Safe.
*
* Uses Safe Protocol Kit's buildContractSignature to create the proper format:
* - bytes 0-31:  r = parentSafeAddress (left-padded to 32 bytes)
* - bytes 32-63: s = offset to dynamic signature data
* - byte 64:     v = 0x00 (contract signature type)
* - bytes 65+:   length-prefixed owner signature(s)
*/
export const encodeEIP1271Signature = async (parentSafeAddress, ownerSignature) => {
	// Create a SafeSignature object from the raw owner signature
	const ownerSig = new EthSafeSignature(parentSafeAddress, ownerSignature, false);
	// Build the contract signature wrapper for EIP-1271 validation
	const contractSig = await buildContractSignature([ownerSig], parentSafeAddress);
	// Encode to the final signature bytes string
	return "0x" + buildSignatureBytes([contractSig]).slice(2);
};
/**
* Address validator that rejects deployed smart contracts (EIP-7702 delegated EOAs are allowed).
* Fails open: returns undefined when the check cannot be performed, e.g. no RPC provider.
*/
export const addressIsNotSmartContract = (chainId, message, provider) => async (address) => {
	try {
		return await isSmartContractWallet(chainId, address, provider) ? message : undefined;
	} catch {
		return undefined;
	}
};
