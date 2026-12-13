import isEmpty from "../../../stubs/lodash.js";
import { Severity } from "../../../@safe-global/utils/features/safe-shield/types/index.js";
import { getOverallStatus } from "../../../@safe-global/utils/features/safe-shield/utils/index.js";
/** Locked recipient, contract and simulation rows count as checks too, so a Workspace without Safe Pro reads as "1 of 3" ("1 of 4" on a contract call). */
export const countChecks = ({ threat, recipient, contract, deadlock, hasProFeatures, hasSimulation, isSimulationSuccess, isContractCall = false, isOffchainMessage = false, safenet = {
	shown: false,
	passed: false
}, guard = {
	shown: false,
	passed: false
} }) => {
	const isOk = (status) => status?.severity === Severity.OK;
	const checks = [
		{
			shown: !isEmpty(threat?.THREAT),
			passed: isOk(getOverallStatus(undefined, undefined, threat))
		},
		{
			shown: !isEmpty(contract) || !hasProFeatures && isContractCall,
			passed: !isEmpty(contract) && isOk(getOverallStatus(undefined, contract))
		},
		{
			shown: !isEmpty(deadlock),
			passed: isOk(getOverallStatus(undefined, undefined, undefined, false, false, deadlock))
		},
		{
			shown: !hasProFeatures && !isOffchainMessage || !isEmpty(recipient),
			passed: hasProFeatures && !isEmpty(recipient) && isOk(getOverallStatus(recipient))
		},
		{
			shown: hasSimulation && !isOffchainMessage,
			passed: hasSimulation && isSimulationSuccess
		},
		safenet,
		guard
	];
	const shown = checks.filter((check) => check.shown);
	return {
		total: shown.length,
		passed: shown.filter((check) => check.passed).length
	};
};
