import { useEffect, useRef } from "../../../../../../stubs/react.js";
import isEqual from "../../../../../../stubs/lodash.js";
/**
* useEffect with deep equality comparison for dependencies
* @param effect - Effect callback function
* @param deps - Dependencies to compare deeply
*/
export function useEffectDeepCompare(effect, deps) {
	const prevDepsRef = useRef([]);
	if (!isEqual(prevDepsRef.current, deps)) {
		prevDepsRef.current = deps;
	}
	// eslint-disable-next-line react-hooks/exhaustive-deps
	return useEffect(effect, [prevDepsRef.current]);
}
