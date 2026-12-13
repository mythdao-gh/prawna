import { RecipientAddressBuilder } from "./recipient-address.builder.js";
import { RecipientAnalysisResultBuilder } from "./recipient-analysis-result.builder.js";
export class RecipientAnalysisBuilder {
	recipient = {};
	addAddress(address) {
		if (!this.recipient[address]) {
			this.recipient[address] = {};
		}
		return new RecipientAddressBuilder(this, address);
	}
	build() {
		return [
			{ ...this.recipient },
			undefined,
			false
		];
	}
	// Preset methods for common scenarios
	static knownRecipient(address = "0x0000000000000000000000000000000000000001") {
		return new RecipientAnalysisBuilder().addAddress(address).addressBookState([RecipientAnalysisResultBuilder.knownRecipient().build()]).done();
	}
	static newRecipient(address = "0x0000000000000000000000000000000000000002") {
		return new RecipientAnalysisBuilder().addAddress(address).interactionState([RecipientAnalysisResultBuilder.newRecipient().build()]).done();
	}
	static lowActivity(address = "0x0000000000000000000000000000000000000003") {
		return new RecipientAnalysisBuilder().addAddress(address).activityState([RecipientAnalysisResultBuilder.lowActivity().build()]).done();
	}
	static incompatibleSafe(address = "0x0000000000000000000000000000000000000004") {
		return new RecipientAnalysisBuilder().addAddress(address).bridgeState([RecipientAnalysisResultBuilder.incompatibleSafe().build()]).done();
	}
	static recurringRecipient(address = "0x0000000000000000000000000000000000000005") {
		return new RecipientAnalysisBuilder().addAddress(address).interactionState([RecipientAnalysisResultBuilder.recurringRecipient().build()]).done();
	}
	static missingOwnership(address = "0x0000000000000000000000000000000000000006") {
		return new RecipientAnalysisBuilder().addAddress(address).bridgeState([RecipientAnalysisResultBuilder.missingOwnership().build()]).done();
	}
	static unsupportedNetwork(address = "0x0000000000000000000000000000000000000007") {
		return new RecipientAnalysisBuilder().addAddress(address).bridgeState([RecipientAnalysisResultBuilder.unsupportedNetwork().build()]).done();
	}
	static differentSafeSetup(address = "0x0000000000000000000000000000000000000008") {
		return new RecipientAnalysisBuilder().addAddress(address).bridgeState([RecipientAnalysisResultBuilder.differentSafeSetup().build()]).done();
	}
}
