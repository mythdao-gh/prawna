import { getModuleInstance, KnownContracts } from "../../../../stubs/@gnosis.pm__zodiac.js";
import { didReprice, didRevert } from "../../../../utils/ethers-utils.js";
import { recoveryDispatch, RecoveryEvent, RecoveryTxType } from "../../services/recoveryEvents.js";
import { asError } from "../../../../@safe-global/utils/services/exceptions/utils.js";
import { getUncheckedSigner } from "../../../../services/tx/tx-sender/sdk.js";
import { isSmartContractWallet } from "../../../../utils/wallets.js";
async function getDelayModifierContract({ provider, chainId, delayModifierAddress, signerAddress }) {
	const isSmartContract = await isSmartContractWallet(chainId, signerAddress);
	const signer = await getUncheckedSigner(provider);
	const delayModifier = getModuleInstance(KnownContracts.DELAY, delayModifierAddress, signer).connect(signer);
	return {
		isUnchecked: isSmartContract,
		delayModifier
	};
}
function waitForRecoveryTx({ tx, ...payload }) {
	const event = {
		...payload,
		txHash: tx.hash
	};
	recoveryDispatch(RecoveryEvent.PROCESSING, event);
	tx.wait().then((receipt) => {
		if (didRevert(receipt)) {
			recoveryDispatch(RecoveryEvent.REVERTED, {
				...event,
				error: new Error("Transaction reverted by EVM")
			});
		} else {
			recoveryDispatch(RecoveryEvent.PROCESSED, event);
		}
	}).catch((error) => {
		if (didReprice(error)) {
			recoveryDispatch(RecoveryEvent.PROCESSED, event);
		} else {
			recoveryDispatch(RecoveryEvent.FAILED, {
				...event,
				error: asError(error)
			});
		}
	});
}
export async function dispatchRecoveryProposal({ provider, safe, safeTx, delayModifierAddress, signerAddress, overrides }) {
	const { delayModifier, isUnchecked } = await getDelayModifierContract({
		provider,
		chainId: safe.chainId,
		delayModifierAddress,
		signerAddress
	});
	const txType = RecoveryTxType.PROPOSAL;
	let recoveryTxHash;
	try {
		// Get recovery tx hash as a form of ID for FAILED event in event bus
		recoveryTxHash = await delayModifier.getTransactionHash(safeTx.data.to, safeTx.data.value, safeTx.data.data, safeTx.data.operation);
		const tx = await delayModifier.execTransactionFromModule(safeTx.data.to, safeTx.data.value, safeTx.data.data, safeTx.data.operation, overrides);
		if (isUnchecked) {
			recoveryDispatch(RecoveryEvent.PROCESSING_BY_SMART_CONTRACT_WALLET, {
				moduleAddress: delayModifierAddress,
				recoveryTxHash,
				txType,
				txHash: tx.hash
			});
		} else {
			waitForRecoveryTx({
				moduleAddress: delayModifierAddress,
				recoveryTxHash,
				txType,
				tx
			});
		}
	} catch (error) {
		recoveryDispatch(RecoveryEvent.FAILED, {
			moduleAddress: delayModifierAddress,
			recoveryTxHash,
			txType,
			error: asError(error)
		});
		throw error;
	}
}
export async function dispatchRecoveryExecution({ provider, chainId, args, delayModifierAddress, signerAddress, overrides }) {
	const { delayModifier, isUnchecked } = await getDelayModifierContract({
		provider,
		chainId,
		delayModifierAddress,
		signerAddress
	});
	const txType = RecoveryTxType.EXECUTION;
	try {
		const tx = await delayModifier.executeNextTx(args.to, args.value, args.data, args.operation, overrides);
		if (isUnchecked) {
			recoveryDispatch(RecoveryEvent.PROCESSING_BY_SMART_CONTRACT_WALLET, {
				moduleAddress: delayModifierAddress,
				recoveryTxHash: args.txHash,
				txType,
				txHash: tx.hash
			});
		} else {
			waitForRecoveryTx({
				moduleAddress: delayModifierAddress,
				recoveryTxHash: args.txHash,
				txType,
				tx
			});
		}
	} catch (error) {
		recoveryDispatch(RecoveryEvent.FAILED, {
			moduleAddress: delayModifierAddress,
			recoveryTxHash: args.txHash,
			txType,
			error: asError(error)
		});
		throw error;
	}
}
export async function dispatchRecoverySkipExpired({ provider, chainId, delayModifierAddress, recoveryTxHash, signerAddress }) {
	const { delayModifier, isUnchecked } = await getDelayModifierContract({
		provider,
		chainId,
		delayModifierAddress,
		signerAddress
	});
	const txType = RecoveryTxType.SKIP_EXPIRED;
	try {
		const tx = await delayModifier.skipExpired();
		if (isUnchecked) {
			recoveryDispatch(RecoveryEvent.PROCESSING_BY_SMART_CONTRACT_WALLET, {
				moduleAddress: delayModifierAddress,
				recoveryTxHash,
				txType,
				txHash: tx.hash
			});
		} else {
			waitForRecoveryTx({
				moduleAddress: delayModifierAddress,
				recoveryTxHash,
				txType,
				tx
			});
		}
	} catch (error) {
		recoveryDispatch(RecoveryEvent.FAILED, {
			moduleAddress: delayModifierAddress,
			recoveryTxHash,
			txType,
			error: asError(error)
		});
		throw error;
	}
}
