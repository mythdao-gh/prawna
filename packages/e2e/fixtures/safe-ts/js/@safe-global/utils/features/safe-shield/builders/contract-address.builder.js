import { StatusGroup } from "../types/index.js";
export const DEFAULT_INFO = {
	name: "BAL BAL EXAMPLE CONTRACT",
	logoUrl: "https://placehold.co/160"
};
export class ContractAddressBuilder {
	parent;
	address;
	constructor(parent, address) {
		this.parent = parent;
		this.address = address;
	}
	addName(name) {
		this.parent["contract"][this.address].name = name;
		return this;
	}
	addLogoUrl(logoUrl) {
		this.parent["contract"][this.address].logoUrl = logoUrl;
		return this;
	}
	contractVerification(results) {
		if (!this.parent["contract"][this.address]) {
			this.parent["contract"][this.address] = { ...DEFAULT_INFO };
		}
		this.parent["contract"][this.address][StatusGroup.CONTRACT_VERIFICATION] = results;
		return this;
	}
	contractInteraction(results) {
		if (!this.parent["contract"][this.address]) {
			this.parent["contract"][this.address] = { ...DEFAULT_INFO };
		}
		this.parent["contract"][this.address][StatusGroup.CONTRACT_INTERACTION] = results;
		return this;
	}
	delegatecall(results) {
		if (!this.parent["contract"][this.address]) {
			this.parent["contract"][this.address] = { ...DEFAULT_INFO };
		}
		this.parent["contract"][this.address][StatusGroup.DELEGATECALL] = results;
		return this;
	}
	fallbackHandler(results) {
		if (!this.parent["contract"][this.address]) {
			this.parent["contract"][this.address] = { ...DEFAULT_INFO };
		}
		this.parent["contract"][this.address][StatusGroup.FALLBACK_HANDLER] = results;
		return this;
	}
	failed(result) {
		if (!this.parent["contract"][this.address]) {
			this.parent["contract"][this.address] = { ...DEFAULT_INFO };
		}
		this.parent["contract"][this.address][StatusGroup.CONTRACT_VERIFICATION] = [result];
		return this;
	}
	done() {
		return this.parent;
	}
}
