import { faker } from "../../../../../stubs/@faker-js__faker.js";
import { Severity, ContractStatus, CommonSharedStatus } from "../types/index.js";
export class ContractAnalysisResultBuilder {
	result;
	constructor() {
		this.result = {
			severity: Severity.OK,
			type: ContractStatus.VERIFIED,
			title: "Verified contract",
			description: "This contract is verified as \"Lido staking v2\".",
			fallbackHandler: undefined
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
	fallbackHandler(details) {
		if ("fallbackHandler" in this.result) {
			this.result.fallbackHandler = details;
		}
		return this;
	}
	build() {
		return { ...this.result };
	}
	// Preset methods for common scenarios
	static verified() {
		return new ContractAnalysisResultBuilder();
	}
	static verificationUnavailable() {
		return new ContractAnalysisResultBuilder().severity(Severity.WARN).type(ContractStatus.VERIFICATION_UNAVAILABLE).title("Unable to verify contract").description("Contract verification is currently unavailable.");
	}
	static unverified() {
		return new ContractAnalysisResultBuilder().severity(Severity.INFO).type(ContractStatus.NOT_VERIFIED).title("Unverified contract").description("This contract is not verified.");
	}
	static knownContract() {
		return new ContractAnalysisResultBuilder().severity(Severity.OK).type(ContractStatus.KNOWN_CONTRACT).title("Known contract").description(`You have interacted with this contract ${faker.number.int({
			min: 2,
			max: 100
		})} times.`);
	}
	static newContract() {
		return new ContractAnalysisResultBuilder().severity(Severity.INFO).type(ContractStatus.NEW_CONTRACT).title("First contract interaction").description("You are interacting with this contract for the first time.");
	}
	static unexpectedDelegatecall() {
		return new ContractAnalysisResultBuilder().severity(Severity.WARN).type(ContractStatus.UNEXPECTED_DELEGATECALL).title("Unexpected delegateCall").description("Unexpected delegateCall.");
	}
	static notVerifiedBySafe() {
		return new ContractAnalysisResultBuilder().severity(Severity.INFO).type(ContractStatus.NOT_VERIFIED_BY_SAFE).title("New contract").description("This contract has not been interacted with on Safe{Wallet}. If verified, it will be marked as such after the first transaction.");
	}
	static failed() {
		return new ContractAnalysisResultBuilder().severity(Severity.WARN).type(CommonSharedStatus.FAILED).title("Contract analysis failed").description("Contract analysis failed. Review before processing.");
	}
	static unofficialFallbackHandler(fallbackHandlerDetails) {
		const defaultFallbackHandler = { address: faker.finance.ethereumAddress() };
		return new ContractAnalysisResultBuilder().severity(Severity.WARN).type(ContractStatus.UNOFFICIAL_FALLBACK_HANDLER).title("Unofficial fallback handler").description("This contract is not an official fallback handler.").fallbackHandler(fallbackHandlerDetails ?? defaultFallbackHandler);
	}
}
