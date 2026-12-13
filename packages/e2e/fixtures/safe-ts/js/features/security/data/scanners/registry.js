import { accountSetupScanner } from "./accountSetup.js";
import { multichainSetupScanner } from "./multichainSetup.js";
import { contractVersionScanner } from "./contractVersion.js";
import { modulesScanner } from "./modules.js";
import { guardScanner } from "./guard.js";
import { pendingTxScanner } from "./pendingTx.js";
import { recoveryScanner } from "./recovery.js";
import { transactionScanningScanner } from "./transactionScanning.js";
import { fallbackHandlerScanner } from "./fallbackHandler.js";
import { factoryValidationScanner } from "./factoryValidation.js";
export const SCANNERS = [
	accountSetupScanner,
	multichainSetupScanner,
	contractVersionScanner,
	modulesScanner,
	guardScanner,
	pendingTxScanner,
	recoveryScanner,
	transactionScanningScanner,
	fallbackHandlerScanner,
	factoryValidationScanner
];
