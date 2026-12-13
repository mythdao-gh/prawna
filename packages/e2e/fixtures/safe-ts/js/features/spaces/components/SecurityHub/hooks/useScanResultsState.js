import { useCallback, useMemo, useState } from "../../../../../stubs/react.js";
import { useCurrentSpaceId } from "../../../public/hooks/useCurrentSpaceId.js";
/**
* Owns the per-Safe scan results map, the per-Safe timestamps map, and the
* `onComplete` callback that auto-scan and the drawer both write through.
*
* Resets state when the current space changes — the page stays mounted across
* sidebar space switches, so without this the workspace card would aggregate
* the previous space's results and `lastScannedAt` would show its old timestamp.
*
* The reset runs during render (not in an effect) using the previous-value
* pattern. An effect-based reset only clears AFTER the render that already
* carried the new `currentSpaceId` has committed, so the workspace card paints
* the previous space's aggregated score for a frame before going to a skeleton.
* Resetting in render discards that stale output before it's ever committed.
*/
const useScanResultsState = (security) => {
	const currentSpaceId = useCurrentSpaceId();
	const [allScanResults, setAllScanResults] = useState({});
	const [scanTimestamps, setScanTimestamps] = useState({});
	const [trackedSpaceId, setTrackedSpaceId] = useState(currentSpaceId);
	if (currentSpaceId && currentSpaceId !== trackedSpaceId) {
		setTrackedSpaceId(currentSpaceId);
		setAllScanResults({});
		setScanTimestamps({});
	}
	const handleScanComplete = useCallback((address, chainId, timestamp, results) => {
		if (!security) return;
		const key = security.scanKey(address, chainId);
		setAllScanResults((prev) => ({
			...prev,
			[key]: results
		}));
		setScanTimestamps((prev) => ({
			...prev,
			[key]: timestamp
		}));
	}, [security]);
	const lastScannedAt = useMemo(() => {
		const values = Object.values(scanTimestamps);
		return values.length > 0 ? Math.max(...values) : null;
	}, [scanTimestamps]);
	return {
		allScanResults,
		scanTimestamps,
		lastScannedAt,
		handleScanComplete
	};
};
export default useScanResultsState;
