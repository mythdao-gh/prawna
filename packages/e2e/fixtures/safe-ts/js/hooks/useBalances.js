import { useMemo } from "../stubs/react.js";
import useLoadBalances from "./loadables/useLoadBalances.js";
import { initialBalancesState } from "../@safe-global/utils/hooks/portfolioBalances.js";
const useBalances = () => {
	const [data, error, loading] = useLoadBalances();
	return useMemo(() => ({
		balances: data ?? initialBalancesState,
		error: error?.message,
		loaded: !!data,
		loading
	}), [
		data,
		error,
		loading
	]);
};
export default useBalances;
