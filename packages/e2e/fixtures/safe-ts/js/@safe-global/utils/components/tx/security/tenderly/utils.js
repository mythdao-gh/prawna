import { TENDERLY_ORG_NAME, TENDERLY_PROJECT_NAME, TENDERLY_SIMULATE_ENDPOINT_URL } from "../../../../config/constants.js";
import { FEATURES, hasFeature } from "../../../../utils/chains.js";
import { FETCH_STATUS } from "./types.js";
import { toBeHex } from "../../../../../../stubs/ethers.js";
import { ZERO_ADDRESS } from "../../../../utils/constants.js";
const TENDERLY_DASHBOARD_URL = "https://dashboard.tenderly.co";
const getTenderlyProjectFromUrl = (tenderlyUrl) => {
	if (!tenderlyUrl) {
		return;
	}
	try {
		const { pathname } = new URL(tenderlyUrl);
		const segments = pathname.split("/").filter(Boolean);
		if (!segments.length) {
			return;
		}
		const accountIndex = segments.findIndex((segment) => segment === "account");
		if (accountIndex !== -1) {
			const org = segments[accountIndex + 1];
			const projectIndex = segments.indexOf("project", accountIndex);
			const project = projectIndex !== -1 ? segments[projectIndex + 1] : undefined;
			if (org && project) {
				return {
					org,
					project
				};
			}
		}
		const projectIndex = segments.findIndex((segment) => segment === "project");
		if (projectIndex !== -1) {
			const org = segments[projectIndex + 1];
			const project = segments[projectIndex + 2];
			if (org && project) {
				return {
					org,
					project
				};
			}
		}
	} catch {}
};
export const getSimulationLink = (simulationId, customTenderly) => {
	const parsedTenderly = getTenderlyProjectFromUrl(customTenderly?.url);
	if (parsedTenderly) {
		const { org, project } = parsedTenderly;
		const baseUrl = customTenderly?.accessToken ? TENDERLY_DASHBOARD_URL : `${TENDERLY_DASHBOARD_URL}/public`;
		return `${baseUrl}/${org}/${project}/simulator/${simulationId}`;
	}
	return `${TENDERLY_DASHBOARD_URL}/public/${TENDERLY_ORG_NAME}/${TENDERLY_PROJECT_NAME}/simulator/${simulationId}`;
};
export const isTxSimulationEnabled = (chain) => {
	if (!chain) {
		return false;
	}
	const isSimulationEnvSet = Boolean(TENDERLY_SIMULATE_ENDPOINT_URL) && Boolean(TENDERLY_ORG_NAME) && Boolean(TENDERLY_PROJECT_NAME);
	return isSimulationEnvSet && hasFeature(chain, FEATURES.TX_SIMULATION);
};
export const getSimulationOutcome = (status, nestedTx, isNested) => {
	const mainIsSuccess = status.isSuccess && !status.isError && !status.isCallTraceError;
	const nestedIsSuccess = isNested ? nestedTx.status.isSuccess && !nestedTx.status.isError && !nestedTx.status.isCallTraceError : true;
	const isSimulationFinished = status.isFinished && (!isNested || nestedTx.status.isFinished);
	const isLoading = status.isLoading || isNested && nestedTx.status.isLoading;
	return {
		mainIsSuccess,
		nestedIsSuccess,
		isSimulationSuccess: mainIsSuccess && nestedIsSuccess,
		isSimulationFinished,
		isLoading
	};
};
export const isSimulationError = (status, nestedTx, isNested) => {
	const { isSimulationSuccess, isSimulationFinished, isLoading } = getSimulationOutcome(status, nestedTx, isNested);
	return isSimulationFinished && !isSimulationSuccess && !isLoading;
};
export const getSimulation = async (tx, customTenderly) => {
	const requestObject = {
		method: "POST",
		body: JSON.stringify(tx)
	};
	if (customTenderly?.accessToken) {
		requestObject.headers = {
			"content-type": "application/JSON",
			"X-Access-Key": customTenderly.accessToken
		};
	}
	const data = await fetch(customTenderly?.url ? customTenderly.url : TENDERLY_SIMULATE_ENDPOINT_URL, requestObject).then((res) => {
		if (res.ok) {
			return res.json();
		}
		return res.json().then((data) => {
			throw new Error(`${res.status} - ${res.statusText}: ${data?.error?.message}`);
		});
	});
	return data;
};
export const _getStateOverride = (address, balance, code, storage) => {
	return { [address]: {
		balance,
		code,
		storage
	} };
};
export const isSingleTransactionSimulation = (params) => {
	return !Array.isArray(params.transactions);
};
/**
* @returns true for single MultiSig transactions if the provided signatures plus the current owner's signature (if missing)
* do not reach the safe's threshold.
*/
const isOverwriteThreshold = (params) => {
	if (!isSingleTransactionSimulation(params)) {
		return false;
	}
	const tx = params.transactions;
	const hasOwnerSig = tx.signatures.has(params.executionOwner) || tx.signatures.has(params.executionOwner.toLowerCase());
	const effectiveSigs = tx.signatures.size + (hasOwnerSig ? 0 : 1);
	return params.safe.threshold > effectiveSigs;
};
const getNonceOverwrite = (params) => {
	if (!isSingleTransactionSimulation(params)) {
		return;
	}
	const txNonce = params.transactions.data.nonce;
	const safeNonce = params.safe.nonce;
	if (txNonce > safeNonce) {
		return txNonce;
	}
};
const getGuardOverwrite = (params) => {
	const hasGuard = params.safe.guard?.value !== undefined && params.safe.guard.value !== ZERO_ADDRESS;
	if (hasGuard) {
		return ZERO_ADDRESS;
	}
};
/* We need to overwrite the threshold stored in smart contract storage to 1
to do a proper simulation that takes transaction guards into account.
The threshold is stored in storage slot 4 and uses full 32 bytes slot.
Safe storage layout can be found here:
https://github.com/gnosis/safe-contracts/blob/main/contracts/libraries/SafeStorage.sol */
export const THRESHOLD_STORAGE_POSITION = toBeHex("0x4", 32);
export const THRESHOLD_OVERWRITE = toBeHex("0x1", 32);
export const NONCE_STORAGE_POSITION = toBeHex("0x5", 32);
/** keccak256("guard_manager.guard.address" */
export const GUARD_STORAGE_POSITION = "0x4a204f620c8c5ccdca3fd54d003badd85ba500436a431f0cbda4f558c93c34c8";
export const getStateOverwrites = (params) => {
	const nonceOverwrite = getNonceOverwrite(params);
	const isThresholdOverwrite = isOverwriteThreshold(params);
	const guardOverwrite = getGuardOverwrite(params);
	const storageOverwrites = {};
	if (isThresholdOverwrite) {
		storageOverwrites[THRESHOLD_STORAGE_POSITION] = THRESHOLD_OVERWRITE;
	}
	if (nonceOverwrite !== undefined) {
		storageOverwrites[NONCE_STORAGE_POSITION] = toBeHex("0x" + BigInt(nonceOverwrite).toString(16), 32);
	}
	if (guardOverwrite !== undefined) {
		storageOverwrites[GUARD_STORAGE_POSITION] = toBeHex(guardOverwrite, 32);
	}
	return storageOverwrites;
};
export const getCallTraceErrors = (simulation) => {
	if (!simulation || !simulation.simulation.status) {
		return [];
	}
	return simulation.transaction.call_trace.filter((call) => call.error);
};
export const getSimulationStatus = (simulationResult) => {
	const isLoading = simulationResult._simulationRequestStatus === FETCH_STATUS.LOADING;
	const isFinished = simulationResult._simulationRequestStatus === FETCH_STATUS.SUCCESS || simulationResult._simulationRequestStatus === FETCH_STATUS.ERROR;
	const isSuccess = simulationResult.simulationData?.simulation.status || false;
	// Safe can emit failure event even though Tenderly simulation succeeds
	const isCallTraceError = isSuccess && getCallTraceErrors(simulationResult.simulationData).length > 0;
	const isError = simulationResult._simulationRequestStatus === FETCH_STATUS.ERROR;
	return {
		isLoading,
		isFinished,
		isSuccess,
		isCallTraceError,
		isError
	};
};
