import { Gnosis_safe__factory, Multi_send__factory } from "../../stubs/@safe-global__utils__types.js";
import { faker } from "../../stubs/@faker-js__faker.js";
const safeContractInterface = Gnosis_safe__factory.createInterface();
const multiSendInterface = Multi_send__factory.createInterface();
const fakeDefaultOwner = faker.finance.ethereumAddress();
const mockMultiSendCallOnlyAddress = faker.finance.ethereumAddress();
const mockMultiSendAddress = faker.finance.ethereumAddress();
export const mockContractManager = (owners = [fakeDefaultOwner], threshold = 1) => {
	const safeAddress = faker.finance.ethereumAddress();
	return {
		safeContract: {
			encode: (methodName, params) => {
				if (methodName === "execTransaction") {
					return safeContractInterface.encodeFunctionData(methodName, params);
				}
				throw new Error("Method not mocked yet");
			},
			getOwners: () => Promise.resolve(owners),
			getThreshold: () => Promise.resolve(threshold),
			getAddress: () => Promise.resolve(safeAddress),
			getNonce: () => Promise.resolve(0),
			getModules: () => Promise.resolve([]),
			isOwner: (address) => Promise.resolve(owners.includes(address)),
			isModuleEnabled: () => Promise.resolve(false),
			getVersion: () => Promise.resolve("1.3.0")
		},
		contractNetworks: {},
		isL1SafeSingleton: true,
		multiSendCallOnlyContract: {
			encode: (methodName, params) => {
				if (methodName === "multiSend") {
					return multiSendInterface.encodeFunctionData(methodName, params);
				}
				throw new Error("Method not mocked yet");
			},
			getAddress: () => Promise.resolve(mockMultiSendCallOnlyAddress)
		},
		multiSendContract: {
			encode: (methodName, params) => {
				if (methodName === "multiSend") {
					return multiSendInterface.encodeFunctionData(methodName, params);
				}
				throw new Error("Method not mocked yet");
			},
			getAddress: () => Promise.resolve(mockMultiSendAddress)
		}
	};
};
