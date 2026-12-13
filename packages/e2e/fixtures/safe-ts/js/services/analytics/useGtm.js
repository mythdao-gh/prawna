/**
* Track analytics events using Google Tag Manager
*/
import { useEffect, useState } from "../../stubs/react.js";
import { gtmTrackPageview, gtmSetChainId, gtmEnableCookies, gtmDisableCookies, gtmSetDeviceType, gtmSetSafeAddress, gtmSetUserProperty, gtmTrack } from "./gtm.js";
import { useAppSelector } from "../../store/index.js";
import { CookieAndTermType, hasConsentFor } from "../../store/cookiesAndTermsSlice.js";
import useChainId from "../../hooks/useChainId.js";
import { useRouter } from "../../stubs/next.js";
import { AppRoutes } from "../../config/routes.js";
import useMetaEvents from "./useMetaEvents.js";
import { useMediaQuery } from "../../hooks/useMediaQuery.js";
import { AnalyticsUserProperties, DeviceType } from "./types.js";
import useSafeAddress from "../../hooks/useSafeAddress.js";
import useWallet from "../../hooks/wallets/useWallet.js";
import { OVERVIEW_EVENTS } from "./events/overview.js";
import { useIsSpaceRoute } from "../../hooks/useIsSpaceRoute.js";
const useGtm = () => {
	const chainId = useChainId();
	const isAnalyticsEnabled = useAppSelector((state) => hasConsentFor(state, CookieAndTermType.ANALYTICS));
	const [, setPrevAnalytics] = useState(isAnalyticsEnabled);
	const router = useRouter();
	const isMobile = useMediaQuery("(max-width:599.95px)");
	const isTablet = useMediaQuery("(max-width:899.95px)");
	const deviceType = isMobile ? DeviceType.MOBILE : isTablet ? DeviceType.TABLET : DeviceType.DESKTOP;
	const safeAddress = useSafeAddress();
	const wallet = useWallet();
	const isSpaceRoute = useIsSpaceRoute();
	// Enable GA cookies if consent was given
	useEffect(() => {
		setPrevAnalytics((prev) => {
			if (isAnalyticsEnabled === prev) return prev;
			if (isAnalyticsEnabled) {
				gtmEnableCookies();
			} else {
				gtmDisableCookies();
			}
			return isAnalyticsEnabled;
		});
	}, [isAnalyticsEnabled]);
	// Set the chain ID for all GTM events
	useEffect(() => {
		gtmSetChainId(chainId);
	}, [chainId]);
	// Set device type for all GTM events
	useEffect(() => {
		gtmSetDeviceType(deviceType);
	}, [deviceType]);
	// Set safe address for all GTM events
	useEffect(() => {
		gtmSetSafeAddress(safeAddress);
		if (safeAddress && !isSpaceRoute) {
			gtmTrack(OVERVIEW_EVENTS.SAFE_VIEWED);
		}
	}, [safeAddress, isSpaceRoute]);
	// Track page views – anonymized by default.
	useEffect(() => {
		// Don't track 404 because it's not a real page, it immediately does a client-side redirect
		if (router.pathname === AppRoutes["404"] || isSpaceRoute) return;
		gtmTrackPageview(router.pathname, router.asPath);
	}, [
		router.asPath,
		router.pathname,
		isSpaceRoute
	]);
	useEffect(() => {
		if (wallet?.label) {
			gtmSetUserProperty(AnalyticsUserProperties.WALLET_LABEL, wallet.label);
		}
	}, [wallet?.label]);
	useEffect(() => {
		if (wallet?.address) {
			gtmSetUserProperty(AnalyticsUserProperties.WALLET_ADDRESS, wallet.address.slice(2));
		}
	}, [wallet?.address]);
	// Track meta events on app load
	useMetaEvents();
};
export default useGtm;
