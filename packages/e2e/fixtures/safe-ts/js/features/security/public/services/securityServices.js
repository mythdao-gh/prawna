import { ZERO_ADDRESS } from "../../../../@safe-global/utils/utils/constants.js";
import { SCANNERS } from "../../data/scanners/registry.js";
import { CHECK_DEFS } from "../../data/securityChecks.js";
import { scanKey, computeSummary, severityRank, getSafeGrade, formatTimestamp, withScannerTimeout } from "../utils/scanUtils.js";
import { getScoreBand } from "../../data/scoreBands.js";
import { isKnownModuleByName } from "../../data/scanners/modules.js";
import { getCachedScan, setCachedScan } from "../../data/scanResultsCache.js";
/** Security Hub services: the scanner registry, check definitions and pure helpers. */
export const securityServices = {
	// Scanner registry + UI metadata
	scanners: SCANNERS,
	checkDefs: CHECK_DEFS,
	// Pure utilities
	scanKey,
	computeSummary,
	severityRank,
	getSafeGrade,
	formatTimestamp,
	withScannerTimeout,
	isKnownModuleByName,
	getScoreBand,
	// Module-level cache accessors
	getCachedScan,
	setCachedScan,
	// Shared constants
	zeroAddress: ZERO_ADDRESS
};
