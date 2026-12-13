import { solidityPacked, concat } from "../../../stubs/ethers.js";
import { ZERO_ADDRESS } from "../utils/constants.js";
import { OperationType } from "../../../stubs/@safe-global__types-kit.js";
import { ERC20__factory, ERC721__factory, Multi_send__factory } from "../../../stubs/@safe-global__utils__types.js";
import { EthSafeTransaction } from "../../../stubs/@safe-global__protocol-kit.js";
import { TransactionStatus } from "../../../stubs/@safe-global__safe-apps-sdk.js";
export const getMockErc20TransferCalldata = (to) => {
	const erc20Interface = ERC20__factory.createInterface();
	return erc20Interface.encodeFunctionData("transfer", [to, 0]);
};
export const getMockErc721TransferFromCalldata = (to) => {
	const erc721Interface = ERC721__factory.createInterface();
	return erc721Interface.encodeFunctionData("transferFrom", [
		ZERO_ADDRESS,
		to,
		0
	]);
};
export const getMockErc721SafeTransferFromCalldata = (to) => {
	const erc721Interface = ERC721__factory.createInterface();
	return erc721Interface.encodeFunctionData("safeTransferFrom(address,address,uint256)", [
		ZERO_ADDRESS,
		to,
		0
	]);
};
export const getMockErc721SafeTransferFromWithBytesCalldata = (to) => {
	const erc721Interface = ERC721__factory.createInterface();
	return erc721Interface.encodeFunctionData("safeTransferFrom(address,address,uint256,bytes)", [
		ZERO_ADDRESS,
		to,
		0,
		"0x"
	]);
};
export const getMockMultiSendCalldata = (recipients) => {
	// MultiSendCallOnly
	const OPERATION = 0;
	const data = "0x";
	const internalTransactions = recipients.map((recipient) => {
		return solidityPacked([
			"uint8",
			"address",
			"uint256",
			"uint256",
			"bytes"
		], [
			OPERATION,
			recipient,
			0,
			data.length,
			data
		]);
	});
	const multiSendInterface = Multi_send__factory.createInterface();
	return multiSendInterface.encodeFunctionData("multiSend", [concat(internalTransactions)]);
};
export const createMockTransactionDetails = ({ txInfo, txData, detailedExecutionInfo }) => ({
	safeAddress: "sep:0xE20CcFf2c38Ef3b64109361D7b7691ff2c7D5f67",
	txId: "multisig_0xBd69b0a9DC90eB6F9bAc3E4a5875f437348b6415_0xcb83bc36cf4a2998e7fe222e36c458c59c3778f65b4e5bb361c29a73c2de62cc",
	txStatus: TransactionStatus.AWAITING_CONFIRMATIONS,
	txInfo,
	txData,
	detailedExecutionInfo
});
// TODO: Replace with safeTxBuilder
export const createMockSafeTransaction = ({ to, data, operation = OperationType.Call, value }) => {
	return new EthSafeTransaction({
		to,
		data,
		operation,
		value: value || "0",
		baseGas: "0",
		gasPrice: "0",
		gasToken: ZERO_ADDRESS,
		nonce: 0,
		refundReceiver: ZERO_ADDRESS,
		safeTxGas: "0"
	});
};
