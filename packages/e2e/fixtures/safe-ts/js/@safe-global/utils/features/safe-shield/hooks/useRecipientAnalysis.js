import { useMemo } from "../../../../../stubs/react.js";
import { isAddress } from "../../../../../stubs/ethers.js";
import uniq from "../../../../../stubs/lodash.js";
import { useAddressBookCheck } from "./address-analysis/address-book-check/useAddressBookCheck.js";
import { useAddressActivity } from "./address-analysis/address-activity/useAddressActivity.js";
import { StatusGroup } from "../types/index.js";
import { useFetchRecipientAnalysis } from "./useFetchRecipientAnalysis.js";
import { useMemoDeepCompare } from "./util-hooks/useMemoDeepCompare.js";
import useDebounce from "../../../hooks/useDebounce.js";
import { filterNonSafeRecipients, mergeAnalysisResults } from "../utils/index.js";
import { ErrorType, getErrorInfo } from "../utils/errors.js";
/**
* Hook for fetching and analyzing recipient addresses
* Performs backend API calls and local checks (ADDRESS_BOOK, RECIPIENT_ACTIVITY)
* Supports both single and multiple recipients
*
* @param recipients - Array of recipient addresses to analyze (can be single address)
* @returns Object containing complete analysis results for each address, with loading and error states
*/
export function useRecipientAnalysis({ safeAddress, chainId, recipients, isInAddressBook, web3ReadOnly, ownedSafes = [], debounceDelay = 500 }) {
	const recipientsMemo = useMemoDeepCompare(() => recipients, [recipients]);
	// Debounce recipients to avoid excessive API calls during typing
	const debouncedRecipients = useDebounce(recipientsMemo, debounceDelay);
	// Validate + normalize addresses and remove duplicates
	const validRecipients = useMemo(() => {
		if (!debouncedRecipients) return [];
		const filteredRecipients = debouncedRecipients.filter((address) => address && isAddress(address)).map((address) => address.toLowerCase());
		return uniq(filteredRecipients);
	}, [debouncedRecipients]);
	const [fetchedResults, fetchedResultsError, fetchLoading] = useFetchRecipientAnalysis({
		safeAddress,
		chainId,
		recipients: validRecipients
	});
	const nonSafeRecipients = useMemoDeepCompare(() => filterNonSafeRecipients(fetchedResults), [fetchedResults]);
	const addressBookCheck = useAddressBookCheck(chainId, validRecipients, isInAddressBook, ownedSafes);
	const [activityCheck, activityCheckError, activityCheckLoading] = useAddressActivity(nonSafeRecipients, web3ReadOnly);
	// Check if any of the checks are loading or if the results are not complete
	const isLoading = useMemo(() => fetchLoading || activityCheckLoading, [fetchLoading, activityCheckLoading]);
	// Merge backend and local checks
	const mergedResults = useMemo(() => {
		if (fetchedResultsError || activityCheckError) {
			return { [safeAddress]: { [StatusGroup.COMMON]: [getErrorInfo(ErrorType.RECIPIENT)] } };
		}
		// Only merge results if all of them are available
		if (isLoading || validRecipients.length === 0) {
			return undefined;
		}
		return mergeAnalysisResults(fetchedResults, addressBookCheck, activityCheck);
	}, [
		fetchedResults,
		addressBookCheck,
		activityCheck,
		fetchedResultsError,
		activityCheckError,
		isLoading,
		safeAddress,
		validRecipients
	]);
	if (!recipientsMemo) {
		return undefined;
	}
	return [
		mergedResults,
		fetchedResultsError || activityCheckError,
		isLoading
	];
}
