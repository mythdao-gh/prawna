import { useEffect, useMemo, useState } from "../../../stubs/react.js";
import { getAddress } from "../../../stubs/ethers.js";
import { Methods, RPC_CALLS } from "../../../stubs/@safe-global__safe-apps-sdk.js";
import AppCommunicator from "../../../services/safe-apps/AppCommunicator.js";
import { Errors, logError } from "../../../services/exceptions/index.js";
import { SAFE_APPS_EVENTS } from "../../../services/analytics/events/safeApps.js";
import { trackSafeAppEvent } from "../../../services/analytics/index.js";
import { useAppSelector } from "../../../store/index.js";
import { selectRpc } from "../../../store/settingsSlice.js";
import { createSafeAppsWeb3Provider } from "../../../hooks/wallets/web3.js";
import { useDarkMode } from "../../../hooks/useDarkMode.js";
export let CommunicatorMessages = /* @__PURE__ */ function(CommunicatorMessages) {
	CommunicatorMessages["REJECT_TRANSACTION_MESSAGE"] = "Transaction was rejected";
	return CommunicatorMessages;
}({});
const useAppCommunicator = (iframeRef, app, chain, handlers) => {
	const [communicator, setCommunicator] = useState(undefined);
	const customRpc = useAppSelector(selectRpc);
	const isDarkMode = useDarkMode();
	const safeAppWeb3Provider = useMemo(() => {
		if (!chain) {
			return;
		}
		return createSafeAppsWeb3Provider(chain, customRpc?.[chain.chainId]);
	}, [chain, customRpc]);
	useEffect(() => {
		let communicatorInstance;
		const initCommunicator = (iframeRef, app) => {
			let allowedOrigin;
			try {
				allowedOrigin = new URL(app.url).origin;
			} catch {
				return;
			}
			communicatorInstance = new AppCommunicator(iframeRef, allowedOrigin, {
				onMessage: (msg) => {
					if (!msg.data) return;
					const isCustomApp = app.id < 1;
					trackSafeAppEvent({ ...SAFE_APPS_EVENTS.SAFE_APP_SDK_METHOD_CALL }, isCustomApp ? app.url : app.name || "", { sdkEventData: {
						method: msg.data.method,
						ethMethod: msg.data.params?.call,
						version: msg.data.env.sdkVersion
					} });
				},
				onError: (error) => {
					logError(Errors._901, error.message);
				}
			});
			setCommunicator(communicatorInstance);
		};
		if (app) {
			initCommunicator(iframeRef, app);
		}
		return () => {
			communicatorInstance?.clear();
		};
	}, [app, iframeRef]);
	useEffect(() => {
		const id = Math.random().toString(36).slice(2);
		communicator?.send({ darkMode: isDarkMode }, id);
	}, [communicator, isDarkMode]);
	// Adding communicator logic for the required SDK Methods
	// We don't need to unsubscribe from the events because there can be just one subscription
	// per event type and the next effect run will simply replace the handlers
	useEffect(() => {
		communicator?.on(Methods.getTxBySafeTxHash, (msg) => {
			const { safeTxHash } = msg.data.params;
			return handlers.onGetTxBySafeTxHash(safeTxHash);
		});
		communicator?.on(Methods.getEnvironmentInfo, handlers.onGetEnvironmentInfo);
		communicator?.on(Methods.getSafeInfo, handlers.onGetSafeInfo);
		communicator?.on(Methods.getSafeBalances, (msg) => {
			const { currency = "usd" } = msg.data.params;
			return handlers.onGetSafeBalances(currency);
		});
		communicator?.on(Methods.rpcCall, async (msg) => {
			const params = msg.data.params;
			if (params.call === RPC_CALLS.safe_setSettings) {
				const settings = params.params[0];
				return handlers.onSetSafeSettings(settings);
			}
			if (!safeAppWeb3Provider) {
				throw new Error("SafeAppWeb3Provider is not initialized");
			}
			try {
				return await safeAppWeb3Provider.send(params.call, params.params);
			} catch (err) {
				throw new Error(err.error);
			}
		});
		communicator?.on(Methods.sendTransactions, (msg) => {
			const { txs, params } = msg.data.params;
			const transactions = txs.map(({ to, value, data }) => {
				return {
					to: getAddress(to),
					value: value ? BigInt(value).toString() : "0",
					data: data || "0x"
				};
			});
			handlers.onConfirmTransactions(transactions, msg.data.id, params);
		});
		communicator?.on(Methods.signMessage, (msg) => {
			const { message } = msg.data.params;
			const sdkVersion = msg.data.env.sdkVersion;
			handlers.onSignMessage(message, msg.data.id, Methods.signMessage, sdkVersion);
		});
		communicator?.on(Methods.getOffChainSignature, (msg) => {
			return handlers.onGetOffChainSignature(msg.data.params);
		});
		communicator?.on(Methods.signTypedMessage, (msg) => {
			const { typedData } = msg.data.params;
			const sdkVersion = msg.data.env.sdkVersion;
			handlers.onSignMessage(typedData, msg.data.id, Methods.signTypedMessage, sdkVersion);
		});
		communicator?.on(Methods.getChainInfo, handlers.onGetChainInfo);
		communicator?.on(Methods.wallet_getPermissions, (msg) => {
			return handlers.onGetPermissions(msg.origin);
		});
		communicator?.on(Methods.wallet_requestPermissions, (msg) => {
			handlers.onSetPermissions({
				origin: msg.origin,
				request: msg.data.params,
				requestId: msg.data.id
			});
		});
		communicator?.on(Methods.requestAddressBook, (msg) => {
			return handlers.onRequestAddressBook(msg.origin);
		});
		// TODO: it will be moved to safe-apps-sdk soon
		communicator?.on("getCurrentTheme", (msg) => {
			communicator.send({ darkMode: isDarkMode }, msg.data.id);
		});
	}, [
		safeAppWeb3Provider,
		handlers,
		chain,
		communicator,
		isDarkMode
	]);
	return communicator;
};
export default useAppCommunicator;
