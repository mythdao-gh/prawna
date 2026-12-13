import Onboard from "../stubs/@web3-onboard__core.js";
import { getAllWallets } from "../hooks/wallets/wallets.js";
import { getRpcServiceUrl } from "../hooks/wallets/web3.js";
import { numberToHex } from "../utils/hex.js";
import { BRAND_NAME } from "../config/constants.js";
let onboard = null;
export const createOnboard = (chainConfigs, currentChain, rpcConfig) => {
	if (onboard) return onboard;
	const wallets = getAllWallets(currentChain);
	const chains = chainConfigs.map((cfg) => ({
		// We cannot use ethers' toBeHex here as we do not want to pad it to an even number of characters.
		id: numberToHex(parseInt(cfg.chainId)),
		label: cfg.chainName,
		rpcUrl: rpcConfig?.[cfg.chainId] || getRpcServiceUrl(cfg.rpcUri),
		token: cfg.nativeCurrency.symbol,
		color: cfg.theme.backgroundColor,
		publicRpcUrl: cfg.publicRpcUri.value,
		blockExplorerUrl: new URL(cfg.blockExplorerUriTemplate.address).origin
	}));
	onboard = Onboard({
		wallets,
		chains,
		accountCenter: {
			mobile: { enabled: false },
			desktop: { enabled: false }
		},
		notify: { enabled: false },
		appMetadata: {
			name: BRAND_NAME,
			icon: location.origin + "/images/logo-round.svg",
			description: `${BRAND_NAME} – smart contract wallet for Ethereum (ex-Gnosis Safe multisig)`
		},
		connect: {
			removeWhereIsMyWalletWarning: true,
			autoConnectLastWallet: false
		}
	});
	return onboard;
};
