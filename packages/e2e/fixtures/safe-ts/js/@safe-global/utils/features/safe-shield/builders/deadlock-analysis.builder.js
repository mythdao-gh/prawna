import { DeadlockAnalysisResultBuilder } from "./deadlock-analysis-result.builder.js";
export class DeadlockAnalysisBuilder {
	deadlockAnalysis;
	constructor() {
		this.deadlockAnalysis = {};
	}
	addAddress(address, result) {
		if (!this.deadlockAnalysis[address]) {
			this.deadlockAnalysis[address] = {};
		}
		if (!this.deadlockAnalysis[address].DEADLOCK) {
			this.deadlockAnalysis[address].DEADLOCK = [];
		}
		this.deadlockAnalysis[address].DEADLOCK.push(result);
		return this;
	}
	build() {
		return [
			this.deadlockAnalysis,
			undefined,
			false
		];
	}
	static deadlockDetected(address = "0x0000000000000000000000000000000000000001") {
		return new DeadlockAnalysisBuilder().addAddress(address, DeadlockAnalysisResultBuilder.deadlockDetected().build()).build();
	}
	static nestedSafeWarning(address = "0x0000000000000000000000000000000000000001") {
		return new DeadlockAnalysisBuilder().addAddress(address, DeadlockAnalysisResultBuilder.nestedSafeWarning().build()).build();
	}
}
