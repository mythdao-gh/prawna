import { useCallback, useMemo, useState } from "../../../../../stubs/react.js";
import { sameAddress } from "../../../../../@safe-global/utils/utils/addresses.js";
import useSafeScanContext from "../../../hooks/useSafeScanContext.js";
import { isSameSelection } from "../utils.js";
/**
* Owns the report drawer's selection state and its dependent derivations:
* the matching `SpaceSafeEntry`, the pre-fetched overview to skip a redundant
* per-Safe overview request, and the drawer's `ScanContext` for the
* security panel.
*/
const useReportDrawer = ({ security, safes, overviewMap }) => {
	const [selectedSafe, setSelectedSafe] = useState(null);
	const openReport = useCallback((address, chainId) => {
		setSelectedSafe((prev) => isSameSelection(prev, address, chainId) ? null : {
			address,
			chainId
		});
	}, []);
	const closeReport = useCallback(() => setSelectedSafe(null), []);
	const selectedEntry = useMemo(() => {
		if (!selectedSafe) return undefined;
		// Multichain Safes share the same address across chains, so a plain address match
		// can return a row whose chainEntries don't include the selected chain.
		return safes.find((s) => sameAddress(s.address, selectedSafe.address) && s.chainEntries.some((c) => c.chainId === selectedSafe.chainId));
	}, [safes, selectedSafe]);
	const drawerOverview = selectedSafe && security ? overviewMap[security.scanKey(selectedSafe.address, selectedSafe.chainId)] : undefined;
	const scanContext = useSafeScanContext(selectedSafe, selectedEntry, drawerOverview);
	return {
		selectedSafe,
		selectedEntry,
		scanContext,
		openReport,
		closeReport
	};
};
export default useReportDrawer;
