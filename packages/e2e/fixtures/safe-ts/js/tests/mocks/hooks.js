import { extendedSafeInfoBuilder } from "../builders/safe.js";
import { chainBuilder } from "../builders/chains.js";
import { connectedWalletBuilder } from "../builders/wallet.js";
/**
* Sets the return value for a mocked `useSafeInfo` hook.
* Requires `jest.mock('@/hooks/useSafeInfo')` at the top of the test file.
*/
export function mockSafeInfo(overrides) {
	const safe = extendedSafeInfoBuilder().with(overrides ?? {}).build();
	const mock = jest.requireMock("@/hooks/useSafeInfo").default;
	mock.mockReturnValue({
		safe,
		safeAddress: safe.address.value,
		safeLoaded: true,
		safeLoading: false
	});
	return safe;
}
/**
* Sets the return value for a mocked `useChainId` hook.
* Requires `jest.mock('@/hooks/useChainId')` at the top of the test file.
*/
export function mockChainId(chainId = "1") {
	const mock = jest.requireMock("@/hooks/useChainId").default;
	mock.mockReturnValue(chainId);
}
/**
* Sets the return value for a mocked `useCurrentChain` hook.
* Requires `jest.mock('@/hooks/useChains')` at the top of the test file.
*/
export function mockCurrentChain(overrides) {
	const chain = chainBuilder().with(overrides ?? {}).build();
	const mock = jest.requireMock("@/hooks/useChains").useCurrentChain;
	mock.mockReturnValue(chain);
	return chain;
}
/**
* Sets the return value for a mocked `useHasFeature` hook.
* Requires `jest.mock('@/hooks/useChains')` at the top of the test file.
*
* Pass a record of feature name to boolean, or a single boolean
* for all features.
*/
export function mockHasFeature(features) {
	const mock = jest.requireMock("@/hooks/useChains").useHasFeature;
	if (typeof features === "boolean") {
		mock.mockReturnValue(features);
	} else {
		mock.mockImplementation((feature) => features[feature] ?? false);
	}
}
/**
* Sets the return value for a mocked `useWallet` hook.
* Requires `jest.mock('@/hooks/wallets/useWallet')` at the top of the test file.
*
* Pass `null` to simulate a disconnected wallet.
*/
export function mockWallet(wallet) {
	const mock = jest.requireMock("@/hooks/wallets/useWallet").default;
	if (wallet === null) {
		mock.mockReturnValue(null);
		return null;
	}
	const built = connectedWalletBuilder().with(wallet ?? {}).build();
	mock.mockReturnValue(built);
	return built;
}
/**
* Sets the return value for a mocked `useIsSafeOwner` hook.
* Requires `jest.mock('@/hooks/useIsSafeOwner')` at the top of the test file.
*/
export function mockIsSafeOwner(isOwner = true) {
	const mock = jest.requireMock("@/hooks/useIsSafeOwner").default;
	mock.mockReturnValue(isOwner);
}
