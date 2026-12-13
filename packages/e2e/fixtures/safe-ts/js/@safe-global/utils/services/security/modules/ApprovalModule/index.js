import { ERC20__factory } from "../../../../../../stubs/@safe-global__utils__types.js";
import { normalizeTypedData } from "../../../../utils/web3.js";
import { SecuritySeverity } from "../types.js";
import { decodeMultiSendData } from "../../../../../../stubs/@safe-global__protocol-kit.js";
import { APPROVAL_SIGNATURE_HASH, INCREASE_ALLOWANCE_SIGNATURE_HASH, MULTISEND_SIGNATURE_HASH } from "../../../../components/tx/ApprovalEditor/utils/approvals.js";
const ERC20_INTERFACE = ERC20__factory.createInterface();
export class ApprovalModule {
	static scanInnerTransaction(txPartial, txIndex) {
		if (txPartial.data.startsWith(APPROVAL_SIGNATURE_HASH)) {
			const [spender, amount] = ERC20_INTERFACE.decodeFunctionData("approve", txPartial.data);
			return [{
				amount,
				spender,
				tokenAddress: txPartial.to,
				method: "approve",
				transactionIndex: txIndex
			}];
		}
		if (txPartial.data.startsWith(INCREASE_ALLOWANCE_SIGNATURE_HASH)) {
			const [spender, amount] = ERC20_INTERFACE.decodeFunctionData("increaseAllowance", txPartial.data);
			return [{
				amount,
				spender,
				tokenAddress: txPartial.to,
				method: "increaseAllowance",
				transactionIndex: txIndex
			}];
		}
		return [];
	}
	static getPermitDetails(details) {
		return {
			amount: BigInt(details.amount),
			tokenAddress: details.token
		};
	}
	scanMessage(request) {
		const safeMessage = request.safeMessage;
		const approvalInfos = [];
		const normalizedMessage = normalizeTypedData(safeMessage);
		if (normalizedMessage.domain.name === "Permit2") {
			if (normalizedMessage.types["PermitSingle"] !== undefined) {
				const spender = normalizedMessage.message["spender"];
				const details = normalizedMessage.message["details"];
				const permitInfo = ApprovalModule.getPermitDetails(details);
				approvalInfos.push({
					...permitInfo,
					method: "Permit2",
					spender,
					transactionIndex: 0
				});
			} else if (normalizedMessage.types["PermitBatch"] !== undefined) {
				const spender = normalizedMessage.message["spender"];
				const details = normalizedMessage.message["details"];
				details.forEach((details, idx) => {
					const permitInfo = ApprovalModule.getPermitDetails(details);
					approvalInfos.push({
						...permitInfo,
						method: "Permit2",
						spender,
						transactionIndex: idx
					});
				});
			}
		} else if (normalizedMessage.primaryType === "Permit" && normalizedMessage.types["Permit"] !== undefined) {
			const spender = normalizedMessage.message["spender"];
			const amount = BigInt(normalizedMessage.message["value"]);
			const tokenAddress = normalizedMessage.domain.verifyingContract;
			if (tokenAddress) {
				approvalInfos.push({
					method: "Permit",
					spender,
					transactionIndex: 0,
					amount,
					tokenAddress
				});
			}
		}
		if (approvalInfos.length > 0) {
			return {
				severity: SecuritySeverity.NONE,
				payload: approvalInfos
			};
		}
		return { severity: SecuritySeverity.NONE };
	}
	scanTransaction(request) {
		const safeTransaction = request.safeTransaction;
		const approvalInfos = [];
		const safeTxData = safeTransaction.data.data;
		if (safeTxData.startsWith(MULTISEND_SIGNATURE_HASH)) {
			const innerTxs = decodeMultiSendData(safeTxData);
			approvalInfos.push(...innerTxs.flatMap((tx, index) => ApprovalModule.scanInnerTransaction(tx, index)));
		} else {
			approvalInfos.push(...ApprovalModule.scanInnerTransaction({
				to: safeTransaction.data.to,
				data: safeTxData
			}, 0));
		}
		if (approvalInfos.length > 0) {
			return {
				severity: SecuritySeverity.NONE,
				payload: approvalInfos
			};
		}
		return { severity: SecuritySeverity.NONE };
	}
}
