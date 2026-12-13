import { BEACON_CHAIN_EXPLORERS } from "../constants.js";
export const getBeaconChainLink = (chainId, validator) => {
	return `${BEACON_CHAIN_EXPLORERS[chainId] ?? "https://beaconcha.in"}/validator/${validator}`;
};
