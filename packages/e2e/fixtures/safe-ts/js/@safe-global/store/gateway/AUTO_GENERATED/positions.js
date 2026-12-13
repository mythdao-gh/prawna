import { cgwClient as api } from "../cgwClient.js";
export const addTagTypes = ["positions"];
const injectedRtkApi = api.enhanceEndpoints({ addTagTypes }).injectEndpoints({
	endpoints: (build) => ({ positionsGetPositionsV1: build.query({
		query: (queryArg) => ({
			url: `/v1/chains/${queryArg.chainId}/safes/${queryArg.safeAddress}/positions/${queryArg.fiatCode}`,
			params: {
				refresh: queryArg.refresh,
				sync: queryArg.sync
			}
		}),
		providesTags: ["positions"]
	}) }),
	overrideExisting: false
});
export { injectedRtkApi as cgwApi };
export const { usePositionsGetPositionsV1Query, useLazyPositionsGetPositionsV1Query } = injectedRtkApi;
