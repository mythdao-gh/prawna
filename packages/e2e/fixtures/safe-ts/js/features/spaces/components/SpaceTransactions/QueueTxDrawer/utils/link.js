import { TX_QUERY_PARAM } from "../hooks/useQueueTxDrawerUrl.js";
/** A flow's `safe` and `chain` don't belong in a shared link */
export const getDrawerLink = (href, txId) => {
	const url = new URL(href);
	url.searchParams.delete("safe");
	url.searchParams.delete("chain");
	url.searchParams.set(TX_QUERY_PARAM, txId);
	return url.toString();
};
