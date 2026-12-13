import { CommonSharedStatus, Severity } from "../types/index.js";
export let ErrorType = /* @__PURE__ */ function(ErrorType) {
	ErrorType["RECIPIENT"] = "recipient";
	ErrorType["CONTRACT"] = "contract";
	ErrorType["THREAT"] = "threat";
	ErrorType["DEADLOCK"] = "deadlock";
	return ErrorType;
}({});
export const ERROR_INFO_MAPPER = {
	[ErrorType.RECIPIENT]: {
		title: "Recipient analysis failed",
		description: "The analysis failed. Please try again later.",
		type: CommonSharedStatus.FAILED,
		severity: Severity.WARN
	},
	[ErrorType.CONTRACT]: {
		title: "Contract analysis failed",
		description: "The analysis failed. Please try again later.",
		type: CommonSharedStatus.FAILED,
		severity: Severity.WARN
	},
	[ErrorType.THREAT]: {
		title: "Threat analysis failed",
		description: "Threat analysis failed. Review before processing.",
		severity: Severity.WARN,
		type: CommonSharedStatus.FAILED
	},
	[ErrorType.DEADLOCK]: {
		title: "Deadlock analysis failed",
		description: "The analysis failed. Please try again later.",
		type: CommonSharedStatus.FAILED,
		severity: Severity.WARN
	}
};
export const getErrorInfo = (type) => {
	return ERROR_INFO_MAPPER[type];
};
