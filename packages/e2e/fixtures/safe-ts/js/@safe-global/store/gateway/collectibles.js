import { cgwClient as api } from "./cgwClient.js";
import { getNextPageParam } from "../utils/infiniteQuery.js";
export const collectiblesApi = api.injectEndpoints({ endpoints: (build) => ({ getCollectiblesInfinite: build.infiniteQuery({
	infiniteQueryOptions: {
		initialPageParam: undefined,
		getNextPageParam
	},
	query: ({ queryArg, pageParam }) => ({
		url: `/v2/chains/${queryArg.chainId}/safes/${queryArg.safeAddress}/collectibles`,
		params: {
			trusted: queryArg.trusted,
			exclude_spam: queryArg.excludeSpam,
			cursor: pageParam ?? undefined
		}
	})
}) }) });
// Export the generated hook directly
export const useGetCollectiblesInfiniteQuery = collectiblesApi.endpoints.getCollectiblesInfinite.useInfiniteQuery;
