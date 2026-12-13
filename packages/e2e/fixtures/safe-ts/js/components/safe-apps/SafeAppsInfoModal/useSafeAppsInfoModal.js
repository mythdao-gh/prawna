import { useState, useEffect, useCallback, useMemo, useRef } from "../../../stubs/react.js";
import useChainId from "../../../hooks/useChainId.js";
import useLocalStorage from "../../../services/local-storage/useLocalStorage.js";
import { PermissionStatus } from "../../../@safe-global/views/components/safe-apps/types.js";
import { getOrigin } from "../utils.js";
const SAFE_APPS_INFO_MODAL = "SafeApps__infoModal";
const useSafeAppsInfoModal = ({ url, safeApp, permissions, addPermissions, getPermissions, remoteSafeAppsLoading }) => {
	const didMount = useRef(false);
	const chainId = useChainId();
	const [modalInfo = {}, setModalInfo] = useLocalStorage(SAFE_APPS_INFO_MODAL);
	const [isDisclaimerReadingCompleted, setIsDisclaimerReadingCompleted] = useState(false);
	useEffect(() => {
		if (!url) {
			setIsDisclaimerReadingCompleted(false);
		}
	}, [url]);
	useEffect(() => {
		if (!didMount.current) {
			didMount.current = true;
			return;
		}
	}, []);
	const isPermissionsReviewCompleted = useMemo(() => {
		if (!url) return false;
		const safeAppRequiredFeatures = permissions || [];
		const featureHasBeenGrantedOrDenied = (feature) => getPermissions(url).some((permission) => {
			return permission.feature === feature && permission.status !== PermissionStatus.PROMPT;
		});
		// If the app add a new feature in the manifest we need to detect it and show the modal again
		return !!safeAppRequiredFeatures.every(featureHasBeenGrantedOrDenied);
	}, [
		getPermissions,
		url,
		permissions
	]);
	const isSafeAppInDefaultList = useMemo(() => {
		if (!url) return false;
		return !!safeApp;
	}, [safeApp, url]);
	const isFirstTimeAccessingApp = useMemo(() => {
		if (!url) return true;
		if (!modalInfo[chainId]) {
			return true;
		}
		return !modalInfo[chainId]?.warningCheckedCustomApps?.includes(url);
	}, [
		chainId,
		modalInfo,
		url
	]);
	const isModalVisible = useMemo(() => {
		const isComponentReady = didMount.current;
		const shouldShowLegalDisclaimer = !modalInfo[chainId] || modalInfo[chainId].consentsAccepted === false;
		const shouldShowAllowedFeatures = !isPermissionsReviewCompleted;
		const shouldShowUnknownAppWarning = !remoteSafeAppsLoading && !isSafeAppInDefaultList && isFirstTimeAccessingApp && !isDisclaimerReadingCompleted;
		return isComponentReady && (shouldShowLegalDisclaimer || shouldShowUnknownAppWarning || shouldShowAllowedFeatures);
	}, [
		chainId,
		isPermissionsReviewCompleted,
		isFirstTimeAccessingApp,
		isSafeAppInDefaultList,
		isDisclaimerReadingCompleted,
		remoteSafeAppsLoading,
		modalInfo
	]);
	const onComplete = useCallback((shouldHide, browserPermissions) => {
		const info = {
			consentsAccepted: true,
			warningCheckedCustomApps: [...modalInfo[chainId]?.warningCheckedCustomApps || []]
		};
		const origin = getOrigin(url);
		if (shouldHide && !modalInfo[chainId]?.warningCheckedCustomApps?.includes(origin)) {
			info.warningCheckedCustomApps.push(origin);
		}
		setModalInfo({
			...modalInfo,
			[chainId]: info
		});
		if (!isPermissionsReviewCompleted) {
			addPermissions(url, browserPermissions);
		}
		setIsDisclaimerReadingCompleted(true);
	}, [
		addPermissions,
		chainId,
		isPermissionsReviewCompleted,
		modalInfo,
		setModalInfo,
		url
	]);
	return {
		isModalVisible,
		isSafeAppInDefaultList,
		isFirstTimeAccessingApp,
		isPermissionsReviewCompleted,
		isConsentAccepted: !!modalInfo?.[chainId]?.consentsAccepted,
		onComplete
	};
};
export default useSafeAppsInfoModal;
