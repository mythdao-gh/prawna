export let WALLET_KEYS = /* @__PURE__ */ function(WALLET_KEYS) {
	WALLET_KEYS["INJECTED"] = "INJECTED";
	WALLET_KEYS["WALLETCONNECT_V2"] = "WALLETCONNECT_V2";
	WALLET_KEYS["COINBASE"] = "COINBASE";
	WALLET_KEYS["LEDGER"] = "LEDGER";
	WALLET_KEYS["TREZOR"] = "TREZOR";
	WALLET_KEYS["KEYSTONE"] = "KEYSTONE";
	WALLET_KEYS["PK"] = "PRIVATE KEY";
	return WALLET_KEYS;
}({});
// TODO: Check if undefined is needed as a return type, possibly couple this with WALLET_MODULES
export const CGW_NAMES = {
	[WALLET_KEYS.INJECTED]: "detectedwallet",
	[WALLET_KEYS.WALLETCONNECT_V2]: "walletConnect_v2",
	[WALLET_KEYS.COINBASE]: "coinbase",
	[WALLET_KEYS.LEDGER]: "ledger",
	[WALLET_KEYS.TREZOR]: "trezor",
	[WALLET_KEYS.KEYSTONE]: "keystone",
	[WALLET_KEYS.PK]: "pk"
};
