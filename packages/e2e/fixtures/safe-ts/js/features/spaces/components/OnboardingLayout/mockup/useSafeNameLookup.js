import { useMemo } from "../../../../../stubs/react.js";
import { useAppSelector } from "../../../../../store/index.js";
import { selectAllAddressBooks } from "../../../../../store/addressBookSlice.js";
// useSpaceSafes names are usually empty; this fills in from the user's global address books.
export const useSafeNameLookup = () => {
	const allAddressBooks = useAppSelector(selectAllAddressBooks);
	return useMemo(() => {
		const map = new Map();
		if (!allAddressBooks) return map;
		for (const chainId of Object.keys(allAddressBooks)) {
			const book = allAddressBooks[chainId] ?? {};
			for (const [address, name] of Object.entries(book)) {
				if (typeof name === "string" && name.trim()) {
					const key = address.toLowerCase();
					if (!map.has(key)) map.set(key, name);
				}
			}
		}
		return map;
	}, [allAddressBooks]);
};
