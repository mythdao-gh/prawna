import { generatePreValidatedSignature } from "../../../../stubs/@safe-global__protocol-kit.js";
import { EthSafeTransaction, encodeMultiSendData } from "../../../../stubs/@safe-global__protocol-kit.js";
import { getReadOnlyCurrentGnosisSafeContract, getReadOnlyMultiSendCallOnlyContract } from "../../../../services/contracts/safeContracts.js";
import { getWeb3ReadOnly } from "../../../../hooks/wallets/web3ReadOnly.js";
import { _getStateOverride, getStateOverwrites, isSingleTransactionSimulation } from "../../../../@safe-global/utils/components/tx/security/tenderly/utils.js";
export const _getSingleTransactionPayload = async (params, scope) => {
	// If a transaction is executable we simulate with the proposed/selected gasLimit and the actual signatures
	let transaction = params.transactions;
	const hasOwnerSignature = transaction.signatures.has(params.executionOwner);
	// If the owner's sig is missing and the tx threshold is not reached we add the owner's preValidated signature
	const needsOwnerSignature = !hasOwnerSignature && transaction.signatures.size < params.safe.threshold;
	if (needsOwnerSignature) {
		const simulatedTransaction = new EthSafeTransaction(transaction.data);
		transaction.signatures.forEach((signature) => {
			simulatedTransaction.addSignature(signature);
		});
		simulatedTransaction.addSignature(generatePreValidatedSignature(params.executionOwner));
		transaction = simulatedTransaction;
	}
	const readOnlySafeContract = await getReadOnlyCurrentGnosisSafeContract(params.safe, scope);
	const input = readOnlySafeContract.encode("execTransaction", [
		transaction.data.to,
		transaction.data.value,
		transaction.data.data,
		transaction.data.operation,
		transaction.data.safeTxGas,
		transaction.data.baseGas,
		transaction.data.gasPrice,
		transaction.data.gasToken,
		transaction.data.refundReceiver,
		transaction.encodedSignatures()
	]);
	return {
		to: readOnlySafeContract.getAddress(),
		input
	};
};
export const _getMultiSendCallOnlyPayload = async (params, scope) => {
	const data = encodeMultiSendData(params.transactions);
	const readOnlyMultiSendContract = await getReadOnlyMultiSendCallOnlyContract(params.safe.version, params.safe.chainId, params.safe.implementation?.value, scope);
	return {
		to: readOnlyMultiSendContract.getAddress(),
		input: readOnlyMultiSendContract.encode("multiSend", [data])
	};
};
const getLatestBlockGasLimit = async (scope) => {
	// Falling back to the app-wide provider here would read the URL chain's block, not the scoped Safe's.
	if (scope && !scope.web3ReadOnly) {
		throw Error("The provider for the selected Safe account is not initialized yet.");
	}
	const web3ReadOnly = scope?.web3ReadOnly ?? getWeb3ReadOnly();
	const latestBlock = await web3ReadOnly?.getBlock("latest");
	if (!latestBlock) {
		throw Error("Could not determine block gas limit");
	}
	return Number(latestBlock.gasLimit);
};
export const getSimulationPayload = async (params, scope) => {
	const gasLimit = params.gasLimit ?? await getLatestBlockGasLimit(scope);
	const payload = isSingleTransactionSimulation(params) ? await _getSingleTransactionPayload(params, scope) : await _getMultiSendCallOnlyPayload(params, scope);
	const stateOverwrites = getStateOverwrites(params);
	const stateOverwritesLength = Object.keys(stateOverwrites).length;
	return {
		...payload,
		network_id: params.safe.chainId,
		from: params.executionOwner,
		gas: gasLimit,
		// With gas price 0 account don't need token for gas
		gas_price: "0",
		state_objects: stateOverwritesLength > 0 ? _getStateOverride(params.safe.address.value, undefined, undefined, stateOverwrites) : undefined,
		save: true,
		save_if_fails: true
	};
};
