import { ContractAddressBuilder, DEFAULT_INFO } from "./contract-address.builder.js";
import { ContractAnalysisResultBuilder } from "./contract-analysis-result.builder.js";
export class ContractAnalysisBuilder {
	contract = {};
	addAddress(address) {
		if (!this.contract[address]) {
			this.contract[address] = { ...DEFAULT_INFO };
		}
		return new ContractAddressBuilder(this, address);
	}
	build() {
		return [
			{ ...this.contract },
			undefined,
			false
		];
	}
	// Preset methods for common scenarios
	static verifiedContract(address = "0x0000000000000000000000000000000000000001") {
		return new ContractAnalysisBuilder().addAddress(address).addName("Balancer").addLogoUrl("https://placehold.co/160").contractVerification([ContractAnalysisResultBuilder.verified().build()]).done();
	}
	static unverifiedContract(address = "0x0000000000000000000000000000000000000bad") {
		return new ContractAnalysisBuilder().addAddress(address).contractVerification([ContractAnalysisResultBuilder.unverified().build()]).done();
	}
	static knownContract(address = "0x0000000000000000000000000000000000000002") {
		return new ContractAnalysisBuilder().addAddress(address).contractInteraction([ContractAnalysisResultBuilder.knownContract().build()]).done();
	}
	static delegatecallContract(address = "0x0000000000000000000000000000000000000004") {
		return new ContractAnalysisBuilder().addAddress(address).delegatecall([ContractAnalysisResultBuilder.unexpectedDelegatecall().build()]).done();
	}
	static verificationUnavailableContract(address = "0x0000000000000000000000000000000000000005") {
		return new ContractAnalysisBuilder().addAddress(address).contractVerification([ContractAnalysisResultBuilder.verificationUnavailable().build()]).done();
	}
	static failedContract(address = "0x0000000000000000000000000000000000000005") {
		return new ContractAnalysisBuilder().addAddress(address).failed(ContractAnalysisResultBuilder.failed().build()).done();
	}
	static unofficialFallbackHandlerContract(address = "0x0000000000000000000000000000000000000006") {
		return new ContractAnalysisBuilder().addAddress(address).fallbackHandler([ContractAnalysisResultBuilder.unofficialFallbackHandler().build()]).done();
	}
}
