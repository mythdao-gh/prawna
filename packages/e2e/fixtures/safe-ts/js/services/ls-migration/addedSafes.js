import { parseLsValue } from "./common.js";
import { isChecksummedAddress } from "../../@safe-global/utils/utils/addresses.js";
import isObject from "../../stubs/lodash.js";
const IMMORTAL_PREFIX = "_immortal|v2_";
const CHAIN_PREFIXES = {
	"1": "MAINNET",
	"56": "BSC",
	"100": "XDAI",
	"137": "POLYGON",
	"246": "ENERGY_WEB_CHAIN",
	"42161": "ARBITRUM",
	"73799": "VOLTA"
};
const ALL_CHAINS = [
	"1",
	"100",
	"137",
	"56",
	"246",
	"42161",
	"1313161554",
	"43114",
	"10",
	"5",
	"73799"
];
const OLD_LS_KEY = "__SAFES";
export const migrateAddedSafesOwners = (owners) => {
	const migratedOwners = owners.map((value) => {
		if (typeof value === "string" && isChecksummedAddress(value)) {
			return { value };
		}
		if (isObject(value) && typeof value.address === "string" && isChecksummedAddress(value.address)) {
			const owner = {
				value: value.address,
				...typeof value.name === "string" && { name: value.name }
			};
			return owner;
		}
	}).filter((owner) => !!owner);
	return migratedOwners.length > 0 ? migratedOwners : undefined;
};
export const migrateAddedSafes = (lsData) => {
	const newAddedSafes = {};
	ALL_CHAINS.forEach((chainId) => {
		const chainPrefix = CHAIN_PREFIXES[chainId] || chainId;
		const legacyAddedSafes = parseLsValue(lsData[IMMORTAL_PREFIX + chainPrefix + OLD_LS_KEY]);
		if (legacyAddedSafes && Object.keys(legacyAddedSafes).length > 0) {
			console.log("Migrating added Safe accounts on chain", chainId);
			const safesPerChain = Object.values(legacyAddedSafes).reduce((acc, oldItem) => {
				const migratedOwners = migrateAddedSafesOwners(oldItem.owners);
				if (migratedOwners) {
					acc[oldItem.address] = {
						ethBalance: oldItem.ethBalance,
						owners: migratedOwners,
						threshold: oldItem.threshold
					};
				}
				return acc;
			}, {});
			if (Object.keys(safesPerChain).length > 0) {
				newAddedSafes[chainId] = safesPerChain;
			}
		}
	});
	if (Object.keys(newAddedSafes).length > 0) {
		return newAddedSafes;
	}
};
