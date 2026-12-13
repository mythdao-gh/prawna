import { useMemo } from "../../../../stubs/react.js";
import { useAppSelector } from "../../../../store/index.js";
import useAllSafes from "../../../../hooks/safes/useAllSafes.js";
import { selectAllAddressBooks } from "../../../../store/addressBookSlice.js";
import { selectAnchorIndex } from "../../../address-poisoning/public/store/anchorIndex.js";
import { sameAddress } from "../../../../@safe-global/utils/utils/addresses.js";
/**
* Detect whether the given address dangerously resembles one of the addresses the
* user EXPLICITLY trusts (the anchor set: address book, added/pinned, curated nested
* and undeployed safes). Used to warn about address-poisoning.
*
* The comparison baseline is anchors only — never CGW owner-owned safes — so an
* attacker cannot poison the baseline by deploying a Safe that names the user as
* owner (previously this compared against all `useAllSafes()`, which was exploitable).
*/
const useSimilarAddressDetection = (safeAddress) => {
	const anchorIndex = useAppSelector(selectAnchorIndex);
	const allSafes = useAllSafes();
	const addressBooks = useAppSelector(selectAllAddressBooks);
	return useMemo(() => {
		const emptyResult = {
			hasSimilarAddress: false,
			similarAddresses: []
		};
		if (!safeAddress) {
			return emptyResult;
		}
		const match = anchorIndex.query(safeAddress);
		if (!match) {
			return emptyResult;
		}
		const matchedAddress = `0x${match.anchor}`;
		const matchedSafe = allSafes?.find((safe) => sameAddress(safe.address, matchedAddress));
		// The anchor set also includes address-book contacts that aren't in useAllSafes(); fall back to
		// the address-book name (any chain) so a lookalike of a contact still shows the trusted name.
		const addressBookName = Object.values(addressBooks).flatMap((entries) => Object.entries(entries)).find(([addr]) => sameAddress(addr, matchedAddress))?.[1];
		return {
			hasSimilarAddress: true,
			similarAddresses: [{
				address: matchedAddress,
				name: matchedSafe?.name ?? addressBookName
			}]
		};
	}, [
		safeAddress,
		anchorIndex,
		allSafes,
		addressBooks
	]);
};
export default useSimilarAddressDetection;
