import { skipToken } from "../../../../stubs/@reduxjs__toolkit__query.js";
import { useGetPayFromSafeFeePreviewQuery } from "../../../../store/api/gateway/index.js";
import { toSupportedFiatCode } from "../../../../store/api/gateway/payFromSafeFeePreview.js";
import { useAppSelector } from "../../../../store/index.js";
import { selectCurrency } from "../../../../store/settingsSlice.js";
import { isPayFromSafeAvailable } from "../utils/isPayFromSafeAvailable.js";
/**
* Thin wrapper around `useGetPayFromSafeFeePreviewQuery` that centralises the arg shape and the
* eligibility gate. RTK Query dedupes identical args across consumers, so calling this from
* multiple components (FeesPreview hook, Receipt, etc.) issues a single network request.
*
* Skipped entirely on chains without a RELAY_FEE relayer — the CGW rejects every preview
* there, so no `enabled` flag from a caller can override the capability gate.
*/
export const usePayFromSafeFeePreview = ({ enabled, safeTx, chain, safeAddress, gasToken, numberSignatures }) => {
	const currency = useAppSelector(selectCurrency);
	return useGetPayFromSafeFeePreviewQuery(enabled && isPayFromSafeAvailable(chain) && chain && safeTx && safeAddress && gasToken && numberSignatures > 0 ? {
		chainId: chain.chainId,
		safeAddress,
		tx: {
			to: safeTx.data.to,
			value: safeTx.data.value,
			data: safeTx.data.data,
			operation: safeTx.data.operation,
			gasToken,
			numberSignatures,
			nonce: safeTx.data.nonce,
			fiatCode: toSupportedFiatCode(currency)
		}
	} : skipToken);
};
