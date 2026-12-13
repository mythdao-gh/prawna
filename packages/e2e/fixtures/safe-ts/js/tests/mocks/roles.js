import useWallet from "../../hooks/wallets/useWallet.js";
import useIsSafeOwner from "../../hooks/useIsSafeOwner.js";
import useIsWrongChain from "../../hooks/useIsWrongChain.js";
import { useIsWalletProposer } from "../../hooks/useProposers.js";
import { useIsNestedSafeOwner } from "../../hooks/useIsNestedSafeOwner.js";
import { useSafeSDK } from "../../hooks/coreSDK/safeCoreSDK.js";
import useIsOnlySpendingLimitBeneficiary from "../../features/spending-limits/public/hooks/useIsOnlySpendingLimitBeneficiary.js";
import { connectedWalletBuilder } from "../builders/wallet.js";
const CONNECTED_WITHOUT_ROLE = {
	isConnected: true,
	isSafeOwner: false,
	isProposer: false,
	isSpendingLimitBeneficiary: false,
	isNestedSafeOwner: false,
	isWrongChain: false
};
const ROLE_FLAGS = {
	owner: {
		...CONNECTED_WITHOUT_ROLE,
		isSafeOwner: true
	},
	nonOwner: CONNECTED_WITHOUT_ROLE,
	disconnected: {
		...CONNECTED_WITHOUT_ROLE,
		isConnected: false
	},
	proposer: {
		...CONNECTED_WITHOUT_ROLE,
		isProposer: true
	},
	proposerAndOwner: {
		...CONNECTED_WITHOUT_ROLE,
		isSafeOwner: true,
		isProposer: true
	},
	spendingLimitBeneficiary: {
		...CONNECTED_WITHOUT_ROLE,
		isSpendingLimitBeneficiary: true
	},
	nestedOwner: {
		...CONNECTED_WITHOUT_ROLE,
		isNestedSafeOwner: true
	},
	wrongChain: {
		...CONNECTED_WITHOUT_ROLE,
		isSafeOwner: true,
		isWrongChain: true
	}
};
const INITIALIZED_SDK = {};
const asMock = (hook) => {
	const mocked = jest.mocked(hook);
	if (!jest.isMockFunction(hook)) {
		throw new Error(`mockRole: ${hook.name} is not mocked. Mock its module with jest.mock().`);
	}
	return mocked;
};
export function mockRole(role, overrides = {}) {
	const flags = {
		...ROLE_FLAGS[role],
		...overrides
	};
	const wallet = flags.isConnected ? connectedWalletBuilder().build() : null;
	asMock(useWallet).mockReturnValue(wallet);
	asMock(useIsSafeOwner).mockReturnValue(flags.isSafeOwner);
	asMock(useIsWalletProposer).mockReturnValue(flags.isProposer);
	asMock(useIsOnlySpendingLimitBeneficiary).mockReturnValue(flags.isSpendingLimitBeneficiary);
	asMock(useIsNestedSafeOwner).mockReturnValue(flags.isNestedSafeOwner);
	asMock(useIsWrongChain).mockReturnValue(flags.isWrongChain);
	asMock(useSafeSDK).mockReturnValue(INITIALIZED_SDK);
	return wallet;
}
