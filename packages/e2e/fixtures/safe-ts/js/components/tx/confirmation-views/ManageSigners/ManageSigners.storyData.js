import { faker } from "../../../../stubs/@faker-js__faker.js";
import { SettingsInfoType, TransactionInfoType } from "../../../../@safe-global/store/gateway/types.js";
// Seed faker for deterministic visual regression tests
faker.seed(789);
export const mockAddOwnerTxInfo = {
	type: TransactionInfoType.SETTINGS_CHANGE,
	humanDescription: null,
	dataDecoded: {
		method: "addOwnerWithThreshold",
		parameters: []
	},
	settingsInfo: {
		type: SettingsInfoType.ADD_OWNER,
		owner: {
			value: faker.finance.ethereumAddress(),
			name: faker.person.fullName(),
			logoUri: null
		},
		threshold: 2
	}
};
export const mockRemoveOwnerTxInfo = {
	type: TransactionInfoType.SETTINGS_CHANGE,
	humanDescription: null,
	dataDecoded: {
		method: "removeOwner",
		parameters: []
	},
	settingsInfo: {
		type: SettingsInfoType.REMOVE_OWNER,
		owner: {
			value: faker.finance.ethereumAddress(),
			name: faker.person.fullName(),
			logoUri: null
		},
		threshold: 1
	}
};
export const mockSwapOwnerTxInfo = {
	type: TransactionInfoType.SETTINGS_CHANGE,
	humanDescription: null,
	dataDecoded: {
		method: "swapOwner",
		parameters: []
	},
	settingsInfo: {
		type: SettingsInfoType.SWAP_OWNER,
		oldOwner: {
			value: faker.finance.ethereumAddress(),
			name: faker.person.fullName(),
			logoUri: null
		},
		newOwner: {
			value: faker.finance.ethereumAddress(),
			name: faker.person.fullName(),
			logoUri: null
		}
	}
};
export const mockTxData = {
	hexData: "0x",
	dataDecoded: null,
	to: {
		value: faker.finance.ethereumAddress(),
		name: null,
		logoUri: null
	},
	value: "0",
	operation: 0,
	trustedDelegateCallTarget: null,
	addressInfoIndex: null
};
