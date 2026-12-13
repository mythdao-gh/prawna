import { ThreatStatus, Severity, ContractStatus } from "./index.js";
export const HypernativeRiskSeverityMap = {
	accept: Severity.OK,
	warn: Severity.WARN,
	deny: Severity.CRITICAL
};
// Maps Hypernative risk type IDs to Safe Shield threat status
export const HypernativeRiskTypeMap = {
	"F-33095": ThreatStatus.MASTERCOPY_CHANGE,
	"F-33063": ThreatStatus.OWNERSHIP_CHANGE,
	"F-33053": ThreatStatus.OWNERSHIP_CHANGE,
	"F-33083": ThreatStatus.MODULE_CHANGE,
	"F-33084": ThreatStatus.MODULE_CHANGE,
	"F-33073": ThreatStatus.MODULE_CHANGE,
	"F-33042": ContractStatus.UNOFFICIAL_FALLBACK_HANDLER
};
export const HypernativeRiskTitleMap = {
	[ThreatStatus.MASTERCOPY_CHANGE]: "Mastercopy change",
	[ThreatStatus.OWNERSHIP_CHANGE]: "Ownership change",
	[ThreatStatus.MODULE_CHANGE]: "Modules change",
	[ContractStatus.UNOFFICIAL_FALLBACK_HANDLER]: "Unofficial fallback handler",
	[Severity.CRITICAL]: "Malicious threat detected",
	[Severity.WARN]: "Moderate threat detected",
	[Severity.OK]: "No threat detected"
};
export const HypernativeRiskDescriptionMap = {
	[ThreatStatus.MASTERCOPY_CHANGE]: "Verify this change as it may overwrite account ownership.",
	[ThreatStatus.OWNERSHIP_CHANGE]: "Verify this change before proceeding as it will change the Safe's ownership.",
	[ThreatStatus.MODULE_CHANGE]: "Verify this change before proceeding as it will change Safe modules.",
	[ContractStatus.UNOFFICIAL_FALLBACK_HANDLER]: "Verify the fallback handler is trusted and secure before proceeding."
};
