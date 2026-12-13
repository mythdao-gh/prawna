import { cgwApi as safesApi } from "../../../../../../@safe-global/store/gateway/AUTO_GENERATED/safes.js";
import useAsync from "../../../../../../@safe-global/utils/hooks/useAsync.js";
import { useAppDispatch } from "../../../../../../store/index.js";
/**
* The Safe version of each account, keyed by its id. The Space Safes overview has no version, so this costs one Safe
* info request per account: callers pass only the accounts whose version decides something. A failed read is left out.
*/
export const useSafeVersions = (accounts) => {
	const dispatch = useAppDispatch();
	const accountsKey = accounts.map((account) => account.id).join(",");
	const [versions, , isLoading] = useAsync(() => {
		if (accounts.length === 0) return;
		return Promise.all(accounts.map(async ({ id, chainId, address }) => {
			const request = dispatch(safesApi.endpoints.safesGetSafeV1.initiate({
				chainId,
				safeAddress: address
			}));
			try {
				const safe = await request.unwrap();
				return [[id, safe.version ?? null]];
			} catch {
				return [];
			} finally {
				request.unsubscribe();
			}
		})).then((entries) => new Map(entries.flat()));
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [accountsKey, dispatch]);
	// `useAsync` only flips to loading once its effect runs, so a first render with accounts would read as settled.
	return {
		versions,
		isLoading: isLoading || accounts.length > 0 && !versions
	};
};
