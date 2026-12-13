import { OperationType } from "../../../../stubs/@safe-global__types-kit.js";
import { ZERO_ADDRESS } from "../../../../@safe-global/utils/utils/constants.js";
import { MULTISEND_SIGNATURE_HASH } from "../../../../@safe-global/utils/components/tx/ApprovalEditor/utils/approvals.js";
import { getOfficialMultiSendCallOnlyAddresses } from "../../services/firstSetupDefaults.js";
import { clearGuardExitConfigurations } from "./allowlistConfigurations.js";
import { FALLBACK_SELECTOR } from "./fallbackAccess.js";
import { REJECT_SELECTOR } from "./rejectAccess.js";
const unbind = (target, selector, operation) => ({
	target,
	selector,
	operation,
	policy: ZERO_ADDRESS,
	data: "0x"
});
/**
* The second root of a removal: unbinds the Safe setters that the first root allows, and the MultiSend, reject and
* fallback rules of the first setup, so the guard holds no rule for the Safe once both are applied.
*/
export const buildGuardRemovalCleanupConfigurations = (chainId, safeAddress) => [
	...clearGuardExitConfigurations(safeAddress),
	unbind(safeAddress, REJECT_SELECTOR, OperationType.Call),
	...getOfficialMultiSendCallOnlyAddresses(chainId).map((target) => unbind(target, MULTISEND_SIGNATURE_HASH, OperationType.DelegateCall)),
	...[OperationType.Call, OperationType.DelegateCall].map((operation) => unbind(ZERO_ADDRESS, FALLBACK_SELECTOR, operation))
];
