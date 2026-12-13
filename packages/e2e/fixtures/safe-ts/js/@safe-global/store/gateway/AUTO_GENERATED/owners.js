import { cgwClient as api } from "../cgwClient.js";
export const addTagTypes = ["owners"];
const injectedRtkApi = api.enhanceEndpoints({ addTagTypes }).injectEndpoints({
	endpoints: (build) => ({
		ownersGetSafesByOwnerV1: build.query({
			query: (queryArg) => ({ url: `/v1/chains/${queryArg.chainId}/owners/${queryArg.ownerAddress}/safes` }),
			providesTags: ["owners"]
		}),
		ownersGetAllSafesByOwnerV2: build.query({
			query: (queryArg) => ({ url: `/v2/owners/${queryArg.ownerAddress}/safes` }),
			providesTags: ["owners"]
		}),
		ownersGetAllSafesByOwnerV3: build.query({
			query: (queryArg) => ({ url: `/v3/owners/${queryArg.ownerAddress}/safes` }),
			providesTags: ["owners"]
		})
	}),
	overrideExisting: false
});
export { injectedRtkApi as cgwApi };
export const { useOwnersGetSafesByOwnerV1Query, useLazyOwnersGetSafesByOwnerV1Query, useOwnersGetAllSafesByOwnerV2Query, useLazyOwnersGetAllSafesByOwnerV2Query, useOwnersGetAllSafesByOwnerV3Query, useLazyOwnersGetAllSafesByOwnerV3Query } = injectedRtkApi;
