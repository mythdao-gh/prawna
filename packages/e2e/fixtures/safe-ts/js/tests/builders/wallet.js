import { faker } from "../../stubs/@faker-js__faker.js";
import { Builder } from "../Builder.js";
import { eip1193ProviderBuilder } from "./eip1193Provider.js";
const walletNames = [
	"MetaMask",
	"Wallet Connect",
	"Rainbow"
];
export const connectedWalletBuilder = () => {
	return Builder.new().with({
		address: faker.finance.ethereumAddress(),
		chainId: faker.string.numeric(),
		ens: faker.string.alpha() + ".ens",
		label: faker.helpers.arrayElement(walletNames),
		provider: eip1193ProviderBuilder().build()
	});
};
export const walletContextBuilder = () => {
	return Builder.new().with({
		connectedWallet: null,
		signer: null,
		setSignerAddress: () => {},
		getParentSafeNonce: () => undefined,
		setParentSafeNonce: () => {},
		clearParentSafeNonce: () => {},
		isReady: true
	});
};
