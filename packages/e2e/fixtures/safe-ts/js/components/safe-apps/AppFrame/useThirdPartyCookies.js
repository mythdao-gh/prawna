import { useState, useEffect, useRef, useCallback } from "../../../stubs/react.js";
import { SAFE_APPS_THIRD_PARTY_COOKIES_CHECK_URL } from "../../../config/constants.js";
import { Errors, logError } from "../../../services/exceptions/index.js";
const SHOW_ALERT_TIMEOUT = 1e4;
const isSafari = () => {
	return navigator.userAgent.indexOf("Safari") > -1 && navigator.userAgent.indexOf("Chrome") <= -1;
};
const createIframe = (uri, onload) => {
	const iframeElement = document.createElement("iframe");
	iframeElement.src = uri;
	iframeElement.setAttribute("style", "display:none");
	iframeElement.onload = onload;
	return iframeElement;
};
const COOKIE_CHECK_ORIGIN = new URL(SAFE_APPS_THIRD_PARTY_COOKIES_CHECK_URL).origin;
const useThirdPartyCookies = () => {
	const iframeRef = useRef(null);
	const [thirdPartyCookiesDisabled, setThirdPartyCookiesDisabled] = useState(false);
	const messageHandler = useCallback((event) => {
		if (event.origin !== COOKIE_CHECK_ORIGIN) return;
		const data = event.data;
		try {
			if (data.hasOwnProperty("isCookieEnabled")) {
				setThirdPartyCookiesDisabled(!data.isCookieEnabled);
				window.removeEventListener("message", messageHandler);
				document.body.removeChild(iframeRef.current);
			}
		} catch (error) {
			logError(Errors._905, error);
		}
	}, []);
	useEffect(() => {
		if (isSafari()) {
			return;
		}
		window.addEventListener("message", messageHandler);
		const iframeElement = createIframe(SAFE_APPS_THIRD_PARTY_COOKIES_CHECK_URL, () => iframeElement?.contentWindow?.postMessage({ test: "cookie" }, COOKIE_CHECK_ORIGIN));
		iframeRef.current = iframeElement;
		document.body.appendChild(iframeElement);
	}, [messageHandler]);
	useEffect(() => {
		let id;
		if (thirdPartyCookiesDisabled) {
			id = setTimeout(() => setThirdPartyCookiesDisabled(false), SHOW_ALERT_TIMEOUT);
		}
		return () => clearTimeout(id);
	}, [thirdPartyCookiesDisabled]);
	return {
		thirdPartyCookiesDisabled,
		setThirdPartyCookiesDisabled
	};
};
export default useThirdPartyCookies;
