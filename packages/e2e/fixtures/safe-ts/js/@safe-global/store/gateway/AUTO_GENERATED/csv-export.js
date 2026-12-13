import { cgwClient as api } from "../cgwClient.js";
export const addTagTypes = ["export"];
const injectedRtkApi = api.enhanceEndpoints({ addTagTypes }).injectEndpoints({
	endpoints: (build) => ({
		csvExportLaunchExportV1: build.mutation({
			query: (queryArg) => ({
				url: `/v1/export/chains/${queryArg.chainId}/${queryArg.safeAddress}`,
				method: "POST",
				body: queryArg.transactionExportDto
			}),
			invalidatesTags: ["export"]
		}),
		csvExportGetExportStatusV1: build.query({
			query: (queryArg) => ({ url: `/v1/export/${queryArg.jobId}/status` }),
			providesTags: ["export"]
		})
	}),
	overrideExisting: false
});
export { injectedRtkApi as cgwApi };
export const { useCsvExportLaunchExportV1Mutation, useCsvExportGetExportStatusV1Query, useLazyCsvExportGetExportStatusV1Query } = injectedRtkApi;
