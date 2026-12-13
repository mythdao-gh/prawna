import { useEffect, useMemo, useRef } from "../../stubs/react.js";
import { mixpanelInit, mixpanelSetBlockchainNetwork, mixpanelSetDeviceType, mixpanelSetSafeAddress, mixpanelSetUserProperties, mixpanelIdentify, mixpanelSetEOAWalletLabel, mixpanelSetEOAWalletAddress, mixpanelSetEOAWalletNetwork, mixpanelSetWorkspaceId, mixpanelSetAuthMethod, mixpanelSetPlanState, mixpanelOptInTracking, mixpanelOptOutTracking } from "./mixpanel.js";
import { useAppSelector } from "../../store/index.js";
import { CookieAndTermType, hasConsentFor } from "../../store/cookiesAndTermsSlice.js";
import { useHasFeature } from "../../hooks/useChains.js";
import { FEATURES } from "../../@safe-global/utils/utils/chains.js";
import { IS_PRODUCTION } from "../../config/constants.js";
import { useMediaQuery } from "../../hooks/useMediaQuery.js";
import { DeviceType } from "./types.js";
import { MixpanelUserProperty } from "./mixpanel-events.js";
import useSafeAddress from "../../hooks/useSafeAddress.js";
import useWallet from "../../hooks/wallets/useWallet.js";
import { useIsSpaceRoute } from "../../hooks/useIsSpaceRoute.js";
import { useMixpanelUserProperties } from "./useMixpanelUserProperties.js";
import { useChain } from "../../hooks/useChains.js";
import useSafeInfo from "../../hooks/useSafeInfo.js";
import { useCurrentSpaceId } from "../../features/spaces/public/hooks/useCurrentSpaceId.js";
import { useSpacePlanState } from "../../features/spaces/public/hooks/useSpacePlanState.js";
import { useAuthGetMeV1Query } from "../../@safe-global/store/gateway/AUTO_GENERATED/auth.js";
const useMixpanel = () => {
	const isMixpanelEnabled = useHasFeature(FEATURES.MIXPANEL);
	const isAnalyticsEnabled = useAppSelector((state) => hasConsentFor(state, CookieAndTermType.ANALYTICS));
	const isMobile = useMediaQuery("(max-width:599.95px)");
	const isTablet = useMediaQuery("(max-width:899.95px)");
	const deviceType = useMemo(() => {
		return isMobile ? DeviceType.MOBILE : isTablet ? DeviceType.TABLET : DeviceType.DESKTOP;
	}, [isMobile, isTablet]);
	const safeAddress = useSafeAddress();
	const wallet = useWallet();
	const isSpaceRoute = useIsSpaceRoute();
	const userProperties = useMixpanelUserProperties();
	const { safe } = useSafeInfo();
	const currentChain = useChain(safe?.chainId || "");
	const walletChain = useChain(wallet?.chainId || "");
	const lastUserPropertiesRef = useRef(null);
	const spaceId = useCurrentSpaceId();
	const { data: session } = useAuthGetMeV1Query(undefined, { skip: !isSpaceRoute });
	const planState = useSpacePlanState(isSpaceRoute && spaceId ? spaceId : null);
	useEffect(() => {
		if (isMixpanelEnabled) {
			mixpanelInit();
		}
	}, [isMixpanelEnabled]);
	useEffect(() => {
		if (!isMixpanelEnabled) return;
		if (isAnalyticsEnabled) {
			mixpanelOptInTracking();
			if (!IS_PRODUCTION) {
				console.info("[Mixpanel] - User opted in");
			}
		} else {
			mixpanelOptOutTracking();
			if (!IS_PRODUCTION) {
				console.info("[Mixpanel] - User opted out");
			}
		}
	}, [isMixpanelEnabled, isAnalyticsEnabled]);
	useEffect(() => {
		mixpanelSetBlockchainNetwork(currentChain?.chainName ?? "");
	}, [currentChain]);
	useEffect(() => {
		mixpanelSetDeviceType(deviceType);
	}, [deviceType]);
	useEffect(() => {
		mixpanelSetSafeAddress(safeAddress);
		if (safeAddress && !isSpaceRoute) {
			mixpanelIdentify(safeAddress);
		} else if (isSpaceRoute && wallet?.address) {
			mixpanelIdentify(wallet.address);
		}
	}, [
		safeAddress,
		isSpaceRoute,
		wallet?.address
	]);
	useEffect(() => {
		if (wallet) {
			const walletProperties = {};
			if (wallet.label) {
				walletProperties[MixpanelUserProperty.WALLET_LABEL] = wallet.label;
			}
			if (wallet.address) {
				walletProperties[MixpanelUserProperty.WALLET_ADDRESS] = wallet.address;
			}
			if (Object.keys(walletProperties).length > 0) {
				mixpanelSetUserProperties(walletProperties);
			}
			if (wallet.label) {
				mixpanelSetEOAWalletLabel(wallet.label);
			}
			if (wallet.address) {
				mixpanelSetEOAWalletAddress(wallet.address);
			}
			if (walletChain) {
				mixpanelSetEOAWalletNetwork(walletChain.chainName);
			}
		} else {
			mixpanelSetEOAWalletLabel("");
			mixpanelSetEOAWalletAddress("");
			mixpanelSetEOAWalletNetwork("");
		}
	}, [wallet, walletChain]);
	useEffect(() => {
		if (!userProperties) return;
		// Deep comparison to prevent infinite loop from object reference changes
		const currentPropertiesStr = JSON.stringify(userProperties.properties);
		if (lastUserPropertiesRef.current !== currentPropertiesStr) {
			lastUserPropertiesRef.current = currentPropertiesStr;
			mixpanelSetUserProperties(userProperties.properties);
		}
	}, [userProperties]);
	useEffect(() => {
		mixpanelSetWorkspaceId(isSpaceRoute && spaceId ? spaceId : "");
	}, [isSpaceRoute, spaceId]);
	useEffect(() => {
		mixpanelSetAuthMethod(isSpaceRoute && session?.authMethod ? session.authMethod : "");
	}, [isSpaceRoute, session?.authMethod]);
	useEffect(() => {
		mixpanelSetPlanState(planState?.status ?? "", planState?.tier ?? "", planState?.role ?? "");
	}, [
		planState?.status,
		planState?.tier,
		planState?.role
	]);
};
export default useMixpanel;
