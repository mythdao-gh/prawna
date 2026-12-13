import { useMemo } from "../../stubs/react.js";
import { useCurrentChain } from "../useChains.js";
import { adjectivesDict } from "./dict.js";
const adjectives = adjectivesDict.trim().split(/\s+/);
export const capitalize = (word) => word.length > 0 ? `${word.charAt(0).toUpperCase()}${word.slice(1)}` : word;
const getRandomItem = (arr) => {
	// Return deterministic value in visual regression builds to prevent Chromatic diffs
	if (process.env.VISUAL_REGRESSION_BUILD === "true") {
		return arr[0];
	}
	return arr[Math.floor(arr.length * Math.random())];
};
export const getRandomAdjective = () => {
	return capitalize(getRandomItem(adjectives));
};
export function useMnemonicPrefixedSafeName(prefix) {
	const currentNetwork = useCurrentChain()?.chainName;
	const adjective = useMemo(() => getRandomAdjective(), []);
	return `${adjective} ${prefix ?? currentNetwork} Safe`;
}
export const useMnemonicSafeName = (multiChain) => {
	return useMnemonicPrefixedSafeName(multiChain ? "Multi-Chain" : undefined);
};
