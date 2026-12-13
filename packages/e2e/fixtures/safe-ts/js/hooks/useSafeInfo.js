import { useMemo } from "../stubs/react.js";
import isEqual from "../stubs/lodash.js";
import { useAppSelector } from "../store/index.js";
import { selectSafeInfo } from "../store/safeInfoSlice.js";
import { defaultSafeInfo } from "../@safe-global/store/slices/SafeInfo/utils.js";
import { useSafeScopeContext } from "../@safe-global/views/components/tx-flow/safe-scope/context.js";
const useSafeInfo = () => {
	// A Space-level flow supplies its Safe explicitly; every Safe-level route has no scope and reads Redux.
	const scopeContext = useSafeScopeContext();
	const scope = scopeContext?.scope;
	const { data, error, loaded, loading } = useAppSelector(selectSafeInfo, isEqual);
	return useMemo(() => {
		if (scopeContext) {
			if (!scope) {
				return {
					safe: defaultSafeInfo,
					safeAddress: "",
					safeLoaded: false,
					safeLoading: false,
					safeError: undefined
				};
			}
			return {
				safe: scope.safe || defaultSafeInfo,
				safeAddress: scope.safeAddress,
				safeLoaded: scope.safeLoaded,
				safeError: scope.safeError,
				safeLoading: scope.safeLoading
			};
		}
		return {
			safe: data || defaultSafeInfo,
			safeAddress: data?.address.value || "",
			safeLoaded: loaded,
			safeError: error,
			safeLoading: loading
		};
	}, [
		scopeContext,
		scope,
		data,
		error,
		loaded,
		loading
	]);
};
export default useSafeInfo;
