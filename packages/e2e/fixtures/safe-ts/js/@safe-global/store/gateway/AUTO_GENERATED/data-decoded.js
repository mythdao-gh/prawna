import { cgwClient as api } from "../cgwClient.js";
export const addTagTypes = ["data-decoded"];
const injectedRtkApi = api.enhanceEndpoints({ addTagTypes }).injectEndpoints({
	endpoints: (build) => ({ dataDecodedGetDataDecodedV1: build.mutation({
		query: (queryArg) => ({
			url: `/v1/chains/${queryArg.chainId}/data-decoder`,
			method: "POST",
			body: queryArg.transactionDataDto
		}),
		invalidatesTags: ["data-decoded"]
	}) }),
	overrideExisting: false
});
export { injectedRtkApi as cgwApi };
export const { useDataDecodedGetDataDecodedV1Mutation } = injectedRtkApi;
