import { WC_PROJECT_ID } from "../../config/constants.js";
import coinbaseModule from "../../stubs/@web3-onboard__coinbase.js";
import injectedWalletModule from "../../stubs/@web3-onboard__injected-wallets.js";
import walletConnect from "../../stubs/@web3-onboard__walletconnect.js";
import pkModule from "../../services/private-key-module/index.js";
import { ledgerModule } from "../../services/onboard/ledger-module.js";
import { trezorModule } from "../../services/onboard/trezor/module.js";
import { CGW_NAMES, WALLET_KEYS } from "./consts.js";
const prefersDarkMode = () => {
	return window?.matchMedia("(prefers-color-scheme: dark)")?.matches;
};
const walletConnectV2 = () => {
	// WalletConnect v2 requires a project ID
	if (!WC_PROJECT_ID) {
		return () => null;
	}
	return walletConnect({
		version: 2,
		projectId: WC_PROJECT_ID,
		qrModalOptions: {
			themeVariables: { 
			// The QR modal is opened from inside onboard's connect modal, so it has to beat
			// onboard.css's `--onboard-modal-z-index` (1450) — at anything lower, onboard's
			// "Connecting to WalletConnect…" panel paints over the QR code and the connection
			// can't be completed. Matches shadcn.css's `--z-above-onboard`; kept in sync by
			// walletModalZIndex.test.ts.
"--wcm-z-index": "1451" },
			themeMode: prefersDarkMode() ? "dark" : "light"
		},
		// No `requiredChains`: anything listed there lands in WalletConnect's `requiredNamespaces`,
		// which a wallet cannot negotiate. A wallet that can't serve the Safe's chain — MetaMask with
		// test networks off, looking at a Sepolia Safe — shows the approval sheet, then silently never
		// returns a session, so the connect hangs with nothing logged on either side.
		// Omitting it also leaves `optionalChains` at its default (every chain onboard was
		// initialised with), so the wallet connects with whatever it supports. Being on the wrong
		// chain afterwards is already handled: `useIsWrongChain` gates the UI and `assertWalletChain`
		// switches the wallet before signing.
		dappUrl: location.origin
	});
};
const WALLET_MODULES = {
	[WALLET_KEYS.INJECTED]: () => injectedWalletModule(),
	[WALLET_KEYS.WALLETCONNECT_V2]: () => walletConnectV2(),
	[WALLET_KEYS.COINBASE]: () => coinbaseModule({ darkMode: prefersDarkMode() }),
	[WALLET_KEYS.LEDGER]: () => ledgerModule(),
	[WALLET_KEYS.TREZOR]: () => trezorModule(),
	[WALLET_KEYS.PK]: (chain) => pkModule(chain.chainId, chain.rpcUri)
};
export const getAllWallets = (chain) => {
	return Object.values(WALLET_MODULES).map((module) => module(chain));
};
export const isWalletSupported = (disabledWallets, walletLabel) => {
	const legacyWalletName = CGW_NAMES?.[walletLabel.toUpperCase()];
	return !disabledWallets.includes(legacyWalletName || walletLabel);
};
export const getSupportedWallets = (chain) => {
	const enabledWallets = Object.entries(WALLET_MODULES).filter(([key]) => isWalletSupported(chain.disabledWallets, key));
	if (enabledWallets.length === 0) {
		return [injectedWalletModule()];
	}
	return enabledWallets.map(([, module]) => module(chain));
};
