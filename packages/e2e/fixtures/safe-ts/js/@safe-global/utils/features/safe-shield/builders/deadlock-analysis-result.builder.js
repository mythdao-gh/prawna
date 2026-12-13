import { Severity, DeadlockStatus } from "../types/index.js";
export class DeadlockAnalysisResultBuilder {
	result;
	constructor() {
		this.result = {
			severity: Severity.CRITICAL,
			type: DeadlockStatus.DEADLOCK_DETECTED,
			title: "Signing deadlock detected",
			description: "This transaction would create a signing deadlock in the nested Safe configuration, making future transactions impossible."
		};
	}
	severity(severity) {
		this.result.severity = severity;
		return this;
	}
	type(type) {
		this.result.type = type;
		return this;
	}
	title(title) {
		this.result.title = title;
		return this;
	}
	description(description) {
		this.result.description = description;
		return this;
	}
	build() {
		return { ...this.result };
	}
	static deadlockDetected() {
		return new DeadlockAnalysisResultBuilder();
	}
	static nestedSafeWarning() {
		return new DeadlockAnalysisResultBuilder().severity(Severity.WARN).type(DeadlockStatus.NESTED_SAFE_WARNING).title("Nested Safe configuration warning").description("This transaction modifies a nested Safe configuration. Review the changes carefully.");
	}
}
