import { StatusGroup } from "../types/index.js";
export class RecipientAddressBuilder {
	parent;
	address;
	constructor(parent, address) {
		this.parent = parent;
		this.address = address;
	}
	addressBookState(results) {
		if (!this.parent["recipient"][this.address]) {
			this.parent["recipient"][this.address] = {};
		}
		this.parent["recipient"][this.address][StatusGroup.ADDRESS_BOOK] = results;
		return this;
	}
	interactionState(results) {
		if (!this.parent["recipient"][this.address]) {
			this.parent["recipient"][this.address] = {};
		}
		this.parent["recipient"][this.address][StatusGroup.RECIPIENT_INTERACTION] = results;
		return this;
	}
	activityState(results) {
		if (!this.parent["recipient"][this.address]) {
			this.parent["recipient"][this.address] = {};
		}
		this.parent["recipient"][this.address][StatusGroup.RECIPIENT_ACTIVITY] = results;
		return this;
	}
	bridgeState(results) {
		if (!this.parent["recipient"][this.address]) {
			this.parent["recipient"][this.address] = {};
		}
		this.parent["recipient"][this.address][StatusGroup.BRIDGE] = results;
		return this;
	}
	done() {
		return this.parent;
	}
}
