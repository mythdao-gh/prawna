import { getWalletConnectLabel } from "../hooks/wallets/useOnboard.js";
import { getWeb3ReadOnly } from "../hooks/wallets/web3ReadOnly.js";
import { WALLET_KEYS } from "../hooks/wallets/consts.js";
// Inlined to avoid importing from protocol-kit which has heavy dependencies
const EMPTY_DATA = "0x";
import memoize from "../stubs/lodash.js";
import { PRIVATE_KEY_MODULE_LABEL } from "../services/private-key-module/constants.js";
const WALLETCONNECT = "WalletConnect";
const WC_LEDGER = "Ledger Wallet";
export const EIP_7702_DELEGATED_ACCOUNT_PREFIX = "0xef0100";
// EIP-1193 "User Rejected Request"; a provider can reject with a plain object that has only this code and a message
const USER_REJECTED_REQUEST = 4001;
/** Whether the wallet's user refused the request; takes the raw thrown value, which need not be an Error. */
export const isWalletRejection = (err) => {
	if (typeof err !== "object" || err === null) return false;
	if ("code" in err && (err.code === "ACTION_REJECTED" || err.code === USER_REJECTED_REQUEST)) return true;
	return "message" in err && typeof err.message === "string" && /rejected/.test(err.message);
};
export const isEthSignWallet = (wallet) => {
	return [WALLET_KEYS.TREZOR, WALLET_KEYS.KEYSTONE].includes(wallet.label.toUpperCase());
};
export const isLedgerLive = (wallet) => {
	return getWalletConnectLabel(wallet) === WC_LEDGER;
};
export const isLedger = (wallet) => {
	return wallet.label.toUpperCase() === WALLET_KEYS.LEDGER || isLedgerLive(wallet);
};
export const isWalletConnect = (wallet) => {
	return wallet.label.toLowerCase().startsWith(WALLETCONNECT.toLowerCase());
};
export const isHardwareWallet = (wallet) => {
	return [
		WALLET_KEYS.LEDGER,
		WALLET_KEYS.TREZOR,
		WALLET_KEYS.KEYSTONE
	].includes(wallet.label.toUpperCase());
};
export const isPKWallet = (wallet) => {
	return wallet.label.toUpperCase() === WALLET_KEYS.PK;
};
const getAccountCode = async (address, provider) => {
	const web3 = provider ?? getWeb3ReadOnly();
	if (!web3) {
		throw new Error("Provider not found");
	}
	return await web3.getCode(address);
};
export const isSmartContract = async (address, provider) => {
	const code = await getAccountCode(address, provider);
	return code !== EMPTY_DATA;
};
export const isEIP7702DelegatedAccount = async (address, provider) => {
	const code = await getAccountCode(address, provider);
	return code.startsWith(EIP_7702_DELEGATED_ACCOUNT_PREFIX);
};
export const isSafeSigner = (signer) => Boolean(signer.isSafe) || Boolean(signer.isConnectedSafe);
export const isSmartContractWallet = memoize(async (chainId, address, provider) => {
	try {
		const isContract = await isSmartContract(address, provider);
		const isEIP7702 = await isEIP7702DelegatedAccount(address, provider);
		return isContract && !isEIP7702;
	} catch (error) {
		// memoize would otherwise cache the rejected promise for the whole session
		isSmartContractWallet.cache.delete?.(chainId + address);
		throw error;
	}
}, (chainId, address) => chainId + address);
// With several wallet extensions installed, window.ethereum is owned by an arbitrary one,
// so the saved wallet must be looked up by its EIP-6963 announced name
const getInjectedProviderByLabel = (label) => {
	const announced = [];
	const onAnnounce = (event) => {
		announced.push(event.detail);
	};
	// Announcements are dispatched synchronously in response to the request event
	window.addEventListener("eip6963:announceProvider", onAnnounce);
	window.dispatchEvent(new Event("eip6963:requestProvider"));
	window.removeEventListener("eip6963:announceProvider", onAnnounce);
	// No fallback to window.ethereum: it may be a different wallet than the saved one
	return announced.find(({ info }) => info.name === label)?.provider;
};
/* Check if the last-used wallet can be reconnected without prompting the user. */
export const isWalletUnlocked = async (walletName) => {
	if ([PRIVATE_KEY_MODULE_LABEL, WALLETCONNECT].includes(walletName)) return true;
	if (typeof window === "undefined") return false;
	const provider = getInjectedProviderByLabel(walletName);
	if (!provider) return false;
	try {
		// eth_accounts never prompts; empty means locked or not authorized for this site
		const accounts = await provider.request({ method: "eth_accounts" });
		return Array.isArray(accounts) && accounts.length > 0;
	} catch {
		return false;
	}
};
