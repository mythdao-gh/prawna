import { useCallback } from "../stubs/react.js";
import { gatewayUrl } from "../config/gateway.js";
import { AppRoutes } from "../config/routes.js";
import { LOGGING_OUT_KEY } from "./useLogoutCallback.js";
import useOnboard from "./wallets/useOnboard.js";
import useWallet from "./wallets/useWallet.js";
import { useAppDispatch } from "../store/index.js";
import { clearWorkspaceDraft } from "../features/spaces/public/store/workspaceDraftSlice.js";
const LOGOUT_REDIRECT_PATH = "/v1/auth/logout/redirect";
/**
* Hook for logging out via CGW.
*
* The /v1/auth/logout/redirect endpoint returns a 303 that, for OIDC users, redirects through
* the identity provider to clear their session. We submit a hidden form so the browser performs
* a top-level POST and follows the redirect chain, clearing IdP session cookies.
*
* Sets a transient flag in sessionStorage so that after the redirect lands back in the app,
* `useLogoutCallback` can reconcile with the backend via /v1/auth/me.
*
* Disconnects the connected wallet first: the logout triggers a full page navigation, so without
* this the wallet would be auto-reconnected on the next load via the `lastWallet` storage key.
*/
const useLogout = () => {
	const onboard = useOnboard();
	const wallet = useWallet();
	const dispatch = useAppDispatch();
	const logout = useCallback(async () => {
		dispatch(clearWorkspaceDraft());
		if (onboard && wallet) {
			await onboard.disconnectWallet({ label: wallet.label });
		}
		sessionStorage.setItem(LOGGING_OUT_KEY, "1");
		const redirectUrl = new URL(AppRoutes.welcome.spaces, window.location.origin).toString();
		const url = gatewayUrl(LOGOUT_REDIRECT_PATH);
		const form = document.createElement("form");
		form.method = "POST";
		form.action = url.toString();
		form.style.display = "none";
		const input = document.createElement("input");
		input.type = "hidden";
		input.name = "redirect_url";
		input.value = redirectUrl;
		form.appendChild(input);
		document.body.appendChild(form);
		form.submit();
		document.body.removeChild(form);
	}, [
		dispatch,
		onboard,
		wallet
	]);
	return { logout };
};
export default useLogout;
