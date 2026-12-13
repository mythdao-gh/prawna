import useAsync from "../../../@safe-global/utils/hooks/useAsync.js";
import useChainId from "../../../hooks/useChainId.js";
import useOnboard from "../../../hooks/wallets/useOnboard.js";
import useWallet from "../../../hooks/wallets/useWallet.js";
import { getSafeSDKWithSigner } from "../../../services/tx/tx-sender/sdk.js";
import { estimateSafeDeploymentGas, estimateTxBaseGas, getCompatibilityFallbackHandlerContract } from "../../../stubs/@safe-global__protocol-kit.js";
import { OperationType } from "../../../stubs/@safe-global__types-kit.js";
import { getSimulateTxAccessorDeployment } from "../../../stubs/@safe-global__safe-deployments.js";
import { Interface } from "../../../stubs/ethers.js";
import { ZERO_ADDRESS } from "../../../@safe-global/utils/utils/constants.js";
const SIMULATE_TX_ACCESSOR_ABI = ["function simulate(address to, uint256 value, bytes data, uint8 operation) returns (uint256 estimate, bool success, bytes returnData)"];
const useDeployGasLimit = (safeTx) => {
	const onboard = useOnboard();
	const wallet = useWallet();
	const chainId = useChainId();
	const [gasLimit, gasLimitError, gasLimitLoading] = useAsync(async () => {
		if (!wallet || !onboard) return;
		const sdk = await getSafeSDKWithSigner(wallet.provider);
		const [baseGas, batchTxGas, safeDeploymentGas] = await Promise.all([
			safeTx ? estimateTxBaseGas(sdk, safeTx) : "0",
			safeTx ? estimateBatchDeploymentTransaction(safeTx, sdk, chainId) : "0",
			estimateSafeDeploymentGas(sdk)
		]);
		const totalGas = safeTx ? BigInt(baseGas) + BigInt(batchTxGas) : BigInt(safeDeploymentGas);
		const safeTxGas = totalGas - BigInt(safeDeploymentGas);
		return {
			safeTxGas,
			safeDeploymentGas,
			totalGas
		};
	}, [
		onboard,
		wallet,
		chainId,
		safeTx
	]);
	return {
		gasLimit,
		gasLimitError,
		gasLimitLoading
	};
};
/**
* Estimates batch transaction containing the safe deployment and the first transaction.
*
* This estimation is done by calling `eth_estimateGas` with a MultiSendCallOnly batch transaction that
*   1. Calls the SafeProxyFactory to deploy the SafeProxy
*   2. Call the `simulate` function on the now deployed SafeProxy with the first transaction data.
* Then we substract a flat gas amount for the overhead of simulating the transaction.
*
* Note: To have a more accurate estimation the base gas of a Safe Transaction has to be added to the result
* @param safeTransaction - first SafeTransaction that should be batched with the deployment
* @param sdk - predicted Safe instance
* @param chainId - chainId of the Safe
* @returns the gas estimation for the batch (as `bigint`)
*/
export const estimateBatchDeploymentTransaction = async (safeTransaction, sdk, chainId) => {
	const customContracts = sdk.getContractManager().contractNetworks?.[chainId];
	const safeVersion = sdk.getContractVersion();
	const safeProvider = sdk.getSafeProvider();
	const fallbackHandlerContract = await getCompatibilityFallbackHandlerContract({
		safeProvider,
		safeVersion,
		customContracts
	});
	const simulateTxAccessorDeployment = getSimulateTxAccessorDeployment({ version: safeVersion });
	const simulateTxAccessorAddress = customContracts?.simulateTxAccessorAddress ?? simulateTxAccessorDeployment?.defaultAddress;
	if (!simulateTxAccessorAddress) throw new Error("SimulateTxAccessor deployment not found");
	const simulateTxAccessorIface = new Interface(SIMULATE_TX_ACCESSOR_ABI);
	// 1. Get Deploy tx
	const safeDeploymentTransaction = await sdk.createSafeDeploymentTransaction();
	const safeDeploymentBatchTransaction = {
		to: safeDeploymentTransaction.to,
		value: safeDeploymentTransaction.value,
		data: safeDeploymentTransaction.data,
		operation: OperationType.Call
	};
	// 2. Add a simulate call to the predicted SafeProxy as second transaction
	const transactionDataToEstimate = simulateTxAccessorIface.encodeFunctionData("simulate", [
		safeTransaction.data.to,
		BigInt(safeTransaction.data.value),
		safeTransaction.data.data,
		safeTransaction.data.operation
	]);
	const safeFunctionToEstimate = fallbackHandlerContract.encode("simulate", [simulateTxAccessorAddress, transactionDataToEstimate]);
	const simulateBatchTransaction = {
		to: await sdk.getAddress(),
		value: "0",
		data: safeFunctionToEstimate,
		operation: OperationType.Call
	};
	const safeDeploymentBatch = await sdk.createTransactionBatch([safeDeploymentBatchTransaction, simulateBatchTransaction]);
	const signerAddress = await safeProvider.getSignerAddress();
	// estimate the entire batch
	const safeTxGas = await safeProvider.estimateGas({
		...safeDeploymentBatch,
		from: signerAddress || ZERO_ADDRESS
	});
	// Substract ~20k gas for the simulation overhead
	return BigInt(safeTxGas) - 20000n;
};
export default useDeployGasLimit;
