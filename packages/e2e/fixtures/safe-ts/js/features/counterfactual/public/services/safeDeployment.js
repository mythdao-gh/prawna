import { ImplementationVersionState } from "../../../../@safe-global/store/gateway/types.js";
import { POLLING_INTERVAL } from "../../../../config/constants.js";
import { safeCreationDispatch, SafeCreationEvent } from "./safeCreationEvents.js";
import { extractCounterfactualSafeSetup } from "../utils/typeGuards.js";
import { addUndeployedSafe } from "../store/undeployedSafesSlice.js";
import { PendingSafeStatus } from "../types.js";
import { CF_TX_GROUP_KEY } from "../constants.js";
import { asError } from "../../../../@safe-global/utils/services/exceptions/utils.js";
import { getSafeSDKWithSigner, getUncheckedSigner, tryOffChainTxSigning } from "../../../../services/tx/tx-sender/sdk.js";
import { getRelayTxStatus, RelayStatus } from "../../../../@safe-global/utils/services/RelayTxWatcher.js";
import { getBaseUrl } from "../../../../@safe-global/store/gateway/cgwClient.js";
import { defaultSafeInfo } from "../../../../@safe-global/store/slices/SafeInfo/utils.js";
import { didRevert } from "../../../../utils/ethers-utils.js";
import { assertProvider, assertTx, assertWallet } from "../../../../utils/helpers.js";
import { encodeSafeCreationTx } from "../../../../components/new-safe/create/logic/index.js";
import { getLatestSafeVersion } from "../../../../@safe-global/utils/utils/chains.js";
import { delay } from "../../../../@safe-global/utils/utils/helpers.js";
export const getUndeployedSafeInfo = (undeployedSafe, address, chain) => {
	const safeSetup = extractCounterfactualSafeSetup(undeployedSafe, chain.chainId);
	if (!safeSetup) {
		throw Error("Could not determine Safe Setup.");
	}
	const latestSafeVersion = getLatestSafeVersion(chain);
	return {
		...defaultSafeInfo,
		address: { value: address },
		chainId: chain.chainId,
		owners: safeSetup.owners.map((owner) => ({ value: owner })),
		nonce: 0,
		threshold: safeSetup.threshold,
		implementationVersionState: ImplementationVersionState.UP_TO_DATE,
		fallbackHandler: { value: safeSetup.fallbackHandler },
		version: safeSetup?.safeVersion || latestSafeVersion,
		deployed: false
	};
};
export const dispatchTxExecutionAndDeploySafe = async (safeTx, txOptions, provider, safeAddress) => {
	const sdk = await getSafeSDKWithSigner(provider);
	const eventParams = { groupKey: CF_TX_GROUP_KEY };
	let result;
	try {
		const signedTx = await tryOffChainTxSigning(safeTx, sdk);
		const signer = await getUncheckedSigner(provider);
		const deploymentTx = await sdk.wrapSafeTransactionIntoDeploymentBatch(signedTx, txOptions);
		// We need to estimate the actual gasLimit after the user has signed since it is more accurate than what useDeployGasLimit returns
		const gas = await signer.estimateGas({
			data: deploymentTx.data,
			value: deploymentTx.value,
			to: deploymentTx.to
		});
		result = await signer.sendTransaction({
			...deploymentTx,
			gasLimit: gas
		});
	} catch (error) {
		safeCreationDispatch(SafeCreationEvent.FAILED, {
			...eventParams,
			error: asError(error),
			safeAddress
		});
		throw error;
	}
	safeCreationDispatch(SafeCreationEvent.PROCESSING, {
		...eventParams,
		txHash: result.hash,
		safeAddress
	});
	return result.hash;
};
export const deploySafeAndExecuteTx = async (txOptions, wallet, safeAddress, safeTx, provider) => {
	assertTx(safeTx);
	assertWallet(wallet);
	assertProvider(provider);
	return dispatchTxExecutionAndDeploySafe(safeTx, txOptions, provider, safeAddress);
};
// Re-export lightweight balance getter (extracted to separate file to reduce bundle size)
export const replayCounterfactualSafeDeployment = (chainId, safeAddress, replayedSafeProps, name, dispatch, payMethod) => {
	const undeployedSafe = {
		chainId,
		address: safeAddress,
		type: payMethod,
		safeProps: replayedSafeProps
	};
	const setup = extractCounterfactualSafeSetup({
		props: replayedSafeProps,
		status: {
			status: PendingSafeStatus.AWAITING_EXECUTION,
			type: payMethod
		}
	}, chainId);
	if (!setup) {
		throw Error("Safe Setup could not be decoded");
	}
	dispatch(addUndeployedSafe(undeployedSafe));
};
/**
* Calling getTransaction too fast sometimes fails because the txHash hasn't been
* picked up by any node yet so we should retry a few times with short delays to
* make sure the transaction really does/does not exist
* @param provider
* @param txHash
* @param maxAttempts
*/
async function retryGetTransaction(provider, txHash, maxAttempts = 8) {
	for (let attempt = 0; attempt < maxAttempts; attempt++) {
		const txResponse = await provider.getTransaction(txHash);
		if (txResponse !== null) {
			return txResponse;
		}
		if (attempt < maxAttempts - 1) {
			const exponentialDelay = 2 ** attempt * 1e3;
			await delay(exponentialDelay);
		}
	}
	throw new Error("Transaction not found");
}
export const checkSafeActivation = async (provider, txHash, safeAddress, type, chainId, startBlock) => {
	try {
		const txResponse = await retryGetTransaction(provider, txHash);
		const replaceableTx = startBlock ? txResponse.replaceableTransaction(startBlock) : txResponse;
		const receipt = await replaceableTx?.wait(1);
		/** The receipt should always be non-null as we require 1 confirmation */
		if (receipt === null) {
			throw new Error("Transaction should have a receipt, but got null instead.");
		}
		if (didRevert(receipt)) {
			safeCreationDispatch(SafeCreationEvent.REVERTED, {
				groupKey: CF_TX_GROUP_KEY,
				error: new Error("Transaction reverted"),
				safeAddress
			});
		}
		safeCreationDispatch(SafeCreationEvent.SUCCESS, {
			groupKey: CF_TX_GROUP_KEY,
			safeAddress,
			type,
			chainId
		});
	} catch (err) {
		const _err = err;
		if (_err.reason === "replaced" || _err.reason === "repriced") {
			safeCreationDispatch(SafeCreationEvent.SUCCESS, {
				groupKey: CF_TX_GROUP_KEY,
				safeAddress,
				type,
				chainId
			});
			return;
		}
		if (didRevert(_err.receipt)) {
			safeCreationDispatch(SafeCreationEvent.REVERTED, {
				groupKey: CF_TX_GROUP_KEY,
				error: new Error("Transaction reverted"),
				safeAddress
			});
			return;
		}
		safeCreationDispatch(SafeCreationEvent.FAILED, {
			groupKey: CF_TX_GROUP_KEY,
			error: _err,
			safeAddress
		});
	}
};
export const checkSafeActionViaRelay = (taskId, safeAddress, type, chainId) => {
	const TIMEOUT_TIME = 2 * 60 * 1e3;
	const baseUrl = getBaseUrl();
	if (!baseUrl) {
		safeCreationDispatch(SafeCreationEvent.FAILED, {
			groupKey: CF_TX_GROUP_KEY,
			error: new Error("CGW base URL not configured"),
			safeAddress
		});
		return;
	}
	let intervalId;
	let failAfterTimeoutId;
	intervalId = setInterval(async () => {
		const relayStatus = await getRelayTxStatus(baseUrl, chainId, taskId);
		// Request failed or not found yet
		if (!relayStatus) return;
		switch (relayStatus.status) {
			case RelayStatus.Included:
				safeCreationDispatch(SafeCreationEvent.SUCCESS, {
					groupKey: CF_TX_GROUP_KEY,
					safeAddress,
					type,
					chainId
				});
				break;
			case RelayStatus.Reverted:
			case RelayStatus.Rejected:
				safeCreationDispatch(SafeCreationEvent.FAILED, {
					groupKey: CF_TX_GROUP_KEY,
					error: new Error("Transaction failed"),
					safeAddress
				});
				break;
			default:
 // Pending or Submitted — keep polling
			return;
		}
		clearTimeout(failAfterTimeoutId);
		clearInterval(intervalId);
	}, POLLING_INTERVAL);
	failAfterTimeoutId = setTimeout(() => {
		safeCreationDispatch(SafeCreationEvent.FAILED, {
			groupKey: CF_TX_GROUP_KEY,
			error: new Error("Transaction failed"),
			safeAddress
		});
		clearInterval(intervalId);
	}, TIMEOUT_TIME);
};
// Re-export lightweight utilities for backwards compatibility within the feature
export const activateReplayedSafe = async (chain, props, provider, options) => {
	const data = encodeSafeCreationTx(props, chain);
	return (await provider.getSigner()).sendTransaction({
		...options,
		to: props.factoryAddress,
		data,
		value: "0"
	});
};
