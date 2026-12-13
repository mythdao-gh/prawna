import { useMemo, useEffect, useRef } from "../../../stubs/react.js";
import { useThreatAnalysisHypernativeBatch as useThreatAnalysisHypernativeBatchUtils } from "../../../@safe-global/utils/features/safe-shield/hooks/useThreatAnalysisHypernativeBatch.js";
import { getSafeTxHashFromTxId } from "../../../utils/transactions.js";
import { isTransactionQueuedItem } from "../../../utils/transaction-guards.js";
import { useAuthToken } from "../public/hooks/useAuthToken.js";
import useSafeInfo from "../../../hooks/useSafeInfo.js";
import { useAppSelector, useAppDispatch } from "../../../store/index.js";
import { selectAssessmentsByHashes, setBatchAssessments } from "../public/store/hnQueueAssessmentsSlice.js";
/**
* Extracts the Safe transaction hash from a queued item
* @param item - The queued item
* @returns The Safe transaction hash or null if not found
*/
const extractSafeTxHashFromItem = (item) => {
	if (!isTransactionQueuedItem(item)) return null;
	const txId = item.transaction.id;
	if (!txId) return null;
	const safeTxHash = getSafeTxHashFromTxId(txId);
	return safeTxHash ? safeTxHash : null;
};
/**
* Extracts the Safe transaction hashes from a list of queued pages
* @param pages - The list of queued pages
* @returns The list of Safe transaction hashes
*/
const extractSafeTxHashesFromPages = (pages) => {
	const hashSet = new Set();
	for (const page of pages) {
		const results = page?.results ?? [];
		for (const item of results) {
			const hash = extractSafeTxHashFromItem(item);
			if (hash) hashSet.add(hash);
		}
	}
	return Array.from(hashSet);
};
/**
* Collects the completed results from the fetched assessments
* @param fetchedAssessments - The fetched assessments
* @returns The collected results
*/
const collectCompletedResults = (fetchedAssessments) => {
	const results = {};
	for (const [hash, result] of Object.entries(fetchedAssessments)) {
		const [data, error, loading] = result;
		if (loading) continue;
		if (error) {
			results[hash] = null;
		} else if (data !== undefined) {
			results[hash] = data;
		}
	}
	return results;
};
/**
* Converts a cached assessment to an AsyncResult
* @param cached - The cached assessment
* @returns The AsyncResult
*/
const cachedToAsyncResult = (cached) => {
	if (cached === undefined) return null;
	if (cached === null) return [
		undefined,
		new Error("Assessment failed"),
		false
	];
	return [
		cached,
		undefined,
		false
	];
};
/**
* Hook for fetching batch Hypernative assessments for all transactions in the queue
*
* Extracts safeTxHashes from all loaded queue pages and fetches batch assessments.
* Returns a map of safeTxHash to assessment results.
*
* @param pages - Array of queue pages (from pagination)
* @param skip - Skip the analysis (useful when Hypernative Guard is not installed)
* @returns Map of safeTxHash to AsyncResult containing threat analysis results
*/
export function useThreatAnalysisHypernativeBatch({ pages, skip = false }) {
	const { safeAddress } = useSafeInfo();
	const [{ token: authToken }] = useAuthToken();
	const dispatch = useAppDispatch();
	const safeTxHashes = useMemo(() => skip ? [] : extractSafeTxHashesFromPages(pages), [pages, skip]);
	const cachedAssessments = useAppSelector((state) => selectAssessmentsByHashes(state, safeTxHashes));
	const hashesToFetch = useMemo(() => safeTxHashes.filter((hash) => cachedAssessments[hash] === undefined), [safeTxHashes, cachedAssessments]);
	const fetchedAssessments = useThreatAnalysisHypernativeBatchUtils({
		safeTxHashes: hashesToFetch,
		safeAddress,
		authToken,
		skip
	});
	const fetchContextRef = useRef(null);
	useEffect(() => {
		if (hashesToFetch.length > 0) {
			fetchContextRef.current = {
				safeAddress,
				authToken
			};
		}
	}, [
		hashesToFetch.length,
		safeAddress,
		authToken
	]);
	useEffect(() => {
		const resultsToStore = collectCompletedResults(fetchedAssessments);
		if (Object.keys(resultsToStore).length === 0) return;
		const fetchContext = fetchContextRef.current;
		const contextMatches = fetchContext && fetchContext.safeAddress === safeAddress && fetchContext.authToken === authToken;
		if (contextMatches) {
			dispatch(setBatchAssessments(resultsToStore));
		}
	}, [
		fetchedAssessments,
		dispatch,
		safeAddress,
		authToken
	]);
	const assessments = useMemo(() => {
		const merged = {};
		for (const hash of safeTxHashes) {
			if (fetchedAssessments[hash]) {
				merged[hash] = fetchedAssessments[hash];
				continue;
			}
			const cachedResult = cachedToAsyncResult(cachedAssessments[hash]);
			if (cachedResult) {
				merged[hash] = cachedResult;
			}
		}
		return merged;
	}, [
		safeTxHashes,
		cachedAssessments,
		fetchedAssessments
	]);
	return assessments;
}
