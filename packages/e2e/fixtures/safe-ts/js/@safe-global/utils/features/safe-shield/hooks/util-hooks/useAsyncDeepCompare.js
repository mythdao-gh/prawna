import { useRef } from "../../../../../../stubs/react.js";
import isEqual from "../../../../../../stubs/lodash.js";
import useAsync from "../../../../hooks/useAsync.js";
/**
* useAsync with deep equality comparison for dependencies
* @param asyncFn - Async function to execute
* @param deps - Dependencies to compare deeply
* @returns Result from useAsync hook [data, error, loading]
*/
export function useAsyncDeepCompare(asyncFn, deps) {
	const prevDepsRef = useRef([]);
	if (!isEqual(prevDepsRef.current, deps)) {
		prevDepsRef.current = deps;
	}
	// eslint-disable-next-line react-hooks/exhaustive-deps
	return useAsync(() => asyncFn(), [prevDepsRef.current]);
}
