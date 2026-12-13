import { wcPopupStore } from "../store/wcPopupStore.js";
import { wcChainSwitchStore } from "../../store/wcChainSwitchSlice.js";
/** WalletConnect services for code outside the feature; the WalletKit instance loads on first use. */
export const walletConnectServices = {
	wcPopupStore,
	wcChainSwitchStore,
	updateSessions: async (chainId, safeAddress) => {
		const { default: walletConnectInstance } = await import("../../services/walletConnectInstance");
		await walletConnectInstance.updateSessions(chainId, safeAddress);
	}
};
