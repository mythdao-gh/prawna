import { useLazySafeShieldAnalyzeRecipientV1Query } from "../../../../store/gateway/AUTO_GENERATED/safe-shield.js";
import { useAsyncDeepCompare } from "./util-hooks/useAsyncDeepCompare.js";
/**
* Wrapper hook for useSafeShieldAnalyzeRecipientV1Query that fetches analysis for multiple recipients
* @param recipientAddresses - Array of recipient addresses to fetch analysis for
* @returns Tuple of [results, error, loading] where results is keyed by recipient address
*/
export function useFetchMultiRecipientAnalysis({ safeAddress, chainId, recipientAddresses }) {
	const [fetchRecipientAnalysis] = useLazySafeShieldAnalyzeRecipientV1Query();
	return useAsyncDeepCompare(async () => {
		if (!safeAddress || recipientAddresses.length === 0) {
			return;
		}
		return Promise.all(recipientAddresses.map(async (recipientAddress) => {
			const result = await fetchRecipientAnalysis({
				chainId,
				safeAddress,
				recipientAddress
			});
			if (result.isError) {
				throw new Error(result.status);
			}
			if (!result.data) {
				throw new Error("No data returned");
			}
			return [recipientAddress, result.data];
		})).then((results) => {
			return results.reduce((acc, [address, result]) => ({
				...acc,
				[address]: result
			}), {});
		}).catch((err) => {
			throw new Error(`Failed to fetch recipient analysis: ${err.message}`);
		});
	}, [
		recipientAddresses,
		chainId,
		safeAddress,
		fetchRecipientAnalysis
	]);
}
