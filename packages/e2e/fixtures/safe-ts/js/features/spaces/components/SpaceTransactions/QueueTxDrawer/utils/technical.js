import { getDomainHash, getSafeTxMessageHash } from "../../../../../../@safe-global/utils/utils/safe-hashes.js";
import { isMultisigDetailedExecutionInfo } from "../../../../../../utils/transaction-guards.js";
const OPERATIONS = {
	0: "0 (call)",
	1: "1 (delegate call)"
};
const tryHash = (hash) => {
	try {
		return hash();
	} catch {
		return undefined;
	}
};
const EMPTY_CALL = {
	to: "",
	value: "0",
	data: "0x",
	operation: 0
};
const getCallFields = (txData) => {
	if (!txData) return EMPTY_CALL;
	return {
		to: txData.to.value ?? EMPTY_CALL.to,
		value: txData.value ?? EMPTY_CALL.value,
		data: txData.hexData ?? EMPTY_CALL.data,
		operation: txData.operation ?? EMPTY_CALL.operation
	};
};
const getSafeTxData = (call, execution) => execution && {
	...call,
	safeTxGas: execution.safeTxGas,
	baseGas: execution.baseGas,
	gasPrice: execution.gasPrice,
	gasToken: execution.gasToken,
	refundReceiver: execution.refundReceiver.value,
	nonce: execution.nonce
};
const getDataFields = (call, execution) => {
	const signatures = (execution?.confirmations ?? []).flatMap(({ signature }) => signature ? [signature] : []).map((signature, index) => ({
		label: `Signature ${index + 1}`,
		value: signature,
		mono: true
	}));
	return [
		{
			label: "To",
			value: call.to,
			mono: true
		},
		{
			label: "Value",
			value: call.value,
			mono: true
		},
		{
			label: "Data",
			value: call.data,
			mono: true,
			hex: true
		},
		{
			label: "Operation",
			value: OPERATIONS[call.operation] ?? String(call.operation)
		},
		...execution ? [
			{
				label: "SafeTxGas",
				value: execution.safeTxGas,
				mono: true
			},
			{
				label: "BaseGas",
				value: execution.baseGas,
				mono: true
			},
			{
				label: "GasPrice",
				value: execution.gasPrice,
				mono: true
			},
			{
				label: "GasToken",
				value: execution.gasToken,
				mono: true
			},
			{
				label: "RefundReceiver",
				value: execution.refundReceiver.value,
				mono: true
			},
			{
				label: "Nonce",
				value: String(execution.nonce),
				mono: true
			}
		] : [],
		...signatures
	];
};
// Mirrors useDomainHash and useMessageHash in components/transactions/TxDetails/Summary/SafeTxHashDataRow
const getHashes = (safe, execution, safeTxData) => {
	const version = safe.safeVersion;
	const domainHash = version ? tryHash(() => getDomainHash({
		chainId: safe.chainId,
		safeAddress: safe.safeAddress,
		safeVersion: version
	})) : undefined;
	const messageHash = version && safeTxData ? tryHash(() => getSafeTxMessageHash({
		safeVersion: version,
		safeTxData
	})) : undefined;
	return [
		...domainHash ? [{
			label: "Domain hash",
			value: domainHash,
			mono: true
		}] : [],
		...messageHash ? [{
			label: "Message hash",
			value: messageHash,
			mono: true
		}] : [],
		...execution ? [{
			label: "safeTxHash",
			value: execution.safeTxHash,
			mono: true
		}] : []
	];
};
const getJson = (call, execution, safeTxData) => JSON.stringify({
	...safeTxData,
	...call,
	signatures: execution?.confirmations.map(({ signer, signature }) => ({
		signer: signer.value,
		signature
	})),
	safeTxHash: execution?.safeTxHash
}, null, 2);
/** The Safe transaction's fields, hashes and raw JSON, as the receipt of a signing flow shows them */
export const getTechnical = (args) => {
	const { details } = args;
	if (!details) {
		return args.isError ? {
			state: "error",
			onRetry: args.onRetry
		} : { state: "loading" };
	}
	const execution = isMultisigDetailedExecutionInfo(details.detailedExecutionInfo) ? details.detailedExecutionInfo : undefined;
	const call = getCallFields(details.txData);
	const safeTxData = getSafeTxData(call, execution);
	return {
		state: "ready",
		method: details.txData?.dataDecoded?.method,
		data: getDataFields(call, execution),
		hashes: getHashes(args, execution, safeTxData),
		json: getJson(call, execution, safeTxData)
	};
};
