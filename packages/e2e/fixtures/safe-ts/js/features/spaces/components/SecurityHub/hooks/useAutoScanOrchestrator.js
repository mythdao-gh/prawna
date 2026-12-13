import { useEffect, useMemo, useRef } from "../../../../../stubs/react.js";
import useAutoScan from "../../../hooks/useAutoScan.js";
import { useCurrentSpaceId } from "../../../public/hooks/useCurrentSpaceId.js";
/**
* Wraps `useAutoScan` with two responsibilities pulled out of the host component:
* - Builds the `AutoScanServices` bundle from the security services.
* - Triggers `startScan()` whenever the queue identity changes (Safes added,
*   reconciled, or removed). Identity is compared via a sorted, joined key
*   string so reference churn from other re-renders doesn't re-trigger.
*/
const useAutoScanOrchestrator = ({ security, deployedEntries, safes, overviewMap, isLoadingSpacesSafes, onScanComplete }) => {
	const services = useMemo(() => security ? {
		scanners: security.scanners,
		scanKey: security.scanKey,
		setCachedScan: security.setCachedScan,
		withScannerTimeout: security.withScannerTimeout
	} : null, [security]);
	const autoScan = useAutoScan(deployedEntries, safes, overviewMap, services, onScanComplete);
	const { startScan } = autoScan;
	const currentSpaceId = useCurrentSpaceId();
	const lastScannedSpaceIdRef = useRef(currentSpaceId);
	const lastScannedKeysRef = useRef("");
	useEffect(() => {
		if (isLoadingSpacesSafes || safes.length === 0 || !security) return;
		// Page stays mounted across sidebar space switches. Force a fresh scan when the
		// space changes so two spaces with overlapping Safes still trigger a rescan.
		if (lastScannedSpaceIdRef.current !== currentSpaceId) {
			lastScannedSpaceIdRef.current = currentSpaceId;
			lastScannedKeysRef.current = "";
		}
		const currentKeys = deployedEntries.map((e) => security.scanKey(e.address, e.chainId)).sort().join(",");
		if (currentKeys !== lastScannedKeysRef.current) {
			lastScannedKeysRef.current = currentKeys;
			startScan();
		}
	}, [
		isLoadingSpacesSafes,
		safes.length,
		deployedEntries,
		startScan,
		security,
		currentSpaceId
	]);
	return autoScan;
};
export default useAutoScanOrchestrator;
