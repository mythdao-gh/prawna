import { useState, useEffect, useCallback, useRef } from "../../../stubs/react.js";
import { sharedTokenRef, resolveCaptchaReady, registerWidgetRefreshCallback } from "./captchaHeadersInit.js";
import { TURNSTILE_SITE_KEY } from "../../../@safe-global/utils/config/constants.js";
const MODAL_CLOSE_DELAY_MS = 500;
export function useCaptchaToken({ theme = "auto", isScriptReady }) {
	const [token, setToken] = useState(null);
	const [isLoading, setIsLoading] = useState(true);
	const [error, setError] = useState(null);
	const [isModalOpen, setIsModalOpen] = useState(false);
	const widgetContainerRef = useRef(null);
	const widgetIdRef = useRef(null);
	const hasRenderedRef = useRef(false);
	const isMountedRef = useRef(true);
	// Ref to access the latest theme value inside callbacks (avoids stale closures)
	const themeRef = useRef(theme);
	themeRef.current = theme;
	const refreshToken = useCallback(() => {
		if (!widgetIdRef.current) return;
		window.turnstile?.reset(widgetIdRef.current);
		setError(null);
		setIsLoading(true);
	}, []);
	// Render widget when script is ready and container is available
	const renderWidget = useCallback(() => {
		const container = widgetContainerRef.current;
		if (!container || !window.turnstile || hasRenderedRef.current) return;
		try {
			const widgetId = window.turnstile.render(container, {
				sitekey: TURNSTILE_SITE_KEY,
				theme: themeRef.current,
				size: "normal",
				// Only show widget when user interaction is required
				appearance: "interaction-only",
				// Default is 'auto', which silently re-runs the challenge at the
				// ~5-minute TTL and pops the modal on idle tabs. 'never' keeps the
				// widget dormant on expiry; refreshToken() → turnstile.reset() is the
				// only path that fetches a new token, and only when a real protected
				// request is waiting.
				"refresh-expired": "never",
				callback: (token) => {
					sharedTokenRef.current = token;
					resolveCaptchaReady();
					setToken(token);
					setIsLoading(false);
					setError(null);
					// Close modal after successful verification (if it was open)
					setTimeout(() => {
						if (isMountedRef.current) setIsModalOpen(false);
					}, MODAL_CLOSE_DELAY_MS);
				},
				"error-callback": (error) => {
					sharedTokenRef.current = null;
					resolveCaptchaReady();
					setError(new Error(error));
					setIsLoading(false);
					setToken(null);
				},
				// Token expired silently (Turnstile ~5min TTL). Clear it and wait for
				// the next protected request to lazily trigger a fresh challenge via
				// captchaHeadersInit. Avoids background modal pops when the user is idle.
				"expired-callback": () => {
					sharedTokenRef.current = null;
					setToken(null);
				},
				// Show modal only when interaction is required
				"before-interactive-callback": () => {
					setIsModalOpen(true);
				}
			});
			widgetIdRef.current = widgetId;
			hasRenderedRef.current = true;
			registerWidgetRefreshCallback(refreshToken);
		} catch (err) {
			resolveCaptchaReady();
			setError(err instanceof Error ? err : new Error("Failed to initialize Turnstile"));
			setIsLoading(false);
		}
	}, [refreshToken]);
	// Callback ref - called when container is mounted
	const onWidgetContainerReady = useCallback((container) => {
		widgetContainerRef.current = container;
		if (container) renderWidget();
	}, [renderWidget]);
	// Handle captcha disabled (no site key) - resolve immediately so requests can proceed
	useEffect(() => {
		if (!TURNSTILE_SITE_KEY) {
			resolveCaptchaReady();
			setIsLoading(false);
		}
	}, []);
	// Render widget when script becomes ready (if container already mounted)
	useEffect(() => {
		if (isScriptReady) renderWidget();
	}, [isScriptReady, renderWidget]);
	// Cleanup on unmount
	useEffect(() => {
		return () => {
			isMountedRef.current = false;
			if (widgetIdRef.current) window.turnstile?.remove(widgetIdRef.current);
			widgetIdRef.current = null;
			widgetContainerRef.current = null;
			hasRenderedRef.current = false;
		};
	}, []);
	return {
		token,
		isLoading,
		error,
		isModalOpen,
		onWidgetContainerReady,
		refreshToken
	};
}
