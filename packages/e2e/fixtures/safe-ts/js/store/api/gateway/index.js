import { createApi, fakeBaseQuery } from "../../../stubs/@reduxjs__toolkit__query.js";
import { asError } from "../../../@safe-global/utils/services/exceptions/utils.js";
import { safeOverviewEndpoints } from "./safeOverviews.js";
import { payFromSafeFeePreviewEndpoints } from "./payFromSafeFeePreview.js";
import { gasTokensEndpoints } from "./gasTokens.js";
import { proposerSafesEndpoints } from "./proposerSafes.js";
import { GATEWAY_TAG_TYPES } from "./tagTypes.js";
async function _buildQueryFn(fn) {
	try {
		return { data: await fn() };
	} catch (error) {
		return { error: asError(error) };
	}
}
export function makeSafeTag(chainId, address) {
	return `${chainId}:${address}`;
}
// Cache-tag id for the SafeOverviews tag. Lowercased so the id built from a CGW
// response (checksummed) matches the one built from a TxEvent payload.
export const makeSafeOverviewTag = (chainId, address) => `${chainId}:${address.toLowerCase()}`;
export const gatewayApi = createApi({
	reducerPath: "gatewayApi",
	baseQuery: fakeBaseQuery(),
	tagTypes: GATEWAY_TAG_TYPES,
	endpoints: (builder) => ({
		...safeOverviewEndpoints(builder),
		...payFromSafeFeePreviewEndpoints(builder),
		...gasTokensEndpoints(builder),
		...proposerSafesEndpoints(builder)
	})
});
export const { useGetSafeOverviewQuery, useGetMultipleSafeOverviewsQuery, useGetPayFromSafeFeePreviewQuery, useGetGasTokensQuery, useGetProposerSafesQuery } = gatewayApi;
