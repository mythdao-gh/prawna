// this is copy-paste from https://github.com/edy/redux-persist-transform-filter/tree/master
// I've changed to typescript and modified the tests to work with jest
import { createTransform } from "../../../stubs/redux-persist.js";
import { set, get, unset, isEmpty, cloneDeep } from "../../../stubs/lodash.js";
/**
* Filter object based on provided paths
*/
export const persistFilter = (state, paths, transformType = "whitelist") => {
	// Convert single path to array for consistent handling
	const pathsArray = Array.isArray(paths) ? paths : [paths];
	// For whitelist, start with empty object and add whitelisted properties
	if (transformType === "whitelist") {
		const subset = {};
		pathsArray.forEach((path) => {
			if (typeof path === "object" && "path" in path) {
				// Handle filter function paths
				const { path: pathStr, filterFunction } = path;
				const value = get(state, pathStr);
				if (typeof value === "object" && value !== null) {
					if (Array.isArray(value)) {
						// Handle arrays
						const filtered = value.filter(filterFunction);
						if (filtered.length > 0) {
							set(subset, pathStr, filtered);
						}
					} else {
						// Handle objects
						const filtered = {};
						Object.entries(value).forEach(([key, val]) => {
							if (filterFunction(val)) {
								filtered[key] = val;
							}
						});
						if (!isEmpty(filtered)) {
							set(subset, pathStr, filtered);
						}
					}
				}
			} else {
				// Handle string or array paths
				const pathStr = Array.isArray(path) ? path.join(".") : path;
				const value = get(state, pathStr);
				if (typeof value !== "undefined") {
					set(subset, pathStr, value);
				}
			}
		});
		return subset;
	} else {
		// For blacklist, start with deep copy of state and remove blacklisted properties
		const subset = cloneDeep(state);
		pathsArray.forEach((path) => {
			if (typeof path === "object" && "path" in path) {
				// Handle filter function paths
				const { path: pathStr, filterFunction } = path;
				const value = get(state, pathStr);
				if (typeof value === "object" && value !== null) {
					if (Array.isArray(value)) {
						// For arrays, just empty the array if using filter functions
						set(subset, pathStr, []);
					} else {
						// For objects, remove keys where filter function is true
						const currentValue = get(subset, pathStr);
						if (typeof currentValue === "object" && currentValue !== null && !Array.isArray(currentValue)) {
							Object.entries(currentValue).forEach(([key, val]) => {
								if (filterFunction(val)) {
									unset(subset, `${pathStr}.${key}`);
								}
							});
						}
					}
				}
			} else {
				// Handle string or array paths
				const pathStr = Array.isArray(path) ? path.join(".") : path;
				unset(subset, pathStr);
			}
		});
		return subset;
	}
};
/**
* Create a filter for redux-persist
*/
export function createFilter(reducerName, inboundPaths, outboundPaths, transformType = "whitelist") {
	return createTransform(
		// inbound
		(inboundState) => {
			return inboundPaths ? persistFilter(inboundState, inboundPaths, transformType) : inboundState;
		},
		// outbound
		(outboundState) => {
			return outboundPaths ? persistFilter(outboundState, outboundPaths, transformType) : outboundState;
		},
		{ whitelist: [reducerName] }
	);
}
/**
* Create a whitelist filter for redux-persist
*/
export function createWhitelistFilter(reducerName, inboundPaths, outboundPaths) {
	return createFilter(reducerName, inboundPaths, outboundPaths, "whitelist");
}
/**
* Create a blacklist filter for redux-persist
*/
export function createBlacklistFilter(reducerName, inboundPaths, outboundPaths) {
	return createFilter(reducerName, inboundPaths, outboundPaths, "blacklist");
}
export default createFilter;
