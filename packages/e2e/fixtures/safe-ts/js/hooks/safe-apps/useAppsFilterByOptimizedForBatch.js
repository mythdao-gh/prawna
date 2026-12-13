import { useMemo } from "../../stubs/react.js";
import { isOptimizedForBatchTransactions } from "../../components/safe-apps/utils.js";
const useAppsFilterByOptimizedForBatch = (safeApps, optimizedWithBatchFilter) => {
	const filteredApps = useMemo(() => {
		if (optimizedWithBatchFilter) {
			return safeApps.filter((safeApp) => isOptimizedForBatchTransactions(safeApp));
		}
		return safeApps;
	}, [safeApps, optimizedWithBatchFilter]);
	return filteredApps;
};
export { useAppsFilterByOptimizedForBatch };
