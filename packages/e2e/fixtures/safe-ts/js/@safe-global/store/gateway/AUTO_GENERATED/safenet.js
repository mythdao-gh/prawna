import { cgwClient as api } from "../cgwClient.js";
export const addTagTypes = ["safenet"];
const injectedRtkApi = api.enhanceEndpoints({ addTagTypes }).injectEndpoints({
	endpoints: (build) => ({ safenetChecksRequestCheckV1: build.mutation({
		query: (queryArg) => ({
			url: `/v1/spaces/${queryArg.spaceId}/chains/${queryArg.chainId}/safes/${queryArg.safeAddress}/safenet/checks`,
			method: "POST",
			body: queryArg.createSafenetCheckDto
		}),
		invalidatesTags: ["safenet"]
	}) }),
	overrideExisting: false
});
export { injectedRtkApi as cgwApi };
export const { useSafenetChecksRequestCheckV1Mutation } = injectedRtkApi;
