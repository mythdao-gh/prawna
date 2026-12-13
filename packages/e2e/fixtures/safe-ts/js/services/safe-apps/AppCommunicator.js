import { getSDKVersion, Methods, MessageFormatter } from "../../stubs/@safe-global__safe-apps-sdk.js";
import { asError } from "../../@safe-global/utils/services/exceptions/utils.js";
class AppCommunicator {
	iframeRef;
	handlers = new Map();
	config;
	allowedOrigin;
	constructor(iframeRef, allowedOrigin, config) {
		this.iframeRef = iframeRef;
		this.allowedOrigin = allowedOrigin;
		this.config = config || {};
		window.addEventListener("message", this.handleIncomingMessage);
	}
	on = (method, handler) => {
		this.handlers.set(method, handler);
	};
	isValidMessage = (msg) => {
		if (!msg.data) return false;
		const sentFromIframe = this.iframeRef.current?.contentWindow === msg.source;
		const originMatches = msg.origin === this.allowedOrigin;
		const knownMethod = Object.values(Methods).includes(msg.data.method);
		// TODO: move it to safe-app Methods types
		const isThemeInfoMethod = msg.data.method === "getCurrentTheme";
		return sentFromIframe && originMatches && (knownMethod || isThemeInfoMethod);
	};
	canHandleMessage = (msg) => {
		if (!msg.data) return false;
		return Boolean(this.handlers.get(msg.data.method));
	};
	send = (data, requestId, error = false) => {
		const sdkVersion = getSDKVersion();
		const msg = error ? MessageFormatter.makeErrorResponse(requestId, data, sdkVersion) : MessageFormatter.makeResponse(requestId, data, sdkVersion);
		this.iframeRef.current?.contentWindow?.postMessage(msg, this.allowedOrigin);
	};
	handleIncomingMessage = async (msg) => {
		const validMessage = this.isValidMessage(msg);
		const hasHandler = this.canHandleMessage(msg);
		if (validMessage && hasHandler) {
			const handler = this.handlers.get(msg.data.method);
			this.config?.onMessage?.(msg);
			try {
				// @ts-expect-error Handler existence is checked in this.canHandleMessage
				const response = await handler(msg);
				// If response is not returned, it means the response will be send somewhere else
				if (typeof response !== "undefined") {
					this.send(response, msg.data.id);
				}
			} catch (e) {
				const error = asError(e);
				this.send("Request failed", msg.data.id, true);
				this.config?.onError?.(error, msg.data);
			}
		}
	};
	clear = () => {
		window.removeEventListener("message", this.handleIncomingMessage);
		this.handlers.clear();
	};
}
export default AppCommunicator;
