import { useMemo, useRef } from "../../../../../../stubs/react.js";
import isEqual from "../../../../../../stubs/lodash.js";
/**
* useMemo with deep equality comparison for dependencies
* @param memoFn - Function to memoize
* @param deps - Dependencies to compare deeply
* @returns Memoized value
*/
export function useMemoDeepCompare(memoFn, deps) {
	const prevDepsRef = useRef([]);
	if (!isEqual(prevDepsRef.current, deps)) {
		prevDepsRef.current = deps;
	}
	// eslint-disable-next-line react-hooks/exhaustive-deps
	return useMemo(memoFn, [prevDepsRef.current]);
}
