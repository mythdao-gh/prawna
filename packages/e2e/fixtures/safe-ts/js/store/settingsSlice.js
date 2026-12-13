import { createSelector, createSlice } from "../stubs/@reduxjs__toolkit.js";
import merge from "../stubs/lodash.js";
import isEqual from "../stubs/lodash.js";
export let TOKEN_LISTS = /* @__PURE__ */ function(TOKEN_LISTS) {
	TOKEN_LISTS["TRUSTED"] = "TRUSTED";
	TOKEN_LISTS["ALL"] = "ALL";
	return TOKEN_LISTS;
}({});
export const initialState = {
	currency: "usd",
	tokenList: TOKEN_LISTS.TRUSTED,
	hiddenTokens: {},
	curatedNestedSafes: {},
	hideDust: true,
	hideSuspiciousTransactions: true,
	// The `shortName` object controls QR-code display for chain-specific addresses.
	// The `qr` setting determines if a QR code for the short name is displayed. Disabled
	// by default for consistency and to avoid unintended behavior.
	shortName: { qr: false },
	theme: {},
	env: {
		rpc: {},
		tenderly: {
			url: "",
			accessToken: ""
		}
	},
	signing: {
		onChainSigning: false,
		blindSigning: false
	},
	transactionExecution: true
};
export const settingsSlice = createSlice({
	name: "settings",
	initialState,
	reducers: {
		setCurrency: (state, { payload }) => {
			state.currency = payload;
		},
		setQrShortName: (state, { payload }) => {
			state.shortName.qr = payload;
		},
		setTransactionExecution: (state, { payload }) => {
			state.transactionExecution = payload;
		},
		setDarkMode: (state, { payload }) => {
			state.theme.darkMode = payload;
		},
		setHiddenTokensForChain: (state, { payload }) => {
			const { chainId, assets } = payload;
			state.hiddenTokens[chainId] = assets;
		},
		setCuratedNestedSafes: (state, { payload }) => {
			const { parentSafeAddress, selectedAddresses, hasCompletedCuration } = payload;
			state.curatedNestedSafes[parentSafeAddress.toLowerCase()] = {
				selectedAddresses: selectedAddresses.map((addr) => addr.toLowerCase()),
				lastModified: Date.now(),
				hasCompletedCuration
			};
		},
		clearCuratedNestedSafes: (state, { payload }) => {
			delete state.curatedNestedSafes[payload.parentSafeAddress.toLowerCase()];
		},
		setTokenList: (state, { payload }) => {
			state.tokenList = payload;
		},
		setHideDust: (state, { payload }) => {
			state.hideDust = payload;
		},
		hideSuspiciousTransactions: (state, { payload }) => {
			state.hideSuspiciousTransactions = payload;
		},
		setRpc: (state, { payload }) => {
			const { chainId, rpc } = payload;
			if (rpc) {
				state.env.rpc[chainId] = rpc;
			} else {
				delete state.env.rpc[chainId];
			}
		},
		setTenderly: (state, { payload }) => {
			state.env.tenderly = merge({}, state.env.tenderly, payload);
		},
		setOnChainSigning: (state, { payload }) => {
			state.signing.onChainSigning = payload;
		},
		setBlindSigning: (state, { payload }) => {
			state.signing.blindSigning = payload;
		},
		setSettings: (_, { payload }) => {
			// We must return as we are overwriting the entire state
			// Preserve default nested settings if importing without
			return merge({}, initialState, payload);
		}
	}
});
export const { setCurrency, setQrShortName, setDarkMode, setHiddenTokensForChain, setCuratedNestedSafes, clearCuratedNestedSafes, setTokenList, setHideDust, hideSuspiciousTransactions, setRpc, setTenderly, setOnChainSigning, setTransactionExecution, setBlindSigning } = settingsSlice.actions;
export const selectSettings = (state) => state[settingsSlice.name];
export const selectCurrency = (state) => {
	return state[settingsSlice.name].currency || initialState.currency;
};
export const selectTokenList = (state) => {
	return state[settingsSlice.name].tokenList || initialState.tokenList;
};
export const selectHiddenTokensPerChain = createSelector([selectSettings, (_, chainId) => chainId], (settings, chainId) => {
	return settings.hiddenTokens?.[chainId] || [];
});
export const selectRpc = createSelector(selectSettings, (settings) => settings.env.rpc);
export const selectTenderly = createSelector(selectSettings, (settings) => settings.env.tenderly);
/** The user brought their own Tenderly project (URL and access token in Settings › Environment variables). */
export const selectHasOwnTenderly = createSelector(selectTenderly, (tenderly) => Boolean(tenderly?.url && tenderly?.accessToken));
export const isEnvInitialState = createSelector([selectSettings, (_, chainId) => chainId], (settings, chainId) => {
	return isEqual(settings.env.tenderly, initialState.env.tenderly) && !settings.env.rpc[chainId];
});
export const selectOnChainSigning = createSelector(selectSettings, (settings) => settings.signing.onChainSigning);
export const selectBlindSigning = createSelector(selectSettings, (settings) => settings.signing.blindSigning);
export const selectHideDust = createSelector(selectSettings, (settings) => settings.hideDust ?? true);
// Curation selectors
export const selectCuratedNestedSafes = createSelector([selectSettings, (_, parentSafeAddress) => parentSafeAddress], (settings, parentSafeAddress) => {
	return settings.curatedNestedSafes?.[parentSafeAddress.toLowerCase()];
});
export const selectHasCompletedCuration = createSelector([selectSettings, (_, parentSafeAddress) => parentSafeAddress], (settings, parentSafeAddress) => {
	return settings.curatedNestedSafes?.[parentSafeAddress.toLowerCase()]?.hasCompletedCuration ?? false;
});
export const selectCuratedAddresses = createSelector([selectSettings, (_, parentSafeAddress) => parentSafeAddress], (settings, parentSafeAddress) => {
	return settings.curatedNestedSafes?.[parentSafeAddress.toLowerCase()]?.selectedAddresses ?? [];
});
/**
* Checks if a safe address is curated under ANY parent safe.
* Used to determine trust status for nested safes.
*/
export const selectIsCuratedNestedSafe = createSelector([selectSettings, (_, safeAddress) => safeAddress], (settings, safeAddress) => {
	if (!safeAddress || !settings.curatedNestedSafes) return false;
	const normalizedAddress = safeAddress.toLowerCase();
	return Object.values(settings.curatedNestedSafes).some((curation) => curation?.selectedAddresses?.some((addr) => addr.toLowerCase() === normalizedAddress));
});
/**
* All curated nested-safe addresses across every parent, flattened, lowercased
* and deduped. Used as an explicit-trust anchor source for address-poisoning
* similarity detection (see `selectAnchorIndex`).
*/
export const selectAllCuratedNestedSafes = createSelector(selectSettings, (settings) => {
	const all = Object.values(settings.curatedNestedSafes ?? {}).flatMap((curation) => curation?.selectedAddresses ?? []);
	return Array.from(new Set(all.map((addr) => addr.toLowerCase())));
});
