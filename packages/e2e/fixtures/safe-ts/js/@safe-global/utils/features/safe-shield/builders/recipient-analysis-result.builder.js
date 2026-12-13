import { faker } from "../../../../../stubs/@faker-js__faker.js";
import { Severity, RecipientStatus, BridgeStatus } from "../types/index.js";
export class RecipientAnalysisResultBuilder {
	result;
	constructor() {
		this.result = {
			severity: Severity.INFO,
			type: RecipientStatus.NEW_RECIPIENT,
			title: "New Recipient",
			description: "First interaction with this recipient."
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
	// Preset methods for common scenarios
	static knownRecipient() {
		return new RecipientAnalysisResultBuilder().severity(Severity.OK).type(RecipientStatus.KNOWN_RECIPIENT).title("Known recipient").description("This address is in your address book. ");
	}
	static unknownRecipient() {
		return new RecipientAnalysisResultBuilder().severity(Severity.INFO).type(RecipientStatus.UNKNOWN_RECIPIENT).title("Unknown recipient").description("This recipient is not in your address book and is not an owned Safe.");
	}
	static lowActivity() {
		return new RecipientAnalysisResultBuilder().severity(Severity.WARN).type(RecipientStatus.LOW_ACTIVITY).title("Low activity").description("This address has few transactions.");
	}
	static newRecipient() {
		return new RecipientAnalysisResultBuilder().severity(Severity.INFO).type(RecipientStatus.NEW_RECIPIENT).title("New recipient").description("You are interacting with this address for the first time.");
	}
	static recurringRecipient() {
		return new RecipientAnalysisResultBuilder().severity(Severity.OK).type(RecipientStatus.RECURRING_RECIPIENT).title("Recurring recipient").description(`You have interacted with this address ${faker.number.int({
			min: 2,
			max: 100
		})} times.`);
	}
	static incompatibleSafe() {
		return new RecipientAnalysisResultBuilder().severity(Severity.CRITICAL).type(BridgeStatus.INCOMPATIBLE_SAFE).title("Incompatible Safe version").description("This Safe account cannot be created on the destination chain. You will not be able to claim ownership of the same address. Funds sent may be inaccessible.");
	}
	static missingOwnership() {
		return new RecipientAnalysisResultBuilder().severity(Severity.WARN).type(BridgeStatus.MISSING_OWNERSHIP).title("Missing ownership").description("This Safe account is not activated on the target chain. First, create the Safe, execute a test transaction, and then proceed with bridging. Funds sent may be inaccessible.");
	}
	static unsupportedNetwork() {
		return new RecipientAnalysisResultBuilder().severity(Severity.WARN).type(BridgeStatus.UNSUPPORTED_NETWORK).title("Unsupported network").description("app.safe.global does not support the network. Unless you have a wallet deployed there, we recommend not to bridge. Funds sent may be inaccessible.");
	}
	static differentSafeSetup() {
		return new RecipientAnalysisResultBuilder().severity(Severity.INFO).type(BridgeStatus.DIFFERENT_SAFE_SETUP).title("Different setup").description("Your Safe exists on the target chain but with a different configuration. Review carefully before proceeding. Funds sent may be inaccessible if the setup is incorrect.");
	}
}
