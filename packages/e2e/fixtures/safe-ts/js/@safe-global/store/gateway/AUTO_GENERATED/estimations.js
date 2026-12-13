import { cgwClient as api } from "../cgwClient.js";
export const addTagTypes = ["estimations"];
const injectedRtkApi = api.enhanceEndpoints({ addTagTypes }).injectEndpoints({
	endpoints: (build) => ({ estimationsGetEstimationV2: build.mutation({
		query: (queryArg) => ({
			url: `/v2/chains/${queryArg.chainId}/safes/${queryArg.address}/multisig-transactions/estimations`,
			method: "POST",
			body: queryArg.getEstimationDto
		}),
		invalidatesTags: ["estimations"]
	}) }),
	overrideExisting: false
});
export { injectedRtkApi as cgwApi };
export const { useEstimationsGetEstimationV2Mutation } = injectedRtkApi;
