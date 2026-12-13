import { createApi, fetchBaseQuery } from "../../stubs/@reduxjs__toolkit__query.js";
import { GATEWAY_URL } from "../../config/gateway.js";
const GLOBAL_CAMPAIGN_IDS = {
	"11155111": "fa9f462b-8e8c-4122-aa41-2464e919b721",
	"1": "9ed78b8b-178d-4e25-9ef2-1517865991ee"
};
export const safePassApi = createApi({
	reducerPath: "safePassApi",
	baseQuery: fetchBaseQuery({ baseUrl: GATEWAY_URL }),
	endpoints: (builder) => ({ getOwnGlobalCampaignRank: builder.query({ query: (request) => ({ url: `v1/community/campaigns/${GLOBAL_CAMPAIGN_IDS[request.chainId]}/leaderboard/${request.safeAddress}` }) }) })
});
// Export hooks for usage in functional components, which are
// auto-generated based on the defined endpoints
export const { useGetOwnGlobalCampaignRankQuery } = safePassApi;
