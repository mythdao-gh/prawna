import { cgwClient as api } from "../cgwClient.js";
export const addTagTypes = ["contracts"];
const injectedRtkApi = api.enhanceEndpoints({ addTagTypes }).injectEndpoints({
	endpoints: (build) => ({ contractsGetContractV1: build.query({
		query: (queryArg) => ({ url: `/v1/chains/${queryArg.chainId}/contracts/${queryArg.contractAddress}` }),
		providesTags: ["contracts"]
	}) }),
	overrideExisting: false
});
export { injectedRtkApi as cgwApi };
export const { useContractsGetContractV1Query, useLazyContractsGetContractV1Query } = injectedRtkApi;
