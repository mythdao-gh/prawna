import merge from "../../../../../stubs/lodash.js";
import { ContractAnalysisBuilder } from "./contract-analysis.builder.js";
import { DeadlockAnalysisBuilder } from "./deadlock-analysis.builder.js";
import { RecipientAnalysisBuilder } from "./recipient-analysis.builder.js";
import { ThreatAnalysisBuilder } from "./threat-analysis.builder.js";
export class FullAnalysisBuilder {
	response = {
		recipient: [
			undefined,
			undefined,
			false
		],
		contract: [
			undefined,
			undefined,
			false
		],
		threat: [
			undefined,
			undefined,
			false
		],
		deadlock: [
			undefined,
			undefined,
			false
		]
	};
	recipient(recipientAnalysis) {
		const [recipientResult = {}, error, loading = false] = recipientAnalysis || [];
		const [currentRecipientResult = {}, currentError, currentLoading = false] = this.response.recipient || [];
		this.response.recipient = [
			merge(currentRecipientResult, recipientResult),
			currentError || error,
			currentLoading || loading
		];
		return this;
	}
	contract(contractAnalysis) {
		const [contractResult = {}, error, loading = false] = contractAnalysis || [];
		const [currentContractResult = {}, currentError, currentLoading = false] = this.response.contract || [];
		this.response.contract = [
			merge(currentContractResult, contractResult),
			currentError || error,
			currentLoading || loading
		];
		return this;
	}
	threat(threatAnalysis) {
		const [threatResult, error, loading = false] = threatAnalysis || [];
		this.response.threat = [
			threatResult,
			error,
			loading
		];
		return this;
	}
	customCheck(threatAnalysis) {
		const [threatResult = {}, error, loading = false] = threatAnalysis;
		const [currentThreatResult = {}, currentError, currentLoading = false] = this.response.threat || [];
		this.response.threat = [
			merge(currentThreatResult, { CUSTOM_CHECKS: threatResult.CUSTOM_CHECKS }),
			currentError || error,
			currentLoading || loading
		];
		return this;
	}
	deadlock(deadlockAnalysis) {
		const [deadlockResult = {}, error, loading = false] = deadlockAnalysis;
		const [currentDeadlockResult = {}, currentError, currentLoading = false] = this.response.deadlock || [];
		this.response.deadlock = [
			merge(currentDeadlockResult, deadlockResult),
			currentError || error,
			currentLoading || loading
		];
		return this;
	}
	build() {
		return { ...this.response };
	}
	// Preset methods for common scenarios
	static empty() {
		return new FullAnalysisBuilder();
	}
	static noThreat() {
		return new FullAnalysisBuilder().threat(ThreatAnalysisBuilder.noThreat());
	}
	static maliciousThreat() {
		return new FullAnalysisBuilder().threat(ThreatAnalysisBuilder.maliciousThreat());
	}
	static moderateThreat() {
		return new FullAnalysisBuilder().threat(ThreatAnalysisBuilder.moderateThreat());
	}
	static failedThreat() {
		return new FullAnalysisBuilder().threat(ThreatAnalysisBuilder.failedThreat());
	}
	static ownershipChange() {
		return new FullAnalysisBuilder().threat(ThreatAnalysisBuilder.ownershipChange());
	}
	static moduleChange() {
		return new FullAnalysisBuilder().threat(ThreatAnalysisBuilder.moduleChange());
	}
	static masterCopyChange() {
		return new FullAnalysisBuilder().threat(ThreatAnalysisBuilder.masterCopyChange());
	}
	static verifiedContract(address) {
		return new FullAnalysisBuilder().contract(ContractAnalysisBuilder.verifiedContract(address).build());
	}
	static unverifiedContract(address) {
		return new FullAnalysisBuilder().contract(ContractAnalysisBuilder.unverifiedContract(address).build());
	}
	static delegatecallContract(address) {
		return new FullAnalysisBuilder().contract(ContractAnalysisBuilder.delegatecallContract(address).build());
	}
	static verificationUnavailableContract(address) {
		return new FullAnalysisBuilder().contract(ContractAnalysisBuilder.verificationUnavailableContract(address).build());
	}
	static knownRecipient(address) {
		return new FullAnalysisBuilder().recipient(RecipientAnalysisBuilder.knownRecipient(address).build());
	}
	static failedContract() {
		return new FullAnalysisBuilder().contract(ContractAnalysisBuilder.failedContract().build());
	}
	static customChecksPassed() {
		return new FullAnalysisBuilder().threat(ThreatAnalysisBuilder.customChecksPassed());
	}
	static customCheckFailed() {
		return new FullAnalysisBuilder().threat(ThreatAnalysisBuilder.customCheckFailed());
	}
	static unofficialFallbackHandlerContract(address) {
		return new FullAnalysisBuilder().contract(ContractAnalysisBuilder.unofficialFallbackHandlerContract(address).build());
	}
	static deadlockDetected() {
		return new FullAnalysisBuilder().deadlock(DeadlockAnalysisBuilder.deadlockDetected());
	}
	static nestedSafeWarning() {
		return new FullAnalysisBuilder().deadlock(DeadlockAnalysisBuilder.nestedSafeWarning());
	}
}
