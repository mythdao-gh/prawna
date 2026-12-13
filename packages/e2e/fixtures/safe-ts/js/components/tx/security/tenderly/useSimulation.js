import { useCallback, useMemo, useState } from "../../../../stubs/react.js";
import { getSimulationPayload } from "./utils.js";
import { FETCH_STATUS } from "../../../../@safe-global/utils/components/tx/security/tenderly/types.js";
import { useAppSelector } from "../../../../store/index.js";
import { selectTenderly } from "../../../../store/settingsSlice.js";
import { asError } from "../../../../@safe-global/utils/services/exceptions/utils.js";
import { getSimulation, getSimulationLink } from "../../../../@safe-global/utils/components/tx/security/tenderly/utils.js";
import { Errors, logError } from "../../../../services/exceptions/index.js";
import { useSafeScope } from "../../../../@safe-global/views/components/tx-flow/safe-scope/context.js";
export const useSimulation = () => {
	const [simulation, setSimulation] = useState();
	const [simulationRequestStatus, setSimulationRequestStatus] = useState(FETCH_STATUS.NOT_ASKED);
	const [requestError, setRequestError] = useState(undefined);
	const tenderly = useAppSelector(selectTenderly);
	const scope = useSafeScope();
	const simulationLink = useMemo(() => getSimulationLink(simulation?.simulation.id || "", tenderly), [simulation, tenderly]);
	const resetSimulation = useCallback(() => {
		setSimulationRequestStatus(FETCH_STATUS.NOT_ASKED);
		setRequestError(undefined);
		setSimulation(undefined);
	}, []);
	const simulateTransaction = useCallback(async (params) => {
		setSimulationRequestStatus(FETCH_STATUS.LOADING);
		setRequestError(undefined);
		try {
			const simulationPayload = await getSimulationPayload(params, scope);
			const data = await getSimulation(simulationPayload, tenderly);
			setSimulation(data);
			setSimulationRequestStatus(FETCH_STATUS.SUCCESS);
		} catch (error) {
			logError(Errors._200, error);
			setRequestError(asError(error).message);
			setSimulationRequestStatus(FETCH_STATUS.ERROR);
		}
	}, [tenderly, scope]);
	return {
		simulateTransaction,
		// This is only used by the provider
		_simulationRequestStatus: simulationRequestStatus,
		simulationData: simulation,
		simulationLink,
		requestError,
		resetSimulation
	};
};
