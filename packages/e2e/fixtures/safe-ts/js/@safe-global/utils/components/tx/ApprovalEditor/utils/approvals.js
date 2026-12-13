import { ERC20__factory } from "../../../../../../stubs/@safe-global__utils__types.js";
import { UNLIMITED_APPROVAL_AMOUNT, UNLIMITED_PERMIT2_AMOUNT } from "../../../../utils/tokens.js";
import { safeFormatUnits } from "../../../../utils/formatters.js";
import { id, parseUnits } from "../../../../../../stubs/ethers.js";
export const APPROVAL_SIGNATURE_HASH = id("approve(address,uint256)").slice(0, 10);
export const INCREASE_ALLOWANCE_SIGNATURE_HASH = id("increaseAllowance(address,uint256)").slice(0, 10);
export const MULTISEND_SIGNATURE_HASH = id("multiSend(bytes)").slice(0, 10);
export const ERC20_INTERFACE = ERC20__factory.createInterface();
export let PSEUDO_APPROVAL_VALUES = /* @__PURE__ */ function(PSEUDO_APPROVAL_VALUES) {
	PSEUDO_APPROVAL_VALUES["UNLIMITED"] = "Unlimited amount";
	return PSEUDO_APPROVAL_VALUES;
}({});
const DEFAULT_DECIMALS = 18;
export const isUnlimitedApproval = (amount) => amount === UNLIMITED_APPROVAL_AMOUNT || amount === UNLIMITED_PERMIT2_AMOUNT;
export const formatApprovalAmount = (amount, decimals) => isUnlimitedApproval(amount) ? PSEUDO_APPROVAL_VALUES.UNLIMITED : safeFormatUnits(amount, decimals ?? DEFAULT_DECIMALS);
export const parseApprovalAmount = (amount, decimals) => {
	if (amount === PSEUDO_APPROVAL_VALUES.UNLIMITED) {
		return UNLIMITED_APPROVAL_AMOUNT;
	}
	// Fail loudly instead of encoding an amount at the wrong scale
	if (decimals == null) {
		throw new Error("Cannot parse an approval amount without token decimals");
	}
	return parseUnits(amount, decimals);
};
export const updateApprovalTxs = (approvalFormValues, approvalInfos, txs) => {
	const updatedTxs = txs.map((tx, txIndex) => {
		const approvalIndex = approvalInfos?.findIndex((approval) => approval.transactionIndex === txIndex);
		if (approvalIndex === undefined) {
			return tx;
		}
		if (tx.data.startsWith(APPROVAL_SIGNATURE_HASH) || tx.data.startsWith(INCREASE_ALLOWANCE_SIGNATURE_HASH)) {
			const newApproval = approvalFormValues[approvalIndex];
			const approvalInfo = approvalInfos?.[approvalIndex];
			if (!approvalInfo || !approvalInfo.tokenInfo || newApproval === undefined) {
				// Without decimals and spender we cannot create a new tx
				return tx;
			}
			const decimals = approvalInfo.tokenInfo.decimals;
			const newAmountWei = parseApprovalAmount(newApproval, decimals);
			if (tx.data.startsWith(APPROVAL_SIGNATURE_HASH)) {
				return {
					to: approvalInfo.tokenAddress,
					value: "0",
					data: ERC20_INTERFACE.encodeFunctionData("approve", [approvalInfo.spender, newAmountWei])
				};
			} else {
				return {
					to: approvalInfo.tokenAddress,
					value: "0",
					data: ERC20_INTERFACE.encodeFunctionData("increaseAllowance", [approvalInfo.spender, newAmountWei])
				};
			}
		}
		return tx;
	});
	return updatedTxs;
};
