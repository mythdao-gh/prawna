import { cgwClient as api } from "../cgwClient.js";
export const addTagTypes = ["collectibles"];
const injectedRtkApi = api.enhanceEndpoints({ addTagTypes }).injectEndpoints({
	endpoints: (build) => ({ collectiblesGetCollectiblesV2: build.query({
		query: (queryArg) => ({
			url: `/v2/chains/${queryArg.chainId}/safes/${queryArg.safeAddress}/collectibles`,
			params: {
				cursor: queryArg.cursor,
				trusted: queryArg.trusted,
				exclude_spam: queryArg.excludeSpam
			}
		}),
		providesTags: ["collectibles"]
	}) }),
	overrideExisting: false
});
export { injectedRtkApi as cgwApi };
export const { useCollectiblesGetCollectiblesV2Query, useLazyCollectiblesGetCollectiblesV2Query } = injectedRtkApi;
