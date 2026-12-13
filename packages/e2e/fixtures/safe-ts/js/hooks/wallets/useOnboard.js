import { useEffect } from "../../stubs/react.js";
import { getAddress } from "../../stubs/viem.js";
import useChains, { useCurrentChain } from "../useChains.js";
import ExternalStore from "../../@safe-global/utils/services/ExternalStore.js";
import { logError, Errors } from "../../services/exceptions/index.js";
import { trackEvent } from "../../services/analytics/index.js";
import { WALLET_EVENTS } from "../../services/analytics/events/wallet.js";
import { MixpanelEventParams } from "../../services/analytics/mixpanel-events.js";
import { useAppSelector } from "../../store/index.js";
import { selectRpc } from "../../store/settingsSlice.js";
import { formatAmount } from "../../@safe-global/utils/utils/formatNumber.js";
import { localItem } from "../../services/local-storage/local.js";
import { isWalletConnect, isWalletUnlocked } from "../../utils/wallets.js";
const { getStore, setStore, useStore } = new ExternalStore();
const { setStore: setWalletReady, useStore: useIsWalletReady } = new ExternalStore();
export { useIsWalletReady };
export const initOnboard = async (chainConfigs, currentChain, rpcConfig) => {
	const { createOnboard } = await import("@/services/onboard");
	if (!getStore()) {
		setStore(createOnboard(chainConfigs, currentChain, rpcConfig));
	}
};
// Get the most recently connected wallet address
export const getConnectedWallet = (wallets) => {
	if (!wallets) return null;
	const primaryWallet = wallets[0];
	if (!primaryWallet) return null;
	const account = primaryWallet.accounts[0];
	if (!account) return null;
	let balance = "";
	if (account.balance) {
		const tokenBalance = Object.entries(account.balance)[0];
		const token = tokenBalance?.[0] || "";
		const balanceString = tokenBalance?.[1] || "";
		const balanceNumber = parseFloat(balanceString);
		if (Number.isNaN(balanceNumber)) {
			balance = balanceString;
		} else {
			const balanceFormatted = formatAmount(balanceNumber);
			balance = `${balanceFormatted} ${token}`;
		}
	}
	try {
		const address = getAddress(account.address);
		return {
			label: primaryWallet.label,
			address,
			ens: account.ens?.name,
			chainId: Number(primaryWallet.chains[0].id).toString(10),
			provider: primaryWallet.provider,
			icon: primaryWallet.icon,
			balance,
			isProposer: false
		};
	} catch (e) {
		logError(Errors._106, e);
		return null;
	}
};
export const getWalletConnectLabel = (wallet) => {
	const UNKNOWN_PEER = "Unknown";
	if (!isWalletConnect(wallet)) return;
	const { connector } = wallet.provider;
	const peerWalletV2 = connector.session?.peer?.metadata?.name;
	return peerWalletV2 || UNKNOWN_PEER;
};
export const trackWalletType = (wallet, configs) => {
	const chainInfo = configs.find((config) => config.chainId === wallet.chainId);
	const networkName = chainInfo?.chainName || `Chain ${wallet.chainId}`;
	trackEvent({
		...WALLET_EVENTS.CONNECT,
		label: wallet.label
	}, {
		[MixpanelEventParams.EOA_WALLET_LABEL]: wallet.label,
		[MixpanelEventParams.EOA_WALLET_ADDRESS]: wallet.address,
		[MixpanelEventParams.EOA_WALLET_NETWORK]: networkName
	});
	const wcLabel = getWalletConnectLabel(wallet);
	if (wcLabel) {
		trackEvent({
			...WALLET_EVENTS.WALLET_CONNECT,
			label: wcLabel
		});
	}
};
let isConnecting = false;
// Wrapper that tracks/sets the last used wallet
export const connectWallet = async (onboard, options) => {
	if (isConnecting) {
		return;
	}
	isConnecting = true;
	let wallets;
	try {
		wallets = await onboard.connectWallet(options);
	} catch (e) {
		logError(Errors._107, e);
		isConnecting = false;
		return;
	}
	isConnecting = false;
	return wallets;
};
export const switchWallet = async (onboard) => {
	await connectWallet(onboard);
};
const lastWalletStorage = localItem("lastWallet");
const connectLastWallet = async (onboard) => {
	const lastWalletLabel = lastWalletStorage.get();
	if (!lastWalletLabel) return;
	if (await isWalletUnlocked(lastWalletLabel)) {
		await connectWallet(onboard, { autoSelect: {
			label: lastWalletLabel,
			disableModals: true
		} });
	}
};
const saveLastWallet = (walletLabel) => {
	lastWalletStorage.set(walletLabel);
};
// Disable/enable wallets according to chain
export const useInitOnboard = () => {
	const { configs } = useChains();
	const chain = useCurrentChain();
	const onboard = useStore();
	const customRpc = useAppSelector(selectRpc);
	useEffect(() => {
		if (configs.length > 0 && chain) {
			void initOnboard(configs, chain, customRpc);
		}
	}, [
		configs,
		chain,
		customRpc
	]);
	// Disable unsupported wallets on the current chain
	useEffect(() => {
		if (!onboard || !chain) return;
		const enableWallets = async () => {
			const { getSupportedWallets } = await import("@/hooks/wallets/wallets");
			const supportedWallets = getSupportedWallets(chain);
			onboard.state.actions.setWalletModules(supportedWallets);
		};
		enableWallets().then(async () => {
			// Reconnect last wallet and mark wallet provider as ready
			await connectLastWallet(onboard);
			setWalletReady(true);
		});
	}, [chain, onboard]);
	// Track connected wallet
	useEffect(() => {
		let lastConnectedWallet = "";
		if (!onboard) return;
		const walletSubscription = onboard.state.select("wallets").subscribe((wallets) => {
			const newWallet = getConnectedWallet(wallets);
			if (newWallet) {
				if (newWallet.label !== lastConnectedWallet) {
					lastConnectedWallet = newWallet.label;
					saveLastWallet(lastConnectedWallet);
					trackWalletType(newWallet, configs);
				}
			} else if (lastConnectedWallet) {
				lastConnectedWallet = "";
				saveLastWallet(lastConnectedWallet);
			}
		});
		return () => {
			walletSubscription.unsubscribe();
		};
	}, [onboard, configs]);
};
export default useStore;
