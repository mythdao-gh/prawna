import { useMemo } from "../../../../stubs/react.js";
import { shortenAddress } from "../../../../@safe-global/utils/utils/formatters.js";
import { sameAddress } from "../../../../@safe-global/utils/utils/addresses.js";
import { useSafeNameResolver } from "../../../../hooks/useAllAddressBooks.js";
import useChains from "../../../../hooks/useChains.js";
import { NO_ASSETS_FILTERS } from "./utils.js";
const toggle = (values, value, isSame = Object.is) => values.some((current) => isSame(current, value)) ? values.filter((current) => !isSame(current, value)) : [...values, value];
/** The toolbar's options: every Safe with its network count, and every network with its Safe count */
export const useAssetsToolbar = (safes, filters, onChange) => {
	const getName = useSafeNameResolver();
	const { configs } = useChains();
	return useMemo(() => {
		const safeOptions = safes.map(({ address, chainIds }) => ({
			safeAddress: address,
			name: getName(address, chainIds[0]),
			count: chainIds.length,
			checked: filters.safes.some((safe) => sameAddress(safe, address))
		}));
		const chainIds = [...new Set(safes.flatMap((safe) => safe.chainIds))];
		const networkOptions = chainIds.map((chainId) => {
			const chain = configs.find((config) => config.chainId === chainId);
			return {
				chainId,
				name: chain?.chainName ?? chainId,
				logoUri: chain?.chainLogoUri,
				count: safes.filter((safe) => safe.chainIds.includes(chainId)).length,
				checked: filters.chainIds.includes(chainId)
			};
		});
		return {
			safe: {
				options: safeOptions,
				note: "Sorted as in your Safe accounts",
				onToggle: (address) => onChange({
					...filters,
					safes: toggle(filters.safes, address, (a, b) => sameAddress(a, b))
				})
			},
			network: {
				options: networkOptions,
				onToggle: (chainId) => onChange({
					...filters,
					chainIds: toggle(filters.chainIds, chainId)
				})
			},
			chips: {
				safes: filters.safes.map((address) => ({
					safeAddress: address,
					name: safeOptions.find((option) => sameAddress(option.safeAddress, address))?.name || shortenAddress(address)
				})),
				networkNames: networkOptions.filter(({ checked }) => checked).map(({ name }) => name)
			},
			onRemove: (filter) => onChange({
				...filters,
				[filter]: []
			}),
			onClear: () => onChange(NO_ASSETS_FILTERS)
		};
	}, [
		safes,
		filters,
		onChange,
		getName,
		configs
	]);
};
