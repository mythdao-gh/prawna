import { cgwClient as api } from "../cgwClient.js";
export const addTagTypes = ["counterfactual-safes"];
const injectedRtkApi = api.enhanceEndpoints({ addTagTypes }).injectEndpoints({
	endpoints: (build) => ({
		counterfactualSafesCreateV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/users/counterfactual-safes`,
				method: "POST",
				body: queryArg.createCounterfactualSafesDto
			}),
			invalidatesTags: ["counterfactual-safes"]
		}),
		counterfactualSafesGetV1: build.query({
			query: () => ({ url: `/v1/users/counterfactual-safes` }),
			providesTags: ["counterfactual-safes"]
		}),
		counterfactualSafesDeleteV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/users/counterfactual-safes`,
				method: "DELETE",
				body: queryArg.deleteCounterfactualSafesDto
			}),
			invalidatesTags: ["counterfactual-safes"]
		})
	}),
	overrideExisting: false
});
export { injectedRtkApi as cgwApi };
export const { useCounterfactualSafesCreateV1Mutation, useCounterfactualSafesGetV1Query, useLazyCounterfactualSafesGetV1Query, useCounterfactualSafesDeleteV1Mutation } = injectedRtkApi;
