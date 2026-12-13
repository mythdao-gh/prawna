import { ConflictType, DetailedExecutionInfoType, TransactionInfoType, TransactionListItemType, TransactionStatus, TransactionTokenType, TransferDirection } from "../../@safe-global/store/gateway/types.js";
const mockAddressEx = { value: "string" };
const mockTransferInfo = {
	type: TransactionTokenType.ERC20,
	tokenAddress: "string",
	value: "string",
	trusted: true,
	imitation: false
};
const mockTxInfo = {
	type: TransactionInfoType.TRANSFER,
	sender: mockAddressEx,
	recipient: mockAddressEx,
	direction: TransferDirection.OUTGOING,
	transferInfo: mockTransferInfo
};
export const defaultTx = {
	id: "",
	timestamp: 0,
	txInfo: mockTxInfo,
	txStatus: TransactionStatus.AWAITING_CONFIRMATIONS,
	executionInfo: {
		type: DetailedExecutionInfoType.MULTISIG,
		nonce: 1,
		confirmationsRequired: 2,
		confirmationsSubmitted: 2
	},
	txHash: null
};
export const getMockTx = ({ nonce }) => {
	return {
		transaction: {
			...defaultTx,
			executionInfo: {
				...defaultTx.executionInfo,
				nonce: nonce ?? defaultTx.executionInfo.nonce
			}
		},
		type: TransactionListItemType.TRANSACTION,
		conflictType: ConflictType.NONE
	};
};
