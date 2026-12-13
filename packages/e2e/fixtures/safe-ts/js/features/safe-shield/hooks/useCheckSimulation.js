import { useCurrentChain } from "../../../hooks/useChains.js";
import { useContext } from "../../../stubs/react.js";
import { TxInfoContext } from "../../../components/tx-flow/TxInfoProvider.js";
import { useNestedTransaction } from "../components/useNestedTransaction.js";
import { getSimulationOutcome, isSimulationError, isTxSimulationEnabled } from "../../../@safe-global/utils/components/tx/security/tenderly/utils.js";
export const useCheckSimulation = (safeTx) => {
	const chain = useCurrentChain();
	const { status: simulationStatus, nestedTx } = useContext(TxInfoContext);
	const { isNested } = useNestedTransaction(safeTx, chain);
	const showSimulation = isTxSimulationEnabled(chain) && safeTx;
	const hasSimulationError = showSimulation && isSimulationError(simulationStatus, nestedTx, isNested);
	const { isSimulationFinished, isSimulationSuccess } = getSimulationOutcome(simulationStatus, nestedTx, isNested);
	return {
		hasSimulationError,
		isSimulationSuccess: Boolean(showSimulation) && isSimulationFinished && isSimulationSuccess
	};
};
