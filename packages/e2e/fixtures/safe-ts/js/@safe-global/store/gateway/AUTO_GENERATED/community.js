import { cgwClient as api } from "../cgwClient.js";
export const addTagTypes = ["community"];
const injectedRtkApi = api.enhanceEndpoints({ addTagTypes }).injectEndpoints({
	endpoints: (build) => ({ communityCheckEligibilityV1: build.mutation({
		query: (queryArg) => ({
			url: `/v1/community/eligibility`,
			method: "POST",
			body: queryArg.eligibilityRequest
		}),
		invalidatesTags: ["community"]
	}) }),
	overrideExisting: false
});
export { injectedRtkApi as cgwApi };
export const { useCommunityCheckEligibilityV1Mutation } = injectedRtkApi;
