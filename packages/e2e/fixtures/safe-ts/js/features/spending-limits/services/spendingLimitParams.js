import { getReadOnlyGnosisSafeContract } from "../../../services/contracts/safeContracts.js";
import { getSpendingLimitInterface } from "./spendingLimitContracts.js";
export const createEnableModuleTx = async (chain, safeAddress, safeVersion, spendingLimitAddress) => {
	const contract = await getReadOnlyGnosisSafeContract(chain, safeVersion);
	// @ts-ignore
	const data = contract.encode("enableModule", [spendingLimitAddress]);
	return {
		to: safeAddress,
		value: "0",
		data
	};
};
export const createAddDelegateTx = (delegate, spendingLimitAddress) => {
	const spendingLimitInterface = getSpendingLimitInterface();
	const data = spendingLimitInterface.encodeFunctionData("addDelegate", [delegate]);
	return {
		to: spendingLimitAddress,
		value: "0",
		data
	};
};
export const createResetAllowanceTx = (delegate, tokenAddress, spendingLimitAddress) => {
	const spendingLimitInterface = getSpendingLimitInterface();
	const data = spendingLimitInterface.encodeFunctionData("resetAllowance", [delegate, tokenAddress]);
	return {
		to: spendingLimitAddress,
		value: "0",
		data
	};
};
export const createSetAllowanceTx = (delegate, tokenAddress, amountInWei, resetTimeMin, resetBaseMin, spendingLimitAddress) => {
	const spendingLimitInterface = getSpendingLimitInterface();
	const data = spendingLimitInterface.encodeFunctionData("setAllowance", [
		delegate,
		tokenAddress,
		amountInWei,
		resetTimeMin,
		resetBaseMin
	]);
	return {
		to: spendingLimitAddress,
		value: "0",
		data
	};
};
export const createDeleteAllowanceTx = (delegate, tokenAddress, spendingLimitAddress) => {
	const spendingLimitInterface = getSpendingLimitInterface();
	const data = spendingLimitInterface.encodeFunctionData("deleteAllowance", [delegate, tokenAddress]);
	return {
		to: spendingLimitAddress,
		value: "0",
		data
	};
};
/** The edit clears each allowance explicitly first, so the module is not asked to sweep them again. */
export const createRemoveDelegateTx = (delegate, spendingLimitAddress) => {
	const spendingLimitInterface = getSpendingLimitInterface();
	const data = spendingLimitInterface.encodeFunctionData("removeDelegate", [delegate, false]);
	return {
		to: spendingLimitAddress,
		value: "0",
		data
	};
};
